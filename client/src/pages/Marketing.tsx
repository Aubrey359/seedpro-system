import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Marketing() {
  const [visits, setVisits] = useState<any[]>([]);
  const [campaigns, setCampaigns] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [tab, setTab] = useState('visits');
  const [vForm, setVForm] = useState({ customer_id: '', branch_id: '', visit_date: new Date().toISOString().slice(0, 10), purpose: '', notes: '' });
  const [cForm, setCForm] = useState({ name: '', start_date: '', end_date: '', budget: 0, status: 'planned' });

  async function load() {
    setVisits(await api('/api/marketing/visits'));
    setCampaigns(await api('/api/marketing/campaigns'));
    setCustomers(await api('/api/customers'));
    setBranches(await api('/api/branches'));
  }
  useEffect(() => { load(); }, []);

  async function addVisit(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/marketing/visits', { method: 'POST', body: JSON.stringify({ customer_id: vForm.customer_id ? Number(vForm.customer_id) : undefined, branch_id: vForm.branch_id ? Number(vForm.branch_id) : undefined, visit_date: vForm.visit_date, purpose: vForm.purpose, notes: vForm.notes }) });
    setVForm({ customer_id: '', branch_id: '', visit_date: new Date().toISOString().slice(0, 10), purpose: '', notes: '' });
    load();
  }
  async function addCampaign(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/marketing/campaigns', { method: 'POST', body: JSON.stringify({ ...cForm, budget: Number(cForm.budget) }) });
    setCForm({ name: '', start_date: '', end_date: '', budget: 0, status: 'planned' });
    load();
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Marketing</h1>
      <div className="flex gap-2 mb-4">
        {['visits', 'campaigns'].map((t) => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded ${tab === t ? 'bg-green-700 text-white' : 'bg-gray-200'}`}>{t}</button>)}
      </div>

      {tab === 'visits' && (
        <div>
          <form onSubmit={addVisit} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={vForm.customer_id} onChange={(e) => setVForm({ ...vForm, customer_id: e.target.value })}>
              <option value="">Customer</option>
              {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
            <select className="border p-2 rounded" value={vForm.branch_id} onChange={(e) => setVForm({ ...vForm, branch_id: e.target.value })}>
              <option value="">Branch</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={vForm.visit_date} onChange={(e) => setVForm({ ...vForm, visit_date: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Purpose" value={vForm.purpose} onChange={(e) => setVForm({ ...vForm, purpose: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Notes" value={vForm.notes} onChange={(e) => setVForm({ ...vForm, notes: e.target.value })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Log Visit</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Customer</th><th className="p-2 text-left">Branch</th><th className="p-2 text-left">Purpose</th><th className="p-2 text-left">Notes</th></tr></thead>
              <tbody>
                {visits.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.visit_date}</td><td className="p-2">{r.customer_name}</td><td className="p-2">{r.branch_name}</td><td className="p-2">{r.purpose}</td><td className="p-2">{r.notes}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'campaigns' && (
        <div>
          <form onSubmit={addCampaign} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <input className="border p-2 rounded" placeholder="Campaign name" value={cForm.name} onChange={(e) => setCForm({ ...cForm, name: e.target.value })} required />
            <input className="border p-2 rounded" type="date" value={cForm.start_date} onChange={(e) => setCForm({ ...cForm, start_date: e.target.value })} />
            <input className="border p-2 rounded" type="date" value={cForm.end_date} onChange={(e) => setCForm({ ...cForm, end_date: e.target.value })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Budget" value={cForm.budget} onChange={(e) => setCForm({ ...cForm, budget: Number(e.target.value) })} />
            <select className="border p-2 rounded" value={cForm.status} onChange={(e) => setCForm({ ...cForm, status: e.target.value })}>
              {['planned', 'active', 'completed', 'cancelled'].map((s) => <option key={s}>{s}</option>)}
            </select>
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Campaign</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Name</th><th className="p-2 text-left">Start</th><th className="p-2 text-left">End</th><th className="p-2 text-right">Budget</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>
                {campaigns.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.name}</td><td className="p-2">{r.start_date}</td><td className="p-2">{r.end_date}</td><td className="p-2 text-right">{r.budget}</td><td className="p-2">{r.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
