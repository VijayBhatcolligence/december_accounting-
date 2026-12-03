"""Build the data for the Accounting Completeness Map from the CA's event library.

Input : 02_events/event_library_v2.xlsx (sheet "2 Event Master")
Output: tools/completeness_data.json and 02_events/completeness_map.html (template + data)

Every event gets: the Ring 1 capabilities it needs (tagged by hand below, from its CA entry), its producer
(Ring 2, from the sheet's Producer / Sent By), its lifecycle stage, and its level today in
role-app-accounts-executive. The build order is computed, not typed: kernel first, then the capability
with the highest unlock score, repeatedly.
"""
import json, re, sys, os
from collections import Counter, defaultdict
import openpyxl

HERE = os.path.dirname(os.path.abspath(__file__))
ROOT = os.path.dirname(HERE)
XLSX = os.path.join(ROOT, '02_events', 'event_library_v2.xlsx')

# ---------------------------------------------------------------- Ring 0: the kernel (the engine)
KERNEL = [
    ('K1', 'Chart of accounts', 'Ledgers in groups, each with a type (asset, liability, income, expense; receivable, payable).',
     'fin.ledger_account', 'part', 'Built for the sales ledgers (seeded); the other areas\' ledgers are not seeded; Schedule III layout open (G4).'),
    ('K2', 'Journal', 'Entry + lines; Dr = Cr checked by the database; every line carries a ledger and a branch.',
     'fin.journal_entry, fin.journal_line', 'built', 'Manoj\'s core, built; the commit check refuses an unbalanced entry.'),
    ('K3', 'Periods', 'A posting date falls in an open period; the month is closed and locked.',
     'fin.fiscal_year', 'part', 'Fiscal year and the open-year check built; month close and lock not built.'),
    ('K4', 'Vouchers', 'Voucher types, numbers, the source document, narration, never twice; corrected only by reversal.',
     'fin.document_sequence, fin.sales_invoice', 'part', 'Built for the sales family (invoice, credit note, debit note); no Journal, Receipt, Payment, Contra or Purchase voucher in this app.'),
    ('K5', 'Maker-checker', 'The AE prepares, the Accounts Manager approves; never the same person.',
     'submitted_by / decided_by', 'built', 'Built: submit, approve, send back, reject; re-checks at approval.'),
    ('K6', 'Party accounts', 'A line can name one party account (any type): the sub-ledger. The account itself is 6 fields.',
     'fin.debtor_account, journal_line.debtor_account_id', 'part', 'Customer accounts built; the vendor tag exists on the line; one generic shape for every party type not yet.'),
    ('K7', 'Intake', 'Receives a packet once; decides Post / Hold / File / Return / Accumulate / Master / Task; exceptions to the AE.',
     'fin.outbox (out only)', 'part', 'Only a role app\'s sales voucher arriving filled (simulated). No inward register, no Hold / File / Return, no exception queue.'),
    ('K8', 'Books out', 'Day book, ledgers, trial balance, each party\'s balance tying to its ledger.',
     'BooksScreen', 'built', 'Built: day book, trial balance, customer outstanding = receivable ledgers.'),
]

# ---------------------------------------------------------------- Ring 1: accounting capabilities (accounting, not core)
CAPS = {
    'C01': ('Customer accounts', 'Customer settings: category, credit, TCS, export, billing (T12).', 'part', 'Vijay',
            'T12 built (create). Credit-limit edits, blocking, closing not built.'),
    'C02': ('Vendor accounts', 'Vendor settings: terms, MSME, TDS section, bank.', 'mate', 'Manoj',
            'In the teammate\'s engine repo (vendor creation, purchase voucher T1); not in this app.'),
    'C03': ('Employee accounts', 'Staff advances, claims payable, full and final.', 'none', '', ''),
    'C04': ('Open items', 'Bill-wise: receipts, payments, advances allocated to bills; ageing.', 'none', '', 'Gap G29.'),
    'C05': ('GST on sales', 'CGST + SGST or IGST by place of supply; notes (s.34); GSTR-1 data.', 'part', 'Vijay',
            'Tax heads by place of supply, credit and debit notes built; GSTR-1 not.'),
    'C06': ('GST on purchases', 'Input credit: eligible, blocked (s.17(5)), RCM, 180-day reversal, set-off.', 'none', '', ''),
    'C07': ('TDS', 'Deducted on bills (s.393), deposited, received (26AS), lower-deduction certificates.', 'none', '', ''),
    'C08': ('Bank and cash', 'Bank, cash, petty cash; statement feed, matching, BRS, the cash limit.', 'none', '', ''),
    'C09': ('Inventory valuation', 'Cost of goods, lots, FIFO / average, GRN, counts, NRV, closing stock.', 'part', 'Vijay',
            'A stub: cost of goods sold from stock lots (FIFO / weighted average), return receipts. No GRN, counts, NRV.'),
    'C10': ('Fixed assets', 'Asset register, capitalise / CWIP, depreciation, disposal.', 'none', '', ''),
    'C11': ('Schedules', 'Recurring entries: accruals, prepaid, loan EMI split, day-1 reversal, age alerts.', 'none', '', ''),
    'C12': ('Batches', 'One voucher per run or period: payroll, claims, petty cash, counter, bank charges.', 'none', '', ''),
    'C13': ('Foreign currency', 'Rates, realisation gain or loss, month-end revaluation.', 'none', '', 'Gap G25 (FX rate).'),
    'C14': ('Branches and group', 'Stock transfer between GSTINs, inter-branch, group cross-charge.', 'none', '', ''),
    'C15': ('Close and provisions', 'Close calendar, provisions and valuations, tax provisions.', 'none', '', ''),
    'C16': ('Statements', 'Ageing, registers, Schedule III, BRS sheet, confirmations, GSTR / 26AS reconciliation.', 'none', '', ''),
}

# ---------------------------------------------------------------- the tag of every event (from its CA entry)
NEED = {
 1:'C01 C05', 2:'C01 C05', 3:'C01 C05', 4:'C01 C04 C08', 5:'C01 C04', 6:'C01 C05 C13', 7:'C05 C08 C12',
 8:'C01 C05', 9:'C01', 10:'C01 C05',
 11:'C02 C06', 12:'C02 C06', 13:'C02', 14:'C02 C06 C07', 15:'C02 C06 C08 C13', 16:'C02 C06 C07', 17:'C02 C09',
 18:'C02 C06 C07', 19:'C02 C06 C07', 20:'C02 C06 C07', 21:'C02 C06', 22:'C02 C06', 23:'',
 24:'C02', 25:'C02 C06 C07', 26:'C08 C12', 27:'C08', 28:'C02 C06 C07', 29:'C02 C06', 30:'C02 C06',
 31:'C02 C06 C07', 32:'C02 C06 C07', 33:'C02 C06', 34:'C02 C06', 35:'C02 C06', 36:'C02 C06 C11',
 37:'C03 C12', 38:'C03 C12', 39:'C03 C04 C08', 40:'C03 C08 C12', 41:'C12', 42:'C08 C12', 43:'C08', 44:'C08',
 45:'C01 C04 C08', 46:'C08', 47:'C08', 48:'C08', 49:'C01 C04 C08', 50:'C02 C04 C08', 51:'C02 C04 C08',
 52:'C06 C08 C12', 53:'C07 C08', 54:'C08 C16', 55:'C08 C16', 56:'C01 C04 C06 C08', 57:'C08', 58:'C08 C11',
 59:'C02 C04 C08', 60:'C02 C04 C08', 61:'C01 C04 C08', 62:'C02 C08 C11', 63:'C01 C06 C08 C12', 64:'C08 C16',
 65:'C08', 66:'C01 C04', 67:'C08 C16', 68:'C01 C04 C16', 69:'C01 C04 C07', 70:'C01 C16', 71:'C02 C04',
 72:'C02 C16', 73:'C02 C08', 74:'C02 C16', 75:'', 76:'C10', 77:'C16', 78:'C02 C04 C11', 79:'C01 C04',
 80:'C01 C04 C08 C13', 81:'C15', 82:'C15', 83:'C11', 84:'C15', 85:'C11', 86:'C11 C15', 87:'C15',
 88:'C06 C08 C11', 89:'C11 C12', 90:'C02 C06 C10', 91:'C02 C06 C07 C10', 92:'C08 C10', 93:'C10 C11 C12',
 94:'C01 C05 C10', 95:'C10', 96:'C10', 97:'C08 C11', 98:'C03 C08', 99:'C08', 100:'C08', 101:'C07 C12',
 102:'C08 C12', 103:'C08', 104:'C08', 105:'C03 C07 C12', 106:'C07 C08', 107:'C07 C08', 108:'C08',
 109:'C07 C16', 110:'C02 C07', 111:'C02 C07', 112:'C07 C16', 113:'C05 C06', 114:'C05 C08', 115:'C06',
 116:'C06 C16', 117:'C02 C04 C06 C11', 118:'C06', 119:'C05', 120:'C05 C16', 121:'C05 C09 C14', 122:'C08 C14',
 123:'C14 C16', 124:'C05 C14', 125:'C01 C04 C16', 126:'C02 C04 C16', 127:'C02 C04 C11 C16', 128:'C01 C04 C15',
 129:'', 130:'', 131:'C02 C06 C07', 132:'', 133:'C01 C04 C16', 134:'C02 C04 C16', 135:'C10 C16', 136:'',
 137:'C02', 138:'C03', 139:'C09', 140:'', 141:'', 142:'C09', 143:'C06 C09', 144:'C09 C15', 145:'C09 C15',
 146:'C01 C04 C13 C15', 147:'C15', 148:'C15', 149:'C10 C15',
}

# Ring 2: the producer group of every event (from the sheet's Producer and Sent By)
def producer_of(producer, sent):
    s = (sent or '').lower(); p = (producer or '')
    if p in ('Clock', 'Close', 'Measurement'): return 'P8'
    if 'business core' in s: return 'P7'
    if 'accounts executive' in s or s == 'ae worklist': return 'P9'
    if any(k in s for k in ('billing', 'sales manager', 'sales executive', 'counter cashier')): return 'P1'
    if any(k in s for k in ('procurement', 'qc officer', 'stores', 'asset custodian')): return 'P2'
    if any(k in s for k in ('payroll', 'hr', 'expense & reimbursement')): return 'P4'
    if 'tax operations' in s: return 'P5'
    if 'collections' in s: return 'P6'
    if any(k in s for k in ('treasury', 'cashier', 'petty cash custodian')): return 'P3'
    if 'cash count' in s: return 'P3'
    return 'P10'  # feeds: bank, supplier bills, GSTR, 26AS, customs, gateway

PRODUCERS = {
    'P1': ('Billing and Sales', 'Invoices, notes, orders, counter sales'),
    'P2': ('Procurement and Stores', 'POs, GRNs, QC, stock items, assets'),
    'P3': ('Treasury and Cash', 'Payments, transfers, statutory payments, cash'),
    'P4': ('HR and Payroll', 'Pay runs, claims, advances, joiners'),
    'P5': ('Taxation', 'GST set-off, tax decisions, provisions'),
    'P6': ('Collections', 'Identified receipts, write-off decisions'),
    'P7': ('Parties (P&C)', 'New parties, bank changes'),
    'P8': ('Accounting\'s own clock and close', 'Schedules, accruals, valuations (inside the engine)'),
    'P9': ('The AE', 'Worklist tasks, rectifications'),
    'P10': ('External feeds', 'Bank / UPI / gateway, supplier bills, GSTR, 26AS, customs'),
}

# An event never comes before the event that creates the balance it uses (data predecessors).
PRED = {5:[4,1], 8:[1], 9:[2], 10:[1], 17:[142], 21:[11], 22:[12], 39:[98], 40:[37,38], 43:[42], 45:[1], 46:[45],
        49:[1], 50:[18], 51:[14], 56:[45], 58:[97], 59:[30], 60:[50], 61:[1], 62:[50], 66:[65], 68:[49], 69:[3],
        71:[11], 78:[11], 79:[1], 80:[6], 85:[97], 86:[82], 89:[36,88], 93:[90], 94:[90], 95:[93], 102:[101],
        103:[101], 104:[101], 106:[18], 110:[18], 113:[1,11], 115:[16,20,29], 117:[11], 128:[1], 146:[6]}

SETTLE = {4,5,39,40,43,45,46,47,49,50,51,57,58,59,61,63,69,71,80,92,97,98,99,100,102,103,104,106,108,114}

def stage_of(n, treatment, packet, producer, grain):
    t = (treatment or '')
    if t.startswith('Master'): return 'Master'
    if t.startswith('File'): return 'Context'
    if t.startswith('Task'): return 'Review'
    if packet == 'Correction': return 'Correct'
    if producer in ('Close', 'Measurement') or (producer == 'Clock' and grain == 'Per period'): return 'Period-end'
    if n in SETTLE: return 'Settle'
    return 'Originate'

# Level today in role-app-accounts-executive (0 none · 1 recordable · 2 controlled · 3 automatic · 4 proven)
TODAY = {
    1: (3, 'T24: Billing\'s voucher arrives filled (simulated, G58); typed by hand too; both paths checked.'),
    2: (3, 'T24: inter-state (IGST by place of supply); Billing\'s voucher SV-0013 arrives filled.'),
    3: (2, 'T24: a service invoice can be typed (Sale of Services, R12 deferral); no Billing service voucher yet (G26).'),
    6: (1, 'T24: Billing\'s export voucher SV-0014 arrives, typed in rupees; no FX rate (C13, G25); LUT on the customer (to move).'),
    7: (1, 'T24: a B2C sale paid at once can be typed without a customer (A3); no daily counter batch (C12) or cash book (C08).'),
    8: (3, 'T25: return credit note; waits for Stores\' return receipt; demo B4-06.'),
    9: (3, 'T25: goodwill / discount credit note without GST (s.15(3)); demo B4-07(c).'),
    10: (3, 'T26: debit note against the invoice; demo B4-08.'),
}

# ---------------------------------------------------------------- the event path (30-Nov, second input)
# An engine block = a part of the engine that one event needs and the core team builds once and freezes.
# The kernel is split by need: the bookkeeping kernel (K1-K5, K8) every event needs; party accounts (K6) only
# events with a party; intake (K7) only events that are filed, held or returned. Then the 16 capabilities.
BLOCK_NAMES = {
    'K': ('Bookkeeping kernel', 'kernel', 'Chart of accounts, journal (Dr = Cr), periods, vouchers, maker-checker, day book and trial balance (K1-K5, K8).'),
    'K6': ('Party accounts', 'kernel', 'A journal line can name one party account (customer, vendor, employee ...): the sub-ledger.'),
    'K7': ('Intake', 'kernel', 'Receives a packet once and decides: post, hold, file, return, accumulate, master, task.'),
}
FREQ_RANK = {'Daily': 0, 'Weekly': 1, 'Monthly': 2, 'Quarterly': 3, 'Event-based': 4, 'Annual': 5}
STAGES = ['Master', 'Context', 'Originate', 'Settle', 'Correct', 'Period-end', 'Review']


def blocks_of(e):
    b = {'K'}
    if any(c in e['need'] for c in ('C01', 'C02', 'C03')): b.add('K6')
    if str(e['treat']).startswith(('File', 'Hold', 'Return')): b.add('K7')
    return b | set(e['need'])


def build_path(events):
    """Order the 149 events into steps. Each step freezes one new engine block (two when one alone frees
    nothing) and is proven by one pioneer event; the other events it frees are followers (no new engine work).
    R1 start with the kernel alone. R2 next, the block with the highest score: sum over waiting events of
    1 / (blocks that event still misses). R3 an event waits for the event that creates its balance.
    R4 the pioneer: the simplest real event using every new block."""
    byid = {e['id']: e for e in events}
    for e in events: e['blocks'] = sorted(blocks_of(e), key=lambda b: (b[0] != 'K', b))
    allb = sorted({b for e in events for b in e['blocks']}, key=lambda b: (b[0] != 'K', b))
    frozen, done, rem, steps = set(), [], {e['id'] for e in events}, []
    ready = lambda e: all(p in done for p in e['pred'])
    B = lambda i: set(byid[i]['blocks'])
    while rem:
        new, why = [], []
        if not frozen:
            new, why = ['K'], [{'b': 'K', 'score': None, 'single': None, 'note': 'R1: every event needs it; nothing else is needed first.'}]
            frozen.add('K')
        while not new or not any(B(i) <= frozen and ready(byid[i]) for i in rem):
            sc = {}
            for b in allb:
                if b in frozen: continue
                s = single = daily = 0
                for i in rem:
                    m = B(i) - frozen
                    if b in m:
                        s += 1 / len(m); single += len(m) == 1; daily += byid[i]['freq'] == 'Daily'
                sc[b] = (round(s, 2), single, daily)
            b = max(sc, key=lambda x: (sc[x], -allb.index(x)))
            runner = sorted(((x, sc[x][0]) for x in sc if x != b), key=lambda t: -t[1])[:2]
            why.append({'b': b, 'score': sc[b][0], 'single': sc[b][1], 'runners': runner,
                        'note': 'R2' + (' (taken with the block before it: alone it frees no event)' if new else '')})
            new.append(b); frozen.add(b)
        freed, ch = [], True
        while ch:
            ch = False
            for i in sorted(rem, key=lambda i: byid[i]['n']):
                if B(i) <= frozen and ready(byid[i]):
                    freed.append(i); rem.discard(i); done.append(i); ch = True
        cands = [byid[i] for i in freed if set(new) <= B(i)] or [byid[i] for i in freed]
        pio = min(cands, key=lambda e: (not e['posts'], e['cond'], bool(e['pred']), FREQ_RANK.get(e['freq'], 9), STAGES.index(e['stage']), len(e['blocks']),
                                        e['n']))
        steps.append({'n': len(steps) + 1, 'new': new, 'why': why, 'pioneer': pio['id'],
                      'followers': [i for i in freed if i != pio['id']]})
    step_of_block = {b: s['n'] for s in steps for b in s['new']}
    step_of_event = {}
    for s in steps:
        for i in [s['pioneer']] + s['followers']: step_of_event[i] = s['n']
    for e in events:
        e['step'] = step_of_event[e['id']]
        e['pioneer'] = any(s['pioneer'] == e['id'] for s in steps)
        e['last_block'] = max(e['blocks'], key=lambda b: step_of_block[b])
        e['blocks_step'] = max(step_of_block[b] for b in e['blocks'])  # without waiting for a predecessor
    # the graph: step j stands on step i when j's pioneer needs a block i froze, or a balance i's events create
    dep = {}
    for s in steps:
        p = byid[s['pioneer']]
        d = {step_of_block[b] for b in p['blocks'] if step_of_block[b] != s['n']}
        d |= {step_of_event[q] for q in p['pred'] if step_of_event[q] != s['n']}
        dep[s['n']] = d
    def reach(a, seen=None):
        out = set()
        for x in dep[a]: out |= {x} | reach(x)
        return out
    for s in steps:
        direct = dep[s['n']]
        s['on'] = sorted(direct)  # direct: every block or balance the pioneer needs (not reduced)
        s['on_all'] = sorted(reach(s['n']))
    layer = {}
    for s in steps: layer[s['n']] = 0 if not s['on'] else 1 + max(layer[x] for x in s['on'])
    for s in steps: s['layer'] = layer[s['n']]
    blocks = {}
    for b in allb:
        nm = BLOCK_NAMES.get(b) or (CAPS[b][0], 'capability', CAPS[b][1])
        blocks[b] = {'name': nm[0], 'kind': nm[1], 'desc': nm[2], 'step': step_of_block[b],
                     'events': sum(1 for e in events if b in e['blocks'])}
    return steps, blocks


def main():
    wb = openpyxl.load_workbook(XLSX, data_only=True)
    ws = wb['2 Event Master']
    rows = list(ws.iter_rows(values_only=True)); h = rows[0]; ix = {k: i for i, k in enumerate(h)}
    ent = defaultdict(list)
    for r in list(wb['3 Accounting Entries'].iter_rows(values_only=True))[1:]:
        if r[0] and r[3] in ('Dr', 'Cr'):
            ent[r[0]].append([r[3], r[4], r[5] or 0, r[6] or 0])
    events = []
    for r in rows[1:]:
        g = lambda k: r[ix[k]] if r[ix[k]] is not None else ''
        eid = g('Event ID'); n = int(eid.split('-')[-1])
        name = g('Event Name')
        cond = bool(re.search(r'\[(Conditional|Policy option)', name))
        clean = re.sub(r'\s*\[[^\]]*\]\s*', ' ', name).strip()
        treat = g('Treatment'); packet = g('Packet Kind'); prod = g('Producer'); grain = g('Posting Grain')
        posts = not str(g('Accounting Entry')).startswith('No journal entry')  # the CA's count: 115 with entries
        lvl, why = TODAY.get(n, (0, ''))
        events.append({
            'id': eid, 'n': n, 'area': g('Accounting Area'), 'name': clean, 'cond': cond,
            'freq': g('Frequency'), 'treat': treat, 'packet': packet, 'producer': prod, 'sent': g('Sent By (role app / source)'),
            'auto': g('Automation Level'), 'intake': g('Intake Event Type'), 'posts': posts,
            'entry': g('Accounting Entry'), 'lines': ent.get(eid, []), 'note': g('Intake Note'),
            'need': NEED[n].split() if NEED[n] else [], 'p': producer_of(prod, g('Sent By (role app / source)')),
            'stage': stage_of(n, treat, packet, prod, grain), 'level': lvl, 'today': why,
        })
    assert len(events) == 149 and len(NEED) == 149

    # ---- build order: kernel first; then repeatedly the capability with the highest unlock score
    built = {c for c, v in CAPS.items() if v[2] == 'part' and c in ('C01', 'C05')}  # done enough to place work on
    order = []
    def missing(e, b): return [c for c in e['need'] if c not in b]
    wave_of = {}
    for e in events:
        if not missing(e, built): wave_of[e['id']] = 0 if not e['need'] else 'B'
    remaining = [c for c in CAPS if c not in built]
    step = 0
    while remaining:
        step += 1
        scores = {}
        for c in remaining:
            s = 0.0; full = 0; daily = 0
            for e in events:
                m = missing(e, built)
                if c in m:
                    s += 1 / len(m)
                    if len(m) == 1: full += 1
                    if e['freq'] == 'Daily': daily += 1
            scores[c] = (round(s, 2), full, daily)
        best = max(remaining, key=lambda c: (scores[c][0], scores[c][1], scores[c][2], -int(c[1:])))
        built.add(best); remaining.remove(best)
        unlocked = [e['id'] for e in events if e['id'] not in wave_of and not missing(e, built)]
        for i in unlocked: wave_of[i] = step
        order.append({'cap': best, 'score': scores[best][0], 'single': scores[best][1], 'unlocked': unlocked,
                      'runners': sorted(((c, scores[c][0]) for c in remaining + [best] if c != best), key=lambda x: -x[1])[:3]})
    capwave = {e['id']: (0 if wave_of[e['id']] == 'B' else wave_of[e['id']]) for e in events}
    byn = {e['n']: e for e in events}
    eff = dict(capwave)
    changed = True
    while changed:
        changed = False
        for n, ps in PRED.items():
            i = byn[n]['id']; w = max([eff[i]] + [eff[byn[q]['id']] for q in ps])
            if w != eff[i]: eff[i] = w; changed = True
    shifted = []
    for e in events:
        e['capwave'] = capwave[e['id']]; e['wave'] = eff[e['id']]; e['pred'] = ['AE-EV-%03d' % q for q in PRED.get(e['n'], [])]
        e['missing_now'] = [c for c in e['need'] if CAPS[c][2] != 'part' or c not in ('C01', 'C05')]
        if e['wave'] != e['capwave']: shifted.append((e['id'], e['capwave'], e['wave']))
    for o in order: o['unlocked'] = []
    for e in events:
        if e['wave'] > 0: order[e['wave'] - 1]['unlocked'].append(e['id'])
    # every predecessor sits in the same or an earlier wave (checked)
    for n, ps in PRED.items():
        for q in ps: assert eff[byn[q]['id']] <= eff[byn[n]['id']]

    # ledgers the CA's entries use
    led = set(); party = set()
    PARTY = re.compile(r'\((Customer|Supplier|Creditor for Expenses|Capital Creditor|Foreign Supplier|Group Company)|Employee Reimbursement Payable - |Employee Advance - |Staff Advances - |Advance from Customers - |Advance to Suppliers - |Capital Advances - ')
    for e in events:
        for l in e['lines']:
            a = re.sub(r'\s+A/c$', '', str(l[1]).strip())
            (party if PARTY.search(a) else led).add(a)

    steps, blocks = build_path(events)

    data = {
        'source': os.path.basename(XLSX), 'kernel': KERNEL, 'caps': CAPS, 'producers': PRODUCERS,
        'events': events, 'order': order, 'shifted': shifted,
        'ledgers': sorted(led), 'party_accounts': sorted(party),
        'steps': steps, 'blocks': blocks,
    }
    with open(os.path.join(HERE, 'completeness_data.json'), 'w', encoding='utf-8') as f:
        json.dump(data, f, ensure_ascii=False)

    # ---- a short report
    print('events', len(events), '| posting', sum(e['posts'] for e in events), '| conditional', sum(e['cond'] for e in events))
    print('kernel only', [e['id'] for e in events if not e['need']])
    print('built-caps events (wave B)', [e['id'] for e in events if e['wave'] == 'B'])
    print('shifted by predecessors', shifted)
    print('ledgers', len(led), 'party accounts', len(party))
    cum = sum(1 for e in events if e['wave'] == 0)
    print('wave 0', cum)
    for o in order:
        cum += len(o['unlocked'])
        print(f"wave {order.index(o)+1}: {o['cap']} {CAPS[o['cap']][0]:22s} score {o['score']:6} single {o['single']:3} +{len(o['unlocked']):3} = {cum:3}  next: {o['runners']}")
    print('levels today', Counter(e['level'] for e in events))
    print('need count per cap', sorted(Counter(c for e in events for c in e['need']).items()))
    print('stages', Counter(e['stage'] for e in events))
    print('producers', Counter(e['p'] for e in events))

if __name__ == '__main__':
    main()


def render():
    """Inject the data into the page: the artifact form (a fragment) and the local form (a full document)."""
    tpl = open(os.path.join(HERE, 'page_template.html'), encoding='utf-8').read()
    data = open(os.path.join(HERE, 'completeness_data.json'), encoding='utf-8').read().replace('</', '<\\/')
    frag = tpl.replace('__DATA__', data)
    out_frag = os.path.join(HERE, 'artifact_page.html')
    open(out_frag, 'w', encoding='utf-8').write(frag)
    full = '<!doctype html>\n<html lang="en">\n<head>\n<meta charset="utf-8">\n<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">\n' \
           + frag.replace('<div class="wrap">', '</head>\n<body>\n<div class="wrap">', 1) + '\n</body>\n</html>\n'
    open(os.path.join(ROOT, '02_events', 'completeness_map.html'), 'w', encoding='utf-8').write(full)
    print('written', out_frag, 'and', os.path.join(ROOT, '02_events', 'completeness_map.html'), len(full), 'bytes')


if __name__ == '__main__' and len(sys.argv) > 1 and sys.argv[1] == 'render':
    render()


if __name__ == '__main__' and len(sys.argv) > 1 and sys.argv[1] == 'path':
    d = json.load(open(os.path.join(HERE, 'completeness_data.json'), encoding='utf-8'))
    by = {e['id']: e for e in d['events']}; cum = 0
    for s in d['steps']:
        cum += 1 + len(s['followers']); p = by[s['pioneer']]
        print(s['n'], 'L%d' % s['layer'], s['pioneer'][-3:], p['name'][:46].ljust(46), s['new'], 'on', s['on'], '+%d=%d' % (len(s['followers']), cum))
