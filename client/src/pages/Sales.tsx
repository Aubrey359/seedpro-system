import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Sales() {
  const [rows, setRows] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);
  const [customers, setCustomers] = useState<any[]>([]);
  const [form, setForm] = useState({ branch_id: '', customer_id: '', payment_method: 'cash', mpesa_ref: '', items: [{ product_id: '', quantity: 1, unit_price: 0, tax_type: 'vatable' }] });

  async function load() {
    setRows(await api('/api/sales'));
    setBranches(await api('/api/branches'));
    setProducts(await api('/api/products'));
    setCustomers(await api('/api/customers'));
  }
  useEffect(() => { load(); }, []);

  function addItem() { setForm({ ...form, items: [...form.items, { product_id: '', quantity: 1, unit_price: 0, tax_type: 'vatable' }] }); }
  function updItem(i: number, k: string, v: any) {
    const items = [...form.items]; items[i] = { ...items[i], [k]: v };
    if (k === 'product_id') {
      const p = products.find((x) => x.id === Number(v));
      if (p) { items[i].unit_price = p.selling_price; items[i].tax_type = p.tax_type; }
    }
    setForm({ ...form, items });
  }
  function removeItem(i: number) { setForm({ ...form, items: form.items.filter((_, idx) => idx !== i) }); }

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const payload = {
      branch_id: Number(form.branch_id),
      customer_id: form.customer_id ? Number(form.customer_id) : undefined,
      payment_method: form.payment_method,
      mpesa_ref: form.mpesa_ref || undefined,
      items: form.items.map((it) => ({ product_id: Number(it.product_id), quantity: Number(it.quantity), unit_price: Number(it.unit_price), tax_type: it.tax_type })),
    };
    await api('/api/sales', { method: 'POST', body: JSON.stringify(payload) });
    setForm({ branch_id: '', customer_id: '', payment_method: 'cash', mpesa_ref: '', items: [{ product_id: '', quantity: 1, unit_price: 0, tax_type: 'vatable' }] });
    load();
  }

  const [report, setReport] = useState<any>(null);
  async function loadReport() {
    const r = await api('/api/accounting/reports/sales-by-branch');
    setReport(r);
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Sales</h1>
      <form onSubmit={submit} className="bg-white p-4 rounded shadow mb-4 space-y-2">
        <h2 className="font-bold">New Sale (POS)</h2>
        <div className="flex gap-2 flex-wrap">
          <select className="border p-2 rounded" value={form.branch_id} onChange={(e) => setForm({ ...form, branch_id: e.target.value })} required>
            <option value="">Branch</option>
            {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
          </select>
          <select className="border p-2 rounded" value={form.customer_id} onChange={(e) => setForm({ ...form, customer_id: e.target.value })}>
            <option value="">Walk-in customer</option>
            {customers.map((c: any) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
          <select className="border p-2 rounded" value={form.payment_method} onChange={(e) => setForm({ ...form, payment_method: e.target.value })}>
            {['cash', 'mpesa', 'bank', 'credit'].map((m) => <option key={m}>{m}</option>)}
          </select>
          {form.payment_method === 'mpesa' && <input className="border p-2 rounded" placeholder="M-Pesa ref" value={form.mpesa_ref} onChange={(e) => setForm({ ...form, mpesa_ref: e.target.value })} />}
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
              <select className="border p-2 rounded" value={it.tax_type} onChange={(e) => updItem(i, 'tax_type', e.target.value)}>
                {['vatable', 'exempt', 'zero_rated'].map((t) => <option key={t}>{t}</option>)}
              </select>
              <button type="button" onClick={() => removeItem(i)} className="text-red-600">x</button>
            </div>
          ))}
          <button type="button" onClick={addItem} className="text-green-700 text-sm">+ Add item</button>
        </div>
        <button className="bg-green-700 text-white px-4 py-2 rounded">Record Sale</button>
      </form>

      <div className="bg-white rounded shadow overflow-auto mb-4">
        <h2 className="font-bold p-4">Recent Sales</h2>
        <table className="w-full text-sm">
          <thead className="bg-gray-100"><tr><th className="p-2 text-left">Sale #</th><th className="p-2 text-left">Date</th><th className="p-2 text-left">Branch</th><th className="p-2 text-left">Payment</th><th className="p-2 text-right">Subtotal</th><th className="p-2 text-right">VAT</th><th className="p-2 text-right">Total</th></tr></thead>
          <tbody>
            {rows.map((r: any) => (
              <tr key={r.id} className="border-t">
                <td className="p-2">{r.sale_number}</td><td className="p-2">{r.created_at}</td><td className="p-2">{r.branch_name}</td>
                <td className="p-2">{r.payment_method}{r.mpesa_ref ? ` (${r.mpesa_ref})` : ''}</td>
                <td className="p-2 text-right">{r.subtotal}</td><td className="p-2 text-right">{r.tax_total}</td><td className="p-2 text-right font-bold">{r.total}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <button onClick={loadReport} className="bg-gray-200 px-4 py-2 rounded mb-2">Load Sales by Branch</button>
      {report && (
        <div className="bg-white rounded shadow overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100"><tr><th className="p-2 text-left">Branch</th><th className="p-2 text-right">Sales</th><th className="p-2 text-right">Total</th></tr></thead>
            <tbody>
              {report.map((r: any) => (
                <tr key={r.id} className="border-t"><td className="p-2">{r.name}</td><td className="p-2 text-right">{r.sales_count}</td><td className="p-2 text-right">{r.total}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
