import React from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

const nav = [
  { to: '/', label: 'Dashboard' },
  { to: '/branches', label: 'Branches' },
  { to: '/users', label: 'Users' },
  { to: '/products', label: 'Products' },
  { to: '/inventory', label: 'Inventory' },
  { to: '/orders', label: 'Orders' },
  { to: '/sales', label: 'Sales' },
  { to: '/customers', label: 'Customers' },
  { to: '/hr', label: 'HR & Payroll' },
  { to: '/fleet', label: 'Fleet' },
  { to: '/marketing', label: 'Marketing' },
  { to: '/accounting', label: 'Accounting' },
];

export default function Layout() {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  return (
    <div className="flex min-h-screen">
      <aside className="w-56 bg-green-900 text-white p-4 space-y-1">
        <div className="font-bold text-lg mb-4">SeedPro System</div>
        {nav.map((n) => (
          <Link key={n.to} to={n.to} className={`block px-3 py-2 rounded ${loc.pathname === n.to ? 'bg-green-700' : 'hover:bg-green-800'}`}>
            {n.label}
          </Link>
        ))}
        <div className="pt-4 border-t border-green-700 mt-4 text-sm">
          <div className="opacity-80">{user?.name}</div>
          <div className="opacity-60 text-xs">{user?.role}</div>
          <button onClick={() => { logout(); navigate('/login'); }} className="mt-2 text-xs underline">Logout</button>
        </div>
      </aside>
      <main className="flex-1 p-6 bg-gray-50 overflow-auto">
        <Outlet />
      </main>
    </div>
  );
}
