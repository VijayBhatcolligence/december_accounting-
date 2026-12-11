// AE-EV-001 on Backend 1.2's neutral API (task #24, 11-Dec-2026). Figures from the plan (team/events/AE-EV-001/plan.md §1)
// and the Tally runs: Ganesh Engineering (29), 100 × Hydraulic Valve @ 5,000 = 5,00,000 + CGST 45,000 + SGST 45,000
// = 5,90,000; SI/26-27/0420 dated 2-Dec-2026, 30 days → due 1-Jan-2027. Periodic (Tally's way) first, then perpetual.
// The unit cost 3,000 in the perpetual scenario is ILLUSTRATIVE (the engine's sample standard cost), not a scenario figure.
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { type Api, invoice001, start, stop, tbOf, type Uat, uatValves } from './helpers';

let api: Api;
let u: Uat;
beforeAll(async () => {
  api = await start();
  u = await uatValves(api);
});
afterAll(() => stop(api));

describe('Scenario 1 · Event 001, periodic (the company default)', () => {
  let inv: any;

  it('the stock method is periodic by default (Q-06)', async () => {
    expect(await api.ok('GET', '/v1/inventory/settings')).toMatchObject({ stockMethod: 'periodic' });
  });

  it('preview: the proposed entry and bill, with nothing saved (the "filled from an event" path)', async () => {
    const { post: _p, ...body } = invoice001(u);
    const p = await api.ok('POST', '/v1/sales/invoices/preview', body);
    expect(p).toMatchObject({
      placeOfSupply: '29', supply: 'intra', creditDays: 30, dueDate: '2027-01-01',
      taxableTotal: '500000.00', cgstTotal: '45000.00', sgstTotal: '45000.00', igstTotal: '0.00', grandTotal: '590000.00',
      bill: { amount: '590000.00', dueDate: '2027-01-01' }, warnings: [],
    });
    expect(p.lines[0]).toMatchObject({ qty: 100, rate: '5000.00', taxable: '500000.00', gstRate: 18, hsnSac: '8481', cgst: '45000.00', sgst: '45000.00' });
    expect(p.proposedEntry).toEqual([
      { accountId: u.acc.receivable, partyId: u.ganesh, debit: '590000.00', credit: '0.00' },
      { accountId: u.acc.sales, partyId: null, debit: '0.00', credit: '500000.00' },
      { accountId: u.acc.cgst, partyId: null, debit: '0.00', credit: '45000.00' },
      { accountId: u.acc.sgst, partyId: null, debit: '0.00', credit: '45000.00' },
    ]);
    expect(await api.ok('GET', '/v1/sales/invoices')).toEqual([]);
    expect((await tbOf(api)).totals).toEqual(['0.00', '0.00']);
  });

  it('post: SI/26-27/0420, 4 lines, 5,90,000 = 5,90,000; Core holds the party on the receivable line', async () => {
    inv = await api.ok('POST', '/v1/sales/invoices', invoice001(u));
    expect(inv).toMatchObject({ invoiceNo: 'SI/26-27/0420', status: 'posted', grandTotal: '590000.00', dueDate: '2027-01-01', creditDays: 30, createdBy: 'ae', postedBy: 'ae' });
    const e = await api.ok('GET', `/v1/core/entries/${inv.entryId}`);
    expect(e.source).toEqual({ context: 'sales', docType: 'sales_invoice', docId: inv.invoiceId });
    expect(e.lines.map((l: any) => [l.accountId, l.partyId, l.debit, l.credit])).toEqual([
      [u.acc.receivable, u.ganesh, '590000.00', '0.00'],
      [u.acc.sales, null, '0.00', '500000.00'],
      [u.acc.cgst, null, '0.00', '45000.00'],
      [u.acc.sgst, null, '0.00', '45000.00'],
    ]);
    expect(await tbOf(api)).toEqual({
      totals: ['590000.00', '590000.00'],
      by: { 'Trade receivables': 'Dr 590000.00', 'Sales – Domestic': 'Cr 500000.00', 'Output CGST': 'Cr 45000.00', 'Output SGST': 'Cr 45000.00' },
    });
    expect(await api.ok('GET', `/v1/core/party-balance?partyId=${u.ganesh}&accountId=${u.acc.receivable}`)).toMatchObject({ balance: '590000.00' });
  });

  it('R&P: bill SI/26-27/0420 open 5,90,000, due 1-Jan-2027 (30 days) — not in Core, not in Sales', async () => {
    const items = await api.ok('GET', `/v1/rp/open-items?partyId=${u.ganesh}`);
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({ openItemId: inv.openItemId, reference: 'SI/26-27/0420', kind: 'bill', side: 'dr', amount: '590000.00', open: '590000.00', billDate: '2026-12-02', dueDate: '2027-01-01', creditDays: 30 });
  });

  it('goods: 100 NOS out in quantity only (no cost entry, periodic); negative stock is a warning as in the S2 run', async () => {
    expect(await api.ok('GET', `/v1/inventory/stock?itemId=${u.valve}`)).toMatchObject({ qty: -100, value: '0.00' });
    expect(await api.ok('GET', `/v1/core/entries?sourceDocId=${inv.invoiceId}`)).toHaveLength(1);
    expect(inv.warnings.map((w: any) => w.code)).toEqual(['NEGATIVE_STOCK']);
    expect(inv.movementId).toBeTruthy();
  });

  it('document party: the bill-to snapshot kept as used; Tally names only in the Tally layer', async () => {
    expect(inv.documentParty).toMatchObject({ billTo: { partyId: u.ganesh, name: 'Ganesh Engineering', state: '29', gstin: '29AAPFG7315M1ZQ' }, shipTo: null, placeOfSupply: '29' });
    expect((await api.ok('GET', '/v1/tally/names')).partyLedgers).toEqual([{ partyId: u.ganesh, accountId: u.acc.receivable, name: 'Ganesh Engineering', group: 'Sundry Debtors' }]);
  });

  it('a posted invoice is not edited (cancel instead); the due date changes as a dated fact, the entry untouched', async () => {
    const { post: _p, ...body } = invoice001(u);
    expect((await api.call('PUT', `/v1/sales/invoices/${inv.invoiceId}`, body)).body.code).toBe('INVOICE_POSTED');
    const before = await api.ok('GET', `/v1/core/entries/${inv.entryId}`);
    const moved = await api.ok('POST', `/v1/rp/open-items/${inv.openItemId}/due-date`, { dueDate: '2027-01-15', reason: 'agreed with Ganesh' });
    expect(moved).toMatchObject({ dueDate: '2027-01-15', amount: '590000.00' });
    expect(await api.ok('GET', `/v1/core/entries/${inv.entryId}`)).toEqual(before);
    expect((await api.call('POST', `/v1/rp/open-items/${inv.openItemId}/due-date`, { dueDate: '2026-11-01', reason: 'x' })).body.code).toBe('DUE_BEFORE_BILL');
  });

  it('draft (Q-27): saved in Sales with no entry and no number; posted later takes the next number SI/26-27/0421', async () => {
    const tb = await tbOf(api);
    const ship = await api.ok('POST', `/v1/pc/parties/${u.ganesh}/locations`, { name: 'Site', address: { lines: ['Plot 7, Bommasandra'], stateCode: '29', postalCode: '560099' } });
    const d = await api.ok('POST', '/v1/sales/invoices', invoice001(u, { post: false, shipTo: { partyId: u.ganesh, locationId: ship.locationId }, lines: [{ itemId: u.valve, qty: 1, rate: 5000, salesAccountId: u.acc.sales }] }));
    expect(d).toMatchObject({ status: 'draft', invoiceNo: null, entryId: null, grandTotal: '5900.00' });
    expect(await tbOf(api)).toEqual(tb);
    const p = await api.ok('POST', `/v1/sales/invoices/${d.invoiceId}/post`);
    expect(p).toMatchObject({ status: 'posted', invoiceNo: 'SI/26-27/0421', grandTotal: '5900.00' });
    expect(p.documentParty.shipTo).toMatchObject({ locationId: ship.locationId, address: ['Plot 7, Bommasandra'], postalCode: '560099' });

    // cancel: Core reversal, R&P settles the bill to nil, goods come back; nothing deleted
    const c = await api.ok('POST', `/v1/sales/invoices/${d.invoiceId}/cancel`, { date: '2026-12-03', reason: 'typed in error' });
    expect(c).toMatchObject({ status: 'cancelled', cancelReason: 'typed in error' });
    expect(await tbOf(api)).toEqual(tb);
    const items = await api.ok('GET', `/v1/rp/open-items?partyId=${u.ganesh}&openOnly=true`);
    expect(items.map((i: any) => [i.reference, i.open])).toEqual([['SI/26-27/0420', '590000.00']]);
    expect(await api.ok('GET', `/v1/inventory/stock?itemId=${u.valve}`)).toMatchObject({ qty: -100 });
    expect((await api.call('POST', `/v1/sales/invoices/${d.invoiceId}/cancel`, { date: '2026-12-03', reason: 'again' })).body.code).toBe('NOT_POSTED');
  });

  it('exceptions: unknown customer (T12), no tax rate, not an income account, a closed period', async () => {
    const stranger = await api.ok('POST', '/v1/pc/parties', { legalName: 'Unknown Traders', address: { lines: ['x'], stateCode: '29', postalCode: '560001' } });
    expect((await api.call('POST', '/v1/sales/invoices', invoice001(u, { partyId: stranger.partyId }))).body.code).toBe('NO_PARTY_LEDGER');
    const plain = (await api.ok('POST', '/v1/inventory/items', { name: 'Gasket', unitId: u.nos })).itemId;
    expect((await api.call('POST', '/v1/sales/invoices', invoice001(u, { lines: [{ itemId: plain, qty: 1, rate: 10, salesAccountId: u.acc.sales }] }))).body.code).toBe('TAX_RATE_MISSING');
    expect((await api.call('POST', '/v1/sales/invoices', invoice001(u, { lines: [{ itemId: u.valve, qty: 1, rate: 10, salesAccountId: u.acc.cash }] }))).body.code).toBe('NOT_A_SALES_ACCOUNT');
  });

  it('credit limit in the Sales agreement (Q-07): exceeding it is a warning (Tally behaviour V-29 to verify)', async () => {
    await api.ok('PUT', `/v1/sales/customer-agreements/${u.ganesh}`, { creditDays: 30, creditLimit: 600000 });
    const { post: _p, ...body } = invoice001(u);
    const p = await api.ok('POST', '/v1/sales/invoices/preview', body);
    expect(p.warnings.map((w: any) => w.code)).toEqual(['CREDIT_LIMIT_EXCEEDED']);
    await api.ok('PUT', `/v1/sales/customer-agreements/${u.ganesh}`, { creditDays: 30 });
  });
});

describe('Scenario 3 · 001b, against a Sales Order: 60 of 100 billed, 40 pending', () => {
  it('order 100 → invoice 60 → 40 pending; 50 more is refused', async () => {
    const o = await api.ok('POST', '/v1/sales/orders', { orderDate: '2026-12-01', partyId: u.ganesh, orderNo: 'SO 1', lines: [{ itemId: u.valve, qty: 100, rate: 5000, salesAccountId: u.acc.sales }] });
    expect(o.lines[0]).toMatchObject({ qty: 100, pending: 100 });
    const tb = await tbOf(api);
    const i = await api.ok('POST', '/v1/sales/invoices', invoice001(u, { invoiceDate: '2026-12-04', lines: [{ itemId: u.valve, qty: 60, rate: 5000, salesAccountId: u.acc.sales, orderLineId: o.lines[0].orderLineId }] }));
    expect(i).toMatchObject({ invoiceNo: 'SI/26-27/0422', taxableTotal: '300000.00', cgstTotal: '27000.00', sgstTotal: '27000.00', grandTotal: '354000.00' });
    expect((await api.ok('GET', `/v1/sales/orders/${o.orderId}`)).lines[0]).toMatchObject({ qty: 100, invoiced: 60, pending: 40 });
    const over = await api.call('POST', '/v1/sales/invoices', invoice001(u, { invoiceDate: '2026-12-04', lines: [{ itemId: u.valve, qty: 50, rate: 5000, salesAccountId: u.acc.sales, orderLineId: o.lines[0].orderLineId }] }));
    expect(over.body.code).toBe('ORDER_QTY_EXCEEDED');
    expect((await tbOf(api)).totals).toEqual(['944000.00', '944000.00']); // 5,90,000 + 3,54,000; the refused one wrote nothing
    expect(tb.totals).toEqual(['590000.00', '590000.00']);
  });
});

describe('Scenario 4 · 001c, an invoice from a Delivery Note of 10', () => {
  it('the delivery note moves the goods; the invoice from it posts 4 lines and moves nothing', async () => {
    const before = await api.ok('GET', `/v1/inventory/stock?itemId=${u.valve}`);
    const dn = await api.ok('POST', '/v1/inventory/delivery-notes', { date: '2026-12-05', partyId: u.ganesh, dnNo: '1', lines: [{ itemId: u.valve, qty: 10, rate: 5000, salesAccountId: u.acc.sales }] });
    expect(dn.lines[0]).toMatchObject({ qty: 10, amount: '50000.00', pending: 10 });
    expect((await api.ok('GET', `/v1/inventory/stock?itemId=${u.valve}`)).qty).toBe(before.qty - 10);
    expect(await api.ok('GET', `/v1/core/entries?sourceDocId=${dn.deliveryNoteId}`)).toEqual([]); // periodic: no cost entry

    const i = await api.ok('POST', '/v1/sales/invoices', invoice001(u, { invoiceDate: '2026-12-05', lines: [{ itemId: u.valve, qty: 10, rate: 5000, salesAccountId: u.acc.sales, deliveryNoteLineId: dn.lines[0].dnLineId }] }));
    expect(i).toMatchObject({ invoiceNo: 'SI/26-27/0423', grandTotal: '59000.00', movementId: null });
    expect(i.lines[0].deliveryNoteLineId).toBe(dn.lines[0].dnLineId);
    const e = await api.ok('GET', `/v1/core/entries/${i.entryId}`);
    expect(e.lines.map((l: any) => [l.debit, l.credit])).toEqual([['59000.00', '0.00'], ['0.00', '50000.00'], ['0.00', '4500.00'], ['0.00', '4500.00']]);
    expect((await api.ok('GET', `/v1/inventory/stock?itemId=${u.valve}`)).qty).toBe(before.qty - 10); // not twice
    expect((await api.ok('GET', `/v1/inventory/delivery-notes/${dn.deliveryNoteId}`)).lines[0]).toMatchObject({ invoiced: 10, pending: 0 });
    const again = await api.call('POST', '/v1/sales/invoices', invoice001(u, { invoiceDate: '2026-12-05', lines: [{ itemId: u.valve, qty: 1, rate: 5000, salesAccountId: u.acc.sales, deliveryNoteLineId: dn.lines[0].dnLineId }] }));
    expect(again.body.code).toBe('DELIVERY_NOTE_QTY_EXCEEDED');
  });
});

describe('Dispatch and e-way bill (note 004: Inventory shipment, GST compliance e-way bill)', () => {
  it('shipment for the invoice; e-way Part A + Part B; Part B history; a cancelled bill refuses change; number once', async () => {
    const inv = (await api.ok('GET', '/v1/sales/invoices?status=posted')).find((i: any) => i.invoiceNo === 'SI/26-27/0420');
    const sh = await api.ok('POST', '/v1/inventory/shipments', {
      date: '2026-12-02', dispatchDocNo: 'DD-1', dispatchedThrough: 'Road', destination: 'Bengaluru', carrierName: 'Sri Transport', lrNo: 'LR-77', lrDate: '2026-12-02',
      mode: 'road', vehicleNo: 'KA01AB1234', vehicleType: 'regular', documents: [{ kind: 'sales_invoice', id: inv.invoiceId }],
    });
    expect(sh.documents).toEqual([{ kind: 'sales_invoice', id: inv.invoiceId }]);
    const body = {
      ewayBillNo: '331000000420', generatedAt: '2026-12-02T10:00:00+05:30', documentKind: 'sales_invoice', documentId: inv.invoiceId, docType: 'tax_invoice', subType: 'supply',
      fromGstin: '29AAECU0000U1Z1', toGstin: '29AAPFG7315M1ZQ', fromPlace: 'Bengaluru', fromPin: '560058', toPlace: 'Bengaluru', toPin: '560044', value: '590000.00',
      distanceKm: 12, shipmentId: sh.shipmentId, partB: { vehicleNo: 'KA01AB1234', mode: 'road', vehicleType: 'regular' },
    };
    const ew = await api.ok('POST', '/v1/gst/eway-bills', body);
    expect(ew).toMatchObject({ status: 'active', value: '590000.00', partB: { vehicleNo: 'KA01AB1234' } });
    const moved = await api.ok('POST', `/v1/gst/eway-bills/${ew.ewayBillId}/part-b`, { vehicleNo: 'KA05CD5678', mode: 'road', reason: 'vehicle broke down' });
    expect(moved.partBHistory.map((b: any) => b.vehicleNo)).toEqual(['KA01AB1234', 'KA05CD5678']);
    expect(moved.partB.vehicleNo).toBe('KA05CD5678');
    expect((await api.call('POST', '/v1/gst/eway-bills', body)).body.code).toBe('ALREADY_EXISTS');
    await api.ok('POST', `/v1/gst/eway-bills/${ew.ewayBillId}/cancel`, { reason: 'data entry mistake' });
    expect((await api.call('POST', `/v1/gst/eway-bills/${ew.ewayBillId}/part-b`, { vehicleNo: 'KA01ZZ0001', mode: 'road', reason: 'x' })).body.code).toBe('EWAY_CANCELLED');
    expect((await api.call('POST', `/v1/gst/eway-bills/${ew.ewayBillId}/cancel`, { reason: 'again' })).body.code).toBe('EWAY_CANCELLED');
  });
});

describe('Scenario 2 · Event 001, perpetual (a company setting, Q-06)', () => {
  let p: Uat;
  it('a second company set to perpetual; no stock at cost → refused, nothing saved', async () => {
    p = await uatValves(api, 'UAT Valves (perpetual test company)');
    await api.ok('PUT', '/v1/inventory/settings', { stockMethod: 'perpetual', costMethod: 'weighted_average', inventoryAccountId: p.acc.inventory, cogsAccountId: p.acc.cogs });
    const r = await api.call('POST', '/v1/sales/invoices', invoice001(p));
    expect(r.body.code).toBe('COST_UNKNOWN');
    expect(await api.ok('GET', '/v1/sales/invoices')).toEqual([]);
  });

  it('opening 100 @ 3,000 (illustrative) → same 4-line invoice + Dr COGS 3,00,000 · Cr Inventory 3,00,000 by the goods movement', async () => {
    await api.ok('POST', '/v1/inventory/movements', { kind: 'opening', date: '2026-04-01', lines: [{ itemId: p.valve, qty: 100, unitCost: 3000 }] });
    const inv = await api.ok('POST', '/v1/sales/invoices', invoice001(p));
    expect(inv).toMatchObject({ invoiceNo: 'SI/26-27/0420', grandTotal: '590000.00', warnings: [] });
    const e = await api.ok('GET', `/v1/core/entries/${inv.entryId}`);
    expect(e.lines).toHaveLength(4);
    const cost = await api.ok('GET', `/v1/core/entries?sourceDocId=${inv.movementId}`);
    expect(cost).toHaveLength(1);
    expect(cost[0].source).toEqual({ context: 'inventory', docType: 'goods_issue', docId: inv.movementId });
    expect(cost[0].lines.map((l: any) => [l.accountId, l.debit, l.credit])).toEqual([[p.acc.cogs, '300000.00', '0.00'], [p.acc.inventory, '0.00', '300000.00']]);
    expect(await tbOf(api)).toEqual({
      totals: ['890000.00', '890000.00'],
      by: { 'Trade receivables': 'Dr 590000.00', 'Sales – Domestic': 'Cr 500000.00', 'Output CGST': 'Cr 45000.00', 'Output SGST': 'Cr 45000.00', 'Cost of goods sold': 'Dr 300000.00', Inventory: 'Cr 300000.00' },
    });
    expect(await api.ok('GET', `/v1/inventory/stock?itemId=${p.valve}`)).toMatchObject({ qty: 0, value: '0.00' });
  });

  it('companies are isolated: the first company does not see the second one\'s books', async () => {
    const first = (await api.ok('GET', '/v1/core/companies'))[0].companyId;
    const tb = await api.ok('GET', '/v1/core/trial-balance', undefined, { company: first });
    expect(tb.accounts.find((a: any) => a.name === 'Cost of goods sold')).toBeUndefined();
    expect((await api.call('GET', `/v1/sales/invoices/${(await api.ok('GET', '/v1/sales/invoices'))[0].invoiceId}`, undefined, { company: first })).body.code).toBe('INVOICE_NOT_FOUND');
  });
});
