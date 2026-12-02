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
  return db
    .prepare(
      `SELECT u.id, u.email, u.name, u.role, u.branch_id, u.is_active, b.name AS branch_name
       FROM users u LEFT JOIN branches b ON b.id = u.branch_id WHERE u.id = ?`,
    )
    .get(id) as any;
}

// ceo owns the whole business; admin is the older name for that same account.
export const ROLES = ['ceo', 'hr', 'manager', 'accountant', 'cashier', 'fleet', 'admin'] as const;
export type Role = typeof ROLES[number];

/** Every role that works inside one branch. The CEO is the exception. */
export const BRANCH_ROLES = ['hr', 'manager', 'accountant', 'cashier', 'fleet'] as const;

export function isCeo(user: any): boolean {
  return !!user && (user.role === 'ceo' || user.role === 'admin');
}

export function hasRole(user: any, ...roles: string[]): boolean {
  if (!user) return false;
  if (isCeo(user)) return true;
  return roles.includes(user.role);
}

/** CEO sees every branch (null). Every other account is pinned to its own branch. */
export function branchScope(user: any): number | null {
  if (!user || isCeo(user)) return null;
  return Number(user.branch_id) || 0;
}

/**
 * Branch filter for a list request. A branch account can never ask for another
 * branch: its own branch always wins over the ?branch_id= value.
 */
export function scopeBranch(c: any): number | null {
  const pinned = branchScope(c.get('user'));
  if (pinned !== null) return pinned;
  const asked = Number(c.req.query('branch_id'));
  return Number.isInteger(asked) && asked > 0 ? asked : null;
}

/** Branch for a write. A branch account can only write into its own branch. */
export function enforceBranch(c: any, requested?: number | null): number | null {
  const pinned = branchScope(c.get('user'));
  return pinned !== null ? pinned : requested ?? null;
}

/** True when this account may read or change a row that carries branch_id. */
export function inBranch(c: any, row: any): boolean {
  const pinned = branchScope(c.get('user'));
  return pinned === null || (!!row && Number(row.branch_id) === pinned);
}

/** Load one row by id, or null when it belongs to another branch. */
export function ownRow(c: any, sql: string, id: any): any | null {
  const row = db.prepare(sql).get(id) as any;
  return row && inBranch(c, row) ? row : null;
}
