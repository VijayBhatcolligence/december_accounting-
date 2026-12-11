"""Screen view on the engine diagram, and P&C tables beside it.

Called from add_our_app.py after our section is in place:
    h = add_screen_view.apply(h, FIELDS)

- Adds Shivaprasad's P&C tables (read from his migrations, pc_tables.json) as their own band, far right.
  Engine party columns get a dashed link to pc.party (the engine has no foreign key into P&C: plain uuids).
  The dashed links show only when something is selected.
- The Screen dropdown in the header lights up, on the diagram, every table and column the chosen
  Tally screen fills (green), only reads (amber), or has a place for but no route yet (red),
  and lists the fields below the diagram, where a table's details appear.
Everything is inserted between /*SCR*/ markers, so the page's own code is never rewritten; running again replaces it.
"""
import json
import re
from pathlib import Path

HERE = Path(__file__).parent
START, END = '/*SCR*/', '/*SCR:end*/'


def _pc_tables():
    raw = json.loads((HERE / 'pc_tables.json').read_text(encoding='utf-8'))
    pk = {'party': 'party_id', 'operated_party': 'operated_party_id', 'party_trade_name': 'trade_name_id',
          'business_location': 'business_location_id', 'party_identifier': 'party_identifier_id',
          'party_relationship': 'party_relationship_id'}
    fks = {'party_id', 'from_party_id', 'to_party_id'}
    doc = {
        'party': 'A party: a company, a customer, a branch. Our company and Ganesh Engineering are both rows here.',
        'operated_party': 'The parties this workspace runs books for (our own companies). R2 /own-companies reads it.',
        'party_trade_name': 'Other names a party trades under (Tally alias).',
        'business_location': 'Addresses: lines, locality, state code, PIN, country. R1 /parties/{id} reads it.',
        'party_identifier': 'GSTIN, PAN and other identifiers, each with its state and standing. R1 reads it.',
        'party_relationship': 'Who is whose customer or vendor. R3 /parties?relationship=customer reads it.',
    }
    out = []
    for name, cols in raw.items():
        seen, cs, rels = set(), [], []
        for c in cols:
            if c['n'] in seen or ' ' in c['t'] or 'WITH' in c['t']:
                continue
            seen.add(c['n'])
            is_pk = c['n'] == pk[name]
            is_fk = c['n'] in fks and name != 'party'
            cs.append({'n': c['n'], 't': c['t'], 'pk': is_pk, 'fk': is_fk, 'nul': bool(c['nul']) and not is_pk, 'd': '', 'note': ''})
            if is_fk:
                rels.append({'from': 'pc.' + name, 'fc': c['n'], 'to': 'pc.party', 'tc': 'party_id', 'kind': 'fin',
                             'name': f'{name}_{c["n"]}_fk', 'composite': False, 'cols': c['n']})
        cs.sort(key=lambda r: not r['pk'])
        out.append({'id': 'pc.' + name, 'schema': 'pc', 'name': name, 'mig': 'P&C',
                    'doc': doc[name] + ' Shivaprasad\'s Parties and Contacts: our app only reads it (R1, R2, R3) and never writes here.',
                    'cols': cs, 'keys': [f'PK ({pk[name]})'] + [f'FK ({r["fc"]}) → pc.party' for r in rels],
                    'checks': [], 'indexes': [], 'triggers': [], 'rows': 0, 'rels': rels})
    return out


# engine columns that hold a P&C party id (no foreign key: plain uuids)
PARTY_COLS = [('accounting_core.book', 'own_party_id'), ('accounting_billing.document', 'own_party_id'),
              ('accounting_billing.document', 'counterparty_id'), ('accounting_billing.document', 'ship_to_party_id'),
              ('accounting_core.journal_line', 'counterparty_id'), ('accounting_core.journal_line', 'subledger_party_id'),
              ('accounting_tax.tax_registration', 'own_party_id')]

RX = re.compile(r'\b(?:(pc|accounting_core|accounting_billing|accounting_tax|accounting_inventory)\.)?([a-z_]+)(?:\.([a-z_]+))?')


def _touches(fields, engine, pcs):
    """For each field, the (table id, column) pairs its 'where' names. A missing field with no slot ('– …') touches nothing."""
    names = {t['name']: (t['id'], {c['n'] for c in t['cols']}) for t in engine}
    pcn = {t['name']: (t['id'], {c['n'] for c in t['cols']}) for t in pcs}
    for f in fields:
        w = f.get('where') or ''
        f['at'] = []
        if not w or w.startswith('–') or w.startswith('-'):
            continue
        for part in re.split(r'[;→]', w):
            last = None
            for tok in part.split(','):
                tok = tok.strip()
                m = RX.match(tok)
                if not m:
                    continue
                sc, t, c = m.groups()
                hit = None
                if sc == 'pc' and t in pcn:
                    hit = pcn[t]
                elif sc != 'pc' and t in names:
                    hit = names[t]
                if hit:
                    last = hit
                    f['at'].append([hit[0], c if c in hit[1] else None])
                elif last and t in last[1] and c is None:  # "document_line.taxable, quantity, rate"
                    f['at'].append([last[0], t])
        seen = []
        for a in f['at']:
            if a not in seen:
                seen.append(a)
        f['at'] = seen
    return fields


def apply(h, fields):
    h = re.sub(re.escape(START) + r'.*?' + re.escape(END), '', h, flags=re.S)
    m = re.search(r'const DATA = (\{.*?\});\n', h, re.S)
    assert m, 'DATA'
    engine = [t for t in json.loads(m.group(1))['tables'] if not t['id'].startswith('pc.')]
    pcs = _pc_tables()
    fields = _touches([dict(f) for f in fields], engine, pcs)
    links = [{'from': t, 'fc': c, 'to': 'pc.party', 'tc': 'party_id', 'kind': 'pcl', 'name': 'party id (no foreign key: a plain uuid)',
              'composite': False, 'cols': c} for t, c in PARTY_COLS]

    def ins(anchor, code, before=False):
        nonlocal h
        assert anchor in h, anchor[:60]
        blk = START + code + END
        h = h.replace(anchor, blk + anchor if before else anchor + blk, 1)

    # 1. P&C tables into DATA, and the dashed engine → P&C links (only on the engine side's rels)
    ins(m.group(0), f"""
DATA.tables.push(...{json.dumps(pcs, ensure_ascii=False)});
{{ const L = {json.dumps(links)}; L.forEach(l => {{ const t = DATA.tables.find(x => x.id === l.from); if (t && t.cols.some(c => c.n === l.fc)) t.rels.push(l); }}); }}
""")
    # 2. their side, place, band, label
    ins('const RELS = DATA.tables.flatMap(t => t.rels);\n', "\nTABLES.forEach(t => { if (t.schema === 'pc') { t.side = 'pnc'; t.kind = `P&C, read only · ${t.cols.length} columns`; } });\n")
    ins('{ const placed = new Set(COLUMNS.flat());', "\nCOLUMNS.push(['pc.party', 'pc.operated_party', 'pc.party_relationship'], ['pc.business_location', 'pc.party_identifier', 'pc.party_trade_name']);\n", before=True)
    ins('function renderBands() {', "\nBANDS.push(['pnc', 'P&C (SHIVAPRASAD) · OUR APP ONLY READS', 'var(--pnc)', 'var(--pnc-band)']);\n", before=True)
    ins('function renderReference() {', f"""
SIDE_LABEL.pnc = 'P&C (Shivaprasad), read only';
// ── the screen view ──
const SCR = {json.dumps(fields, ensure_ascii=False)};
const SCR_ST = {{ filled: 3, read: 2, missing: 1 }};
let selS = null;
function scrTouch(s) {{
  const at = new Map();
  SCR.filter(f => f.screen === s).forEach(f => f.at.forEach(([tid, col]) => {{
    if (!at.has(tid)) at.set(tid, new Map());
    const k = col || '', m = at.get(tid), cur = m.get(k) || {{ st: f.status, fields: [] }};
    if (SCR_ST[f.status] > SCR_ST[cur.st]) cur.st = f.status;
    cur.fields.push(f.field + ' (' + (f.status === 'filled' ? 'filled' : f.status === 'read' ? 'read only' : 'missing') + ')');
    m.set(k, cur);
  }}));
  return at;
}}
const _ahScr = applyHighlight, _rdScr = renderDetails, _selScr = select;
applyHighlight = function () {{
  gT.querySelectorAll('.scrrow').forEach(e => e.remove());
  if (!selS) return _ahScr();
  const at = scrTouch(selS);
  gT.querySelectorAll('.tbl').forEach(g => {{
    const id = g.dataset.id, on = at.has(id);
    g.classList.toggle('dim', !on); g.classList.toggle('sel', on);
    if (!on) return;
    const t = byId[id], box = g.querySelector('.box');
    at.get(id).forEach((v, col) => {{
      const r = col ? rowOf(t, col) : null;
      const y = r ? r.y : 0, hh = r ? RH : HH;
      box.insertAdjacentHTML('afterend', `<rect class="scrrow ${{v.st}}" x="3" y="${{y + 1}}" width="${{t.w - 6}}" height="${{hh - 2}}" rx="4"><title>${{esc(v.fields.join('\\n'))}}</title></rect>`);
    }});
  }});
  gR.querySelectorAll('.rel').forEach(g => {{ const r = RELS[+g.dataset.i], h = at.has(r.from) && at.has(r.to); g.classList.toggle('hl', h); g.classList.toggle('dim', !h); }});
}};
renderDetails = function () {{
  if (!selS) return _rdScr();
  det.classList.add('sel');
  const S = window.ourScreens, b = S.body(selS), at = scrTouch(selS);
  det.innerHTML = `<h2>${{esc(selS)}}<small>${{esc(b.count)}}</small></h2>
    <p class="scrkey"><span class="k filled"></span>filled: we write or read it here <span class="k read"></span>read only (shown, not created by us) <span class="k missing"></span>missing: a place exists, no route yet · ${{at.size}} tables lit on the diagram. Hover a lit row for its Tally fields. Esc clears.</p>
    ${{b.html}}`;
}};
select = function (id, ri) {{
  if (selS && (id || ri !== undefined)) {{ selS = null; const hs = document.getElementById('hdrScr'); if (hs) hs.value = ''; }}
  if (!id && ri === undefined) {{ selS = null; const hs = document.getElementById('hdrScr'); if (hs) hs.value = ''; }}
  _selScr(id, ri);
}};
function selectScreen(s) {{
  if (!s) {{ select(null); return; }}
  if (view !== 'all') setView('all');
  selT = null; selR = null; selS = s;
  applyHighlight(); renderDetails();
  const S = window.ourScreens, f = SCR.filter(x => x.screen === s);
  const n = st => f.filter(x => x.status === st).length;
  selbar.innerHTML = `<b>${{esc(s)}}</b> · ${{n('filled')}} filled · ${{n('read')}} read only · ${{n('missing')}} missing · fields below ↓`;
  selbar.style.display = 'block';
  const ts = [...scrTouch(s).keys()].map(id => byId[id]).filter(Boolean);
  if (ts.length) {{
    const x0 = Math.min(...ts.map(t => t.x)) - 60, y0 = Math.min(...ts.map(t => t.y)) - 90, x1 = Math.max(...ts.map(right)) + 60, y1 = Math.max(...ts.map(t => t.y + t.h)) + 40;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    k = Math.min(cw / (x1 - x0), ch / (y1 - y0), 1.2); tx = (cw - (x1 - x0) * k) / 2 - x0 * k; ty = (ch - (y1 - y0) * k) / 2 - y0 * k; apply();
  }}
}}
{{
  const hs = document.getElementById('hdrScr');
  if (hs && window.ourScreens) {{ hs.innerHTML = window.ourScreens.opts; hs.onchange = () => selectScreen(hs.value); }}
  const sc = document.getElementById('scrSel');
  if (sc) sc.addEventListener('change', () => {{ if (sc.value) {{ if (hs) hs.value = sc.value; selectScreen(sc.value); canvas.scrollIntoView({{ behavior: 'smooth', block: 'start' }}); }} }});
}}
""", before=True)
    # 3. P&C in the table list and the full reference (local arrays: marked inline, removed by the same regex)
    h = h.replace("['tax', 'Tax', 'var(--tax)']];", "['tax', 'Tax', 'var(--tax)']" + START + ", ['pnc', 'P&C (Shivaprasad), read only', 'var(--pnc)']" + END + "];")
    # 4. styles
    ins('</style>', """
.hdrscr{display:inline-flex;gap:6px;align-items:center;font-weight:600;margin-right:6px}.hdrscr select{font:inherit;font-weight:400;padding:4px 6px;border:1px solid var(--btn-line);border-radius:6px;max-width:min(340px,58vw)}.hdrscr{max-width:100%}
:root{--pnc:#0f766e;--pnc-soft:#ccfbf1;--pnc-band:rgba(15,118,110,.06)}
.tbl[data-id^="pc."] .hd path{fill:var(--pnc)!important}
.rel.pcl .l{stroke-dasharray:6 5}
.rel.pcl{opacity:0;pointer-events:none}
.rel.pcl.hl{opacity:1;pointer-events:auto}
.scrrow{pointer-events:auto}
.scrrow.filled{fill:#16a34a;fill-opacity:.22;stroke:#16a34a;stroke-width:1.2}
.scrrow.read{fill:#d97706;fill-opacity:.22;stroke:#d97706;stroke-width:1.2}
.scrrow.missing{fill:#dc2626;fill-opacity:.18;stroke:#dc2626;stroke-width:1.2;stroke-dasharray:4 3}
.scrkey{font-size:13px;color:var(--muted)}
.scrkey .k{display:inline-block;width:14px;height:10px;border-radius:3px;margin:0 4px 0 10px;vertical-align:middle}
.scrkey .k.filled{background:rgba(22,163,74,.35);border:1px solid #16a34a}.scrkey .k.read{background:rgba(217,119,6,.35);border:1px solid #d97706}.scrkey .k.missing{background:rgba(220,38,38,.25);border:1px dashed #dc2626}
""", before=True)
    return h
