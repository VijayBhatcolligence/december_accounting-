// GSTIN and PAN checks, as Tally applies them when a GSTIN is typed (GST Details, party ledger).
// GSTIN = 2-digit state code + the PAN (10) + entity number (1) + 'Z' + check character (base-36 checksum of the first 14).
export const PAN_RE = /^[A-Z]{3}[ABCFGHLJPTK][A-Z][0-9]{4}[A-Z]$/; // 4th letter: the holder's type (C company, F firm, P person …)
export const GSTIN_RE = /^[0-9]{2}[A-Z]{3}[ABCFGHLJPTK][A-Z][0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$/;

const CHARS = '0123456789ABCDEFGHIJKLMNOPQRSTUVWXYZ';

/** The check character GSTN computes over the first 14 characters. */
export function gstinCheckChar(first14: string): string {
  let sum = 0;
  for (let i = 0; i < 14; i++) {
    const p = CHARS.indexOf(first14[i]) * (i % 2 === 0 ? 1 : 2);
    sum += Math.floor(p / 36) + (p % 36);
  }
  return CHARS[(36 - (sum % 36)) % 36];
}

export type GstinProblem = 'format' | 'check_digit' | null;

export function gstinProblem(gstin: string): GstinProblem {
  if (!GSTIN_RE.test(gstin)) return 'format';
  return gstinCheckChar(gstin.slice(0, 14)) === gstin[14] ? null : 'check_digit';
}

export const panOfGstin = (gstin: string) => gstin.slice(2, 12);
export const stateOfGstin = (gstin: string) => gstin.slice(0, 2);
