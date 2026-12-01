import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Inventory() {
  const [levels, setLevels] = useState<any[]>([]);
  const [movements, setMovements] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [branchFilter, setBranchFilter] = useState('');
  const [mvForm, setMvForm] = useState({ branch_id: '', product_id: '', type: 'purchase', quantity: 0, unit_cost: 0, notes: '' });
  const [trForm, setTrForm] = useState({ from_branch_id: '', to_branch_id: '', product_id: '', quantity: 0 });

  async function load() {
    const q = branchFilter ? `?branch_id=${branchFilter}` : '';
    setLevels(await api(`/api/inventory/levels${q}`));
    setMovements(await api(`/api/inventory/movements${q}`));
    setBranches(await api('/api/branches'));
    setProducts(await api('/api/products'));
  }
  useEffect(() => { load(); }, [branchFilter]);

  async function addMovement(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/inventory/movement', { method: 'POST', body: JSON.stringify({ ...mvForm, branch_id: Number(mvForm.branch_id), product_id: Number(mvForm.product_id), quantity: Number(mvForm.quantity), unit_cost: Number(mvForm.unit_cost) }) });
    setMvForm({ branch_id: '', product_id: '', type: 'purchase', quantity: 0, unit_cost: 0, notes: '' });
    load();
  }
  async function transfer(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/inventory/transfer', { method: 'POST', body: JSON.stringify({ from_branch_id: Number(trForm.from_branch_id), to_branch_id: Number(trForm.to_branch_id), product_id: Number(trForm.product_id), quantity: Number(trForm.quantity) }) });
    setTrForm({ from_branch_id: '', to_branch_id: '', product_id: '', quantity: 0 });
    load();
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Inventory</h1>
      <div className="mb-4">
        <select className="border p-2 rounded" value={branchFilter} onChange={(e) => setBranchFilter(e.target.value)}>
          <option value="">All branches</option>
          {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 mb-4">
        <form onSubmit={addMovement} className="bg-white p-4 rounded shadow space-y-2">
          <h2 className="font-bold">Stock Movement</h2>
          <select className="border p-2 rounded w-full" value={mvForm.branch_id} onChange={(e) => setMvForm({ ...mvForm, branch_id: e.target.value })} required>
            <option value="">Branch</option>
            {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className="border p-2 rounded w-full" value={mvForm.product_id} onChange={(e) => setMvForm({ ...mvForm, product_id: e.target.value })} required>
            <option value="">Product</option>
            {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <select className="border p-2 rounded w-full" value={mvForm.type} onChange={(e) => setMvForm({ ...mvForm, type: e.target.value })}>
            {['purchase', 'sale', 'return', 'damage', 'adjustment', 'production_in'].map((t) => <option key={t}>{t}</option>)}
          </select>
          <input className="border p-2 rounded w-full" type="number" placeholder="Quantity" value={mvForm.quantity} onChange={(e) => setMvForm({ ...mvForm, quantity: Number(e.target.value) })} />
          <input className="border p-2 rounded w-full" type="number" placeholder="Unit cost" value={mvForm.unit_cost} onChange={(e) => setMvForm({ ...mvForm, unit_cost: Number(e.target.value) })} />
          <input className="border p-2 rounded w-full" placeholder="Notes" value={mvForm.notes} onChange={(e) => setMvForm({ ...mvForm, notes: e.target.value })} />
          <button className="bg-green-700 text-white px-4 py-2 rounded">Record</button>
        </form>
        <form onSubmit={transfer} className="bg-white p-4 rounded shadow space-y-2">
          <h2 className="font-bold">Transfer Between Branches</h2>
          <select className="border p-2 rounded w-full" value={trForm.from_branch_id} onChange={(e) => setTrForm({ ...trForm, from_branch_id: e.target.value })} required>
            <option value="">From branch</option>
            {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className="border p-2 rounded w-full" value={trForm.to_branch_id} onChange={(e) => setTrForm({ ...trForm, to_branch_id: e.target.value })} required>
            <option value="">To branch</option>
            {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className="border p-2 rounded w-full" value={trForm.product_id} onChange={(e) => setTrForm({ ...trForm, product_id: e.target.value })} required>
            <option value="">Product</option>
            {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
          </select>
          <input className="border p-2 rounded w-full" type="number" placeholder="Quantity" value={trForm.quantity} onChange={(e) => setTrForm({ ...trForm, quantity: Number(e.target.value) })} />
          <button className="bg-green-700 text-white px-4 py-2 rounded">Transfer</button>
        </form>
      </div>

      <div className="bg-white rounded shadow overflow-auto mb-4">
        <h2 className="font-bold p-4">Stock Levels</h2>
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">Branch</th><th className="p-2 text-left">Product</th><th className="p-2 text-left">SKU</th><th className="p-2 text-right">Qty</th><th className="p-2 text-right">Reorder</th></tr></thead>
          <tbody>
            {levels.map((r: any) => (
              <tr key={r.id} className="border-t"><td className="p-2">{r.branch_name}</td><td className="p-2">{r.product_name}</td><td className="p-2">{r.sku}</td><td className="p-2 text-right">{r.quantity}</td><td className="p-2 text-right">{r.reorder_level}</td></tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="bg-white rounded shadow overflow-auto">
        <h2 className="font-bold p-4">Recent Movements</h2>
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Branch</th><th className="p-2 text-left">Product</th><th className="p-2 text-left">Type</th><th className="p-2 text-right">Qty</th></tr></thead>
          <tbody>
            {movements.slice(0, 50).map((r: any) => (
              <tr key={r.id} className="border-t"><td className="p-2">{r.created_at}</td><td className="p-2">{r.branch_name}</td><td className="p-2">{r.product_name}</td><td className="p-2">{r.type}</td><td className="p-2 text-right">{r.quantity}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
