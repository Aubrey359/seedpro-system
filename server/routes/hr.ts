import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole, scopeBranch, enforceBranch, inBranch, ownRow } from '../auth';
import { nextCounter } from '../db';

const app = new Hono();

// Employees
app.get('/employees', (c) => {
  const branchId = scopeBranch(c);
  let sql = 'SELECT e.*, b.name AS branch_name FROM employees e LEFT JOIN branches b ON b.id=e.branch_id WHERE 1=1';
  const params: any[] = [];
  if (branchId) { sql += ' AND e.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY e.name';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/employees', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'hr', 'manager')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({ employee_number: z.string().optional(), name: z.string(), national_id: z.string().optional(), phone: z.string().optional(), email: z.string().optional(), branch_id: z.number().optional(), position: z.string().optional(), department: z.string().optional(), basic_salary: z.number().optional(), hire_date: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  // A branch account can only add staff to its own branch.
  const branchId = enforceBranch(c, d.branch_id) ?? d.branch_id ?? null;
  const en = d.employee_number || `EMP-${String(nextCounter('employee')).padStart(4, '0')}`;
  const r = db.prepare('INSERT INTO employees (employee_number, name, national_id, phone, email, branch_id, position, department, basic_salary, hire_date) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)').run(en, d.name, d.national_id ?? null, d.phone ?? null, d.email ?? null, branchId, d.position ?? null, d.department ?? null, d.basic_salary ?? 0, d.hire_date ?? null);
  return c.json({ id: r.lastInsertRowid, employee_number: en });
});

app.put('/employees/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'hr', 'manager')) return c.json({ error: 'Forbidden' }, 403);
  const id = c.req.param('id');
  const body = await c.req.json();
  if (!ownRow(c, 'SELECT * FROM employees WHERE id = ?', id)) return c.json({ error: 'Not found' }, 404);
  db.prepare('UPDATE employees SET name=COALESCE(?,name), phone=COALESCE(?,phone), email=COALESCE(?,email), branch_id=COALESCE(?,branch_id), position=COALESCE(?,position), department=COALESCE(?,department), basic_salary=COALESCE(?,basic_salary), status=COALESCE(?,status) WHERE id=?')
    .run(body.name ?? null, body.phone ?? null, body.email ?? null, enforceBranch(c, body.branch_id ?? null), body.position ?? null, body.department ?? null, body.basic_salary ?? null, body.status ?? null, id);
  return c.json({ ok: true });
});

// Attendance
app.get('/attendance', (c) => {
  const employeeId = c.req.query('employee_id');
  const branchId = scopeBranch(c);
  const from = c.req.query('from');
  const to = c.req.query('to');
  let sql = `SELECT a.*, e.name AS employee_name, e.employee_number FROM attendance a JOIN employees e ON e.id=a.employee_id WHERE 1=1`;
  const params: any[] = [];
  if (employeeId) { sql += ' AND a.employee_id = ?'; params.push(employeeId); }
  if (branchId) { sql += ' AND a.branch_id = ?'; params.push(branchId); }
  if (from) { sql += ' AND a.date >= ?'; params.push(from); }
  if (to) { sql += ' AND a.date <= ?'; params.push(to); }
  sql += ' ORDER BY a.date DESC, a.time_in DESC LIMIT 500';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/attendance/clock-in', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({ employee_id: z.number(), branch_id: z.number().optional(), time_in: z.string().optional(), notes: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const emp = ownRow(c, 'SELECT branch_id FROM employees WHERE id = ?', d.employee_id);
  if (!emp) return c.json({ error: 'Employee not in your branch' }, 404);
  const branchId = enforceBranch(c, d.branch_id) ?? emp.branch_id ?? null;
  const today = new Date().toISOString().slice(0, 10);
  const timeIn = d.time_in || new Date().toTimeString().slice(0, 8);
  const r = db.prepare('INSERT INTO attendance (employee_id, branch_id, date, time_in, status, notes) VALUES (?, ?, ?, ?, ?, ?)').run(d.employee_id, branchId, today, timeIn, 'present', d.notes ?? null);
  return c.json({ id: r.lastInsertRowid });
});

app.post('/attendance/clock-out', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ attendance_id: z.number(), time_out: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const row = ownRow(c, 'SELECT * FROM attendance WHERE id = ?', d.attendance_id);
  if (!row) return c.json({ error: 'Not found' }, 404);
  const timeOut = d.time_out || new Date().toTimeString().slice(0, 8);
  // compute hours
  const [h1, m1] = (row.time_in || '00:00:00').split(':').map(Number);
  const [h2, m2] = timeOut.split(':').map(Number);
  const mins = (h2 * 60 + m2) - (h1 * 60 + m1);
  const hours = Math.max(0, mins / 60);
  const overtime = Math.max(0, hours - 8);
  db.prepare('UPDATE attendance SET time_out = ?, hours_worked = ?, overtime_hours = ? WHERE id = ?').run(timeOut, hours, overtime, d.attendance_id);
  return c.json({ ok: true, hours_worked: hours, overtime_hours: overtime });
});

// Leave types
app.get('/leave-types', (c) => c.json(db.prepare('SELECT * FROM leave_types').all()));

// Leave requests
app.get('/leave', (c) => {
  const employeeId = c.req.query('employee_id');
  const branchId = scopeBranch(c);
  let sql = `SELECT lr.*, e.name AS employee_name, lt.name AS leave_type_name FROM leave_requests lr JOIN employees e ON e.id=lr.employee_id JOIN leave_types lt ON lt.id=lr.leave_type_id WHERE 1=1`;
  const params: any[] = [];
  if (employeeId) { sql += ' AND lr.employee_id = ?'; params.push(employeeId); }
  if (branchId) { sql += ' AND e.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY lr.created_at DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/leave', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ employee_id: z.number(), leave_type_id: z.number(), start_date: z.string(), end_date: z.string(), days: z.number(), reason: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  if (!ownRow(c, 'SELECT branch_id FROM employees WHERE id = ?', d.employee_id)) {
    return c.json({ error: 'Employee not in your branch' }, 404);
  }
  const r = db.prepare('INSERT INTO leave_requests (employee_id, leave_type_id, start_date, end_date, days, reason) VALUES (?, ?, ?, ?, ?, ?)').run(d.employee_id, d.leave_type_id, d.start_date, d.end_date, d.days, d.reason ?? null);
  return c.json({ id: r.lastInsertRowid });
});

app.put('/leave/:id', async (c) => {
  const user = (c as any).get('user') as any;
  const id = c.req.param('id');
  const body = await c.req.json();
  const leave = db.prepare('SELECT lr.id, e.branch_id FROM leave_requests lr JOIN employees e ON e.id=lr.employee_id WHERE lr.id = ?').get(id) as any;
  if (!inBranch(c, leave)) return c.json({ error: 'Not found' }, 404);
  db.prepare('UPDATE leave_requests SET status = ?, approved_by = ? WHERE id = ?').run(body.status, Number(user.sub), id);
  return c.json({ ok: true });
});

// Payroll
app.get('/payroll', (c) => {
  const branchId = scopeBranch(c);
  const period = c.req.query('period'); // YYYY-MM
  let sql = `SELECT p.*, e.name AS employee_name, e.employee_number, b.name AS branch_name FROM payroll p JOIN employees e ON e.id=p.employee_id LEFT JOIN branches b ON b.id=p.branch_id WHERE 1=1`;
  const params: any[] = [];
  if (branchId) { sql += ' AND p.branch_id = ?'; params.push(branchId); }
  if (period) { const [y, m] = period.split('-'); sql += ' AND p.period_year = ? AND p.period_month = ?'; params.push(Number(y), Number(m)); }
  sql += ' ORDER BY p.created_at DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/payroll/generate', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'hr', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({ branch_id: z.number().optional(), period_month: z.number(), period_year: z.number() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const branchId = enforceBranch(c, d.branch_id) ?? d.branch_id ?? null;
  let empSql = 'SELECT * FROM employees WHERE status = "active"';
  const params: any[] = [];
  if (branchId) { empSql += ' AND branch_id = ?'; params.push(branchId); }
  const emps = db.prepare(empSql).all(...params) as any[];
  const insert = db.prepare('INSERT INTO payroll (employee_id, branch_id, period_month, period_year, basic_salary, overtime_pay, net_pay) VALUES (?, ?, ?, ?, ?, ?, ?)');
  for (const e of emps) {
    // overtime pay: sum overtime hours * (basic/160) * 1.5
    const att = db.prepare('SELECT COALESCE(SUM(overtime_hours),0) AS oh FROM attendance WHERE employee_id = ? AND strftime("%Y", date) = ? AND strftime("%m", date) = ?').get(e.id, String(d.period_year), String(d.period_month).padStart(2, '0')) as any;
    const oh = att?.oh ?? 0;
    const hourly = (e.basic_salary || 0) / 160;
    const overtimePay = oh * hourly * 1.5;
    const net = (e.basic_salary || 0) + overtimePay;
    insert.run(e.id, e.branch_id, d.period_month, d.period_year, e.basic_salary || 0, overtimePay, net);
  }
  return c.json({ ok: true, count: emps.length });
});

app.put('/payroll/:id', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'hr', 'accountant')) return c.json({ error: 'Forbidden' }, 403);
  const id = c.req.param('id');
  const body = await c.req.json();
  if (!ownRow(c, 'SELECT * FROM payroll WHERE id = ?', id)) return c.json({ error: 'Not found' }, 404);
  db.prepare('UPDATE payroll SET allowances=COALESCE(?,allowances), deductions=COALESCE(?,deductions), overtime_pay=COALESCE(?,overtime_pay), status=COALESCE(?,status), paid_at=COALESCE(?,paid_at) WHERE id=?')
    .run(body.allowances ?? null, body.deductions ?? null, body.overtime_pay ?? null, body.status ?? null, body.paid_at ?? null, id);
  // recompute net
  const row = db.prepare('SELECT * FROM payroll WHERE id = ?').get(id) as any;
  const net = (row.basic_salary || 0) + (row.overtime_pay || 0) + (row.allowances || 0) - (row.deductions || 0);
  db.prepare('UPDATE payroll SET net_pay = ? WHERE id = ?').run(net, id);
  return c.json({ ok: true });
});

export default app;
