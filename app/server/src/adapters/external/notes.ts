// Alt+F8 Delivery Note on the engine: the goods go out, quantity only, as one stock movement per item line
// (POST /accounting-inventory/movements, kind "issued"), as be_flow 76 ("Goods out on a delivery challan"). Nothing is kept here.
// What the movement has no place for (the rate, the sales ledger, Order Details, Dispatch Details) goes in its details.
// The engine can list movements by document number (extra 23), but not as a note an invoice picks from: the number is typed (E19).
// S3: each line's key is stable (company book + note number + line), so a retry gives the same movement (be_flow 77) and the
// same number used again with other goods is refused by the engine (source_key_reused, extra 6).
import { AppError } from '../../shared/errors';
import { stableKey } from '../../shared/keys';
import { autoApprover, ctx, who } from './context';
import { engine } from './engine_client';

export type NoteInput = {
  date: string; voucherNo?: string; debtorAccountId: string; salesLedgerCode?: string; narration?: string;
  items?: { itemCode: string; qty: number; rate?: number }[]; details?: Record<string, unknown>;
};

export async function deliveryNote(companyId: string | undefined, b: NoteInput, user: unknown) {
  const no = b.voucherNo?.trim();
  if (!no) throw new AppError('NO_NUMBER', 'Type the Delivery Note No.: the engine keeps no delivery note series yet (E7, E19)', 400, 'voucherNo');
  if (!b.items?.length) throw new AppError('NO_ITEMS', 'Add at least one item', 400, 'items');
  const approvedBy = autoApprover('The Delivery Note');
  const c = await ctx(companyId, b.date);
  const [items, accounts] = await Promise.all([engine.items(), engine.accounts(c.book.book_id)]);
  const ledger = accounts.find((a) => a.account_id === b.salesLedgerCode)?.name;
  const out = [];
  for (const [i, x] of b.items.entries()) {
    const item = items.find((it) => it.item_id === x.itemCode);
    if (!item) throw new AppError('NO_SUCH_ITEM', `The engine has no item ${x.itemCode}`, 400, `items.${i}`, 'engine');
    const r = await engine.addMovement({
      book_id: c.book.book_id, item_id: item.item_id, kind: 'issued', quantity: String(x.qty), on: b.date, document_no: no,
      source_key: stableKey('delivery_note', c.book.book_id, no, i + 1), counterparty_id: b.debtorAccountId, made_by: who(user), approved_by: approvedBy,
      details: Object.fromEntries(Object.entries({
        voucher_type: 'Delivery Note', tracking_no: no, line_no: i + 1, rate: x.rate ? x.rate.toFixed(2) : undefined, unit: item.unit, sales_ledger: ledger,
        narration: b.narration, ...(b.details ?? {}),
      }).filter(([, v]) => v !== undefined && v !== '')),
    });
    if (r.status >= 300) throw new AppError(`ENGINE_${(r.code ?? String(r.status)).toUpperCase()}`, `Line ${i + 1}: ${r.reason ?? r.status}${out.length ? ` (lines before it were sent: ${out.length}; send the note again to finish: the same lines are not sent twice)` : ''}`, 409, undefined, 'engine');
    out.push(r.body);
  }
  return { no, stage: 'recorded', movements: out, note: 'Goods out in the engine, quantity only; a perpetual book also posts the cost (E17).' };
}
