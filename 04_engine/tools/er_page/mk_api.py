"""The API part of the accounting engine page: every /accounting-core, /accounting-billing, /accounting-tax and
/accounting-inventory route from the app's own OpenAPI (49 on 10-Dec, accounting-anchor 47ab7f3; + /accounting-banking), each with
what it means (business + engineer words, tables), every field its body takes, and the engine's real answers.

Usage: python mk_api.py <openapi.json> <flow.json> <page.html in/out>
  openapi.json: app.openapi() of backend.entrypoints.api.main (no server needed).
  flow.json:    the calls and real answers recorded by be_flow.py (Event 001 sent in-process to a throwaway database).
The page must hold the placeholder /*__API__*/null (er_tpl_accounting_core.html).
Then wrap it into ../../er/accounting_core_er.html and run add_our_app.py (our app's section, the screen view, the P&C band)."""
import json
import re
import sys

spec = json.load(open(sys.argv[1], encoding='utf-8'))
flow = json.load(open(sys.argv[2], encoding='utf-8'))
COMP = spec['components']['schemas']

W, R, S, BI, IN, TX, BK = 'write', 'read', 'setup', 'billing', 'inventory', 'tax', 'banking'
POST_READS = ['book', 'period', 'account', 'event_type', 'posting_rule', 'posting_rule_line', 'journal_entry']
META = {
    ('POST', '/accounting-core/entries'): (W, 'Post an entry: the one write door',
        'On <b>Approve</b>, the app sends the voucher as an entry: its facts and the lines the CA-approved rule gives. The engine checks the lines against the rule, then records them in the books, or refuses with a code and a reason. Sending the same voucher again never posts twice. A manual journal (no rule) comes through the same door.',
        'Header + lines (common form v0.2). With <code>event_type</code> + <code>rule_version</code> the lines must equal what the approved rule gives from <code>facts</code> (<code>lines_do_not_match_rule</code>). <code>source_key</code> = our record\'s UUID: same key + same body → 200 and the first entry; same key + changed body → <code>source_key_reused</code>. Manual: <code>Idempotency-Key</code> header. Saved in one transaction; a deferred trigger checks Dr = Cr. <code>app_extras</code> is refused since 8-Dec (<code>app_extras_not_supported</code>), even <code>{}</code> or null. Billing and inventory post through this same code in-process.',
        ['journal_entry', 'journal_line', 'line_fact', 'invoice_number'], POST_READS),
    ('POST', '/accounting-core/entries/{journal_entry_id}/reverse'): (W, 'Cancel or delete: reverse an entry once',
        'A posted voucher is never edited or deleted. To cancel it, the engine posts a <b>reversal</b>: the same lines with Dr and Cr swapped, with a reason, by a maker and a checker. The invoice number stays used.',
        'New <code>journal_entry</code> with <code>reverses_entry_id</code> and <code>reversal_reason</code>; narration "Reversal: &lt;reason&gt;". Unique on <code>reverses_entry_id</code>: a second reversal → <code>entry_already_reversed</code>. <code>on</code> sets its date (default: the original\'s date).',
        ['journal_entry', 'journal_line', 'line_fact'], ['journal_entry', 'journal_line', 'period']),
    ('POST', '/accounting-core/rules/{event_type}/lines'): (R, 'Preview the lines (nothing stored)',
        'Before Approve, the screen can ask the engine: "from these facts, which lines will the rule make?" Nothing is saved. A closed period or a used invoice number comes back as a warning.',
        'Same code as posting (the SDK\'s <code>apply_rule</code>) inside a rolled-back savepoint. <code>accounts</code> picks an allowed account by line number, e.g. <code>{"2": "&lt;Sales – Export&gt;"}</code>. The answer\'s lines can be sent as they are to POST /entries.',
        [], ['event_type', 'posting_rule', 'posting_rule_line', 'account', 'period', 'invoice_number']),
    ('GET', '/accounting-core/books'): (R, 'The books (for "From")',
        'The books of the workspace: one per own party (our company, a branch). The app keeps the book of the company the user picked.',
        'All <code>book</code> rows of the workspace (row-level security on <code>workspace_id</code>).', [], ['book']),
    ('GET', '/accounting-core/books/{book_id}/accounts'): (R, 'The accounts (ledgers)',
        'The ledgers a voucher can post to, with their nature (asset, liability, income …) and whether they are a control account with a party page (Trade Receivables).',
        'Accounts are kept per <b>workspace</b>, not per book (<code>account</code> has no <code>book_id</code>). <code>control</code> = <code>subledger_type</code> is not <code>none</code>. Filters <code>nature</code>, <code>postable</code>.', [], ['book', 'account']),
    ('GET', '/accounting-core/books/{book_id}/periods'): (R, 'The months, open or closed',
        'Each month of the fiscal year and whether it is open. A voucher dated in a closed month is refused.',
        '<code>period</code> rows of the book\'s <code>fiscal_year</code>; <code>year</code> = the fiscal year starting in that year.', [], ['book', 'fiscal_year', 'period']),
    ('GET', '/accounting-core/rules/{event_type}'): (R, 'The approved rule',
        'What the CA approved for this action: the facts it needs and, per line, the side, the amount, and the fixed account or the accounts the user may pick (with the default first).',
        'The <code>event_type</code>\'s facts + the approved <code>posting_rule</code> version and its <code>posting_rule_line</code>s, with account names.', [], ['event_type', 'posting_rule', 'posting_rule_line', 'account']),
    ('GET', '/accounting-core/entries/{journal_entry_id}'): (R, 'One entry',
        'The voucher as the books hold it: header, facts, lines with account names and bills.',
        'Entry + lines + <code>line_fact</code>; <code>to_suspense</code> if a line is on Suspense. (<code>app_extras</code> and <code>event_id</code> are gone since 8-Dec.)', [], ['journal_entry', 'journal_line', 'line_fact', 'account']),
    ('GET', '/accounting-core/entries'): (R, 'Find the entry of our record',
        'Our app asks: "what did my voucher post?" by its own record id. Lets the app show its screen again from the engine alone.',
        'Lookup by <code>source_key</code> (index <code>journal_entry_key_lookup</code>); optional <code>source</code>. A billing invoice\'s key is its <code>document_id</code>; a stock movement\'s is its own <code>source_key</code>.', [], ['journal_entry', 'journal_line', 'line_fact', 'account']),
    ('GET', '/accounting-core/books/{book_id}/entries'): (R, 'The book\'s entries (day book)',
        'Every voucher of the book, newest first, with its total: Tally\'s Day Book.',
        'Page of <code>{entries, next_cursor}</code>; filters <code>source_app</code>, <code>from</code>, <code>to</code>; <code>reversed</code> flag.', [], ['journal_entry', 'journal_line']),
    ('GET', '/accounting-core/books/{book_id}/party-ledger'): (R, 'A party\'s ledger',
        'One customer\'s page in Trade Receivables, with a running balance: Tally\'s Ledger Vouchers for a party.',
        '<code>journal_line</code>s with <code>subledger_party_id</code> = party on that control account; opening, running and closing balance carried across pages.', [], ['journal_line', 'journal_entry']),
    ('GET', '/accounting-core/books/{book_id}/open-items'): (R, 'A party\'s unpaid bills',
        'The bills still open for a customer, with due dates: Tally\'s Bills Receivable / bill-wise details.',
        'Bill lines (<code>line_fact</code>) and what offsets them by reference; one total per account. Settlements come later ("round 3").', [], ['line_fact', 'journal_line']),
    ('GET', '/accounting-core/books/{book_id}/trial-balance'): (R, 'Trial balance',
        'Every ledger\'s balance on a date; debits equal credits.',
        'Sum of signed <code>journal_line</code> amounts per account up to <code>as_of</code>; accounts with no balance are left out.', [], ['journal_line', 'account']),
    ('GET', '/accounting-core/books/{book_id}/counterparty-totals'): (R, 'An account by party',
        'One account\'s balance split by party, for example sales by customer.',
        'Sum per <code>counterparty_id</code> of the account\'s lines up to <code>as_of</code>.', [], ['journal_line']),
    ('GET', '/accounting-core/vocabulary'): (R, 'The engine\'s words',
        'The engine\'s own words (own party, counterparty, bill, narration …) and what each means. Each app keeps its own map from its words to these.',
        '<code>vocabulary_word</code> rows of the workspace.', [], ['vocabulary_word']),
    ('GET', '/accounting-core/field-report'): (R, 'Fields the engine refused (the field report)',
        'What apps keep sending that the engine has no place for: each unknown field, per app and route, with how often and when. The accounting team reads it to decide where such a field belongs.',
        'Every body field the schema does not name is refused 422 <code>unknown_field</code> (never dropped) and counted in <code>field_report</code> (one row per workspace, source app, route, field). Free objects (<code>facts</code>, <code>details</code>, <code>source_refs</code>) take any field. Page of <code>{rows, next_cursor}</code>.', [], ['field_report']),
    ('POST', '/accounting-core/books'): (S, 'Create a book',
        'Open books for an own party (a company or branch) in INR or USD.',
        'New <code>book</code>; no Suspense account is made for it.', ['book'], []),
    ('POST', '/accounting-core/books/{book_id}/fiscal-years'): (S, 'Add a fiscal year',
        'Add a year (April to March for India) with its 12 months, all open.',
        '<code>fiscal_year</code> + 12 <code>period</code> rows; <code>fiscal_year_exists</code> if it is there.', ['fiscal_year', 'period'], ['book']),
    ('POST', '/accounting-core/books/{book_id}/periods/{on}/close'): (S, 'Close a month',
        'Close the month holding this date; nothing can be posted into it. Refused while Suspense has a balance.',
        'Locks the <code>period</code> FOR UPDATE; <code>suspense_not_cleared</code>. Months close in order.', ['period'], ['book', 'journal_line']),
    ('POST', '/accounting-core/books/{book_id}/periods/{on}/open'): (S, 'Re-open a month',
        'Re-open a closed month; later months must be re-opened first.',
        'Sets <code>period.status</code> = open, newest first.', ['period'], ['book']),
    ('POST', '/accounting-core/accounts'): (S, 'Add an account',
        'Add a ledger to the chart: its name, nature, and whether it is a control account with party pages.',
        'New <code>account</code> for the workspace. A control account must be asset / liability / equity and takes no manual journal (check <code>account_control_rules</code>).', ['account'], []),
    # ── billing (8-Dec, PR #75) ──
    ('POST', '/accounting-billing/documents'): (BI, 'Save an invoice or credit note as a draft',
        'The salesperson\'s invoice is kept as a <b>draft</b>: customer, dates, GSTINs, each line with item, quantity, rate, taxable value and the tax amounts. A draft has no number and nothing is in the books yet. Anything the books do not need (HSN, payment terms, order no.) goes in <code>details</code>.',
        'New <code>document</code> (status draft, version 1) + <code>document_line</code>s; taxable, tax and total summed from the lines. The engine never calculates tax: send the amounts per component (<code>cgst</code>, <code>sgst</code>, <code>igst</code>). Kinds that post: invoice, service_invoice, credit_note, cash_memo_summary. A credit note names <code>against_document_id</code> and each line <code>against_line_id</code>; our GSTIN, customer, their GSTIN and place of supply are copied from the invoice.',
        ['document', 'document_line'], ['book', 'item', 'tax_code', 'document']),
    ('PUT', '/accounting-billing/documents/{document_id}'): (BI, 'Save the draft again',
        'Edit a draft and save it whole. If someone else saved it in the meantime, the save is refused so nothing is overwritten.',
        'Replaces the fields and lines if <code>version</code> is still the one read; else 409 <code>document_changed</code>. Each save raises the version. Only a draft changes (<code>document_not_draft</code>).',
        ['document', 'document_line'], ['book', 'item', 'tax_code', 'document']),
    ('GET', '/accounting-billing/documents/{document_id}'): (BI, 'One document',
        'The invoice or credit note with its lines, status, number (once approved) and the entry it posted.',
        '<code>document</code> + its <code>document_line</code>s; <code>journal_entry_id</code> and <code>reversal_entry_id</code> link to the books.', [], ['document', 'document_line']),
    ('GET', '/accounting-billing/documents'): (BI, 'The book\'s documents',
        'All invoices or credit notes of the book, newest first: the sales register.',
        'Page of <code>{documents, next_cursor}</code>; filters <code>kind</code>, <code>status</code>.', [], ['document', 'document_line', 'book']),
    ('GET', '/accounting-billing/documents/{document_id}/preview'): (BI, 'Preview the entry',
        'Before approval: the entry this invoice would post and the number it would take. After approval: the entry it did post (and its reversal if cancelled).',
        'Draft: the books\' <code>preview_lines</code> on the facts billing builds (rolled back, stores nothing), <code>final</code> false. Approved / cancelled: <code>final</code> true with <code>entry</code> and <code>reversal</code> read from the books.', [], ['document', 'document_line', 'number_series', 'posting_rule', 'posting_rule_line', 'account', 'period', 'journal_entry', 'journal_line']),
    ('POST', '/accounting-billing/documents/{document_id}/approve'): (BI, 'Approve: number and entry together',
        'The manager approves: the invoice takes the next number of its series and its entry is posted, <b>all or nothing</b>. Before that the engine checks each line\'s tax against its tax code (10-Dec). A refusal leaves the number unused. Approving twice gives the same invoice. <b>Goods no longer go out here</b> (10-Dec): the app sends them to inventory with its own call.',
        'One transaction: locks the document and its <code>number_series</code> row, re-runs the tax check (<code>tax_invalid</code>), builds the facts for the kind\'s rule (<code>invoice_approved</code> v2 …), posts through the books\' own <code>write_entry</code> with <code>source_key</code> = <code>document_id</code>, sets status approved. A credit or debit note is checked against its invoice (locked). Body: only <code>approved_by</code>; <code>issue_goods</code> → <code>unknown_field</code> since PR #89. <code>series_full</code> when the series has no numbers left.',
        ['document', 'number_series', 'journal_entry', 'journal_line', 'line_fact', 'invoice_number'], ['document_line', 'book', 'posting_rule', 'posting_rule_line', 'item', 'tax_code', 'tax_component']),
    ('POST', '/accounting-billing/documents/{document_id}/cancel'): (BI, 'Cancel a document',
        'A draft is simply cancelled. An approved invoice is reversed in the books and its number stays used. <b>Its goods stay out</b> (10-Dec): the app sends a return movement against the issue. An invoice with an approved credit or debit note must have the note cancelled first.',
        'Approved: <code>reverse_entry</code> on its entry; <code>reversal_entry_id</code> set; status cancelled. No stock movement. <code>invoice_has_credit_notes</code>, <code>invoice_has_debit_notes</code>, <code>debit_note_credited</code>.',
        ['document', 'journal_entry', 'journal_line', 'line_fact'], ['document_line']),
    ('GET', '/accounting-billing/series'): (BI, 'The book\'s number series',
        'Every number series of the book: invoice, credit note, debit note …, with its prefix, width and next number.',
        '<code>number_series</code> rows of the book (one per kind, GSTIN and fiscal year).', [], ['number_series', 'book']),
    ('POST', '/accounting-billing/series'): (BI, 'Set up a number series',
        'Like Tally\'s voucher numbering: a prefix (SI/27-28/), a width and the first number, for one kind and year. The start is set only now; a series is never changed afterwards. A new prefix starts with the next year.',
        'New <code>number_series</code> with <code>made_by</code> (acct_0051). One per kind, book and year: 409 <code>series_exists</code>. The book must have the fiscal year (<code>fiscal_year_not_found</code>). <code>series_start_invalid</code> if the start does not fit the width.', ['number_series'], ['book', 'fiscal_year']),
    ('GET', '/accounting-billing/series/{kind}/peek'): (BI, 'The next number',
        'Which number the next approved invoice (or credit note) will take. Nothing is taken.',
        'One <code>number_series</code> per workspace, book, kind and fiscal year: <code>prefix</code> + <code>next_number</code> padded to <code>width</code>. <code>series_not_found</code> if none.', [], ['number_series', 'book']),
    # ── tax (J-016) ──
    ('GET', '/accounting-tax/codes'): (TX, 'Tax codes',
        'The GST rates the app can put on a line (GST 18 %, GST 0 %), each with its parts: CGST + SGST inside the state, IGST across states.',
        '<code>tax_code</code> + its <code>tax_component</code>s (kind, rate). Read only; seeded by migration 0045.', [], ['tax_code', 'tax_component']),
    ('GET', '/accounting-tax/registrations'): (TX, 'Our tax registrations',
        'Our own GSTIN per state (UAT Valves, Karnataka 29AAECU0000U1Z1).',
        '<code>tax_registration</code> rows of the workspace\'s own parties. Read only.', [], ['tax_registration']),
    # ── inventory ──
    ('GET', '/accounting-inventory/items'): (IN, 'Items',
        'The items an invoice line can name: goods (Hydraulic Valve) or a service (Installation), with unit, HSN / SAC and default tax code.',
        '<code>item</code> rows. <code>standard_cost</code> (was <code>sample_cost</code>, renamed 10-Dec) is the cost a goods movement posts at: a fixed cost, not a valuation.', [], ['item']),
    ('POST', '/accounting-inventory/items'): (IN, 'Create an item',
        'Like Tally\'s stock item: name, goods or service, unit, HSN / SAC, default tax code and a standard cost for goods. Anything else (stock group, part number) goes in <code>details</code>.',
        'New <code>item</code>. Name unique per workspace by <code>lower(btrim(name))</code>: 409 <code>item_name_taken</code> (inner spaces still count). With <code>source_app</code> + <code>source_key</code>: the same item again → 200; other facts → <code>source_key_reused</code>.', ['item'], ['tax_code']),
    ('PUT', '/accounting-inventory/items/{item_id}'): (IN, 'Change an item',
        'Name, unit, HSN, tax code and cost may change for future documents; past documents keep what they had. Goods or service is fixed once the item is used.',
        'Updates <code>item</code>. <code>item_kind_fixed</code> once on a line or a movement.', ['item'], ['document_line', 'stock_movement']),
    ('DELETE', '/accounting-inventory/items/{item_id}'): (IN, 'Delete an unused item',
        'Only an item never used. A used one is kept; deactivate it instead.',
        'Deletes <code>item</code>; 409 <code>item_in_use</code> if a billing line or a movement names it (the line\'s foreign key).', ['item'], ['document_line', 'stock_movement']),
    ('POST', '/accounting-inventory/items/{item_id}/deactivate'): (IN, 'Deactivate an item',
        'The item can\'t go on a new invoice line or a new issue; credit notes, debit notes and returns against existing lines still may. It keeps its name.',
        '<code>item.active</code> = false; new lines and issues → <code>item_inactive</code>.', ['item'], []),
    ('POST', '/accounting-inventory/movements'): (IN, 'Goods out or back: the app\'s own call',
        'Since 10-Dec the only way goods leave or come back: with the invoice (name its line), on a delivery challan, or as a return note. The app issues each invoice line once. Under perpetual stock each movement posts its cost; a return comes back at the cost it left at.',
        'New <code>stock_movement</code> (quantity signed: out negative). Perpetual: posts <code>goods_issued</code> (Dr Cost of Goods Sold, Cr Inventory) or <code>goods_returned</code> at <code>quantity × cost</code> through the books\' write door with the same <code>source_key</code>. Periodic: the movement only. A return names <code>returns_movement_id</code> and never exceeds what is left of the issue. <code>source_document_line_id</code> (renamed 10-Dec) is a plain reference to the invoice line, no foreign key: inventory does not check it.',
        ['stock_movement', 'journal_entry', 'journal_line'], ['item', 'book', 'book_setting', 'posting_rule', 'posting_rule_line']),
    ('GET', '/accounting-inventory/settings/{book_id}'): (IN, 'The book\'s stock method',
        'Whether the book keeps stock perpetually (cost posted on each movement) or periodically (stock set by a count).',
        '<code>book_setting.stock_method</code>; null if not set.', [], ['book_setting', 'book']),
    ('PUT', '/accounting-inventory/settings/{book_id}'): (IN, 'Set the stock method',
        'Choose perpetual or periodic for the book. Only new movements follow a change.',
        'Upsert of <code>book_setting</code> with <code>changed_by</code> and the time.', ['book_setting'], ['book']),
    # ── banking (10-Dec, PR #90) ──
    ('POST', '/accounting-banking/receipts'): (BK, 'Record a receipt or an advance (step 1 of 3)',
        'Money from a customer: a <b>receipt</b> against bills (with TDS and bank charges) or an <b>advance</b> before any bill. Banking records it, approved, and hands back the entry to post. It never posts by itself.',
        'New <code>receipt</code> + <code>receipt_allocation</code> rows, state <code>awaiting_posting</code>, with <code>posting_request</code> (header + lines for POST /core/entries). Number once per book, case ignored: the same again → 200. Money beyond the allocations needs <code>excess_as</code> (<code>excess_not_placed</code>); <code>maker_is_checker</code>.', ['receipt', 'receipt_allocation'], ['book', 'account', 'posting_rule', 'posting_rule_line']),
    ('POST', '/accounting-banking/receipts/{receipt_id}/posted'): (BK, 'Mark a receipt posted (step 3 of 3)',
        'After the books took the entry, the app tells banking which entry it was.',
        'Sets <code>journal_entry_id</code> and state <code>posted</code>; safe to send again.', ['receipt'], ['journal_entry']),
    ('GET', '/accounting-banking/receipts'): (BK, 'Receipts (filter by state)',
        'The receipts of a book; with <code>state=awaiting_posting</code>, the half-done ones to finish.',
        '<code>receipt</code> rows with allocations and, while awaiting posting, the <code>posting_request</code> to send again.', [], ['receipt', 'receipt_allocation']),
    ('GET', '/accounting-banking/receipts/{receipt_id}'): (BK, 'One receipt',
        'A receipt with its allocations and state.', '<code>receipt</code> + <code>receipt_allocation</code>.', [], ['receipt', 'receipt_allocation']),
    ('POST', '/accounting-banking/adjustments'): (BK, 'Adjust an advance or credit against an invoice',
        'Moves an advance (<code>advance_adjusted</code>) or an on-account credit (<code>credit_applied</code>) to an invoice, like Tally\'s Agst Ref on an advance.',
        'New <code>adjustment</code>, state <code>awaiting_posting</code>, with its <code>posting_request</code>. <code>app_key</code>: the same body again → 200; another → <code>app_key_reused</code>.', ['adjustment'], ['book', 'account', 'posting_rule']),
    ('POST', '/accounting-banking/adjustments/{adjustment_id}/posted'): (BK, 'Mark an adjustment posted',
        'After the books took the entry.', 'Sets <code>journal_entry_id</code>, state <code>posted</code>.', ['adjustment'], ['journal_entry']),
    ('GET', '/accounting-banking/adjustments'): (BK, 'Adjustments', 'The adjustments of a book, by state.', '<code>adjustment</code> rows.', [], ['adjustment']),
    ('GET', '/accounting-banking/adjustments/{adjustment_id}'): (BK, 'One adjustment', 'An adjustment and its state.', '<code>adjustment</code>.', [], ['adjustment']),
}
ORDER = [k for k in META]
PREFIXES = ('/accounting-core', '/accounting-billing', '/accounting-tax', '/accounting-inventory', '/accounting-banking')


def ref(s):
    return COMP[s['$ref'].split('/')[-1]], s['$ref'].split('/')[-1]


def tname(s):
    if '$ref' in s:
        return s['$ref'].split('/')[-1]
    if 'anyOf' in s:
        ts = [tname(x) for x in s['anyOf'] if x.get('type') != 'null']
        return ' | '.join(ts) + (' | null' if any(x.get('type') == 'null' for x in s['anyOf']) else '')
    t = s.get('type', 'any')
    if t == 'array':
        return f"list of {tname(s.get('items', {}))}"
    if t == 'string' and s.get('format'):
        return s['format']
    if 'enum' in s:
        return ' | '.join(map(str, s['enum']))
    return t


def fields(schema, prefix='', depth=0):
    out = []
    req = set(schema.get('required', []))
    for name, s in schema.get('properties', {}).items():
        f = prefix + name
        out.append({'f': f, 'type': tname(s), 'req': name in req, 'desc': s.get('description', '') or s.get('title', '') if s.get('description') else ''})
        inner = s
        if 'anyOf' in s:
            refs = [x for x in s['anyOf'] if '$ref' in x]
            inner = refs[0] if refs else s
        if inner.get('type') == 'array':
            inner = inner.get('items', {})
            f += '[]'
        if '$ref' in inner and depth < 3:
            out += fields(ref(inner)[0], f + '.', depth + 1)
    return out


def match(tpl, path):
    return re.fullmatch(re.sub(r'\{[^}]+\}', '[^/]+', tpl), path) is not None


routes = []
for key in ORDER:
    method, path = key
    op = spec['paths'][path][method.lower()]
    group, title, biz, eng, writes, reads = META[key]
    params = [{'name': p['name'], 'in': p['in'], 'required': p.get('required', False), 'type': tname(p.get('schema', {})),
               'desc': p.get('description') or p.get('schema', {}).get('description', '')} for p in op.get('parameters', [])]
    body, body_name = [], ''
    rb = op.get('requestBody', {}).get('content', {}).get('application/json', {}).get('schema')
    if rb:
        sch, body_name = ref(rb)
        body = fields(sch)
    responses = [{'code': c, 'desc': (r.get('description') or '').split('\n')[0]} for c, r in op['responses'].items() if c != '422' or 'Refused' in r.get('description', '')]
    if not any(x['code'] == '422' for x in responses):
        responses.append({'code': '422', 'desc': 'A body or parameter of the wrong shape: FastAPI\'s list of the fields at fault'})
    examples = [dict(x, trimmed=x['step'] in ('Read the periods (open / closed)', "The engine's words")) for x in flow
                if x['method'] == method and match(path, x['path']) and not (path == '/accounting-core/entries' and method == 'GET' and x['path'] != path)]
    if method == 'GET' and path == '/accounting-core/entries':
        examples = [x for x in flow if x['method'] == 'GET' and x['path'] == path]
    routes.append({'method': method, 'path': path, 'group': group, 'title': title, 'biz': biz, 'eng': eng, 'writes': writes, 'reads': reads,
                   'deprecated': bool(op.get('deprecated')), 'params': params, 'body': body, 'bodyName': body_name,
                   'responses': responses, 'examples': examples})
assert len(routes) == sum(1 for p, v in spec['paths'].items() if p.startswith(PREFIXES) for _ in v), 'a route is missing'

EXPECT = {  # step: (status, code) as Aryan's brief or the common form says
    'Post the entry on Approve': (201, None), 'Send the same voucher again (retry)': (200, None),
    'Same invoice number on a new record': (422, 'repeated_invoice_no'), 'Same key, changed values': (422, 'source_key_reused'),
    'Maker is the checker': (422, 'maker_is_checker'), 'Lines that differ from the rule': (422, 'lines_do_not_match_rule'),
    'An account the rule does not allow (Cash for income)': (422, 'account_not_allowed'), 'No source_key': (422, 'source_key_required'),
    'A field missing (FastAPI\'s own 422)': (422, None), 'Manual journal without Idempotency-Key': (422, 'idempotency_key_required'),
    'Manual journal (Journal voucher)': (201, None), 'Manual journal on a control account': (422, 'manual_journal_not_allowed'),
    'Cancel the invoice (reversal)': (201, None), 'Reverse it again': (422, 'entry_already_reversed'),
    'Post into the closed month': (422, 'period_closed'), 'Sending app_extras (removed 8-Dec)': (422, 'app_extras_not_supported'),
    'Save the invoice as a draft (no number, nothing posted)': (201, None), 'Save the draft again (version 1)': (200, None),
    'Save it with the old version again': (409, 'document_changed'),
    'Approve again (double click)': (200, None), 'Save a draft with no customer': (201, None), 'Approve it': (422, 'customer_required'),
    'Save another draft': (201, None), 'Approve with maker = checker': (422, 'maker_is_checker'),
    'Save a credit note against the invoice (10 valves)': (201, None), 'Approve the credit note': (200, None),
    'A second credit note for 95 valves': (201, None), 'Approve it (more than is left)': (422, 'credit_exceeds_invoice'),
    'A credit note with another GSTIN': (422, 'credit_note_mismatch'), 'Cancel the invoice while it has a credit note': (422, 'invoice_has_credit_notes'),
    'Goods out on a delivery challan (5 valves)': (201, None), 'Send the same movement again': (200, None),
    "2 valves come back (return at the issue's cost)": (201, None), 'Return 10 of that issue': (422, 'return_exceeds_issue'),
    'Move a service item': (422, 'item_not_goods'), 'A movement with no source_key': (422, 'source_key_required'),
    'Cancel the credit note (reversal)': (200, None), 'No X-Workspace-Id header': (400, 'workspace_required'),
    'An unknown field on an invoice line (godown)': (422, 'unknown_field'), 
    'Send the same draft again (same app key)': (200, None), 'Same app key, another amount': (422, 'source_key_reused'),
    'Change the app key on the draft': (422, 'source_key_fixed'), 'A line naming Cash as its Sales ledger': (422, 'income_account_not_allowed'),
    'A debit note with no reason': (422, 'reason_required'), 'Save a debit note against the invoice (200 a valve more)': (201, None),
    'Approve the debit note (DN number + entry, no goods)': (200, None), 'Cancel the debit note (reversal)': (200, None),
    'Approve with issue_goods (removed 10-Dec)': (422, 'unknown_field'), 'Approve: number + entry, all or nothing (no goods)': (200, None),
    "Goods out for the invoice: the app's own call": (201, None), 'Tax that is not 18% (SGST 0)': (422, 'tax_invalid'),
    'A line with no tax code': (422, 'tax_invalid'), 'Cancel the invoice: its entry only': (200, None),
    'Goods back for the cancelled invoice (return against the issue)': (201, None),
    'A second invoice (to be paid)': (201, None), 'Approve the second invoice': (200, None), '1. Record an advance (banking: awaiting posting)': (201, None),
    'Record it again (same number)': (200, None), '2. Post its posting_request to the books': (201, None), '3. Tell banking it is posted': (200, None),
    'Adjust the advance against the invoice': (201, None), 'Post the adjustment': (201, None), 'Mark the adjustment posted': (200, None),
    'A receipt with maker = checker': (422, 'maker_is_checker'), 'A receipt with money left over and no excess_as': (422, 'excess_not_placed'),
    'A receipt allocating more than is open (recorded)': (201, None), 'Post it: the books refuse it': (422, 'allocation_exceeds_open'),
    'Receive the rest: 4,90,000 against the invoice': (201, None), 'Post the receipt': (201, None), 'Mark the receipt posted': (200, None),
    "Next year's series before the book has 2027-28": (422, 'fiscal_year_not_found'), 'Add fiscal year 2027-28 to the book': (201, None),
    "Set up next year's invoice series, starting at 0420": (201, None), 'The same series again': (409, 'series_exists'),
    'Create a stock item': (201, None), 'Send the same item again': (200, None),
    'Another item with that name (other case, outer spaces)': (409, 'item_name_taken'), 'A name that differs only by an inner space': (201, None),
    'Delete an item used on an invoice': (409, 'item_in_use'), 'P&C: create a customer (Tally ledger)': (201, None),
    'P&C: send it again': (200, None), 'P&C: no address': (422, 'address_required'), 'P&C: attach our ledger id to Ganesh': (201, None),
}
PART2 = next(i for i, x in enumerate(flow) if x['path'].startswith('/accounting-tax'))  # where the billing part starts


def lines_txt(ls):
    return ' · '.join(f"{'Dr' if l['side'] == 'debit' else 'Cr'} {l.get('account_name') or ACC.get(l['account_id'], '?')} {l['amount']}" for l in ls)


ACC = {}
for x in flow:
    if x['path'].endswith('/accounts') and x['method'] == 'GET' and isinstance(x['response'], list):
        ACC = {a['account_id']: a['name'] for a in x['response']}


def result(x):
    r = x['response']
    if isinstance(r, dict) and 'receipt_id' in r:
        return f"{r['kind']} {r['number']} · {r['received']} · {r['state']}" + (f" · to post: {lines_txt(r['posting_request']['lines'])}" if r.get('posting_request') else '')
    if isinstance(r, dict) and 'adjustment_id' in r:
        return f"{r['kind']} {r['from_reference']} → {r['invoice_reference']} · {r['amount']} · {r['state']}"
    if isinstance(r, list) and r and 'receipt_id' in r[0]:
        return f"{len(r)} awaiting: " + ', '.join(f"{x['number']}" for x in r)
    if isinstance(r, list) and r and 'number_series_id' in r[0]:
        return ' · '.join(f"{x['prefix']}{str(x['next_number']).zfill(x['width'])}" for x in r if x['kind'] in ('invoice', 'credit_note', 'debit_note'))
    if isinstance(r, dict) and 'number_series_id' in r:
        return f"{r['kind']} {r['fiscal_year']}: next {r['prefix']}{str(r['next_number']).zfill(r['width'])}"
    if isinstance(r, dict) and 'item_id' in r and 'standard_cost' in r:
        return f"{r['name']} ({r['kind']}) · cost {r['standard_cost']}"
    if isinstance(r, dict) and 'party_id' in r and 'legal_name' in r:
        return f"{r['legal_name']} · " + ', '.join(i['value'] for i in r.get('identifiers', []))
    if isinstance(r, dict) and set(r) >= {'party_id', 'source_app', 'source_key'}:
        return f"{r['source_app']} key {r['source_key']} → party {r['party_id'][:8]}…"
    if isinstance(r, dict) and 'final' in r:
        if r['final']:
            return f"final: posted {r['document']['number']}: " + lines_txt(r['entry']['lines'])
        return f"would take {r['number']}: " + lines_txt(r['preview']['lines'])
    if isinstance(r, dict) and 'document_id' in r and 'status' in r:
        return f"{r['kind']} {r['number'] or '(no number)'} · {r['status']} · v{r['version']} · total {r['total']}"
    if isinstance(r, dict) and 'rows' in r and r['rows'] and 'field' in r['rows'][0]:
        return ' · '.join(f"{w['field']} on {w['route']} ×{w['count']}" for w in r['rows'])
    if isinstance(r, dict) and 'documents' in r:
        return f"{len(r['documents'])} documents"
    if isinstance(r, dict) and 'stock_movement_id' in r:
        return f"{r['kind']} {abs(float(r['quantity'])):g} @ {r['cost_per_unit']} · {r['stock_method']} · {'entry posted' if r['journal_entry_id'] else 'no entry'}"
    if isinstance(r, dict) and 'stock_method' in r:
        return f"stock method: {r['stock_method'] or 'not set'}"
    if isinstance(r, dict) and set(r) == {'number'}:
        return f"next: {r['number']}"
    if isinstance(r, list) and r and 'code' in r[0] and 'components' in r[0]:
        return ' · '.join(f"{c['code']} ({', '.join(p['kind'] + ' ' + str(p['rate']) for p in c['components'])})" for c in r)
    if isinstance(r, list) and r and 'tax_number' in r[0]:
        return ' · '.join(f"{g['tax_number']} {g['subdivision']}" for g in r)
    if isinstance(r, list) and r and 'item_id' in r[0]:
        return ' · '.join(f"{i['name']} ({i['kind']})" for i in r)
    if isinstance(r, dict) and 'total_debit' in r:
        return f"Dr {r['total_debit']} = Cr {r['total_credit']}"
    if isinstance(r, dict) and 'closing' in r:
        return f"closing {r['closing']} {r['closing_side']}"
    if isinstance(r, dict) and 'lines' in r and 'journal_entry_id' in r:
        return ' · '.join(f"{'Dr' if l['side'] == 'debit' else 'Cr'} {l['account_name']} {l['amount']}" for l in r['lines'])
    if isinstance(r, dict) and 'posting_rule_id' in r:
        return f"rule v{r['version']}: {len(r['facts'])} facts, {len(r['lines'])} lines"
    if isinstance(r, dict) and 'lines' in r:
        return f"{len(r['lines'])} lines, {len(r.get('warnings', []))} warnings"
    if isinstance(r, dict) and 'items' in r:
        return ' · '.join(f"{i['reference']} open {i['open']} due {i['due_date']}" for i in r['items']) or 'nothing open'
    if isinstance(r, dict) and 'entries' in r:
        return f"{len(r['entries'])} entries"
    if isinstance(r, dict) and 'totals' in r:
        return ' · '.join(f"{t['amount']} {t['side']}" for t in r['totals'])
    if x['step'].startswith('Read the periods'):
        return '12 months; shown: ' + ', '.join(f"{p['start_date'][:7]} {p['status']}" for p in r)
    if isinstance(r, list):
        return f"{len(r)} rows"
    if isinstance(r, dict) and 'status' in r and 'period_id' in r:
        return f"{r['start_date'][:7]} {r['status']}"
    return ''


run = []
for x in flow:
    d = x['response'].get('detail') if isinstance(x['response'], dict) else None
    code = d.get('code') if isinstance(d, dict) else ('fields at fault' if isinstance(d, list) else None)
    exp = EXPECT.get(x['step'])
    ok = (x['status'] == exp[0] and (exp[1] is None or exp[1] == code)) if exp else x['status'] < 300
    run.append({'step': x['step'], 'method': x['method'], 'short': re.sub(r'[0-9a-f]{8}-[0-9a-f-]{27}', '{id}', x['path'].replace('/accounting-', '/')), 'part': 2 if len(run) >= PART2 else 1,
                'status': x['status'], 'code': code if x['status'] >= 300 else None, 'result': result(x) if x['status'] < 300 else '', 'ok': ok})
seen = {}
for r in run:
    if r['code']:
        seen[r['code']] = seen.get(r['code'], 0) + 1

CODES = [
    ('Entries: header', ['source_key_not_uuid', 'source_key_reused', 'source_key_in_use', 'source_key_required', 'idempotency_key_required', 'maker_is_checker', 'book_not_found', 'period_missing', 'period_closed', 'event_type_unknown', 'no_approved_rule', 'rule_not_found', 'source_invalid', 'app_extras_not_supported']),
    ('Entries: facts', ['missing_fact', 'unexpected_fact', 'malformed_fact', 'invalid_fact', 'cgst_sgst_unequal', 'tax_type_mismatch', 'parts_do_not_add_up', 'own_party_as_counterparty', 'repeated_invoice_no', 'original_invoice_not_found']),
    ('Entries: lines', ['entry_has_no_lines', 'entry_too_many_lines', 'line_side_invalid', 'line_amount_invalid', 'line_amount_precision', 'entry_unbalanced', 'control_account_needs_party', 'plain_account_takes_no_party', 'lines_do_not_match_rule', 'account_not_allowed', 'tags_not_supported']),
    ('Reversal and close', ['entry_already_reversed', 'reversal_not_reversible', 'reversal_before_original', 'suspense_not_cleared', 'manual_journal_not_allowed']),
    ('Books set-up and reads', ['book_name_blank', 'book_currency_not_supported', 'fiscal_year_exists', 'account_name_blank', 'cursor_invalid']),
    ('Billing', ['customer_required', 'kind_not_posted', 'series_not_found', 'document_not_draft', 'document_changed (409)', 'quantity_invalid', 'tax_invalid', 'value_too_large', 'document_not_found', 'item_not_found', 'tax_code_not_found', 'income_account_not_allowed', 'source_key_reused', 'source_key_needs_app', 'source_key_fixed', 'document_busy (409)', 'series_exists (409)', 'series_start_invalid', 'series_full', 'fiscal_year_not_found', 'rule_invalid']),
    ('Tax check (10-Dec)', ['tax_invalid (wrong amount, no tax code, or tax on a no-tax code)', 'malformed_fact', 'unexpected_fact']),
    ('Billing: credit notes', ['credit_note_invoice_invalid', 'credit_note_mismatch', 'credit_exceeds_invoice', 'invoice_has_credit_notes', 'gst_credit_time_limit', 'goods_returned_already']),
    ('Billing: debit notes (9-Dec)', ['reason_required', 'debit_note_invoice_invalid', 'debit_note_mismatch', 'invoice_has_debit_notes', 'debit_note_credited']),
    ('Inventory', ['movement_kind_invalid', 'quantity_invalid', 'source_key_required', 'source_key_invalid', 'source_key_reused', 'stock_method_required', 'stock_method_invalid', 'item_not_goods', 'issue_required', 'issue_invalid', 'return_book_mismatch', 'return_exceeds_issue', 'cost_unknown', 'value_too_large', 'stock_movement_not_found', 'item_name_taken (409)', 'item_in_use (409)', 'item_kind_fixed', 'item_inactive']),
    ('Banking (10-Dec)', ['maker_is_checker', 'excess_not_placed', 'no_excess', 'app_key_reused', 'allocation_not_open (at posting)', 'allocation_exceeds_open (at posting)']),
    ('Every request (9-Dec)', ['workspace_required (400: no X-Workspace-Id header)', 'unknown_field (a field the engine does not know; counted in the field report)']),
    ('Not a refusal', ['database_busy (503: send the same request again)']),
]
REN = {'series_exists': 'series_exists (409)', 'item_name_taken': 'item_name_taken (409)', 'item_in_use': 'item_in_use (409)',
       'allocation_exceeds_open': 'allocation_exceeds_open (at posting)', 'tax_invalid': 'tax_invalid (wrong amount, no tax code, or tax on a no-tax code)',
       'document_changed': 'document_changed (409)', 'workspace_required': 'workspace_required (400: no X-Workspace-Id header)',
       'unknown_field': 'unknown_field (a field the engine does not know; counted in the field report)'}
seen = {REN.get(k, k): v for k, v in seen.items()}

FINDINGS = [
    "<b>New on 10-Dec</b> (PR #86–#90, <code>accounting-anchor</code> @ <code>47ab7f3</code>; 26 tables, 278 columns, 39 links, 49 accounting routes):<ul><li><b>Goods go by their own call</b> (#89). Approve posts the invoice only; <code>issue_goods</code> is refused (<code>unknown_field</code>). The app sends <code>POST /inventory/movements</code> with the invoice line as <code>source_document_line_id</code>; a cancel no longer brings goods back (send a return). Inventory does not check the line: <b>our app must issue each line once</b>.</li><li><b>The engine checks the tax</b> (#86). Every line needs a tax code (<code>GST0</code>, <code>EXEMPT</code>, <code>NON-GST</code>, <code>ZERO-LUT</code> for none); the amount must match the rate and the place of supply within 0.01 (our run: SGST 0 → <code>tax_invalid</code>). Also a US invoice with Texas sales tax in the US sample book.</li><li><b>Set-up through the engine</b> (#88): number series (Tally\'s numbering: our run set SI/27-28/0420 after adding fiscal year 2027-28) and stock items (create, change, delete unused, deactivate). <code>sample_cost</code> → <code>standard_cost</code>.</li><li><b>P&amp;C creates a customer</b> (#87): <code>POST /parties-and-contacts/parties</code> with GSTIN, PAN, address, relationship; the app\'s own id as <code>source_key</code>; and <code>/source-keys</code> to attach our ledger id to a party P&amp;C already has (Ganesh).</li><li><b>Receipts and advances</b> (#90): a new <code>accounting_banking</code> (receipt, receipt_allocation, adjustment). Three calls each: record in banking → post its <code>posting_request</code> to <code>/core/entries</code> → mark posted. Our run: advance 1,00,000 (Dr HDFC Bank, Cr Advance from Customers), adjusted against SI/26-27/0002, then 4,90,000 received: nothing open on that bill. A receipt for more than is open is recorded by banking but refused by the books (<code>allocation_exceeds_open</code>).</li><li>Credit and debit notes now sit under their invoice\'s bill (one open item: SI/26-27/0001 open 5,54,600).</li></ul><b>For our app:</b> F8 Sales must send a tax code on every line and post the goods itself; F6 Receipt now has a home; Create Ledger (customer), Stock Item and voucher numbering have engine routes.",
    "<b>Item names: only case and outer spaces are ignored.</b> \"Gate Valve DN80\" and \"Gate Valve  DN80\" (two spaces inside) were both accepted as separate items (index on <code>lower(btrim(name))</code>). Tally to verify: does Tally treat them as the same name? Ask Aryan if inner spaces should be squeezed.",
    "<b>Banking leaves half-done work possible.</b> A receipt is recorded before the books check it, so a receipt the books refuse stays <code>awaiting_posting</code> (our run: RC/26-27/0097, 6,00,000 against a 4,90,000 bill). There is no route to cancel or drop it. Ask: how does an app withdraw a recorded receipt the books refused?",
    "<b>New on 9-Dec afternoon</b> (PR #84 + #85, <code>accounting-anchor</code> @ <code>48f8e0d</code>; migrations 0048, 0049; still 23 tables and 35 routes, 229 columns, 34 links):<ul><li><b>Debit notes</b> (<code>kind: debit_note</code>): raise what the customer owes on an approved invoice. Our run: DN/26-27/0001, 100 valves × 200 → Dr Trade Receivables 23,600 · Cr Sales – Domestic 20,000 · Cr Output CGST 1,800 · Cr Output SGST 1,800. A <code>reason</code> is required (<code>reason_required</code>); no goods move; an invoice with a debit note can't be cancelled (<code>invoice_has_debit_notes</code>); a credit note's limit is now invoice + debit notes. <code>/entries</code> callers of <code>debit_note_approved</code> must send <code>rule_version: 2</code>.</li><li><b>A line names its Sales ledger</b> (<code>income_account_id</code>): only an account the rule allows for that kind, else <code>income_account_not_allowed</code> (our run: Cash refused, naming Sales – Domestic / Export). Not sent: the default, as before.</li><li><b>Narration on the document</b> (<code>narration</code>, up to 1,000): copied to the posted entry. Our run's entry now reads \"Being goods sold to Ganesh Engineering against SO 0391\".</li><li><b>The app's own key</b> (<code>source_key</code> with <code>source_app</code>): the same draft sent again returns the same document (200); the same key with another amount → <code>source_key_reused</code>; the key can't change by PUT (<code>source_key_fixed</code>); the list filters by it.</li><li>Entry lines read better: tax lines say \"9% CGST\", goods lines carry the item name.</li></ul><b>For our app:</b> send the narration and the Tally voucher's own id as <code>source_key</code>; pick the Sales ledger per line; Tally's Debit Note voucher now has a home.",
    "<b>New on 9-Dec</b> (PR #81 + #82, <code>accounting-anchor</code> @ <code>097152e</code>): <b>the engine is never silent</b>. A field it does not know is refused <code>unknown_field</code> (our run: <code>godown</code> on an invoice line) and counted in the new table <code>field_report</code>, read by the new route <code>GET /core/field-report</code>; a call without <code>X-Workspace-Id</code> is refused 400 <code>workspace_required</code>. Journal lines take <code>details</code> (kept, never read). A billing entry's lines now carry notes: the item's name on the sales and tax lines, the invoice number on the receivable line. 23 tables, 35 routes. <b>For our app:</b> every extra screen field goes in a <code>details</code>, never beside the known fields, or the call is refused.",
    "<b>Aryan's Event 001 test pack</b> (PR #82, <code>backend/reference_data/test_packs/event_001/</code>): 10 cases as JSON (S1 local goods, S1g with goods out, S2 IGST, S3 goods + 12% service, S4 approve twice, S5 key reused, S6 number repeated, S7 closed month, S8 cancel, S9 credit note), each with the calls and the expected entry lines. Our maker app can replay these calls and compare lines. Not in the pack yet: discount, round-off, TCS, part-billed order, advance.",
    "<b>Where to call the engine:</b> the hosted engine <code>https://aikyat-engine-api.onrender.com</code> (Render, auto-deployed from <code>main</code>) answers, but <code>main</code> does not yet hold any of this accounting work (<code>accounting-anchor</code> is 61 commits ahead): it has no <code>/accounting-core</code>, billing, tax or inventory routes. Until Aryan merges to <code>main</code>, we run it locally (his repo on <code>accounting-anchor</code> + PostgreSQL, or <code>compose.yaml</code>). Ask: when does accounting-anchor reach main / Render?",
    "<b>What changed on 8-Dec</b> (PRs #75 and #76, branch <code>accounting-anchor</code> @ <code>ac2c240</code>): three new parts of the engine, <code>accounting_billing</code> (3 tables), <code>accounting_tax</code> (4) and <code>accounting_inventory</code> (3); the event door is gone (<code>POST /events</code>, tables <code>event</code>, <code>event_refusal</code>, <code>app_holding</code>, column <code>journal_entry.event_id</code>); <code>app_extras</code> is refused. 22 tables, 34 routes (was 15 and 21).",
    "<b>An invoice now goes through billing, not straight to /entries</b> (Aryan's JSON shapes v3): save a draft → preview → approve. Approve takes the number and posts the entry, all or nothing (since 10-Dec the goods are a separate inventory call). Our run: SI/26-27/0001 posted Dr Trade Receivables 5,90,000 · Cr Sales – Domestic 5,00,000 · Cr Output CGST 45,000 · Cr Output SGST 45,000, and the goods Dr Cost of Goods Sold 3,00,000 · Cr Inventory 3,00,000. Don't also send it to /entries: it would post twice.",
    "<b>The engine gives the invoice number, not the app.</b> Billing's series made SI/26-27/0001; Tally's own voucher no. (SI/26-27/0420) still has no field; since 9-Dec the app can keep its own record id as <code>source_key</code> and find the document by it. Ask: for a maker app that records Tally's vouchers, which number wins? (The /entries path still takes our number.)",
    "<b>Goods cost a fixed sample.</b> A movement posts at <code>item.standard_cost</code> (renamed from <code>sample_cost</code> 10-Dec; Hydraulic Valve 3,000), not a valuation (FIFO / weighted average). A return comes back at its issue's cost (our run: 2 valves at 3,000 → Dr Inventory 6,000).",
    "<b>A credit note does not bring goods back.</b> It posts only Dr Sales Returns 50,000 · Dr CGST 4,500 · Dr SGST 4,500 · Cr Trade Receivables 59,000. The goods need a return movement naming the issue (<code>returns_movement_id</code>), and there is still no GET for movements (since 10-Dec the app makes the issue itself, so it can keep the issue's id). Ask: a movements read.",
    "<b>The engine never calculates tax.</b> The app sends each line's CGST / SGST / IGST; billing sums them. <code>tax_code_id</code> is stored, not used to check the amounts.",
    "<b>Credit-note controls work as the advisor asked:</b> more than is left of the invoice → <code>credit_exceeds_invoice</code>; another GSTIN → <code>credit_note_mismatch</code>; cancelling an invoice that has a credit note → <code>invoice_has_credit_notes</code>. Cancelling the invoice afterwards reversed both its entry and its goods. The final trial balance holds only the 3 valves still out on the delivery challan (COGS 9,000 = Inventory 9,000) and our manual journal.",
    "<b>Part 1 (his original Event 001 on /entries) still works:</b> 201 with the expected lines; the same voucher again → 200; the same invoice number on a new record → <code>repeated_invoice_no</code>; <code>app_extras</code> now → <code>app_extras_not_supported</code>.",
    "<b>Still open from 7-Dec:</b> Apr–Nov 2026 closed in the sample book (date runs in December); the chart belongs to the workspace, not the book; <code>made_by</code> / <code>approved_by</code> free text; a retry ignores narration and references; manual journals cannot touch a control account; tags refused; parties are the engine repo's own <code>pc</code>, not the forge P&amp;C.",
]
TALLY = [
    ('Company (F3) and its GSTIN', 'document.book_id · own_party_id · own_gstin', 'Book from GET /books; own party and GSTIN from GET /accounting-tax/registrations'),
    ('Voucher type: Sales', 'document.kind = invoice', 'Credit Note → kind credit_note; Debit Note → kind debit_note (+ reason); both with against_document_id'),
    ('Voucher No.', 'given by the engine on approve (number_series; set up with POST /billing/series)', 'SI/26-27/0001 …; Tally\'s own number has no field (ask)'),
    ('(our record, not shown)', 'document.source_app + source_key', 'Our voucher id; same key again → same document. The engine\'s document_id is the entry\'s <code>source_key</code>'),
    ('Date', 'document.document_date', 'Must be in an open month'),
    ('Party A/c name: Ganesh Engineering', 'document.counterparty_id', 'The P&amp;C party id; required on approve'),
    ('Party Details: GSTIN / UIN', 'document.counterparty_gstin', ''),
    ('Party Details: Place of Supply', 'document.place_of_supply = "29"', 'State code'),
    ('Sales ledger', 'line.income_account_id', 'Sales – Domestic or Export for goods; another → <code>income_account_not_allowed</code>; not sent → the default'),
    ('Item, quantity, rate, per', 'line.item_id · quantity · rate', 'Item from GET /accounting-inventory/items'),
    ('HSN, godown, discount', 'line.details', 'Kept, never read. Sent beside the known fields → <code>unknown_field</code>'),
    ('Taxable value of the line', 'line.taxable · line.income_kind', 'goods or service'),
    ('Output CGST / SGST', 'line.tax {cgst, sgst} · line.tax_code_id (required)', 'Amounts sent, checked against the code within 0.01 (tax_invalid)'),
    ('Bill-wise: credit period', 'document.due_date', 'Becomes the bill\'s due date'),
    ('Order details: Order No., payment terms', 'document.details', 'Kept, never read'),
    ('Dispatch / e-Way Bill / delivery note', 'POST /accounting-inventory/movements (issued, source_document_line_id)', 'Vehicle, e-way bill no. in the movement\'s <code>details</code>'),
    ('Narration', 'document.narration', 'Copied to the posted entry (up to 1,000)'),
    ('Entered by · approved by', 'document.made_by · approve approved_by', 'Two different people'),
    ('Cost centre allocation', '(none)', 'Tags refused on /entries; no field in billing'),
    ('Receipt voucher (F6): party, bank, Agst Ref', 'POST /accounting-banking/receipts → /core/entries → …/posted', 'Advance = kind advance; Agst Ref = allocations; TDS and charges; adjust with /adjustments'),
    ('Create Ledger under Sundry Debtors', 'POST /parties-and-contacts/parties (relationship customer)', 'Our ledger id as source_key; existing party: /source-keys'),
    ('Create Stock Item', 'POST /accounting-inventory/items', 'Stock group etc. in details; cost = standard_cost'),
]

api = {'routes': routes, 'run': run, 'seen': seen, 'codes': CODES, 'findings': FINDINGS, 'tally': TALLY}
html = open(sys.argv[3], encoding='utf-8').read()
assert '/*__API__*/null' in html
html = html.replace('/*__API__*/null', json.dumps(api, ensure_ascii=False).replace('</', '<\\/'))
open(sys.argv[3], 'w', encoding='utf-8').write(html)
print(len(routes), 'routes ·', sum(len(r['examples']) for r in routes), 'examples ·', sum(r['ok'] for r in run), '/', len(run), 'as expected')
