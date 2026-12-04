import { useState } from 'react';
import { get, inr, showDate, type Item } from '../api';
import { Field, Panel, Problem, useLoad } from '../ui';

interface Report {
  lines: { date: string; party: string | null; voucherType: string; voucherNo: string; outwardsQty: number; outwardsValue: number }[];
  totals: { outwardsQty: number; outwardsValue: number; closingQty: number };
}
const qty = (n: number) => (n < 0 ? `(-)${Math.abs(n)}` : String(n));
const val = (n: number) => (n < 0 ? `(-)${inr(Math.abs(n))}` : inr(n));

/** Tally: Display More Reports > Stock Item Vouchers (03_tally/event003, after_02). A sales return on a credit note is a
 *  negative outward, as Tally shows it. */
export function StockItemVouchers() {
  const items = useLoad(() => get<Item[]>('/api/items'));
  const [f, setF] = useState({ item: '', from: '2026-04-01', to: '2027-03-31' });
  const item = f.item || items.data?.[0]?.item_code || '';
  const r = useLoad(() => (item ? get<Report>(`/api/reports/stock-item-vouchers?item=${encodeURIComponent(item)}&from=${f.from}&to=${f.to}`) : Promise.resolve(null)), [item, f.from, f.to]);
  return (
    <Panel title="Stock Item Vouchers" sub="Display More Reports > Stock Item">
      <div className="voucher-head">
        <Field label="Stock item"><select value={item} onChange={(e) => setF({ ...f, item: e.target.value })}>{items.data?.map((i) => <option key={i.item_code} value={i.item_code}>{i.display_name}</option>)}</select></Field>
        <Field label="From"><input type="date" value={f.from} onChange={(e) => setF({ ...f, from: e.target.value })} /></Field>
        <Field label="To"><input type="date" value={f.to} onChange={(e) => setF({ ...f, to: e.target.value })} /></Field>
      </div>
      <table className="list">
        <thead><tr><th>Date</th><th>Particulars</th><th>Vch type</th><th>Vch no.</th><th className="num">Outwards qty</th><th className="num">Outwards value</th></tr></thead>
        <tbody>
          {r.data?.lines.map((l, i) => (
            <tr key={i}><td>{showDate(l.date)}</td><td>{l.party}</td><td>{l.voucherType}</td><td>{l.voucherNo}</td><td className="num">{qty(l.outwardsQty)}</td><td className="num">{val(l.outwardsValue)}</td></tr>
          ))}
          {r.data && <tr className="total"><td></td><td>Totals · closing {qty(r.data.totals.closingQty)}</td><td></td><td></td><td className="num">{qty(r.data.totals.outwardsQty)}</td><td className="num">{val(r.data.totals.outwardsValue)}</td></tr>}
        </tbody>
      </table>
      <Problem error={r.error} />
    </Panel>
  );
}
