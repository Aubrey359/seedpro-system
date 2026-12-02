import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, scopeBranch, enforceBranch } from '../auth';
import { nextCounter } from '../db';

const app = new Hono();

// Stock levels (optionally by branch)
app.get('/levels', (c) => {
  const branchId = scopeBranch(c);
  let sql = `SELECT sl.*, p.name AS product_name, p.sku, p.reorder_level, p.unit, b.name AS branch_name
             FROM stock_levels sl JOIN products p ON p.id=sl.product_id JOIN branches b ON b.id=sl.branch_id`;
  const params: any[] = [];
  if (branchId) { sql += ' WHERE sl.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY p.name';
  return c.json(db.prepare(sql).all(...params));
});

// Low stock
app.get('/low-stock', (c) => {
  const branchId = scopeBranch(c);
  let sql = `SELECT sl.*, p.name AS product_name, p.sku, p.reorder_level, p.unit, b.name AS branch_name
             FROM stock_levels sl JOIN products p ON p.id=sl.product_id JOIN branches b ON b.id=sl.branch_id
             WHERE sl.quantity <= p.reorder_level`;
  const params: any[] = [];
  if (branchId) { sql += ' AND sl.branch_id = ?'; params.push(branchId); }
  return c.json(db.prepare(sql).all(...params));
});

// Movements list
app.get('/movements', (c) => {
  const branchId = scopeBranch(c);
  const productId = c.req.query('product_id');
  const type = c.req.query('type');
  let sql = `SELECT sm.*, p.name AS product_name, p.sku, b.name AS branch_name, u.name AS user_name
             FROM stock_movements sm JOIN products p ON p.id=sm.product_id JOIN branches b ON b.id=sm.branch_id
             LEFT JOIN users u ON u.id=sm.user_id WHERE 1=1`;
  const params: any[] = [];
  if (branchId) { sql += ' AND sm.branch_id = ?'; params.push(branchId); }
  if (productId) { sql += ' AND sm.product_id = ?'; params.push(productId); }
  if (type) { sql += ' AND sm.type = ?'; params.push(type); }
  sql += ' ORDER BY sm.created_at DESC LIMIT 500';
  return c.json(db.prepare(sql).all(...params));
});

// Helper: adjust stock level
function adjustStock(branchId: number, productId: number, delta: number) {
  const existing = db.prepare('SELECT id FROM stock_levels WHERE branch_id = ? AND product_id = ?').get(branchId, productId) as any;
  if (existing) {
    db.prepare('UPDATE stock_levels SET quantity = quantity + ?, updated_at = datetime(\'now\') WHERE branch_id = ? AND product_id = ?').run(delta, branchId, productId);
  } else {
    db.prepare('INSERT INTO stock_levels (branch_id, product_id, quantity) VALUES (?, ?, ?)').run(branchId, productId, delta);
  }
}

// Record a movement (purchase, sale, return, damage, adjustment, etc.)
app.post('/movement', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({
    branch_id: z.number(), product_id: z.number(), type: z.string(),
    quantity: z.number(), unit_cost: z.number().optional(), reference: z.string().optional(), notes: z.string().optional(),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  d.branch_id = enforceBranch(c, d.branch_id) ?? d.branch_id;
  const total = (d.unit_cost ?? 0) * d.quantity;
  const delta = ['purchase', 'transfer_in', 'return', 'production_in', 'adjustment'].includes(d.type) ? d.quantity : -d.quantity;
  // damage and stock_return to main: handled by type semantics; damage reduces stock
  const reduceTypes = ['sale', 'transfer_out', 'damage', 'raw_material_out', 'stock_return'];
  const actualDelta = reduceTypes.includes(d.type) ? -Math.abs(d.quantity) : Math.abs(d.quantity);
  db.prepare(`INSERT INTO stock_movements (branch_id, product_id, type, quantity, unit_cost, total_cost, reference, notes, user_id)
              VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(d.branch_id, d.product_id, d.type, d.quantity, d.unit_cost ?? 0, total, d.reference ?? null, d.notes ?? null, Number(user.sub));
  adjustStock(d.branch_id, d.product_id, actualDelta);
  return c.json({ ok: true });
});

// Transfer stock between branches
app.post('/transfer', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({ from_branch_id: z.number(), to_branch_id: z.number(), product_id: z.number(), quantity: z.number(), notes: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  // a branch account can only move stock out of its own branch
  d.from_branch_id = enforceBranch(c, d.from_branch_id) ?? d.from_branch_id;
  // out
  db.prepare(`INSERT INTO stock_movements (branch_id, product_id, type, quantity, reference, notes, user_id) VALUES (?, ?, 'transfer_out', ?, ?, ?, ?)`)
    .run(d.from_branch_id, d.product_id, d.quantity, 'TRF', d.notes ?? null, Number(user.sub));
  adjustStock(d.from_branch_id, d.product_id, -Math.abs(d.quantity));
  // in
  db.prepare(`INSERT INTO stock_movements (branch_id, product_id, type, quantity, reference, notes, user_id) VALUES (?, ?, 'transfer_in', ?, ?, ?, ?)`)
    .run(d.to_branch_id, d.product_id, d.quantity, 'TRF', d.notes ?? null, Number(user.sub));
  adjustStock(d.to_branch_id, d.product_id, Math.abs(d.quantity));
  return c.json({ ok: true });
});

// Stock expenses
app.get('/expenses', (c) => {
  const branchId = scopeBranch(c);
  let sql = 'SELECT se.*, b.name AS branch_name, u.name AS user_name FROM stock_expenses se JOIN branches b ON b.id=se.branch_id LEFT JOIN users u ON u.id=se.user_id WHERE 1=1';
  const params: any[] = [];
  if (branchId) { sql += ' AND se.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY se.created_at DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/expenses', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({ branch_id: z.number(), expense_type: z.string(), amount: z.number(), description: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  d.branch_id = enforceBranch(c, d.branch_id) ?? d.branch_id;
  db.prepare('INSERT INTO stock_expenses (branch_id, expense_type, amount, description, user_id) VALUES (?, ?, ?, ?, ?)')
    .run(d.branch_id, d.expense_type, d.amount, d.description ?? null, Number(user.sub));
  return c.json({ ok: true });
});

// Raw materials (reuse products with product_type='raw_material' OR separate table). We'll use products with product_type.
// Additional stocks from main branch: transfer handled above.

export default app;
