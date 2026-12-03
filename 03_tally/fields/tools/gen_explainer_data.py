# Builds schema.json (columns, links) and data.json (rows) for the ER explainer from the replayed database.
import json, subprocess, sys, datetime, decimal
import psycopg2, psycopg2.extras
URL = sys.argv[1] if len(sys.argv) > 1 else 'postgresql://aikyat@localhost:55441/tally_ui'
TABLES = ['pc.party', 'pc.operated_party', 'pc.business_location', 'pc.contact', 'pc.contact_party_association', 'pc.contact_point', 'pc.party_identifier', 'pc.party_standing',
  'tally.app_user', 'fin.setting_definition', 'tally.f11_screen', 'tally.voucher_type', 'tally.gst_registration_detail', 'fin.fiscal_year', 'fin.book', 'fin.book_setting', 'fin.branch',
  'tally.ledger_profile', 'tally.bank_ledger_account', 'fin.party_bank_account', 'fin.customer_request', 'fin.customer_request_approval', 'fin.debtor_account', 'fin.debtor_tax_registration', 'fin.debtor_location',
  'tally.customer_profile', 'tally.unit', 'tally.stock_item', 'tally.voucher', 'tally.voucher_line', 'tally.document_detail', 'tally.document_reference', 'tally.bill_allocation',
  'tally.bank_allocation', 'fin.sales_invoice', 'fin.sales_invoice_line', 'fin.sales_invoice_line_detail', 'fin.journal_entry', 'fin.journal_line', 'fin.outbox', 'fin.ledger_account']
HIDE = {'workspace_id'}; NOROW = {'recorded_at', 'updated_at', 'created_at', 'payload'}
PLAIN = [  # links kept as plain ids on purpose (no foreign key: P&C ids, or one column pointing at two tables)
  ('tally.gst_registration_detail', 'party_identifier_id', 'pc.party_identifier', 'party_identifier_id'),
  ('tally.document_detail', 'source_id', 'fin.sales_invoice', 'sales_invoice_id'), ('tally.document_detail', 'source_id', 'tally.voucher', 'voucher_id'),
  ('tally.document_reference', 'from_id', 'tally.voucher', 'voucher_id'), ('tally.document_reference', 'from_id', 'fin.sales_invoice', 'sales_invoice_id'),
  ('tally.document_reference', 'ref_id', 'tally.voucher', 'voucher_id'),
  ('tally.bill_allocation', 'source_id', 'tally.voucher', 'voucher_id'), ('tally.bill_allocation', 'source_id', 'fin.sales_invoice', 'sales_invoice_id'),
  ('fin.journal_entry', 'source_document_id', 'tally.voucher', 'voucher_id'), ('fin.journal_entry', 'source_document_id', 'fin.sales_invoice', 'sales_invoice_id'),
  ('fin.outbox', 'aggregate_id', 'tally.voucher', 'voucher_id'),
]
c = psycopg2.connect(URL).cursor(cursor_factory=psycopg2.extras.RealDictCursor)
def j(v):
  if isinstance(v, (datetime.date, datetime.datetime)): return v.isoformat()[:10] if type(v) is datetime.date else v.isoformat()
  if isinstance(v, decimal.Decimal): return float(v)
  return v
meta, data, rels = {}, {}, []
for t in TABLES:
  s, n = t.split('.')
  c.execute("""SELECT column_name AS n, data_type AS ty, is_nullable = 'YES' AS nul FROM information_schema.columns WHERE table_schema=%s AND table_name=%s ORDER BY ordinal_position""", (s, n))
  cols = [dict(r) for r in c.fetchall() if r['n'] not in HIDE]
  if not cols: raise SystemExit('no table ' + t)
  c.execute("""SELECT a.attname FROM pg_index i JOIN pg_attribute a ON a.attrelid=i.indrelid AND a.attnum = ANY(i.indkey) WHERE i.indrelid=%s::regclass AND i.indisprimary""", (t,))
  pk = {r['attname'] for r in c.fetchall()}
  c.execute(f'SELECT * FROM {t}')
  rows = [{k: j(v) for k, v in r.items() if k not in HIDE | NOROW} for r in c.fetchall()]
  # FKs out of this table to tables in the picture (composite (workspace_id, x) FKs: x is the link)
  c.execute("""SELECT con.conname, cl2.relnamespace::regnamespace::text || '.' || cl2.relname AS to_t,
                 array(SELECT a.attname FROM unnest(con.conkey) WITH ORDINALITY k(n,o) JOIN pg_attribute a ON a.attrelid=con.conrelid AND a.attnum=k.n ORDER BY o) AS fcs,
                 array(SELECT a.attname FROM unnest(con.confkey) WITH ORDINALITY k(n,o) JOIN pg_attribute a ON a.attrelid=con.confrelid AND a.attnum=k.n ORDER BY o) AS tcs
               FROM pg_constraint con JOIN pg_class cl2 ON cl2.oid=con.confrelid WHERE con.contype='f' AND con.conrelid=%s::regclass""", (t,))
  fkcols = set()
  for r in c.fetchall():
    pairs = [(a, b) for a, b in zip(r['fcs'], r['tcs']) if a not in HIDE]
    if len(pairs) > 1: pairs = [p for p in pairs if p[0] != 'party_id']  # (refund_bank_account_id, party_id): party_id only keeps them consistent
    for a, b in pairs:
      fkcols.add(a)
      if r['to_t'] in TABLES and not any(x['from'] == t and x['fc'] == a and x['to'] == r['to_t'] for x in rels):
        rels.append({'from': t, 'fc': a, 'to': r['to_t'], 'tc': b, 'kind': 'fk'})
  for col in cols:
    col['pk'] = col['n'] in pk; col['fk'] = col['n'] in fkcols
    col['used'] = any(r.get(col['n']) not in (None, '', [], {}) for r in rows)
  meta[t] = {'cols': cols}; data[t] = rows
for f, fc, to, tc in PLAIN:
  if f in TABLES and to in TABLES: rels.append({'from': f, 'fc': fc, 'to': to, 'tc': tc, 'kind': 'plain'})
json.dump({'meta': meta, 'rels': rels}, open('schema.json', 'w'), ensure_ascii=False)
json.dump(data, open('data.json', 'w'), ensure_ascii=False)
print(len(TABLES), 'tables', len(rels), 'links', sum(len(v) for v in data.values()), 'rows')
