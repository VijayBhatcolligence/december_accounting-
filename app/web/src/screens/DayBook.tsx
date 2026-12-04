import { useState } from 'react';
import { get, inr, post, showDate, type UserCode } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';

const VOUCHER_NAME: Record<string, string> = { credit_note: 'Credit Note', sales: 'Sales', purchase: 'Purchase', payment: 'Payment', receipt: 'Receipt', contra: 'Contra', journal: 'Journal', opening: 'Opening' };

interface Entry { id: string; date: string; voucherType: string; voucherNo: string | null; narration: string | null; salesInvoiceId: string | null; cancelled?: boolean; lines: { ledger: string; debit: number; credit: number }[] }

/** Day Book: what was posted, day by day (posted entries only; waiting vouchers are in Approvals). As Tally (r01): a Sales
 *  voucher can be altered (Enter: Alter) or cancelled (X: Cancel Vch) from here. */
export function DayBook({ user, approvals, onAlter }: { user: UserCode; approvals: boolean; onAlter: (salesInvoiceId: string) => void }) {
  const s = useSave();
  const [r, setR] = useState({ from: '2026-04-01', to: '2027-03-31' });
  const d = useLoad(() => get<Entry[]>(`/api/reports/day-book?from=${r.from}&to=${r.to}`), [r.from, r.to]);
  const cancel = (e: Entry) => {
    const reason = window.prompt(`Cancel ${e.voucherNo}? Its entry is reversed; the number stays used. Why?`);
    if (reason) s.save(() => post(`/api/sales-vouchers/${e.salesInvoiceId}/cancel`, { reason }), () => `${e.voucherNo} cancelled.`).then((x) => x && d.reload());
  };
  return (
    <Panel title="Day Book" sub={`${showDate(r.from)} to ${showDate(r.to)}`}>
      <div className="voucher-head">
        <Field label="From"><input type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value })} /></Field>
        <Field label="To"><input type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })} /></Field>
      </div>
      <table className="list">
        <thead><tr><th>Date</th><th>Particulars</th><th>Vch type</th><th>Vch no.</th><th className="num">Debit</th><th className="num">Credit</th><th></th></tr></thead>
        <tbody>
          {d.data?.flatMap((e) =>
            e.cancelled ? [ // as Tally (r18): the voucher stays, marked cancelled, with no amount
              <tr key={e.id} className="first">
                <td>{showDate(e.date)}</td><td className="muted"><i>(cancelled)</i></td><td>{VOUCHER_NAME[e.voucherType] ?? e.voucherType}</td><td>{e.voucherNo}</td><td /><td /><td />
              </tr>,
            ] : e.lines.map((l, i) => (
              <tr key={`${e.id}-${i}`} className={i === 0 ? 'first' : ''}>
                <td>{i === 0 ? showDate(e.date) : ''}</td><td className={i === 0 ? '' : 'indent'}>{l.ledger}</td>
                <td>{i === 0 ? VOUCHER_NAME[e.voucherType] ?? e.voucherType : ''}</td><td>{i === 0 ? e.voucherNo : ''}</td>
                <td className="num">{l.debit ? inr(l.debit) : ''}</td><td className="num">{l.credit ? inr(l.credit) : ''}</td>
                <td className="num">{i === 0 && e.salesInvoiceId && <>
                  {user === 'ae' && <button className="btn" onClick={() => onAlter(e.salesInvoiceId!)}>Alter</button>}{' '}
                  {(user === 'am' || !approvals) && <button className="btn" onClick={() => cancel(e)}>Cancel Vch (X)</button>}
                </>}</td>
              </tr>
            )),
          )}
          {!d.data?.length && <tr><td colSpan={7} className="muted empty">No posted entries in these dates</td></tr>}
        </tbody>
      </table>
      <Problem error={s.error ?? d.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}
