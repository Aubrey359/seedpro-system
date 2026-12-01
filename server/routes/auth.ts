import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hashPassword, verifyPassword, issueToken, getUserById } from '../auth';

const app = new Hono();

const registerSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  role: z.string().optional(),
  branch_id: z.number().optional(),
});

app.post('/register', async (c) => {
  const body = await c.req.json();
  const parsed = registerSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { email, password, name, role, branch_id } = parsed.data;
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email);
  if (existing) return c.json({ error: 'Email already registered' }, 409);
  const hp = await hashPassword(password);
  const r = db.prepare('INSERT INTO users (email, password_hash, name, role, branch_id) VALUES (?, ?, ?, ?, ?)').run(email, hp, name, role || 'cashier', branch_id ?? null);
  const user = getUserById(Number(r.lastInsertRowid));
  const token = await issueToken(user);
  return c.json({ token, user });
});

const loginSchema = z.object({ email: z.string().email(), password: z.string() });

app.post('/login', async (c) => {
  const body = await c.req.json();
  const parsed = loginSchema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const { email, password } = parsed.data;
  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(email) as any;
  if (!row) return c.json({ error: 'Invalid credentials' }, 401);
  const ok = await verifyPassword(password, row.password_hash);
  if (!ok) return c.json({ error: 'Invalid credentials' }, 401);
  const user = getUserById(row.id);
  const token = await issueToken(user);
  return c.json({ token, user });
});

app.get('/me', (c) => {
  const u = (c as any).get('user') as any;
  const user = getUserById(Number(u.sub));
  return c.json({ user });
});

export default app;
