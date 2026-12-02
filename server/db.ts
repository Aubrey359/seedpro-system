import { Database } from 'bun:sqlite';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const DB_PATH = process.env.DB_PATH || resolve(process.cwd(), 'data', 'seedpro.db');

export const db = new Database(DB_PATH, { create: true });

db.exec('PRAGMA journal_mode = WAL;');
db.exec('PRAGMA foreign_keys = ON;');

// Run schema
const schema = readFileSync(resolve(process.cwd(), 'server', 'schema.sql'), 'utf8');
db.exec(schema);

// Seed counters
const counters = ['order', 'sale', 'credit_note', 'journal', 'purchase', 'employee', 'vehicle'];
for (const c of counters) {
  db.prepare('INSERT OR IGNORE INTO counters (name, value) VALUES (?, 0)').run(c);
}

// Seed tax rates
const taxCount = db.prepare('SELECT COUNT(*) as c FROM tax_rates').get() as { c: number };
if (taxCount.c === 0) {
  db.prepare('INSERT INTO tax_rates (name, rate, type) VALUES (?, ?, ?)').run('VAT 16%', 0.16, 'vatable');
  db.prepare('INSERT INTO tax_rates (name, rate, type) VALUES (?, ?, ?)').run('Exempt', 0, 'exempt');
  db.prepare('INSERT INTO tax_rates (name, rate, type) VALUES (?, ?, ?)').run('Zero Rated', 0, 'zero_rated');
}

// Seed leave types
const leaveCount = db.prepare('SELECT COUNT(*) as c FROM leave_types').get() as { c: number };
if (leaveCount.c === 0) {
  db.prepare('INSERT INTO leave_types (name, days_per_year) VALUES (?, ?)').run('Annual', 21);
  db.prepare('INSERT INTO leave_types (name, days_per_year) VALUES (?, ?)').run('Sick', 14);
  db.prepare('INSERT INTO leave_types (name, days_per_year) VALUES (?, ?)').run('Maternity', 90);
  db.prepare('INSERT INTO leave_types (name, days_per_year) VALUES (?, ?)').run('Paternity', 14);
}

// Seed chart of accounts
const coaCount = db.prepare('SELECT COUNT(*) as c FROM chart_of_accounts').get() as { c: number };
if (coaCount.c === 0) {
  const accounts: [string, string, string][] = [
    ['1000', 'Cash', 'asset'],
    ['1010', 'Bank', 'asset'],
    ['1020', 'Accounts Receivable', 'asset'],
    ['1030', 'Inventory', 'asset'],
    ['1040', 'Fixed Assets', 'asset'],
    ['1050', 'Accumulated Depreciation', 'asset'],
    ['2000', 'Accounts Payable', 'liability'],
    ['2010', 'Tax Payable (VAT)', 'liability'],
    ['2020', 'Salaries Payable', 'liability'],
    ['3000', 'Owner Equity', 'equity'],
    ['3010', 'Retained Earnings', 'equity'],
    ['4000', 'Sales Revenue', 'revenue'],
    ['4010', 'Other Income', 'revenue'],
    ['5000', 'Cost of Goods Sold', 'expense'],
    ['5010', 'Salaries Expense', 'expense'],
    ['5020', 'Rent Expense', 'expense'],
    ['5030', 'Utilities Expense', 'expense'],
    ['5040', 'Fuel Expense', 'expense'],
    ['5050', 'Vehicle Maintenance Expense', 'expense'],
    ['5060', 'Depreciation Expense', 'expense'],
    ['5070', 'Marketing Expense', 'expense'],
    ['5080', 'Stock Loss/Damage Expense', 'expense'],
    ['5090', 'Bank Charges', 'expense'],
  ];
  const stmt = db.prepare('INSERT INTO chart_of_accounts (code, name, type) VALUES (?, ?, ?)');
  for (const a of accounts) stmt.run(...a);
}

// The four trading branches. Kenol is the head office the website sells from.
db.exec(`
  UPDATE OR IGNORE branches SET code='KEN', name='Kenol', is_main=1 WHERE id=1;
  UPDATE OR IGNORE branches SET code='ELD', name='Eldoret', is_main=0 WHERE id=2;
  INSERT OR IGNORE INTO branches (id, code, name, is_main) VALUES (3, 'NAR', 'Narok', 0), (4, 'NAK', 'Nakuru', 0);
`);

export function nextCounter(name: string): number {
  db.prepare('UPDATE counters SET value = value + 1 WHERE name = ?').run(name);
  const row = db.prepare('SELECT value FROM counters WHERE name = ?').get(name) as { value: number };
  return row.value;
}

export function fmtNum(n: number): string {
  return n.toLocaleString('en-KE', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}
