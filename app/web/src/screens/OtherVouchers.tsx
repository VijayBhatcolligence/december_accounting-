// The Tally vouchers after the sales invoice (Sales UAT, Ganesh Engineering):
//   F6 Receipt, F7 Journal: Dr / Cr ledger lines as in Tally; a customer line asks for its bill-wise reference.
//   Alt+F6 Credit Note (sales return): party, original invoice, returns ledger and items; the server works out the entry.
//   Alt+F5 Debit Note (price revision): original invoice and the extra value; the server works out the GST.
//   Ctrl+F8 Sales Order, Alt+F8 Delivery Note: items only, no posting (as in Tally).
// The screen sends the voucher; every number that reaches the books is checked or worked out on the server.
import { useEffect, useState } from 'react';
import { get, inr, post, showDate, type Item, type Ledger, type UserCode } from '../api';
import { Done, Field, NotSaved, Panel, Problem, useLoad, useSave } from '../ui';
import { BankAllocationPart, blankBankAlloc, blankDispatch, blankOrder, DispatchPart, dispatchBody, OrderDetailsPart, PartyDetailsPart } from './voucherParts';

export type OtherType = 'receipt' | 'journal' | 'credit_note' | 'debit_note' | 'sales_order' | 'delivery_note';
export const OTHER_TITLE: Record<OtherType, { name: string; key: string }> = {
  receipt: { name: 'Receipt', key: 'F6' },
  journal: { name: 'Journal', key: 'F7' },
  credit_note: { name: 'Credit Note', key: 'Alt+F6' },
  debit_note: { name: 'Debit Note', key: 'Alt+F5' },
  sales_order: { name: 'Sales Order', key: 'Ctrl+F8' },
  delivery_note: { name: 'Delivery Note', key: 'Alt+F8' },
};

interface Bill { billName: string; billDate: string | null; dueDate: string | null; pending: number; kind: string }
// Our app keeps nothing (9-Dec): these vouchers are shown as Tally has them, but have no place in the engine yet.
const NOT_SAVED_WHY: Record<string, string> = {
  sales_order: 'The engine has no sales order document yet (E19, asked of Aryan). The screen works as Tally; Accept is refused.',
  credit_note: 'A later event (Event 003).', debit_note: 'A later event; debit notes are coming in the engine.', receipt: 'A later event.', journal: 'A later event.',
};

interface Inv { id: string; invoice_no: string; date: string; debtor_account_id: string; document_type: string; stage: string; total: number }
interface Vch { id: string; no: string; order_no: string | null; date: string; type: string; debtor_account_id: string }
type Row = { side: 'Dr' | 'Cr'; target: string; amount: string; billType: string; billName: string };
type ItemRow = { itemCode: string; qty: string; rate: string; dueOn?: string }; // dueOn: Sales Order, per item (Tally "Due on")

// Sales Order and Delivery Note start at today's date, as F8 Sales does: the engine's sample book has April–November closed (E2, Aryan 9-Dec)
const todayLocal = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);
const today = (t: OtherType) => (t === 'sales_order' || t === 'delivery_note' || t === 'receipt' || t === 'journal' ? todayLocal() : '2026-12-01');

/** Tally asks before a voucher of an inactive type can be entered: "You need to activate the Sales Order voucher type.
 *  Activate now?" (frame 472). Sales Order and Delivery Note ship inactive. Yes activates it for good. */
export function OtherVoucher({ type, user }: { type: OtherType; user: UserCode }) {
  const types = useLoad(() => get<{ document_type: string; name: string; active: boolean }[]>('/api/voucher-types'));
  const [busy, setBusy] = useState(false);
  const [err, setErr] = useState<unknown>(null);
  const vt = types.data?.find((v) => v.document_type === type);
  if (!types.data) return <Problem error={types.error} />;
  if (vt && !vt.active)
    return (
      <Panel title={OTHER_TITLE[type].name} sub="Voucher type inactive">
        <div className="confirm" role="alertdialog" aria-label="Activate voucher type">
          <p>You need to activate the <b>{vt.name}</b> voucher type. Activate now?</p>
          <p className="row-actions">
            <button className="btn btn--primary" autoFocus disabled={busy} onClick={async () => { setBusy(true); try { await post(`/api/voucher-types/${type}/activate`); types.reload(); } catch (e) { setErr(e); } setBusy(false); }}>Yes</button>
            <button className="btn" onClick={() => window.dispatchEvent(new KeyboardEvent('keydown', { key: 'Escape' }))}>No</button>
          </p>
        </div>
        <Problem error={err} />
      </Panel>
    );
  return <OtherVoucherForm type={type} user={user} />;
}

function OtherVoucherForm({ type, user }: { type: OtherType; user: UserCode }) {
  const t = OTHER_TITLE[type];
  const ledgers = useLoad(() => get<Ledger[]>('/api/ledgers'));
  const items = useLoad(() => get<Item[]>('/api/items'));
  const s = useSave();
  const parties = ledgers.data?.filter((l) => l.source === 'customer') ?? [];
  const salesLedgers = ledgers.data?.filter((l) => l.group_code === 'SALES') ?? [];
  const [h, setH] = useState({ date: today(type), no: '', party: '', narration: '', invoiceId: '', ledgerCode: '', orderId: '', value: '' });
  const [order, setOrder] = useState(blankOrder);
  const [dispatch, setDispatch] = useState(blankDispatch);
  const [bankAlloc, setBankAlloc] = useState(blankBankAlloc);
  const [useBankAlloc, setUseBankAlloc] = useState(false);
  const [provideGst, setProvideGst] = useState(type === 'delivery_note' || type === 'credit_note');
  const [buyerDn, setBuyerDn] = useState({ no: '', date: '' });
  const [rows, setRows] = useState<Row[]>([{ side: 'Dr', target: '', amount: '', billType: 'agst_ref', billName: '' }, { side: 'Cr', target: '', amount: '', billType: 'agst_ref', billName: '' }]);
  const [itemRows, setItemRows] = useState<ItemRow[]>([{ itemCode: '', qty: '', rate: '' }]);
  const invoices = useLoad(() => get<Inv[]>('/api/sales-vouchers?stage=posted'), [s.ok]);
  const orders = useLoad(() => get<Vch[]>('/api/vouchers?type=sales_order'), [s.ok]);
  const partyOfRows = rows.find((r) => r.target.startsWith('C:'))?.target.slice(2);
  const billsFor = h.party || partyOfRows || '';
  const bills = useLoad(() => (billsFor ? get<Bill[]>(`/api/customers/${billsFor}/pending-bills`) : Promise.resolve([])), [billsFor, s.ok]);

  useEffect(() => {
    if (!h.party && parties[0] && type !== 'receipt' && type !== 'journal') setH((x) => ({ ...x, party: parties[0].debtor_account_id! }));
    if (!itemRows[0].itemCode && items.data?.[0]) setItemRows((r) => [{ ...r[0], itemCode: items.data![0].item_code }, ...r.slice(1)]);
    if (!h.ledgerCode && salesLedgers.length) {
      const want = type === 'credit_note' ? salesLedgers.find((l) => /return/i.test(l.name)) : salesLedgers.find((l) => !/return/i.test(l.name));
      setH((x) => ({ ...x, ledgerCode: (want ?? salesLedgers[0]).code }));
    }
  }, [ledgers.data, items.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const partyInvoices = invoices.data?.filter((i) => i.document_type === 'invoice' && i.debtor_account_id === h.party) ?? [];
  const partyOrders = orders.data?.filter((o) => o.debtor_account_id === h.party) ?? [];
  useEffect(() => {
    if (partyInvoices[0] && !partyInvoices.find((i) => i.id === h.invoiceId)) setH((x) => ({ ...x, invoiceId: partyInvoices[0].id }));
  }, [invoices.data, h.party]); // eslint-disable-line react-hooks/exhaustive-deps

  // Tally fills Mode/Terms of Payment from the party's credit days (9-Dec run: "30 Days" on the order and the delivery note)
  useEffect(() => {
    if (type !== 'sales_order' && type !== 'delivery_note') return;
    const days = parties.find((p) => p.debtor_account_id === h.party)?.credit_days;
    setOrder((o) => ({ ...o, termsOfPayment: days ? `${days} Days` : '' }));
  }, [h.party, ledgers.data]); // eslint-disable-line react-hooks/exhaustive-deps
  // Tally's "Current balance" under the party and the sales ledger (so_new_01, dn_01)
  const balances = useLoad(() => (h.date ? get<Record<string, { balance: number }>>(`/api/reports/ledger-balances?asOf=${h.date}${h.party ? `&party=${h.party}` : ''}`) : Promise.resolve({} as Record<string, { balance: number }>)), [h.date, h.party, s.ok]);
  const balanceOf = (name?: string) => { const b = name ? balances.data?.[name]?.balance : undefined; return b ? `${inr(Math.abs(b))} ${b > 0 ? 'Dr' : 'Cr'}` : ''; };
  const isOrderOrNote = type === 'sales_order' || type === 'delivery_note';

  const isLedgerVoucher = type === 'receipt' || type === 'journal';
  const isItemVoucher = type === 'sales_order' || type === 'delivery_note' || type === 'credit_note';
  const drTotal = rows.filter((r) => r.side === 'Dr').reduce((a, r) => a + Number(r.amount || 0), 0);
  const crTotal = rows.filter((r) => r.side === 'Cr').reduce((a, r) => a + Number(r.amount || 0), 0);

  function body() {
    const its = itemRows.filter((r) => r.itemCode && Number(r.qty) > 0).map((r) => ({ itemCode: r.itemCode, qty: Number(r.qty), rate: Number(r.rate || 0), ...(type === 'sales_order' ? { dueOn: r.dueOn || h.date } : {}) }));
    const base = { type, date: h.date, voucherNo: h.no || undefined, narration: h.narration || undefined };
    const bankLine = rows.findIndex((r) => r.target.startsWith('L:') && ledgers.data?.find((l) => l.code === r.target.slice(2))?.group_code === 'BANK' && Number(r.amount) > 0);
    if (isLedgerVoucher)
      return {
        ...base,
        bankAllocations: useBankAlloc && bankLine >= 0
          ? [{ lineNo: bankLine + 1, transactionType: bankAlloc.transactionType, amount: Number(rows[bankLine].amount), instrumentNo: bankAlloc.instrumentNo || undefined, instrumentDate: bankAlloc.instrumentDate || undefined, bankName: bankAlloc.bankName || undefined }]
          : undefined,
        lines: rows.filter((r) => r.target && Number(r.amount) > 0).map((r) => {
          const amount = Number(r.amount);
          if (r.target.startsWith('C:'))
            return { side: r.side, debtorAccountId: r.target.slice(2), amount, bills: [{ type: r.billType, name: r.billType === 'on_account' ? undefined : r.billName, amount }] };
          return { side: r.side, ledgerCode: r.target.slice(2), amount };
        }),
      };
    const d = dispatchBody(dispatch);
    if (type === 'credit_note')
      return {
        ...base, debtorAccountId: h.party, againstSalesInvoiceId: h.invoiceId, returnsLedgerCode: h.ledgerCode, items: its,
        details: { provideGstDetails: provideGst, buyerDebitNoteNo: buyerDn.no || undefined, buyerDebitNoteDate: buyerDn.date || undefined, dispatch: d },
      };
    if (type === 'delivery_note')
      return {
        ...base, debtorAccountId: h.party, orderVoucherId: h.orderId || undefined, items: h.orderId && !its.length ? undefined : its, salesLedgerCode: h.ledgerCode || undefined,
        details: { provideGstDetails: provideGst, dispatch: d, ...(h.orderId ? {} : { termsOfPayment: order.termsOfPayment || undefined, otherReferences: order.otherReferences || undefined, termsOfDelivery: order.termsOfDelivery || undefined }) },
      };
    return {
      ...base, debtorAccountId: h.party, items: its, salesLedgerCode: h.ledgerCode || undefined,
      details: { orderNo: order.orderNo.trim() || undefined, termsOfPayment: order.termsOfPayment || undefined, otherReferences: order.otherReferences || undefined, termsOfDelivery: order.termsOfDelivery || undefined, dispatch: d },
    };
  }

  const accept = () =>
    type === 'debit_note'
      ? s.save(
          () => post<{ noteNo: string; tallyNo: number; calc: { taxable: number; cgst: number; sgst: number; igst: number; total: number }; stage: string }>('/api/debit-notes', {
            date: h.date, againstSalesInvoiceId: h.invoiceId, salesLedgerCode: h.ledgerCode, taxableValue: Number(h.value), narration: h.narration || undefined, details: { dispatch: dispatchBody(dispatch) },
          }),
          (r) => `Saved Debit Note ${r.tallyNo} (${r.noteNo}): ${inr(r.calc.taxable)} + CGST ${inr(r.calc.cgst)} + SGST ${inr(r.calc.sgst)} = ${inr(r.calc.total)} (GST worked out by the server). ${r.stage === 'posted' ? 'Posted to the books.' : 'It waits in Approvals.'}`,
        )
      : s.save(() => post<{ no: string; stage: string; movements?: { journal_entry_id: string | null }[]; notSaved?: string[] }>('/api/vouchers', body()), (r) =>
          isLedgerVoucher ? `Saved ${t.name} ${r.no} in the engine: posted as a manual journal.${r.notSaved?.length ? ` Not saved: ${r.notSaved.join('; ')}.` : ''}`
          : r.movements ? `Saved Delivery Note ${r.no} in the engine: goods out, quantity only (${r.movements.length} stock movement${r.movements.length > 1 ? 's' : ''}).${r.movements.some((m) => m.journal_entry_id) ? ' The book is perpetual, so the engine also posted the cost (Cost of Goods Sold / Inventory); Tally posts no ledger here (E17: set F11 Integrate = No for periodic).' : ' No ledger is touched, as in Tally.'}`
          : r.stage === 'recorded' ? `Saved ${t.name} ${r.no}. No ledger is touched (Tally does the same).` : r.stage === 'posted' ? `Saved ${t.name} ${r.no}: posted to the books.` : `Saved ${t.name} ${r.no}. It waits for the Accounts Manager in Approvals.`);

  if (user !== 'ae')
    return <Panel title={`Voucher Creation: ${t.name}`}><p className="problem">The Accounts Executive records vouchers. Switch to the maker at the top, or approve in Approvals (A).</p></Panel>;

  const setRow = (i: number, k: keyof Row, v: string) => setRows(rows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const setItem = (i: number, k: keyof ItemRow, v: string) => setItemRows(itemRows.map((r, j) => (j === i ? { ...r, [k]: v } : r)));
  const partySelect = (
    <Field label="Party A/c name">
      <select value={h.party} onChange={(e) => setH({ ...h, party: e.target.value, orderId: '' })}>
        {!parties.length && <option value="">No customer yet</option>}
        {parties.map((p) => <option key={p.debtor_account_id!} value={p.debtor_account_id!}>{p.name}</option>)}
      </select>
    </Field>
  );
  const invoiceSelect = (
    <Field label="Original invoice no." note="GST: a note names the invoice it changes">
      <select value={h.invoiceId} onChange={(e) => setH({ ...h, invoiceId: e.target.value })}>
        {!partyInvoices.length && <option value="">No posted invoice for this party</option>}
        {partyInvoices.map((i) => <option key={i.id} value={i.id}>{i.invoice_no} · {showDate(i.date)} · {inr(Number(i.total))}</option>)}
      </select>
    </Field>
  );

  return (
    // Tally's titles: Sales Order "Order Voucher Creation", Delivery Note "Inventory Voucher Creation" (S2 video t_0013, t_0073;
    // TA4 O-05), Receipt and Journal "Accounting Voucher Creation" (03_tally/ui_check/2026-12-10/receipt_03; TA4 R-09)
    <Panel title={type === 'sales_order' ? 'Order Voucher Creation' : type === 'delivery_note' ? 'Inventory Voucher Creation' : 'Accounting Voucher Creation'} sub={`${t.name} (${t.key})${type === 'sales_order' || type === 'delivery_note' ? ' · memo: no posting' : ''}`} onSave={accept} busy={s.busy}>
      {isLedgerVoucher
        ? <p className="note">Saved in the engine as a manual journal (POST /accounting-core/entries, source manual, Idempotency-Key header). Ledger lines post as typed. A customer line is Trade Receivables, a control account: the engine takes no manual journal on it and refuses (manual_journal_not_allowed), so EV-005 cannot post yet. No. and Bank Allocations are not saved.</p>
        : type === 'delivery_note'
        ? <p className="note">Saved in the engine as goods out, quantity only (POST /accounting-inventory/movements, one per item line). Type the No.: the engine keeps no delivery note series yet. The rate, ledger and Order/Dispatch Details go in the movement's details.</p>
        : <NotSaved>{NOT_SAVED_WHY[type]}</NotSaved>}
      <div className="voucher-head">
        <Field label="Date"><input type="date" value={h.date} onChange={(e) => setH({ ...h, date: e.target.value })} /></Field>
        <Field label="No." note={type === 'delivery_note' ? 'Type it (DN-1…): no series in the engine yet' : 'Empty: the next number, as Tally'}><input value={h.no} onChange={(e) => setH({ ...h, no: e.target.value })} disabled={type === 'debit_note'} /></Field>
        {(type === 'credit_note' || type === 'debit_note') && <Field label="Voucher mode"><input value={type === 'credit_note' ? 'Item Invoice' : 'Accounting Invoice'} readOnly /></Field>}
        {!isLedgerVoucher && partySelect}
        {isOrderOrNote && <Field label="Current balance"><output>{balanceOf(h.party)}</output></Field>}
        {(type === 'credit_note' || type === 'debit_note') && invoiceSelect}
        {(type === 'credit_note' || type === 'debit_note' || type === 'sales_order' || type === 'delivery_note') && (
          <Field label={type === 'credit_note' ? 'Sales returns ledger' : 'Sales ledger'}>
            <select value={h.ledgerCode} onChange={(e) => setH({ ...h, ledgerCode: e.target.value })}>
              {salesLedgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
            </select>
          </Field>
        )}
        {isOrderOrNote && <Field label="Current balance"><output>{balanceOf(h.ledgerCode)}</output></Field>}
        {type === 'sales_order' && <Field label="Order no." note="Empty: the same as No., as Tally fills it"><input value={order.orderNo} onChange={(e) => setOrder({ ...order, orderNo: e.target.value })} /></Field>}
        {type === 'credit_note' && <Field label="Reason (GST)"><input value="01-Sales Return" readOnly /></Field>}
        {type === 'debit_note' && <Field label="Reason (GST)"><input value="Price increase" readOnly /></Field>}
        {type === 'debit_note' && <Field label="Increase in value (taxable)"><input value={h.value} onChange={(e) => setH({ ...h, value: e.target.value })} inputMode="decimal" placeholder="9500" /></Field>}
      </div>

      {!isLedgerVoucher && (
        <div className="subscreens">
          {/* Tally: the order's Order no. is on the voucher head; its Order Details sub-screen has the terms (so_new_02) */}
          {type === 'sales_order' && <OrderDetailsPart v={order} on={setOrder} withOrderNo={false} />}
          {/* Tally: the delivery note's Order Details start with Order No(s) (dn_01: Not Applicable in variant 001c) */}
          {type === 'delivery_note' && (
            <fieldset className="subscreen">
              <legend>Order Details</legend>
              <Field label="Order No(s)">
                <select value={h.orderId} onChange={(e) => setH({ ...h, orderId: e.target.value })}>
                  <option value="">Not Applicable</option>
                  {partyOrders.map((o) => <option key={o.id} value={o.id}>{o.order_no ?? o.no} · {showDate(o.date)}</option>)}
                </select>
              </Field>
              {h.orderId
                ? <p className="note">Mode/Terms of Payment, Other References and Terms of Delivery are taken from the order, as Tally does.</p>
                : <OrderDetailsPart v={order} on={setOrder} withOrderNo={false} bare />}
            </fieldset>
          )}
          <DispatchPart v={dispatch} on={setDispatch} withDocNo={type !== 'sales_order'} />
          {h.party && <PartyDetailsPart debtorAccountId={h.party} />}
          {type === 'credit_note' && (
            <fieldset className="subscreen">
              <legend>Statutory Details</legend>
              <Field label="Original Invoice Date"><input value={partyInvoices.find((i) => i.id === h.invoiceId)?.date ?? ''} readOnly /></Field>
              <Field label="Reason for Issuing Note"><input value="01-Sales Return" readOnly /></Field>
              <Field label="Buyer's Debit Note No."><input value={buyerDn.no} onChange={(e) => setBuyerDn({ ...buyerDn, no: e.target.value })} /></Field>
              <Field label="Buyer's Debit Note Date"><input type="date" value={buyerDn.date} onChange={(e) => setBuyerDn({ ...buyerDn, date: e.target.value })} /></Field>
            </fieldset>
          )}
        </div>
      )}
      {(type === 'delivery_note' || type === 'credit_note') && (
        <Field label="Provide GST/e-Way Bill details"><select value={provideGst ? 'yes' : 'no'} onChange={(e) => setProvideGst(e.target.value === 'yes')}><option value="yes">Yes</option><option value="no">No</option></select></Field>
      )}

      {isLedgerVoucher && (
        <>
          <table className="grid grid--lines">
            <colgroup><col style={{ width: 80 }} /><col style={{ width: '34%' }} /><col style={{ width: '30%' }} /><col /><col /></colgroup>
            <thead><tr><th>Dr/Cr</th><th>Particulars</th><th>Bill-wise (customer lines)</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
            <tbody>
              {rows.map((r, i) => (
                <tr key={i}>
                  <td><select aria-label={`Line ${i + 1} side`} value={r.side} onChange={(e) => setRow(i, 'side', e.target.value)}><option>Dr</option><option>Cr</option></select></td>
                  <td>
                    <select aria-label={`Line ${i + 1} particulars`} value={r.target} onChange={(e) => setRow(i, 'target', e.target.value)}>
                      <option value="">Select a ledger</option>
                      {ledgers.data?.map((l) => (
                        <option key={l.source + l.code + (l.debtor_account_id ?? '')} value={l.source === 'customer' ? `C:${l.debtor_account_id}` : `L:${l.code}`}>{l.name} ({l.group_name})</option>
                      ))}
                    </select>
                  </td>
                  <td>
                    {r.target.startsWith('C:') && (
                      <span className="billwise">
                        <select aria-label={`Line ${i + 1} type of ref`} value={r.billType} onChange={(e) => setRow(i, 'billType', e.target.value)}>
                          <option value="agst_ref">Agst Ref</option><option value="new_ref">New Ref</option><option value="advance">Advance</option><option value="on_account">On Account</option>
                        </select>
                        {r.billType === 'agst_ref' ? (
                          <select aria-label={`Line ${i + 1} bill`} value={r.billName} onChange={(e) => setRow(i, 'billName', e.target.value)}>
                            <option value="">Pending bills</option>
                            {bills.data?.map((b) => <option key={b.billName} value={b.billName}>{b.billName} · {inr(b.pending)} Dr</option>)}
                          </select>
                        ) : r.billType !== 'on_account' && <input aria-label={`Line ${i + 1} bill name`} value={r.billName} onChange={(e) => setRow(i, 'billName', e.target.value)} />}
                      </span>
                    )}
                  </td>
                  <td className="num">{r.side === 'Dr' && <input aria-label={`Line ${i + 1} debit`} value={r.amount} onChange={(e) => setRow(i, 'amount', e.target.value)} inputMode="decimal" />}</td>
                  <td className="num">{r.side === 'Cr' && <input aria-label={`Line ${i + 1} credit`} value={r.amount} onChange={(e) => setRow(i, 'amount', e.target.value)} inputMode="decimal" />}</td>
                </tr>
              ))}
              <tr className="total"><td></td><td>Total</td><td></td><td className="num">{inr(drTotal)}</td><td className="num">{inr(crTotal)}</td></tr>
            </tbody>
          </table>
          <button className="btn" onClick={() => setRows([...rows, { side: 'Cr', target: '', amount: '', billType: 'agst_ref', billName: '' }])}>+ Another line</button>
          {rows.some((r) => r.target.startsWith('L:') && ledgers.data?.find((l) => l.code === r.target.slice(2))?.group_code === 'BANK') && (
            <>
              <Field label="Provide bank allocations"><select value={useBankAlloc ? 'yes' : 'no'} onChange={(e) => setUseBankAlloc(e.target.value === 'yes')}><option value="no">No</option><option value="yes">Yes</option></select></Field>
              {useBankAlloc && (
                <BankAllocationPart v={bankAlloc} on={setBankAlloc}
                  amount={rows.find((r) => r.target.startsWith('L:') && ledgers.data?.find((l) => l.code === r.target.slice(2))?.group_code === 'BANK')?.amount ?? ''} />
              )}
            </>
          )}
        </>
      )}

      {isItemVoucher && !(type === 'delivery_note' && h.orderId) && (
        <>
          <table className="grid">
            <thead><tr><th>Name of item</th>{type === 'delivery_note' && <th>Tracking No.</th>}{type === 'sales_order' && <th>Due on</th>}<th className="num">Quantity</th><th className="num">Rate</th>{isOrderOrNote && <th>per</th>}<th className="num">Amount</th></tr></thead>
            <tbody>
              {itemRows.map((r, i) => (
                <tr key={i}>
                  <td><select aria-label={`Item ${i + 1}`} value={r.itemCode} onChange={(e) => setItem(i, 'itemCode', e.target.value)}>{items.data?.map((it) => <option key={it.item_code} value={it.item_code}>{it.display_name}</option>)}</select></td>
                  {/* Tally's Tracking No. is the note's own No. by default (dn_02) */}
                  {type === 'delivery_note' && <td className="muted">{h.no || 'this note\'s No.'}</td>}
                  {/* Tally's Due on is per item and starts at the order date (so_new_04) */}
                  {type === 'sales_order' && <td><input type="date" aria-label={`Item ${i + 1} due on`} value={r.dueOn || h.date} onChange={(e) => setItem(i, 'dueOn', e.target.value)} /></td>}
                  <td className="num"><input aria-label={`Item ${i + 1} quantity`} value={r.qty} onChange={(e) => setItem(i, 'qty', e.target.value)} inputMode="decimal" /></td>
                  <td className="num"><input aria-label={`Item ${i + 1} rate`} value={r.rate} onChange={(e) => setItem(i, 'rate', e.target.value)} inputMode="decimal" /></td>
                  {isOrderOrNote && <td>{items.data?.find((it) => it.item_code === r.itemCode)?.unit_code ?? ''}</td>}
                  <td className="num">{inr(Number(r.qty || 0) * Number(r.rate || 0))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn" onClick={() => setItemRows([...itemRows, { itemCode: items.data?.[0]?.item_code ?? '', qty: '', rate: '' }])}>+ Another item</button>
        </>
      )}
      {type === 'delivery_note' && h.orderId && <p className="muted">The items and quantities of the order are taken as they are (Tally: "Order No(s)" fills the lines).</p>}
      {(type === 'credit_note' || isLedgerVoucher) && bills.data && bills.data.length > 0 && (
        <p className="muted">Pending bills of this party: {bills.data.map((b) => `${b.billName} ${inr(b.pending)} Dr${b.dueDate ? ` (due ${showDate(b.dueDate)})` : ''}`).join(' · ')}</p>
      )}
      <Field label="Narration"><input value={h.narration} onChange={(e) => setH({ ...h, narration: e.target.value })} /></Field>
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}

/** Display → Account Books → Ledger: Ledger Vouchers, with Tally's Particulars and the closing balance. */
export function LedgerVouchers() {
  const ledgers = useLoad(() => get<Ledger[]>('/api/ledgers'));
  const [pick, setPick] = useState('');
  useEffect(() => {
    const first = ledgers.data?.find((l) => l.source === 'customer');
    if (!pick && first) setPick(`C:${first.debtor_account_id}`);
  }, [ledgers.data]); // eslint-disable-line react-hooks/exhaustive-deps
  const q = pick.startsWith('C:') ? `debtorAccountId=${pick.slice(2)}` : `ledgerCode=${encodeURIComponent(pick.slice(2))}`;
  const lv = useLoad(() => (pick ? get<{ lines: { date: string; particulars: string; type: string; no: string; debit: number; credit: number; balance: number }[]; totalDebit: number; totalCredit: number; closing: number }>(`/api/reports/ledger-vouchers?${q}`) : Promise.resolve(null)), [pick]);
  const bills = useLoad(() => (pick.startsWith('C:') ? get<Bill[]>(`/api/customers/${pick.slice(2)}/pending-bills`) : Promise.resolve([])), [pick]);
  const bal = (n: number) => (n === 0 ? 'nil' : `${inr(Math.abs(n))} ${n > 0 ? 'Dr' : 'Cr'}`);
  return (
    <Panel title="Ledger Vouchers" sub="Display → Account Books → Ledger">
      <Field label="Name of ledger">
        <select value={pick} onChange={(e) => setPick(e.target.value)}>
          {ledgers.data?.map((l) => <option key={l.source + l.code + (l.debtor_account_id ?? '')} value={l.source === 'customer' ? `C:${l.debtor_account_id}` : `L:${l.code}`}>{l.name}</option>)}
        </select>
      </Field>
      <table className="list">
        <thead><tr><th>Date</th><th>Particulars</th><th>Vch type</th><th>Vch no.</th><th className="num">Debit</th><th className="num">Credit</th><th className="num">Balance</th></tr></thead>
        <tbody>
          {lv.data?.lines.map((l, i) => (
            <tr key={i}><td>{showDate(l.date)}</td><td>{l.particulars}</td><td>{l.type}</td><td>{l.no}</td><td className="num">{l.debit ? inr(l.debit) : ''}</td><td className="num">{l.credit ? inr(l.credit) : ''}</td><td className="num">{bal(l.balance)}</td></tr>
          ))}
          {lv.data && (
            <>
              <tr className="total"><td></td><td>Total</td><td></td><td></td><td className="num">{inr(lv.data.totalDebit)}</td><td className="num">{inr(lv.data.totalCredit)}</td><td></td></tr>
              <tr className="total"><td></td><td>Closing balance</td><td></td><td></td><td></td><td></td><td className="num">{bal(lv.data.closing)}</td></tr>
            </>
          )}
        </tbody>
      </table>
      {pick.startsWith('C:') && (
        <>
          <h2 className="side-title">Pending bills (bill-wise)</h2>
          <table className="list">
            <tbody>
              {bills.data?.map((b) => <tr key={b.billName}><td>{b.billName}</td><td>{showDate(b.billDate)}</td><td>due {showDate(b.dueDate)}</td><td className="num">{bal(b.pending)}</td></tr>)}
              {!bills.data?.length && <tr><td className="muted empty">No bill is open</td></tr>}
            </tbody>
          </table>
        </>
      )}
      <Problem error={lv.error} />
    </Panel>
  );
}
