import { useState } from 'react';
import { get, inr, showDate } from '../api';
import { Field, Panel, Problem, useLoad } from '../ui';

const VOUCHER_NAME: Record<string, string> = { sales: 'Sales', purchase: 'Purchase', payment: 'Payment', receipt: 'Receipt', contra: 'Contra', journal: 'Journal', opening: 'Opening' };

interface Entry { id: string; date: string; voucherType: string; voucherNo: string | null; narration: string | null; lines: { ledger: string; debit: number; credit: number }[] }

/** Day Book: what was posted, day by day (posted entries only; waiting vouchers are in Approvals). */
export function DayBook() {
  const [r, setR] = useState({ from: '2026-04-01', to: '2027-03-31' });
  const d = useLoad(() => get<Entry[]>(`/api/reports/day-book?from=${r.from}&to=${r.to}`), [r.from, r.to]);
  return (
    <Panel title="Day Book" sub={`${showDate(r.from)} to ${showDate(r.to)}`}>
      <div className="voucher-head">
        <Field label="From"><input type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value })} /></Field>
        <Field label="To"><input type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })} /></Field>
      </div>
      <table className="list">
        <thead><tr><th>Date</th><th>Particulars</th><th>Vch type</th><th>Vch no.</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
        <tbody>
          {d.data?.flatMap((e) =>
            e.lines.map((l, i) => (
              <tr key={`${e.id}-${i}`} className={i === 0 ? 'first' : ''}>
                <td>{i === 0 ? showDate(e.date) : ''}</td><td className={i === 0 ? '' : 'indent'}>{l.ledger}</td>
                <td>{i === 0 ? VOUCHER_NAME[e.voucherType] ?? e.voucherType : ''}</td><td>{i === 0 ? e.voucherNo : ''}</td>
                <td className="num">{l.debit ? inr(l.debit) : ''}</td><td className="num">{l.credit ? inr(l.credit) : ''}</td>
              </tr>
            )),
          )}
          {!d.data?.length && <tr><td colSpan={6} className="muted empty">No posted entries in these dates</td></tr>}
        </tbody>
      </table>
      <Problem error={d.error} />
    </Panel>
  );
}
