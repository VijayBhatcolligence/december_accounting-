import { useState } from 'react';
import { get, inr, showDate } from '../api';
import { Field, Panel, Problem, useLoad } from '../ui';

interface TB { openingStock: { debit: number | null; credit: number | null } | null; rows: { group: string; ledger: string; debit: number; credit: number }[]; totals: { debit: number; credit: number; agree: boolean } }

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

/** Trial Balance, ledger-wise, as Tally shows it for Event 001 (after_05): "For <date>", Closing Balance Debit / Credit,
 *  Opening Stock first, ledgers in name order, Grand Total. Event 001 contract: a read from the engine (E7). */
export function TrialBalance() {
  const [asOf, setAsOf] = useState(today());
  const tb = useLoad(() => get<TB>(`/api/reports/trial-balance?asOf=${asOf}`), [asOf]);
  const rows = [...(tb.data?.rows ?? [])].sort((a, b) => a.ledger.localeCompare(b.ledger));
  return (
    <Panel title="Trial Balance" sub={`For ${showDate(asOf)} · Closing Balance`}>
      {/* Tally's F2: Period */}
      <div className="voucher-head"><Field label="For (F2)"><input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field></div>
      <table className="list">
        <thead><tr><th>Particulars</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
        <tbody>
          {tb.data?.openingStock && <tr><td>Opening Stock</td><td className="num"></td><td className="num"></td></tr>}
          {rows.map((r) => (
            <tr key={`${r.group}-${r.ledger}`}><td>{r.ledger}</td><td className="num">{r.debit ? inr(r.debit) : ''}</td><td className="num">{r.credit ? inr(r.credit) : ''}</td></tr>
          ))}
          {tb.data && (
            <tr className="total">
              <td>Grand Total</td><td className="num">{inr(tb.data.totals.debit)}</td><td className="num">{inr(tb.data.totals.credit)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <Problem error={tb.error} />
    </Panel>
  );
}
