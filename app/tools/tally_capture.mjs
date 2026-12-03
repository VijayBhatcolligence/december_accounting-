// Capture what TallyPrime stored, and compare it with our app. Run on the Windows PC that has Tally open:
//   double-click app\tally_capture.cmd         (or: node tools/tally_capture.mjs "Sahyadri Hydraulics Pvt Ltd")
//
// Needs Tally's XML port: TallyPrime > F1 Help > Settings > Connectivity > Client/Server configuration:
//   "TallyPrime acts as" = Both (or Server), Port = 9000. Restart Tally once after changing it.
//
// Writes, for the company loaded in Tally:
//   05_verification/runs/tally_xml/<date>/vouchers.xml   every voucher with ledger, inventory, bill-wise, order and bank lines
//   .../daybook.xml, ledgers.xml, stockitems.xml, balances.json   (what Tally keeps, as Tally exports it)
//   .../ours_balances.json                                          our app's ledger balances (GET /api/reports/ledger-balances)
//   05_verification/runs/<date>_compare_<company>.md                 the side-by-side, ledger by ledger (debit-positive)
// Nothing is written into Tally: these are read-only export requests.
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join, relative } from 'node:path';
import { fileURLToPath } from 'node:url';

const HERE = dirname(fileURLToPath(import.meta.url));
const ROOT = join(HERE, '..', '..'); // december_start
const TALLY = process.env.TALLY_URL ?? 'http://localhost:9000';
const OURS = process.env.OURS_URL ?? 'http://localhost:4100';
const COMPANY = process.argv[2] ?? process.env.TALLY_COMPANY ?? 'Sahyadri Hydraulics Pvt Ltd';
const FROM = process.env.FROM ?? '20260401', TO = process.env.TO ?? '20270331';
const today = new Date().toISOString().slice(0, 10);
const OUT = join(ROOT, '05_verification', 'runs', 'tally_xml', today);

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
const vars = `<STATICVARIABLES><SVEXPORTFORMAT>$$SysName:XML</SVEXPORTFORMAT><SVCURRENTCOMPANY>${esc(COMPANY)}</SVCURRENTCOMPANY><SVFROMDATE>${FROM}</SVFROMDATE><SVTODATE>${TO}</SVTODATE></STATICVARIABLES>`;
const collection = (id, type, fetch) =>
  `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Collection</TYPE><ID>${id}</ID></HEADER><BODY><DESC>${vars}` +
  `<TDL><TDLMESSAGE><COLLECTION NAME="${id}" ISMODIFY="No"><TYPE>${type}</TYPE><FETCH>${fetch}</FETCH></COLLECTION></TDLMESSAGE></TDL></DESC></BODY></ENVELOPE>`;
const REQUESTS = {
  // every voucher type, incl. Sales Order and Delivery Note (memo vouchers the Day Book may hide)
  'vouchers.xml': collection('AikyatAllVouchers', 'Voucher', '*, AllLedgerEntries.*, AllInventoryEntries.*, LedgerEntries.*, InventoryEntries.*'),
  'daybook.xml': `<ENVELOPE><HEADER><VERSION>1</VERSION><TALLYREQUEST>Export</TALLYREQUEST><TYPE>Data</TYPE><ID>Day Book</ID></HEADER><BODY><DESC>${vars.replace('</STATICVARIABLES>', '<EXPLODEFLAG>Yes</EXPLODEFLAG></STATICVARIABLES>')}</DESC></BODY></ENVELOPE>`,
  'ledgers.xml': collection('AikyatLedgers', 'Ledger', '*'),
  'stockitems.xml': collection('AikyatStockItems', 'StockItem', '*'),
  'balances.xml': collection('AikyatLedgerBalances', 'Ledger', 'Name,Parent,ClosingBalance'),
};

async function tally(xml) {
  const r = await fetch(TALLY, { method: 'POST', headers: { 'Content-Type': 'text/xml;charset=utf-8' }, body: xml });
  return r.text();
}

function parseBalances(xml) {
  // Tally: credit balances are positive in CLOSINGBALANCE for liabilities; flip to debit-positive like tools/tally/tally_xml.py
  const out = {};
  for (const m of xml.matchAll(/<LEDGER\b[^>]*NAME="([^"]+)"[^>]*>([\s\S]*?)<\/LEDGER>/g)) {
    const raw = (m[2].match(/<CLOSINGBALANCE[^>]*>([^<]*)</) ?? [, '0'])[1].trim() || '0';
    const parent = (m[2].match(/<PARENT[^>]*>([^<]*)</) ?? [, ''])[1].trim();
    const name = m[1].replace(/&amp;/g, '&').replace(/&#13;|&#10;/g, '').trim();
    out[name] = { group: parent.replace(/&amp;/g, '&'), balance: Math.round(-Number(raw.replace(/,/g, '')) * 100) / 100 || 0 };
  }
  return out;
}

async function main() {
  mkdirSync(OUT, { recursive: true });
  try {
    await tally('<ENVELOPE></ENVELOPE>');
  } catch (e) {
    console.error(`Tally is not answering at ${TALLY}.\nIn TallyPrime: F1 Help > Settings > Connectivity > Client/Server configuration: acts as Both, port 9000; then restart Tally.\n(${e.message})`);
    process.exit(1);
  }
  for (const [file, xml] of Object.entries(REQUESTS)) {
    const text = await tally(xml);
    writeFileSync(join(OUT, file), text, 'utf8');
    console.log(`${file.padEnd(16)} ${(text.length / 1024).toFixed(1)} KB`);
  }
  const t = parseBalances(await tally(REQUESTS['balances.xml']));
  writeFileSync(join(OUT, 'balances.json'), JSON.stringify(t, null, 2));
  let o = {};
  try {
    o = await (await fetch(`${OURS}/api/reports/ledger-balances`)).json();
    writeFileSync(join(OUT, 'ours_balances.json'), JSON.stringify(o, null, 2));
  } catch {
    console.warn(`Our app is not answering at ${OURS}: only Tally captured.`);
  }
  const names = [...new Set([...Object.keys(t), ...Object.keys(o)])].sort();
  const rows = [];
  let diff = 0;
  for (const n of names) {
    const tv = t[n]?.balance ?? 0, ov = o[n]?.balance ?? 0;
    if (!tv && !ov) continue;
    const same = Math.abs(tv - ov) < 0.005;
    diff += same ? 0 : 1;
    rows.push(`| ${n} | ${t[n]?.group ?? ''} | ${tv.toLocaleString('en-IN', { minimumFractionDigits: 2 })} | ${ov.toLocaleString('en-IN', { minimumFractionDigits: 2 })} | ${same ? 'same' : '**DIFFERENT**'} |`);
  }
  const report = join(ROOT, '05_verification', 'runs', `${today}_compare_${COMPANY.replace(/[^A-Za-z0-9]+/g, '_')}.md`);
  writeFileSync(report, [
    `# Tally vs our app: ${COMPANY}, ${today}`, '',
    `**Result: ${diff === 0 ? 'all ledgers equal' : `${diff} ledger(s) differ`}** · period ${FROM}–${TO} · balances debit-positive`, '',
    `Raw Tally export: \`${relative(ROOT, OUT).replace(/\\/g, '/')}/\` (vouchers.xml shows how Tally stores each voucher).`, '',
    '| Ledger | Tally group | Tally | Ours | |', '| --- | --- | ---: | ---: | --- |', ...rows, '',
  ].join('\n'));
  console.log(`\n${diff === 0 ? 'ALL EQUAL' : diff + ' DIFFERENT'} -> ${relative(ROOT, report)}`);
}

main();
