import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Branches() {
  const [rows, setRows] = useState<any[]>([]);
  const [form, setForm] = useState({ code: '', name: '', address: '', phone: '' });
  async function load() { setRows(await api('/api/branches')); }
  useEffect(() => { load(); }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/branches', { method: 'POST', body: JSON.stringify(form) });
    setForm({ code: '', name: '', address: '', phone: '' });
    load();
  }
  async function del(id: number) { await api(`/api/branches/${id}`, { method: 'DELETE' }); load(); }
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Branches</h1>
      <form onSubmit={add} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
        <input className="border p-2 rounded" placeholder="Code" value={form.code} onChange={(e) => setForm({ ...form, code: e.target.value })} required />
        <input className="border p-2 rounded" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="border p-2 rounded" placeholder="Address" value={form.address} onChange={(e) => setForm({ ...form, address: e.target.value })} />
        <input className="border p-2 rounded" placeholder="Phone" value={form.phone} onChange={(e) => setForm({ ...form, phone: e.target.value })} />
        <button className="bg-green-700 text-white px-4 py-2 rounded">Add</button>
      </form>
      <div className="bg-white rounded shadow overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">Code</th><th className="p-2 text-left">Name</th><th className="p-2 text-left">Address</th><th className="p-2 text-left">Phone</th><th className="p-2"></th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.code}</td><td className="p-2">{r.name}</td><td className="p-2">{r.address}</td><td className="p-2">{r.phone}</td>
                <td className="p-2"><button onClick={() => del(r.id)} className="text-red-600 text-xs">Delete</button></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
