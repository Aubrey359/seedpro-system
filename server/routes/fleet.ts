import { Hono } from 'hono';
import { z } from 'zod';
import { db } from '../db';
import { hasRole } from '../auth';

const app = new Hono();

// Vehicles
app.get('/vehicles', (c) => {
  const branchId = c.req.query('branch_id');
  let sql = 'SELECT v.*, b.name AS branch_name FROM vehicles v LEFT JOIN branches b ON b.id=v.branch_id WHERE 1=1';
  const params: any[] = [];
  if (branchId) { sql += ' AND v.branch_id = ?'; params.push(branchId); }
  sql += ' ORDER BY v.registration';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/vehicles', async (c) => {
  const user = (c as any).get('user') as any;
  if (!hasRole(user, 'admin', 'fleet', 'manager')) return c.json({ error: 'Forbidden' }, 403);
  const body = await c.req.json();
  const schema = z.object({ registration: z.string(), make: z.string().optional(), model: z.string().optional(), year: z.number().optional(), branch_id: z.number().optional(), purchase_date: z.string().optional(), purchase_cost: z.number().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const r = db.prepare('INSERT INTO vehicles (registration, make, model, year, branch_id, purchase_date, purchase_cost) VALUES (?, ?, ?, ?, ?, ?, ?)').run(d.registration, d.make ?? null, d.model ?? null, d.year ?? null, d.branch_id ?? null, d.purchase_date ?? null, d.purchase_cost ?? 0);
  return c.json({ id: r.lastInsertRowid });
});

app.put('/vehicles/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  db.prepare('UPDATE vehicles SET status=COALESCE(?,status), branch_id=COALESCE(?,branch_id) WHERE id=?').run(body.status ?? null, body.branch_id ?? null, id);
  return c.json({ ok: true });
});

// Fuel logs
app.get('/fuel', (c) => {
  const vehicleId = c.req.query('vehicle_id');
  let sql = 'SELECT f.*, v.registration FROM fuel_logs f JOIN vehicles v ON v.id=f.vehicle_id WHERE 1=1';
  const params: any[] = [];
  if (vehicleId) { sql += ' AND f.vehicle_id = ?'; params.push(vehicleId); }
  sql += ' ORDER BY f.date DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/fuel', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({ vehicle_id: z.number(), branch_id: z.number().optional(), date: z.string(), liters: z.number(), cost_per_liter: z.number(), odometer: z.number().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  const total = d.liters * d.cost_per_liter;
  db.prepare('INSERT INTO fuel_logs (vehicle_id, branch_id, date, liters, cost_per_liter, total_cost, odometer, user_id) VALUES (?, ?, ?, ?, ?, ?, ?, ?)').run(d.vehicle_id, d.branch_id ?? null, d.date, d.liters, d.cost_per_liter, total, d.odometer ?? null, Number(user.sub));
  // auto expense journal
  return c.json({ ok: true, total_cost: total });
});

// Service records
app.get('/service', (c) => {
  const vehicleId = c.req.query('vehicle_id');
  let sql = 'SELECT s.*, v.registration FROM service_records s JOIN vehicles v ON v.id=s.vehicle_id WHERE 1=1';
  const params: any[] = [];
  if (vehicleId) { sql += ' AND s.vehicle_id = ?'; params.push(vehicleId); }
  sql += ' ORDER BY s.date DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/service', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ vehicle_id: z.number(), date: z.string(), type: z.string(), description: z.string().optional(), cost: z.number().optional(), next_service_date: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO service_records (vehicle_id, date, type, description, cost, next_service_date) VALUES (?, ?, ?, ?, ?, ?)').run(d.vehicle_id, d.date, d.type, d.description ?? null, d.cost ?? 0, d.next_service_date ?? null);
  return c.json({ ok: true });
});

// Repairs
app.get('/repairs', (c) => {
  const vehicleId = c.req.query('vehicle_id');
  let sql = 'SELECT r.*, v.registration FROM repairs r JOIN vehicles v ON v.id=r.vehicle_id WHERE 1=1';
  const params: any[] = [];
  if (vehicleId) { sql += ' AND r.vehicle_id = ?'; params.push(vehicleId); }
  sql += ' ORDER BY r.date DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/repairs', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ vehicle_id: z.number(), date: z.string(), description: z.string(), cost: z.number().optional(), status: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO repairs (vehicle_id, date, description, cost, status) VALUES (?, ?, ?, ?, ?)').run(d.vehicle_id, d.date, d.description, d.cost ?? 0, d.status ?? 'pending');
  return c.json({ ok: true });
});

app.put('/repairs/:id', async (c) => {
  const id = c.req.param('id');
  const body = await c.req.json();
  db.prepare('UPDATE repairs SET status=COALESCE(?,status), cost=COALESCE(?,cost) WHERE id=?').run(body.status ?? null, body.cost ?? null, id);
  return c.json({ ok: true });
});

// Insurance
app.get('/insurance', (c) => {
  const vehicleId = c.req.query('vehicle_id');
  let sql = 'SELECT i.*, v.registration FROM insurance i JOIN vehicles v ON v.id=i.vehicle_id WHERE 1=1';
  const params: any[] = [];
  if (vehicleId) { sql += ' AND i.vehicle_id = ?'; params.push(vehicleId); }
  return c.json(db.prepare(sql).all(...params));
});

app.post('/insurance', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ vehicle_id: z.number(), provider: z.string().optional(), policy_number: z.string().optional(), start_date: z.string(), end_date: z.string(), premium: z.number().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO insurance (vehicle_id, provider, policy_number, start_date, end_date, premium) VALUES (?, ?, ?, ?, ?, ?)').run(d.vehicle_id, d.provider ?? null, d.policy_number ?? null, d.start_date, d.end_date, d.premium ?? 0);
  return c.json({ ok: true });
});

// Key in/out
app.get('/keys', (c) => {
  const vehicleId = c.req.query('vehicle_id');
  let sql = 'SELECT vk.*, v.registration, u.name AS user_name FROM vehicle_keys vk JOIN vehicles v ON v.id=vk.vehicle_id JOIN users u ON u.id=vk.user_id WHERE 1=1';
  const params: any[] = [];
  if (vehicleId) { sql += ' AND vk.vehicle_id = ?'; params.push(vehicleId); }
  sql += ' ORDER BY vk.checked_out_at DESC';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/keys/checkout', async (c) => {
  const user = (c as any).get('user') as any;
  const body = await c.req.json();
  const schema = z.object({ vehicle_id: z.number(), user_id: z.number().optional(), notes: z.string().optional() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO vehicle_keys (vehicle_id, user_id, notes) VALUES (?, ?, ?)').run(d.vehicle_id, d.user_id ?? Number(user.sub), d.notes ?? null);
  return c.json({ ok: true });
});

app.post('/keys/:id/checkin', async (c) => {
  db.prepare('UPDATE vehicle_keys SET checked_in_at = datetime(\'now\') WHERE id = ?').run(c.req.param('id'));
  return c.json({ ok: true });
});

// Locations (tracking)
app.get('/locations', (c) => {
  const vehicleId = c.req.query('vehicle_id');
  let sql = 'SELECT vl.*, v.registration FROM vehicle_locations vl JOIN vehicles v ON v.id=vl.vehicle_id WHERE 1=1';
  const params: any[] = [];
  if (vehicleId) { sql += ' AND vl.vehicle_id = ?'; params.push(vehicleId); }
  sql += ' ORDER BY vl.recorded_at DESC LIMIT 200';
  return c.json(db.prepare(sql).all(...params));
});

app.post('/locations', async (c) => {
  const body = await c.req.json();
  const schema = z.object({ vehicle_id: z.number(), lat: z.number(), lng: z.number() });
  const parsed = schema.safeParse(body);
  if (!parsed.success) return c.json({ error: parsed.error.flatten() }, 400);
  const d = parsed.data;
  db.prepare('INSERT INTO vehicle_locations (vehicle_id, lat, lng) VALUES (?, ?, ?)').run(d.vehicle_id, d.lat, d.lng);
  return c.json({ ok: true });
});

// Fleet summary / fuel consumption per vehicle
app.get('/summary', (c) => {
  const rows = db.prepare(`SELECT v.id, v.registration, v.make, v.model,
    COALESCE((SELECT SUM(total_cost) FROM fuel_logs WHERE vehicle_id=v.id),0) AS total_fuel_cost,
    COALESCE((SELECT SUM(liters) FROM fuel_logs WHERE vehicle_id=v.id),0) AS total_liters,
    COALESCE((SELECT SUM(cost) FROM service_records WHERE vehicle_id=v.id),0) AS total_service_cost,
    COALESCE((SELECT SUM(cost) FROM repairs WHERE vehicle_id=v.id),0) AS total_repair_cost
    FROM vehicles v ORDER BY v.registration`).all();
  return c.json(rows);
});

export default app;
