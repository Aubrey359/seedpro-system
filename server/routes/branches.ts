import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole } from '../auth';

const app = new Hono();

app.get('/', (c) => {
  const rows = db.prepare('SELECT * FROM branches ORDER BY id').all();
  return c.json(rows);
});

app.post('/', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'manager')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({ code: z.string(), name: z.string(), address: z.string().optional(), phone: z.string().optional(), is_main: z.boolean().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const r = db.prepare('INSERT INTO branches (code, name, address, phone, is_main) VALUES (?, ?, ?, ?, ?)').run(d.code, d.name, d.address ?? null, d.phone ?? null, d.is_main ? 1 : 0);
  return c.json({ id: r.lastInsertRowid });
});

app.put('/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'manager')) return c.json({ error: 'Forbidden' }, 403);
  const id = c.req.param('id');
  const body = await c.req.json();
  db.prepare('UPDATE branches SET code=COALESCE(?,code), name=COALESCE(?,name), address=COALESCE(?,address), phone=COALESCE(?,phone), is_main=COALESCE(?,is_main) WHERE id=?')
    .run(body.code ?? null, body.name ?? null, body.address ?? null, body.phone ?? null, body.is_main != null ? (body.is_main ? 1 : 0) : null, id);
  return c.json({ ok: true });
});

app.delete('/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin')) return c.json({ error: 'Forbidden' }, 403);
  db.prepare('DELETE FROM branches WHERE id = ?').run(c.req.param('id'));
  return c.json({ ok: true });
});

export default app;
