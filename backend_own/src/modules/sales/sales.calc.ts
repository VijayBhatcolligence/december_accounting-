// SALES · the invoice arithmetic, pure (no database), so it is tested on its own.
// Place of supply: the buyer's state. Same state as our GSTIN → CGST + SGST (half the rate each); another state → IGST.
// Tax is worked out per line and added up per head, each rounded to the paisa (as the CA's specimens do).
import { r2, sum } from '../../shared/money';

export interface CalcLine {
  qty: number;
  rate: number;
  discount?: number;
  gstRate: number; // %, 0 when GST does not apply
}

export interface CalcResult {
  intraState: boolean;
  lines: { taxable: number; cgst: number; sgst: number; igst: number }[];
  taxable: number;
  cgst: number;
  sgst: number;
  igst: number;
  total: number;
}

export function calcInvoice(ourState: string, placeOfSupply: string, lines: CalcLine[]): CalcResult {
  const intraState = ourState === placeOfSupply;
  const out = lines.map((l) => {
    const taxable = r2(l.qty * l.rate - (l.discount ?? 0));
    if (intraState) {
      const half = r2((taxable * l.gstRate) / 200);
      return { taxable, cgst: half, sgst: half, igst: 0 };
    }
    return { taxable, cgst: 0, sgst: 0, igst: r2((taxable * l.gstRate) / 100) };
  });
  const taxable = sum(out.map((l) => l.taxable));
  const cgst = sum(out.map((l) => l.cgst));
  const sgst = sum(out.map((l) => l.sgst));
  const igst = sum(out.map((l) => l.igst));
  return { intraState, lines: out, taxable, cgst, sgst, igst, total: sum([taxable, cgst, sgst, igst]) };
}
