import { db } from './db';
import { hashPassword } from './auth';

async function main() {
  // Admin user
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get('admin@seedpro.co.ke') as any;
  if (!existing) {
    const hp = await hashPassword('admin123');
    db.prepare('INSERT INTO users (email, password_hash, name, role, branch_id) VALUES (?, ?, ?, ?, ?)').run('admin@seedpro.co.ke', hp, 'Admin User', 'admin', 1);
    console.log('Created admin user: admin@seedpro.co.ke / admin123');
  }
  // Manager
  const m = db.prepare('SELECT id FROM users WHERE email = ?').get('manager@seedpro.co.ke') as any;
  if (!m) {
    const hp = await hashPassword('manager123');
    db.prepare('INSERT INTO users (email, password_hash, name, role, branch_id) VALUES (?, ?, ?, ?, ?)').run('manager@seedpro.co.ke', hp, 'Branch Manager', 'manager', 1);
    console.log('Created manager user: manager@seedpro.co.ke / manager123');
  }
  // Cashier
  const c = db.prepare('SELECT id FROM users WHERE email = ?').get('cashier@seedpro.co.ke') as any;
  if (!c) {
    const hp = await hashPassword('cashier123');
    db.prepare('INSERT INTO users (email, password_hash, name, role, branch_id) VALUES (?, ?, ?, ?, ?)').run('cashier@seedpro.co.ke', hp, 'Cashier', 'cashier', 1);
  }
  // Sample products
  const prodCount = db.prepare('SELECT COUNT(*) as c FROM products').get() as any;
  if (prodCount.c === 0) {
    const products = [
      ['FERT-001', 'DAP Fertilizer 50kg', 'fertilizer', 'bag', 'finished', 2800, 3200, 10, 'vatable'],
      ['FERT-002', 'CAN Fertilizer 50kg', 'fertilizer', 'bag', 'finished', 2400, 2800, 10, 'vatable'],
      ['FERT-003', 'Urea 50kg', 'fertilizer', 'bag', 'finished', 2600, 3000, 10, 'vatable'],
      ['SOL-001', 'Siri Planta 1kg', 'soluble', 'kg', 'finished', 450, 600, 20, 'vatable'],
      ['FOL-001', 'Foliar Feed 1L', 'foliar', 'litre', 'finished', 350, 500, 15, 'vatable'],
      ['LIME-001', 'Agricultural Lime 50kg', 'lime', 'bag', 'finished', 800, 1000, 10, 'vatable'],
      ['SALT-001', 'Mineral Salt 25kg', 'salt', 'bag', 'finished', 600, 800, 10, 'vatable'],
      ['LIVE-001', 'Dairy Meal 70kg', 'livestock', 'bag', 'finished', 2200, 2600, 10, 'vatable'],
      ['RAW-001', 'Nitrogen Base', 'raw', 'kg', 'raw_material', 120, 0, 50, 'vatable'],
    ];
    const stmt = db.prepare('INSERT INTO products (sku, name, category, unit, product_type, cost_price, selling_price, reorder_level, tax_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)');
    for (const p of products) stmt.run(...p);
    // stock levels for main branch
    const prods = db.prepare('SELECT id FROM products').all() as any[];
    for (const p of prods) {
      db.prepare('INSERT INTO stock_levels (branch_id, product_id, quantity) VALUES (1, ?, ?)').run(p.id, Math.floor(Math.random() * 50) + 20);
    }
    console.log('Seeded sample products');
  }
  // Fixed asset sample
  const fa = db.prepare('SELECT COUNT(*) as c FROM fixed_assets').get() as any;
  if (fa.c === 0) {
    db.prepare('INSERT INTO fixed_assets (name, category, branch_id, purchase_date, purchase_cost, salvage_value, useful_life_years) VALUES (?, ?, ?, ?, ?, ?, ?)').run('Delivery Truck', 'vehicle', 1, '2024-01-01', 2500000, 250000, 5);
    console.log('Seeded sample fixed asset');
  }
  console.log('Seed complete');
}

main();
