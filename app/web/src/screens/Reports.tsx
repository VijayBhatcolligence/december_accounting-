// Tally's two "where does everything sit" reports: Profit & Loss A/c (Gateway → Profit & Loss A/c) and the Chart of
// Accounts (Gateway → Chart of Accounts). Both read the same posted lines as the Trial Balance; they change nothing.
import { useState } from 'react';
import { get, inr, showDate } from '../api';
import { Panel, Problem, useLoad } from '../ui';

type PLLine = { label: string; amount: number | null; ledgers?: { name: string; amount: number }[]; note?: string };
interface PL { from: string; to: string; financialYear: string | null; trading: { debit: PLLine[]; credit: PLLine[]; total: number }; pl: { debit: PLLine[]; credit: PLLine[]; total: number }; nettProfit: number }

const amt = (n: number | null) => (n === null ? '' : n < 0 ? `(-)${inr(-n)}` : inr(n));

/** One side of one part: the lines, with each group's ledgers underneath when "detailed" is on (Tally's Alt+F5). */
function Side({ lines, detailed, total }: { lines: PLLine[]; detailed: boolean; total: number }) {
  return (
    <table className="list pl-side">
      <tbody>
        {lines.flatMap((l) => [
          <tr key={l.label} className={l.ledgers ? 'first' : 'first carry'}>
            <td><b>{l.label}</b>{l.note && <small className="muted"> · {l.note}</small>}</td><td className="num"></td><td className="num">{amt(l.amount)}</td>
          </tr>,
          ...(detailed && l.ledgers ? l.ledgers.map((x) => <tr key={`${l.label}-${x.name}`}><td className="indent">{x.name}</td><td className="num">{amt(x.amount)}</td><td></td></tr>) : []),
        ])}
        <tr className="total"><td>Total</td><td></td><td className="num">{inr(total)}</td></tr>
      </tbody>
    </table>
  );
}

export function ProfitAndLoss() {
  const pl = useLoad(() => get<PL | null>('/api/reports/profit-and-loss'));
  const [detailed, setDetailed] = useState(true);
  const r = pl.data;
  return (
    <Panel title="Profit & Loss A/c" sub={r ? `${r.financialYear ?? ''} · ${showDate(r.from)} to ${showDate(r.to)}` : ''}>
      <p className="row-actions"><label><input type="checkbox" checked={detailed} onChange={(e) => setDetailed(e.target.checked)} /> Detailed (show ledgers under each group, Tally Alt+F5)</label></p>
      {r && (
        <div className="pl">
          <div><h3 className="pl-head">Particulars</h3><Side lines={r.trading.debit} detailed={detailed} total={r.trading.total} /></div>
          <div><h3 className="pl-head">Particulars</h3><Side lines={r.trading.credit} detailed={detailed} total={r.trading.total} /></div>
          <div><Side lines={r.pl.debit} detailed={detailed} total={r.pl.total} /></div>
          <div><Side lines={r.pl.credit} detailed={detailed} total={r.pl.total} /></div>
        </div>
      )}
      {r && <p className="note">Left side: expenses and the profit; right side: income. Opening and Closing Stock are blank: stock valuation is not built yet (the run entered no opening stock or purchase cost). Not seen in the video: compare once with TallyPrime's Profit &amp; Loss A/c.</p>}
      {pl.data === null && <p>Create the company first.</p>}
      <Problem error={pl.error} />
    </Panel>
  );
}

type Node = { code: string; name: string; nature: string; ledgers: string[]; groups: Node[] };
interface COA { primaryLedgers: string[]; groups: Node[]; counts: Record<string, number>; voucherTypes: { name: string; shortcut: string; active: boolean }[]; units: { symbol: string; name: string; uqc: string }[]; stockItems: { name: string; unit: string; stock_group: string; hsn_sac: string; gst_rate: number }[]; gstRegistrations: { gstin: string; state: string }[] }

function GroupRows({ n, depth }: { n: Node; depth: number }) {
  const empty = !n.ledgers.length && !n.groups.length;
  return (
    <>
      <tr className={depth === 0 ? 'first group' : ''}><td style={{ paddingLeft: 12 + depth * 22 }}>{depth === 0 ? <b>{n.name}</b> : <i>{n.name}</i>}{empty && <small className="muted"> · no ledgers</small>}</td><td className="muted">{n.nature}</td></tr>
      {n.groups.map((g) => <GroupRows key={g.code} n={g} depth={depth + 1} />)}
      {n.ledgers.map((l) => <tr key={`${n.code}-${l}`}><td style={{ paddingLeft: 12 + (depth + 1) * 22 }}>{l}</td><td className="muted">ledger</td></tr>)}
    </>
  );
}

const TABS = ['Groups & Ledgers', 'Voucher Types', 'Stock Items', 'Units', 'GST Registration'] as const;

export function ChartOfAccounts() {
  const coa = useLoad(() => get<COA>('/api/reports/chart-of-accounts'));
  const [tab, setTab] = useState<(typeof TABS)[number]>('Groups & Ledgers');
  const d = coa.data;
  return (
    <Panel title="Chart of Accounts" sub={d ? `${d.counts.groups} groups · ${d.counts.ledgers} ledgers · ${d.counts.voucherTypes} voucher types · ${d.counts.stockItems} stock item` : ''}>
      <p className="seg" role="group" aria-label="Masters">{TABS.map((t) => <button key={t} aria-pressed={tab === t} onClick={() => setTab(t)}>{t}</button>)}</p>
      {d && tab === 'Groups & Ledgers' && (
        <table className="list">
          <thead><tr><th>Group / Ledger</th><th>Nature</th></tr></thead>
          <tbody>
            {d.primaryLedgers.map((l) => <tr key={l} className="first"><td>{l}</td><td className="muted">ledger under Primary</td></tr>)}
            {d.groups.map((g) => <GroupRows key={g.code} n={g} depth={0} />)}
          </tbody>
        </table>
      )}
      {d && tab === 'Voucher Types' && (
        <table className="list"><thead><tr><th>Voucher type</th><th>Key</th><th>Active</th></tr></thead>
          <tbody>{d.voucherTypes.map((v) => <tr key={v.name}><td>{v.name}</td><td>{v.shortcut}</td><td>{v.active ? 'Yes' : 'No'}</td></tr>)}</tbody></table>
      )}
      {d && tab === 'Stock Items' && (
        <table className="list"><thead><tr><th>Stock item</th><th>Under</th><th>Unit</th><th>HSN</th><th className="num">GST %</th></tr></thead>
          <tbody>{d.stockItems.map((i) => <tr key={i.name}><td>{i.name}</td><td>{i.stock_group}</td><td>{i.unit}</td><td>{i.hsn_sac}</td><td className="num">{i.gst_rate}</td></tr>)}</tbody></table>
      )}
      {d && tab === 'Units' && (
        <table className="list"><thead><tr><th>Symbol</th><th>Formal name</th><th>UQC</th></tr></thead>
          <tbody>{d.units.map((u) => <tr key={u.symbol}><td>{u.symbol}</td><td>{u.name}</td><td>{u.uqc}</td></tr>)}</tbody></table>
      )}
      {d && tab === 'GST Registration' && (
        <table className="list"><thead><tr><th>GSTIN</th><th>State code</th></tr></thead>
          <tbody>{d.gstRegistrations.map((g) => <tr key={g.gstin}><td>{g.gstin}</td><td>{g.state}</td></tr>)}</tbody></table>
      )}
      <Problem error={coa.error} />
    </Panel>
  );
}
