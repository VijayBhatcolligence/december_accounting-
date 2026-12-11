import { useState } from 'react';
import { get, inr, showDate } from '../api';
import { Field, Panel, Problem, useLoad } from '../ui';

interface TB { rows: { account_id: string; name: string; nature: string; debit: string | null; credit: string | null; parties?: { name: string; debit: string | null; credit: string | null }[] }[]; total_debit: string; total_credit: string; from: string }

const today = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const amt = (v: string | null) => (v && Number(v) ? inr(Number(v)) : '');

/** Trial Balance, read from the engine: "For <date>", Closing Balance Debit / Credit, Grand Total. As Tally lists Sundry
 *  Debtors' parties, the customers are shown under Trade Receivables (counterparty-totals, E11). */
export function TrialBalance() {
  const [asOf, setAsOf] = useState(today());
  const tb = useLoad(() => get<TB>(`/api/reports/trial-balance?asOf=${asOf}`), [asOf]);
  return (
    <Panel title="Trial Balance" sub={`For ${showDate(asOf)} · Closing Balance · from the engine`}>
      <div className="voucher-head"><Field label="For (F2)"><input type="date" value={asOf} onChange={(e) => setAsOf(e.target.value)} /></Field></div>
      <table className="list">
        <thead><tr><th>Particulars</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
        <tbody>
          {tb.data?.rows.flatMap((r) => [
            <tr key={r.account_id}><td>{r.name}</td><td className="num">{amt(r.debit)}</td><td className="num">{amt(r.credit)}</td></tr>,
            ...(r.parties ?? []).map((p) => <tr key={`${r.account_id}/${p.name}`}><td className="indent"><i>{p.name}</i></td><td className="num"><i>{amt(p.debit)}</i></td><td className="num"><i>{amt(p.credit)}</i></td></tr>),
          ])}
          {tb.data && <tr className="total"><td>Grand Total</td><td className="num">{inr(Number(tb.data.total_debit))}</td><td className="num">{inr(Number(tb.data.total_credit))}</td></tr>}
        </tbody>
      </table>
      <Problem error={tb.error} />
    </Panel>
  );
}
