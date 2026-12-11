// Sales: the customer agreement (Q-07 revised), the posting setup (Sales' accounting layer), number series, sales
// orders, invoices (drafts here, Q-27), document party and terms (note 004). SQL on schema `sales` only.
// The use cases that also touch Core, R&P and Inventory are in ../app/usecases.ts.
import { type Ctx, dbPaise, money, newId, refuse, taxOf } from '../kernel';

// ------------------------------------------------------------------ agreement, posting setup, series
export async function putAgreement(x: Ctx, partyId: string, a: { creditDays: number; creditLimit?: number | null; currency?: string }) {
  await x.c.query(
    `INSERT INTO sales.customer_agreement (company_id, party_id, credit_days, credit_limit, currency_code, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$6)
     ON CONFLICT (company_id, party_id) DO UPDATE SET credit_days = EXCLUDED.credit_days, credit_limit = EXCLUDED.credit_limit, currency_code = EXCLUDED.currency_code,
       updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [x.companyId, partyId, a.creditDays, a.creditLimit === null || a.creditLimit === undefined ? null : money(Math.round(a.creditLimit * 100)), a.currency ?? 'INR', x.user]);
  return getAgreement(x, partyId);
}

export async function getAgreement(x: Ctx, partyId: string) {
  const { rows } = await x.c.query(`SELECT * FROM sales.customer_agreement WHERE company_id = $1 AND party_id = $2`, [x.companyId, partyId]);
  if (!rows[0]) return null;
  return { partyId, creditDays: rows[0].credit_days as number, creditLimitPaise: rows[0].credit_limit === null ? null : dbPaise(rows[0].credit_limit), creditLimit: rows[0].credit_limit === null ? null : money(dbPaise(rows[0].credit_limit)), currency: rows[0].currency_code as string };
}

export async function putPostingSetup(x: Ctx, s: { cgstAccountId?: string | null; sgstAccountId?: string | null; igstAccountId?: string | null }) {
  await x.c.query(
    `INSERT INTO sales.posting_setup (company_id, cgst_account_id, sgst_account_id, igst_account_id, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$5)
     ON CONFLICT (company_id) DO UPDATE SET cgst_account_id = EXCLUDED.cgst_account_id, sgst_account_id = EXCLUDED.sgst_account_id, igst_account_id = EXCLUDED.igst_account_id,
       updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [x.companyId, s.cgstAccountId ?? null, s.sgstAccountId ?? null, s.igstAccountId ?? null, x.user]);
  return getPostingSetup(x);
}

export async function getPostingSetup(x: Ctx) {
  const { rows } = await x.c.query(`SELECT * FROM sales.posting_setup WHERE company_id = $1`, [x.companyId]);
  return { cgstAccountId: (rows[0]?.cgst_account_id as string) ?? null, sgstAccountId: (rows[0]?.sgst_account_id as string) ?? null, igstAccountId: (rows[0]?.igst_account_id as string) ?? null };
}

export async function putSeries(x: Ctx, s: { docKind: 'invoice' | 'order'; prefix: string; suffix?: string; nextNumber: number; width: number }) {
  await x.c.query(
    `INSERT INTO sales.number_series (company_id, doc_kind, prefix, suffix, next_number, width, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$7)
     ON CONFLICT (company_id, doc_kind) DO UPDATE SET prefix = EXCLUDED.prefix, suffix = EXCLUDED.suffix, next_number = EXCLUDED.next_number, width = EXCLUDED.width,
       updated_at = now(), updated_by = EXCLUDED.updated_by`,
    [x.companyId, s.docKind, s.prefix, s.suffix ?? '', s.nextNumber, s.width, x.user]);
  return { ...s, suffix: s.suffix ?? '', preview: `${s.prefix}${String(s.nextNumber).padStart(s.width, '0')}${s.suffix ?? ''}` };
}

/** The next number of a series (row-locked: two users never get the same number). */
export async function takeNumber(x: Ctx, docKind: 'invoice' | 'order') {
  const { rows } = await x.c.query(
    `UPDATE sales.number_series SET next_number = next_number + 1, updated_at = now(), updated_by = $3 WHERE company_id = $1 AND doc_kind = $2
     RETURNING prefix, suffix, next_number - 1 AS n, width`, [x.companyId, docKind, x.user]);
  if (!rows[0]) throw refuse('NUMBER_REQUIRED', `No ${docKind} number series: give the number`, 400);
  return `${rows[0].prefix}${String(rows[0].n).padStart(rows[0].width, '0')}${rows[0].suffix}`;
}

// ------------------------------------------------------------------ orders
export async function createOrder(x: Ctx, o: { orderNo?: string | null; orderDate: string; partyId: string; narration?: string | null; lines: { itemId: string; qty: number; ratePaise: number; salesAccountId?: string | null }[] }) {
  const id = newId();
  const no = o.orderNo || (await takeNumber(x, 'order'));
  await x.c.query(`INSERT INTO sales.sales_order (company_id, order_id, order_no, order_date, party_id, narration, created_by, updated_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$7)`,
    [x.companyId, id, no, o.orderDate, o.partyId, o.narration ?? null, x.user]);
  let n = 0;
  for (const l of o.lines) {
    await x.c.query(
      `INSERT INTO sales.sales_order_line (company_id, order_line_id, order_id, line_no, item_id, qty, rate, amount, sales_account_id, created_by) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10)`,
      [x.companyId, newId(), id, ++n, l.itemId, l.qty.toFixed(3), money(l.ratePaise), money(Math.round(l.qty * l.ratePaise)), l.salesAccountId ?? null, x.user]);
  }
  return getOrder(x, id);
}

export async function getOrder(x: Ctx, orderId: string) {
  const { rows } = await x.c.query(`SELECT * FROM sales.sales_order WHERE company_id = $1 AND order_id = $2`, [x.companyId, orderId]);
  if (!rows[0]) throw refuse('ORDER_NOT_FOUND', 'No such sales order', 404);
  const o = rows[0];
  const ls = await x.c.query(`SELECT * FROM sales.sales_order_line WHERE order_id = $1 ORDER BY line_no`, [orderId]);
  return {
    orderId, orderNo: o.order_no as string, orderDate: o.order_date as string, partyId: o.party_id as string, status: o.status as string,
    lines: ls.rows.map((l) => ({ orderLineId: l.order_line_id as string, lineNo: l.line_no as number, itemId: l.item_id as string, qty: Number(l.qty), rate: money(dbPaise(l.rate)), amount: money(dbPaise(l.amount)), salesAccountId: l.sales_account_id as string | null })),
  };
}

export async function getOrderLine(x: Ctx, orderLineId: string) {
  const { rows } = await x.c.query(
    `SELECT l.*, o.party_id, o.order_no FROM sales.sales_order_line l JOIN sales.sales_order o ON o.order_id = l.order_id WHERE l.company_id = $1 AND l.order_line_id = $2`,
    [x.companyId, orderLineId]);
  if (!rows[0]) throw refuse('ORDER_LINE_NOT_FOUND', `No order line ${orderLineId}`, 404, 'orderLineId');
  const l = rows[0];
  return { orderLineId, orderId: l.order_id as string, orderNo: l.order_no as string, partyId: l.party_id as string, itemId: l.item_id as string, qty: Number(l.qty) };
}

/** Invoiced quantity per order line, from posted invoices whose lines did not come through a delivery note. */
export async function invoicedByOrderLine(x: Ctx, ids: string[], exceptInvoiceId?: string) {
  if (!ids.length) return new Map<string, number>();
  const { rows } = await x.c.query(
    `SELECT l.order_line_id, sum(l.qty) AS q FROM sales.invoice_line l JOIN sales.invoice i ON i.invoice_id = l.invoice_id
      WHERE l.company_id = $1 AND l.order_line_id = ANY($2::uuid[]) AND l.dn_line_id IS NULL AND i.status = 'posted' AND i.invoice_id IS DISTINCT FROM $3::uuid GROUP BY l.order_line_id`,
    [x.companyId, ids, exceptInvoiceId ?? null]);
  return new Map(rows.map((r) => [r.order_line_id as string, Number(r.q)]));
}

export async function invoicedByDnLine(x: Ctx, ids: string[], exceptInvoiceId?: string) {
  if (!ids.length) return new Map<string, number>();
  const { rows } = await x.c.query(
    `SELECT l.dn_line_id, sum(l.qty) AS q FROM sales.invoice_line l JOIN sales.invoice i ON i.invoice_id = l.invoice_id
      WHERE l.company_id = $1 AND l.dn_line_id = ANY($2::uuid[]) AND i.status = 'posted' AND i.invoice_id IS DISTINCT FROM $3::uuid GROUP BY l.dn_line_id`,
    [x.companyId, ids, exceptInvoiceId ?? null]);
  return new Map(rows.map((r) => [r.dn_line_id as string, Number(r.q)]));
}

// ------------------------------------------------------------------ invoices
export interface InvoiceLineCalc {
  itemId: string; qty: number; ratePaise: number; taxablePaise: number; salesAccountId: string; hsnSac: string | null; gstRate: number;
  cgstPaise: number; sgstPaise: number; igstPaise: number; orderLineId: string | null; dnLineId: string | null;
}
export interface InvoiceDraft {
  invoiceNo: string | null; invoiceDate: string; partyId: string; shipToPartyId: string | null; shipToLocationId: string | null;
  placeOfSupply: string; supply: 'intra' | 'inter'; creditDays: number; dueDate: string; narration: string | null; lines: InvoiceLineCalc[];
  terms: { orderRefs?: string | null; paymentTerms?: string | null; otherRefs?: string | null; deliveryTerms?: string | null; buyersDebitNoteNo?: string | null; buyersDebitNoteDate?: string | null } | null;
}

/** GST from the lines: intra-state → half CGST, half SGST; inter-state → IGST (per line, rounded to the paisa). */
export function computeLines(supply: 'intra' | 'inter', lines: Omit<InvoiceLineCalc, 'taxablePaise' | 'cgstPaise' | 'sgstPaise' | 'igstPaise'>[]): InvoiceLineCalc[] {
  return lines.map((l) => {
    const taxable = Math.round(l.qty * l.ratePaise);
    const half = taxOf(taxable, l.gstRate / 2);
    return { ...l, taxablePaise: taxable, cgstPaise: supply === 'intra' ? half : 0, sgstPaise: supply === 'intra' ? half : 0, igstPaise: supply === 'inter' ? taxOf(taxable, l.gstRate) : 0 };
  });
}

export function totals(lines: InvoiceLineCalc[]) {
  const t = { taxable: 0, cgst: 0, sgst: 0, igst: 0 };
  for (const l of lines) { t.taxable += l.taxablePaise; t.cgst += l.cgstPaise; t.sgst += l.sgstPaise; t.igst += l.igstPaise; }
  return { ...t, grand: t.taxable + t.cgst + t.sgst + t.igst };
}

export async function saveDraft(x: Ctx, d: InvoiceDraft, invoiceId?: string) {
  const t = totals(d.lines);
  const id = invoiceId ?? newId();
  const vals = [x.companyId, id, d.invoiceNo, d.invoiceDate, d.partyId, d.shipToPartyId, d.shipToLocationId, d.placeOfSupply, d.supply, d.creditDays, d.dueDate,
    money(t.taxable), money(t.cgst), money(t.sgst), money(t.igst), money(t.grand), d.narration, x.user];
  if (invoiceId) {
    const cur = await getInvoiceRow(x, invoiceId);
    if (cur.status !== 'draft') throw refuse('INVOICE_POSTED', `A ${cur.status} invoice is not changed`);
    await x.c.query(`DELETE FROM sales.invoice_line WHERE invoice_id = $1`, [invoiceId]); // draft lines only (database refuses otherwise)
    await x.c.query(
      `UPDATE sales.invoice SET invoice_no = $3, invoice_date = $4, party_id = $5, ship_to_party_id = $6, ship_to_location_id = $7, place_of_supply = $8, supply = $9,
         credit_days = $10, due_date = $11, taxable_total = $12, cgst_total = $13, sgst_total = $14, igst_total = $15, grand_total = $16, narration = $17,
         updated_at = now(), updated_by = $18 WHERE company_id = $1 AND invoice_id = $2`, vals);
  } else {
    await x.c.query(
      `INSERT INTO sales.invoice (company_id, invoice_id, invoice_no, invoice_date, party_id, ship_to_party_id, ship_to_location_id, place_of_supply, supply, credit_days, due_date,
         taxable_total, cgst_total, sgst_total, igst_total, grand_total, narration, created_by, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17,$18,$18)`, vals);
  }
  let n = 0;
  for (const l of d.lines) {
    await x.c.query(
      `INSERT INTO sales.invoice_line (company_id, invoice_line_id, invoice_id, line_no, item_id, qty, rate, taxable, sales_account_id, hsn_sac, gst_rate, cgst, sgst, igst, order_line_id, dn_line_id, created_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
      [x.companyId, newId(), id, ++n, l.itemId, l.qty.toFixed(3), money(l.ratePaise), money(l.taxablePaise), l.salesAccountId, l.hsnSac, l.gstRate.toFixed(2),
        money(l.cgstPaise), money(l.sgstPaise), money(l.igstPaise), l.orderLineId, l.dnLineId, x.user]);
  }
  await x.c.query(`DELETE FROM sales.document_terms WHERE invoice_id = $1`, [id]);
  if (d.terms) {
    await x.c.query(
      `INSERT INTO sales.document_terms (company_id, invoice_id, order_refs, payment_terms, other_refs, delivery_terms, buyers_debit_note_no, buyers_debit_note_date, created_by, updated_by)
       VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$9)`,
      [x.companyId, id, d.terms.orderRefs ?? null, d.terms.paymentTerms ?? null, d.terms.otherRefs ?? null, d.terms.deliveryTerms ?? null, d.terms.buyersDebitNoteNo ?? null, d.terms.buyersDebitNoteDate ?? null, x.user]);
  }
  return id;
}

export async function markPosted(x: Ctx, invoiceId: string, p: { invoiceNo: string; entryId: string; openItemId: string | null; movementId: string | null }) {
  await x.c.query(
    `UPDATE sales.invoice SET status = 'posted', invoice_no = $3, journal_entry_id = $4, open_item_id = $5, movement_id = $6, posted_at = now(), posted_by = $7,
       updated_at = now(), updated_by = $7 WHERE company_id = $1 AND invoice_id = $2 AND status = 'draft'`,
    [x.companyId, invoiceId, p.invoiceNo, p.entryId, p.openItemId, p.movementId, x.user]);
}

export async function writeDocumentParty(x: Ctx, invoiceId: string, s: {
  billTo: { partyId: string; name: string; address: string[]; state: string | null; postalCode: string | null; gstin: string | null };
  shipTo: { partyId: string; locationId: string; name: string; address: string[]; state: string | null; postalCode: string | null; gstin: string | null } | null; placeOfSupply: string;
}) {
  await x.c.query(
    `INSERT INTO sales.document_party (company_id, invoice_id, bill_to_party_id, bill_to_name, bill_to_address, bill_to_state, bill_to_postal_code, bill_to_gstin,
       ship_to_party_id, ship_to_location_id, ship_to_name, ship_to_address, ship_to_state, ship_to_postal_code, ship_to_gstin, place_of_supply, created_by)
     VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
    [x.companyId, invoiceId, s.billTo.partyId, s.billTo.name, s.billTo.address, s.billTo.state, s.billTo.postalCode, s.billTo.gstin,
      s.shipTo?.partyId ?? null, s.shipTo?.locationId ?? null, s.shipTo?.name ?? null, s.shipTo?.address ?? null, s.shipTo?.state ?? null, s.shipTo?.postalCode ?? null, s.shipTo?.gstin ?? null,
      s.placeOfSupply, x.user]);
}

export async function markCancelled(x: Ctx, invoiceId: string, c: { reversalEntryId: string; reason: string }) {
  await x.c.query(
    `UPDATE sales.invoice SET status = 'cancelled', reversal_entry_id = $3, cancelled_at = now(), cancelled_by = $4, cancel_reason = $5, updated_at = now(), updated_by = $4
      WHERE company_id = $1 AND invoice_id = $2 AND status = 'posted'`, [x.companyId, invoiceId, c.reversalEntryId, x.user, c.reason]);
}

export async function discard(x: Ctx, invoiceId: string) {
  const cur = await getInvoiceRow(x, invoiceId);
  if (cur.status !== 'draft') throw refuse('INVOICE_POSTED', `Only a draft is discarded (this one is ${cur.status}); cancel a posted invoice`);
  await x.c.query(`UPDATE sales.invoice SET status = 'discarded', updated_at = now(), updated_by = $3 WHERE company_id = $1 AND invoice_id = $2`, [x.companyId, invoiceId, x.user]);
}

async function getInvoiceRow(x: Ctx, invoiceId: string) {
  const { rows } = await x.c.query(`SELECT * FROM sales.invoice WHERE company_id = $1 AND invoice_id = $2`, [x.companyId, invoiceId]);
  if (!rows[0]) throw refuse('INVOICE_NOT_FOUND', 'No such invoice', 404);
  return rows[0];
}

/** The invoice as stored (draft or posted), with its lines in paise for the use cases. */
export async function loadDraft(x: Ctx, invoiceId: string): Promise<InvoiceDraft & { status: string; invoiceId: string }> {
  const i = await getInvoiceRow(x, invoiceId);
  const ls = await x.c.query(`SELECT * FROM sales.invoice_line WHERE invoice_id = $1 ORDER BY line_no`, [invoiceId]);
  const t = await x.c.query(`SELECT * FROM sales.document_terms WHERE invoice_id = $1`, [invoiceId]);
  return {
    invoiceId, status: i.status, invoiceNo: i.invoice_no, invoiceDate: i.invoice_date, partyId: i.party_id, shipToPartyId: i.ship_to_party_id, shipToLocationId: i.ship_to_location_id,
    placeOfSupply: i.place_of_supply, supply: i.supply, creditDays: i.credit_days, dueDate: i.due_date, narration: i.narration,
    lines: ls.rows.map((l) => ({
      itemId: l.item_id, qty: Number(l.qty), ratePaise: dbPaise(l.rate), taxablePaise: dbPaise(l.taxable), salesAccountId: l.sales_account_id, hsnSac: l.hsn_sac, gstRate: Number(l.gst_rate),
      cgstPaise: dbPaise(l.cgst), sgstPaise: dbPaise(l.sgst), igstPaise: dbPaise(l.igst), orderLineId: l.order_line_id, dnLineId: l.dn_line_id,
    })),
    terms: t.rows[0] ? { orderRefs: t.rows[0].order_refs, paymentTerms: t.rows[0].payment_terms, otherRefs: t.rows[0].other_refs, deliveryTerms: t.rows[0].delivery_terms, buyersDebitNoteNo: t.rows[0].buyers_debit_note_no, buyersDebitNoteDate: t.rows[0].buyers_debit_note_date } : null,
  };
}

export async function getInvoice(x: Ctx, invoiceId: string) {
  const i = await getInvoiceRow(x, invoiceId);
  const d = await loadDraft(x, invoiceId);
  const p = await x.c.query(`SELECT * FROM sales.document_party WHERE invoice_id = $1`, [invoiceId]);
  const dp = p.rows[0];
  return {
    invoiceId, invoiceNo: i.invoice_no as string | null, invoiceDate: i.invoice_date as string, partyId: i.party_id as string, status: i.status as string,
    placeOfSupply: i.place_of_supply as string, supply: i.supply as string, creditDays: i.credit_days as number, dueDate: i.due_date as string,
    taxableTotal: money(dbPaise(i.taxable_total)), cgstTotal: money(dbPaise(i.cgst_total)), sgstTotal: money(dbPaise(i.sgst_total)), igstTotal: money(dbPaise(i.igst_total)),
    grandTotal: money(dbPaise(i.grand_total)), currency: i.currency_code as string, narration: i.narration as string | null,
    entryId: i.journal_entry_id as string | null, openItemId: i.open_item_id as string | null, movementId: i.movement_id as string | null, reversalEntryId: i.reversal_entry_id as string | null,
    postedAt: i.posted_at, postedBy: i.posted_by as string | null, cancelledAt: i.cancelled_at, cancelReason: i.cancel_reason as string | null, createdBy: i.created_by as string,
    shipTo: i.ship_to_party_id ? { partyId: i.ship_to_party_id as string, locationId: i.ship_to_location_id as string } : null,
    lines: d.lines.map((l, k) => ({
      lineNo: k + 1, itemId: l.itemId, qty: l.qty, rate: money(l.ratePaise), taxable: money(l.taxablePaise), salesAccountId: l.salesAccountId, hsnSac: l.hsnSac, gstRate: l.gstRate,
      cgst: money(l.cgstPaise), sgst: money(l.sgstPaise), igst: money(l.igstPaise), orderLineId: l.orderLineId, deliveryNoteLineId: l.dnLineId,
    })),
    terms: d.terms,
    documentParty: dp ? {
      billTo: { partyId: dp.bill_to_party_id, name: dp.bill_to_name, address: dp.bill_to_address, state: dp.bill_to_state, postalCode: dp.bill_to_postal_code, gstin: dp.bill_to_gstin },
      shipTo: dp.ship_to_party_id ? { partyId: dp.ship_to_party_id, locationId: dp.ship_to_location_id, name: dp.ship_to_name, address: dp.ship_to_address, state: dp.ship_to_state, postalCode: dp.ship_to_postal_code, gstin: dp.ship_to_gstin } : null,
      placeOfSupply: dp.place_of_supply,
    } : null,
  };
}

export async function listInvoices(x: Ctx, status?: string) {
  const { rows } = await x.c.query(
    `SELECT invoice_id FROM sales.invoice WHERE company_id = $1 AND ($2::text IS NULL OR status = $2) ORDER BY invoice_date, created_at`, [x.companyId, status ?? null]);
  return Promise.all(rows.map((r) => getInvoice(x, r.invoice_id)));
}
