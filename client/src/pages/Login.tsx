import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('ceo@seedpro.co.ke');
  const [password, setPassword] = useState('Ceo@2026');
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await login(email, password); navigate('/'); }
    catch (e: any) { setErr(e.message); }
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-green-50 p-4">
      <form onSubmit={submit} className="bg-white p-6 sm:p-8 rounded shadow w-full max-w-sm space-y-4">
        <h1 className="text-2xl font-bold text-green-900">SeedPro System</h1>
        <p className="text-sm text-gray-500">Sign in with your own account</p>
        {err && <div className="text-red-600 text-sm">{err}</div>}
        <input className="w-full border p-2 rounded" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full border p-2 rounded" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="w-full bg-green-700 text-white py-2 rounded">Sign in</button>
        <div className="text-xs text-gray-400">
          CEO · ceo@seedpro.co.ke<br />
          HR · hr@seedpro.co.ke<br />
          Accounts · accounts@seedpro.co.ke<br />
          Managers · manager.kenol@seedpro.co.ke, then eldoret / narok / nakuru
        </div>
      </form>
    </div>
  );
}
