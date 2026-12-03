import { useEffect, useState } from 'react';
import { blankConsignee, blankDispatch, blankEway, ConsigneePart, consigneeBody, DispatchPart, dispatchBody, EwayPart, ewayBody, PartyDetailsPart } from './voucherParts';
import { get, inr, post, showDate, type Item, type Ledger, type UserCode } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';

interface Preview {
  calc: { intraState: boolean; taxable: number; cgst: number; sgst: number; igst: number; total: number };
  lines: { side: 'Dr' | 'Cr'; label: string; amount: number }[];
  placeOfSupply: string;
  dueDate: string;
}

/** Vouchers > F8 Sales (item invoice). The screen sends the invoice; the server works out the tax and the entry. */
export function SalesVoucher({ user }: { user: UserCode }) {
  const ledgers = useLoad(() => get<Ledger[]>('/api/ledgers'));
  const items = useLoad(() => get<Item[]>('/api/items'));
  const s = useSave();
  const parties = ledgers.data?.filter((l) => l.source === 'customer') ?? [];
  const salesLedgers = ledgers.data?.filter((l) => l.group_code === 'SALES') ?? [];
  const [h, setH] = useState({ date: '2026-11-02', invoiceNo: '', debtorAccountId: '', salesLedgerCode: '', narration: '', dnId: '' });
  const dns = useLoad(() => get<{ id: string; no: string; date: string; debtor_account_id: string }[]>('/api/vouchers?type=delivery_note'));
  const partyDns = dns.data?.filter((d) => d.debtor_account_id === h.debtorAccountId) ?? [];
  const [rows, setRows] = useState([{ itemCode: '', qty: '', rate: '' }]);
  const [dispatch, setDispatch] = useState(blankDispatch);
  const [provideGst, setProvideGst] = useState(true); // Tally's default; the video set it to No (frame 700 → 720)
  const [consignee, setConsignee] = useState(blankConsignee);
  const [eway, setEway] = useState(blankEway);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<unknown>(null);

  useEffect(() => {
    if (!h.debtorAccountId && parties[0]) setH((x) => ({ ...x, debtorAccountId: parties[0].debtor_account_id! }));
    if (!h.salesLedgerCode && salesLedgers[0]) setH((x) => ({ ...x, salesLedgerCode: salesLedgers[0].code }));
    if (!rows[0].itemCode && items.data?.[0]) setRows((r) => [{ ...r[0], itemCode: items.data![0].item_code }, ...r.slice(1)]);
  }, [ledgers.data, items.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = () => ({
    date: h.date, invoiceNo: h.invoiceNo || undefined, debtorAccountId: h.debtorAccountId, salesLedgerCode: h.salesLedgerCode, narration: h.narration || undefined,
    items: rows.filter((r) => r.itemCode && Number(r.qty) > 0).map((r) => ({ itemCode: r.itemCode, qty: Number(r.qty), rate: Number(r.rate || 0) })),
    refs: h.dnId ? [{ type: 'delivery_note' as const, id: h.dnId, no: partyDns.find((d) => d.id === h.dnId)?.no ?? '' }] : undefined,
    details: { provideGstDetails: provideGst, dispatch: dispatchBody(dispatch), consignee: consigneeBody(consignee), eway: provideGst ? ewayBody(eway) : undefined },
  });

  // Ask the server for the entry whenever the invoice changes (it is the only one that works it out).
  useEffect(() => {
    const b = body();
    if (!b.debtorAccountId || !b.salesLedgerCode || !b.items.length) return setPreview(null);
    const t = setTimeout(() => {
      post<Preview>('/api/sales-vouchers/preview', b).then((p) => (setPreview(p), setPreviewError(null))).catch((e) => (setPreview(null), setPreviewError(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [h, rows, consignee]); // eslint-disable-line react-hooks/exhaustive-deps

  const setRow = (i: number, k: 'itemCode' | 'qty' | 'rate', v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const accept = () =>
    s.save(() => post<{ ref: string; invoiceNo: string; stage: string; tallyNo: number | null }>('/api/sales-vouchers', body()), (r) => (r.stage === 'posted' ? `Saved Sales ${r.tallyNo} (${r.invoiceNo}): posted to the books.` : `Saved ${r.invoiceNo} (${r.ref}). It waits for the Accounts Manager in Approvals.`)).then((r) => {
      if (r) setRows([{ itemCode: rows[0].itemCode, qty: '', rate: '' }]), setH({ ...h, invoiceNo: '', narration: '', dnId: '' }), setEway(blankEway), setConsignee(blankConsignee);
    });

  if (user !== 'ae')
    return <Panel title="Accounting Voucher Creation: Sales"><p className="problem">The Accounts Executive records vouchers. Switch to the maker at the top, or approve in Approvals (A).</p></Panel>;

  return (
    <Panel title="Accounting Voucher Creation" sub="Sales (F8) · Item Invoice" onSave={accept} busy={s.busy}>
      <div className="voucher-head">
        <Field label="Date"><input type="date" value={h.date} onChange={(e) => setH({ ...h, date: e.target.value })} /></Field>
        <Field label="Invoice no." note="Leave empty: the voucher type's numbering gives it (Tally: Alter > Voucher Type > Sales; here: Create menu > Voucher Type: Sales). Also the bill's name (New Ref)"><input value={h.invoiceNo} onChange={(e) => setH({ ...h, invoiceNo: e.target.value })} placeholder="From the voucher type" /></Field>
        <Field label="Party A/c name">
          <select value={h.debtorAccountId} onChange={(e) => setH({ ...h, debtorAccountId: e.target.value })}>
            {!parties.length && <option value="">No customer yet: Create, then Ledger under Sundry Debtors</option>}
            {parties.map((p) => <option key={p.debtor_account_id!} value={p.debtor_account_id!}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Delivery note no(s)" note="Kept as a reference on the entry (1-Dec meeting)">
          <select value={h.dnId} onChange={(e) => setH({ ...h, dnId: e.target.value })}>
            <option value="">None</option>
            {partyDns.map((d) => <option key={d.id} value={d.id}>Delivery Note {d.no} · {showDate(d.date)}</option>)}
          </select>
        </Field>
        <Field label="Sales ledger">
          <select value={h.salesLedgerCode} onChange={(e) => setH({ ...h, salesLedgerCode: e.target.value })}>
            {!salesLedgers.length && <option value="">No sales ledger yet</option>}
            {salesLedgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </Field>
      </div>
      <div className="subscreens">
        <DispatchPart v={dispatch} on={setDispatch} />
        {h.debtorAccountId && <PartyDetailsPart debtorAccountId={h.debtorAccountId} />}
        <ConsigneePart v={consignee} on={setConsignee} />
      </div>
      <table className="grid">
        <thead><tr><th>Name of item</th><th className="num">Quantity</th><th className="num">Rate</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td><select value={r.itemCode} onChange={(e) => setRow(i, 'itemCode', e.target.value)}>{items.data?.map((it) => <option key={it.item_code} value={it.item_code}>{it.display_name} ({it.gst_rate ?? 0}%)</option>)}</select></td>
              <td className="num"><input value={r.qty} onChange={(e) => setRow(i, 'qty', e.target.value)} inputMode="decimal" /></td>
              <td className="num"><input value={r.rate} onChange={(e) => setRow(i, 'rate', e.target.value)} inputMode="decimal" /></td>
              <td className="num">{inr(Number(r.qty || 0) * Number(r.rate || 0))}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="btn" onClick={() => setRows([...rows, { itemCode: items.data?.[0]?.item_code ?? '', qty: '', rate: '' }])}>+ Another item</button>
      <Field label="Provide GST/e-Way Bill details"><select value={provideGst ? 'yes' : 'no'} onChange={(e) => setProvideGst(e.target.value === 'yes')}><option value="yes">Yes</option><option value="no">No</option></select></Field>
      {provideGst && <div className="subscreens"><EwayPart v={eway} on={setEway} nature={`${preview ? (preview.calc.intraState ? 'Local' : 'Interstate') : 'Local'} Sales - ${preview && preview.calc.cgst + preview.calc.sgst + preview.calc.igst === 0 ? 'Exempt' : 'Taxable'}`} /></div>}
      <Field label="Narration"><input value={h.narration} onChange={(e) => setH({ ...h, narration: e.target.value })} /></Field>

      {preview && (
        <div className="entry">
          <h2>The entry this voucher will post <span className="muted">(worked out by the server · {preview.calc.intraState ? 'same state: CGST + SGST' : 'other state: IGST'} · due {showDate(preview.dueDate)})</span></h2>
          <table className="list">
            <thead><tr><th></th><th>Ledger</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
            <tbody>
              {preview.lines.map((l, i) => (
                <tr key={i}><td>{l.side}</td><td>{l.label}</td><td className="num">{l.side === 'Dr' ? inr(l.amount) : ''}</td><td className="num">{l.side === 'Cr' ? inr(l.amount) : ''}</td></tr>
              ))}
              <tr className="total"><td></td><td>Total</td><td className="num">{inr(preview.calc.total)}</td><td className="num">{inr(preview.calc.total)}</td></tr>
            </tbody>
          </table>
        </div>
      )}
      <Problem error={s.error ?? previewError} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}
