import { db } from './db';
import { hashPassword } from './auth';

async function ensureUser(email: string, password: string, name: string, role: string, branchId: number | null) {
  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email) as any;
  if (existing) return;
  const hp = await hashPassword(password);
  db.prepare('INSERT INTO users (email, password_hash, name, role, branch_id) VALUES (?, ?, ?, ?, ?)').run(
    email,
    hp,
    name,
    role,
    branchId,
  );
  console.log(`Created ${role} account: ${email} / ${password}`);
}

async function main() {
  const branches = db.prepare('SELECT id, name FROM branches ORDER BY id').all() as any[];
  const ids = branches.map((b) => b.id);
  const at = (i: number) => ids[i] ?? null;
  const nameOf = (i: number) => branches[i]?.name ?? 'Branch';

  // One signing account per role. The CEO is not tied to a branch and sees all four.
  await ensureUser('ceo@seedpro.co.ke', 'Ceo@2026', 'CEO', 'ceo', null);
  await ensureUser('hr@seedpro.co.ke', 'Hr@2026', 'HR Manager', 'hr', at(0));
  await ensureUser('accounts@seedpro.co.ke', 'Accounts@2026', 'Accounts', 'accountant', at(0));
  await ensureUser('fleet@seedpro.co.ke', 'Fleet@2026', 'Fleet Officer', 'fleet', at(0));
  for (let i = 0; i < Math.min(ids.length, 4); i += 1) {
    const slug = nameOf(i).toLowerCase().replace(/[^a-z0-9]+/g, '');
    await ensureUser(`manager.${slug}@seedpro.co.ke`, 'Manager@2026', `${nameOf(i)} Manager`, 'manager', ids[i]);
    await ensureUser(`cashier.${slug}@seedpro.co.ke`, 'Cashier@2026', `${nameOf(i)} Cashier`, 'cashier', ids[i]);
  }

  // A short sample catalogue, only when the storefront catalogue has not been imported yet.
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
    const stmt = db.prepare(
      'INSERT INTO products (sku, name, category, unit, product_type, cost_price, selling_price, reorder_level, tax_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    );
    for (const p of products) stmt.run(...p);
    console.log('Seeded sample products');
  }

  // Every branch carries every product, so the CEO can compare the four branches.
  const allBranches = db.prepare('SELECT id FROM branches ORDER BY id').all() as any[];
  const allProducts = db.prepare('SELECT id FROM products').all() as any[];
  let created = 0;
  for (const b of allBranches) {
    for (const p of allProducts) {
      const row = db.prepare('SELECT id FROM stock_levels WHERE branch_id = ? AND product_id = ?').get(b.id, p.id);
      if (row) continue;
      const quantity = 20 + ((b.id * 37 + p.id * 11) % 60);
      db.prepare('INSERT INTO stock_levels (branch_id, product_id, quantity) VALUES (?, ?, ?)').run(
        b.id,
        p.id,
        quantity,
      );
      created += 1;
    }
  }
  if (created > 0) console.log(`Seeded ${created} branch stock levels`);

  // Fixed asset sample
  const fa = db.prepare('SELECT COUNT(*) as c FROM fixed_assets').get() as any;
  if (fa.c === 0) {
    db.prepare(
      'INSERT INTO fixed_assets (name, category, branch_id, purchase_date, purchase_cost, salvage_value, useful_life_years) VALUES (?, ?, ?, ?, ?, ?, ?)',
    ).run('Delivery Truck', 'vehicle', at(0), '2024-01-01', 2500000, 250000, 5);
    console.log('Seeded sample fixed asset');
  }
  console.log('Seed complete');
}

main();
