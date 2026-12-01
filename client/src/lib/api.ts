const BASE = '';

export function getToken(): string | null {
  return localStorage.getItem('seedpro_token');
}
export function setToken(t: string | null) {
  if (t) localStorage.setItem('seedpro_token', t);
  else localStorage.removeItem('seedpro_token');
}

export async function api(path: string, opts: RequestInit = {}) {
  const token = getToken();
  const headers: any = { 'Content-Type': 'application/json', ...(opts.headers || {}) };
  if (token) headers['Authorization'] = `Bearer ${token}`;
  const res = await fetch(BASE + path, { ...opts, headers });
  if (!res.ok) {
    let msg = res.statusText;
    try { const j = await res.json(); msg = j.error || msg; } catch {}
    throw new Error(msg);
  }
  if (res.status === 204) return null;
  return res.json();
}
