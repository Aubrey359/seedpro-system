import { Hono } from 'hono';
import { z } from 'zod';
import { db, nextCounter } from '../db';

// Public intake for the storefront. No JWT: the website is anonymous.
// The storefront sends the catalogue slug plus the chosen pack label; the price
// always comes from this database, never from the request body.
const app = new Hono();

const FREE_SHIPPING_AT = Number(process.env.FREE_SHIPPING_AT ?? 10000);
const SHIPPING_FEE = Number(process.env.SHIPPING_FEE ?? 1000);

const lineSchema = z.object({
  id: z.string().min(1).max(120),
  option: z.string().max(80).optional(),
  quantity: z.number().int().min(1).max(99),
});

const orderSchema = z.object({
  email: z.string().email(),
  customer: z
    .object({
      name: z.string().max(120).optional(),
      phone: z.string().max(40).optional(),
      address: z.string().max(240).optional(),
    })
    .optional(),
  notes: z.string().max(1000).optional(),
  items: z.array(lineSchema).min(1).max(100),
});

/** storefront slug + pack label -> ERP SKU (see server/import-products.ts) */
function skuFor(slug: string, option?: string | null): string {
  const base = slug.trim().toLowerCase();
  return option ? `${base}-${option.replace(/\s+/g, '').toLowerCase()}` : base;
}

function findProduct(slug: string, option?: string | null): any | null {
  const base = slug.trim().toLowerCase();
  if (option) return db.prepare('SELECT * FROM products WHERE sku = ? AND is_active = 1').get(skuFor(base, option)) ?? null;
  const single = db.prepare('SELECT * FROM products WHERE sku = ? AND is_active = 1').get(base);
  if (single) return single;
  const variants = db.prepare('SELECT * FROM products WHERE sku LIKE ? AND is_active = 1').all(`${base}-%`) as any[];
  return variants.length === 1 ? variants[0] : null;
}

function resolveCustomer(email: string, name?: string, phone?: string, address?: string): number {
  const address$ = email.trim().toLowerCase();
  let row = db.prepare('SELECT * FROM customers WHERE lower(email) = ? LIMIT 1').get(address$) as any;
  if (!row && phone) row = db.prepare('SELECT * FROM customers WHERE phone = ? LIMIT 1').get(phone.trim()) as any;
  if (row) {
    db.prepare(
      `UPDATE customers SET phone = COALESCE(phone, ?), address = COALESCE(address, ?),
        name = CASE WHEN name IS NULL OR trim(name) = '' THEN ? ELSE name END WHERE id = ?`,
    ).run(phone?.trim() ?? null, address?.trim() ?? null, (name?.trim() || address$.split('@')[0]), row.id);
    return row.id;
  }
  const displayName = name?.trim() || address$.split('@')[0];
  const r = db.prepare('INSERT INTO customers (name, phone, email, address, type) VALUES (?, ?, ?, ?, ?)').run(
    displayName,
    phone?.trim() ?? null,
    address$,
    address?.trim() ?? null,
    'retail',
  );
  return Number(r.lastInsertRowid);
}

/** Orders land on the main branch unless WEBSITE_BRANCH_ID names another one. */
function branchForWebsite(): number | null {
  const configured = Number(process.env.WEBSITE_BRANCH_ID);
  if (Number.isInteger(configured) && configured > 0) return configured;
  const main = db.prepare('SELECT id FROM branches ORDER BY is_main DESC, id LIMIT 1').get() as any;
  return main ? main.id : null;
}

app.get('/health', (c) =>
  c.json({
    ok: true,
    products: (db.prepare('SELECT COUNT(*) AS c FROM products WHERE is_active = 1').get() as any).c,
    free_shipping_at: FREE_SHIPPING_AT,
    shipping_fee: SHIPPING_FEE,
  }),
);

app.post('/orders', async (c) => {
  const body = await c.req.json().catch(() => null);
  const parsed = orderSchema.safeParse(body);
  if (!parsed.success) {
    const first = parsed.error.issues[0];
    return c.json({ error: `${first.path.join('.') || 'order'}: ${first.message}` }, 400);
  }
  const d = parsed.data;

  // Resolve every line before writing anything, so a bad pack cannot half-save an order.
  const lines: { product_id: number; name: string; quantity: number; unit_price: number; total: number }[] = [];
  for (const item of d.items) {
    const product = findProduct(item.id, item.option);
    if (!product) {
      return c.json(
        {
          error: `Unknown product "${item.id}"${item.option ? ` (${item.option})` : ''}. Re-import the storefront catalogue into the ERP (bun run db:import).`,
        },
        409,
      );
    }
    lines.push({
      product_id: product.id,
      name: product.name,
      quantity: item.quantity,
      unit_price: product.selling_price,
      total: item.quantity * product.selling_price,
    });
  }

  const branchId = branchForWebsite();
  const customerId = resolveCustomer(d.email, d.customer?.name, d.customer?.phone, d.customer?.address);
  const subtotal = lines.reduce((s, l) => s + l.total, 0);
  const shipping = subtotal >= FREE_SHIPPING_AT ? 0 : SHIPPING_FEE;
  const tax = 0; // storefront prices are the retail price the customer pays
  const total = subtotal + tax + shipping;

  const orderNumber = `WEB-${String(nextCounter('order')).padStart(5, '0')}`;
  const notes = [`Website order. Shipping: KES ${shipping.toLocaleString('en-KE')}.`, d.notes?.trim()].filter(Boolean).join(' ');
  const r = db
    .prepare(
      `INSERT INTO orders (order_number, source, branch_id, customer_id, customer_name, customer_phone, customer_email,
        status, subtotal, tax, total, payment_method, payment_status, notes, user_id)
       VALUES (?, 'website', ?, ?, ?, ?, ?, 'pending', ?, ?, ?, NULL, 'unpaid', ?, NULL)`,
    )
    .run(
      orderNumber,
      branchId,
      customerId,
      d.customer?.name?.trim() || d.email.trim().toLowerCase().split('@')[0],
      d.customer?.phone?.trim() ?? null,
      d.email.trim().toLowerCase(),
      subtotal,
      tax,
      total,
      notes,
    );
  const orderId = Number(r.lastInsertRowid);

  const stmt = db.prepare('INSERT INTO order_items (order_id, product_id, quantity, unit_price, total) VALUES (?, ?, ?, ?, ?)');
  for (const l of lines) stmt.run(orderId, l.product_id, l.quantity, l.unit_price, l.total);

  return c.json(
    {
      order_id: orderId,
      order_number: orderNumber,
      customer_id: customerId,
      subtotal,
      shipping,
      total,
      items: lines.map((l) => ({ name: l.name, quantity: l.quantity, unit_price: l.unit_price, total: l.total })),
    },
    201,
  );
});

export default app;
