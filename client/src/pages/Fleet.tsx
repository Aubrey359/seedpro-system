import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function Fleet() {
  const [vehicles, setVehicles] = useState<any[]>([]);
  const [fuel, setFuel] = useState<any[]>([]);
  const [service, setService] = useState<any[]>([]);
  const [repairs, setRepairs] = useState<any[]>([]);
  const [insurance, setInsurance] = useState<any[]>([]);
  const [keys, setKeys] = useState<any[]>([]);
  const [locations, setLocations] = useState<any[]>([]);
  const [summary, setSummary] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [tab, setTab] = useState('vehicles');
  const [vForm, setVForm] = useState({ registration: '', make: '', model: '', year: '', branch_id: '', purchase_date: '', purchase_cost: 0 });
  const [fuelForm, setFuelForm] = useState({ vehicle_id: '', branch_id: '', date: new Date().toISOString().slice(0, 10), liters: 0, cost_per_liter: 0, odometer: 0 });
  const [svcForm, setSvcForm] = useState({ vehicle_id: '', date: new Date().toISOString().slice(0, 10), type: 'service', description: '', cost: 0, next_service_date: '' });
  const [repForm, setRepForm] = useState({ vehicle_id: '', date: new Date().toISOString().slice(0, 10), description: '', cost: 0, status: 'pending' });
  const [insForm, setInsForm] = useState({ vehicle_id: '', provider: '', policy_number: '', start_date: '', end_date: '', premium: 0 });
  const [keyForm, setKeyForm] = useState({ vehicle_id: '', user_id: '', notes: '' });
  const [locForm, setLocForm] = useState({ vehicle_id: '', lat: 0, lng: 0 });

  async function load() {
    setVehicles(await api('/api/fleet/vehicles'));
    setFuel(await api('/api/fleet/fuel'));
    setService(await api('/api/fleet/service'));
    setRepairs(await api('/api/fleet/repairs'));
    setInsurance(await api('/api/fleet/insurance'));
    setKeys(await api('/api/fleet/keys'));
    setLocations(await api('/api/fleet/locations'));
    setSummary(await api('/api/fleet/summary'));
    setBranches(await api('/api/branches'));
  }
  useEffect(() => { load(); }, []);

  const tabs = ['vehicles', 'fuel', 'service', 'repairs', 'insurance', 'keys', 'locations', 'summary'];

  async function addVehicle(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/fleet/vehicles', { method: 'POST', body: JSON.stringify({ ...vForm, year: vForm.year ? Number(vForm.year) : undefined, branch_id: vForm.branch_id ? Number(vForm.branch_id) : undefined, purchase_cost: Number(vForm.purchase_cost) }) });
    setVForm({ registration: '', make: '', model: '', year: '', branch_id: '', purchase_date: '', purchase_cost: 0 });
    load();
  }
  async function addFuel(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/fleet/fuel', { method: 'POST', body: JSON.stringify({ ...fuelForm, vehicle_id: Number(fuelForm.vehicle_id), branch_id: fuelForm.branch_id ? Number(fuelForm.branch_id) : undefined, liters: Number(fuelForm.liters), cost_per_liter: Number(fuelForm.cost_per_liter), odometer: Number(fuelForm.odometer) }) });
    load();
  }
  async function addService(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/fleet/service', { method: 'POST', body: JSON.stringify({ ...svcForm, vehicle_id: Number(svcForm.vehicle_id), cost: Number(svcForm.cost) }) });
    load();
  }
  async function addRepair(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/fleet/repairs', { method: 'POST', body: JSON.stringify({ ...repForm, vehicle_id: Number(repForm.vehicle_id), cost: Number(repForm.cost) }) });
    load();
  }
  async function addInsurance(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/fleet/insurance', { method: 'POST', body: JSON.stringify({ ...insForm, vehicle_id: Number(insForm.vehicle_id), premium: Number(insForm.premium) }) });
    load();
  }
  async function checkoutKey(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/fleet/keys/checkout', { method: 'POST', body: JSON.stringify({ vehicle_id: Number(keyForm.vehicle_id), user_id: keyForm.user_id ? Number(keyForm.user_id) : undefined, notes: keyForm.notes }) });
    load();
  }
  async function checkinKey(id: number) { await api(`/api/fleet/keys/${id}/checkin`, { method: 'POST' }); load(); }
  async function addLocation(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/fleet/locations', { method: 'POST', body: JSON.stringify({ vehicle_id: Number(locForm.vehicle_id), lat: Number(locForm.lat), lng: Number(locForm.lng) }) });
    load();
  }

  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">Fleet Management</h1>
      <div className="flex gap-2 mb-4 flex-wrap">
        {tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded ${tab === t ? 'bg-green-700 text-white' : 'bg-gray-200'}`}>{t}</button>)}
      </div>

      {tab === 'vehicles' && (
        <div>
          <form onSubmit={addVehicle} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <input className="border p-2 rounded" placeholder="Registration" value={vForm.registration} onChange={(e) => setVForm({ ...vForm, registration: e.target.value })} required />
            <input className="border p-2 rounded" placeholder="Make" value={vForm.make} onChange={(e) => setVForm({ ...vForm, make: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Model" value={vForm.model} onChange={(e) => setVForm({ ...vForm, model: e.target.value })} />
            <input className="border p-2 rounded w-20" placeholder="Year" value={vForm.year} onChange={(e) => setVForm({ ...vForm, year: e.target.value })} />
            <select className="border p-2 rounded" value={vForm.branch_id} onChange={(e) => setVForm({ ...vForm, branch_id: e.target.value })}>
              <option value="">Branch</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={vForm.purchase_date} onChange={(e) => setVForm({ ...vForm, purchase_date: e.target.value })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Cost" value={vForm.purchase_cost} onChange={(e) => setVForm({ ...vForm, purchase_cost: Number(e.target.value) })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Vehicle</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Reg</th><th className="p-2 text-left">Make/Model</th><th className="p-2 text-left">Year</th><th className="p-2 text-left">Branch</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>
                {vehicles.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.registration}</td><td className="p-2">{r.make} {r.model}</td><td className="p-2">{r.year}</td><td className="p-2">{r.branch_name}</td><td className="p-2">{r.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'fuel' && (
        <div>
          <form onSubmit={addFuel} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={fuelForm.vehicle_id} onChange={(e) => setFuelForm({ ...fuelForm, vehicle_id: e.target.value })} required>
              <option value="">Vehicle</option>
              {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.registration}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={fuelForm.date} onChange={(e) => setFuelForm({ ...fuelForm, date: e.target.value })} />
            <input className="border p-2 rounded w-20" type="number" placeholder="Liters" value={fuelForm.liters} onChange={(e) => setFuelForm({ ...fuelForm, liters: Number(e.target.value) })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Cost/L" value={fuelForm.cost_per_liter} onChange={(e) => setFuelForm({ ...fuelForm, cost_per_liter: Number(e.target.value) })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Odometer" value={fuelForm.odometer} onChange={(e) => setFuelForm({ ...fuelForm, odometer: Number(e.target.value) })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Log Fuel</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Vehicle</th><th className="p-2 text-right">Liters</th><th className="p-2 text-right">Cost/L</th><th className="p-2 text-right">Total</th><th className="p-2 text-right">Odometer</th></tr></thead>
              <tbody>
                {fuel.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.date}</td><td className="p-2">{r.registration}</td><td className="p-2 text-right">{r.liters}</td><td className="p-2 text-right">{r.cost_per_liter}</td><td className="p-2 text-right">{r.total_cost}</td><td className="p-2 text-right">{r.odometer}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'service' && (
        <div>
          <form onSubmit={addService} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={svcForm.vehicle_id} onChange={(e) => setSvcForm({ ...svcForm, vehicle_id: e.target.value })} required>
              <option value="">Vehicle</option>
              {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.registration}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={svcForm.date} onChange={(e) => setSvcForm({ ...svcForm, date: e.target.value })} />
            <select className="border p-2 rounded" value={svcForm.type} onChange={(e) => setSvcForm({ ...svcForm, type: e.target.value })}>
              <option value="service">Service</option><option value="repair">Repair</option>
            </select>
            <input className="border p-2 rounded" placeholder="Description" value={svcForm.description} onChange={(e) => setSvcForm({ ...svcForm, description: e.target.value })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Cost" value={svcForm.cost} onChange={(e) => setSvcForm({ ...svcForm, cost: Number(e.target.value) })} />
            <input className="border p-2 rounded" type="date" placeholder="Next service" value={svcForm.next_service_date} onChange={(e) => setSvcForm({ ...svcForm, next_service_date: e.target.value })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Log Service</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Vehicle</th><th className="p-2 text-left">Type</th><th className="p-2 text-left">Description</th><th className="p-2 text-right">Cost</th><th className="p-2 text-left">Next</th></tr></thead>
              <tbody>
                {service.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.date}</td><td className="p-2">{r.registration}</td><td className="p-2">{r.type}</td><td className="p-2">{r.description}</td><td className="p-2 text-right">{r.cost}</td><td className="p-2">{r.next_service_date}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'repairs' && (
        <div>
          <form onSubmit={addRepair} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={repForm.vehicle_id} onChange={(e) => setRepForm({ ...repForm, vehicle_id: e.target.value })} required>
              <option value="">Vehicle</option>
              {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.registration}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={repForm.date} onChange={(e) => setRepForm({ ...repForm, date: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Description" value={repForm.description} onChange={(e) => setRepForm({ ...repForm, description: e.target.value })} required />
            <input className="border p-2 rounded w-24" type="number" placeholder="Cost" value={repForm.cost} onChange={(e) => setRepForm({ ...repForm, cost: Number(e.target.value) })} />
            <select className="border p-2 rounded" value={repForm.status} onChange={(e) => setRepForm({ ...repForm, status: e.target.value })}>
              {['pending', 'in_progress', 'completed'].map((s) => <option key={s}>{s}</option>)}
            </select>
            <button className="bg-green-700 text-white px-4 py-2 rounded">Log Repair</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Date</th><th className="p-2 text-left">Vehicle</th><th className="p-2 text-left">Description</th><th className="p-2 text-right">Cost</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>
                {repairs.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.date}</td><td className="p-2">{r.registration}</td><td className="p-2">{r.description}</td><td className="p-2 text-right">{r.cost}</td><td className="p-2">{r.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'insurance' && (
        <div>
          <form onSubmit={addInsurance} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={insForm.vehicle_id} onChange={(e) => setInsForm({ ...insForm, vehicle_id: e.target.value })} required>
              <option value="">Vehicle</option>
              {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.registration}</option>)}
            </select>
            <input className="border p-2 rounded" placeholder="Provider" value={insForm.provider} onChange={(e) => setInsForm({ ...insForm, provider: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Policy #" value={insForm.policy_number} onChange={(e) => setInsForm({ ...insForm, policy_number: e.target.value })} />
            <input className="border p-2 rounded" type="date" value={insForm.start_date} onChange={(e) => setInsForm({ ...insForm, start_date: e.target.value })} required />
            <input className="border p-2 rounded" type="date" value={insForm.end_date} onChange={(e) => setInsForm({ ...insForm, end_date: e.target.value })} required />
            <input className="border p-2 rounded w-24" type="number" placeholder="Premium" value={insForm.premium} onChange={(e) => setInsForm({ ...insForm, premium: Number(e.target.value) })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Insurance</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Vehicle</th><th className="p-2 text-left">Provider</th><th className="p-2 text-left">Policy</th><th className="p-2 text-left">Start</th><th className="p-2 text-left">End</th><th className="p-2 text-right">Premium</th></tr></thead>
              <tbody>
                {insurance.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.registration}</td><td className="p-2">{r.provider}</td><td className="p-2">{r.policy_number}</td><td className="p-2">{r.start_date}</td><td className="p-2">{r.end_date}</td><td className="p-2 text-right">{r.premium}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'keys' && (
        <div>
          <form onSubmit={checkoutKey} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={keyForm.vehicle_id} onChange={(e) => setKeyForm({ ...keyForm, vehicle_id: e.target.value })} required>
              <option value="">Vehicle</option>
              {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.registration}</option>)}
            </select>
            <input className="border p-2 rounded w-20" placeholder="User ID" value={keyForm.user_id} onChange={(e) => setKeyForm({ ...keyForm, user_id: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Notes" value={keyForm.notes} onChange={(e) => setKeyForm({ ...keyForm, notes: e.target.value })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Check Out Key</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Vehicle</th><th className="p-2 text-left">User</th><th className="p-2 text-left">Checked Out</th><th className="p-2 text-left">Checked In</th><th className="p-2"></th></tr></thead>
              <tbody>
                {keys.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.registration}</td><td className="p-2">{r.user_name}</td><td className="p-2">{r.checked_out_at}</td><td className="p-2">{r.checked_in_at || '-'}</td>
                    <td className="p-2">{!r.checked_in_at && <button onClick={() => checkinKey(r.id)} className="text-xs text-green-600">Check In</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'locations' && (
        <div>
          <form onSubmit={addLocation} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={locForm.vehicle_id} onChange={(e) => setLocForm({ ...locForm, vehicle_id: e.target.value })} required>
              <option value="">Vehicle</option>
              {vehicles.map((v: any) => <option key={v.id} value={v.id}>{v.registration}</option>)}
            </select>
            <input className="border p-2 rounded w-24" type="number" step="any" placeholder="Lat" value={locForm.lat} onChange={(e) => setLocForm({ ...locForm, lat: Number(e.target.value) })} />
            <input className="border p-2 rounded w-24" type="number" step="any" placeholder="Lng" value={locForm.lng} onChange={(e) => setLocForm({ ...locForm, lng: Number(e.target.value) })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Record Location</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Vehicle</th><th className="p-2 text-right">Lat</th><th className="p-2 text-right">Lng</th><th className="p-2 text-left">Recorded</th></tr></thead>
              <tbody>
                {locations.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.registration}</td><td className="p-2 text-right">{r.lat}</td><td className="p-2 text-right">{r.lng}</td><td className="p-2">{r.recorded_at}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'summary' && (
        <div className="bg-white rounded shadow overflow-auto">
          <table className="w-full text-sm">
            <thead className="bg-gray-100"><tr><th className="p-2 text-left">Vehicle</th><th className="p-2 text-right">Fuel Cost</th><th className="p-2 text-right">Liters</th><th className="p-2 text-right">Service</th><th className="p-2 text-right">Repairs</th></tr></thead>
            <tbody>
              {summary.map((r: any) => (
                <tr key={r.id} className="border-t"><td className="p-2">{r.registration} {r.make} {r.model}</td><td className="p-2 text-right">{r.total_fuel_cost}</td><td className="p-2 text-right">{r.total_liters}</td><td className="p-2 text-right">{r.total_service_cost}</td><td className="p-2 text-right">{r.total_repair_cost}</td></tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
