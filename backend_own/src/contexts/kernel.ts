// What every Backend 1.2 context shares: the call context, money in paise, ids. No SQL here.
// A context's service takes a Ctx (one transaction, one company, one user) and touches only its own schema.
import { randomUUID } from 'node:crypto';
import type { Tx } from '../db/pool';
import { AppError } from '../shared/errors';

export interface Ctx {
  c: Tx;
  companyId: string;
  user: string;
}

export const newId = () => randomUUID();

/** Money travels as paise (integers) inside the code and as "590000.00" strings in answers. */
export function paise(amount: number | string): number {
  const s = typeof amount === 'number' ? amount.toFixed(2) : amount.trim();
  if (!/^-?\d{1,16}(\.\d{1,2})?$/.test(s)) throw new AppError('AMOUNT_NOT_VALID', `"${amount}" is not an amount with up to 2 decimals`, 400);
  const [i, f = ''] = s.replace('-', '').split('.');
  const p = Number(i) * 100 + Number((f + '00').slice(0, 2));
  return s.startsWith('-') ? -p : p;
}
export const money = (p: number) => {
  const neg = p < 0;
  const a = Math.abs(Math.round(p));
  return `${neg ? '-' : ''}${Math.floor(a / 100)}.${String(a % 100).padStart(2, '0')}`;
};
/** A numeric column read from PostgreSQL (pool parses numeric to number) → paise. */
export const dbPaise = (v: unknown) => (v === null || v === undefined ? 0 : Math.round(Number(v) * 100));
export const sqlMoney = (p: number) => money(p); // bound as text; PostgreSQL casts it to numeric exactly

/** Tax of a taxable amount at a rate, rounded half away from zero to the paisa. */
export const taxOf = (taxablePaise: number, ratePercent: number) => Math.round((taxablePaise * ratePercent) / 100);

export const refuse = (code: string, message: string, status = 409, field?: string) => new AppError(code, message, status, field);
