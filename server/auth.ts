import { hash, compare } from 'bcryptjs';
import { SignJWT, jwtVerify } from 'jose';
import { db } from './db';

const SECRET = new TextEncoder().encode(process.env.JWT_SECRET || 'seedpro-dev-secret-change-me');

export async function hashPassword(pw: string): Promise<string> {
  return hash(pw, 10);
}

export async function verifyPassword(pw: string, h: string): Promise<boolean> {
  return compare(pw, h);
}

export async function issueToken(user: { id: number; email: string; role: string; branch_id: number | null }): Promise<string> {
  return new SignJWT({ sub: String(user.id), email: user.email, role: user.role, branch_id: user.branch_id })
    .setProtectedHeader({ alg: 'HS256' })
    .setIssuedAt()
    .setExpirationTime('7d')
    .sign(SECRET);
}

export async function verifyToken(token: string): Promise<any> {
  const { payload } = await jwtVerify(token, SECRET);
  return payload;
}

export function getUserById(id: number) {
  return db.prepare('SELECT id, email, name, role, branch_id, is_active FROM users WHERE id = ?').get(id) as any;
}

export const ROLES = ['admin', 'manager', 'cashier', 'hr', 'accountant', 'fleet'] as const;
export type Role = typeof ROLES[number];

export function hasRole(user: any, ...roles: string[]): boolean {
  if (!user) return false;
  if (user.role === 'admin') return true;
  return roles.includes(user.role);
}
