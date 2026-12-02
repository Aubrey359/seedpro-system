import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setToken, getToken } from './api';

export interface User {
  id: number;
  email: string;
  name: string;
  role: string;
  branch_id: number | null;
  branch_name?: string | null;
}
interface Ctx { user: User | null; loading: boolean; login: (e: string, p: string) => Promise<void>; logout: () => void; }

const AuthContext = createContext<Ctx>({ user: null, loading: true, login: async () => {}, logout: () => {} });

/** The CEO owns the whole business. `admin` is the older name for the same account. */
export function isCeo(u: User | null | undefined) {
  return !!u && (u.role === 'ceo' || u.role === 'admin');
}

/** Can this signing account open a page that lists `roles`? The CEO always can. */
export function can(role: string | undefined, roles: string[]) {
  if (!role) return false;
  if (role === 'ceo' || role === 'admin') return true;
  return roles.includes(role);
}

/** One entry per page: the signing accounts allowed to open it. */
export const MODULES: { to: string; label: string; roles: string[] }[] = [
  { to: '/', label: 'Dashboard', roles: ['manager', 'accountant', 'hr', 'cashier', 'fleet'] },
  { to: '/branches', label: 'Branches', roles: [] },
  { to: '/users', label: 'Users', roles: ['hr'] },
  { to: '/products', label: 'Products', roles: ['manager', 'accountant'] },
  { to: '/inventory', label: 'Inventory', roles: ['manager', 'cashier', 'accountant'] },
  { to: '/orders', label: 'Orders', roles: ['manager', 'cashier', 'accountant'] },
  { to: '/sales', label: 'Sales', roles: ['manager', 'cashier', 'accountant'] },
  { to: '/customers', label: 'Customers', roles: ['manager', 'cashier'] },
  { to: '/hr', label: 'HR & Payroll', roles: ['hr', 'manager'] },
  { to: '/fleet', label: 'Fleet', roles: ['fleet', 'manager'] },
  { to: '/marketing', label: 'Marketing', roles: ['manager'] },
  { to: '/accounting', label: 'Accounting', roles: ['accountant'] },
];

/** Human label for a role, e.g. `accountant` -> `Accounts`. */
export const ROLE_LABELS: Record<string, string> = {
  ceo: 'CEO',
  admin: 'CEO',
  hr: 'HR',
  manager: 'Manager',
  accountant: 'Accounts',
  cashier: 'Cashier',
  fleet: 'Fleet',
};

export function roleLabel(role: string | undefined) {
  return role ? ROLE_LABELS[role] ?? role : '';
}

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (getToken()) {
      api('/api/auth/me').then((r) => setUser(r.user)).catch(() => setToken(null)).finally(() => setLoading(false));
    } else setLoading(false);
  }, []);
  async function login(email: string, password: string) {
    const r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    setToken(r.token);
    setUser(r.user);
  }
  function logout() { setToken(null); setUser(null); }
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
