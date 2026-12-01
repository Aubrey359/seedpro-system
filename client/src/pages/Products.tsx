import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Products() {
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState({ sku: '', name: '', category: 'fertilizer', unit: 'pcs', product_type: 'finished', cost_price: 0, selling_price: 0, reorder_level: 0, tax_type: 'vatable' });
  async function load() { setRows(await api('/api/products')); }
  useEffect(() => { load(); }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/products', { method: 'POST', body: JSON.stringify(form) });
    setForm({ sku: '', name: '', category: 'fertilizer', unit: 'pcs', product_type: 'finished', cost_price: 0, selling_price: 0, reorder_level: 0, tax_type: 'vatable' });
    load();
  }
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Products</h1>
      <form onSubmit={add} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
        <input className="border p-2 rounded" placeholder="SKU" value={form.sku} onChange={(e) => setForm({ ...form, sku: e.target.value })} required />
        <input className="border p-2 rounded w-64" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <select className="border p-2 rounded" value={form.category} onChange={(e) => setForm({ ...form, category: e.target.value })}>
          {['fertilizer', 'soluble', 'foliar', 'livestock', 'lime', 'salt', 'raw'].map((c) => <option key={c}>{c}</option>)}
        </select>
        <input className="border p-2 rounded w-20" placeholder="Unit" value={form.unit} onChange={(e) => setForm({ ...form, unit: e.target.value })} />
        <input className="border p-2 rounded w-24" type="number" placeholder="Cost" value={form.cost_price} onChange={(e) => setForm({ ...form, cost_price: Number(e.target.value) })} />
        <input className="border p-2 rounded w-24" type="number" placeholder="Price" value={form.selling_price} onChange={(e) => setForm({ ...form, selling_price: Number(e.target.value) })} />
        <input className="border p-2 rounded w-20" type="number" placeholder="Reorder" value={form.reorder_level} onChange={(e) => setForm({ ...form, reorder_level: Number(e.target.value) })} />
        <select className="border p-2 rounded" value={form.tax_type} onChange={(e) => setForm({ ...form, tax_type: e.target.value })}>
          {['vatable', 'exempt', 'zero_rated'].map((t) => <option key={t}>{t}</option>)}
        </select>
        <button className="bg-green-700 text-white px-4 py-2 rounded">Add</button>
      </form>
      <div className="bg-white rounded shadow overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">SKU</th><th className="p-2 text-left">Name</th><th className="p-2 text-left">Category</th><th className="p-2 text-left">Unit</th><th className="p-2 text-right">Cost</th><th className="p-2 text-right">Price</th><th className="p-2 text-left">Tax</th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.sku}</td><td className="p-2">{r.name}</td><td className="p-2">{r.category}</td><td className="p-2">{r.unit}</td>
                <td className="p-2 text-right">{r.cost_price}</td><td className="p-2 text-right">{r.selling_price}</td><td className="p-2">{r.tax_type}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
