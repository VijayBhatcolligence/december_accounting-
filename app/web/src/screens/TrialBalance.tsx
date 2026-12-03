import { get, inr } from '../api';
import { Panel, Problem, useLoad } from '../ui';

interface TB { openingStock: { debit: number | null; credit: number | null } | null; rows: { group: string; ledger: string; debit: number; credit: number }[]; totals: { debit: number; credit: number; agree: boolean } }

/** Trial Balance, closing balances by group and ledger. Compare it line by line with real Tally's. */
export function TrialBalance() {
  const tb = useLoad(() => get<TB>('/api/reports/trial-balance'));
  const groups = [...new Set(tb.data?.rows.map((r) => r.group) ?? [])];
  return (
    <Panel title="Trial Balance" sub="Closing balances">
      <table className="list">
        <thead><tr><th>Particulars</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
        <tbody>
          {tb.data?.openingStock && <tr className="group"><td>Opening Stock</td><td className="num"></td><td className="num"></td></tr>}
          {groups.flatMap((g) => [
            <tr key={g} className="first group"><td><b>{g}</b></td><td></td><td></td></tr>,
            ...tb.data!.rows.filter((r) => r.group === g).map((r) => (
              <tr key={`${g}-${r.ledger}`}><td className="indent">{r.ledger}</td><td className="num">{r.debit ? inr(r.debit) : ''}</td><td className="num">{r.credit ? inr(r.credit) : ''}</td></tr>
            )),
          ])}
          {tb.data && (
            <tr className="total">
              <td>Grand Total {tb.data.totals.agree ? '' : '(DO NOT AGREE)'}</td><td className="num">{inr(tb.data.totals.debit)}</td><td className="num">{inr(tb.data.totals.credit)}</td>
            </tr>
          )}
        </tbody>
      </table>
      <Problem error={tb.error} />
    </Panel>
  );
}
