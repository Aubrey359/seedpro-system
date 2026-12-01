import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole } from '../auth';

const app = new Hono();

app.get('/', (c) => c.json(db.prepare('SELECT * FROM customers ORDER BY name').all()));
app.get('/:id', (c) => c.json(db.prepare('SELECT * FROM customers WHERE id = ?').get(c.req.param('id'))));

app.post('/', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ name: z.string(), phone: z.string().optional(), email: z.string().optional(), address: z.string().optional(), type: z.string().optional(), credit_limit: z.number().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const r = db.prepare('INSERT INTO customers (name, phone, email, address, type, credit_limit) VALUES (?, ?, ?, ?, ?, ?)').run(d.name, d.phone ?? null, d.email ?? null, d.address ?? null, d.type ?? 'retail', d.credit_limit ?? 0);
  return c.json({ id: r.lastInsertRowid });
});

app.put('/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  db.prepare('UPDATE customers SET name=COALESCE(?,name), phone=COALESCE(?,phone), email=COALESCE(?,email), address=COALESCE(?,address), type=COALESCE(?,type), credit_limit=COALESCE(?,credit_limit) WHERE id=?')
    .run(body.name ?? null, body.phone ?? null, body.email ?? null, body.address ?? null, body.type ?? null, body.credit_limit ?? null, id);
  return c.json({ ok: true });
});

export default app;
