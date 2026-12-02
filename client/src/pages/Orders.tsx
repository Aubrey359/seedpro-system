import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Orders() {
  const [rows, setRows] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [sourceFilter, setSourceFilter] = useState('');
  const [form, setForm] = useState({ source: 'office', branch_id: '', customer_name: '', customer_phone: '', payment_method: 'cash', items: [{ product_id: '', quantity: 1, unit_price: 0 }] });

  async function load() {
    const q = sourceFilter ? `?source=${sourceFilter}` : '';
    setRows(await api(`/api/orders${q}`));
    setBranches(await api('/api/branches'));
    setProducts(await api('/api/products'));
    setCustomers(await api('/api/customers'));
  }
  useEffect(() => { load(); }, [sourceFilter]);

  function addItem() { setForm({ ...form, items: [...form.items, { product_id: '', quantity: 1, unit_price: 0 }] }); }
  function updItem(i: number, k: string, v: any) {
    const items = [...form.items]; items[i] = { ...items[i], [k]: v };
    if (k === 'product_id') {
      const p = products.find((x) => x.id === Number(v));
      if (p) items[i].unit_price = p.selling_price;
    }
    setForm({ ...form, items });
  }
  function removeItem(i: number) { setForm({ ...form, items: form.items.filter((_, idx) => idx !== i) }); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      source: form.source,
      branch_id: form.branch_id ? Number(form.branch_id) : undefined,
      customer_name: form.customer_name,
      customer_phone: form.customer_phone,
      payment_method: form.payment_method,
      items: form.items.map((it) => ({ product_id: Number(it.product_id), quantity: Number(it.quantity), unit_price: Number(it.unit_price) })),
    };
    await api('/api/orders', { method: 'POST', body: JSON.stringify(payload) });
    setForm({ source: 'office', branch_id: '', customer_name: '', customer_phone: '', payment_method: 'cash', items: [{ product_id: '', quantity: 1, unit_price: 0 }] });
    load();
  }

  async function setStatus(id: number, status: string, deduct = false) {
    await api(`/api/orders/${id}/status`, { method: 'PUT', body: JSON.stringify({ status, deduct_stock: deduct }) });
    load();
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Orders</h1>
      <div className="mb-4 flex gap-2">
        <select className="border p-2 rounded" value={sourceFilter} onChange={(e) => setSourceFilter(e.target.value)}>
          <option value="">All sources</option>
          <option value="office">Office</option>
          <option value="website">Website</option>
        </select>
      </div>

      <form onSubmit={submit} className="bg-white p-4 rounded shadow mb-4 space-y-2">
        <h2 className="font-bold">New Order</h2>
        <div className="flex gap-2 flex-wrap">
          <select className="border p-2 rounded" value={form.source} onChange={(e) => setForm({ ...form, source: e.target.value })}>
            <option value="office">Office</option>
            <option value="website">Website</option>
          </select>
          <select className="border p-2 rounded" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
            <option value="">Branch</option>
            {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <input className="border p-2 rounded" placeholder="Customer name" value={form.customer_name} onChange={(e) => setForm({ ...form, customer_name: e.target.value })} />
          <input className="border p-2 rounded" placeholder="Phone" value={form.customer_phone} onChange={(e) => setForm({ ...form, customer_phone: e.target.value })} />
          <select className="border p-2 rounded" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
            {['cash', 'mpesa', 'bank', 'credit'].map((m) => <option key={m}>{m}</option>)}
          </select>
        </div>
        <div className="space-y-2">
          {form.items.map((it, i) => (
            <div key={i} className="flex flex-wrap items-center gap-2">
              <select className="border p-2 rounded w-full min-w-0 sm:w-auto sm:flex-1" value={it.product_id} onChange={(e) => updItem(i, 'product_id', e.target.value)}>
                <option value="">Product</option>
                {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
              <input className="border p-2 rounded w-20" type="number" value={it.quantity} onChange={(e) => updItem(i, 'quantity', e.target.value)} />
              <input className="border p-2 rounded w-24" type="number" value={it.unit_price} onChange={(e) => updItem(i, 'unit_price', e.target.value)} />
              <button type="button" onClick={() => removeItem(i)} className="text-red-600">x</button>
            </div>
          ))}
          <button type="button" onClick={addItem} className="text-green-700 text-sm">+ Add item</button>
        </div>
        <button className="bg-green-700 text-white px-4 py-2 rounded">Create Order</button>
      </form>

      <div className="bg-white rounded shadow overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">Order #</th><th className="p-2 text-left">Source</th><th className="p-2 text-left">Customer</th><th className="p-2 text-left">Status</th><th className="p-2 text-right">Total</th><th className="p-2 text-left">Actions</th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.order_number}</td>
                <td className="p-2">{r.source}</td>
                <td className="p-2">{r.customer_name}</td>
                <td className="p-2">{r.status} / {r.payment_status}</td>
                <td className="p-2 text-right">{r.total}</td>
                <td className="p-2 space-x-1">
                  <button onClick={() => setStatus(r.id, 'confirmed')} className="text-xs text-blue-600">Confirm</button>
                  <button onClick={() => setStatus(r.id, 'shipped', true)} className="text-xs text-purple-600">Ship</button>
                  <button onClick={() => setStatus(r.id, 'delivered')} className="text-xs text-green-600">Deliver</button>
                  <button onClick={() => setStatus(r.id, 'cancelled')} className="text-xs text-red-600">Cancel</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
