import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';
import { useAuth, isCeo, roleLabel } from '../lib/auth';

const ROLE_OPTIONS = ['ceo', 'hr', 'manager', 'accountant', 'cashier', 'fleet'];

const ROLE_HINTS: Record<string, string> = {
  ceo: 'Sees every branch and every module',
  hr: 'Staff, attendance, leave and payroll',
  manager: 'Own branch: sales, stock, orders, customers',
  accountant: 'Own branch books, reports, tax, bank',
  cashier: 'Own branch: till sales, orders, stock check',
  fleet: 'Own branch vehicles, fuel, service, keys',
};

export default function Users() {
  const { user } = useAuth();
  const ceo = isCeo(user);
  const [rows, setRows] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [err, setErr] = useState('');
  const [form, setForm] = useState({ email: '', password: '', name: '', role: 'manager', branch_id: '' });

  async function load() {
    try {
      setRows(await api('/api/users'));
      setBranches(await api('/api/branches'));
    } catch (e: any) {
      setErr(e.message);
    }
  }
  useEffect(() => { load(); }, []);

  async function add(e: React.FormEvent) {
    e.preventDefault();
    setErr('');
    try {
      await api('/api/users', {
        method: 'POST',
        body: JSON.stringify({
          ...form,
          branch_id: form.role === 'ceo' ? undefined : form.branch_id ? Number(form.branch_id) : undefined,
        }),
      });
      setForm({ email: '', password: '', name: '', role: 'manager', branch_id: '' });
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  async function toggleActive(r: any) {
    try {
      await api(`/api/users/${r.id}`, {
        method: 'PUT',
        body: JSON.stringify({ is_active: !r.is_active }),
      });
      load();
    } catch (e: any) {
      setErr(e.message);
    }
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-1">Users</h1>
      <p className="text-sm text-gray-500 mb-4">
        {ceo ? 'Each person signs in with their own account. Only the CEO can create or change accounts.' : 'Staff in your branch.'}
      </p>
      {err && <div className="mb-4 rounded bg-red-50 p-3 text-sm text-red-700">{err}</div>}

      {ceo && (
        <form onSubmit={add} className="bg-white p-4 rounded shadow mb-6 flex gap-2 flex-wrap">
          <input className="border p-2 rounded" placeholder="Name" value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} required />
          <input className="border p-2 rounded" type="email" placeholder="Email" value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} required />
          <input className="border p-2 rounded" type="password" placeholder="Password" value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} required />
          <select className="border p-2 rounded" value={form.role} onChange={(e) => setForm({ ...form, role: e.target.value })}>
            {ROLE_OPTIONS.map((r) => <option key={r} value={r}>{roleLabel(r)}</option>)}
          </select>
          <select
            className="border p-2 rounded"
            value={form.branch_id}
            onChange={(e) => setForm({ ...form, branch_id: e.target.value })}
            disabled={form.role === 'ceo'}
          >
            <option value="">{form.role === 'ceo' ? 'All branches' : 'Branch'}</option>
            {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <button className="bg-green-700 text-white px-4 py-2 rounded">Add account</button>
          <div className="w-full text-xs text-gray-500">{ROLE_HINTS[form.role]}</div>
        </form>
      )}

      <div className="bg-white rounded shadow overflow-auto">
        <table className="w-full text-sm">
          <thead className="bg-gray-100">
            <tr>
              <th className="p-2 text-left">Name</th>
              <th className="p-2 text-left">Email</th>
              <th className="p-2 text-left">Signs in as</th>
              <th className="p-2 text-left">Branch</th>
              <th className="p-2 text-left">Active</th>
              {ceo && <th className="p-2" />}
            </tr>
          </thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.name}</td>
                <td className="p-2">{r.email}</td>
                <td className="p-2">{roleLabel(r.role)}</td>
                <td className="p-2">{r.branch_name ?? 'All branches'}</td>
                <td className="p-2">{r.is_active ? 'Yes' : 'No'}</td>
                {ceo && (
                  <td className="p-2 text-right">
                    <button onClick={() => toggleActive(r)} className="text-xs underline text-green-800">
                      {r.is_active ? 'Disable' : 'Enable'}
                    </button>
                  </td>
                )}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  );
}
