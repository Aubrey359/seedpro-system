import { db } from './db';
// @ts-ignore
const mod: any = await import('file:///C:/Users/Glox/OneDrive/Desktop/seedpro%20ecommerce/src/data/products.ts');
const products = mod.products;

let count = 0;
for (const p of products) {
  const variants = p.options?.values ?? [{ label: '', price: p.price }];
  for (const v of variants) {
    const label = v.label ? ` ${v.label}` : '';
    const sku = `${p.slug}${v.label ? '-' + v.label.replace(/\s+/g, '').toLowerCase() : ''}`;
    const name = `${p.name}${label}`;
    const existing = db.prepare('SELECT id FROM products WHERE sku = ?').get(sku);
    if (existing) continue;
    db.prepare('INSERT INTO products (sku, name, category, unit, product_type, cost_price, selling_price, reorder_level, tax_type) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .run(sku, name, p.category, 'pcs', 'finished', Math.round(v.price * 0.75), v.price, 10, 'vatable');
    // stock level for main branch
    const row = db.prepare('SELECT id FROM products WHERE sku = ?').get(sku) as any;
    db.prepare('INSERT OR IGNORE INTO stock_levels (branch_id, product_id, quantity) VALUES (1, ?, ?)').run(row.id, Math.floor(Math.random() * 60) + 20);
    count++;
  }
}
console.log(`Imported ${count} product variants`);
