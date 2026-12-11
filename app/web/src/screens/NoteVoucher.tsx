// Alt+F6 Credit Note and Alt+F5 Debit Note (sales side), as TallyPrime has them (checked 4-Dec: Credit Note 1 against
// SI/26-27/0420; deliverables/aryan/event-003). The heart first: party, the original invoice, the ledger, the items or the
// amount, then GST's reason. The engine takes the note as a billing document against the invoice and makes the entry.
//   EV-008 sales return: Item Invoice, with GST, goods back to stock
//   EV-009 prompt-payment discount: Accounting Invoice, without GST, ledger Discount Allowed
//   EV-010 price escalation: Debit Note, the extra rate on the items kept, with GST
import { useEffect, useState } from 'react';
import { get, inr, post, showDate, type Ledger, type UserCode } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';
import { SendsPanel } from './sends';

type Kind = 'credit_note' | 'debit_note';
interface InvLine { lineId: string; itemId: string | null; item: string; unit: string; qty: number; rate: number; taxable: number }
interface Inv { id: string; number: string; date: string; total: number; taxable: number; credited: number; intraState: boolean; lines: InvLine[] }
interface Preview { calc: { taxable: number; cgst: number; sgst: number; igst: number; total: number; intraState: boolean }; lines: { side: string; label: string; amount: number }[]; document: unknown }
interface Saved { id: string; stage: string; number: string | null; entry?: { lines: { account_name: string; side: string; amount: string }[] } | null; movements?: unknown[] }

const localToday = () => new Date(Date.now() - new Date().getTimezoneOffset() * 60000).toISOString().slice(0, 10);

export function NoteVoucher({ kind, user }: { kind: Kind; user: UserCode }) {
  const cn = kind === 'credit_note';
  const name = cn ? 'Credit Note' : 'Debit Note';
  const ledgers = useLoad(() => get<Ledger[]>('/api/ledgers'));
  const reasons = useLoad(() => get<string[]>('/api/note-reasons'));
  const s = useSave();
  const parties = ledgers.data?.filter((l) => l.source === 'customer') ?? [];
  // Tally lists the Sales Accounts ledgers; a financial credit note (EV-009) goes to Discount Allowed (an expense ledger)
  const noteLedgers = ledgers.data?.filter((l) => l.group_code === 'SALES' || (cn && /return|discount/i.test(l.name))) ?? [];
  const [h, setH] = useState({ date: localToday(), party: '', invoiceId: '', ledgerId: '', narration: '', reasonCode: cn ? '01-Sales Return' : '', reasonText: '', buyerDn: '', creditDays: '', amount: '' });
  const [mode, setMode] = useState<'item' | 'accounting'>('item'); // Ctrl+H, as on F8 Sales
  const [withGst, setWithGst] = useState(true);
  const [goodsBack, setGoodsBack] = useState(cn);
  const [qty, setQty] = useState<Record<string, string>>({});
  const [rate, setRate] = useState<Record<string, string>>({});
  const [sourceKey, setSourceKey] = useState(() => crypto.randomUUID());
  const invoices = useLoad(() => (h.party ? get<Inv[]>(`/api/customers/${h.party}/invoices`) : Promise.resolve([] as Inv[])), [h.party, s.ok]);
  const inv = invoices.data?.find((i) => i.id === h.invoiceId);
  const nextNo = useLoad(() => get<{ number: string }>(`/api/notes/next-number?kind=${kind}&date=${h.date}`), [h.date, s.ok]);
  const [preview, setPreview] = useState<Preview | null>(null);
  const [previewError, setPreviewError] = useState<unknown>(null);
  const [sent, setSent] = useState<Saved | null>(null);

  useEffect(() => { if (!h.party && parties[0]) setH((x) => ({ ...x, party: parties[0].debtor_account_id! })); }, [ledgers.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const first = invoices.data?.[0];
    if (first && !invoices.data!.some((i) => i.id === h.invoiceId)) setH((x) => ({ ...x, invoiceId: first.id }));
  }, [invoices.data]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { // a credit note starts at the Sales Returns ledger, a debit note at the invoice's sales ledger
    if (h.ledgerId || !noteLedgers.length) return;
    const want = cn ? noteLedgers.find((l) => /return/i.test(l.name)) : noteLedgers.find((l) => /domestic/i.test(l.name));
    setH((x) => ({ ...x, ledgerId: (want ?? noteLedgers[0]).code }));
  }, [ledgers.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const body = () => ({
    date: h.date, invoiceId: h.invoiceId, ledgerId: h.ledgerId || undefined, narration: h.narration || undefined, sourceKey,
    withGst, reasonCode: h.reasonCode || undefined, reasonText: h.reasonText || undefined,
    buyerDebitNoteNo: cn ? h.buyerDn || undefined : undefined, creditDays: !cn && h.creditDays ? Number(h.creditDays) : null,
    ...(mode === 'item'
      ? { items: (inv?.lines ?? []).filter((l) => l.itemId && Number(qty[l.lineId] || 0) > 0).map((l) => ({ againstLineId: l.lineId, qty: Number(qty[l.lineId]), rate: Number(rate[l.lineId] ?? (cn ? l.rate : 0)) })), goodsBack: cn && goodsBack }
      : { amount: Number(h.amount || 0) || undefined }),
  });
  useEffect(() => {
    const b = body() as { invoiceId: string; items?: unknown[]; amount?: number };
    if (!b.invoiceId || (mode === 'item' ? !b.items?.length : !b.amount)) return setPreview(null);
    const t = setTimeout(() => post<Preview>(`/api/${cn ? 'credit' : 'debit'}-notes/preview`, b).then((p) => (setPreview(p), setPreviewError(null))).catch((e) => (setPreview(null), setPreviewError(e))), 250);
    return () => clearTimeout(t);
  }, [h, qty, rate, mode, withGst, goodsBack]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    const k = (e: KeyboardEvent) => { if (e.ctrlKey && (e.key === 'h' || e.key === 'H')) { e.preventDefault(); setMode((m) => (m === 'item' ? 'accounting' : 'item')); } };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, []);

  const accept = () => s.save(() => post<Saved>(`/api/${cn ? 'credit' : 'debit'}-notes`, body()), (r) =>
    `Saved ${name} ${r.number}: approved in the engine, entry posted.${r.movements?.length ? ` The goods are back in stock (${r.movements.length} stock movement${r.movements.length > 1 ? 's' : ''}).` : ''}`,
  ).then((r) => {
    if (!r) return;
    setSent(r); setQty({}); setRate({}); setSourceKey(crypto.randomUUID()); setH((x) => ({ ...x, narration: '', reasonText: '', buyerDn: '', amount: '' }));
  });

  if (user !== 'ae') return <Panel title={`Accounting Voucher Creation: ${name}`}><p className="problem">The Accounts Executive records vouchers.</p></Panel>;
  const partyName = parties.find((p) => p.debtor_account_id === h.party)?.name ?? '';

  return (
    <Panel title="Accounting Voucher Creation" sub={`${name} (${cn ? 'Alt+F6' : 'Alt+F5'}) · ${mode === 'item' ? 'Item Invoice' : 'Accounting Invoice'} · Ctrl+H: change mode`} onSave={accept} busy={s.busy}>
      <div className="voucher-head">
        <Field label="Date"><input type="date" value={h.date} onChange={(e) => setH({ ...h, date: e.target.value })} /></Field>
        <Field label="No." note="From the engine's series (nothing used up)"><input value={nextNo.data?.number ?? ''} readOnly tabIndex={-1} /></Field>
        <Field label="Party A/c name">
          <select autoFocus value={h.party} onChange={(e) => setH({ ...h, party: e.target.value, invoiceId: '' })}>
            {parties.map((p) => <option key={p.debtor_account_id!} value={p.debtor_account_id!}>{p.name}</option>)}
          </select>
        </Field>
        {/* Tally asks it in Receipt Details: "Original Invoice No." and "Date"; the engine holds the note against it */}
        <Field label="Original Invoice No.">
          <select aria-label="Original invoice" value={h.invoiceId} onChange={(e) => setH({ ...h, invoiceId: e.target.value })}>
            {!invoices.data?.length && <option value="">No approved invoice for this party</option>}
            {invoices.data?.map((i) => <option key={i.id} value={i.id}>{i.number} · {showDate(i.date)} · {inr(i.total)}{cn && i.credited ? ` · credited ${inr(i.credited)}` : ''}</option>)}
          </select>
        </Field>
        <Field label="Ledger account">
          <select aria-label="Ledger account" value={h.ledgerId} onChange={(e) => setH({ ...h, ledgerId: e.target.value })}>
            {noteLedgers.map((l) => <option key={l.code} value={l.code}>{l.name}</option>)}
          </select>
        </Field>
        <Field label="Mode (Ctrl+H)">
          <select aria-label="Voucher mode" tabIndex={-1} value={mode} onChange={(e) => setMode(e.target.value as 'item' | 'accounting')}><option value="item">Item Invoice</option><option value="accounting">Accounting Invoice</option></select>
        </Field>
      </div>
      {inv && <p className="party-line"><b>Original invoice</b> {inv.number} dated {showDate(inv.date)} · {inr(inv.total)} · {inv.intraState ? 'same state: CGST + SGST' : 'another state: IGST'}{cn ? ` · taxable left to credit ${inr(inv.taxable - inv.credited)}` : ''}</p>}

      {mode === 'item' ? (
        <table className="grid">
          <thead><tr><th>Name of item</th><th className="num">On the invoice</th><th className="num">Quantity</th><th className="num">{cn ? 'Rate' : 'Extra rate'}</th><th>per</th><th className="num">Amount</th></tr></thead>
          <tbody>
            {(inv?.lines ?? []).filter((l) => l.itemId).map((l, i) => {
              const r = rate[l.lineId] ?? (cn ? String(l.rate) : '');
              return (
                <tr key={l.lineId}>
                  <td>{l.item}</td><td className="num">{l.qty} {l.unit} @ {inr(l.rate)}</td>
                  <td className="num"><input aria-label={`Quantity ${i + 1}`} value={qty[l.lineId] ?? ''} onChange={(e) => setQty({ ...qty, [l.lineId]: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" /></td>
                  <td className="num"><input aria-label={`Rate ${i + 1}`} value={r} onChange={(e) => setRate({ ...rate, [l.lineId]: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" /></td>
                  <td>{l.unit}</td><td className="num">{inr(Number(qty[l.lineId] || 0) * Number(r || 0))}</td>
                </tr>
              );
            })}
            {preview?.lines.filter((l) => /^output /i.test(l.label)).map((l, i) => <tr key={`t${i}`}><td><b>{l.label}</b></td><td></td><td></td><td></td><td></td><td className="num">{inr(l.amount)}</td></tr>)}
          </tbody>
          {preview && <tfoot><tr className="total"><td></td><td></td><td></td><td></td><td></td><td className="num">{inr(preview.calc.total)}</td></tr></tfoot>}
        </table>
      ) : (
        <div className="voucher-head">
          <Field label="Amount"><input aria-label="Amount" value={h.amount} onChange={(e) => setH({ ...h, amount: e.target.value.replace(/[^0-9.]/g, '') })} inputMode="decimal" /></Field>
          {/* EV-009: a discount not agreed at the time of supply cannot reduce GST (s.15(3) CGST): a financial credit note */}
          <Field label="GST on this note"><select aria-label="GST on this note" value={withGst ? 'yes' : 'no'} onChange={(e) => setWithGst(e.target.value === 'yes')}><option value="yes">With GST (the invoice's rate)</option><option value="no">Without GST (financial note)</option></select></Field>
        </div>
      )}

      {cn && mode === 'item' && <Field label="Goods back to stock"><select aria-label="Goods back to stock" value={goodsBack ? 'yes' : 'no'} onChange={(e) => setGoodsBack(e.target.value === 'yes')}><option value="yes">Yes (a return)</option><option value="no">No</option></select></Field>}
      {!cn && <Field label="Credit days" note="Bill-wise: the extra amount is due like a bill"><input aria-label="Credit days" value={h.creditDays} onChange={(e) => setH({ ...h, creditDays: e.target.value.replace(/[^0-9]/g, '') })} inputMode="numeric" style={{ width: '5em' }} /></Field>}
      {/* Tally's Statutory Details: Reason for Issuing Note (GST's list) and, on a credit note, the Buyer's Debit Note No. */}
      <Field label="Reason for Issuing Note">
        <select aria-label="Reason for Issuing Note" value={h.reasonCode} onChange={(e) => setH({ ...h, reasonCode: e.target.value })}>
          <option value="">Not Applicable</option>
          {reasons.data?.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </Field>
      <Field label="Why (our words)" note={cn ? '' : 'The engine wants a reason on a debit note'}><input aria-label="Why" value={h.reasonText} onChange={(e) => setH({ ...h, reasonText: e.target.value })} /></Field>
      {cn && <Field label="Buyer's Debit Note No."><input aria-label="Buyer's Debit Note No." value={h.buyerDn} onChange={(e) => setH({ ...h, buyerDn: e.target.value })} /></Field>}
      <Field label="Narration"><input aria-label="Narration" value={h.narration} onChange={(e) => setH({ ...h, narration: e.target.value })} /></Field>

      {preview && (
        <div className="entry">
          <h2>The entry this {name} will post <span className="muted">(checked by the engine on Accept)</span></h2>
          <table className="list">
            <thead><tr><th></th><th>Ledger</th><th className="num">Debit</th><th className="num">Credit</th></tr></thead>
            <tbody>
              {preview.lines.map((l, i) => <tr key={i}><td>{l.side}</td><td>{l.label}</td><td className="num">{l.side === 'Dr' ? inr(l.amount) : ''}</td><td className="num">{l.side === 'Cr' ? inr(l.amount) : ''}</td></tr>)}
              <tr className="total"><td></td><td>Total</td><td className="num">{inr(preview.calc.total)}</td><td className="num">{inr(preview.calc.total)}</td></tr>
            </tbody>
          </table>
        </div>
      )}
      <Problem error={s.error ?? previewError} />
      {s.ok && <Done>{s.ok}</Done>}
      <details className="more-details">
        <summary>What this screen sends to the engine and P&amp;C <span className="muted">(not a Tally screen)</span></summary>
        <SendsPanel note={`On Accept this ${name} goes to the engine as a billing document against ${inv?.number ?? 'the invoice'} (POST /accounting-billing/documents, preview, approve). Party, GSTINs and place of supply are the invoice's. ${cn ? 'A return then sends a stock movement (kind returned).' : ''}`}
          blocks={[{ to: 'engine', title: `the ${name} for ${partyName}`, json: preview?.document ?? null }]} />
      </details>
      {sent && (
        <section className="engine-sent" aria-label="Engine answer">
          <h2 className="side-title">The engine's entry · {sent.number}</h2>
          <table className="list"><tbody>{sent.entry?.lines.map((l, i) => <tr key={i}><td>{l.side === 'debit' ? 'Dr' : 'Cr'}</td><td>{l.account_name}</td><td className="num">{inr(Number(l.amount))}</td></tr>)}</tbody></table>
          <button className="btn" onClick={() => setSent(null)}>Hide</button>
        </section>
      )}
    </Panel>
  );
}
