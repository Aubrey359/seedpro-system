import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, scopeBranch, enforceBranch, ownRow, branchScope } from '../auth';
import { nextCounter } from '../db';

const app = new Hono();

function genSaleNumber(): string {
  const n = nextCounter('sale');
  return `SAL-${String(n).padStart(5, '0')}`;
}

function genCreditNoteNumber(): string {
  const n = nextCounter('credit_note');
  return `CN-${String(n).padStart(5, '0')}`;
}

// Tax rates
app.get('/tax-rates', (c) => c.json(db.prepare('SELECT * FROM tax_rates').all()));

app.get('/', (c) => {
  const branchId = scopeBranch(c);
  const from = c.req.query('from');
  const to = c.req.query('to');
  let sql = `SELECT s.*, b.name AS branch_name, c.name AS customer_name2, u.name AS user_name
             FROM sales s JOIN branches b ON b.id=s.branch_id LEFT JOIN customers c ON c.id=s.customer_id LEFT JOIN users u ON u.id=s.user_id WHERE 1=1`;
  const params: any[] = [];
  if (branchId) { sql += ' AND s.branch_id = ?'; params.push(branchId); }
  if (from) { sql += ' AND date(s.created_at) >= ?'; params.push(from); }
  if (to) { sql += ' AND date(s.created_at) <= ?'; params.push(to); }
  sql += ' ORDER BY s.created_at DESC LIMIT 500';
  const rows = db.prepare(sql).all(...params) as any[];
  for (const r of rows) {
    r.items = db.prepare('SELECT si.*, p.name AS product_name FROM sale_items si JOIN products p ON p.id=si.product_id WHERE si.sale_id = ?').all(r.id);
  }
  return c.json(rows);
});

app.get('/:id', (c) => {
  const id = c.req.param('id');
  const sale = ownRow(c, 'SELECT * FROM sales WHERE id = ?', id);
  if (!sale) return c.json({ error: 'Not found' }, 404);
  sale.items = db.prepare('SELECT si.*, p.name AS product_name FROM sale_items si JOIN products p ON p.id=si.product_id WHERE si.sale_id = ?').all(id);
  return c.json(sale);
});

app.post('/', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({
    branch_id: z.number(), customer_id: z.number().optional(), payment_method: z.string().optional(),
    mpesa_ref: z.string().optional(), items: z.array(z.object({
      product_id: z.number(), quantity: z.number(), unit_price: z.number(), tax_type: z.string().optional(),
    })),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  // A branch account can only sell from its own branch.
  d.branch_id = enforceBranch(c, d.branch_id) ?? d.branch_id;

  let subtotal = 0;
  let taxVatable = 0, taxExempt = 0, taxZero = 0;
  const VAT = 0.16;
  for (const it of d.items) {
    const line = it.quantity * it.unit_price;
    subtotal += line;
    const tt = it.tax_type ?? 'vatable';
    if (tt === 'vatable') taxVatable += line * VAT;
    else if (tt === 'exempt') taxExempt += line; // no tax, tracked
    else if (tt === 'zero_rated') taxZero += line;
  }
  const taxTotal = taxVatable; // exempt & zero-rated no tax
  const total = subtotal + taxTotal;

  const saleNumber = genSaleNumber();
  const r = db.prepare(`INSERT INTO sales (sale_number, branch_id, customer_id, user_id, payment_method, mpesa_ref,
    subtotal, tax_vatable, tax_exempt, tax_zero_rated, tax_total, total) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
    .run(saleNumber, d.branch_id, d.customer_id ?? null, Number(user.sub), d.payment_method ?? 'cash', d.mpesa_ref ?? null,
      subtotal, taxVatable, taxExempt, taxZero, taxTotal, total);
  const saleId = Number(r.lastInsertRowid);

  const itemStmt = db.prepare('INSERT INTO sale_items (sale_id, product_id, quantity, unit_price, total, tax_type) VALUES (?, ?, ?, ?, ?, ?)');
  for (const it of d.items) {
    itemStmt.run(saleId, it.product_id, it.quantity, it.unit_price, it.quantity * it.unit_price, it.tax_type ?? 'vatable');
    // deduct stock
    const existing = db.prepare('SELECT id FROM stock_levels WHERE branch_id = ? AND product_id = ?').get(d.branch_id, it.product_id) as any;
    if (existing) db.prepare('UPDATE stock_levels SET quantity = quantity - ?, updated_at = datetime(\'now\') WHERE branch_id = ? AND product_id = ?').run(it.quantity, d.branch_id, it.product_id);
    db.prepare(`INSERT INTO stock_movements (branch_id, product_id, type, quantity, unit_cost, total_cost, reference, user_id) VALUES (?, ?, 'sale', ?, ?, ?, ?, ?)`)
      .run(d.branch_id, it.product_id, it.quantity, it.unit_price, it.quantity * it.unit_price, saleNumber, Number(user.sub));
  }

  // Auto journal entry: debit cash/bank/receivable, credit sales revenue, credit tax payable
  try {
    autoJournalForSale(saleId, d, total, subtotal, taxTotal, saleNumber);
  } catch (e) { console.error('journal err', e); }

  // Update customer balance if credit
  if (d.payment_method === 'credit' && d.customer_id) {
    db.prepare('UPDATE customers SET balance = balance + ? WHERE id = ?').run(total, d.customer_id);
  }

  return c.json({ id: saleId, sale_number: saleNumber, total });
});

function autoJournalForSale(saleId: number, d: any, total: number, subtotal: number, taxTotal: number, saleNumber: string) {
  const n = nextCounter('journal');
  const entryNum = `JE-${String(n).padStart(5, '0')}`;
  const r = db.prepare('INSERT INTO journal_entries (entry_number, date, description, reference) VALUES (?, date(\'now\'), ?, ?)').run(entryNum, `Sale ${saleNumber}`, saleNumber);
  const jeId = Number(r.lastInsertRowid);
  // debit: cash/bank/receivable
  let debitAccount = '1000'; // cash
  if (d.payment_method === 'bank') debitAccount = '1010';
  if (d.payment_method === 'credit') debitAccount = '1020';
  const cashAcc = db.prepare('SELECT id FROM chart_of_accounts WHERE code = ?').get(debitAccount) as any;
  const revAcc = db.prepare('SELECT id FROM chart_of_accounts WHERE code = ?').get('4000') as any;
  const taxAcc = db.prepare('SELECT id FROM chart_of_accounts WHERE code = ?').get('2010') as any;
  if (cashAcc) db.prepare('INSERT INTO journal_lines (journal_entry_id, account_id, debit, credit) VALUES (?, ?, ?, 0)').run(jeId, cashAcc.id, total);
  if (revAcc) db.prepare('INSERT INTO journal_lines (journal_entry_id, account_id, debit, credit) VALUES (?, ?, 0, ?)').run(jeId, revAcc.id, subtotal);
  if (taxAcc && taxTotal > 0) db.prepare('INSERT INTO journal_lines (journal_entry_id, account_id, debit, credit) VALUES (?, ?, 0, ?)').run(jeId, taxAcc.id, taxTotal);
}

// Credit note
app.post('/credit-note', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({ sale_id: z.number().optional(), customer_id: z.number().optional(), amount: z.number(), reason: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  // A branch account can only credit a sale of its own branch.
  const pinned = branchScope(user);
  if (pinned !== null) {
    const sale = d.sale_id ? (db.prepare('SELECT branch_id FROM sales WHERE id = ?').get(d.sale_id) as any) : null;
    if (!sale || Number(sale.branch_id) !== pinned) return c.json({ error: 'Choose a sale from your branch' }, 403);
  }
  const cn = genCreditNoteNumber();
  db.prepare('INSERT INTO credit_notes (credit_note_number, sale_id, customer_id, amount, reason) VALUES (?, ?, ?, ?, ?)').run(cn, d.sale_id ?? null, d.customer_id ?? null, d.amount, d.reason ?? null);
  return c.json({ credit_note_number: cn });
});

app.get('/credit-notes', (c) => {
  const branchId = scopeBranch(c);
  const sql = 'SELECT cn.* FROM credit_notes cn LEFT JOIN sales s ON s.id=cn.sale_id' + (branchId ? ' WHERE s.branch_id = ?' : '') + ' ORDER BY cn.created_at DESC';
  return c.json(db.prepare(sql).all(...(branchId ? [branchId] : [])));
});

export default app;
