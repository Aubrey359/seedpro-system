import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Customers() {
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState({ name: '', phone: '', email: '', address: '', type: 'retail', credit_limit: 0 });
  async function load() { setRows(await api('/api/customers')); }
  useEffect(() => { load(); }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/customers', { method: 'POST', body: JSON.stringify(form) });
    setForm({ name: '', phone: '', email: '', address: '', type: 'retail', credit_limit: 0 });
    load();
  }
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Customers</h1>
      <form onSubmit={add} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
        <input className="border p-2 rounded" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="border p-2 rounded" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <input className="border p-2 rounded" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} />
        <input className="border p-2 rounded" placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <select className="border p-2 rounded" value={form.type} onChange={(e) => setForm({ ...form, type: e.target.value })}>
          {['retail', 'wholesale', 'credit'].map((t) => <option key={t}>{t}</option>)}
        </select>
        <input className="border p-2 rounded w-24" type="number" placeholder="Credit limit" value={form.credit_limit} onChange={(e) => setForm({ ...form, credit_limit: Number(e.target.value) })} />
        <button className="bg-green-700 text-white px-4 py-2 rounded">Add</button>
      </form>
      <div className="bg-white rounded shadow overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">Name</th><th className="p-2 text-left">Phone</th><th className="p-2 text-left">Email</th><th className="p-2 text-left">Type</th><th className="p-2 text-right">Balance</th><th className="p-2 text-right">Credit Limit</th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t"><td className="p-2">{r.name}</td><td className="p-2">{r.phone}</td><td className="p-2">{r.email}</td><td className="p-2">{r.type}</td><td className="p-2 text-right">{r.balance}</td><td className="p-2 text-right">{r.credit_limit}</td></tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
