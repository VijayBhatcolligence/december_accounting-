"""Derive er_tpl_accounting_core.html from er_tpl.html (Manoj's ER renderer) for Aryan's accounting engine:
schemas accounting_core, accounting_billing, accounting_tax, accounting_inventory (10-Dec, accounting-anchor 47ab7f3).
Usage: python mk_tpl_ac.py er_tpl.html er_tpl_accounting_core.html api_part.js"""
import io
import sys

src, dst = sys.argv[1], sys.argv[2]
s = io.open(src, encoding='utf-8').read()


def rep(a, b):
    global s
    assert s.count(a) == 1, a[:80]
    s = s.replace(a, b)


rep('<title>Business Engine ER</title>', '''<title>Accounting Engine Schema and API</title>
<meta name="claude:search" content="An interactive entity-relationship diagram of an accounting engine database: books, posting rules, journal entries, billing documents, tax codes, stock movements and customer receipts, drawn as linked tables in coloured bands. Below it, every API route with its fields, real request and response examples, refusal codes and a test run of a sales invoice. Also called an ER diagram, schema map or API reference.">''')
# two more hues: tax (amber) and inventory (rose), light + both dark blocks
rep('    --pc:#0f766e; --pc-soft:#ecfdf5; --pc-line:#0f766e;', '    --pc:#0f766e; --pc-soft:#ecfdf5; --pc-line:#0f766e;\n    --tax:#a16207; --tax-soft:#fef3c7; --tax-band:#fdf8e6; --inv:#be185d; --inv-soft:#fce7f3; --inv-band:#fdf0f6; --bank:#4338ca; --bank-soft:#e0e7ff; --bank-band:#f3f4fe;')
s = s.replace('    --pc:#4fd1bf; --pc-soft:#123331; --pc-line:#4fd1bf;', '    --pc:#4fd1bf; --pc-soft:#123331; --pc-line:#4fd1bf;\n    --tax:#e3b341; --tax-soft:#3a2e0e; --tax-band:#1f1a0c; --inv:#f472b6; --inv-soft:#3f1530; --inv-band:#22111b; --bank:#a5b4fc; --bank-soft:#1e1b4b; --bank-band:#14132b;')
assert s.count('--tax-band') == 3
rep("/* Layout: Manoj's ER page (canvas of tables, bands per side, details and every table below), whole engine schema. */",
    "/* Layout: Manoj's ER page (canvas of tables, bands per side, details, every table below) + the API, route by route, with real answers. */")
# extra styles for the API part
rep('  @media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}',
    '''  .nav{display:flex;flex-wrap:wrap;gap:6px;margin:0 0 18px}
  .nav a{padding:5px 12px;border:1px solid var(--line);border-radius:99px;color:var(--ink);text-decoration:none;font-size:12.5px;background:var(--panel)}
  .nav a:hover{background:var(--hover)}
  .nav a:focus-visible{outline:2px solid var(--sel);outline-offset:2px}
  h2.part{margin:34px 0 6px;font-size:19px;text-wrap:balance}
  p.lead{margin:0 0 14px;color:var(--soft-ink);max-width:90ch}
  .m{display:inline-block;min-width:46px;text-align:center;padding:1px 7px;border-radius:5px;font:700 11px Consolas,ui-monospace,monospace;color:var(--on-hue);margin-right:8px;vertical-align:1px}
  .m.GET{background:var(--pc)} .m.POST{background:var(--fin)} .m.PUT{background:var(--tax)} .m.dep{background:var(--null)}
  .route h2{font-size:15px}
  .route .two{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:4px 28px;margin:6px 0 4px}
  .route .two>div{min-width:0}
  @media (max-width:900px){.route .two{grid-template-columns:1fr}}
  .lbl{font-size:11px;letter-spacing:.06em;text-transform:uppercase;color:var(--muted);margin:10px 0 4px;font-weight:600}
  .tchip{display:inline-block;margin:2px 4px 2px 0;padding:1px 8px;border-radius:99px;border:1px solid var(--line);font:12px Consolas,ui-monospace,monospace;background:var(--panel);color:var(--ink);cursor:pointer}
  .tchip.w{border-color:var(--fin);color:var(--fin)}
  .tchip:hover{background:var(--hover)}
  .st{display:inline-block;min-width:34px;text-align:center;padding:0 6px;border-radius:4px;font:700 11px Consolas,ui-monospace,monospace;line-height:18px}
  .st.ok{background:var(--pc-soft);color:var(--pc)} .st.bad{background:var(--debtor-soft);color:var(--debtor)}
  details.ex{border:1px solid var(--line);border-radius:8px;margin:8px 0;background:var(--panel-2)}
  details.ex>summary{cursor:pointer;padding:7px 10px;font-size:12.5px;list-style-position:inside}
  details.ex>summary code{font-size:12px}
  details.ex .pair{display:grid;grid-template-columns:minmax(0,1fr) minmax(0,1fr);gap:10px;padding:0 10px 10px}
  details.ex .pair>div{min-width:0}
  @media (max-width:900px){details.ex .pair{grid-template-columns:1fr}}
  pre.js{margin:4px 0 0;padding:10px;background:var(--panel);border:1px solid var(--line);border-radius:6px;overflow:auto;max-height:460px;font:11.5px/1.45 Consolas,ui-monospace,monospace;white-space:pre}
  .copy{float:right;font:11px "Segoe UI",system-ui,sans-serif;padding:1px 8px;border:1px solid var(--line);border-radius:5px;background:var(--panel);color:var(--ink);cursor:pointer}
  .ftab td:first-child{white-space:nowrap}
  .req{color:var(--debtor);font-weight:700}
  .run td{white-space:normal!important}
  .find li{margin:6px 0}
  @media (prefers-reduced-motion:reduce){*{scroll-behavior:auto!important}}''')
rep('''<div class="brand"><strong>Business Engine schema</strong><span>Manoj's engine · schemas <code>fin</code> and <code>pc</code> · {{tables}} tables · commit 923409b</span></div>''',
    '''<div class="brand"><strong>Accounting engine: tables and API</strong><span>Aryan's engine · 5 schemas · {{tables}} tables · 49 routes · branch <code>accounting-anchor</code> @ <code>47ab7f3</code> (10-Dec, PR #90)</span></div>''')
rep('''<button data-view="all" class="on">All</button><button data-view="purchase">Purchase &amp; books</button><button data-view="vendor">Vendor</button><button data-view="customer">Customer</button>''',
    '''<button data-view="all" class="on">All</button><button data-view="core">Books core</button><button data-view="docs">Billing, tax, stock, banking</button>''')
rep('''aria-label="Entity-relationship diagram of the engine schema"''', '''aria-label="Entity-relationship diagram of the accounting engine schemas"''')
# legend
rep('''      <div class="row"><svg viewBox="0 0 64 18"><path class="lf" d="M4 9H60"/></svg><span>foreign key inside Finance</span></div>
      <div class="row"><svg viewBox="0 0 64 18"><path class="lp" d="M4 9H60"/></svg><span>foreign key into Parties &amp; Contacts</span></div>
      <div class="row"><span class="badge" style="background:var(--acct)">fin</span><span>purchase voucher and books core</span></div>
      <div class="row"><span class="badge" style="background:var(--creditor)">fin</span><span>creditor and vendor tables</span></div>
      <div class="row"><span class="badge" style="background:var(--debtor)">fin</span><span>debtor and customer tables</span></div>
      <div class="row"><span class="badge" style="background:var(--pc)">pc</span><span>shared: Parties &amp; Contacts</span></div>
      <div class="row"><span class="badge" style="background:var(--shared-fin)">fin</span><span>shared: chart of accounts, GST state codes</span></div>''',
    '''      <div class="row"><svg viewBox="0 0 64 18"><path class="lf" d="M4 9H60"/></svg><span>foreign key (no key into P&amp;C: party ids are plain uuids)</span></div>
      <div class="row"><span class="badge" style="background:var(--pc)">ac</span><span>accounting_core: books, chart, periods, words (always shown)</span></div>
      <div class="row"><span class="badge" style="background:var(--acct)">ac</span><span>accounting_core: event types and posting rules</span></div>
      <div class="row"><span class="badge" style="background:var(--creditor)">ac</span><span>posted entries: the books</span></div>
      <div class="row"><span class="badge" style="background:var(--debtor)">billing</span><span>documents, lines, number series</span></div>
      <div class="row"><span class="badge" style="background:var(--inv)">inventory</span><span>items, stock movements, stock method</span></div>
      <div class="row"><span class="badge" style="background:var(--tax)">tax</span><span>regimes, codes, components, registrations</span></div>
      <div class="row"><span class="badge" style="background:var(--bank)">banking</span><span>customer receipts, advances, adjustments</span></div>''')
rep('''    <div class="chips" id="list"></div>''',
    '''    <nav class="nav" aria-label="Parts of this page"><a href="#details">Tables</a><a href="#api-part">API, route by route</a><a href="#run-part">Event 001, both ways</a><a href="#codes-part">Refusal codes</a><a href="#find-part">What we found</a><a href="#reference">Every table in full</a></nav>
    <div class="chips" id="list"></div>''')
rep('''    <div class="ref" id="reference"></div>''',
    '''    <div id="api"></div>
    <h2 class="part" id="ref-part">Every table in full</h2>
    <div class="ref" id="reference"></div>''')
rep('const DATA = /*__DATA__*/null;', 'const DATA = /*__DATA__*/null;\nconst API = /*__API__*/null;')
rep('''const MIG = {
  '0002': 'parties and contacts first operated-business slice',
  '0004': 'vendor and customer creation',
  '0005': 'purchase invoice posting, and the control-ledger concept dropped',
  '0006': 'supplier invoice upload: what was read from the PDF, and the voucher\\'s link to it',
};''', '''const MIG = {
  '0038': 'accounting core set-up: book, account, fiscal year, period',
  '0039': 'entries: journal entry, line, bill facts; posted stays; balance check',
  '0040': 'event door: event types, posting rules, events, invoice numbers',
  '0042': 'sample data (fixed ids) and the engine\\'s words',
  '0043': 'line note and narration length',
  '0044': 'hardening: closed-period guard, source key, line limit',
  '0045': 'billing, tax and inventory: documents, series, tax codes, items, stock movements',
  '0046': 'event door and app_holding retired (event, event_refusal, app_holding, journal_entry.event_id dropped)',
  '0047': 'never silent: field_report (unknown fields counted) and details on journal lines',
  '0048': 'debit notes: document.reason, the DN/ series, debit_note_approved rule v2 (v1 retired)',
  '0049': 'a line names its Sales ledger (income_account_id), document narration and the app\\'s own key (source_key, unique per app)',
  '0050': 'US invoice with Texas sales tax (US sample book), GST12, the tax check',
  'acct_0051': 'number series and items set up through the engine (made_by; item active, source_key), no-tax codes EXEMPT, NON-GST, ZERO-LUT, US-NO-TAX',
  'acct_0052': 'billing and inventory separated: stock_movement.source_document_line_id, no foreign key into billing',
  'pc_0053': 'P&C: apps create a party (pc.party_source_key, GSTIN registration type, address purposes)',
  'acct_0054': 'banking: receipt, receipt_allocation, adjustment; bank and advance accounts; receipt and advance rules; notes cleared against their invoice',
};''')
rep('''const SIDE = id => /^fin\\.(purchase_invoice|journal_|branch|fiscal_year|document_sequence|supplier_invoice)/.test(id) ? 'purchase'
  : /^fin\\.(customer_request|debtor_)/.test(id) ? 'customer'
  : /^fin\\.(vendor_request|creditor_|party_bank_account)/.test(id) ? 'vendor' : 'shared';''',
    '''const SIDE = id => id.startsWith('accounting_billing.') ? 'billing' : id.startsWith('accounting_tax.') ? 'tax' : id.startsWith('accounting_banking.') ? 'banking'
  : id.startsWith('accounting_inventory.') ? 'inventory'
  : /\\.(event_type|posting_rule|posting_rule_line)$/.test(id) ? 'rules'
  : /\\.(journal_entry|journal_line|line_fact|invoice_number)$/.test(id) ? 'posting' : 'shared';
const VIEWS = { core: ['rules', 'posting'], docs: ['billing', 'tax', 'inventory', 'banking', 'posting'] };''')
rep('''const COLUMNS = [
  ['fin.supplier_invoice_extraction', 'fin.purchase_invoice', 'fin.purchase_invoice_history'],
  ['fin.purchase_invoice_line', 'fin.journal_entry', 'fin.journal_line'],
  ['fin.branch', 'fin.fiscal_year', 'fin.document_sequence'],
  ['fin.vendor_request', 'fin.vendor_request_history'],
  ['fin.creditor_account', 'fin.creditor_account_history', 'fin.creditor_tax_registration'],
  ['fin.creditor_category', 'fin.party_bank_account'],
  ['fin.ledger_account', 'fin.gst_state_code', 'pc.operated_party', 'pc.party_standing', 'pc.party_standing_type'],
  ['pc.private_anchor', 'pc.party', 'pc.legal_form', 'pc.party_trade_name', 'pc.party_identifier', 'pc.identifier_scheme', 'pc.identifier_scheme_standing'],
  ['pc.business_location', 'pc.contact', 'pc.contact_party_association', 'pc.capacity', 'pc.capacity_type'],
  ['pc.contact_point', 'pc.record_history'],
  ['fin.debtor_category', 'fin.debtor_location', 'fin.debtor_credit_limit'],
  ['fin.debtor_account', 'fin.debtor_account_history', 'fin.debtor_tax_registration'],
  ['fin.customer_request', 'fin.customer_request_history'],
];''', '''const A = n => 'accounting_core.' + n, BI = n => 'accounting_billing.' + n, IV = n => 'accounting_inventory.' + n, TX = n => 'accounting_tax.' + n, BK = n => 'accounting_banking.' + n;
const COLUMNS = [
  [A('event_type'), A('posting_rule'), A('posting_rule_line')],
  [A('book'), A('account'), A('vocabulary_word')],
  [A('fiscal_year'), A('period'), A('field_report')],
  [A('journal_entry')],
  [A('journal_line'), A('line_fact'), A('invoice_number')],
  [BI('document'), BI('number_series')],
  [BI('document_line')],
  [IV('stock_movement')],
  [IV('item'), IV('book_setting')],
  [TX('tax_code'), TX('tax_component')],
  [TX('tax_regime'), TX('tax_registration')],
  [BK('receipt'), BK('receipt_allocation')],
  [BK('adjustment')],
];''')
rep("const left = s.side === 'customer';", "const left = s.side === 'rules';")
rep("const isVis = t => view === 'all' || t.side === 'shared' || t.side === view;",
    "const isVis = t => view === 'all' || t.side === 'shared' || VIEWS[view].includes(t.side);")
rep("BANDS.filter(([sd]) => view === 'all' || sd === 'shared' || sd === view)", "BANDS.filter(([sd]) => view === 'all' || sd === 'shared' || VIEWS[view].includes(sd))")
rep("const hue = t => t.side === 'vendor' ? 'creditor' : t.side === 'customer' ? 'debtor' : t.side === 'purchase' ? 'acct' : t.schema === 'pc' ? 'pc' : 'shared-fin';",
    "const hue = t => ({ posting: 'creditor', billing: 'debtor', rules: 'acct', tax: 'tax', inventory: 'inv', banking: 'bank' })[t.side] || 'pc';")
rep('''      <text x="12" y="25" style="font:bold 14px Consolas,ui-monospace,monospace"><tspan opacity=".7">${t.schema}.</tspan>${esc(t.name)}</text>''',
    '''      <text x="12" y="25" style="font:bold 14px Consolas,ui-monospace,monospace">${esc(t.name)}</text>''')
rep("w = Math.max(w, tw(t.schema + '.' + t.name, FH1) + tw(t.kind, FK) + 40);", "w = Math.max(w, tw(t.name, FH1) + tw(t.kind, FK) + 40);")
rep('''const BANDS = [['purchase', 'PURCHASE VOUCHER + BOOKS', 'var(--acct)', 'var(--acct-band)'], ['vendor', 'VENDOR', 'var(--creditor)', 'var(--creditor-band)'], ['shared', 'SHARED', 'var(--pc)', 'var(--shared-band)'], ['customer', 'CUSTOMER', 'var(--debtor)', 'var(--debtor-band)']];''',
    '''const BANDS = [['rules', 'RULES (CA-APPROVED)', 'var(--acct)', 'var(--acct-band)'], ['shared', 'BOOKS + CHART', 'var(--pc)', 'var(--shared-band)'], ['posting', 'POSTED ENTRIES', 'var(--creditor)', 'var(--creditor-band)'], ['billing', 'BILLING', 'var(--debtor)', 'var(--debtor-band)'], ['inventory', 'INVENTORY', 'var(--inv)', 'var(--inv-band)'], ['tax', 'TAX', 'var(--tax)', 'var(--tax-band)'], ['banking', 'BANKING', 'var(--bank)', 'var(--bank-band)']];''')
rep("const SIDE_LABEL = { purchase: 'Purchase voucher + books core', vendor: 'Vendor side', customer: 'Customer side', shared: 'Shared' };",
    "const SIDE_LABEL = { rules: 'Rules', posting: 'Posted entries', shared: 'Books + chart', billing: 'Billing', tax: 'Tax', inventory: 'Inventory', banking: 'Banking' };")
rep("${t.schema === 'fin' ? 'Finance' : 'Parties & Contacts'} · ${SIDE_LABEL[t.side]}", "${t.schema} · ${SIDE_LABEL[t.side]}")
rep("<p>${esc(t.doc)} <i class=\"n\">(his model's docstring)</i></p>", "<p>${esc(t.doc)} <i class=\"n\">(Aryan's model docstring)</i></p>${USE[t.name] ? `<p><b>Used by:</b> ${USE[t.name]}</p>` : ''}")
rep('''<h2>${esc(t.schema)}.${esc(t.name)}<small>''', '''<h2>${esc(t.name)}<small>''')
rep('''<span class="kind" style="background:${r.kind === 'pc' ? 'var(--pc-soft)' : 'var(--fin-soft)'};color:${r.kind === 'pc' ? 'var(--pc)' : 'var(--fin)'}">${r.kind === 'pc' ? 'foreign key into Parties & Contacts' : 'foreign key inside Finance'}</span>''',
    '''<span class="kind" style="background:var(--fin-soft);color:var(--fin)">foreign key ${r.from.split('.')[0] === r.to.split('.')[0] ? 'inside ' + r.from.split('.')[0] : 'from ' + r.from.split('.')[0] + ' into ' + r.to.split('.')[0]}</span>''')
# the intro panel
start = s.index('    det.innerHTML = `<h2>Manoj\'s Business Engine')
end = s.index('    return;\n  }\n  det.innerHTML = tableHTML(byId[selT], false);')
s = s[:start] + '''    det.innerHTML = `<h2>Aryan's accounting engine<small>what the diagram covers</small></h2>
      <div class="kpis"><span><b>${C.tables}</b>tables</span><span><b>${C.columns}</b>columns</span><span><b>${C.fks}</b>foreign keys</span><span><b>${C.checks}</b>checks</span><span><b>${C.unique + C.unique_idx}</b>unique keys</span><span><b>${C.triggers}</b>triggers</span><span><b>${C.functions}</b>functions</span><span><b>${API.routes.length}</b>API routes</span></div>
      <p>Five schemas of <code>foundry-erp/aikyat-business-engine-poc</code>, branch <code>accounting-anchor</code>, commit <code>47ab7f3</code> (10-Dec-2026, after PR #86–#90: tax check, set-up of series and items, billing and stock apart, P&amp;C creates a party, receipts through banking): <code>accounting_core</code> (the books, ${TABLES.filter(t => t.schema === 'accounting_core').length} tables), <code>accounting_billing</code> (${TABLES.filter(t => t.schema === 'accounting_billing').length}), <code>accounting_inventory</code> (${TABLES.filter(t => t.schema === 'accounting_inventory').length}) <code>accounting_tax</code> (${TABLES.filter(t => t.schema === 'accounting_tax').length}) and <code>accounting_banking</code> (${TABLES.filter(t => t.schema === 'accounting_banking').length}). Use <b>All · Books core · Billing, tax, stock, banking</b> at the top to see one part; books and the chart stay visible. Click a table for its keys, checks, triggers and columns; click a line for the link. Below: the API route by route, with real answers.</p>
      <div class="cols2"><div>
      <h3>In business words</h3>
      <ul>
        <li><b>A book</b> belongs to one own party (our company or a branch, a P&amp;C id). It has fiscal years of 12 monthly periods, each open or closed.</li>
        <li><b>The CA approves a posting rule</b> once per action (for example <code>invoice_approved</code>): which lines, from which facts, on which accounts. A change is a new version.</li>
        <li><b>On Approve, the app sends an entry</b>: its facts and the lines the rule gives. The engine checks the lines against the rule and posts them, or refuses with a code.</li>
        <li><b>A posted entry never changes.</b> A cancel or a delete is a reversal: a new entry with the sides swapped. The invoice number stays used.</li>
        <li><b>An invoice is a billing document</b> (since 8-Dec): saved as a draft, then approved. Approval takes the next number and posts the entry, all or nothing. Since 10-Dec the goods go out by their own call to inventory, and the engine checks each line's tax against its tax code. A credit note is against an approved invoice and never more than it.</li>
        <li><b>Tax</b> holds the GST codes and our GSTINs; <b>inventory</b> the items, each goods movement and the book's stock method (perpetual or periodic). Billing and inventory post through the books' own door; the books call no one.</li>
        <li><b>Banking</b> (10-Dec) records a customer's receipt or advance and hands back the entry to post; the app posts it in the books, then tells banking it is posted. Banking never writes to the books itself.</li>
      </ul>
      <h3>How this page was made</h3>
      <ul>
        <li>His 54 Alembic migrations were run unchanged on an empty PostgreSQL 18 database. Every table, column, key, check, index and trigger here was read from it. Nothing is typed by hand.</li>
        <li>The API part comes from the app's own OpenAPI (49 routes), and every example is a real answer: Event 001 was sent in-process (both ways: /entries and billing) to a throwaway copy of the database. No Docker, no server.</li>
      </ul>
      </div><div>
      <h3>The migrations behind these tables</h3>
      <ul>${Object.entries(MIG).map(([m, d]) => `<li><b>${m}</b> ${esc(d)}${TABLES.filter(t => t.mig === m).length ? ': ' + TABLES.filter(t => t.mig === m).length + ' tables' : ''}</li>`).join('')}</ul>
      <h3>His database functions (trigger bodies)</h3>
      ${DATA.functions.map(f => `<details class="fn"><summary>${esc(f.name)}(${esc(f.args)}) · ${esc(f.lang)}</summary><pre>${esc(f.body)}</pre></details>`).join('')}
      </div></div>`;
''' + s[end:]
rep('''  const groups = [['purchase', 'Purchase voucher + books core', 'var(--acct)'], ['vendor', 'Vendor tables', 'var(--creditor)'], ['customer', 'Customer tables', 'var(--debtor)'], ['shared', 'Shared tables', 'var(--pc)']];''',
    '''  const groups = [['shared', 'Books and chart', 'var(--pc)'], ['rules', 'Rules', 'var(--acct)'], ['posting', 'Posted entries', 'var(--creditor)'], ['billing', 'Billing', 'var(--debtor)'], ['inventory', 'Inventory', 'var(--inv)'], ['tax', 'Tax', 'var(--tax)'], ['banking', 'Banking', 'var(--bank)']];''')
rep('''  const groups = [['purchase', 'Purchase + books', 'var(--acct)'], ['vendor', 'Vendor', 'var(--creditor)'], ['customer', 'Customer', 'var(--debtor)'], ['shared', 'Shared', 'var(--pc)']];''',
    '''  const groups = [['shared', 'Books + chart', 'var(--pc)'], ['rules', 'Rules', 'var(--acct)'], ['posting', 'Posted entries', 'var(--creditor)'], ['billing', 'Billing', 'var(--debtor)'], ['inventory', 'Inventory', 'var(--inv)'], ['tax', 'Tax', 'var(--tax)'], ['banking', 'Banking', 'var(--bank)']];''')
rep("${esc(t.schema === 'pc' ? 'pc.' + t.name : t.name)}", "${esc(t.name)}")
# API renderer
rep('// ───────────────────────────── go ─────────────────────────────',
    io.open(sys.argv[3], encoding='utf-8').read() + '\n// ───────────────────────────── go ─────────────────────────────')
rep('layout(); renderTables(); renderRels(); renderList(); renderDetails(); renderReference(); drawMini(); fit();',
    'layout(); renderTables(); renderRels(); renderList(); renderDetails(); renderApi(); renderReference(); drawMini(); fit();')
io.open(dst, 'w', encoding='utf-8').write(s)
print('ok', len(s))
