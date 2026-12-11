// T23 Part B · DIAGNOSTIC, NOT Backend 1.1. Our server's adapter against Aryan's REAL engine f98e5ac, on the throwaway T22
// database (aikyat_engine_f98e5ac_t22, engine on :8010). Party data here comes from the engine's own `pc` sample (PNC_SOURCE=double),
// which Q-21 forbids for Backend 1.1: this part proves only the ENGINE side of our adapter (draft, preview, approve, goods out by
// its own call, the return after a cancel, Day Book, Trial Balance). It certifies nothing.
// Run from app/server: npx tsx ../../team/results/T23_evidence/run_part_b.mts <out.json>
import { writeFileSync } from 'node:fs';
process.env.ENGINE_URL = 'http://127.0.0.1:8010';
process.env.ENGINE_STANDIN = 'off';
process.env.PNC_SOURCE = 'double';
process.env.GOODS_OUT_PERPETUAL = 'on';
process.env.APPROVALS = 'off';
const { buildApp } = await import('../../../app/server/src/app.ts');
const app = await buildApp();
const UAT = '852e36a7-7b30-5886-a207-813198a2f620', GANESH = 'dcd8f864-487a-52aa-81dd-35036b56a146', VALVE = 'ae87d61c-66b0-5ffe-80c9-06ecb35592bf';
const BOOK = '380ae7ba-31e9-56e6-b297-9b36c299561f', SALES = '4319fa8c-e5fa-5708-add5-a68ba46cc31e';
const steps: unknown[] = [];
let n = 0;
async function call(what: string, method: 'GET' | 'POST', url: string, body?: unknown) {
  const r = await app.inject({ method, url, payload: body as object, headers: { 'x-user': 'ae', 'x-company': UAT } });
  const answer = r.json();
  steps.push({ n: ++n, what, method, url, body, status: r.statusCode, answer });
  console.log(String(n).padStart(3), r.statusCode, method, url.slice(0, 60).padEnd(60), (answer as { code?: string }).code ?? '', '|', what);
  return answer as Record<string, any>;
}
const engine = async (path: string) => (await fetch(`http://127.0.0.1:8010${path}`, { headers: { 'x-workspace-id': 'sales-uat' } })).json() as Promise<any>;
const ev001 = (o: Record<string, unknown> = {}) => ({ date: '2026-12-15', debtorAccountId: GANESH, salesLedgerCode: SALES, creditDays: 30, items: [{ itemCode: VALVE, qty: 100, rate: 5000 }], narration: 'Event 001 (T23 diagnostic)', ...o });
const tbBefore = await engine(`/accounting-core/books/${BOOK}/trial-balance?as_of=2026-12-31`);

await call('F11: periodic (Integrate Accounts with Inventory = No)', 'POST', '/api/company/features', { features: { maintain_accounts: true, bill_wise_entry: true, maintain_inventory: true, integrate_accounts_inventory: false, gst: true } });
const p = await call('Preview EV-001', 'POST', '/api/sales-vouchers/preview', ev001());
const a = await call('Accept EV-001 (periodic)', 'POST', '/api/sales-vouchers', ev001({ sourceKey: '7d2f0c1e-1111-4a2b-9c3d-0000000000b1' }));
const a2 = await call('Accept again, the same screen key (retry)', 'POST', '/api/sales-vouchers', ev001({ sourceKey: '7d2f0c1e-1111-4a2b-9c3d-0000000000b1' }));
const mvA = await engine(`/accounting-inventory/movements?book_id=${BOOK}&document_no=${encodeURIComponent(a.number)}`);
const db = await call('Day Book 15-Dec-2026', 'GET', '/api/reports/day-book?from=2026-12-15&to=2026-12-15');
const tb1 = await call('Trial Balance 31-Dec-2026 after EV-001', 'GET', '/api/reports/trial-balance?asOf=2026-12-31');
const c = await call('Cancel EV-001 (X)', 'POST', `/api/sales-vouchers/${a.id}/cancel`, { reason: 'T23 diagnostic' });
const c2 = await call('Cancel again', 'POST', `/api/sales-vouchers/${a.id}/cancel`, { reason: 'T23 diagnostic' });
const mvA2 = await engine(`/accounting-inventory/movements?book_id=${BOOK}&document_no=${encodeURIComponent(a.number)}`);
await call('F11: perpetual', 'POST', '/api/company/features', { features: { maintain_accounts: true, bill_wise_entry: true, maintain_inventory: true, integrate_accounts_inventory: true, gst: true } });
const b = await call('Accept 2 valves on perpetual (GOODS_OUT_PERPETUAL=on)', 'POST', '/api/sales-vouchers', ev001({ date: '2026-12-16', items: [{ itemCode: VALVE, qty: 2, rate: 5000 }], sourceKey: '7d2f0c1e-1111-4a2b-9c3d-0000000000b2' }));
const cogs = b.goods?.movements?.[0]?.journal_entry_id ? await engine(`/accounting-core/entries/${b.goods.movements[0].journal_entry_id}`) : null;
const tbAfter = await engine(`/accounting-core/books/${BOOK}/trial-balance?as_of=2026-12-31`);
const fr = await engine('/accounting-core/field-report');
writeFileSync(process.argv[2], JSON.stringify({ engine: 'f98e5ac on :8010, database aikyat_engine_f98e5ac_t22', tbBefore, tbAfter, movementsOfInvoice: mvA, movementsAfterCancel: mvA2, cogsEntry: cogs, fieldReport: fr, steps }, null, 1));
console.log('summary', JSON.stringify({ preview: p.calc, number: a.number, sameDocOnRetry: a2.id === a.id, entry: a.entry?.lines?.map((l: any) => [l.account_name, l.side, l.amount]), goods: a.goods, movementsOfInvoice: mvA.map((m: any) => [m.kind, m.quantity, m.source_document_line_id, m.returns_movement_id, m.journal_entry_id]), dayBookRows: db.entries?.length, tb1: [tb1.total_debit, tb1.total_credit], cancel: [c.stage, c.goods?.status, c2.goods?.status], afterCancel: mvA2.map((m: any) => [m.kind, m.quantity, m.returns_movement_id]), perpetual: [b.number, b.goods?.status], cogs: cogs?.lines?.map((l: any) => [l.account_name, l.side, l.amount]), unknownFields: fr.rows?.filter((r: any) => r.source_app === 'tally_maker') }, null, 0));
await app.close();
