import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, scopeBranch, enforceBranch, ownRow } from '../auth';
import { nextCounter } from '../db';

const app = new Hono();

// Chart of accounts
app.get('/coa', (c) => c.json(db.prepare('SELECT * FROM chart_of_accounts ORDER BY code').all()));
app.post('/coa', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({ code: z.string(), name: z.string(), type: z.string(), parent_id: z.number().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO chart_of_accounts (code, name, type, parent_id) VALUES (?, ?, ?, ?)').run(d.code, d.name, d.type, d.parent_id ?? null);
  return c.json({ ok: true });
});

// Journal entries
app.get('/journals', (c) => {
  const from = c.req.query('from');
  const to = c.req.query('to');
  let sql = 'SELECT je.*, u.name AS user_name FROM journal_entries je LEFT JOIN users u ON u.id=je.user_id WHERE 1=1';
  const params: any[] = [];
  if (from) { sql += ' AND je.date >= ?'; params.push(from); }
  if (to) { sql += ' AND je.date <= ?'; params.push(to); }
  sql += ' ORDER BY je.date DESC, je.id DESC LIMIT 500';
  const rows = db.prepare(sql).all(...params) as any[];
  for (const r of rows) {
    r.lines = db.prepare('SELECT jl.*, coa.code, coa.name AS account_name, coa.type FROM journal_lines jl JOIN chart_of_accounts coa ON coa.id=jl.account_id WHERE jl.journal_entry_id = ?').all(r.id);
  }
  return c.json(rows);
});

app.get('/journals/:id', (c) => {
  const id = c.req.param('id');
  const je = db.prepare('SELECT * FROM journal_entries WHERE id = ?').get(id) as any;
  if (!je) return c.json({ error: 'Not found' }, 404);
  je.lines = db.prepare('SELECT jl.*, coa.code, coa.name AS account_name, coa.type FROM journal_lines jl JOIN chart_of_accounts coa ON coa.id=jl.account_id WHERE jl.journal_entry_id = ?').all(id);
  return c.json(je);
});

app.post('/journals', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({
    date: z.string(), description: z.string().optional(), reference: z.string().optional(),
    lines: z.array(z.object({ account_id: z.number(), debit: z.number().optional(), credit: z.number().optional(), description: z.string().optional() })),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  // validate balance
  const totalDebit = d.lines.reduce((s, l) => s + (l.debit ?? 0), 0);
  const totalCredit = d.lines.reduce((s, l) => s + (l.credit ?? 0), 0);
  if (Math.abs(totalDebit - totalCredit) > 0.001) return c.json({ error: 'Journal not balanced' }, 400);
  const n = nextCounter('journal');
  const entryNum = `JE-${String(n).padStart(5, '0')}`;
  const r = db.prepare('INSERT INTO journal_entries (entry_number, date, description, reference, user_id) VALUES (?, ?, ?, ?, ?)').run(entryNum, d.date, d.description ?? null, d.reference ?? null, Number(user.sub));
  const jeId = Number(r.lastInsertRowid);
  const stmt = db.prepare('INSERT INTO journal_lines (journal_entry_id, account_id, debit, credit, description) VALUES (?, ?, ?, ?, ?)');
  for (const l of d.lines) stmt.run(jeId, l.account_id, l.debit ?? 0, l.credit ?? 0, l.description ?? null);
  return c.json({ id: jeId, entry_number: entryNum });
});

app.delete('/journals/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  db.prepare('DELETE FROM journal_entries WHERE id = ?').run(c.req.param('id'));
  return c.json({ ok: true });
});

// Helper: account balance (sum debit - credit for asset/expense, credit - debit for liability/equity/revenue)
function accountBalance(accountId: number, type: string, from?: string, to?: string): number {
  let sql = 'SELECT COALESCE(SUM(jl.debit),0) AS d, COALESCE(SUM(jl.credit),0) AS c FROM journal_lines jl JOIN journal_entries je ON je.id=jl.journal_entry_id WHERE jl.account_id = ?';
  const params: any[] = [accountId];
  if (from) { sql += ' AND je.date >= ?'; params.push(from); }
  if (to) { sql += ' AND je.date <= ?'; params.push(to); }
  const row = db.prepare(sql).get(...params) as any;
  const d = row?.d ?? 0, cr = row?.c ?? 0;
  if (type === 'asset' || type === 'expense') return d - cr;
  return cr - d;
}

// P&L
app.get('/reports/pl', (c) => {
  const from = c.req.query('from') || '2000-01-01';
  const to = c.req.query('to') || '2100-12-31';
  const accounts = db.prepare('SELECT * FROM chart_of_accounts WHERE type IN ("revenue","expense") AND is_active=1 ORDER BY code').all() as any[];
  const revenue: any[] = [], expenses: any[] = [];
  let totalRevenue = 0, totalExpenses = 0;
  for (const a of accounts) {
    const bal = accountBalance(a.id, a.type, from, to);
    if (a.type === 'revenue') { revenue.push({ ...a, balance: bal }); totalRevenue += bal; }
    else { expenses.push({ ...a, balance: bal }); totalExpenses += bal; }
  }
  return c.json({ from, to, revenue, expenses, totalRevenue, totalExpenses, netProfit: totalRevenue - totalExpenses });
});

// Balance sheet
app.get('/reports/balance-sheet', (c) => {
  const asOf = c.req.query('as_of') || new Date().toISOString().slice(0, 10);
  const accounts = db.prepare('SELECT * FROM chart_of_accounts WHERE is_active=1 ORDER BY code').all() as any[];
  const assets: any[] = [], liabilities: any[] = [], equity: any[] = [];
  let totalAssets = 0, totalLiabilities = 0, totalEquity = 0;
  for (const a of accounts) {
    const bal = accountBalance(a.id, a.type, undefined, asOf);
    if (a.type === 'asset') { assets.push({ ...a, balance: bal }); totalAssets += bal; }
    else if (a.type === 'liability') { liabilities.push({ ...a, balance: bal }); totalLiabilities += bal; }
    else if (a.type === 'equity') { equity.push({ ...a, balance: bal }); totalEquity += bal; }
  }
  return c.json({ as_of: asOf, assets, liabilities, equity, totalAssets, totalLiabilities, totalEquity });
});

// Cash flow (simple: receipts/payments from bank transactions + cash journals)
app.get('/reports/cash-flow', (c) => {
  const from = c.req.query('from') || '2000-01-01';
  const to = c.req.query('to') || '2100-12-31';
  const branchId = scopeBranch(c);
  // Transactions belong to a bank account, and a bank account belongs to a branch.
  const sum = (type: string) =>
    (db
      .prepare(
        `SELECT COALESCE(SUM(bt.amount),0) AS v FROM bank_transactions bt
         JOIN bank_accounts ba ON ba.id = bt.bank_account_id
         WHERE bt.type = ? AND bt.date >= ? AND bt.date <= ?` + (branchId ? ' AND ba.branch_id = ?' : ''),
      )
      .get(...(branchId ? [type, from, to, branchId] : [type, from, to])) as any)?.v ?? 0;
  const deposits = sum('deposit');
  const withdrawals = sum('withdrawal');
  return c.json({ from, to, deposits, withdrawals, net: deposits - withdrawals });
});

// Statement of changes in equity
app.get('/reports/equity-changes', (c) => {
  const from = c.req.query('from') || '2000-01-01';
  const to = c.req.query('to') || '2100-12-31';
  const equityAccounts = db.prepare('SELECT * FROM chart_of_accounts WHERE type="equity" AND is_active=1').all() as any[];
  const rows = equityAccounts.map((a: any) => ({ ...a, balance: accountBalance(a.id, a.type, from, to) }));
  return c.json({ from, to, accounts: rows });
});

// Tax summary
app.get('/reports/tax', (c) => {
  const from = c.req.query('from') || '2000-01-01';
  const to = c.req.query('to') || '2100-12-31';
  const branchId = scopeBranch(c);
  const where = `WHERE date(created_at) >= ? AND date(created_at) <= ?` + (branchId ? ' AND branch_id = ?' : '');
  const args = (extra: any[] = []) => (branchId ? [from, to, branchId, ...extra] : [from, to]) as any[];
  const vatable = db.prepare(`SELECT COALESCE(SUM(tax_vatable),0) AS v, COALESCE(SUM(tax_total),0) AS t FROM sales ${where}`).get(...args()) as any;
  const exempt = db.prepare(`SELECT COALESCE(SUM(tax_exempt),0) AS v FROM sales ${where}`).get(...args()) as any;
  const zero = db.prepare(`SELECT COALESCE(SUM(tax_zero_rated),0) AS v FROM sales ${where}`).get(...args()) as any;
  const totalSales = db.prepare(`SELECT COALESCE(SUM(total),0) AS v FROM sales ${where}`).get(...args()) as any;
  return c.json({
    from, to,
    vatable_base: vatable?.v ?? 0,
    vatable_tax: vatable?.t ?? 0,
    exempt_base: exempt?.v ?? 0,
    zero_rated_base: zero?.v ?? 0,
    total_sales: totalSales?.v ?? 0,
  });
});

// Sales per product / customer / individual / branch
app.get('/reports/sales-by-product', (c) => {
  const from = c.req.query('from'); const to = c.req.query('to'); const branchId = scopeBranch(c);
  let sql = `SELECT p.id, p.name, p.sku, SUM(si.quantity) AS qty, SUM(si.total) AS total
             FROM sale_items si JOIN products p ON p.id=si.product_id JOIN sales s ON s.id=si.sale_id WHERE 1=1`;
  const params: any[] = [];
  if (from) { sql += ' AND date(s.created_at) >= ?'; params.push(from); }
  if (to) { sql += ' AND date(s.created_at) <= ?'; params.push(to); }
  if (branchId) { sql += ' AND s.branch_id = ?'; params.push(branchId); }
  sql += ' GROUP BY p.id ORDER BY total DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.get('/reports/sales-by-customer', (c) => {
  const from = c.req.query('from'); const to = c.req.query('to'); const branchId = scopeBranch(c);
  let sql = `SELECT c.id, c.name, COUNT(s.id) AS sales_count, COALESCE(SUM(s.total),0) AS total
             FROM customers c LEFT JOIN sales s ON s.customer_id=c.id WHERE 1=1`;
  const params: any[] = [];
  if (from) { sql += ' AND date(s.created_at) >= ?'; params.push(from); }
  if (to) { sql += ' AND date(s.created_at) <= ?'; params.push(to); }
  if (branchId) { sql += ' AND s.branch_id = ?'; params.push(branchId); }
  sql += ' GROUP BY c.id ORDER BY total DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.get('/reports/sales-by-individual', (c) => {
  const from = c.req.query('from'); const to = c.req.query('to'); const branchId = scopeBranch(c);
  let sql = `SELECT u.id, u.name, COUNT(s.id) AS sales_count, COALESCE(SUM(s.total),0) AS total
             FROM users u LEFT JOIN sales s ON s.user_id=u.id WHERE 1=1`;
  const params: any[] = [];
  if (from) { sql += ' AND date(s.created_at) >= ?'; params.push(from); }
  if (to) { sql += ' AND date(s.created_at) <= ?'; params.push(to); }
  if (branchId) { sql += ' AND s.branch_id = ?'; params.push(branchId); }
  sql += ' GROUP BY u.id ORDER BY total DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.get('/reports/sales-by-branch', (c) => {
  const from = c.req.query('from'); const to = c.req.query('to'); const branchId = scopeBranch(c);
  let sql = `SELECT b.id, b.name, COUNT(s.id) AS sales_count, COALESCE(SUM(s.total),0) AS total
             FROM branches b LEFT JOIN sales s ON s.branch_id=b.id WHERE 1=1`;
  const params: any[] = [];
  if (from) { sql += ' AND date(s.created_at) >= ?'; params.push(from); }
  if (to) { sql += ' AND date(s.created_at) <= ?'; params.push(to); }
  // A branch account only ever sees its own row.
  if (branchId) { sql += ' AND b.id = ?'; params.push(branchId); }
  sql += ' GROUP BY b.id ORDER BY total DESC';
  return c.json(db.prepare(sql).all(...params));
});

// Bank accounts & transactions
app.get('/bank-accounts', (c) => {
  const branchId = scopeBranch(c);
  const sql = 'SELECT ba.*, b.name AS branch_name FROM bank_accounts ba LEFT JOIN branches b ON b.id=ba.branch_id' +
    (branchId ? ' WHERE ba.branch_id = ?' : '');
  return c.json(db.prepare(sql).all(...(branchId ? [branchId] : [])));
});
app.post('/bank-accounts', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ branch_id: z.number().optional(), bank_name: z.string(), account_number: z.string(), balance: z.number().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO bank_accounts (branch_id, bank_name, account_number, balance) VALUES (?, ?, ?, ?)').run(enforceBranch(c, d.branch_id), d.bank_name, d.account_number, d.balance ?? 0);
  return c.json({ ok: true });
});

app.get('/bank-transactions', (c) => {
  const accountId = c.req.query('account_id');
  const branchId = scopeBranch(c);
  let sql = 'SELECT bt.* FROM bank_transactions bt JOIN bank_accounts ba ON ba.id = bt.bank_account_id WHERE 1=1';
  const params: any[] = [];
  if (accountId) { sql += ' AND bt.bank_account_id = ?'; params.push(accountId); }
  if (branchId) { sql += ' AND ba.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY bt.date DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/bank-transactions', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ bank_account_id: z.number(), date: z.string(), description: z.string().optional(), amount: z.number(), type: z.string() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  // The money must move in an account of this user's branch.
  if (!ownRow(c, 'SELECT * FROM bank_accounts WHERE id = ?', d.bank_account_id)) {
    return c.json({ error: 'Bank account not in your branch' }, 404);
  }
  db.prepare('INSERT INTO bank_transactions (bank_account_id, date, description, amount, type) VALUES (?, ?, ?, ?, ?)').run(d.bank_account_id, d.date, d.description ?? null, d.amount, d.type);
  // update balance
  const delta = d.type === 'deposit' ? d.amount : -d.amount;
  db.prepare('UPDATE bank_accounts SET balance = balance + ? WHERE id = ?').run(delta, d.bank_account_id);
  return c.json({ ok: true });
});

app.put('/bank-transactions/:id/reconcile', async (c) => {
  const id = c.req.param('id');
  const row = ownRow(
    c,
    'SELECT bt.id, ba.branch_id FROM bank_transactions bt JOIN bank_accounts ba ON ba.id = bt.bank_account_id WHERE bt.id = ?',
    id,
  );
  if (!row) return c.json({ error: 'Not found' }, 404);
  db.prepare('UPDATE bank_transactions SET reconciled = 1 WHERE id = ?').run(id);
  return c.json({ ok: true });
});

// Bank reconciliation summary
app.get('/reports/bank-recon', (c) => {
  const accountId = c.req.query('account_id');
  const branchId = scopeBranch(c);
  const unreconciled = db
    .prepare(
      `SELECT bt.* FROM bank_transactions bt JOIN bank_accounts ba ON ba.id = bt.bank_account_id
       WHERE bt.reconciled = 0` + (accountId ? ' AND bt.bank_account_id = ?' : '') + (branchId ? ' AND ba.branch_id = ?' : ''),
    )
    .all(...[...(accountId ? [accountId] : []), ...(branchId ? [branchId] : [])]);
  const account = accountId ? ownRow(c, 'SELECT * FROM bank_accounts WHERE id = ?', accountId) : null;
  return c.json({ account, unreconciled });
});

// Fixed assets
app.get('/fixed-assets', (c) => {
  const branchId = scopeBranch(c);
  const sql = 'SELECT fa.*, b.name AS branch_name FROM fixed_assets fa LEFT JOIN branches b ON b.id=fa.branch_id' +
    (branchId ? ' WHERE fa.branch_id = ?' : '') + ' ORDER BY fa.id';
  return c.json(db.prepare(sql).all(...(branchId ? [branchId] : [])));
});
app.post('/fixed-assets', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({ name: z.string(), category: z.string().optional(), branch_id: z.number().optional(), purchase_date: z.string(), purchase_cost: z.number(), salvage_value: z.number().optional(), useful_life_years: z.number(), depreciation_method: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO fixed_assets (name, category, branch_id, purchase_date, purchase_cost, salvage_value, useful_life_years, depreciation_method) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(d.name, d.category ?? null, enforceBranch(c, d.branch_id), d.purchase_date, d.purchase_cost, d.salvage_value ?? 0, d.useful_life_years, d.depreciation_method ?? 'straight_line');
  return c.json({ ok: true });
});

// Depreciation calculation + schedule generation
app.post('/fixed-assets/:id/depreciate', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const id = c.req.param('id');
  const asset = ownRow(c, 'SELECT * FROM fixed_assets WHERE id = ?', id);
  if (!asset) return c.json({ error: 'Not found' }, 404);
  const annualDep = (asset.purchase_cost - asset.salvage_value) / asset.useful_life_years;
  const monthlyDep = annualDep / 12;
  // generate 12 months from purchase_date
  const start = new Date(asset.purchase_date);
  let accumulated = asset.accumulated_depreciation || 0;
  db.prepare('DELETE FROM depreciation_schedule WHERE fixed_asset_id = ?').run(id);
  const insert = db.prepare('INSERT INTO depreciation_schedule (fixed_asset_id, period, depreciation_amount, accumulated, book_value) VALUES (?, ?, ?, ?, ?)');
  for (let i = 0; i < 12; i++) {
    const d = new Date(start); d.setMonth(d.getMonth() + i);
    const period = d.toISOString().slice(0, 7);
    accumulated += monthlyDep;
    const bookValue = asset.purchase_cost - accumulated;
    insert.run(id, period, monthlyDep, accumulated, bookValue);
  }
  db.prepare('UPDATE fixed_assets SET accumulated_depreciation = ? WHERE id = ?').run(accumulated, id);
  return c.json({ ok: true, monthly_depreciation: monthlyDep, annual_depreciation: annualDep });
});

app.get('/fixed-assets/:id/schedule', (c) => {
  const id = c.req.param('id');
  if (!ownRow(c, 'SELECT * FROM fixed_assets WHERE id = ?', id)) return c.json({ error: 'Not found' }, 404);
  return c.json(db.prepare('SELECT * FROM depreciation_schedule WHERE fixed_asset_id = ? ORDER BY period').all(id));
});

// Disposal of asset
app.post('/fixed-assets/:id/dispose', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const id = c.req.param('id');
  const body = await c.req.json();
  const schema = z.object({ disposal_date: z.string(), disposal_amount: z.number() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const asset = ownRow(c, 'SELECT * FROM fixed_assets WHERE id = ?', id);
  if (!asset) return c.json({ error: 'Not found' }, 404);
  db.prepare('UPDATE fixed_assets SET status = "disposed", disposed_at = ?, disposal_amount = ?, accumulated_depreciation = accumulated_depreciation WHERE id = ?').run(d.disposal_date, d.disposal_amount, id);
  // gain/loss = disposal_amount - book_value
  const bookValue = asset.purchase_cost - (asset.accumulated_depreciation || 0);
  const gainLoss = d.disposal_amount - bookValue;
  return c.json({ ok: true, book_value: bookValue, gain_loss: gainLoss });
});

// Purchases / supplies
app.get('/purchases', (c) => {
  const branchId = scopeBranch(c);
  let sql = 'SELECT p.*, b.name AS branch_name, u.name AS user_name FROM purchases p LEFT JOIN branches b ON b.id=p.branch_id LEFT JOIN users u ON u.id=p.user_id WHERE 1=1';
  const params: any[] = [];
  if (branchId) { sql += ' AND p.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY p.date DESC';
  const rows = db.prepare(sql).all(...params) as any[];
  for (const r of rows) {
    r.items = db.prepare('SELECT pi.*, pr.name AS product_name FROM purchase_items pi JOIN products pr ON pr.id=pi.product_id WHERE pi.purchase_id = ?').all(r.id);
  }
  return c.json(rows);
});

app.post('/purchases', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'manager', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({
    supplier_name: z.string().optional(), branch_id: z.number().optional(), date: z.string(),
    payment_status: z.string().optional(), notes: z.string().optional(),
    items: z.array(z.object({ product_id: z.number(), quantity: z.number(), unit_cost: z.number() })),
  });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const branch = enforceBranch(c, d.branch_id) ?? d.branch_id ?? null;
  const total = d.items.reduce((s, it) => s + it.quantity * it.unit_cost, 0);
  const n = nextCounter('purchase');
  const pn = `PUR-${String(n).padStart(5, '0')}`;
  const r = db.prepare('INSERT INTO purchases (purchase_number, supplier_name, branch_id, date, total, payment_status, notes, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(pn, d.supplier_name ?? null, branch, d.date, total, d.payment_status ?? 'unpaid', d.notes ?? null, Number(user.sub));
  const pid = Number(r.lastInsertRowid);
  const stmt = db.prepare('INSERT INTO purchase_items (purchase_id, product_id, quantity, unit_cost, total) VALUES (?, ?, ?, ?, ?)');
  for (const it of d.items) {
    stmt.run(pid, it.product_id, it.quantity, it.unit_cost, it.quantity * it.unit_cost);
    // add stock
    const existing = db.prepare('SELECT id FROM stock_levels WHERE branch_id = ? AND product_id = ?').get(branch ?? 1, it.product_id) as any;
    if (existing) db.prepare('UPDATE stock_levels SET quantity = quantity + ?, updated_at = datetime(\'now\') WHERE branch_id = ? AND product_id = ?').run(it.quantity, branch ?? 1, it.product_id);
    else db.prepare('INSERT INTO stock_levels (branch_id, product_id, quantity) VALUES (?, ?, ?)').run(branch ?? 1, it.product_id, it.quantity);
    db.prepare(`INSERT INTO stock_movements (branch_id, product_id, type, quantity, unit_cost, total_cost, reference, user_id) VALUES (?, ?, 'purchase', ?, ?, ?, ?, ?)`).run(branch ?? 1, it.product_id, it.quantity, it.unit_cost, it.quantity * it.unit_cost, pn, Number(user.sub));
  }
  return c.json({ id: pid, purchase_number: pn, total });
});

// Raw materials & finished products are products with product_type; expose filter
app.get('/products-by-type/:type', (c) => {
  return c.json(db.prepare('SELECT * FROM products WHERE product_type = ? AND is_active = 1 ORDER BY name').all(c.req.param('type')));
});

// Stock valuation (cost)
app.get('/reports/stock-valuation', (c) => {
  const branchId = scopeBranch(c);
  let sql = `SELECT sl.branch_id, b.name AS branch_name, p.id AS product_id, p.name, p.sku, p.cost_price, sl.quantity, (sl.quantity * p.cost_price) AS value
             FROM stock_levels sl JOIN products p ON p.id=sl.product_id JOIN branches b ON b.id=sl.branch_id WHERE 1=1`;
  const params: any[] = [];
  if (branchId) { sql += ' AND sl.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY p.name';
  const rows = db.prepare(sql).all(...params) as any[];
  const total = rows.reduce((s: number, r: any) => s + (r.value || 0), 0);
  return c.json({ rows, total });
});

// Dashboard summary
app.get('/dashboard', (c) => {
  const branchId = scopeBranch(c);
  const today = new Date().toISOString().slice(0, 10);
  const salesToday = db.prepare(`SELECT COALESCE(SUM(total),0) AS v, COUNT(*) AS c FROM sales WHERE date(created_at) = ?` + (branchId ? ' AND branch_id = ?' : '')).get(...(branchId ? [today, branchId] : [today])) as any;
  const ordersPending = db.prepare(`SELECT COUNT(*) AS c FROM orders WHERE status = 'pending'` + (branchId ? ' AND branch_id = ?' : '')).get(...(branchId ? [branchId] : [])) as any;
  const lowStock = db.prepare(`SELECT COUNT(*) AS c FROM stock_levels sl JOIN products p ON p.id=sl.product_id WHERE sl.quantity <= p.reorder_level` + (branchId ? ' AND sl.branch_id = ?' : '')).get(...(branchId ? [branchId] : [])) as any;
  const employees = db.prepare(`SELECT COUNT(*) AS c FROM employees WHERE status = 'active'` + (branchId ? ' AND branch_id = ?' : '')).get(...(branchId ? [branchId] : [])) as any;
  return c.json({
    sales_today: salesToday?.v ?? 0,
    sales_count_today: salesToday?.c ?? 0,
    orders_pending: ordersPending?.c ?? 0,
    low_stock: lowStock?.c ?? 0,
    employees: employees?.c ?? 0,
  });
});

export default app;
