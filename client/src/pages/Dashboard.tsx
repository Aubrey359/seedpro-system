import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth, isCeo } from '../lib/auth';

export default function Dashboard() {
  const { user } = useAuth();
  const ceo = isCeo(user);
  const [data, setData] = useState<any>(null);
  const [lowStock, setLowStock] = useState<any[]>([]);
  const [byBranch, setByBranch] = useState<any[]>([]);

  useEffect(() => {
    api('/api/accounting/dashboard').then(setData).catch(() => {});
    api('/api/inventory/low-stock').then(setLowStock).catch(() => {});
  }, []);

  // The CEO watches all four branches; everyone else only ever sees their own.
  useEffect(() => {
    if (!ceo) { setByBranch([]); return; }
    api('/api/branches')
      .then(async (branches: any[]) => {
        const out: any[] = [];
        for (const b of branches) {
          try {
            out.push({ ...b, ...(await api(`/api/accounting/dashboard?branch_id=${b.id}`)) });
          } catch {
            out.push(b);
          }
        }
        setByBranch(out);
      })
      .catch(() => {});
  }, [ceo]);

  if (!data) return <div>Loading...</div>;

  const cards = [
    { label: 'Sales Today', value: `KES ${Number(data.sales_today).toLocaleString()}` },
    { label: 'Sales Count Today', value: data.sales_count_today },
    { label: 'Pending Orders', value: data.orders_pending },
    { label: 'Low Stock Items', value: data.low_stock },
    { label: 'Active Employees', value: data.employees },
  ];

  const money = (v: any) => `KES ${Number(v || 0).toLocaleString()}`;

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Dashboard</h1>
      <p className="text-sm text-gray-500 mb-4">
        {user?.name} · {ceo ? 'All four branches' : user?.branch_name ?? 'Your branch'}
      </p>

      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {cards.map((c) => (
          <div key={c.label} className="bg-white p-4 rounded shadow">
            <div className="text-sm text-gray-500">{c.label}</div>
            <div className="text-xl font-bold">{c.value}</div>
          </div>
        ))}
      </div>

      {ceo && byBranch.length > 0 && (
        <div className="bg-white p-4 rounded shadow mb-6 overflow-auto">
          <h2 className="font-bold mb-2">Branches</h2>
          <table className="w-full text-sm">
            <thead>
              <tr className="text-left border-b">
                <th className="p-2">Branch</th>
                <th className="p-2">Sales Today</th>
                <th className="p-2">Sales</th>
                <th className="p-2">Pending Orders</th>
                <th className="p-2">Low Stock</th>
                <th className="p-2">Active Staff</th>
              </tr>
            </thead>
            <tbody>
              {byBranch.map((b: any) => (
                <tr key={b.id} className="border-b">
                  <td className="p-2 font-medium">{b.name}</td>
                  <td className="p-2">{money(b.sales_today)}</td>
                  <td className="p-2">{b.sales_count_today ?? 0}</td>
                  <td className="p-2">{b.orders_pending ?? 0}</td>
                  <td className="p-2">{b.low_stock ?? 0}</td>
                  <td className="p-2">{b.employees ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}

      {lowStock.length > 0 && (
        <div className="bg-white p-4 rounded shadow overflow-auto">
          <h2 className="font-bold mb-2">Low Stock</h2>
          <table className="w-full text-sm">
            <thead><tr className="text-left border-b"><th>Product</th><th>Branch</th><th>Qty</th><th>Reorder</th></tr></thead>
            <tbody>
              {lowStock.map((r: any) => (
                <tr key={r.id} className="border-b"><td>{r.product_name}</td><td>{r.branch_name}</td><td>{r.quantity}</td><td>{r.reorder_level}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
