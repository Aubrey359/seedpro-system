import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, scopeBranch, enforceBranch, ownRow } from '../auth';
import { nextCounter } from '../db';

const app = new Hono();

function genOrderNumber(): string {
  const n = nextCounter('order');
  return `ORD-${String(n).padStart(5, '0')}`;
}

app.get('/', (c) => {
  const branchId = scopeBranch(c);
  const source = c.req.query('source');
  const status = c.req.query('status');
  let sql = `SELECT o.*, b.name AS branch_name, c.name AS customer_name2 FROM orders o LEFT JOIN branches b ON b.id=o.branch_id LEFT JOIN customers c ON c.id=o.customer_id WHERE 1=1`;
  const params: any[] = [];
  if (branchId) { sql += ' AND o.branch_id = ?'; params.push(branchId); }
  if (source) { sql += ' AND o.source = ?'; params.push(source); }
  if (status) { sql += ' AND o.status = ?'; params.push(status); }
  sql += ' ORDER BY o.created_at DESC LIMIT 500';
  const rows = db.prepare(sql).all(...params) as any[];
  // attach items
  for (const r of rows) {
    r.items = db.prepare('SELECT oi.*, p.name AS product_name FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id = ?').all(r.id);
  }
  return c.json(rows);
});

app.get('/:id', (c) => {
  const id = c.req.param('id');
  const order = ownRow(c, 'SELECT * FROM orders WHERE id = ?', id);
  if (!order) return c.json({ error: 'Not found' }, 404);
  order.items = db.prepare('SELECT oi.*, p.name AS product_name FROM order_items oi JOIN products p ON p.id=oi.product_id WHERE oi.order_id = ?').all(id);
  return c.json(order);
});

app.post('/', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({
    source: z.string().optional(), branch_id: z.number().optional(), customer_id: z.number().optional(),
    customer_name: z.string().optional(), customer_phone: z.string().optional(), customer_email: z.string().optional(),
    payment_method: z.string().optional(), notes: z.string().optional(),
    items: z.array(z.object({ product_id: z.number(), quantity: z.number(), unit_price: z.number() })),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const branchId = enforceBranch(c, d.branch_id) ?? d.branch_id ?? null;
  const subtotal = d.items.reduce((s, it) => s + it.quantity * it.unit_price, 0);
  const tax = 0; // simplified; can compute per product tax
  const total = subtotal + tax;
  const orderNumber = genOrderNumber();
  const r = db.prepare(`INSERT INTO orders (order_number, source, branch_id, customer_id, customer_name, customer_phone, customer_email, subtotal, tax, total, payment_method, notes, user_id)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`).run(
    orderNumber, d.source ?? 'office', branchId, d.customer_id ?? null, d.customer_name ?? null,
    d.customer_phone ?? null, d.customer_email ?? null, subtotal, tax, total, d.payment_method ?? null, d.notes ?? null, Number(user.sub));
  const orderId = Number(r.lastInsertRowid);
  const stmt = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, unit_price, total) VALUES (?, ?, ?, ?, ?)');
  for (const it of d.items) stmt.run(orderId, it.product_id, it.quantity, it.unit_price, it.quantity * it.unit_price);
  return c.json({ id: orderId, order_number: orderNumber });
});

app.put('/:id/status', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const id = c.req.param('id');
  const order = ownRow(c, 'SELECT * FROM orders WHERE id = ?', id);
  if (!order) return c.json({ error: 'Not found' }, 404);
  db.prepare('UPDATE orders SET status = ?, updated_at = datetime(\'now\') WHERE id = ?').run(body.status, id);
  // If delivered/shipped, optionally deduct stock
  if (body.deduct_stock && (body.status === 'shipped' || body.status === 'delivered')) {
    const items = db.prepare('SELECT * FROM order_items WHERE order_id = ?').all(id) as any[];
    for (const it of items) {
      db.prepare(`INSERT INTO stock_movements (branch_id, product_id, type, quantity, unit_cost, total_cost, reference, user_id) VALUES (?, ?, 'sale', ?, ?, ?, ?, ?)`)
        .run(order.branch_id, it.product_id, it.quantity, it.unit_price, it.total, order.order_number, Number(user.sub));
      // adjust stock
      const existing = db.prepare('SELECT id FROM stock_levels WHERE branch_id = ? AND product_id = ?').get(order.branch_id, it.product_id) as any;
      if (existing) db.prepare('UPDATE stock_levels SET quantity = quantity - ?, updated_at = datetime(\'now\') WHERE branch_id = ? AND product_id = ?').run(it.quantity, order.branch_id, it.product_id);
    }
  }
  return c.json({ ok: true });
});

app.put('/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  if (!ownRow(c, 'SELECT * FROM orders WHERE id = ?', id)) return c.json({ error: 'Not found' }, 404);
  db.prepare('UPDATE orders SET customer_name=COALESCE(?,customer_name), customer_phone=COALESCE(?,customer_phone), status=COALESCE(?,status), payment_status=COALESCE(?,payment_status), notes=COALESCE(?,notes), updated_at=datetime(\'now\') WHERE id=?')
    .run(body.customer_name ?? null, body.customer_phone ?? null, body.status ?? null, body.payment_status ?? null, body.notes ?? null, id);
  return c.json({ ok: true });
});

export default app;
