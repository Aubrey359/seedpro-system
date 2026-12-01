import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole } from '../auth';

const app = new Hono();

app.get('/', (c) => {
  const rows = db.prepare('SELECT * FROM products WHERE is_active = 1 ORDER BY name').all();
  return c.json(rows);
});

app.get('/:id', (c) => {
  const row = db.prepare('SELECT * FROM products WHERE id = ?').get(c.req.param('id'));
  return c.json(row);
});

app.post('/', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'manager')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({
    sku: z.string(), name: z.string(), category: z.string().optional(), unit: z.string().optional(),
    product_type: z.string().optional(), cost_price: z.number().optional(), selling_price: z.number().optional(),
    reorder_level: z.number().optional(), tax_type: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const r = db.prepare('INSERT INTO products (sku, name, category, unit, product_type, cost_price, selling_price, reorder_level, tax_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
    .run(d.sku, d.name, d.category ?? null, d.unit ?? 'pcs', d.product_type ?? 'finished', d.cost_price ?? 0, d.selling_price ?? 0, d.reorder_level ?? 0, d.tax_type ?? 'vatable');
  return c.json({ id: r.lastInsertRowid });
});

app.put('/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'manager')) return c.json({ error: 'Forbidden' }, 403);
  const id = c.req.param('id');
  const body = await c.req.json();
  db.prepare(`UPDATE products SET sku=COALESCE(?,sku), name=COALESCE(?,name), category=COALESCE(?,category), unit=COALESCE(?,unit),
    product_type=COALESCE(?,product_type), cost_price=COALESCE(?,cost_price), selling_price=COALESCE(?,selling_price),
    reorder_level=COALESCE(?,reorder_level), tax_type=COALESCE(?,tax_type), is_active=COALESCE(?,is_active) WHERE id=?`)
    .run(body.sku ?? null, body.name ?? null, body.category ?? null, body.unit ?? null, body.product_type ?? null,
      body.cost_price ?? null, body.selling_price ?? null, body.reorder_level ?? null, body.tax_type ?? null,
      body.is_active != null ? (body.is_active ? 1 : 0) : null, id);
  return c.json({ ok: true });
});

app.delete('/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin')) return c.json({ error: 'Forbidden' }, 403);
  db.prepare('UPDATE products SET is_active = 0 WHERE id = ?').run(c.req.param('id'));
  return c.json({ ok: true });
});

export default app;
