import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, hashPassword, isCeo, branchScope, enforceBranch, ROLES } from '../auth';

const app = new Hono();

const SELECT = `SELECT u.id, u.email, u.name, u.role, u.branch_id, u.is_active, u.created_at, b.name AS branch_name
  FROM users u LEFT JOIN branches b ON b.id = u.branch_id`;

// The CEO sees every account; HR sees only the staff of its own branch.
app.get('/', (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'hr')) return c.json({ error: 'Forbidden' }, 403);
  const pinned = branchScope(user);
  const rows =
    pinned !== null
      ? db.prepare(`${SELECT} WHERE u.branch_id = ? ORDER BY u.role, u.name`).all(pinned)
      : db.prepare(`${SELECT} ORDER BY u.role, u.name`).all();
  return c.json(rows);
});

const createSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  role: z.string(),
  branch_id: z.number().optional(),
});

// Only the CEO opens accounts, so every signing account on the system is deliberate.
app.post('/', async (c) => {
  const user = (c as any).get('user') as any;
  if (!isCeo(user)) return c.json({ error: 'Only the CEO can create accounts' }, 403);
  const parsed = createSchema.safeParse(await c.req.json());
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  if (!(ROLES as readonly string[]).includes(d.role)) return c.json({ error: 'Unknown role' }, 400);
  const role = d.role === 'admin' ? 'ceo' : d.role;
  const branchId = role === 'ceo' ? null : enforceBranch(c, d.branch_id);
  if (role !== 'ceo' && !branchId) return c.json({ error: 'Choose a branch for this account' }, 400);
  const exists = db.prepare('SELECT id FROM users WHERE email = ?').get(d.email);
  if (exists) return c.json({ error: 'Email already registered' }, 409);
  const hp = await hashPassword(d.password);
  const r = db
    .prepare('INSERT INTO users (email, password_hash, name, role, branch_id) VALUES (?, ?, ?, ?, ?)')
    .run(d.email, hp, d.name, role, branchId);
  return c.json({ id: Number(r.lastInsertRowid) });
});

app.put('/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!isCeo(user)) return c.json({ error: 'Only the CEO can change accounts' }, 403);
  const id = c.req.param('id');
  const body = await c.req.json();
  if (body.password) {
    const hp = await hashPassword(body.password);
    db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(hp, id);
  }
  if (body.role != null && !(ROLES as readonly string[]).includes(body.role)) {
    return c.json({ error: 'Unknown role' }, 400);
  }
  const role = body.role === 'admin' ? 'ceo' : (body.role ?? null);
  const branch = role === 'ceo' ? null : (body.branch_id ?? null);
  db.prepare(
    'UPDATE users SET name=COALESCE(?,name), role=COALESCE(?,role), branch_id=COALESCE(?,branch_id), is_active=COALESCE(?,is_active) WHERE id=?',
  ).run(
    body.name ?? null,
    role,
    branch,
    body.is_active != null ? (body.is_active ? 1 : 0) : null,
    id,
  );
  return c.json({ ok: true });
});

export default app;
