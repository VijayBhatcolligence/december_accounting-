// ENGINE · the Accounting Engine's common form v0.1 (Aryan, 4 December 2026): the entry our app sends on Approve.
// One write door (POST /accounting-core/entries): the header, the facts the posting rule read, the lines it made, and
// app_extras (everything else the screen holds, under its future owner). Our ids are mapped to the engine's and to
// Parties and Contacts' through tally.engine_link; an id with no link is sent as "<not linked: …>", never guessed.
// Not yet from the engine: the rule read (GET /accounting-core/rules/{event_type}) and the TypeScript SDK. Until then the
// lines are the ones our app posted (the same four Tally posts), and rule_version is 1, the engine's invoice_approved v1.
// The key names inside `lines` and `app_extras` are ours until we see common-form.md.
import { APPROVALS, WORKSPACE as WS } from '../../config';
import { insert, type Tx } from '../../db/pool';
import { AppError, forbidden, notFound } from '../../shared/errors';
import { requireCompany } from '../company/company.service';
import { getCustomer } from '../parties/parties.service';
import { readDetail } from '../vouchers/document_detail';
import { randomUUID } from 'node:crypto';

export const SOURCE_APP = 'tally_maker';
export const ENGINE_EVENT = 'engine.entry.invoice_approved'; // our outbox event type for the built entry
const money = (n: number) => (Math.round(n * 100) / 100).toFixed(2);
const KINDS = ['book', 'own_party', 'counterparty', 'account', 'user'] as const;
export type LinkKind = (typeof KINDS)[number];

export async function listLinks(c: Tx) {
  return (await c.query('SELECT kind, local_id, engine_id, linked_at FROM tally.engine_link WHERE workspace_id = $1 ORDER BY kind, local_id', [WS])).rows;
}

export async function setLink(c: Tx, user: { role: string }, kind: string, localId: string, engineId: string) {
  // A link decides whose books and which party an approved entry names: the Accounts Manager sets it, not the maker.
  if (user.role !== 'checker') throw forbidden('Only the Accounts Manager links our ids to the engine');
  if (!(KINDS as readonly string[]).includes(kind)) throw new AppError('KIND_NOT_VALID', `Kind is one of ${KINDS.join(', ')}`, 400, 'kind');
  if (!localId?.trim() || !engineId?.trim()) throw new AppError('MISSING_REQUIRED_DETAILS', 'Give our id and the engine id', 400);
  await c.query(
    `INSERT INTO tally.engine_link (workspace_id, kind, local_id, engine_id) VALUES ($1, $2, $3, $4)
     ON CONFLICT (workspace_id, kind, local_id) DO UPDATE SET engine_id = EXCLUDED.engine_id, linked_at = now()`,
    [WS, kind, localId.trim(), engineId.trim()],
  );
  return listLinks(c);
}

async function linker(c: Tx) {
  const m = new Map<string, string>();
  for (const r of await listLinks(c)) m.set(`${r.kind}:${r.local_id}`, r.engine_id);
  return (kind: LinkKind, localId: string, what: string) => m.get(`${kind}:${localId}`) ?? `<not linked: ${what}>`;
}

/** The v0.1 entry for one sales invoice, built from what our app holds. Draft or waiting: what Approve would send. */
export async function buildSalesEntry(c: Tx, id: string) {
  const co = await requireCompany(c);
  const link = await linker(c);
  const inv = (await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2', [WS, id])).rows[0];
  if (!inv) throw notFound('Sales voucher');
  if (inv.document_type !== 'invoice') throw new AppError('NOT_IN_FORM_YET', 'Only the sales invoice (Event 001) has an engine form so far', 409);
  const lines = (await c.query(
    `SELECT l.side, l.amount, l.debtor_account_id, l.ledger_account_code, l.inventory_item_code, l.quantity, a.display_name, a.account_type,
            i.display_name AS item, x.unit_code, x.rate, x.discount, x.hsn_sac, x.gst_rate, x.godown_name, x.batch_name
       FROM fin.sales_invoice_line l
       LEFT JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
       LEFT JOIN tally.stock_item i ON i.workspace_id = l.workspace_id AND i.item_code = l.inventory_item_code
       LEFT JOIN fin.sales_invoice_line_detail x ON x.sales_invoice_line_id = l.sales_invoice_line_id
      WHERE l.workspace_id = $1 AND l.sales_invoice_id = $2 ORDER BY l.line_no`,
    [WS, id],
  )).rows;
  const users = (await c.query('SELECT contact_id, user_code, display_name FROM tally.app_user WHERE workspace_id = $1', [WS])).rows;
  // made_by / approved_by are the app's users (the engine's example: accounts.executive); a P&C person id once linked.
  const userId = (contactId: string | null) => {
    const u = users.find((x) => x.contact_id === contactId);
    if (!u) return null;
    return link('user', u.user_code, '').startsWith('<') ? String(u.display_name).toLowerCase().replace(/\s+/g, '.') : link('user', u.user_code, '');
  };
  const party = await getCustomer(c, inv.debtor_account_id);
  const detail = await readDetail(c, 'sales_invoice', id);
  const refs = (await c.query(`SELECT ref_type, ref_no FROM tally.document_reference WHERE workspace_id = $1 AND from_type = 'sales_invoice' AND from_id = $2 ORDER BY recorded_at`, [WS, id])).rows;

  const placeOfSupply = (detail?.place_of_supply_gst_code as string | null) ?? party.stateGstCode; // as copied at issue
  const counterparty = link('counterparty', inv.debtor_account_id, `${party.name}'s P&C party id`);
  const sum = (t: string) => lines.filter((l) => l.account_type === t).reduce((a, l) => a + Number(l.amount), 0);
  const cgst = sum('output_cgst'), sgst = sum('output_sgst'), igst = sum('output_igst');
  const dr = lines.find((l) => l.debtor_account_id);
  const total = Number(dr?.amount ?? 0);
  // Income lines: the items' sales ledger, and ledger lines typed below the items (Event 002: Service Income – Installation)
  const salesLines = lines.filter((l) => l.side === 'Cr' && !l.debtor_account_id && !['output_cgst', 'output_sgst', 'output_igst'].includes(l.account_type));
  const itemLines = salesLines.filter((l) => l.inventory_item_code);
  const taxable = salesLines.reduce((a, l) => a + Number(l.amount), 0);

  // One line per sales ledger (Tally prints one Cr per ledger), then the tax heads; a zero tax head gets no line.
  const bySales = new Map<string, { name: string; amount: number }>();
  for (const l of salesLines) {
    const x = bySales.get(l.ledger_account_code) ?? { name: l.display_name, amount: 0 };
    x.amount += Number(l.amount);
    bySales.set(l.ledger_account_code, x);
  }
  const account = (code: string, name: string) => { const e = link('account', code, ''); return e.startsWith('<') ? name : e; };
  const out: Record<string, unknown>[] = [
    {
      account: account('trade_receivables', 'Trade Receivables'), side: 'debit', amount: money(total), subledger_party_id: counterparty, counterparty_id: counterparty,
      bill: { reference: inv.invoice_no, invoice_date: inv.invoice_date, due_date: inv.due_date },
    },
    ...[...bySales].map(([code, x]) => ({ account: account(code, x.name), side: 'credit', amount: money(x.amount), counterparty_id: counterparty })),
  ];
  for (const t of ['output_cgst', 'output_sgst', 'output_igst']) {
    const l = lines.find((x) => x.account_type === t);
    if (l && sum(t) > 0) out.push({ account: account(l.ledger_account_code, l.display_name), side: 'credit', amount: money(sum(t)) });
  }

  return {
    book_id: link('book', co.bookId, `the engine book of ${co.name}`),
    entry_date: inv.posting_date,
    source_app: SOURCE_APP,
    source_key: inv.original_sales_invoice_id, // the record's UUID: an alteration (Tally Alter) keeps it; revision_no says which version
    source_doc_type: 'sales_invoice',
    source_doc_no: inv.invoice_no,
    source_refs: refs.map((r) => ({ type: r.ref_type, no: r.ref_no })),
    event_type: 'invoice_approved',
    rule_version: 1,
    made_by: userId(inv.submitted_by_contact_id),
    approved_by: APPROVALS ? userId(inv.decided_by_contact_id) : null, // Tally has no approval step; with approvals off (the default, as Tally) nobody approves
    facts: {
      invoice_no: inv.invoice_no,
      own_gstin: co.branch?.gstin ?? null,
      invoice_date: inv.invoice_date,
      due_date: inv.due_date,
      counterparty_id: counterparty,
      place_of_supply: placeOfSupply,
      tax_type: placeOfSupply === co.branch?.stateGstCode ? 'cgst_sgst' : 'igst', // same state or not, as the tax was worked out (zero-rated too)
      taxable_value: money(taxable),
      cgst: money(cgst),
      sgst: money(sgst),
      igst: money(igst),
      total: money(total),
    },
    lines: out,
    app_extras: {
      sales: {
        items: itemLines.map((l) => ({
          item: l.item, hsn: l.hsn_sac, quantity: String(Number(l.quantity)), unit: l.unit_code, rate: money(Number(l.rate)), discount: money(Number(l.discount ?? 0)), amount: money(Number(l.amount)),
          gst_rate: { cgst: String(Number(l.gst_rate) / 2), sgst: String(Number(l.gst_rate) / 2), igst: String(Number(l.gst_rate)) },
          godown: l.godown_name, batch: l.batch_name,
        })),
        ...(salesLines.length > itemLines.length ? {
          ledger_lines: salesLines.filter((l) => !l.inventory_item_code).map((l) => ({
            ledger: l.display_name, sac: l.hsn_sac, amount: money(Number(l.amount)),
            gst_rate: { cgst: String(Number(l.gst_rate) / 2), sgst: String(Number(l.gst_rate) / 2), igst: String(Number(l.gst_rate)) },
          })),
        } : {}),
        credit_period: `${party.creditDays} Days`,
      },
      app: {
        voucher_type: detail?.tally_voucher_type ?? 'Sales',
        sales_ledger_picked: [...new Set(itemLines.map((l) => l.display_name))].join(', '),
        nature_of_transaction: detail?.nature_of_transaction ?? null,
        narration: inv.narration ?? '',
        revision_no: Number(inv.revision_no), // 0 = as first approved; 1, 2 … = Tally alterations after posting
      },
    },
  };
}

/** On Approve: the entry is built and put in our outbox, in the same transaction as the posting. Sending it is next. */
export async function queueSalesEntry(c: Tx, id: string) {
  const form = await buildSalesEntry(c, id);
  await insert(c, 'fin.outbox', { event_id: randomUUID(), workspace_id: WS, event_type: ENGINE_EVENT, aggregate_type: 'sales_invoice', aggregate_id: id, payload: JSON.stringify(form), occurred_at: new Date() });
  return form;
}

// The outbox keeps the entry as jsonb, which sorts keys; read back, it is put in the form's own order again.
const ORDER = ['book_id', 'entry_date', 'source_app', 'source_key', 'source_doc_type', 'source_doc_no', 'source_refs', 'event_type', 'rule_version', 'made_by', 'approved_by', 'facts', 'lines', 'app_extras',
  'invoice_no', 'own_gstin', 'invoice_date', 'due_date', 'counterparty_id', 'place_of_supply', 'tax_type', 'taxable_value', 'cgst', 'sgst', 'igst', 'total',
  'account', 'side', 'amount', 'subledger_party_id', 'bill', 'reference', 'sales', 'app', 'items', 'credit_period', 'item', 'hsn', 'quantity', 'unit', 'rate', 'discount', 'gst_rate', 'godown', 'batch', 'ledger_lines', 'ledger', 'sac',
  'voucher_type', 'sales_ledger_picked', 'nature_of_transaction', 'narration', 'revision_no', 'cancelled_on', 'reason'];
function inOrder(v: unknown): unknown {
  if (Array.isArray(v)) return v.map(inOrder);
  if (!v || typeof v !== 'object') return v;
  const rank = (k: string) => (ORDER.includes(k) ? ORDER.indexOf(k) : ORDER.length);
  return Object.fromEntries(Object.entries(v).sort(([a], [b]) => rank(a) - rank(b)).map(([k, x]) => [k, inOrder(x)]));
}

/** What was queued on Approve, or (not approved yet) what Approve would send. */
export async function readSalesEntry(c: Tx, id: string) {
  const q = (await c.query(
    'SELECT payload, occurred_at, published_at FROM fin.outbox WHERE workspace_id = $1 AND aggregate_id = $2 AND event_type = $3 ORDER BY occurred_at DESC LIMIT 1',
    [WS, id, ENGINE_EVENT],
  )).rows[0];
  const cancel = (await c.query('SELECT payload FROM fin.outbox WHERE workspace_id = $1 AND aggregate_id = $2 AND event_type = $3 ORDER BY occurred_at DESC LIMIT 1', [WS, id, ENGINE_CANCEL])).rows[0];
  if (q) return { status: q.published_at ? 'sent' : 'queued', queuedAt: q.occurred_at, entry: inOrder(q.payload), cancel: cancel?.payload ?? null };
  const stage = (await c.query('SELECT stage FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2', [WS, id])).rows[0]?.stage;
  // A voucher approved before this was built has no queued entry: it is built now, from the same record.
  const status = stage === 'posted' ? 'approved before the engine form was built: not queued, shown as it would be' : 'not approved yet: what Approve would send';
  return { status, queuedAt: null, entry: await buildSalesEntry(c, id) };
}

export const ENGINE_CANCEL = 'engine.entry.invoice_cancelled';
/** Tally's Cancel (X) of a posted invoice → the engine's reversal (Aryan, 4 Dec): POST /accounting-core/entries/{journal_entry_id}/reverse
 *  with { reason, made_by, approved_by, on } (`on` optional: defaults to the original date). The engine's journal_entry_id is the
 *  one it answered when the entry was posted; until we send entries, `source_key` says which one. Delete (D) is the same reversal. */
export async function queueSalesCancel(c: Tx, id: string) {
  const inv = (await c.query('SELECT * FROM fin.sales_invoice WHERE workspace_id = $1 AND sales_invoice_id = $2', [WS, id])).rows[0];
  const users = (await c.query('SELECT contact_id, display_name FROM tally.app_user WHERE workspace_id = $1', [WS])).rows;
  const by = users.find((u) => u.contact_id === inv.cancelled_by_contact_id);
  const payload = {
    reverse: { journal_entry_id: '<the engine id answered when this entry was posted>', source_key: inv.original_sales_invoice_id, source_doc_no: inv.invoice_no },
    body: {
      reason: inv.cancel_reason,
      made_by: APPROVALS ? (by ? String(by.display_name).toLowerCase().replace(/\s+/g, '.') : null) : 'accounts.executive',
      approved_by: APPROVALS && by ? String(by.display_name).toLowerCase().replace(/\s+/g, '.') : null, // Tally has no approval step
    },
  };
  await insert(c, 'fin.outbox', { event_id: randomUUID(), workspace_id: WS, event_type: ENGINE_CANCEL, aggregate_type: 'sales_invoice', aggregate_id: id, payload: JSON.stringify(payload), occurred_at: new Date() });
  return payload;
}
