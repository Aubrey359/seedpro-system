import React from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AuthProvider, useAuth, can } from './lib/auth';
import Login from './pages/Login';
import Layout from './components/Layout';
import Dashboard from './pages/Dashboard';
import Branches from './pages/Branches';
import Users from './pages/Users';
import Products from './pages/Products';
import Inventory from './pages/Inventory';
import Orders from './pages/Orders';
import Sales from './pages/Sales';
import Customers from './pages/Customers';
import HR from './pages/HR';
import Fleet from './pages/Fleet';
import Marketing from './pages/Marketing';
import Accounting from './pages/Accounting';

function Loading() {
  return <div className="p-8">Loading...</div>;
}

function Protected({ children }: { children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}

/** A signing account can only open the pages its role is allowed to see. */
function Guard({ roles, children }: { roles: string[]; children: React.ReactNode }) {
  const { user, loading } = useAuth();
  if (loading) return <Loading />;
  if (!user) return <Navigate to="/login" replace />;
  if (!can(user.role, roles)) return <Navigate to="/" replace />;
  return <>{children}</>;
}

export default function App() {
  return (
    <AuthProvider>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/" element={<Protected><Layout /></Protected>}>
          <Route index element={<Dashboard />} />
          <Route path="branches" element={<Guard roles={[]}><Branches /></Guard>} />
          <Route path="users" element={<Guard roles={['hr']}><Users /></Guard>} />
          <Route path="products" element={<Guard roles={['manager', 'accountant']}><Products /></Guard>} />
          <Route path="inventory" element={<Guard roles={['manager', 'cashier', 'accountant']}><Inventory /></Guard>} />
          <Route path="orders" element={<Guard roles={['manager', 'cashier', 'accountant']}><Orders /></Guard>} />
          <Route path="sales" element={<Guard roles={['manager', 'cashier', 'accountant']}><Sales /></Guard>} />
          <Route path="customers" element={<Guard roles={['manager', 'cashier']}><Customers /></Guard>} />
          <Route path="hr" element={<Guard roles={['hr', 'manager']}><HR /></Guard>} />
          <Route path="fleet" element={<Guard roles={['fleet', 'manager']}><Fleet /></Guard>} />
          <Route path="marketing" element={<Guard roles={['manager']}><Marketing /></Guard>} />
          <Route path="accounting" element={<Guard roles={['accountant']}><Accounting /></Guard>} />
        </Route>
      </Routes>
    </AuthProvider>
  );
}
