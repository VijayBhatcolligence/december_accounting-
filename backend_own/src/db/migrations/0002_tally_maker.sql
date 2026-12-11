-- 0002: what the Tally maker needs that the core (schema rev 19, migration 0001) does not have yet.
-- Every block names its gap in december_start/06_gaps/. Nothing in 0001 is edited: a change is an ALTER here.

-- ------------------------------------------------------------------ GAP-001: no item master in the core
-- Items lived in code (catalogue.ts, G20 / T8). Tally creates units and stock items as masters (setup item SET-09).
CREATE TABLE inv.unit (
  workspace_id   text NOT NULL,
  unit_code      text NOT NULL,                      -- Tally's "Symbol", e.g. NOS
  display_name   text NOT NULL,                      -- Tally's "Formal name", e.g. Numbers
  uqc            text NOT NULL,                      -- GST unit quantity code, e.g. NOS
  decimal_places integer NOT NULL DEFAULT 0,
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, unit_code),
  CONSTRAINT unit_code_not_blank CHECK (btrim(unit_code) <> ''),
  CONSTRAINT unit_decimals_in_range CHECK (decimal_places BETWEEN 0 AND 4)
);

CREATE TABLE inv.item (
  workspace_id   text NOT NULL,
  item_code      text NOT NULL,
  display_name   text NOT NULL,
  unit_code      text NOT NULL,
  hsn_sac        text,
  gst_applicable boolean NOT NULL DEFAULT true,
  gst_rate       numeric(5,2),
  recorded_at    timestamptz NOT NULL DEFAULT now(),
  updated_at     timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, item_code),
  FOREIGN KEY (workspace_id, unit_code) REFERENCES inv.unit (workspace_id, unit_code) DEFERRABLE INITIALLY IMMEDIATE,
  CONSTRAINT item_name_not_blank CHECK (btrim(display_name) <> ''),
  CONSTRAINT item_gst_rate_valid CHECK (gst_rate IS NULL OR gst_rate IN (0, 0.1, 0.25, 1, 1.5, 3, 5, 6, 7.5, 12, 18, 28, 40)),
  CONSTRAINT item_gst_needs_rate CHECK (NOT gst_applicable OR gst_rate IS NOT NULL),
  CONSTRAINT item_hsn_digits CHECK (hsn_sac IS NULL OR hsn_sac ~ '^[0-9]{4,8}$')
);
CREATE UNIQUE INDEX item_name_per_workspace ON inv.item (workspace_id, lower(display_name));

-- ------------------------------------------------------------------ GAP-002: journal voucher types
-- Rev 19 allows purchase, opening, sales, stock_return. Tally's accounting vouchers need payment, receipt, contra and
-- journal too (milestone M1). Credit and debit notes keep posting as 'sales' (rev 18: their own document, one entry each).
ALTER TABLE fin.journal_entry DROP CONSTRAINT journal_entry_voucher_type_valid;
ALTER TABLE fin.journal_entry ADD CONSTRAINT journal_entry_voucher_type_valid
  CHECK (voucher_type IN ('purchase', 'opening', 'sales', 'stock_return', 'payment', 'receipt', 'contra', 'journal'));

-- ------------------------------------------------------------------ GAP-003: the journal's commit rules
-- out.sql says fin.check_journal_entry (8 rules) lives in the engine repo's migrations, not in the schema file. The rules
-- the Tally maker relies on are here, checked at COMMIT (all lines are in by then), with the code in the message.
CREATE FUNCTION fin.check_journal_entry_at_commit() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE
  je fin.journal_entry; dr numeric; cr numeric; n integer; bad record; fy fin.fiscal_year;
  eid uuid := CASE WHEN TG_TABLE_NAME = 'journal_entry' THEN NEW.journal_entry_id ELSE NEW.journal_entry_id END;
BEGIN
  SELECT * INTO je FROM fin.journal_entry WHERE journal_entry_id = eid;
  IF NOT FOUND THEN RETURN NULL; END IF;
  SELECT coalesce(sum(debit), 0), coalesce(sum(credit), 0), count(*) INTO dr, cr, n FROM fin.journal_line WHERE journal_entry_id = eid;
  IF n < 2 THEN
    RAISE EXCEPTION 'ENTRY_TOO_SHORT: an entry needs at least two lines (it has %)', n USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_entry_rules';
  END IF;
  IF dr <> cr THEN
    RAISE EXCEPTION 'ENTRY_NOT_BALANCED: debits % and credits % differ', dr, cr USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_entry_rules';
  END IF;
  SELECT l.line_no, a.display_name INTO bad FROM fin.journal_line l JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
   WHERE l.journal_entry_id = eid AND a.is_group LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'POSTED_TO_A_GROUP: line % posts to the group "%"', bad.line_no, bad.display_name USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_entry_rules';
  END IF;
  SELECT l.line_no, a.display_name INTO bad FROM fin.journal_line l JOIN fin.ledger_account a ON a.account_code = l.ledger_account_code
   WHERE l.journal_entry_id = eid AND ((a.account_type = 'receivable') <> (l.debtor_account_id IS NOT NULL)) LIMIT 1;
  IF FOUND THEN
    RAISE EXCEPTION 'SUBLEDGER_MISMATCH: line % on "%": a receivable ledger line must name a customer, and only it may', bad.line_no, bad.display_name
      USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_entry_rules';
  END IF;
  SELECT * INTO fy FROM fin.fiscal_year WHERE fiscal_year_id = je.fiscal_year_id;
  IF je.posting_date < fy.start_date OR je.posting_date > fy.end_date THEN
    RAISE EXCEPTION 'ENTRY_OUTSIDE_ITS_YEAR: % is not in %', je.posting_date, fy.label USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_entry_rules';
  END IF;
  IF fy.is_closed THEN
    RAISE EXCEPTION 'FINANCIAL_YEAR_CLOSED: % is closed', fy.label USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_entry_rules';
  END IF;
  IF EXISTS (SELECT 1 FROM fin.journal_line WHERE journal_entry_id = eid AND workspace_id <> je.workspace_id) THEN
    RAISE EXCEPTION 'ENTRY_ACROSS_COMPANIES: a line belongs to another workspace' USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_entry_rules';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_entry_rules AFTER INSERT ON fin.journal_entry
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fin.check_journal_entry_at_commit();
CREATE CONSTRAINT TRIGGER journal_line_rules AFTER INSERT ON fin.journal_line
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION fin.check_journal_entry_at_commit();

-- The journal is never edited (the audit trail; framework §5): a correction is a reversal plus a new entry.
CREATE FUNCTION fin.journal_is_append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'JOURNAL_IS_APPEND_ONLY: % on % is not allowed; post a reversal instead', TG_OP, TG_TABLE_NAME
    USING ERRCODE = 'check_violation', CONSTRAINT = 'journal_is_append_only';
END $$;
CREATE TRIGGER journal_entry_append_only BEFORE UPDATE OR DELETE ON fin.journal_entry
  FOR EACH ROW EXECUTE FUNCTION fin.journal_is_append_only();
CREATE TRIGGER journal_line_append_only BEFORE UPDATE OR DELETE ON fin.journal_line
  FOR EACH ROW EXECUTE FUNCTION fin.journal_is_append_only();

-- ------------------------------------------------------------------ The Tally layer (schema tally)
-- Only what is Tally's own shape, keyed by core ids. No money, no balances (ARCHITECTURE.md rule 3).
CREATE SCHEMA tally;

-- Tally's 28 predefined groups, each mapped to the core's Schedule III head (seeded in 0003).
CREATE TABLE tally."group" (
  group_code        text PRIMARY KEY,
  display_name      text NOT NULL UNIQUE,
  parent_group_code text REFERENCES tally."group" (group_code),
  is_primary        boolean NOT NULL,
  tally_nature      text NOT NULL CHECK (tally_nature IN ('asset', 'liability', 'income', 'expense')),
  core_kind         text NOT NULL CHECK (core_kind IN ('asset', 'liability', 'equity', 'income', 'expense')),
  core_head_code    text NOT NULL REFERENCES fin.ledger_account (account_code),
  party_kind        text CHECK (party_kind IN ('debtor', 'creditor')),
  sort_order        integer NOT NULL
);

-- The company as Tally shows it (one per database for now: GAP-004).
CREATE TABLE tally.company (
  workspace_id      text PRIMARY KEY,
  operated_party_id uuid NOT NULL,
  display_name      text NOT NULL,
  mailing_name      text NOT NULL,
  state_gst_code    text NOT NULL REFERENCES fin.gst_state_code (gst_code),
  books_from        date NOT NULL,
  gst_enabled       boolean NOT NULL DEFAULT false,
  created_at        timestamptz NOT NULL DEFAULT now(),
  FOREIGN KEY (workspace_id, operated_party_id) REFERENCES pc.operated_party (workspace_id, operated_party_id)
);

-- Who is working: the maker (Accounts Executive) and the checker (Accounts Manager). Tally has one user; we keep maker-checker.
CREATE TABLE tally.app_user (
  workspace_id text NOT NULL,
  user_code    text NOT NULL,
  contact_id   uuid NOT NULL,
  role         text NOT NULL CHECK (role IN ('maker', 'checker')),
  display_name text NOT NULL,
  PRIMARY KEY (workspace_id, user_code),
  FOREIGN KEY (workspace_id, contact_id) REFERENCES pc.contact (workspace_id, contact_id)
);

-- Tally-only options of a ledger. The ledger itself is fin.ledger_account (the core).
CREATE TABLE tally.ledger_profile (
  workspace_id        text NOT NULL,
  ledger_account_code text NOT NULL REFERENCES fin.ledger_account (account_code),
  tally_group_code    text NOT NULL REFERENCES tally."group" (group_code),
  gst_applicable      boolean NOT NULL DEFAULT false,
  type_of_supply      text CHECK (type_of_supply IN ('goods', 'services')),
  type_of_duty        text CHECK (type_of_duty IN ('gst')),
  tax_type            text CHECK (tax_type IN ('central', 'state', 'integrated')),
  recorded_at         timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, ledger_account_code),
  CONSTRAINT ledger_profile_tax_type_needs_duty CHECK ((tax_type IS NULL) = (type_of_duty IS NULL))
);

-- Tally's voucher types and their numbering prefix; the running number is fin.document_sequence.
CREATE TABLE tally.voucher_type (
  workspace_id      text NOT NULL,
  voucher_type_code text NOT NULL,
  display_name      text NOT NULL,
  shortcut          text NOT NULL,
  document_type     text NOT NULL,
  prefix            text NOT NULL DEFAULT '',
  number_width      integer NOT NULL DEFAULT 4,
  PRIMARY KEY (workspace_id, voucher_type_code)
);

-- ------------------------------------------------------------------ GAP-005: the invoice line keeps no rate, HSN or GST rate
-- fin.sales_invoice_line holds the entry (side, ledger, amount, item, quantity). Printing the invoice and filing GSTR-1 need
-- the rate, the HSN and the tax rate too. A "line details" table (framework socket 2): 1:1 with the line, same key.
CREATE TABLE fin.sales_invoice_line_detail (
  sales_invoice_line_id uuid PRIMARY KEY REFERENCES fin.sales_invoice_line (sales_invoice_line_id) DEFERRABLE INITIALLY IMMEDIATE,
  workspace_id          text NOT NULL,
  unit_code             text,
  rate                  numeric(18,4) NOT NULL,
  discount              numeric(18,2) NOT NULL DEFAULT 0,
  hsn_sac               text,
  gst_rate              numeric(5,2) NOT NULL,
  CONSTRAINT line_detail_rate_not_negative CHECK (rate >= 0 AND discount >= 0)
);
