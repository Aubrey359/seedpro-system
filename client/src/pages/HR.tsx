import React, { useEffect, useState } from 'react';
import { api } from '../lib/api';

export default function HR() {
  const [employees, setEmployees] = useState<any[]>([]);
  const [attendance, setAttendance] = useState<any[]>([]);
  const [leave, setLeave] = useState<any[]>([]);
  const [payroll, setPayroll] = useState<any[]>([]);
  const [branches, setBranches] = useState<any[]>([]);
  const [leaveTypes, setLeaveTypes] = useState<any[]>([]);
  const [tab, setTab] = useState('employees');
  const [empForm, setEmpForm] = useState({ name: '', branch_id: '', position: '', department: '', basic_salary: 0, hire_date: '' });
  const [attForm, setAttForm] = useState({ employee_id: '', branch_id: '' });
  const [leaveForm, setLeaveForm] = useState({ employee_id: '', leave_type_id: '', start_date: '', end_date: '', days: 1, reason: '' });
  const [payForm, setPayForm] = useState({ branch_id: '', period_month: new Date().getMonth() + 1, period_year: new Date().getFullYear() });

  async function load() {
    setEmployees(await api('/api/hr/employees'));
    setAttendance(await api('/api/hr/attendance'));
    setLeave(await api('/api/hr/leave'));
    setPayroll(await api('/api/hr/payroll'));
    setBranches(await api('/api/branches'));
    setLeaveTypes(await api('/api/hr/leave-types'));
  }
  useEffect(() => { load(); }, []);

  async function addEmp(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/hr/employees', { method: 'POST', body: JSON.stringify({ ...empForm, branch_id: empForm.branch_id ? Number(empForm.branch_id) : undefined, basic_salary: Number(empForm.basic_salary) }) });
    setEmpForm({ name: '', branch_id: '', position: '', department: '', basic_salary: 0, hire_date: '' });
    load();
  }
  async function clockIn(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/hr/attendance/clock-in', { method: 'POST', body: JSON.stringify({ employee_id: Number(attForm.employee_id), branch_id: attForm.branch_id ? Number(attForm.branch_id) : undefined }) });
    load();
  }
  async function clockOut(id: number) {
    await api('/api/hr/attendance/clock-out', { method: 'POST', body: JSON.stringify({ attendance_id: id }) });
    load();
  }
  async function submitLeave(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/hr/leave', { method: 'POST', body: JSON.stringify({ ...leaveForm, employee_id: Number(leaveForm.employee_id), leave_type_id: Number(leaveForm.leave_type_id), days: Number(leaveForm.days) }) });
    setLeaveForm({ employee_id: '', leave_type_id: '', start_date: '', end_date: '', days: 1, reason: '' });
    load();
  }
  async function approveLeave(id: number, status: string) {
    await api(`/api/hr/leave/${id}`, { method: 'PUT', body: JSON.stringify({ status }) });
    load();
  }
  async function genPayroll(e: React.FormEvent) {
    e.preventDefault();
    await api('/api/hr/payroll/generate', { method: 'POST', body: JSON.stringify({ branch_id: payForm.branch_id ? Number(payForm.branch_id) : undefined, period_month: Number(payForm.period_month), period_year: Number(payForm.period_year) }) });
    load();
  }
  async function markPaid(id: number) {
    await api(`/api/hr/payroll/${id}`, { method: 'PUT', body: JSON.stringify({ status: 'paid', paid_at: new Date().toISOString() }) });
    load();
  }

  const tabs = ['employees', 'attendance', 'leave', 'payroll'];
  return (
    <div>
      <h1 className="text-2xl font-bold mb-4">HR & Payroll</h1>
      <div className="flex gap-2 mb-4">
        {tabs.map((t) => <button key={t} onClick={() => setTab(t)} className={`px-3 py-1 rounded ${tab === t ? 'bg-green-700 text-white' : 'bg-gray-200'}`}>{t}</button>)}
      </div>

      {tab === 'employees' && (
        <div>
          <form onSubmit={addEmp} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <input className="border p-2 rounded" placeholder="Name" value={empForm.name} onChange={(e) => setEmpForm({ ...empForm, name: e.target.value })} required />
            <select className="border p-2 rounded" value={empForm.branch_id} onChange={(e) => setEmpForm({ ...empForm, branch_id: e.target.value })}>
              <option value="">Branch</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input className="border p-2 rounded" placeholder="Position" value={empForm.position} onChange={(e) => setEmpForm({ ...empForm, position: e.target.value })} />
            <input className="border p-2 rounded" placeholder="Department" value={empForm.department} onChange={(e) => setEmpForm({ ...empForm, department: e.target.value })} />
            <input className="border p-2 rounded w-24" type="number" placeholder="Basic salary" value={empForm.basic_salary} onChange={(e) => setEmpForm({ ...empForm, basic_salary: Number(e.target.value) })} />
            <input className="border p-2 rounded" type="date" value={empForm.hire_date} onChange={(e) => setEmpForm({ ...empForm, hire_date: e.target.value })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Add Employee</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Emp #</th><th className="p-2 text-left">Name</th><th className="p-2 text-left">Position</th><th className="p-2 text-left">Department</th><th className="p-2 text-right">Basic Salary</th><th className="p-2 text-left">Status</th></tr></thead>
              <tbody>
                {employees.map((r: any) => (
                  <tr key={r.id} className="border-t"><td className="p-2">{r.employee_number}</td><td className="p-2">{r.name}</td><td className="p-2">{r.position}</td><td className="p-2">{r.department}</td><td className="p-2 text-right">{r.basic_salary}</td><td className="p-2">{r.status}</td></tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'attendance' && (
        <div>
          <form onSubmit={clockIn} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={attForm.employee_id} onChange={(e) => setAttForm({ ...attForm, employee_id: e.target.value })} required>
              <option value="">Employee</option>
              {employees.map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <select className="border p-2 rounded" value={attForm.branch_id} onChange={(e) => setAttForm({ ...attForm, branch_id: e.target.value })}>
              <option value="">Branch</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <button className="bg-green-700 text-white px-4 py-2 rounded">Clock In</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Employee</th><th className="p-2 text-left">Date</th><th className="p-2 text-left">In</th><th className="p-2 text-left">Out</th><th className="p-2 text-right">Hours</th><th className="p-2 text-right">OT</th><th className="p-2"></th></tr></thead>
              <tbody>
                {attendance.map((r: any) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.employee_name}</td><td className="p-2">{r.date}</td><td className="p-2">{r.time_in}</td><td className="p-2">{r.time_out}</td>
                    <td className="p-2 text-right">{Number(r.hours_worked).toFixed(2)}</td><td className="p-2 text-right">{Number(r.overtime_hours).toFixed(2)}</td>
                    <td className="p-2">{!r.time_out && <button onClick={() => clockOut(r.id)} className="text-xs text-green-600">Clock Out</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'leave' && (
        <div>
          <form onSubmit={submitLeave} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={leaveForm.employee_id} onChange={(e) => setLeaveForm({ ...leaveForm, employee_id: e.target.value })} required>
              <option value="">Employee</option>
              {employees.map((e: any) => <option key={e.id} value={e.id}>{e.name}</option>)}
            </select>
            <select className="border p-2 rounded" value={leaveForm.leave_type_id} onChange={(e) => setLeaveForm({ ...leaveForm, leave_type_id: e.target.value })} required>
              <option value="">Leave type</option>
              {leaveTypes.map((t: any) => <option key={t.id} value={t.id}>{t.name}</option>)}
            </select>
            <input className="border p-2 rounded" type="date" value={leaveForm.start_date} onChange={(e) => setLeaveForm({ ...leaveForm, start_date: e.target.value })} required />
            <input className="border p-2 rounded" type="date" value={leaveForm.end_date} onChange={(e) => setLeaveForm({ ...leaveForm, end_date: e.target.value })} required />
            <input className="border p-2 rounded w-16" type="number" value={leaveForm.days} onChange={(e) => setLeaveForm({ ...leaveForm, days: Number(e.target.value) })} />
            <input className="border p-2 rounded" placeholder="Reason" value={leaveForm.reason} onChange={(e) => setLeaveForm({ ...leaveForm, reason: e.target.value })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Request Leave</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Employee</th><th className="p-2 text-left">Type</th><th className="p-2 text-left">Start</th><th className="p-2 text-left">End</th><th className="p-2 text-right">Days</th><th className="p-2 text-left">Status</th><th className="p-2"></th></tr></thead>
              <tbody>
                {leave.map((r: any) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.employee_name}</td><td className="p-2">{r.leave_type_name}</td><td className="p-2">{r.start_date}</td><td className="p-2">{r.end_date}</td>
                    <td className="p-2 text-right">{r.days}</td><td className="p-2">{r.status}</td>
                    <td className="p-2 space-x-1">
                      {r.status === 'pending' && <>
                        <button onClick={() => approveLeave(r.id, 'approved')} className="text-xs text-green-600">Approve</button>
                        <button onClick={() => approveLeave(r.id, 'rejected')} className="text-xs text-red-600">Reject</button>
                      </>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {tab === 'payroll' && (
        <div>
          <form onSubmit={genPayroll} className="bg-white p-4 rounded shadow mb-4 flex gap-2 flex-wrap">
            <select className="border p-2 rounded" value={payForm.branch_id} onChange={(e) => setPayForm({ ...payForm, branch_id: e.target.value })}>
              <option value="">All branches</option>
              {branches.map((b: any) => <option key={b.id} value={b.id}>{b.name}</option>)}
            </select>
            <input className="border p-2 rounded w-16" type="number" value={payForm.period_month} onChange={(e) => setPayForm({ ...payForm, period_month: Number(e.target.value) })} />
            <input className="border p-2 rounded w-20" type="number" value={payForm.period_year} onChange={(e) => setPayForm({ ...payForm, period_year: Number(e.target.value) })} />
            <button className="bg-green-700 text-white px-4 py-2 rounded">Generate Payroll</button>
          </form>
          <div className="bg-white rounded shadow overflow-auto">
            <table className="w-full text-sm">
              <thead className="bg-gray-100"><tr><th className="p-2 text-left">Employee</th><th className="p-2 text-left">Period</th><th className="p-2 text-right">Basic</th><th className="p-2 text-right">OT</th><th className="p-2 text-right">Allow</th><th className="p-2 text-right">Deduct</th><th className="p-2 text-right">Net</th><th className="p-2 text-left">Status</th><th className="p-2"></th></tr></thead>
              <tbody>
                {payroll.map((r: any) => (
                  <tr key={r.id} className="border-t">
                    <td className="p-2">{r.employee_name}</td><td className="p-2">{r.period_month}/{r.period_year}</td>
                    <td className="p-2 text-right">{r.basic_salary}</td><td className="p-2 text-right">{r.overtime_pay}</td>
                    <td className="p-2 text-right">{r.allowances}</td><td className="p-2 text-right">{r.deductions}</td>
                    <td className="p-2 text-right font-bold">{r.net_pay}</td><td className="p-2">{r.status}</td>
                    <td className="p-2">{r.status !== 'paid' && <button onClick={() => markPaid(r.id)} className="text-xs text-green-600">Mark Paid</button>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
