import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, hashPassword } from '../auth';

const app = new Hono();

app.get('/', (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'manager', 'hr')) return c.json({ error: 'Forbidden' }, 403);
  const rows = db.prepare('SELECT id, email, name, role, branch_id, is_active, created_at FROM users ORDER BY id').all();
  return c.json(rows);
});

app.post('/', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({ email: z.string().email(), password: z.string().min(6), name: z.string(), role: z.string(), branch_id: z.number().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const hp = await hashPassword(d.password);
  const r = db.prepare('INSERT INTO users (email, password_hash, name, role, branch_id) VALUES (?, ?, ?, ?, ?)').run(d.email, hp, d.name, d.role, d.branch_id ?? null);
  return c.json({ id: r.lastInsertRowid });
});

app.put('/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin')) return c.json({ error: 'Forbidden' }, 403);
  const id = c.req.param('id');
  const body = await c.req.json();
  if (body.password) {
    const hp = await hashPassword(body.password);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hp, id);
  }
  db.prepare('UPDATE users SET name=COALESCE(?,name), role=COALESCE(?,role), branch_id=COALESCE(?,branch_id), is_active=COALESCE(?,is_active) WHERE id=?')
    .run(body.name ?? null, body.role ?? null, body.branch_id ?? null, body.is_active != null ? (body.is_active ? 1 : 0) : null, id);
  return c.json({ ok: true });
});

export default app;
