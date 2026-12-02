import { Hono } from 'hono';
import { cors } from 'hono/cors';
import { serve } from 'bun';
import { db } from './db';
import { verifyToken, isCeo } from './auth';
import authRoutes from './routes/auth';
import branchRoutes from './routes/branches';
import userRoutes from './routes/users';
import productRoutes from './routes/products';
import inventoryRoutes from './routes/inventory';
import orderRoutes from './routes/orders';
import saleRoutes from './routes/sales';
import customerRoutes from './routes/customers';
import hrRoutes from './routes/hr';
import fleetRoutes from './routes/fleet';
import marketingRoutes from './routes/marketing';
import accountingRoutes from './routes/accounting';
import publicRoutes from './routes/public';

const app = new Hono();

app.use('*', cors({ origin: '*', credentials: true }));

// Auth middleware
app.use('/api/*', async (c, next) => {
  const path = c.req.path;
  // The storefront posts orders here without logging in; CORS preflights carry no token either.
  if (path === '/api/public' || path.startsWith('/api/public/')) return next();
  if (c.req.method === 'OPTIONS') return next();
  if (path === '/api/auth/login') return next();
  const header = c.req.header('Authorization') || '';
  const token = header.startsWith('Bearer ') ? header.slice(7) : (c.req.query('token') || '');
  if (!token) return c.json({ error: 'Unauthorized' }, 401);
  try {
    const payload = (await verifyToken(token)) as any;
    // Every account except the CEO works inside exactly one branch. Refusing a
    // branch-less token keeps no query from falling back to "all branches".
    if (!isCeo(payload) && !payload.branch_id) {
      return c.json({ error: 'This account is not assigned to a branch' }, 403);
    }
    (c as any).set('user', payload);
    return next();
  } catch {
    return c.json({ error: 'Invalid token' }, 401);
  }
});

app.route('/api/auth', authRoutes);
app.route('/api/branches', branchRoutes);
app.route('/api/users', userRoutes);
app.route('/api/products', productRoutes);
app.route('/api/inventory', inventoryRoutes);
app.route('/api/orders', orderRoutes);
app.route('/api/sales', saleRoutes);
app.route('/api/customers', customerRoutes);
app.route('/api/hr', hrRoutes);
app.route('/api/fleet', fleetRoutes);
app.route('/api/marketing', marketingRoutes);
app.route('/api/accounting', accountingRoutes);
app.route('/api/public', publicRoutes);

// Health
app.get('/api/health', (c) => c.json({ ok: true }));

// Static client (production): serve built files
import { serveStatic } from 'hono/bun';
app.use('/*', serveStatic({ root: './client/dist' }));
app.get('*', async (c) => {
  const f = Bun.file('./client/dist/index.html');
  if (await f.exists()) return c.html(await f.text());
  return c.html('<h1>SeedPro System</h1><p>Build the client first: bun run build</p>');
});

const port = Number(process.env.PORT) || 3001;
console.log(`SeedPro System server running on http://127.0.0.1:${port}`);
serve({ fetch: app.fetch, port, hostname: '127.0.0.1' });
