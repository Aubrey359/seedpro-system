import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Users() {
  const [rows, setRows] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [form, setForm] = useState({ email: '', password: '', name: '', role: 'cashier', branch_id: '' });
  async function load() {
    setRows(await api('/api/users'));
    setBranches(await api('/api/branches'));
  }
  useEffect(() => { load(); }, []);
  async function add(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/users', { method: 'POST', body: JSON.stringify({ ...form, branch_id: form.branch_id ? Number(form.branch_id) : undefined }) });
    setForm({ email: '', password: '', name: '', role: 'cashier', branch_id: '' });
    load();
  }
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Users</h1>
      <form onSubmit={add} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
        <input className="border p-2 rounded" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
        <input className="border p-2 rounded" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
        <input className="border p-2 rounded" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
        <select className="border p-2 rounded" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
          {['admin', 'manager', 'cashier', 'hr', 'accountant', 'fleet'].map((r) => <option key={r}>{r}</option>)}
        </select>
        <select className="border p-2 rounded" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })}>
          <option value="">Branch</option>
          {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
        </select>
        <button className="bg-green-700 text-white px-4 py-2 rounded">Add</button>
      </form>
      <div className="bg-white rounded shadow overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">Name</th><th className="p-2 text-left">Email</th><th className="p-2 text-left">Role</th><th className="p-2 text-left">Branch</th><th className="p-2 text-left">Active</th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.name}</td><td className="p-2">{r.email}</td><td className="p-2">{r.role}</td><td className="p-2">{r.branch_id}</td><td className="p-2">{r.is_active ? 'Yes' : 'No'}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
