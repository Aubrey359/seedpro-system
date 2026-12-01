import React, { createContext, useContext, useState, useEffect } from 'react';
import { api, setToken, getToken } from './api';

interface User { id: number; email: string; name: string; role: string; branch_id: number | null; }
interface Ctx { user: User | null; loading: boolean; login: (e: string, p: string) => Promise<void>; logout: () => void; }

const AuthContext = createContext<Ctx>({ user: null, loading: true, login: async () => {}, logout: () => {} });

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  useEffect(() => {
    if (getToken()) {
      api('/api/auth/me').then((r) => setUser(r.user)).catch(() => setToken(null)).finally(() => setLoading(false));
    } else setLoading(false);
  }, []);
  async function login(email: string, password: string) {
    const r = await api('/api/auth/login', { method: 'POST', body: JSON.stringify({ email, password }) });
    setToken(r.token);
    setUser(r.user);
  }
  function logout() { setToken(null); setUser(null); }
  return <AuthContext.Provider value={{ user, loading, login, logout }}>{children}</AuthContext.Provider>;
}

export function useAuth() { return useContext(AuthContext); }
