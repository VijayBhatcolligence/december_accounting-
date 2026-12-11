import { useState } from 'react';
import { get, inr, post, showDate, type UserCode } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';
import { LATER } from '../scope';

interface Entry {
  id: string; date: string; voucherType: string; voucherNo: string | null; narration: string | null; particulars: string;
  debit: string | null; credit: string | null; cancelled: boolean; documentId: string | null; documentStatus: string | null;
  lines: { account: string; side: 'debit' | 'credit'; amount: string }[];
}

/** Day Book, read from the engine (its entries; party names from P&C). As Tally: Date, Particulars, Vch Type, Vch No.,
 *  Debit, Credit; Ctrl+Enter shows the lines. A Sales voucher can be cancelled (X) from here: the engine reverses it. */
export function DayBook({ user, approvals }: { user: UserCode; approvals: boolean; onAlter?: (id: string) => void }) {
  const s = useSave();
  const [r, setR] = useState({ from: '2026-12-01', to: '2027-03-31' });
  const [open, setOpen] = useState<string | null>(null);
  const d = useLoad(() => get<{ entries: Entry[]; from: string }>(`/api/reports/day-book?from=${r.from}&to=${r.to}`), [r.from, r.to]);
  const cancel = (e: Entry) => {
    const reason = window.prompt(`Cancel ${e.voucherNo}? The engine reverses its entry; the number stays used. Why?`);
    if (reason) s.save(() => post(`/api/sales-vouchers/${e.documentId}/cancel`, { reason }), () => `${e.voucherNo} cancelled.`).then((x) => x && d.reload());
  };
  return (
    <Panel title="Day Book" sub={`${showDate(r.from)} to ${showDate(r.to)} · from the engine`}>
      <div className="voucher-head">
        <Field label="From"><input type="date" value={r.from} onChange={(e) => setR({ ...r, from: e.target.value })} /></Field>
        <Field label="To"><input type="date" value={r.to} onChange={(e) => setR({ ...r, to: e.target.value })} /></Field>
      </div>
      <table className="list">
        <thead><tr><th>Date</th><th>Particulars</th><th>Vch Type</th><th>Vch No.</th><th className="num">Debit</th><th className="num">Credit</th><th></th></tr></thead>
        <tbody>
          {d.data?.entries.flatMap((e) => [
            <tr key={e.id} className="first">
              <td>{showDate(e.date)}</td><td>{e.particulars}{e.cancelled && <i className="muted"> (cancelled)</i>}{e.narration && <div className="muted"><i>{e.narration}</i></div>}</td><td>{e.voucherType}</td><td>{e.voucherNo}</td>
              <td className="num">{e.debit ? inr(Number(e.debit)) : ''}</td><td className="num">{e.credit ? inr(Number(e.credit)) : ''}</td>
              <td className="num">
                <button className="btn" onClick={() => setOpen(open === e.id ? null : e.id)}>{open === e.id ? 'Hide lines' : 'Lines'}</button>{' '}
                {LATER && e.documentId && e.documentStatus === 'approved' && (user === 'am' || !approvals) && <button className="btn" onClick={() => cancel(e)}>Cancel Vch (X)</button>}
              </td>
            </tr>,
            ...(open === e.id ? e.lines.map((l, i) => (
              <tr key={`${e.id}-${i}`}><td /><td className="indent">{l.account}</td><td /><td /><td className="num">{l.side === 'debit' ? inr(Number(l.amount)) : ''}</td><td className="num">{l.side === 'credit' ? inr(Number(l.amount)) : ''}</td><td /></tr>
            )) : []),
          ])}
          {d.data && !d.data.entries.length && <tr><td colSpan={7} className="muted empty">No entries in the engine for these dates</td></tr>}
        </tbody>
      </table>
      {d.data && <p className="muted">{d.data.from}</p>}
      <Problem error={s.error ?? d.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}
