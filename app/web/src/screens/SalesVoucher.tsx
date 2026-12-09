import { useEffect, useState } from 'react';
import { blankConsignee, blankDispatch, blankEway, ConsigneePart, consigneeBody, DispatchPart, dispatchBody, EwayPart, ewayBody, PartyDetailsPart, type Consignee, type Dispatch, type Eway } from './voucherParts';
import { get, inr, post, put, showDate, type Item, type Ledger, type UserCode } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';
import { LATER } from '../scope';
import { compact, SendsPanel } from './sends';

type Row = Record<string, unknown>;
interface EngineResult { sent: boolean; status?: number; number?: string | null; code?: string | null; reason?: string | null; meaning?: string; differences?: string[]; missing?: { what: string; ours: string; owner: string; why: string }[]; entry?: { journal_entry_id: string } | null; body?: unknown }
interface Saved { id: string; ref: string; invoiceNo: string; stage: string; tallyNo: number | null; warnings?: string[]; engine?: EngineResult }
interface Waiting { id: string; ref: string; invoice_no: string; date: string; party: string; total: number; document_type: string }
const s_ = (v: unknown) => (v == null ? '' : String(v));

/** A saved voucher's Tally details back into the sub-screens, for Alter. */
function fromDetail(d: Row | null) {
  const dispatch: Dispatch = d ? { dispatchDocNo: s_(d.dispatch_doc_no), dispatchedThrough: s_(d.dispatched_through), destination: s_(d.destination), carrierName: s_(d.carrier_name), billOfLadingNo: s_(d.bill_of_lading_no), billOfLadingDate: s_(d.bill_of_lading_date), motorVehicleNo: s_(d.motor_vehicle_no) } : blankDispatch;
  const same = !d || (d.consignee_name === d.buyer_name && d.consignee_gstin === d.buyer_gstin && JSON.stringify(d.consignee_address_lines) === JSON.stringify(d.buyer_address_lines) && d.consignee_pincode === d.buyer_pincode && d.consignee_state_gst_code === d.buyer_state_gst_code);
  const consignee: Consignee = same ? blankConsignee : { same: false, name: s_(d!.consignee_name), addressLines: ((d!.consignee_address_lines as string[] | null) ?? []).join(', '), stateGstCode: s_(d!.consignee_state_gst_code), pincode: s_(d!.consignee_pincode), gstin: s_(d!.consignee_gstin) };
  const eway: Eway = d ? { billNo: s_(d.eway_bill_no), billDate: s_(d.eway_bill_date), dispatchFrom: s_(d.eway_dispatch_from), shipTo: s_(d.eway_ship_to), transporterName: s_(d.transporter_name), transporterId: s_(d.transporter_id), mode: s_(d.transport_mode), docNo: s_(d.transport_doc_no), docDate: s_(d.transport_doc_date), vehicleNo: s_(d.vehicle_no), vehicleType: s_(d.vehicle_type) } : blankEway;
  return { dispatch, consignee, eway, provideGst: d?.provide_gst_details !== false };
}

interface Preview {
  calc: { intraState: boolean; taxable: number; cgst: number; sgst: number; igst: number; total: number };
  lines: { side: 'Dr' | 'Cr'; label: string; amount: number }[];
  placeOfSupply: string;
  dueDate: string;
}

/** Vouchers > F8 Sales (item invoice). The screen sends the invoice; the server works out the tax and the entry. */
export function SalesVoucher({ user, alterId, onAltered, approvals = false }: { user: UserCode; alterId?: string | null; onAltered?: () => void; approvals?: boolean }) {
  const ledgers = useLoad(() => get<Ledger[]>('/api/ledgers'));
  const items = useLoad(() => get<Item[]>('/api/items'));
  const s = useSave();
  const numbering = useLoad(() => get<{ method: string }>('/api/voucher-types/SALES/numbering'));
  const typed = numbering.data ? !['automatic', 'multi_user_auto'].includes(numbering.data.method) : false; // r09, r10: with Automatic Tally's No. cannot be typed
  const drafts = useLoad(() => get<Waiting[]>('/api/sales-vouchers?stage=draft'));
  const rejected = useLoad(() => get<Waiting[]>('/api/sales-vouchers?stage=rejected'));
  const [editing, setEditing] = useState<{ id: string; invoiceNo: string; reason: string | null; stage: string } | null>(null);
  const parties = ledgers.data?.filter((l) => l.source === 'customer') ?? [];
  const salesLedgers = ledgers.data?.filter((l) => l.group_code === 'SALES') ?? [];
  // Tally: ledgers typed below the items (Event 002: Service Income – Installation); income ledgers, not a party or a tax ledger
  const lineLedgers = ledgers.data?.filter((l) => ['SALES', 'DIRECT_INC', 'INDIRECT_INC'].includes(l.group_code)) ?? [];
  const [extra, setExtra] = useState<{ ledgerCode: string; amount: string }[]>([]);
  const [sent, setSent] = useState<{ invoiceNo: string; status: string; json: string; engine?: boolean } | null>(null);
  const [keptRefs, setKeptRefs] = useState<{ type: 'quotation' | 'sales_order' | 'delivery_note' | 'sales_invoice' | 'agreement' | 'link'; id?: string; no: string }[]>([]); // references the screen does not show, kept on Alter
  // Tally's voucher date starts at the current date (F2); Event 001 was entered with F2 = 2-Dec-26
  const [h, setH] = useState({ date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), invoiceNo: '', debtorAccountId: '', salesLedgerCode: '', narration: '', dnId: '' });
  const dns = useLoad(() => get<{ id: string; no: string; date: string; debtor_account_id: string }[]>('/api/vouchers?type=delivery_note'));
  const partyDns = dns.data?.filter((d) => d.debtor_account_id === h.debtorAccountId) ?? [];
  const [rows, setRows] = useState<{ itemCode: string; qty: string; rate: string; discount?: number }[]>([{ itemCode: '', qty: '', rate: '' }]);
  const [dispatch, setDispatch] = useState(blankDispatch);
  const [provideGst, setProvideGst] = useState(true); // Tally's default; the video set it to No (frame 700 → 720)
  const [consignee, setConsignee] = useState(blankConsignee);
  const [eway, setEway] = useState(blankEway);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<unknown>(null);
  // Tally's "Current balance" under the party and the sales ledger (invoice_07: blank before the first posting; after_03:
  // 5,90,000.00 Dr). Event 001 contract: a read from the engine (R2); today from our stand-in books.
  // Tally shows the No. before saving (invoice_01, invoice_07). Peeked from the server; nothing is used up.
  const nextNo = useLoad(() => (typed || !h.date ? Promise.resolve({ text: null }) : get<{ text: string | null }>(`/api/sales-vouchers/next-number?date=${h.date}`)), [h.date, typed, s.ok]);
  const shownNo = h.invoiceNo || (!editing && !typed ? nextNo.data?.text ?? '' : '');
  const balances = useLoad(() => get<Record<string, { balance: number }>>(`/api/reports/ledger-balances?asOf=${h.date}`), [h.date, s.ok]);
  const balanceOf = (name?: string) => {
    const b = name ? balances.data?.[name]?.balance : undefined;
    return b ? `${inr(Math.abs(b))} ${b > 0 ? 'Dr' : 'Cr'}` : '';
  };

  useEffect(() => {
    if (!h.debtorAccountId && parties[0]) setH((x) => ({ ...x, debtorAccountId: parties[0].debtor_account_id! }));
    // Sales ledger: no default. Tally asks for it (invoice_07); taking the first one picked "Sales Returns" by mistake.
    if (!h.salesLedgerCode && salesLedgers.length === 1) setH((x) => ({ ...x, salesLedgerCode: salesLedgers[0].code }));
    if (!rows[0].itemCode && items.data?.[0]) setRows((r) => [{ ...r[0], itemCode: items.data![0].item_code }, ...r.slice(1)]);
  }, [ledgers.data, items.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = () => ({
    date: h.date, invoiceNo: h.invoiceNo || undefined, debtorAccountId: h.debtorAccountId, salesLedgerCode: h.salesLedgerCode, narration: h.narration || undefined,
    items: rows.filter((r) => r.itemCode && Number(r.qty) > 0).map((r) => ({ itemCode: r.itemCode, qty: Number(r.qty), rate: Number(r.rate || 0), ...(r.discount ? { discount: r.discount } : {}) })),
    ledgers: extra.filter((x) => x.ledgerCode && Number(x.amount) > 0).map((x) => ({ ledgerCode: x.ledgerCode, amount: Number(x.amount) })),
    refs: [...keptRefs, ...(h.dnId ? [{ type: 'delivery_note' as const, id: h.dnId, no: partyDns.find((d) => d.id === h.dnId)?.no ?? '' }] : [])],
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
  }, [h, rows, consignee, extra]); // eslint-disable-line react-hooks/exhaustive-deps

  // Live: the entry Accept would send to the engine (common form v0.1), built by the server without saving (sends.tsx)
  const [liveEntry, setLiveEntry] = useState<unknown>(null);
  useEffect(() => {
    if (!preview || editing) return setLiveEntry(null);
    const t = setTimeout(() => {
      post('/api/sales-vouchers/engine-entry-preview', body()).then(setLiveEntry).catch(() => setLiveEntry(null));
    }, 400);
    return () => clearTimeout(t);
  }, [preview, editing]); // eslint-disable-line react-hooks/exhaustive-deps

  const setRow = (i: number, k: 'itemCode' | 'qty' | 'rate', v: string) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v, ...(k === 'itemCode' ? { rate: '' } : {}) } : r)));

  // Tally offers the rate of earlier sales when an item is picked (7-Dec: 5,000.00 on SI/26-27/0422); it stays editable.
  // Asked once per row, item, party and date; a rate the user typed is never replaced.
  const [rateAsked, setRateAsked] = useState<Record<number, string>>({});
  useEffect(() => {
    rows.forEach((r, i) => {
      const key = `${r.itemCode}|${h.debtorAccountId}|${h.date}`;
      if (!r.itemCode || r.rate !== '' || !h.date || rateAsked[i] === key || editing) return;
      setRateAsked((a) => ({ ...a, [i]: key }));
      get<{ rate: number | null }>(`/api/sales-vouchers/last-rate?item=${encodeURIComponent(r.itemCode)}&debtorAccountId=${h.debtorAccountId}&date=${h.date}`)
        .then((x) => x.rate != null && setRows((rs) => rs.map((y, j) => (j === i && y.itemCode === r.itemCode && y.rate === '' ? { ...y, rate: String(x.rate) } : y))))
        .catch(() => undefined);
    });
  }, [rows, h.debtorAccountId, h.date]); // eslint-disable-line react-hooks/exhaustive-deps
  const clear = () => {
    setRows([{ itemCode: rows[0].itemCode, qty: '', rate: '' }]), setH({ ...h, invoiceNo: '', narration: '', dnId: '' }), setEway(blankEway), setConsignee(blankConsignee), setDispatch(blankDispatch), setProvideGst(true);
    setEditing(null), setKeptRefs([]), setExtra([]), drafts.reload(), rejected.reload(), onAltered?.();
  };
  // Ctrl+A: a new voucher, or an Optional one made regular, goes to the Accounts Manager. Altering a posted voucher (Tally:
  // Day Book → Enter: Alter) saves the alteration, which replaces the posted one when the Accounts Manager approves it.
  const accept = () =>
    s.save(
      async () => {
        if (!editing) return post<Saved>('/api/sales-vouchers', body());
        if (editing.stage === 'posted') return put<Saved>(`/api/sales-vouchers/${editing.id}`, body());
        await put<Saved>(`/api/sales-vouchers/${editing.id}`, body());
        return post<Saved>(`/api/sales-vouchers/${editing.id}/submit`);
      },
      (r) => (r.warnings?.length ? `${r.warnings.join(' ')} ` : '') + (r.stage === 'posted' ? `Saved Sales ${r.tallyNo} (${r.invoiceNo}): posted to the books.` : editing?.stage === 'posted' ? `Alteration of ${r.invoiceNo} saved (${r.ref}). The posted voucher stays until the Accounts Manager approves it.` : `Saved ${r.invoiceNo} (${r.ref}). It waits for the Accounts Manager in Approvals.`),
    ).then((r) => {
      if (!r) return;
      clear();
      // Not on Tally's screen: the event this app sends to the Accounting Engine when the voucher posts (common form v0.1)
      // With the engine set (ENGINE_URL), the voucher was also sent to it: show the engine's own answer.
      if (r.stage === 'posted' && r.engine) {
        const e = r.engine;
        const status = !e.sent ? `not sent: ${e.code ?? ''} ${e.reason ?? (e.missing ?? []).map((m) => `${m.what} (${m.ours}): ${m.why}`).join('; ')}`
          : `${e.status} ${e.meaning ?? ''}${e.code ? ` · ${e.code}: ${e.reason}` : ''}${e.number ? ` · engine number ${e.number}${e.number !== r.invoiceNo ? ` (ours ${r.invoiceNo}: E7)` : ''}` : ''}${e.entry ? ` · engine entry ${e.entry.journal_entry_id}` : ''}${e.differences?.length ? ` · differs from ours: ${e.differences.join('; ')}` : ''}`;
        setSent({ invoiceNo: r.invoiceNo, status, json: JSON.stringify(e.body ?? e, null, 2), engine: true });
        return;
      }
      if (r.stage === 'posted') get<{ status: string; entry: unknown }>(`/api/sales-vouchers/${r.id}/engine-entry`)
        .then((e) => setSent({ invoiceNo: r.invoiceNo, status: e.status, json: JSON.stringify(e.entry, null, 2) }))
        .catch(() => setSent(null));
    });
  // Tally's Optional voucher (L): saved, not in the books, until it is made regular.
  const saveOptional = () =>
    s.save(
      () => (editing ? put<Saved>(`/api/sales-vouchers/${editing.id}`, body()) : post<Saved>('/api/sales-vouchers/optional', body())),
      (r) => (r.warnings?.length ? `${r.warnings.join(' ')} ` : '') + `Optional voucher ${r.invoiceNo} (${r.ref}) saved. It is not in the books; alter it, or make it regular with Accept.`,
    ).then((r) => r && clear());
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (LATER && e.ctrlKey && (e.key === 'l' || e.key === 'L') && user === 'ae' && !s.busy && editing?.stage !== 'posted') (e.preventDefault(), saveOptional());
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  useEffect(() => {
    if (alterId) alter(alterId);
  }, [alterId]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => onAltered?.(), []); // eslint-disable-line react-hooks/exhaustive-deps -- leaving the screen ends the alteration
  const alter = async (id: string) => {
    const v = await get<{ id: string; invoiceNo: string; date: string; debtorAccountId: string; narration: string | null; decisionReason: string | null; stage: string; lines: Row[]; detail: Row | null; refs: Row[] }>(`/api/sales-vouchers/${id}`);
    const itemLines = v.lines.filter((l) => l.inventory_item_code);
    const dn = v.refs.find((x) => x.ref_type === 'delivery_note');
    setKeptRefs(v.refs.filter((x) => x !== dn).map((x) => ({ type: x.ref_type as 'sales_order', ...(x.ref_id ? { id: s_(x.ref_id) } : {}), no: s_(x.ref_no) })));
    setH({ date: v.date, invoiceNo: v.invoiceNo, debtorAccountId: v.debtorAccountId, salesLedgerCode: s_(itemLines[0]?.ledger_account_code), narration: v.narration ?? '', dnId: s_(dn?.ref_id) });
    setExtra(v.lines.filter((l) => l.side === 'Cr' && !l.inventory_item_code && l.ledger_account_code && l.gst_rate != null /* ledger lines carry a detail row; tax lines do not */).map((l) => ({ ledgerCode: s_(l.ledger_account_code), amount: s_(Number(l.amount)) })));
    setRows(itemLines.map((l) => ({ itemCode: s_(l.inventory_item_code), qty: s_(Number(l.quantity)), rate: s_(Number(l.rate)), discount: Number(l.discount ?? 0) || undefined })));
    const d = fromDetail(v.detail);
    setDispatch(d.dispatch), setConsignee(d.consignee), setEway(d.eway), setProvideGst(d.provideGst);
    setEditing({ id: v.id, invoiceNo: v.invoiceNo, reason: v.stage === 'rejected' ? v.decisionReason : null, stage: v.stage });
  };
  const open = [...(drafts.data ?? []), ...(rejected.data ?? [])].filter((v) => v.document_type === 'invoice');

  if (user !== 'ae')
    return <Panel title="Accounting Voucher Creation: Sales"><p className="problem">The Accounts Executive records vouchers. Switch to the maker at the top, or approve in Approvals (W).</p></Panel>;

  return (
    <Panel title={editing ? 'Accounting Voucher Alteration' : 'Accounting Voucher Creation'} sub={editing ? `Sales (F8) · ${editing.invoiceNo} · ${editing.stage === 'posted' ? 'posted' : editing.stage === 'rejected' ? 'rejected' : 'Optional'}` : 'Sales (F8) · Item Invoice'} onSave={accept} saveLabel={editing?.stage === 'posted' ? 'Accept alteration (Ctrl+A)' : approvals ? 'Accept and send for approval (Ctrl+A)' : 'Accept (Ctrl+A)'} busy={s.busy}>
      {editing?.reason && <p className="problem">Rejected by the Accounts Manager: {editing.reason}. Alter it, then send it again.</p>}
      <div className="voucher-head">
        {/* Tally asks for the GST Registration only when a company has more than one; this company has one, so, as in
            Tally, nothing is shown. The entry still carries it (own_gstin): the engine's "From" (decision 10). */}
        <Field label="Date" note={h.date ? new Date(`${h.date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long' }) : undefined}><input type="date" value={h.date} onChange={(e) => setH({ ...h, date: e.target.value })} /></Field>
        <Field label="No."><input value={typed ? h.invoiceNo : shownNo} onChange={(e) => setH({ ...h, invoiceNo: e.target.value })} placeholder={typed ? '' : 'From the voucher type'} readOnly={!typed} /></Field>
        <Field label="Party A/c name">
          <select value={h.debtorAccountId} onChange={(e) => setH({ ...h, debtorAccountId: e.target.value })}>
            {!parties.length && <option value="">No customer yet: Create, then Ledger under Sundry Debtors</option>}
            {parties.map((p) => <option key={p.debtor_account_id!} value={p.debtor_account_id!}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Current balance"><output>{balanceOf(parties.find((p) => p.debtor_account_id === h.debtorAccountId)?.name)}</output></Field>
        {LATER && (
          <Field label="Delivery note no(s)">
            <select value={h.dnId} onChange={(e) => setH({ ...h, dnId: e.target.value })}>
              <option value="">None</option>
              {partyDns.map((d) => <option key={d.id} value={d.id}>Delivery Note {d.no} · {showDate(d.date)}</option>)}
            </select>
          </Field>
        )}
        <Field label="Sales ledger">
          <select value={h.salesLedgerCode} onChange={(e) => setH({ ...h, salesLedgerCode: e.target.value })}>
            {!salesLedgers.length ? <option value="">No sales ledger yet</option> : !h.salesLedgerCode && <option value="">(pick the sales ledger)</option>}
            {salesLedgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </Field>
        <Field label="Current balance"><output>{balanceOf(salesLedgers.find((l) => l.code === h.salesLedgerCode)?.name)}</output></Field>
      </div>
      <div className="subscreens">
        <DispatchPart v={dispatch} on={setDispatch} deliveryNoteNextPart={!LATER} />
        {h.debtorAccountId && <PartyDetailsPart debtorAccountId={h.debtorAccountId} date={h.date} />}
        {/* Tally's Party Details shows no consignee in Event 001 (invoice_03); the server copies the buyer, as Tally's XML does */}
        {LATER && <ConsigneePart v={consignee} on={setConsignee} />}
      </div>
      <table className="grid">
        <thead><tr><th>Name of item</th><th className="num">Quantity</th><th className="num">Rate</th><th>per</th><th className="num">Amount</th></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td><select value={r.itemCode} onChange={(e) => setRow(i, 'itemCode', e.target.value)}>{items.data?.map((it) => <option key={it.item_code} value={it.item_code}>{it.display_name}</option>)}</select></td>
              <td className="num"><input value={r.qty} onChange={(e) => setRow(i, 'qty', e.target.value)} inputMode="decimal" /></td>
              <td className="num"><input value={r.rate} onChange={(e) => setRow(i, 'rate', e.target.value)} inputMode="decimal" /></td>
              <td>{items.data?.find((it) => it.item_code === r.itemCode)?.unit_code ?? ''}</td>
              <td className="num">{inr(Number(r.qty || 0) * Number(r.rate || 0))}</td>
            </tr>
          ))}
          {/* Tally's ledger lines below the items: Output CGST, Output SGST, worked out (invoice_07). Read-only here */}
          {preview?.lines.slice(1 + body().items.length + body().ledgers.length).map((l, i) => (
            <tr key={`tax-${i}`}><td><b>{l.label}</b></td><td></td><td></td><td></td><td className="num">{inr(l.amount)}</td></tr>
          ))}
        </tbody>
        {preview && (
          <tfoot>
            <tr className="total">
              <td></td>
              <td className="num">{(() => { const q = rows.reduce((t, r) => t + Number(r.qty || 0), 0); const u = new Set(rows.map((r) => items.data?.find((it) => it.item_code === r.itemCode)?.unit_code)); return u.size === 1 ? `${q} ${[...u][0]}` : ''; })()}</td>
              <td></td><td></td>
              <td className="num">{inr(preview.calc.total)}</td>
            </tr>
          </tfoot>
        )}
      </table>
      <button className="btn" onClick={() => setRows([...rows, { itemCode: items.data?.[0]?.item_code ?? '', qty: '', rate: '' }])}>+ Another item</button>
      {LATER && <>
      <table className="grid">
        <thead><tr><th>Ledger below the items <span className="muted">(as Tally: e.g. Service Income – Installation; taxed at the ledger's GST rate; tax ledgers are worked out)</span></th><th className="num">Amount</th><th></th></tr></thead>
        <tbody>
          {extra.map((x, i) => (
            <tr key={i}>
              <td><select value={x.ledgerCode} onChange={(e) => setExtra(extra.map((y, j) => (j === i ? { ...y, ledgerCode: e.target.value } : y)))}>{lineLedgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}</select></td>
              <td className="num"><input value={x.amount} onChange={(e) => setExtra(extra.map((y, j) => (j === i ? { ...y, amount: e.target.value } : y)))} inputMode="decimal" /></td>
              <td className="num"><button className="btn" onClick={() => setExtra(extra.filter((_, j) => j !== i))}>Remove</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="btn" onClick={() => setExtra([...extra, { ledgerCode: lineLedgers[0]?.code ?? '', amount: '' }])}>+ Ledger line</button>
      </>}
      <Field label="Provide GST/e-Way Bill details"><select value={provideGst ? 'yes' : 'no'} onChange={(e) => setProvideGst(e.target.value === 'yes')}><option value="yes">Yes</option><option value="no">No</option></select></Field>
      {provideGst && <div className="subscreens"><EwayPart v={eway} on={setEway} nature={`${preview ? (preview.calc.intraState ? 'Local' : 'Interstate') : 'Local'} Sales - ${preview && preview.calc.cgst + preview.calc.sgst + preview.calc.igst === 0 ? 'Exempt' : 'Taxable'}`} /></div>}
      {preview && (
        <fieldset className="subscreen subscreen--readonly subscreen--wide">
          {/* Tally's Bill-wise Details (invoice_05), filled by Tally and accepted as it is in Event 001. Event 001 contract: ENG (open bill) */}
          <legend>Bill-wise Details for {parties.find((p) => p.debtor_account_id === h.debtorAccountId)?.name ?? ''} · Up to: ₹ {inr(preview.calc.total)} Dr</legend>
          <table className="list">
            <thead><tr><th>Type of Ref</th><th>Name</th><th>Due Date, or Credit Days (wef: {showDate(h.date)})</th><th className="num">Amount</th><th>Dr/Cr</th></tr></thead>
            <tbody>
              <tr>
                <td>New Ref</td>
                <td>{shownNo}</td>
                <td>{Math.round((Date.parse(preview.dueDate) - Date.parse(h.date)) / 86400000)} Days ({showDate(preview.dueDate)})</td>
                <td className="num">{inr(preview.calc.total)}</td><td>Dr</td>
              </tr>
            </tbody>
          </table>
        </fieldset>
      )}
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
      <div className="actions">
        {LATER && editing?.stage !== 'posted' && <button className="btn" onClick={saveOptional} disabled={s.busy}>{editing ? 'Save as Optional (Ctrl+L)' : 'Optional (Ctrl+L)'}</button>}{' '}
        {editing && <button className="btn" onClick={clear} disabled={s.busy}>Leave alteration</button>}
      </div>
      <Problem error={s.error ?? previewError} />
      {s.ok && <Done>{s.ok}</Done>}
      <SendsPanel
        note="On Accept, one entry goes to the engine; the party is read from P&C by id. Tally shows none of this."
        blocks={[
          { to: 'engine', title: 'the entry on Accept (common form v0.1, E3)', json: liveEntry ?? (preview ? 'building…' : null) },
          {
            to: 'pnc', title: 'read, not written (C3 list, C2 party on the invoice date)',
            json: h.debtorAccountId ? { party_list: 'GET /parties-and-contacts/parties?relationship=customer&with_party_id=<our company>', party_details: `GET /parties-and-contacts/parties/<${parties.find((p) => p.debtor_account_id === h.debtorAccountId)?.name ?? 'party'}>?on=${h.date}` } : null,
          },
          { to: 'ours', title: 'printed and shipping details (decision group 2)', json: compact({ dispatch: dispatchBody(dispatch), e_way_bill: provideGst ? ewayBody(eway) : undefined } as Record<string, unknown>) },
        ]}
      />
      {sent && (
        <section className="engine-sent" aria-label="Event for the Accounting Engine">
          <h2 className="side-title">Event for the Accounting Engine · {sent.invoiceNo}</h2>
          {sent.engine
            ? <p className="muted">Not part of Tally's screen. Sent to the Accounting Engine as a billing document: saved as a draft, previewed, then approved (the engine takes the number and posts the entry). Below: the document we sent. <b>Engine answer: {sent.status}</b></p>
            : <p className="muted">Not part of Tally's screen. This is the entry our app sends to the engine when the invoice posts, in the engine's common form v0.1 (status: {sent.status}). Field names and ids are being mapped to the engine's template; ids not linked yet are marked "not linked".</p>}
          <pre className="engine-entry">{sent.json}</pre>
          <button className="btn" onClick={() => setSent(null)}>Hide</button>
        </section>
      )}

      {LATER && <>
      <h2 className="side-title">Optional and rejected vouchers <span className="muted">(not in the books; alter them, then Accept to send for approval). Posted ones: Day Book → Alter</span></h2>
      <table className="list list--queue">
        <tbody>
          {open.map((v) => (
            <tr key={v.id}>
              <td>{v.invoice_no}</td><td>{showDate(v.date)}</td><td>{v.party}</td><td className="num">{inr(Number(v.total))}</td>
              <td className="muted">{rejected.data?.some((x) => x.id === v.id) ? 'rejected' : 'Optional'}</td>
              <td className="num"><button className="btn" onClick={() => alter(v.id)} disabled={editing?.id === v.id}>{editing?.id === v.id ? 'Altering' : 'Alter'}</button></td>
            </tr>
          ))}
          {!open.length && <tr><td className="muted empty" colSpan={6}>None</td></tr>}
        </tbody>
      </table>
      </>}
    </Panel>
  );
}
