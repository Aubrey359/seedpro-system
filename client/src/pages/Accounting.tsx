import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Accounting() {
  const [tab, setTab] = useState('dashboard');
  const tabs = ['dashboard', 'coa', 'journals', 'pl', 'balancesheet', 'cashflow', 'tax', 'salesreports', 'bank', 'assets', 'purchases', 'stockval'];

  // Data states
  const [coa, setCoa] = useState<any[]>([]);
  const [journals, setJournals] = useState<any[]>([]);
  const [pl, setPl] = useState<any>(null);
  const [bs, setBs] = useState<any>(null);
  const [cf, setCf] = useState<any>(null);
  const [tax, setTax] = useState<any>(null);
  const [salesByProduct, setSalesByProduct] = useState<any[]>([]);
  const [salesByCustomer, setSalesByCustomer] = useState<any[]>([]);
  const [salesByIndividual, setSalesByIndividual] = useState<any[]>([]);
  const [salesByBranch, setSalesByBranch] = useState<any[]>([]);
  const [bankAccounts, setBankAccounts] = useState<any[]>([]);
  const [bankTxns, setBankTxns] = useState<any[]>([]);
  const [assets, setAssets] = useState<any[]>([]);
  const [purchases, setPurchases] = useState<any[]>([]);
  const [stockVal, setStockVal] = useState<any>(null);
  const [branches, setBranches] = useState<any[]>([]);
  const [products, setProducts] = useState<any[]>([]);

  // Journal form
  const [jeForm, setJeForm] = useState({ date: new Date().toISOString().slice(0, 10), description: '', reference: '', lines: [{ account_id: '', debit: 0, credit: 0 }] });
  // Purchase form
  const [purForm, setPurForm] = useState({ supplier_name: '', branch_id: '', date: new Date().toISOString().slice(0, 10), payment_status: 'unpaid', items: [{ product_id: '', quantity: 1, unit_cost: 0 }] });
  // Asset form
  const [assetForm, setAssetForm] = useState({ name: '', category: '', branch_id: '', purchase_date: new Date().toISOString().slice(0, 10), purchase_cost: 0, salvage_value: 0, useful_life_years: 5, depreciation_method: 'straight_line' });
  // Bank form
  const [bankForm, setBankForm] = useState({ branch_id: '', bank_name: '', account_number: '', balance: 0 });
  const [bankTxnForm, setBankTxnForm] = useState({ bank_account_id: '', date: new Date().toISOString().slice(0, 10), description: '', amount: 0, type: 'deposit' });
  // COA form
  const [coaForm, setCoaForm] = useState({ code: '', name: '', type: 'asset' });
  // Filters
  const [from, setFrom] = useState('');
  const [to, setTo] = useState('');
  const [asOf, setAsOf] = useState(new Date().toISOString().slice(0, 10));

  async function loadAll() {
    setBranches(await api('/api/branches'));
    setProducts(await api('/api/products'));
    setCoa(await api('/api/accounting/coa'));
    setJournals(await api('/api/accounting/journals'));
    setBankAccounts(await api('/api/accounting/bank-accounts'));
    setAssets(await api('/api/accounting/fixed-assets'));
    setPurchases(await api('/api/accounting/purchases'));
  }
  useEffect(() => { loadAll(); }, []);

  async function loadPL() { setPl(await api(`/api/accounting/reports/pl?from=${from || '2000-01-01'}&to=${to || '2100-12-31'}`)); }
  async function loadBS() { setBs(await api(`/api/accounting/reports/balance-sheet?as_of=${asOf}`)); }
  async function loadCF() { setCf(await api(`/api/accounting/reports/cash-flow?from=${from || '2000-01-01'}&to=${to || '2100-12-31'}`)); }
  async function loadTax() { setTax(await api(`/api/accounting/reports/tax?from=${from || '2000-01-01'}&to=${to || '2100-12-31'}`)); }
  async function loadSalesReports() {
    const q = `?from=${from || '2000-01-01'}&to=${to || '2100-12-31'}`;
    setSalesByProduct(await api(`/api/accounting/reports/sales-by-product${q}`));
    setSalesByCustomer(await api(`/api/accounting/reports/sales-by-customer${q}`));
    setSalesByIndividual(await api(`/api/accounting/reports/sales-by-individual${q}`));
    setSalesByBranch(await api(`/api/accounting/reports/sales-by-branch${q}`));
  }
  async function loadBankTxns(id?: string) {
    const q = id ? `?account_id=${id}` : '';
    setBankTxns(await api(`/api/accounting/bank-transactions${q}`));
  }
  async function loadStockVal() {
    setStockVal(await api('/api/accounting/reports/stock-valuation'));
  }

  // Effects for tab data
  useEffect(() => {
    if (tab === 'pl') loadPL();
    if (tab === 'balancesheet') loadBS();
    if (tab === 'cashflow') loadCF();
    if (tab === 'tax') loadTax();
    if (tab === 'salesreports') loadSalesReports();
    if (tab === 'stockval') loadStockVal();
    if (tab === 'bank') loadBankTxns();
  }, [tab]);

  // Handlers
  async function addCoa(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/accounting/coa', { method: 'POST', body: JSON.stringify(coaForm) });
    setCoaForm({ code: '', name: '', type: 'asset' });
    setCoa(await api('/api/accounting/coa'));
  }
  async function addJournal(e: React.FormEvent) {
    e.preventDefault();
    const payload = { date: jeForm.date, description: jeForm.description, reference: jeForm.reference, lines: jeForm.lines.map((l) => ({ account_id: Number(l.account_id), debit: Number(l.debit), credit: Number(l.credit) })) };
    await api('/api/accounting/journals', { method: 'POST', body: JSON.stringify(payload) });
    setJeForm({ date: new Date().toISOString().slice(0, 10), description: '', reference: '', lines: [{ account_id: '', debit: 0, credit: 0 }] });
    setJournals(await api('/api/accounting/journals'));
  }
  function addJeLine() { setJeForm({ ...jeForm, lines: [...jeForm.lines, { account_id: '', debit: 0, credit: 0 }] }); }
  async function deleteJournal(id: number) { await api(`/api/accounting/journals/${id}`, { method: 'DELETE' }); setJournals(await api('/api/accounting/journals')); }

  async function addPurchase(e: React.FormEvent) {
    e.preventDefault();
    const payload = { supplier_name: purForm.supplier_name, branch_id: purForm.branch_id ? Number(purForm.branch_id) : undefined, date: purForm.date, payment_status: purForm.payment_status, items: purForm.items.map((it) => ({ product_id: Number(it.product_id), quantity: Number(it.quantity), unit_cost: Number(it.unit_cost) })) };
    await api('/api/accounting/purchases', { method: 'POST', body: JSON.stringify(payload) });
    setPurForm({ supplier_name: '', branch_id: '', date: new Date().toISOString().slice(0, 10), payment_status: 'unpaid', items: [{ product_id: '', quantity: 1, unit_cost: 0 }] });
    setPurchases(await api('/api/accounting/purchases'));
  }
  function addPurItem() { setPurForm({ ...purForm, items: [...purForm.items, { product_id: '', quantity: 1, unit_cost: 0 }] }); }
  function updPurItem(i: number, k: string, v: any) { const items = [...purForm.items]; items[i] = { ...items[i], [k]: v }; setPurForm({ ...purForm, items }); }

  async function addAsset(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/accounting/fixed-assets', { method: 'POST', body: JSON.stringify({ ...assetForm, branch_id: assetForm.branch_id ? Number(assetForm.branch_id) : undefined, purchase_cost: Number(assetForm.purchase_cost), salvage_value: Number(assetForm.salvage_value), useful_life_years: Number(assetForm.useful_life_years) }) });
    setAssetForm({ name: '', category: '', branch_id: '', purchase_date: new Date().toISOString().slice(0, 10), purchase_cost: 0, salvage_value: 0, useful_life_years: 5, depreciation_method: 'straight_line' });
    setAssets(await api('/api/accounting/fixed-assets'));
  }
  async function depreciate(id: number) { await api(`/api/accounting/fixed-assets/${id}/depreciate`, { method: 'POST' }); setAssets(await api('/api/accounting/fixed-assets')); }
  async function disposeAsset(id: number) {
    const amt = prompt('Disposal amount?');
    if (amt == null) return;
    await api(`/api/accounting/fixed-assets/${id}/dispose`, { method: 'POST', body: JSON.stringify({ disposal_date: new Date().toISOString().slice(0, 10), disposal_amount: Number(amt) }) });
    setAssets(await api('/api/accounting/fixed-assets'));
  }

  async function addBankAccount(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/accounting/bank-accounts', { method: 'POST', body: JSON.stringify({ ...bankForm, branch_id: bankForm.branch_id ? Number(bankForm.branch_id) : undefined, balance: Number(bankForm.balance) }) });
    setBankForm({ branch_id: '', bank_name: '', account_number: '', balance: 0 });
    setBankAccounts(await api('/api/accounting/bank-accounts'));
  }
  async function addBankTxn(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/accounting/bank-transactions', { method: 'POST', body: JSON.stringify({ ...bankTxnForm, bank_account_id: Number(bankTxnForm.bank_account_id), amount: Number(bankTxnForm.amount) }) });
    setBankTxnForm({ bank_account_id: '', date: new Date().toISOString().slice(0, 10), description: '', amount: 0, type: 'deposit' });
    loadBankTxns(bankTxnForm.bank_account_id);
  }
  async function reconcile(id: number) { await api(`/api/accounting/bank-transactions/${id}/reconcile`, { method: 'PUT' }); loadBankTxns(); }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Accounting</h1>
      <div className="flex gap-1 mb-4 flex-wrap">
        {tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded text-sm ${tab === t ? 'bg-green-700 text-white' : 'bg-gray-200'}`}>{t}</button>)}
      </div>

      {/* Filters */}
      <div className="mb-4 flex gap-2 flex-wrap items-center">
        <input className="border p-1 rounded text-sm" type="date" value={from} onChange={(e) => setFrom(e.target.value)} placeholder="From" />
        <input className="border p-1 rounded text-sm" type="date" value={to} onChange={(e) => setTo(e.target.value)} placeholder="To" />
        <input className="border p-1 rounded text-sm" type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} placeholder="As of" />
      </div>

      {tab === 'dashboard' && (
        <div className="bg-white p-4 rounded shadow">
          <p>Use the tabs above to navigate accounting modules. Key reports: P&L, Balance Sheet, Cash Flow, Tax, Sales by product/customer/individual/branch, Bank Reconciliation, Depreciation, Stock Valuation.</p>
        </div>
      )}

      {tab === 'coa' && (
        <div>
          <form onSubmit={addCoa} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <input className="border p-2 rounded" placeholder="Code" value={coaForm.code} onChange={(e) => setCoaForm({ ...coaForm, code: e.target.value })} required />
            <input className="border p-2 rounded" placeholder="Name" value={coaForm.name} onChange={(e) => setCoaForm({ ...coaForm, name: e.target.value })} required />
            <select className="border p-2 rounded" value={coaForm.type} onChange={(e) => setCoaForm({ ...coaForm, type: e.target.value })}>
              {['asset', 'liability', 'equity', 'revenue', 'expense'].map((t) => <option key={t}>{t}</option>)}
            </select>
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Account</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Code</th><th className="p-2 text-left">Name</th><th className="p-2 text-left">Type</th></tr></thead>
              <tbody>
                {coa.map((r: any) => <tr key={r.id} className="border-t"><td className="p-2">{r.code}</td><td className="p-2">{r.name}</td><td className="p-2">{r.type}</td></tr>)}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'journals' && (
        <div>
          <form onSubmit={addJournal} className="bg-white p-4 rounded shadow mb-4 space-y-2">
            <h2 className="font-bold">New Journal Entry</h2>
            <div className="flex gap-2 flex-wrap">
              <input className="border p-2 rounded" type="date" value={jeForm.date} onChange={(e) => setJeForm({ ...jeForm, date: e.target.value })} />
              <input className="border p-2 rounded flex-1" placeholder="Description" value={jeForm.description} onChange={(e) => setJeForm({ ...jeForm, description: e.target.value })} />
              <input className="border p-2 rounded" placeholder="Reference" value={jeForm.reference} onChange={(e) => setJeForm({ ...jeForm, reference: e.target.value })} />
            </div>
            {jeForm.lines.map((l, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <select className="border p-2 rounded w-full min-w-0 sm:w-auto sm:flex-1" value={l.account_id} onChange={(e) => { const lines = [...jeForm.lines]; lines[i].account_id = e.target.value; setJeForm({ ...jeForm, lines }); }}>
                  <option value="">Account</option>
                  {coa.map((a: any) => <option key={a.id} value={a.id}>{a.code} {a.name}</option>)}
                </select>
                <input className="border p-2 rounded w-24" type="number" placeholder="Debit" value={l.debit} onChange={(e) => { const lines = [...jeForm.lines]; lines[i].debit = Number(e.target.value); setJeForm({ ...jeForm, lines }); }} />
                <input className="border p-2 rounded w-24" type="number" placeholder="Credit" value={l.credit} onChange={(e) => { const lines = [...jeForm.lines]; lines[i].credit = Number(e.target.value); setJeForm({ ...jeForm, lines }); }} />
              </div>
            ))}
            <button type="button" onClick={addJeLine} className="text-green-700 text-sm">+ Add line</button>
            <button className="bg-green-700 text-white px-4 py-2 rounded">Post Journal</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Entry #</th><th className="p-2 text-left">Date</th><th className="p-2 text-left">Description</th><th className="p-2 text-left">Ref</th><th className="p-2"></th></tr></thead>
              <tbody>
                {journals.map((r: any) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.entry_number}</td><td className="p-2">{r.date}</td><td className="p-2">{r.description}</td><td className="p-2">{r.reference}</td>
                    <td className="p-2"><button onClick={() => deleteJournal(r.id)} className="text-xs text-red-600">Delete</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'pl' && (
        <div>
          <button onClick={loadPL} className="bg-green-700 text-white px-4 py-2 rounded mb-4">Load P&L</button>
          {pl && (
            <div className="bg-white p-4 rounded shadow">
              <h2 className="font-bold mb-2">Profit & Loss ({pl.from} to {pl.to})</h2>
              <h3 className="font-semibold mt-2">Revenue</h3>
              {pl.revenue.map((a: any) => <div key={a.id} className="flex justify-between text-sm"><span>{a.code} {a.name}</span><span>{Number(a.balance).toFixed(2)}</span></div>)}
              <div className="flex justify-between font-bold border-t mt-1"><span>Total Revenue</span><span>{Number(pl.totalRevenue).toFixed(2)}</span></div>
              <h3 className="font-semibold mt-4">Expenses</h3>
              {pl.expenses.map((a: any) => <div key={a.id} className="flex justify-between text-sm"><span>{a.code} {a.name}</span><span>{Number(a.balance).toFixed(2)}</span></div>)}
              <div className="flex justify-between font-bold border-t mt-1"><span>Total Expenses</span><span>{Number(pl.totalExpenses).toFixed(2)}</span></div>
              <div className="flex justify-between font-bold text-lg mt-2 border-t pt-2"><span>Net Profit</span><span>{Number(pl.netProfit).toFixed(2)}</span></div>
            </div>
          )}
        </div>
      )}

      {tab === 'balancesheet' && (
        <div>
          <button onClick={loadBS} className="bg-green-700 text-white px-4 py-2 rounded mb-4">Load Balance Sheet</button>
          {bs && (
            <div className="bg-white p-4 rounded shadow">
              <h2 className="font-bold mb-2">Balance Sheet as of {bs.as_of}</h2>
              <h3 className="font-semibold mt-2">Assets</h3>
              {bs.assets.map((a: any) => <div key={a.id} className="flex justify-between text-sm"><span>{a.code} {a.name}</span><span>{Number(a.balance).toFixed(2)}</span></div>)}
              <div className="flex justify-between font-bold border-t mt-1"><span>Total Assets</span><span>{Number(bs.totalAssets).toFixed(2)}</span></div>
              <h3 className="font-semibold mt-4">Liabilities</h3>
              {bs.liabilities.map((a: any) => <div key={a.id} className="flex justify-between text-sm"><span>{a.code} {a.name}</span><span>{Number(a.balance).toFixed(2)}</span></div>)}
              <div className="flex justify-between font-bold border-t mt-1"><span>Total Liabilities</span><span>{Number(bs.totalLiabilities).toFixed(2)}</span></div>
              <h3 className="font-semibold mt-4">Equity</h3>
              {bs.equity.map((a: any) => <div key={a.id} className="flex justify-between text-sm"><span>{a.code} {a.name}</span><span>{Number(a.balance).toFixed(2)}</span></div>)}
              <div className="flex justify-between font-bold border-t mt-1"><span>Total Equity</span><span>{Number(bs.totalEquity).toFixed(2)}</span></div>
            </div>
          )}
        </div>
      )}

      {tab === 'cashflow' && (
        <div>
          <button onClick={loadCF} className="bg-green-700 text-white px-4 py-2 rounded mb-4">Load Cash Flow</button>
          {cf && (
            <div className="bg-white p-4 rounded shadow">
              <h2 className="font-bold mb-2">Cash Flow ({cf.from} to {cf.to})</h2>
              <div className="flex justify-between text-sm"><span>Deposits</span><span>{Number(cf.deposits).toFixed(2)}</span></div>
              <div className="flex justify-between text-sm"><span>Withdrawals</span><span>{Number(cf.withdrawals).toFixed(2)}</span></div>
              <div className="flex justify-between font-bold border-t mt-1"><span>Net</span><span>{Number(cf.net).toFixed(2)}</span></div>
            </div>
          )}
        </div>
      )}

      {tab === 'tax' && (
        <div>
          <button onClick={loadTax} className="bg-green-700 text-white px-4 py-2 rounded mb-4">Load Tax Summary</button>
          {tax && (
            <div className="bg-white p-4 rounded shadow">
              <h2 className="font-bold mb-2">Tax Summary ({tax.from} to {tax.to})</h2>
              <div className="flex justify-between text-sm"><span>Vatable base</span><span>{Number(tax.vatable_base).toFixed(2)}</span></div>
              <div className="flex justify-between text-sm"><span>VAT (16%)</span><span>{Number(tax.vatable_tax).toFixed(2)}</span></div>
              <div className="flex justify-between text-sm"><span>Exempt base</span><span>{Number(tax.exempt_base).toFixed(2)}</span></div>
              <div className="flex justify-between text-sm"><span>Zero-rated base</span><span>{Number(tax.zero_rated_base).toFixed(2)}</span></div>
              <div className="flex justify-between font-bold border-t mt-1"><span>Total sales</span><span>{Number(tax.total_sales).toFixed(2)}</span></div>
            </div>
          )}
        </div>
      )}

      {tab === 'salesreports' && (
        <div>
          <button onClick={loadSalesReports} className="bg-green-700 text-white px-4 py-2 rounded mb-4">Load Sales Reports</button>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="bg-white p-4 rounded shadow overflow-auto">
              <h3 className="font-bold mb-2">By Product</h3>
              <table className="w-full text-sm">
                <thead className="bg-gray-100"><tr><th className="p-1 text-left">Product</th><th className="p-1 text-right">Qty</th><th className="p-1 text-right">Total</th></tr></thead>
                <tbody>{salesByProduct.map((r: any) => <tr key={r.id} className="border-t"><td className="p-1">{r.name}</td><td className="p-1 text-right">{r.qty}</td><td className="p-1 text-right">{Number(r.total).toFixed(2)}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="bg-white p-4 rounded shadow overflow-auto">
              <h3 className="font-bold mb-2">By Customer</h3>
              <table className="w-full text-sm">
                <thead className="bg-gray-100"><tr><th className="p-1 text-left">Customer</th><th className="p-1 text-right">Sales</th><th className="p-1 text-right">Total</th></tr></thead>
                <tbody>{salesByCustomer.map((r: any) => <tr key={r.id} className="border-t"><td className="p-1">{r.name}</td><td className="p-1 text-right">{r.sales_count}</td><td className="p-1 text-right">{Number(r.total).toFixed(2)}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="bg-white p-4 rounded shadow overflow-auto">
              <h3 className="font-bold mb-2">By Individual (Salesperson)</h3>
              <table className="w-full text-sm">
                <thead className="bg-gray-100"><tr><th className="p-1 text-left">User</th><th className="p-1 text-right">Sales</th><th className="p-1 text-right">Total</th></tr></thead>
                <tbody>{salesByIndividual.map((r: any) => <tr key={r.id} className="border-t"><td className="p-1">{r.name}</td><td className="p-1 text-right">{r.sales_count}</td><td className="p-1 text-right">{Number(r.total).toFixed(2)}</td></tr>)}</tbody>
              </table>
            </div>
            <div className="bg-white p-4 rounded shadow overflow-auto">
              <h3 className="font-bold mb-2">By Branch</h3>
              <table className="w-full text-sm">
                <thead className="bg-gray-100"><tr><th className="p-1 text-left">Branch</th><th className="p-1 text-right">Sales</th><th className="p-1 text-right">Total</th></tr></thead>
                <tbody>{salesByBranch.map((r: any) => <tr key={r.id} className="border-t"><td className="p-1">{r.name}</td><td className="p-1 text-right">{r.sales_count}</td><td className="p-1 text-right">{Number(r.total).toFixed(2)}</td></tr>)}</tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {tab === 'bank' && (
        <div>
          <form onSubmit={addBankAccount} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={bankForm.branch_id} onChange={(e) => setBankForm({ ...bankForm, branch_id: e.target.value })}>
              <option value="">Branch</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input className="border p-2 rounded" placeholder="Bank name" value={bankForm.bank_name} onChange={(e) => setBankForm({ ...bankForm, bank_name: e.target.value })} required />
            <input className="border p-2 rounded" placeholder="Account number" value={bankForm.account_number} onChange={(e) => setBankForm({ ...bankForm, account_number: e.target.value })} required />
            <input className="border p-2 rounded w-24" type="number" placeholder="Balance" value={bankForm.balance} onChange={(e) => setBankForm({ ...bankForm, balance: Number(e.target.value) })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Bank Account</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto mb-4">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Bank</th><th className="p-2 text-left">Account #</th><th className="p-2 text-right">Balance</th></tr></thead>
              <tbody>
                {bankAccounts.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.bank_name}</td><td className="p-2">{r.account_number}</td><td className="p-2 text-right">{r.balance}</td>
                    <td className="p-2"><button onClick={() => loadBankTxns(String(r.id))} className="text-xs text-blue-600">View txns</button></td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <form onSubmit={addBankTxn} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={bankTxnForm.bank_account_id} onChange={(e) => setBankTxnForm({ ...bankTxnForm, bank_account_id: e.target.value })} required>
              <option value="">Bank account</option>
              {bankAccounts.map((b: any) => <option key={b.id} value={b.id}>{b.bank_name}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={bankTxnForm.date} onChange={(e) => setBankTxnForm({ ...bankTxnForm, date: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Description" value={bankTxnForm.description} onChange={(e) => setBankTxnForm({ ...bankTxnForm, description: e.target.value })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Amount" value={bankTxnForm.amount} onChange={(e) => setBankTxnForm({ ...bankTxnForm, amount: Number(e.target.value) })} />
            <select className="border p-2 rounded" value={bankTxnForm.type} onChange={(e) => setBankTxnForm({ ...bankTxnForm, type: e.target.value })}>
              <option value="deposit">Deposit</option><option value="withdrawal">Withdrawal</option>
            </select>
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Txn</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Description</th><th className="p-2 text-left">Type</th><th className="p-2 text-right">Amount</th><th className="p-2 text-left">Reconciled</th><th className="p-2"></th></tr></thead>
              <tbody>
                {bankTxns.map((r: any) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.date}</td><td className="p-2">{r.description}</td><td className="p-2">{r.type}</td><td className="p-2 text-right">{r.amount}</td>
                    <td className="p-2">{r.reconciled ? 'Yes' : 'No'}</td>
                    <td className="p-2">{!r.reconciled && <button onClick={() => reconcile(r.id)} className="text-xs text-green-600">Reconcile</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'assets' && (
        <div>
          <form onSubmit={addAsset} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <input className="border p-2 rounded" placeholder="Name" value={assetForm.name} onChange={(e) => setAssetForm({ ...assetForm, name: e.target.value })} required />
            <input className="border p-2 rounded" placeholder="Category" value={assetForm.category} onChange={(e) => setAssetForm({ ...assetForm, category: e.target.value })} />
            <select className="border p-2 rounded" value={assetForm.branch_id} onChange={(e) => setAssetForm({ ...assetForm, branch_id: e.target.value })}>
              <option value="">Branch</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={assetForm.purchase_date} onChange={(e) => setAssetForm({ ...assetForm, purchase_date: e.target.value })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Cost" value={assetForm.purchase_cost} onChange={(e) => setAssetForm({ ...assetForm, purchase_cost: Number(e.target.value) })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Salvage" value={assetForm.salvage_value} onChange={(e) => setAssetForm({ ...assetForm, salvage_value: Number(e.target.value) })} />
            <input className="border p-2 rounded w-16" type="number" placeholder="Life(yrs)" value={assetForm.useful_life_years} onChange={(e) => setAssetForm({ ...assetForm, useful_life_years: Number(e.target.value) })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Asset</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Name</th><th className="p-2 text-left">Category</th><th className="p-2 text-right">Cost</th><th className="p-2 text-right">Accum Dep</th><th className="p-2 text-left">Status</th><th className="p-2"></th></tr></thead>
              <tbody>
                {assets.map((r: any) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.name}</td><td className="p-2">{r.category}</td><td className="p-2 text-right">{r.purchase_cost}</td>
                    <td className="p-2 text-right">{r.accumulated_depreciation}</td><td className="p-2">{r.status}</td>
                    <td className="p-2 space-x-1">
                      <button onClick={() => depreciate(r.id)} className="text-xs text-blue-600">Depreciate</button>
                      {r.status === 'active' && <button onClick={() => disposeAsset(r.id)} className="text-xs text-red-600">Dispose</button>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'purchases' && (
        <div>
          <form onSubmit={addPurchase} className="bg-white p-4 rounded shadow mb-4 space-y-2">
            <h2 className="font-bold">New Purchase / Supply</h2>
            <div className="flex gap-2 flex-wrap">
              <input className="border p-2 rounded" placeholder="Supplier name" value={purForm.supplier_name} onChange={(e) => setPurForm({ ...purForm, supplier_name: e.target.value })} />
              <select className="border p-2 rounded" value={purForm.branch_id} onChange={(e) => setPurForm({ ...purForm, branch_id: e.target.value })}>
                <option value="">Branch</option>
                {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
              </select>
              <input className="border p-2 rounded" type="date" value={purForm.date} onChange={(e) => setPurForm({ ...purForm, date: e.target.value })} />
              <select className="border p-2 rounded" value={purForm.payment_status} onChange={(e) => setPurForm({ ...purForm, payment_status: e.target.value })}>
                {['unpaid', 'partial', 'paid'].map((s) => <option key={s}>{s}</option>)}
              </select>
            </div>
            {purForm.items.map((it, i) => (
              <div key={i} className="flex flex-wrap items-center gap-2">
                <select className="border p-2 rounded w-full min-w-0 sm:w-auto sm:flex-1" value={it.product_id} onChange={(e) => updPurItem(i, 'product_id', e.target.value)}>
                  <option value="">Product</option>
                  {products.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                </select>
                <input className="border p-2 rounded w-20" type="number" placeholder="Qty" value={it.quantity} onChange={(e) => updPurItem(i, 'quantity', e.target.value)} />
                <input className="border p-2 rounded w-24" type="number" placeholder="Unit cost" value={it.unit_cost} onChange={(e) => updPurItem(i, 'unit_cost', e.target.value)} />
              </div>
            ))}
            <button type="button" onClick={addPurItem} className="text-green-700 text-sm">+ Add item</button>
            <button className="bg-green-700 text-white px-4 py-2 rounded">Record Purchase</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Purchase #</th><th className="p-2 text-left">Supplier</th><th className="p-2 text-left">Date</th><th className="p-2 text-right">Total</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>
                {purchases.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.purchase_number}</td><td className="p-2">{r.supplier_name}</td><td className="p-2">{r.date}</td><td className="p-2 text-right">{r.total}</td><td className="p-2">{r.payment_status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'stockval' && (
        <div>
          <button onClick={loadStockVal} className="bg-green-700 text-white px-4 py-2 rounded mb-4">Load Stock Valuation</button>
          {stockVal && (
            <div className="bg-white p-4 rounded shadow overflow-auto">
              <h2 className="font-bold mb-2">Stock Valuation (at cost)</h2>
              <table className="w-full text-sm">
                <thead className="bg-gray-100"><tr><th className="p-2 text-left">Branch</th><th className="p-2 text-left">Product</th><th className="p-2 text-right">Qty</th><th className="p-2 text-right">Cost</th><th className="p-2 text-right">Value</th></tr></thead>
                <tbody>
                  {stockVal.rows.map((r: any, i: number) => (
                    <tr key={i} className="border-t"><td className="p-2">{r.branch_name}</td><td className="p-2">{r.name}</td><td className="p-2 text-right">{r.quantity}</td><td className="p-2 text-right">{r.cost_price}</td><td className="p-2 text-right">{Number(r.value).toFixed(2)}</td></tr>
                  ))}
                </tbody>
              </table>
              <div className="font-bold mt-2">Total: {Number(stockVal.total).toFixed(2)}</div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
