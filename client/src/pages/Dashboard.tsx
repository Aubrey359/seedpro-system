import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Dashboard() {
  const [data, setData] = useState<any>(null);
  const [lowStock, setLowStock] = useState<any[]>([]);
  useEffect(() => {
    api('/api/accounting/dashboard').then(setData).catch(() => {});
    api('/api/inventory/low-stock').then(setLowStock).catch(() => {});
  }, []);
  if (!data) return <div>Loading...</div>;
  const cards = [
    { label: 'Sales Today', value: `KES ${Number(data.sales_today).toLocaleString()}` },
    { label: 'Sales Count Today', value: data.sales_count_today },
    { label: 'Pending Orders', value: data.orders_pending },
    { label: 'Low Stock Items', value: data.low_stock },
    { label: 'Active Employees', value: data.employees },
  ];
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Dashboard</h1>
      <div className="grid grid-cols-2 md:grid-cols-5 gap-4 mb-6">
        {cards.map((c) => (
          <div key={c.label} className="bg-white p-4 rounded shadow">
            <div className="text-sm text-gray-500">{c.label}</div>
            <div className="text-xl font-bold">{c.value}</div>
          </div>
        ))}
      </div>
      {lowStock.length > 0 && (
        <div className="bg-white p-4 rounded shadow">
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
