import { describe, expect, it } from 'vitest';
import { entryProblems } from '../src/modules/journal/journal.service';
import { calcInvoice } from '../src/modules/sales/sales.calc';

describe('invoice arithmetic', () => {
  it('specimen A1: 100 NOS at 1,000, 18%, Karnataka to Karnataka → CGST 9,000 + SGST 9,000 = 1,18,000', () => {
    const r = calcInvoice('29', '29', [{ qty: 100, rate: 1000, gstRate: 18 }]);
    expect(r).toMatchObject({ intraState: true, taxable: 100000, cgst: 9000, sgst: 9000, igst: 0, total: 118000 });
  });
  it('another state → IGST only', () => {
    const r = calcInvoice('29', '33', [{ qty: 100, rate: 1000, gstRate: 18 }]);
    expect(r).toMatchObject({ intraState: false, cgst: 0, sgst: 0, igst: 18000, total: 118000 });
  });
  it('rounds each line to the paisa and adds up without drift', () => {
    const r = calcInvoice('29', '29', [{ qty: 3, rate: 33.33, gstRate: 5 }, { qty: 1, rate: 0.1, gstRate: 18 }]);
    expect(r.taxable).toBe(100.09);
    expect(r.cgst).toBe(2.5 + 0.01);
    expect(r.total).toBe(105.11); // 100.09 + 2.51 + 2.51, exact to the paisa
  });
});

describe('journal rules', () => {
  const ledgers = new Map([
    ['107010', { isGroup: false, accountType: 'receivable', name: 'Trade receivables' }],
    ['490001', { isGroup: false, accountType: null, name: 'Sales – Domestic Goods' }],
    ['PL-I', { isGroup: true, accountType: null, name: 'Revenue from operations' }],
  ]);
  it('accepts a balanced entry with the customer named on the receivable line', () => {
    expect(entryProblems([{ ledgerCode: '107010', debtorAccountId: 'x', debit: 100, credit: 0 }, { ledgerCode: '490001', debit: 0, credit: 100 }], ledgers)).toEqual([]);
  });
  it('refuses an unbalanced entry, a group, and a receivable line without a customer', () => {
    const codes = entryProblems([{ ledgerCode: '107010', debit: 100, credit: 0 }, { ledgerCode: 'PL-I', debit: 0, credit: 90 }], ledgers).map((p) => p.code);
    expect(codes).toEqual(expect.arrayContaining(['ENTRY_NOT_BALANCED', 'POSTED_TO_A_GROUP', 'SUBLEDGER_MISMATCH']));
  });
});
