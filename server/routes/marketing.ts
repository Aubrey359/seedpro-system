import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, scopeBranch, enforceBranch } from '../auth';

const app = new Hono();

app.get('/visits', (c) => {
  const branchId = scopeBranch(c);
  let sql = `SELECT cv.*, c.name AS customer_name, b.name AS branch_name, u.name AS user_name
             FROM customer_visits cv LEFT JOIN customers c ON c.id=cv.customer_id LEFT JOIN branches b ON b.id=cv.branch_id LEFT JOIN users u ON u.id=cv.user_id WHERE 1=1`;
  const params: any[] = [];
  if (branchId) { sql += ' AND cv.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY cv.visit_date DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/visits', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({ customer_id: z.number().optional(), branch_id: z.number().optional(), visit_date: z.string(), purpose: z.string().optional(), notes: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  d.branch_id = enforceBranch(c, d.branch_id) ?? d.branch_id;
  db.prepare('INSERT INTO customer_visits (customer_id, branch_id, visit_date, purpose, notes, user_id) VALUES (?, ?, ?, ?, ?, ?)').run(d.customer_id ?? null, d.branch_id ?? null, d.visit_date, d.purpose ?? null, d.notes ?? null, Number(user.sub));
  return c.json({ ok: true });
});

app.get('/campaigns', (c) => c.json(db.prepare('SELECT * FROM campaigns ORDER BY created_at DESC').all()));
app.post('/campaigns', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ name: z.string(), start_date: z.string().optional(), end_date: z.string().optional(), budget: z.number().optional(), status: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO campaigns (name, start_date, end_date, budget, status) VALUES (?, ?, ?, ?, ?)').run(d.name, d.start_date ?? null, d.end_date ?? null, d.budget ?? 0, d.status ?? 'planned');
  return c.json({ ok: true });
});

export default app;
