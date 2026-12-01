import React, { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../lib/auth';

export default function Login() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const [email, setEmail] = useState('admin@seedpro.co.ke');
  const [password, setPassword] = useState('admin123');
  const [err, setErr] = useState('');
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    try { await login(email, password); navigate('/'); }
    catch (e: any) { setErr(e.message); }
  }
  return (
    <div className="min-h-screen flex items-center justify-center bg-green-50">
      <form onSubmit={submit} className="bg-white p-8 rounded shadow w-96 space-y-4">
        <h1 className="text-2xl font-bold text-green-900">SeedPro System</h1>
        <p className="text-sm text-gray-500">Sign in to continue</p>
        {err && <div className="text-red-600 text-sm">{err}</div>}
        <input className="w-full border p-2 rounded" placeholder="Email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <input className="w-full border p-2 rounded" type="password" placeholder="Password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <button className="w-full bg-green-700 text-white py-2 rounded">Sign in</button>
        <div className="text-xs text-gray-400">Default: admin@seedpro.co.ke / admin123</div>
      </form>
    </div>
  );
}
