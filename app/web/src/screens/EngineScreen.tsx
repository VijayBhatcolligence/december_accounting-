// Not a Tally screen: what Aryan's engine holds for our company, read from the engine itself (ENGINE_URL on the server).
// Day Book and Trial Balance as the engine answers them, beside the status of the link (our company → P&C → engine book).
import { useState } from 'react';
import { get } from '../api';
import { Panel, useLoad } from '../ui';

type Status = { configured?: false; reachable?: boolean; problem?: string; reason?: string; ourBook?: { book_id?: string; name?: string; how?: string; problem?: string; reason?: string }; rule?: { event_type: string; version: number; facts: number }; books?: { name: string }[] };
type Day = { entries: { journal_entry_id: string; entry_date: string; source_doc_no: string | null; event_type: string | null; narration: string | null; total: string; reversed: boolean; reverses_entry_id: string | null }[] };
type Tb = { rows: { name: string; nature: string; debit: string | null; credit: string | null }[]; total_debit: string; total_credit: string };
const inr = (s: string | null) => (s ? Number(s).toLocaleString('en-IN', { minimumFractionDigits: 2 }) : '');

export function EngineScreen() {
  const [from, setFrom] = useState('2026-12-01');
  const [to, setTo] = useState('2026-12-31');
  const status = useLoad(() => get<Status>('/api/engine/status'), []);
  const on = status.data?.reachable && status.data.ourBook?.book_id;
  const day = useLoad(() => (on ? get<Day>(`/api/engine/day-book?from=${from}&to=${to}`) : Promise.resolve(null)), [on, from, to]);
  const tb = useLoad(() => (on ? get<Tb>(`/api/engine/trial-balance?asOf=${to}`) : Promise.resolve(null)), [on, to]);
  const s = status.data;
  return (
    <Panel title="Accounting Engine" sub="Not a Tally screen · read from Aryan's engine">
      {!s ? <p className="muted">Asking the engine…</p>
        : s.configured === false ? <p className="muted">The engine is not set up for this app. Start it, then start our server with ENGINE_URL (for example http://localhost:8000).</p>
        : !s.reachable ? <p className="error">The engine does not answer: {s.reason}</p>
        : (
          <>
            <p>Our book in the engine: <b>{s.ourBook?.name ?? `none (${s.ourBook?.problem}: ${s.ourBook?.reason})`}</b>{s.ourBook?.how ? <span className="muted"> · found in P&amp;C by {s.ourBook.how}</span> : null} · rule {s.rule?.event_type} v{s.rule?.version} ({s.rule?.facts} facts)</p>
            <p>
              From <input type="date" value={from} onChange={(e) => setFrom(e.target.value)} /> to <input type="date" value={to} onChange={(e) => setTo(e.target.value)} />
            </p>
            <h2 className="side-title">Day Book (engine)</h2>
            <table className="list">
              <thead><tr><th>Date</th><th>Vch No.</th><th>Event</th><th>Narration</th><th className="num">Amount</th><th /></tr></thead>
              <tbody>
                {(day.data?.entries ?? []).map((e) => (
                  <tr key={e.journal_entry_id}><td>{e.entry_date}</td><td>{e.source_doc_no}</td><td>{e.event_type ?? (e.reverses_entry_id ? 'reversal' : 'manual')}</td><td>{e.narration}</td><td className="num">{inr(e.total)}</td><td className="muted">{e.reversed ? 'reversed' : ''}</td></tr>
                ))}
                {day.data && !day.data.entries.length && <tr><td colSpan={6} className="muted">No entries in the engine for these dates.</td></tr>}
              </tbody>
            </table>
            <h2 className="side-title">Trial Balance (engine) as on {to}</h2>
            <table className="list">
              <thead><tr><th>Account</th><th>Nature</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
              <tbody>
                {(tb.data?.rows ?? []).map((r) => <tr key={r.name}><td>{r.name}</td><td className="muted">{r.nature}</td><td className="num">{inr(r.debit)}</td><td className="num">{inr(r.credit)}</td></tr>)}
              </tbody>
              {tb.data && <tfoot><tr><td>Grand Total</td><td /><td className="num">{inr(tb.data.total_debit)}</td><td className="num">{inr(tb.data.total_credit)}</td></tr></tfoot>}
            </table>
          </>
        )}
    </Panel>
  );
}
