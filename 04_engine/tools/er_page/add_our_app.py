# Adds "How the engine is divided, and what our Tally app uses" to er/accounting_core_er.html (9-Dec-2026, engine 48f8e0d / PR #85, after our app
# dropped its own backend: every screen reads and writes the engine and P&C through a thin server). Run after mk_tpl_ac.py.
import json, re, html, sys
from pathlib import Path
HERE = Path(__file__).parent
PAGE = HERE.parent.parent / 'er' / 'accounting_core_er.html'
h = PAGE.read_text(encoding='utf-8')
h = re.sub(r'\n<!-- OUR-APP:START -->.*?<!-- OUR-APP:END -->\n', '\n', h, flags=re.S)  # idempotent
h = h.replace('<a href="#our-app">Our app on it</a>', '')
h = re.sub(r'<!-- OUR-HDR:START -->.*?<!-- OUR-HDR:END -->', '', h, flags=re.S)
h = re.sub(r'<!-- OUR-POP:START -->.*?<!-- OUR-POP:END -->\n', '', h, flags=re.S)
h = re.sub(r'<div class="inner">\n\s*\n\s*<nav class="nav"', '<div class="inner">\n    <nav class="nav"', h)

api = json.loads((HERE / 'be_openapi.json').read_text(encoding='utf-8'))
routes = [(m.upper(), p) for p, v in api['paths'].items() for m in v if p.startswith(('/accounting-', '/parties-and-contacts'))]
i = h.index('const DATA = ') + len('const DATA = '); j = h.index('\n', i)
data = json.loads(h[i:j].rstrip(';'))
by_schema = {}
for t in data['tables']: by_schema.setdefault(t['schema'], []).append(t['name'])

# What our app calls, by screen (server/src/bridge/*.ts). "R" = reads, "W" = writes.
USED = [
  ('GET', '/parties-and-contacts/own-companies', 'R', 'Company, F3', 'Our company: name, GSTIN, state (R2)'),
  ('GET', '/parties-and-contacts/parties', 'R', 'Ledgers, F8', 'Customers of our company, under Sundry Debtors (R3)'),
  ('GET', '/parties-and-contacts/parties/{party_id}', 'R', 'F8 Party Details, Day Book', 'One party as on the voucher date: GSTIN, state, address (R1)'),
  ('GET', '/accounting-core/books', 'R', 'every screen', 'Which book is our company\'s'),
  ('GET', '/accounting-core/books/{book_id}/accounts', 'R', 'Ledgers, F8', 'The accounts, shown as Tally ledgers'),
  ('POST', '/accounting-core/accounts', 'W', 'Create > Ledger', 'A new ledger: name and nature'),
  ('GET', '/accounting-core/rules/{event_type}', 'R', 'Ledgers', 'Which income accounts take goods / service (to show the group)'),
  ('GET', '/accounting-tax/codes', 'R', 'F8, Items', 'GST rates (GST18: CGST 9 + SGST 9, or IGST 18)'),
  ('GET', '/accounting-inventory/items', 'R', 'F8, Items, Units', 'Stock items: name, unit, HSN, tax code'),
  ('GET', '/accounting-inventory/settings/{book_id}', 'R', 'F11, F8 Accept', 'Perpetual or periodic stock'),
  ('PUT', '/accounting-inventory/settings/{book_id}', 'W', 'F11', 'Integrate Accounts with Inventory: Yes = perpetual, No = periodic'),
  ('POST', '/accounting-inventory/movements', 'W', 'Alt+F8 Delivery Note', 'Goods out, quantity only, one per item line'),
  ('GET', '/accounting-billing/series/{kind}/peek', 'R', 'F8 No.', 'The next invoice number, without using it'),
  ('POST', '/accounting-billing/documents', 'W', 'F8 Accept, Optional', 'The invoice, saved as a draft (with our key, its narration and each line\'s Sales ledger)'),
  ('PUT', '/accounting-billing/documents/{document_id}', 'W', 'F8 Alter (a draft only)', 'The draft saved again'),
  ('GET', '/accounting-billing/documents/{document_id}/preview', 'R', 'F8 Accept', 'The entry the engine would post; checked against ours'),
  ('POST', '/accounting-billing/documents/{document_id}/approve', 'W', 'F8 Accept, Approvals', 'Number + entry, all or nothing (since 10-Dec the goods are our own inventory call)'),
  ('POST', '/accounting-billing/documents/{document_id}/cancel', 'W', 'Day Book Cancel (X)', 'Cancel: the entry is reversed, the number kept'),
  ('GET', '/accounting-billing/documents', 'R', 'Sales list, Approvals, Day Book', 'Our invoices (source_app = tally_maker; by source_key too)'),
  ('GET', '/accounting-billing/documents/{document_id}', 'R', 'Alter, Approvals', 'One invoice back into the screen'),
  ('GET', '/accounting-core/books/{book_id}/entries', 'R', 'Day Book', 'Entries in a date range'),
  ('GET', '/accounting-core/entries/{journal_entry_id}', 'R', 'Day Book lines, after Accept', 'One entry with its lines'),
  ('GET', '/accounting-core/books/{book_id}/trial-balance', 'R', 'Trial Balance, current balance', 'Every account\'s closing balance'),
  ('GET', '/accounting-core/books/{book_id}/counterparty-totals', 'R', 'Trial Balance', 'Trade Receivables split by customer (E11)'),
  ('GET', '/accounting-core/books/{book_id}/party-ledger', 'R', 'F8 party balance', 'One customer\'s ledger and closing'),
  ('GET', '/accounting-core/books/{book_id}/open-items', 'R', 'Bills pending', 'A customer\'s open bills'),
  ('GET', '/accounting-core/field-report', 'R', 'Engine link', 'Fields the engine refused from us (should be none)'),
]
used_keys = {(m, p) for m, p, *_ in USED}
missing = [u for u in USED if (u[0], u[1]) not in set(routes)]
if missing: sys.exit(f'not in the OpenAPI: {missing}')
unused = [r for r in routes if r not in used_keys]
WHY_NOT = {
  '/accounting-core/entries': 'manual journals: not Event 001 (the invoice posts through billing)',
  '/accounting-core/entries/{journal_entry_id}/reverse': 'billing cancel reverses for us',
  '/accounting-core/books/{book_id}/periods': 'not shown yet',
  '/accounting-core/rules/{event_type}/lines': 'billing preview does it for a document',
  '/accounting-core/vocabulary': 'not needed by a screen',
  '/accounting-core/books/{book_id}/fiscal-years': 'creating a company/book: E12',
  '/accounting-core/books/{book_id}/periods/{on}/open': 'period-end: a later event',
  '/accounting-core/books/{book_id}/periods/{on}/close': 'period-end: a later event',
  '/accounting-tax/registrations': 'our GSTIN is read from P&C (E15)',
}
e = html.escape
FIELDS = json.loads((HERE / 'screen_fields.json').read_text(encoding='utf-8'))  # per Tally screen: what is filled, read, missing (from the gap report)
def code(s): return f'<code>{e(s)}</code>'

rows_used = ''.join(f'<tr><td><span class="ourm {m.lower()}">{m}</span></td><td>{code(p)}</td><td>{"writes" if rw=="W" else "reads"}</td><td>{e(screen)}</td><td>{e(what)}</td></tr>' for m, p, rw, screen, what in USED)
rows_unused = ''.join(f'<tr><td><span class="ourm {m.lower()}">{m}</span></td><td>{code(p)}</td><td>{e(WHY_NOT.get(p, ("creating a company/book: E12" if p == "/accounting-core/books" else "not needed yet")))}</td></tr>' for m, p in unused)
n_engine_used = sum(1 for m, p, *_ in USED if p.startswith('/accounting-'))
n_pc_used = len(USED) - n_engine_used
n_acc = sum(1 for m, p in routes if p.startswith('/accounting-'))
n_pc = len(routes) - n_acc

PARTS = [
  ('accounting_core', 'The books', 'Books, accounts, fiscal years and periods, posting rules, journal entries and their lines, and the open bills on a customer\'s line. Every amount ends here. An app never writes the 4 lines itself: a rule makes them from facts.', 'var(--acct)'),
  ('accounting_billing', 'Invoices', 'The document an app sends (an invoice, a credit note), its lines, and the number series. Saved as a draft; approve takes the number and posts the entry through the core, all or nothing.', 'var(--creditor)'),
  ('accounting_tax', 'GST', 'Tax regimes, tax codes (GST18: CGST 9 + SGST 9, or IGST 18) and their components, and the company\'s GST registrations.', 'var(--tax)'),
  ('accounting_banking', 'Receipts', 'Customer receipts and advances, their allocations to bills, and adjustments (10-Dec). Banking records one and hands back the entry; the app posts it in the core, then marks it posted. Banking never writes to the books.', 'var(--bank)'),
  ('accounting_inventory', 'Stock', 'Items (name, unit, HSN, tax code), the book\'s stock method (perpetual or periodic), and stock movements (goods out or back).', 'var(--inv)'),
]
parts_html = ''.join(f'<div class="ourcard" style="border-top:3px solid {c}"><h4>{e(t)} <small>{code(s)} · {len(by_schema.get(s, []))} tables</small></h4><p>{e(d)}</p><p class="ourtabs">{" ".join(code(x) for x in sorted(by_schema.get(s, [])))}</p></div>' for s, t, d, c in PARTS)

section = f'''
<!-- OUR-APP:START -->
<style>
.ourapp{{max-width:1200px;margin:0 auto 28px;padding:0 4px}}
.ourapp h2{{font-size:22px;margin:18px 0 6px}} .ourapp h3{{font-size:17px;margin:22px 0 8px}}
.ourapp p.lead{{color:var(--soft-ink);max-width:900px}}
.ourgrid{{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:12px}}
.ourcard{{background:var(--panel);border:1px solid var(--line);border-radius:10px;padding:12px 14px}}
.ourcard h4{{margin:0 0 6px;font-size:15px}} .ourcard h4 small{{font-weight:400;color:var(--muted)}}
.ourcard p{{margin:4px 0;font-size:13px;color:var(--soft-ink)}} .ourtabs code{{font-size:11px;margin-right:2px}}
.ourflow{{counter-reset:s;list-style:none;padding:0;margin:0}}
.ourflow li{{counter-increment:s;background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:8px 12px 8px 40px;margin:6px 0;position:relative;font-size:13.5px}}
.ourflow li::before{{content:counter(s);position:absolute;left:12px;top:8px;width:20px;height:20px;border-radius:50%;background:var(--fin);color:#fff;font-size:12px;text-align:center;line-height:20px}}
.ourtbl{{width:100%;border-collapse:collapse;background:var(--panel);font-size:13px}}
@media (max-width:700px){{.ourtbl{{display:block;overflow-x:auto}}}}
.ourtbl th,.ourtbl td{{border-bottom:1px solid var(--line);padding:6px 8px;text-align:left;vertical-align:top}}
.ourtbl th{{background:var(--panel-2);font-weight:600}}
.ourm{{display:inline-block;min-width:40px;text-align:center;font:600 11px/18px ui-monospace,monospace;border-radius:4px;padding:0 4px;color:#fff}}
.ourm.get{{background:#2563eb}} .ourm.post{{background:#15803d}} .ourm.put{{background:#b45309}}
.ourkpi{{display:flex;gap:10px;flex-wrap:wrap;margin:8px 0}} .ourkpi span{{background:var(--panel);border:1px solid var(--line);border-radius:8px;padding:6px 10px;font-size:13px}} .ourkpi b{{font-size:18px;margin-right:4px}}
.ourapp details summary{{cursor:pointer;font-weight:600;margin:8px 0}}
.scrpick{{display:flex;gap:10px;align-items:center;flex-wrap:wrap;margin:6px 0 10px}} .scrpick select{{font:inherit;padding:6px 8px;border:1px solid var(--btn-line);border-radius:6px;max-width:100%}} #scrCount{{color:var(--muted);font-size:13px}}
.ourh{{margin:14px 0 6px;font-size:15px}} .ourh.ok{{color:#15803d}} .ourh.rd{{color:#a16207}} .ourh.no{{color:#b91c1c}}
.ourown{{font-size:11px;font-weight:600;border-radius:4px;padding:1px 6px}} .ourown.en{{background:var(--acct-soft);color:var(--acct)}} .ourown.pc{{background:var(--pc-soft);color:var(--pc)}}
</style>
<section class="ourapp" id="our-app">
  <h2>How the engine is divided, and what our Tally app uses</h2>
  <p class="lead">Since 9-Dec-2026 our Tally app keeps no data. Its screens look like TallyPrime. A thin server passes each call to this engine, or to the Parties and Contacts (P&amp;C) routes the engine carries. Nothing is stored in between.</p>
  <div class="ourkpi"><span><b>{len(data['tables'])}</b>tables in {len(by_schema)} schemas</span><span><b>{n_acc}</b>accounting routes</span><span><b>{n_pc}</b>P&amp;C routes</span><span><b>{n_engine_used}</b>accounting routes our app calls</span><span><b>{n_pc_used}</b>P&amp;C routes our app calls</span></div>

  <h3>The parts of the engine</h3>
  <div class="ourgrid">{parts_html}
    <div class="ourcard" style="border-top:3px solid var(--pc)"><h4>Parties and Contacts <small>Shivaprasad · read only</small></h4><p>Who the companies and customers are: legal name, GSTIN, PAN, addresses, as on a date. Our app reads three routes (R1 one party, R2 our companies, R3 customers). It cannot create a party yet (P1).</p></div>
  </div>

  <h3>One Event 001 sale through the engine</h3>
  <p class="lead">100 Hydraulic Valves at 5,000 to Ganesh Engineering, Karnataka to Karnataka, 30 days' credit. What happens when the user presses Accept on F8 Sales:</p>
  <ol class="ourflow">
    <li><b>Read</b>: the party from P&amp;C (<code>GET /parties-and-contacts/parties/{{id}}?on=2026-12-02</code>): GSTIN 29…, so the place of supply is Karnataka. The item and its tax code GST18 come from <code>accounting_inventory.item</code> and <code>accounting_tax.tax_code</code>.</li>
    <li><b>Save a draft</b>: <code>POST /accounting-billing/documents</code>. One row goes into <code>accounting_billing.document</code> (party, date, due date, GSTINs, place of supply, <code>narration</code>, our own key <code>source_app</code> + <code>source_key</code>, <code>details</code>: credit period, dispatch, e-way) and one into <code>document_line</code> (item, 100, 5,000, taxable 5,00,000, tax CGST 45,000 + SGST 45,000, the Sales ledger as <code>income_account_id</code>, <code>details</code>: HSN, unit). Accept pressed twice sends the same key, so the engine gives back the same document.</li>
    <li><b>Preview</b>: <code>GET …/documents/{{id}}/preview</code> gives the entry the rule would post, and the number it would take. Our server checks the totals against the screen's; if they differ, it stops (the draft stays).</li>
    <li><b>Approve</b>: <code>POST …/documents/{{id}}/approve</code>, all or nothing. <code>accounting_billing.number_series</code> gives SI/26-27/0001. <code>accounting_core.journal_entry</code> gets 1 row and <code>journal_line</code> gets 4: Trade Receivables Dr 5,90,000 (party Ganesh, open bill SI/26-27/0001 due 1-Jan-2027), Sales – Domestic Cr 5,00,000, Output CGST Cr 45,000, Output SGST Cr 45,000. On a periodic book the goods go out too: <code>accounting_inventory.stock_movement</code>, with no cost entry (E17).</li>
    <li><b>Read back</b>: the Day Book (<code>…/entries</code>, then each entry), the Trial Balance (<code>…/trial-balance</code>, and <code>counterparty-totals</code> for Ganesh under Trade Receivables), the party's balance (<code>…/party-ledger</code>) and open bills (<code>…/open-items</code>).</li>
  </ol>

  <h3>Screen by screen: what is filled, and what is missing</h3>
  <p class="lead">Pick a Tally screen. <b>Filled</b> fields go to, or come from, the engine or P&amp;C, and the table names where each one is kept. <b>Read only</b> fields are shown but cannot be created from our app. <b>Missing</b> fields have no place or no route yet; each one names the item it waits on.</p>
  <div class="scrpick"><label for="scrSel"><b>Screen</b></label> <select id="scrSel"></select> <span id="scrCount"></span></div>
  <div id="scrOut"></div>
  <script>
  {{
    const F = {json.dumps(FIELDS, ensure_ascii=False)};
    const esc = (x) => String(x ?? '').replace(/[&<>"']/g, (c) => ({{'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}})[c]);
    const screens = [...new Set(F.map((f) => f.screen))];
    const sel = document.getElementById('scrSel'), out = document.getElementById('scrOut'), cnt = document.getElementById('scrCount');
    const n = (s, st) => F.filter((f) => f.screen === s && f.status === st).length;
    sel.innerHTML = '<option value="">All screens</option>' + screens.map((s) => `<option value="${{esc(s)}}">${{esc(s)}} · ${{n(s,'filled')}} filled, ${{n(s,'missing')}} missing</option>`).join('');
    const table = (rows, cols) => rows.length ? `<table class="ourtbl"><thead><tr>${{cols.map((c) => `<th>${{c[0]}}</th>`).join('')}}</tr></thead><tbody>${{rows.map((r) => `<tr>${{cols.map((c) => `<td>${{c[1](r)}}</td>`).join('')}}</tr>`).join('')}}</tbody></table>` : '<p class="lead">None.</p>';
    const own = (r) => `<span class="ourown ${{r.owner === 'P&C' ? 'pc' : 'en'}}">${{esc(r.owner)}}</span>`;
    const body = (s) => {{
      const rows = F.filter((f) => !s || f.screen === s);
      const by = (st) => rows.filter((r) => r.status === st);
      const fl = by('filled'), rd = by('read'), ms = by('missing');
      const count = `${{rows.length}} fields: ${{fl.length}} filled · ${{rd.length}} read only · ${{ms.length}} missing (engine ${{ms.filter((r) => r.owner === 'Engine').length}}, P&C ${{ms.filter((r) => r.owner === 'P&C').length}})`;
      const scr = s ? [] : [['Screen', (r) => esc(r.screen.split(' ')[0])]];
      const html =
        `<h4 class="ourh ok">Filled: we write or read these (${{fl.length}})</h4>` + table(fl, [...scr, ['Field', (r) => esc(r.field)], ['Event 001', (r) => esc(r.value)], ['Owner', own], ['Kept in', (r) => `<code>${{esc(r.where)}}</code>`], ['Route', (r) => `<code>${{esc(r.route)}}</code>`]]) +
        (rd.length ? `<h4 class="ourh rd">Read only (${{rd.length}})</h4>` + table(rd, [...scr, ['Field', (r) => esc(r.field)], ['Event 001', (r) => esc(r.value)], ['Owner', own], ['Read from', (r) => `<code>${{esc(r.where)}}</code>`], ['Why not created', (r) => esc(r.why)]]) : '') +
        `<h4 class="ourh no">Missing (${{ms.length}})</h4>` + table(ms, [...scr, ['Field', (r) => esc(r.field)], ['Event 001', (r) => esc(r.value)], ['Owner', own], ['Why', (r) => esc(r.why)], ['Waits on', (r) => `<b>${{esc(r.item)}}</b>`]]);
      return {{ count, html }};
    }};
    const show = () => {{ const b = body(sel.value); cnt.textContent = b.count; out.innerHTML = b.html; }};
    const opts = '<option value="">Pick a screen…</option>' + screens.map((s) => `<option value="${{esc(s)}}">${{esc(s)}} · ${{n(s,'filled')}} filled, ${{n(s,'missing')}} missing</option>`).join('');
    window.ourScreens = {{ body, opts }};  // the diagram's Screen dropdown uses these
    sel.addEventListener('change', show); show();
  }}
  </script>

  <h3>Every route our app calls ({len(USED)})</h3>
  <table class="ourtbl"><thead><tr><th></th><th>Route</th><th></th><th>Screen</th><th>What for</th></tr></thead><tbody>{rows_used}</tbody></table>

  <details><summary>Accounting and P&amp;C routes our app does not call ({len(unused)}), and why</summary>
  <table class="ourtbl"><thead><tr><th></th><th>Route</th><th>Why not</th></tr></thead><tbody>{rows_unused}</tbody></table>
  </details>
  <p class="lead" style="margin-top:10px">The engine also serves HR, payroll, attendance, expense and the older <code>/accounting</code> routes for the HR app. Our app uses none of them: Aryan asked us not to create our company through <code>/hr/companies</code> (E12).</p>
</section>
<!-- OUR-APP:END -->
'''
anchor = '  <section class="below"><div class="inner">\n    <nav class="nav" aria-label="Parts of this page">'
assert anchor in h, 'anchor'
h = h.replace(anchor, anchor.replace('<nav class="nav" aria-label="Parts of this page">', section + '    <nav class="nav" aria-label="Parts of this page"><a href="#our-app">Our app on it</a>'), 1)
tools = '<div class="tools">'
assert tools in h, 'tools'
h = h.replace(tools, tools + '<!-- OUR-HDR:START --><label class="hdrscr" title="Pick a Tally screen to see what our app fills and what is missing">Screen <select id="hdrScr" aria-label="Tally screen"></select></label><!-- OUR-HDR:END -->', 1)
import add_screen_view
h = add_screen_view.apply(h, FIELDS)  # P&C tables + screen lighting on the diagram
PAGE.write_text(h, encoding='utf-8')
print('ok', len(USED), 'used;', len(unused), 'unused;', n_acc, 'accounting routes;', n_pc, 'P&C routes')
