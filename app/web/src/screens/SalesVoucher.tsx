import { useEffect, useState, type KeyboardEvent as KeyEvent } from 'react';
import { blankConsignee, blankDispatch, blankEway, blankOrder, OrderDetailsPart, ConsigneePart, consigneeBody, DispatchPart, dispatchBody, EwayPart, ewayBody } from './voucherParts';
import { get, inr, post, put, showDate, type Item, type Ledger, type UserCode } from '../api';
import { Done, Field, Marks, Panel, PickList, Popup, Problem, SummaryLine, popupOpen, setDirty, useLoad, useSave } from '../ui';
import { LATER, VARIANTS_001 } from '../scope';
import { PartyDetailsPart } from './voucherParts';
import type { FieldMarks } from '../api';
import { SendsPanel } from './sends';

type Row = Record<string, unknown>;
// What the server answers: the engine's own document (and, once approved, its entry). Nothing is kept by us.
interface Saved { id: string; stage: 'posted' | 'submitted' | 'optional' | 'cancelled'; number: string | null; document: { document_id: string; total: string; lines: unknown[] }; entry?: { journal_entry_id: string; lines: { account_name: string; side: string; amount: string }[] } | null }
interface Waiting { id: string; ref: string; invoice_no: string; date: string; party: string; total: number; document_type: string }
const s_ = (v: unknown) => (v == null ? '' : String(v));

interface PendingOrder { orderVoucherId: string; orderNo: string; orderDate: string; itemCode: string; dueOn: string | null; ordered: number; pending: number; rate: number }

interface Preview extends FieldMarks {
  calc: { intraState: boolean; taxable: number; cgst: number; sgst: number; igst: number; total: number };
  lines: { side: 'Dr' | 'Cr'; label: string; amount: number }[];
  placeOfSupply: string;
  dueDate: string;
  document: unknown; // the engine document Accept will send (POST /accounting-billing/documents)
}

/** The invoice's Order Details, as Tally copies them from the order picked (001b inv_03, inv_04). */
const orderDetailsOf = (o: { no: string; detail: Row | null }) => ({
  orderNo: s_(o.detail?.order_no) || o.no, termsOfPayment: s_(o.detail?.terms_of_payment) || undefined,
  otherReferences: s_(o.detail?.other_references) || undefined, termsOfDelivery: s_(o.detail?.terms_of_delivery) || undefined,
});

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
  // Item Invoice: the Sales ledger takes the items (quantity × rate), so only a goods ledger fits. A service ledger
  // (Service Income – Installation, AMC) has no quantity: it goes as an amount below the items, or in Accounting Invoice.
  const salesLedgers = ledgers.data?.filter((l) => l.group_code === 'SALES' && l.income_kind === 'goods') ?? [];
  // Tally: ledgers typed below the items (Event 002: Service Income – Installation); income ledgers, not a party or a tax ledger
  // only ledgers the engine's rule lets an invoice line take (not Sales Returns or Discount: those belong to notes); services first
  const lineLedgers = (ledgers.data?.filter((l) => l.income_kind) ?? []).sort((a, b) => (a.income_kind === b.income_kind ? 0 : a.income_kind === 'service' ? -1 : 1));
  const [extra, setExtra] = useState<{ ledgerCode: string; amount: string; taxCodeId?: string; sac?: string }[]>([]);
  // Tally's voucher mode (Ctrl+H, checked on TallyPrime 9-Dec): Item Invoice for goods (Events 001, 002); Accounting Invoice
  // for a service billed to a ledger with no stock item (Event 003: Service Income – AMC 60,000, CGST and SGST worked out)
  const [mode, setMode] = useState<'item' | 'accounting'>('item');
  const taxCodes = useLoad(() => get<{ id: string; code: string; gst_rate: number }[]>('/api/tax-codes'));
  const gst18 = taxCodes.data?.find((t) => t.code === 'GST18')?.id ?? '';
  const [sent, setSent] = useState<{ invoiceNo: string; status: string; json: string; engine?: boolean } | null>(null);
  const [keptRefs, setKeptRefs] = useState<{ type: 'quotation' | 'sales_order' | 'delivery_note' | 'sales_invoice' | 'agreement' | 'link'; id?: string; no: string }[]>([]); // references the screen does not show, kept on Alter
  // Tally's voucher date starts at the current date (F2); Event 001 was entered with F2 = 2-Dec-26
  const [h, setH] = useState({ date: new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10), invoiceNo: '', debtorAccountId: '', salesLedgerCode: '', narration: '', dnId: '', creditDays: '' });
  const dns = useLoad(() => get<{ id: string; no: string; date: string; debtor_account_id: string; invoiced: boolean }[]>('/api/vouchers?type=delivery_note'), [s.ok]);
  // Tally lists the party's delivery notes not yet billed (001c inv_01)
  const partyDns = dns.data?.filter((d) => d.debtor_account_id === h.debtorAccountId && (!d.invoiced || d.id === h.dnId)) ?? [];
  // orderVoucherId: Tally "Order No." in the item allocation (variant 001b); trackingNo: the delivery note the line came from (001c)
  const [rows, setRows] = useState<{ itemCode: string; qty: string; rate: string; discount?: number; orderVoucherId?: string; trackingNo?: string }[]>([{ itemCode: '', qty: '', rate: '' }]);
  // Variant 001b: the party's sales order lines still pending (Tally's Order No. list: Due On, Balance)
  const pendingOrders = useLoad(() => (VARIANTS_001 && h.debtorAccountId && h.date
    ? get<PendingOrder[]>(`/api/customers/${h.debtorAccountId}/pending-orders?date=${h.date}`)
    : Promise.resolve([] as PendingOrder[])), [h.debtorAccountId, h.date, s.ok]);
  const pickedOrderIds = [...new Set(rows.map((r) => r.orderVoucherId).filter(Boolean) as string[])];
  // Tally fills the invoice's Order Details from the order picked (inv_03, inv_04: Order No(s) 1 / 2-Dec-26, Mode/Terms of Payment 30 Days)
  // Tally asks for the Order No. only when the party has orders pending; not on an invoice made from a delivery note (001c)
  const showOrderCol = VARIANTS_001 && !h.dnId && (!!pendingOrders.data?.length || rows.some((r) => r.orderVoucherId));
  const pickedOrder = useLoad(() => (pickedOrderIds[0] ? get<{ no: string; date: string; detail: Row | null }>(`/api/vouchers/${pickedOrderIds[0]}`) : Promise.resolve(null)), [pickedOrderIds[0]]);
  const [dispatch, setDispatch] = useState(blankDispatch);
  // 001c: the Delivery Note No(s) the invoice bills, typed (the engine has no list of notes yet, E19); the goods are not issued again
  const [dnNos, setDnNos] = useState('');
  // E18: this voucher's own key, made when the screen opens; pressing Accept twice gives the same engine document, not two
  const [sourceKey, setSourceKey] = useState(() => crypto.randomUUID());
  // 001b without a saved order: Tally lets the invoice's Order Details be typed (Order No(s), Mode/Terms of Payment, …); kept in the engine document's details
  const [giveOrder, setGiveOrder] = useState(false);
  const [orderTyped, setOrderTyped] = useState(blankOrder);
  const [provideGst, setProvideGst] = useState(false); // Tally asks; Event 001 answered No (video frame 700 → 720)
  const [consignee, setConsignee] = useState(blankConsignee);
  const [eway, setEway] = useState(blankEway);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<unknown>(null);
  // Tally's "Current balance" under the party and the sales ledger (invoice_07: blank before the first posting; after_03:
  // 5,90,000.00 Dr). Event 001 contract: a read from the engine (R2); today from our stand-in books.
  // Tally shows the No. before saving (invoice_01, invoice_07). Peeked from the server; nothing is used up.
  // The engine numbers on approve; peeked here, nothing used up (E7: our own series comes with its setup routes)
  const nextNo = useLoad(() => (typed || !h.date ? Promise.resolve({ number: null }) : get<{ number: string | null }>(`/api/sales-vouchers/next-number?date=${h.date}`)), [h.date, typed, s.ok]);
  const shownNo = h.invoiceNo || (!editing && !typed ? nextNo.data?.number ?? '' : '');
  // From the engine: the trial balance (by account id) and the party's own ledger (by party id)
  const balances = useLoad(() => (h.date
    ? get<Record<string, { balance: number }>>(`/api/reports/ledger-balances?asOf=${h.date}${h.debtorAccountId ? `&party=${h.debtorAccountId}` : ''}`)
    : Promise.resolve({} as Record<string, { balance: number }>)), [h.date, h.debtorAccountId, s.ok]);
  const balanceOf = (key?: string) => {
    const b = key ? balances.data?.[key]?.balance : undefined;
    return b ? `${inr(Math.abs(b))} ${b > 0 ? 'Dr' : 'Cr'}` : '';
  };

  // Party A/c name, Sales ledger and Name of Item start EMPTY: the user picks each (e1/invoice_01, report 4 U-05, U-09, U-10).
  // Nothing is auto-picked any more (it used to take the first customer, the only goods ledger and the first item).

  // The pop-up open now (L-03), and the item line an Item Allocations pop-up belongs to
  type Pop = null | 'date' | 'mode' | 'more' | 'dispatch' | 'party' | 'alloc' | 'order' | 'eway' | 'billwise';
  const [pop, setPop] = useState<Pop>(null);
  const [allocRow, setAllocRow] = useState(0);
  const [dateDraft, setDateDraft] = useState('');
  const [seen, setSeen] = useState<Record<string, boolean>>({}); // which pop-ups were accepted once: their summary line shows
  const accepted = (p: string) => setSeen((x) => ({ ...x, [p]: true }));
  const focusOn = (label: string) => setTimeout(() => {
    const el = document.querySelector<HTMLElement>(`.panel [aria-label="${label}"]`);
    el?.focus();
    if (el instanceof HTMLInputElement && el.type !== 'date') el.select();
  }, 30);

  const body = () => ({
    date: h.date, invoiceNo: h.invoiceNo || undefined, debtorAccountId: h.debtorAccountId, salesLedgerCode: h.salesLedgerCode, narration: h.narration || undefined,
    sourceKey: editing ? undefined : sourceKey,
    creditDays: h.creditDays ? Number(h.creditDays) : null, // Tally fills it from the party's credit days: P&C has none yet, so it is typed
    items: mode === 'accounting' ? [] : rows.filter((r) => r.itemCode && Number(r.qty) > 0).map((r) => ({ itemCode: r.itemCode, qty: Number(r.qty), rate: Number(r.rate || 0), ...(r.discount ? { discount: r.discount } : {}), ...(r.orderVoucherId ? { orderVoucherId: r.orderVoucherId } : {}) })),
    // the engine account has no GST rate or SAC (Tally keeps them on the ledger: E21), so each line names its tax code and SAC
    ledgers: extra.filter((x) => x.ledgerCode && Number(x.amount) > 0).map((x) => ({ ledgerId: x.ledgerCode, amount: Number(x.amount), taxCodeId: x.taxCodeId || gst18 || undefined, sac: x.sac?.trim() || undefined })),
    refs: [
      ...keptRefs,
      ...(h.dnId ? [{ type: 'delivery_note' as const, id: h.dnId, no: partyDns.find((d) => d.id === h.dnId)?.no ?? '' }] : []),
      ...pickedOrderIds.map((id) => ({ type: 'sales_order' as const, id, no: pendingOrders.data?.find((o) => o.orderVoucherId === id)?.orderNo ?? (pickedOrder.data?.no ?? '') })),
    ],
    details: {
      provideGstDetails: provideGst, dispatch: dispatchBody(dispatch), consignee: consigneeBody(consignee), eway: provideGst ? ewayBody(eway) : undefined,
      ...(pickedOrder.data ? orderDetailsOf(pickedOrder.data) : giveOrder ? {
        orderNo: orderTyped.orderNo.trim() || undefined, termsOfPayment: orderTyped.termsOfPayment.trim() || undefined,
        otherReferences: orderTyped.otherReferences.trim() || undefined, termsOfDelivery: orderTyped.termsOfDelivery.trim() || undefined,
      } : {}),
      ...(dnNos.trim() ? { deliveryNoteNos: dnNos.split(',').map((x) => x.trim()).filter(Boolean) } : {}),
    },
  });

  // Ask the server for the entry whenever the invoice changes (it is the only one that works it out).
  useEffect(() => {
    const b = body();
    if (!b.debtorAccountId || (mode === 'item' ? !b.salesLedgerCode || !b.items.length : !b.ledgers.length)) return setPreview(null);
    const t = setTimeout(() => {
      post<Preview>('/api/sales-vouchers/preview', b).then((p) => (setPreview(p), setPreviewError(null))).catch((e) => (setPreview(null), setPreviewError(e)));
    }, 250);
    return () => clearTimeout(t);
  }, [h, rows, consignee, extra, mode, gst18]); // eslint-disable-line react-hooks/exhaustive-deps

  const liveEntry = preview?.document ?? null; // the engine document Accept sends, built by the server without saving

  // Tally's item lines by keyboard: Enter on the rate of the last line opens a new line (its item list starts at "End of
  // List"); Enter on "End of List" closes the item lines and moves on to the bill-wise credit days, as Tally does.
  const [focusItem, setFocusItem] = useState<number | null>(null);
  useEffect(() => {
    if (focusItem == null) return;
    document.querySelector<HTMLSelectElement>(`select[aria-label="Item ${focusItem + 1}"]`)?.focus();
    setFocusItem(null);
  }, [focusItem, rows.length]);
  const rateKey = (e: KeyEvent, i: number) => {
    if (e.key !== 'Enter' || e.shiftKey || i !== rows.length - 1 || !(Number(rows[i].qty) > 0)) return;
    e.preventDefault();
    setRows([...rows, { itemCode: '', qty: '', rate: '' }]);
    setFocusItem(i + 1);
  };
  const itemKey = (e: KeyEvent, i: number) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    // 001b: the party has orders pending for this item: Tally opens Stock Item Allocations, "Order No." first (1b/new_03)
    if (rows[i].itemCode && showOrderCol && pendingOrders.data?.some((o) => o.itemCode === rows[i].itemCode)) {
      e.preventDefault();
      setAllocRow(i);
      return setPop('alloc');
    }
    if (rows[i].itemCode !== '' || i === 0) return;
    // End of List on the items: the same column goes on to the ledger lines below the items (e2/invoice_03, U-14)
    e.preventDefault();
    setRows(rows.filter((_, j) => j !== i));
    toLedgerLines();
  };
  // Ledger lines below the items, in the same grid. Enter on "End of List" there closes the lines and moves on.
  const toLedgerLines = () => {
    const n = extra.length;
    if (!n || extra[n - 1].ledgerCode) setExtra([...extra, { ledgerCode: '', amount: '' }]);
    focusOn(`Ledger ${n && !extra[n - 1].ledgerCode ? n : n + 1}`);
  };
  const ledgerKey = (e: KeyEvent, i: number) => {
    if (e.key !== 'Enter' || e.shiftKey || extra[i].ledgerCode !== '') return;
    e.preventDefault();
    setExtra(extra.filter((_, j) => j !== i));
    afterLines();
  };
  const ledgerAmountKey = (e: KeyEvent, i: number) => {
    if (e.key !== 'Enter' || e.shiftKey || i !== extra.length - 1 || !(Number(extra[i].amount) > 0)) return;
    e.preventDefault();
    setExtra([...extra, { ledgerCode: '', amount: '' }]);
    focusOn(`Ledger ${i + 2}`);
  };
  // After the last line: Item Invoice asks "Provide GST/e-Way Bill details" (above Narration); then Bill-wise; then Narration
  const afterLines = () => (mode === 'item' ? focusOn('Provide GST/e-Way Bill details') : openBillwise());
  const openBillwise = () => (preview ? setPop('billwise') : focusOn('Narration'));
  const gstKey = (e: KeyEvent) => {
    if (e.key !== 'Enter' || e.shiftKey) return;
    e.preventDefault();
    if (provideGst) setPop('eway');
    else openBillwise();
  };
  const partyKey = (e: KeyEvent) => {
    if (e.key !== 'Enter' || e.shiftKey || !h.debtorAccountId) return;
    e.preventDefault();
    setPop('dispatch'); // Dispatch Details right after the party (F12 "Provide Dispatch, Order, and Export details" = Yes; e1/invoice_02)
  };
  const setRow = (i: number, k: 'itemCode' | 'qty' | 'rate', v: string) =>
    setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v, ...(k === 'itemCode' ? { rate: '', orderVoucherId: undefined } : {}) } : r)));
  // Variant 001b: picking the Order No. fills the quantity still pending and the order's rate (new_04: 40 NOS at 5,000.00)
  const pickOrder = (i: number, id: string) => {
    const o = pendingOrders.data?.find((x) => x.orderVoucherId === id && x.itemCode === rows[i].itemCode);
    setRows(rows.map((r, j) => (j !== i ? r : o ? { ...r, orderVoucherId: id, qty: String(o.pending), rate: String(o.rate) } : { ...r, orderVoucherId: undefined })));
  };
  // Variant 001c: picking the Delivery Note fills the items, quantities, rates and the sales ledger from it (inv_02, inv_03)
  const pickDn = (id: string) => {
    setH((x) => ({ ...x, dnId: id }));
    if (!id) return setRows([{ itemCode: '', qty: '', rate: '' }]);
    get<{ no: string; lines: { item_code: string | null; quantity: string; rate: string; ledger_account_code: string | null }[] }>(`/api/vouchers/${id}`).then((v) => {
      const its = v.lines.filter((l) => l.item_code);
      setRows(its.map((l) => ({ itemCode: l.item_code!, qty: String(Number(l.quantity)), rate: String(Number(l.rate)), trackingNo: v.no })));
      const ledger = its.find((l) => l.ledger_account_code)?.ledger_account_code;
      if (ledger) setH((x) => ({ ...x, dnId: id, salesLedgerCode: ledger }));
    }).catch(() => undefined);
  };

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
  const switchMode = (m: 'item' | 'accounting') => {
    setMode(m);
    if (m === 'accounting' && !extra.length) setExtra([{ ledgerCode: '', amount: '', taxCodeId: '', sac: '' }]);
    if (m === 'item') setExtra([]);
  };
  const clear = () => {
    setRows([{ itemCode: '', qty: '', rate: '' }]), setH({ ...h, invoiceNo: '', narration: '', dnId: '', debtorAccountId: '', salesLedgerCode: '', creditDays: '' }), setEway(blankEway), setConsignee(blankConsignee), setDispatch(blankDispatch), setProvideGst(false), setMode("item");
    setDnNos(''), setOrderTyped(blankOrder), setGiveOrder(false), setSeen({}), setPop(null);
    setEditing(null), setSourceKey(crypto.randomUUID()), setKeptRefs([]), setExtra([]), drafts.reload(), rejected.reload(), onAltered?.();
  };
  // Ctrl+A: the engine takes the document, previews it and approves it (number + entry). With approvals on, it waits as a
  // draft for the Accounts Manager. Alter works on a draft only: an approved invoice stays as issued (E1).
  const accept = () =>
    s.save(
      () => (editing ? put<Saved>(`/api/sales-vouchers/${editing.id}`, { ...body(), accept: true }) : post<Saved>('/api/sales-vouchers', body())),
      (r) => (r.stage === 'posted' ? `Saved Sales ${r.number}: approved in the engine, entry posted.` : `Saved as a draft in the engine (${r.id.slice(0, 8)}). It waits for the Accounts Manager in Approvals.`),
    ).then((r) => {
      if (!r) return;
      clear();
      setSent({ invoiceNo: r.number ?? r.id.slice(0, 8), status: r.stage, json: JSON.stringify({ document: r.document, entry: r.entry ?? null }, null, 2), engine: true });
    });
  // Tally's Optional voucher (L): saved, not in the books, until it is made regular.
  const saveOptional = () =>
    s.save(
      () => (editing ? put<Saved>(`/api/sales-vouchers/${editing.id}`, body()) : post<Saved>('/api/sales-vouchers/optional', body())),
      (r) => `Optional voucher saved as an engine draft (${r.id.slice(0, 8)}). It is not in the books; alter it, or make it regular with Accept.`,
    ).then((r) => r && clear());
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (popupOpen()) return; // the open pop-up has the keys
      // Ctrl+H: Tally's "Change Voucher Mode" box (e1/invoice_00; key per Tally documentation, checklist R-C02)
      if (e.ctrlKey && (e.key === 'h' || e.key === 'H') && !editing) { e.preventDefault(); setPop('mode'); return; }
      // F2: the voucher date (right bar "F2: Date", e1/invoice_01)
      if (e.key === 'F2' && !e.ctrlKey && !e.altKey) { e.preventDefault(); setDateDraft(h.date); setPop('date'); return; }
      // Ctrl+I: "I: More Details" (1b/inv_02; key per Tally documentation, checklist R-C04)
      if (e.ctrlKey && (e.key === 'i' || e.key === 'I')) { e.preventDefault(); setPop('more'); return; }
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
    const v = await get<{ id: string; stage: string; number: string | null; date: string; debtorAccountId: string; narration: string; creditDays: number | null; salesLedgerCode: string | null; items: { itemCode: string; qty: number; rate: number; discount?: number }[]; ledgers?: { ledgerId: string; amount: number; taxCodeId?: string; sac?: string }[]; details: Row }>(`/api/sales-vouchers/${id}`);
    setH({ date: v.date, invoiceNo: '', debtorAccountId: v.debtorAccountId, salesLedgerCode: v.salesLedgerCode ?? '', narration: v.narration ?? '', dnId: '', creditDays: v.creditDays ? String(v.creditDays) : '' });
    if (v.items.length) setRows(v.items.map((l) => ({ itemCode: l.itemCode, qty: String(l.qty), rate: String(l.rate), discount: l.discount })));
    setExtra((v.ledgers ?? []).map((l) => ({ ledgerCode: l.ledgerId, amount: String(l.amount), taxCodeId: l.taxCodeId ?? '', sac: l.sac ?? '' })));
    setMode(!v.items.length && v.ledgers?.length ? 'accounting' : 'item');
    const d = v.details ?? {};
    const dp = (d.dispatch as Partial<typeof dispatch>) ?? {};
    setDispatch({ ...blankDispatch, ...dp }), setEway({ ...blankEway, ...((d.eway as Partial<typeof eway>) ?? {}) }), setProvideGst(d.provide_gst_details !== false);
    setEditing({ id: v.id, invoiceNo: v.number ?? '(draft)', reason: null, stage: v.stage });
  };
  const open = [...(drafts.data ?? []), ...(rejected.data ?? [])].filter((v) => v.document_type === 'invoice');

  // Something typed: the shell's "Quit ?" box (when switched on, V-05) asks before the voucher is dropped
  const typedSomething = !!(h.debtorAccountId || h.salesLedgerCode || h.narration || rows.some((r) => r.itemCode || r.qty) || extra.some((x) => x.ledgerCode || x.amount));
  useEffect(() => setDirty(typedSomething), [typedSomething]);
  useEffect(() => () => setDirty(false), []);

  if (user !== 'ae')
    return <Panel title="Accounting Voucher Creation: Sales"><p className="problem">The Accounts Executive records vouchers. Switch to the maker at the top, or approve in Approvals (W).</p></Panel>;

  const partyName = parties.find((p) => p.debtor_account_id === h.debtorAccountId)?.name ?? '';
  const weekday = h.date ? new Date(`${h.date}T00:00:00`).toLocaleDateString('en-GB', { weekday: 'long' }) : '';
  const nature = `${preview ? (preview.calc.intraState ? 'Local' : 'Interstate') : 'Local'} Sales - ${preview && preview.calc.cgst + preview.calc.sgst + preview.calc.igst === 0 ? 'Exempt' : 'Taxable'}`;
  const dnPick = partyDns.length
    ? { value: h.dnId, onChange: pickDn, options: partyDns.map((d) => ({ id: d.id, label: `${d.no} · ${showDate(d.date)}` })) }
    // typed only while the backend cannot list the party's notes (1.1: E19); one field, here only (U-07)
    : { value: dnNos, onChange: setDnNos, options: [] };
  const given = (o: Record<string, string>) => Object.values(o).filter((x) => x.trim()).join(' · ');
  const dispatchText = [h.dnId ? `Delivery Note ${partyDns.find((d) => d.id === h.dnId)?.no ?? ''}` : dnNos.trim() ? `Delivery Note(s) ${dnNos.trim()}` : '', given(dispatch)].filter(Boolean).join(' · ') || 'nothing given';
  const ewayText = given(eway) || 'nothing given';
  const orderTypedText = given(orderTyped);
  const closeTo = (label: string) => () => (setPop(null), focusOn(label));
  const allocItem = items.data?.find((it) => it.item_code === rows[allocRow]?.itemCode);
  const modes: { label: string; m?: 'item' | 'accounting'; why?: string }[] = [
    { label: 'Item Invoice', m: 'item' }, { label: 'Accounting Invoice', m: 'accounting' }, { label: 'As Voucher', why: 'not built (not in Event 001)' },
  ];

  return (
    <Panel
      title={editing ? 'Accounting Voucher Alteration' : 'Accounting Voucher Creation'}
      sub={editing ? `${editing.invoiceNo} · ${editing.stage === 'posted' ? 'posted' : editing.stage === 'rejected' ? 'rejected' : 'Optional'}` : mode === 'item' ? 'Item Invoice' : 'Accounting Invoice'}
      onSave={accept} askAccept busy={s.busy}
      saveLabel={editing?.stage === 'posted' ? 'Accept alteration (Ctrl+A)' : approvals ? 'Accept and send for approval (Ctrl+A)' : 'Accept (Ctrl+A)'}
    >
      {editing?.reason && <p className="problem">Rejected by the Accounts Manager: {editing.reason}. Alter it, then send it again.</p>}
      {/* Tally's top line: the type tag "Sales" and the No. at the left, the date and weekday at the right (e1/invoice_01, _07).
          Tally asks for the GST Registration only when a company has more than one; this company has one, so nothing is
          shown. The entry still carries it (own_gstin): the engine's "From" (decision 10). */}
      <div className="vch-top">
        <div className="vch-top__left">
          <span className="vch-tag">Sales</span>
          <span className="vch-no">No.{' '}
            {typed
              ? <input aria-label="No." value={h.invoiceNo} onChange={(e) => setH({ ...h, invoiceNo: e.target.value })} />
              : <output aria-label="No.">{shownNo || '(from the voucher type)'}</output>}
          </span>
        </div>
        <button className="vch-date" onClick={() => (setDateDraft(h.date), setPop('date'))} title="F2: Date">
          <b>{showDate(h.date)}</b><span>{weekday}</span>
        </button>
      </div>
      <div className="voucher-head">
        <Field label="Party A/c name">
          <select autoFocus aria-label="Party A/c name" value={h.debtorAccountId} onChange={(e) => setH({ ...h, debtorAccountId: e.target.value })} onKeyDown={partyKey}>
            <option value="">{parties.length ? '' : 'No customer yet: Create, then Ledger under Sundry Debtors'}</option>
            {parties.map((p) => <option key={p.debtor_account_id!} value={p.debtor_account_id!}>{p.name}</option>)}
          </select>
        </Field>
        <Field label="Current balance"><output>{balanceOf(h.debtorAccountId)}</output></Field>
        {mode === 'item' && <>
          <Field label="Sales ledger">
            <select aria-label="Sales ledger" value={h.salesLedgerCode} onChange={(e) => setH({ ...h, salesLedgerCode: e.target.value })}>
              <option value="">{salesLedgers.length ? '' : 'No sales ledger yet'}</option>
              {salesLedgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </Field>
          <Field label="Current balance"><output>{balanceOf(h.salesLedgerCode)}</output></Field>
        </>}
      </div>
      {/* One line for each pop-up once it has been through (L-03); the name opens it again */}
      {h.debtorAccountId && (seen.dispatch || dispatchText !== 'nothing given') && (
        <SummaryLine label="Dispatch Details" onOpen={() => setPop('dispatch')} marks={<Marks marks={preview} match={['dispatch', 'deliveryNoteNos']} />}>{dispatchText}</SummaryLine>
      )}
      {h.debtorAccountId && <PartyLine partyId={h.debtorAccountId} date={h.date} onOpen={() => setPop('party')} />}
      {(pickedOrder.data || orderTypedText) && (
        <SummaryLine label="Order Details" onOpen={() => setPop('order')} marks={<Marks marks={preview} match={['orderNo', 'termsOfPayment', 'otherReferences', 'termsOfDelivery']} />}>
          {pickedOrder.data ? `Order No(s) ${orderDetailsOf(pickedOrder.data).orderNo} · ${showDate(pickedOrder.data.date)}${orderDetailsOf(pickedOrder.data).termsOfPayment ? ` · ${orderDetailsOf(pickedOrder.data).termsOfPayment}` : ''} (from the sales order)` : orderTypedText}
        </SummaryLine>
      )}
      {mode === 'accounting' && <ParticularsGrid lines={extra} setLines={setExtra} ledgers={lineLedgers} codes={taxCodes.data ?? []} gst18={gst18} taxRows={preview?.lines.filter((l) => /^output /i.test(l.label)) ?? []} total={preview?.calc.total ?? null} balanceOf={balanceOf} onEnd={afterLines} />}
      {mode === 'item' && <>
      <table className="grid">
        <thead><tr><th>Name of Item</th><th className="num">Quantity</th><th className="num">Rate</th><th>per</th><th className="num">Amount</th><th aria-label="Remove line" /></tr></thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              <td>
                <select aria-label={`Item ${i + 1}`} value={r.itemCode} onChange={(e) => setRow(i, 'itemCode', e.target.value)} onKeyDown={(e) => itemKey(e, i)} disabled={!!h.dnId}>
                  <option value="">{i > 0 ? 'End of List' : ''}</option>
                  {items.data?.map((it) => <option key={it.item_code} value={it.item_code}>{it.display_name}</option>)}
                </select>
                {/* What the Item Allocations pop-up gave (001b Order No., 001c Tracking No.) */}
                {r.orderVoucherId && <span className="alloc-line">Order No. {pendingOrders.data?.find((o) => o.orderVoucherId === r.orderVoucherId)?.orderNo ?? pickedOrder.data?.no ?? ''}</span>}
                {h.dnId && r.trackingNo && <span className="alloc-line">Tracking No. {r.trackingNo}</span>}
              </td>
              <td className="num"><input aria-label={`Quantity ${i + 1}`} value={r.qty} onChange={(e) => setRow(i, 'qty', e.target.value)} inputMode="decimal" /></td>
              <td className="num"><input aria-label={`Rate ${i + 1}`} value={r.rate} onChange={(e) => setRow(i, 'rate', e.target.value)} onKeyDown={(e) => rateKey(e, i)} inputMode="decimal" /></td>
              <td>{items.data?.find((it) => it.item_code === r.itemCode)?.unit_code ?? ''}</td>
              <td className="num">{inr(Number(r.qty || 0) * Number(r.rate || 0))}</td>
              <td>{rows.length > 1 && <button className="btn btn--x" aria-label={`Remove line ${i + 1}`} onClick={() => setRows(rows.filter((_, j) => j !== i))}>×</button>}</td>
            </tr>
          ))}
          {/* Ledger lines below the items, same column (e2/invoice_03): a service such as Service Income – Installation,
              amount only, no quantity (L-01). Enter on "End of List" closes the lines. */}
          {extra.map((x, i) => (
            <tr key={`l-${i}`} className="ledger-line">
              <td>
                <select aria-label={`Ledger ${i + 1}`} value={x.ledgerCode} onChange={(e) => setExtra(extra.map((y, j) => (j === i ? { ...y, ledgerCode: e.target.value } : y)))} onKeyDown={(e) => ledgerKey(e, i)}>
                  <option value="">End of List</option>
                  {lineLedgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
              </td>
              <td></td><td></td><td></td>
              <td className="num"><input aria-label={`Ledger amount ${i + 1}`} value={x.amount} onChange={(e) => setExtra(extra.map((y, j) => (j === i ? { ...y, amount: e.target.value } : y)))} onKeyDown={(e) => ledgerAmountKey(e, i)} inputMode="decimal" disabled={!x.ledgerCode} /></td>
              <td><button className="btn btn--x" aria-label={`Remove ledger line ${i + 1}`} onClick={() => setExtra(extra.filter((_, j) => j !== i))}>×</button></td>
            </tr>
          ))}
          {/* Output CGST, Output SGST: worked out by the server from the item's tax, read-only (U-13, deliberate until V-07) */}
          {preview?.lines.filter((l) => l.side === 'Cr' && l.label !== (salesLedgers.find((x) => x.code === h.salesLedgerCode)?.name ?? '')).filter((l) => /^output /i.test(l.label)).map((l, i) => (
            <tr key={`tax-${i}`} className="tax-line"><td><b>{l.label}</b></td><td></td><td></td><td></td><td className="num">{inr(l.amount)}</td><td></td></tr>
          ))}
        </tbody>
        {preview && (
          <tfoot>
            <tr className="total">
              <td></td>
              <td className="num">{(() => { const q = rows.reduce((t, r) => t + Number(r.qty || 0), 0); const u = new Set(rows.map((r) => items.data?.find((it) => it.item_code === r.itemCode)?.unit_code)); return u.size === 1 ? `${q} ${[...u][0]}` : ''; })()}</td>
              <td></td><td></td>
              <td className="num">{inr(preview.calc.total)}</td><td></td>
            </tr>
          </tfoot>
        )}
      </table>
      <button className="btn" onClick={() => (setRows([...rows, { itemCode: '', qty: '', rate: '' }]), setFocusItem(rows.length))}>+ Another item</button>{' '}
      <button className="btn btn--ghost" onClick={toLedgerLines}>+ Ledger line</button>
      </>}
      {/* Above Narration, as in Tally (e1/invoice_07). Its default stays No until V-02 says whether Tally always offers Yes */}
      {mode === 'item' && (
        <Field label="Provide GST/e-Way Bill details">
          <select aria-label="Provide GST/e-Way Bill details" value={provideGst ? 'yes' : 'no'} onChange={(e) => setProvideGst(e.target.value === 'yes')} onKeyDown={gstKey}><option value="no">No</option><option value="yes">Yes</option></select>
        </Field>
      )}
      {mode === 'item' && provideGst && (seen.eway || ewayText !== 'nothing given') && (
        <SummaryLine label={`Additional Details : ${nature}`} onOpen={() => setPop('eway')} marks={<Marks marks={preview} match={['eway']} />}>{ewayText}</SummaryLine>
      )}
      {preview && h.debtorAccountId && (
        <SummaryLine label="Bill-wise Details" onOpen={() => setPop('billwise')}>
          New Ref {shownNo || '(No. on save)'} · {h.creditDays ? `${h.creditDays} Days` : 'credit days not given'} ({showDate(preview.dueDate)}) · {inr(preview.calc.total)} Dr
        </SummaryLine>
      )}
      <Field label="Narration"><input aria-label="Narration" value={h.narration} onChange={(e) => setH({ ...h, narration: e.target.value })} /></Field>

      {/* ------------------------------------------------ the pop-ups, each at Tally's moment (L-03) */}
      {pop === 'date' && (
        <Popup title="Date" onAccept={() => (dateDraft && setH({ ...h, date: dateDraft }), setPop(null))} onBack={() => setPop(null)}>
          <Field label="Date"><input type="date" aria-label="Voucher date" value={dateDraft} onChange={(e) => setDateDraft(e.target.value)} /></Field>
        </Popup>
      )}
      {pop === 'mode' && (
        <Popup title="Change Voucher Mode" onAccept={() => setPop(null)} onBack={() => setPop(null)} accept="Close">
          <PickList title="List of Modes/Usages" current={mode === 'item' ? 'Item Invoice' : 'Accounting Invoice'}
            items={modes.map((x) => ({ label: x.label, why: x.why, onPick: x.m ? () => (switchMode(x.m!), setPop(null), focusOn('Party A/c name')) : undefined }))} />
        </Popup>
      )}
      {pop === 'more' && (
        <Popup title="More Details" onAccept={() => setPop(null)} onBack={() => setPop(null)} accept="Close">
          {/* The list as Tally shows it (1b/inv_02, TA4 S-20); only the parts this voucher has open, the rest not built */}
          <PickList title="List of More Details" items={[
            { label: 'Dispatch Details', onPick: () => setPop('dispatch') },
            { label: 'Export Details', why: 'not built (scenario C)' },
            { label: 'Voucher Narration', why: 'not built' },
            { label: 'Order Details', onPick: VARIANTS_001 || pickedOrder.data ? () => setPop('order') : undefined, why: VARIANTS_001 || pickedOrder.data ? undefined : 'not in this scope' },
            { label: 'Party Details', onPick: h.debtorAccountId ? () => setPop('party') : undefined, why: h.debtorAccountId ? undefined : 'pick the party first' },
            { label: 'Consignee Details', why: 'not built (V-27)' },
            { label: 'Reference No. & Date', why: 'not built (V-19)' },
            { label: 'Voucher No. Details', why: 'not built' },
            { label: 'GST Registration Details', why: 'not built' },
            { label: 'e-Way Bill', onPick: mode === 'item' ? () => (setProvideGst(true), setPop('eway')) : undefined, why: mode === 'item' ? undefined : 'Item Invoice only' },
          ]} />
        </Popup>
      )}
      {pop === 'dispatch' && (
        <Popup title="Dispatch Details" screen="Party Details" onAccept={() => (accepted('dispatch'), setPop('party'))} onBack={closeTo('Party A/c name')}>
          <DispatchPart bare v={dispatch} on={setDispatch} deliveryNote={VARIANTS_001 || LATER ? dnPick : undefined} />
        </Popup>
      )}
      {pop === 'party' && (
        <Popup title="Party Details" screen="Party Details" onAccept={() => (accepted('party'), setPop(null), focusOn(mode === 'item' ? 'Sales ledger' : 'Particulars 1'))} onBack={closeTo('Party A/c name')}>
          <PartyDetailsPart bare debtorAccountId={h.debtorAccountId} date={h.date} />
        </Popup>
      )}
      {pop === 'alloc' && rows[allocRow] && (
        <Popup title={`Item Allocations for : ${allocItem?.display_name ?? ''}`} screen="Stock Item Allocations" onAccept={() => (setPop(null), focusOn(`Quantity ${allocRow + 1}`))} onBack={() => (setPop(null), focusOn(`Item ${allocRow + 1}`))}>
          <Field label="Order No.">
            <select aria-label="Order No." value={rows[allocRow].orderVoucherId ?? ''} onChange={(e) => pickOrder(allocRow, e.target.value)}>
              <option value="">♦ Not Applicable</option>
              {pendingOrders.data?.filter((o) => o.itemCode === rows[allocRow].itemCode).map((o) => (
                <option key={o.orderVoucherId} value={o.orderVoucherId}>{o.orderNo} · Due on {o.dueOn ? showDate(o.dueOn) : ''} · Balance {o.pending}</option>
              ))}
            </select>
          </Field>
          <p className="note">List of Orders: Name, Due On, Balance (1b/new_03). Picking an order fills the quantity pending and its rate.</p>
        </Popup>
      )}
      {pop === 'order' && (
        <Popup title="Order Details" onAccept={() => (setGiveOrder(!!orderTypedText), setPop(null))} onBack={() => (setGiveOrder(!!orderTypedText), setPop(null))}>
          {pickedOrder.data ? (
            <div className="subscreen--readonly">
              <p className="note">Taken from the sales order picked, as Tally does (001b inv_03, inv_04)</p>
              <Field label="Order No(s)"><output>{orderDetailsOf(pickedOrder.data).orderNo} · {showDate(pickedOrder.data.date)}</output></Field>
              <Field label="Mode/Terms of Payment"><output>{orderDetailsOf(pickedOrder.data).termsOfPayment ?? ''}</output></Field>
              <Field label="Other References"><output>{orderDetailsOf(pickedOrder.data).otherReferences ?? ''}</output></Field>
              <Field label="Terms of Delivery"><output>{orderDetailsOf(pickedOrder.data).termsOfDelivery ?? ''}</output></Field>
            </div>
          ) : <OrderDetailsPart bare v={orderTyped} on={setOrderTyped} withOrderNo />}
        </Popup>
      )}
      {pop === 'eway' && (
        <Popup title={`Additional Details : ${nature}`} screen="Statutory Details" onAccept={() => (accepted('eway'), openBillwise())} onBack={closeTo('Provide GST/e-Way Bill details')}>
          <EwayPart bare v={eway} on={setEway} nature={nature} />
          {LATER && <ConsigneePart v={consignee} on={setConsignee} />}
        </Popup>
      )}
      {pop === 'billwise' && preview && (
        <Popup title={`Bill-wise Details for : ${partyName}`} wide onAccept={() => (setPop(null), focusOn('Narration'))} onBack={closeTo(mode === 'item' ? 'Provide GST/e-Way Bill details' : 'Narration')}>
          <p className="note">Up to: ₹ {inr(preview.calc.total)} Dr</p>
          <table className="list">
            <thead><tr><th>Type of Ref</th><th>Name</th><th>Due Date, or Credit Days (wef: {showDate(h.date)})</th><th className="num">Amount</th><th>Dr/Cr</th></tr></thead>
            <tbody>
              <tr>
                <td>New Ref</td>
                <td>{shownNo}</td>
                <td>
                  {/* Tally fills it from the party (30 Days, e1/invoice_05). No backend gives the party's credit days to this
                      screen yet (Q-07 revised: the Sales agreement), so it is typed */}
                  <input aria-label="Credit days" value={h.creditDays} onChange={(e) => setH({ ...h, creditDays: e.target.value.replace(/[^0-9]/g, '') })} inputMode="numeric" style={{ width: '4em' }} /> Days ({showDate(preview.dueDate)})
                </td>
                <td className="num">{inr(preview.calc.total)}</td><td>Dr</td>
              </tr>
            </tbody>
          </table>
        </Popup>
      )}

      {preview && (
        <details className="more-details entry-fold">
          <summary>The entry this voucher will post <span className="muted">(not a Tally screen · {preview.calc.intraState ? 'same state: CGST + SGST' : 'other state: IGST'} · due {showDate(preview.dueDate)})</span></summary>
          <div className="entry">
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
        </details>
      )}
      <div className="actions">
        {LATER && editing?.stage !== 'posted' && <button className="btn" onClick={saveOptional} disabled={s.busy}>{editing ? 'Save as Optional (Ctrl+L)' : 'Optional (Ctrl+L)'}</button>}{' '}
        {editing && <button className="btn" onClick={clear} disabled={s.busy}>Leave alteration</button>}
      </div>
      <Problem error={s.error ?? previewError} />
      {s.ok && <Done>{s.ok}</Done>}
      <details className="more-details">
        <summary>What this screen sends to the engine and P&amp;C <span className="muted">(not a Tally screen)</span></summary>
      <SendsPanel
        note="On Accept this document goes to the engine (POST /accounting-billing/documents, then preview and approve); the engine makes the entry. The party is read from P&C by id. Our app keeps nothing. Tally shows none of this."
        blocks={[
          { to: 'engine', title: 'the billing document on Accept (dispatch, e-way and narration in its details)', json: liveEntry ?? (preview ? 'building…' : null) },
          {
            to: 'pnc', title: 'read, not written (C3 list, C2 party on the invoice date)',
            json: h.debtorAccountId ? { party_list: 'GET /parties-and-contacts/parties?relationship=customer&with_party_id=<our company>', party_details: `GET /parties-and-contacts/parties/<${parties.find((p) => p.debtor_account_id === h.debtorAccountId)?.name ?? 'party'}>?on=${h.date}` } : null,
          },
        ]}
      />
      </details>
      {sent && (
        <section className="engine-sent" aria-label="Event for the Accounting Engine">
          <h2 className="side-title">Event for the Accounting Engine · {sent.invoiceNo}</h2>
          {sent.engine
            ? <p className="muted">Not part of Tally's screen. The engine's own record of this voucher: the billing document and, once approved, the entry it posted. <b>{sent.status}</b></p>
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

/** Tally's Accounting Invoice (Ctrl+H): Particulars = a ledger and an amount per line; the tax ledgers are worked out below.
 *  Tally reads the GST rate and SAC from the ledger master; the engine's account has neither (E21), so they are on the line. */
function ParticularsGrid({ lines, setLines, ledgers, codes, gst18, taxRows, total, balanceOf, onEnd }: {
  lines: { ledgerCode: string; amount: string; taxCodeId?: string; sac?: string }[]; setLines: (l: { ledgerCode: string; amount: string; taxCodeId?: string; sac?: string }[]) => void;
  ledgers: Ledger[]; codes: { id: string; code: string; gst_rate: number }[]; gst18: string; taxRows: { label: string; amount: number }[]; total: number | null; balanceOf: (k?: string) => string; onEnd: () => void;
}) {
  const set = (i: number, k: 'ledgerCode' | 'amount' | 'taxCodeId' | 'sac', v: string) => setLines(lines.map((x, j) => (j === i ? { ...x, [k]: v } : x)));
  const amountKey = (e: KeyEvent, i: number) => {
    if (e.key !== 'Enter' || e.shiftKey || i !== lines.length - 1 || !(Number(lines[i].amount) > 0)) return;
    e.preventDefault();
    setLines([...lines, { ledgerCode: '', amount: '', taxCodeId: '', sac: '' }]);
    setTimeout(() => document.querySelector<HTMLSelectElement>(`select[aria-label="Particulars ${i + 2}"]`)?.focus(), 50);
  };
  // Enter on an empty last line ("End of List") closes the lines and moves on, as Tally does
  const ledgerKey = (e: KeyEvent, i: number) => {
    if (e.key !== 'Enter' || e.shiftKey || lines[i].ledgerCode !== '' || i === 0) return;
    e.preventDefault();
    setLines(lines.filter((_, j) => j !== i));
    onEnd(); // on to Bill-wise Details, then Narration
  };
  return (
    <>
      <table className="grid">
        <thead><tr><th>Particulars</th><th>GST rate <span className="muted">(engine tax code)</span></th><th>SAC</th><th className="num">Amount</th><th aria-label="Remove line" /></tr></thead>
        <tbody>
          {lines.map((x, i) => (
            <tr key={i}>
              <td>
                <select aria-label={`Particulars ${i + 1}`} autoFocus={i === 0} value={x.ledgerCode} onChange={(e) => set(i, 'ledgerCode', e.target.value)} onKeyDown={(e) => ledgerKey(e, i)}>
                  <option value="">{i === 0 ? '(pick the ledger)' : 'End of List'}</option>
                  {ledgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
                </select>
                {x.ledgerCode && <span className="muted"> Cur Bal: {balanceOf(x.ledgerCode)}</span>}
              </td>
              <td><select aria-label={`GST rate ${i + 1}`} value={x.taxCodeId || gst18} onChange={(e) => set(i, 'taxCodeId', e.target.value)}>{codes.map((c) => <option key={c.id} value={c.id}>{c.code} · {c.gst_rate}%</option>)}</select></td>
              <td><input aria-label={`SAC ${i + 1}`} value={x.sac ?? ''} onChange={(e) => set(i, 'sac', e.target.value)} inputMode="numeric" style={{ width: '6em' }} /></td>
              <td className="num"><input aria-label={`Amount ${i + 1}`} value={x.amount} onChange={(e) => set(i, 'amount', e.target.value.replace(/[^0-9.]/g, ''))} onKeyDown={(e) => amountKey(e, i)} inputMode="decimal" /></td>
              <td>{lines.length > 1 && <button className="btn" aria-label={`Remove particulars ${i + 1}`} onClick={() => setLines(lines.filter((_, j) => j !== i))}>Remove</button>}</td>
            </tr>
          ))}
          {taxRows.map((l, i) => <tr key={`tax-${i}`}><td><b>{l.label}</b></td><td></td><td></td><td className="num">{inr(l.amount)}</td><td></td></tr>)}
        </tbody>
        {total != null && <tfoot><tr className="total"><td></td><td></td><td></td><td className="num">{inr(total)}</td><td></td></tr></tfoot>}
      </table>
      <button className="btn" onClick={() => setLines([...lines, { ledgerCode: '', amount: '', taxCodeId: '', sac: '' }])}>+ Another ledger</button>
    </>
  );
}

/** Party Details' summary line after its pop-up: GSTIN, state and place of supply, from P&C (R1) as on the voucher date.
 *  The name opens the read-only pop-up again (Q-14). */
function PartyLine({ partyId, date, onOpen }: { partyId: string; date: string; onOpen: () => void }) {
  const p = useLoad(() => get<{ buyer_gstin: string | null; buyer_state_gst_code: string | null; place_of_supply_gst_code: string | null; buyer_address_lines: string[] }>(`/api/customers/${partyId}/party-details?on=${date}`), [partyId, date]);
  const states = useLoad(() => get<{ gst_code: string; display_name: string }[]>('/api/states'));
  const st = (c: string | null) => states.data?.find((x) => x.gst_code === c)?.display_name ?? c ?? '';
  if (!p.data) return p.error ? <p className="problem">Party Details: P&amp;C not reached</p> : null;
  return (
    <SummaryLine label="Party Details" onOpen={onOpen}>
      GSTIN {p.data.buyer_gstin ?? 'none'} · State {st(p.data.buyer_state_gst_code)} · Place of Supply {st(p.data.place_of_supply_gst_code)}
      {p.data.buyer_address_lines?.length ? ` · ${p.data.buyer_address_lines.join(', ')}` : ''}
    </SummaryLine>
  );
}
