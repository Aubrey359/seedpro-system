import React, { useEffect, useState } from 'react';
import { Outlet, Link, useLocation, useNavigate } from 'react-router-dom';
import { useAuth, can, MODULES, roleLabel } from '../lib/auth';

export default function Layout() {
  const { user, logout } = useAuth();
  const loc = useLocation();
  const navigate = useNavigate();
  // The sidebar is a drawer on phones and tablets, and a fixed column on
  // computers (lg). It closes on navigation so the page is usable on a phone.
  const [open, setOpen] = useState(false);

  useEffect(() => { setOpen(false); }, [loc.pathname]);

  const signOut = () => { logout(); navigate('/login'); };
  const nav = MODULES.filter((n) => can(user?.role, n.roles));
  const current = nav.find((n) => n.to === loc.pathname)?.label;
  const scope = user?.branch_name ?? (user?.role === 'ceo' || user?.role === 'admin' ? 'All branches' : '');

  return (
    <div className="min-h-screen bg-gray-50 lg:flex">
      {/* Phone / tablet top bar */}
      <header className="sticky top-0 z-30 flex items-center gap-3 border-b border-green-800 bg-green-900 px-4 py-3 text-white lg:hidden">
        <button
          type="button"
          onClick={() => setOpen(true)}
          aria-label="Open menu"
          aria-expanded={open}
          className="-ml-2 flex h-10 w-10 items-center justify-center rounded text-xl leading-none hover:bg-green-800"
        >
          ☰
        </button>
        <div className="min-w-0 flex-1">
          <div className="truncate text-sm font-semibold">{current ?? 'SeedPro System'}</div>
          <div className="truncate text-[11px] opacity-70">
            {user?.name} · {roleLabel(user?.role)}{scope ? ` · ${scope}` : ''}
          </div>
        </div>
        <button type="button" onClick={signOut} className="rounded px-2 py-2 text-xs underline opacity-90 hover:opacity-100">
          Logout
        </button>
      </header>

      {/* Dimmed backdrop behind the drawer */}
      {open && <div className="fixed inset-0 z-40 bg-black/50 lg:hidden" onClick={() => setOpen(false)} aria-hidden />}

      <aside
        className={`fixed inset-y-0 left-0 z-50 w-64 overflow-y-auto bg-green-900 p-4 text-white transition-transform duration-200 lg:sticky lg:top-0 lg:z-auto lg:h-screen lg:w-56 lg:shrink-0 lg:translate-x-0 ${
          open ? 'translate-x-0' : '-translate-x-full'
        }`}
      >
        <div className="mb-4 flex items-center justify-between">
          <div className="text-lg font-bold">SeedPro System</div>
          <button type="button" onClick={() => setOpen(false)} aria-label="Close menu" className="h-9 w-9 rounded text-xl leading-none hover:bg-green-800 lg:hidden">
            ×
          </button>
        </div>
        <nav className="space-y-1">
          {nav.map((n) => (
            <Link
              key={n.to}
              to={n.to}
              className={`block rounded px-3 py-2 ${loc.pathname === n.to ? 'bg-green-700 font-medium' : 'hover:bg-green-800'}`}
            >
              {n.label}
            </Link>
          ))}
        </nav>
        <div className="mt-4 space-y-1 border-t border-green-700 pt-4 text-sm">
          <div className="opacity-80">{user?.name}</div>
          <div className="text-xs opacity-60">{roleLabel(user?.role)}</div>
          {scope && <div className="text-xs opacity-60">{scope}</div>}
          <button onClick={signOut} className="mt-2 text-xs underline">Logout</button>
        </div>
      </aside>

      <main className="min-w-0 flex-1 p-4 sm:p-6 lg:p-8">
        <Outlet />
      </main>
    </div>
  );
}
