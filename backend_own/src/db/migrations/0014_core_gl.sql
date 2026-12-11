-- 0014 · Core Accounting (general ledger), Backend 1.2 neutral core. Task #24, 11-Dec-2026, Event 001.
-- Design: backend_own/design/001_party_ledger.md (Q-15 = C: control accounts + the party on each line),
--         003b (bills are R&P's, not Core's), BUILD_EV001.md §2.
-- Only Core writes these tables. Company isolation: every table carries company_id and every link is (company_id, id).
-- Non-negotiables held here: Dr = Cr at COMMIT, posted rows append-only (reversal instead), exact decimals with currency,
-- audit fields. Nothing in 0001-0013 is changed.

CREATE SCHEMA core;

-- The company we keep the books for. Its identity (name, GSTIN, address) is P&C's party; Core keeps the accounting facts.
CREATE TABLE core.company (
  company_id    uuid PRIMARY KEY,
  party_id      uuid NOT NULL REFERENCES pc.party (party_id),
  name          text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 200),
  base_currency char(3) NOT NULL DEFAULT 'INR' CHECK (base_currency ~ '^[A-Z]{3}$'),
  books_from    date NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    text NOT NULL,
  UNIQUE (party_id)
);

CREATE TABLE core.fiscal_period (
  company_id uuid NOT NULL REFERENCES core.company (company_id),
  period_id  uuid PRIMARY KEY,
  starts_on  date NOT NULL,
  ends_on    date NOT NULL,
  status     text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL,
  CHECK (starts_on <= ends_on),
  UNIQUE (company_id, period_id),
  CONSTRAINT fiscal_period_no_overlap EXCLUDE USING gist (company_id WITH =, daterange(starts_on, ends_on, '[]') WITH &&)
);

-- The chart: neutral accounts. A control account (receivable, payable, advances) is a party sub-ledger: every line on it
-- names a party, and no other line may (both ways, trigger below). Control accounts take no manual journal (D-CD-09).
CREATE TABLE core.account (
  company_id   uuid NOT NULL REFERENCES core.company (company_id),
  account_id   uuid PRIMARY KEY,
  code         text NOT NULL CHECK (btrim(code) <> '' AND length(code) <= 40),
  name         text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 200),
  nature       text NOT NULL CHECK (nature IN ('asset', 'liability', 'equity', 'income', 'expense')),
  subledger    text NOT NULL DEFAULT 'none' CHECK (subledger IN ('none', 'party')),
  control_kind text CHECK (control_kind IN ('receivable', 'payable', 'customer_advance', 'vendor_advance')),
  allow_manual boolean NOT NULL DEFAULT true,
  active       boolean NOT NULL DEFAULT true,
  created_at   timestamptz NOT NULL DEFAULT now(),
  created_by   text NOT NULL,
  updated_at   timestamptz NOT NULL DEFAULT now(),
  updated_by   text NOT NULL,
  UNIQUE (company_id, account_id),
  UNIQUE (company_id, code),
  UNIQUE (company_id, name),
  CONSTRAINT account_control_is_party_subledger CHECK ((subledger = 'party') = (control_kind IS NOT NULL)),
  CONSTRAINT account_control_no_manual CHECK (control_kind IS NULL OR NOT allow_manual),
  CONSTRAINT account_control_nature CHECK (control_kind IS NULL
    OR (control_kind IN ('receivable', 'vendor_advance') AND nature = 'asset')
    OR (control_kind IN ('payable', 'customer_advance') AND nature = 'liability'))
);

-- One thin row per (company, P&C party): which control accounts, bill-wise, currency, blocked (note 001 §3 C).
CREATE TABLE core.party_ledger (
  company_id            uuid NOT NULL REFERENCES core.company (company_id),
  party_id              uuid NOT NULL REFERENCES pc.party (party_id),
  receivable_account_id uuid,
  payable_account_id    uuid,
  bill_wise             boolean NOT NULL DEFAULT true,
  currency_code         char(3) NOT NULL DEFAULT 'INR' CHECK (currency_code ~ '^[A-Z]{3}$'),
  blocked               boolean NOT NULL DEFAULT false,
  created_at            timestamptz NOT NULL DEFAULT now(),
  created_by            text NOT NULL,
  updated_at            timestamptz NOT NULL DEFAULT now(),
  updated_by            text NOT NULL,
  PRIMARY KEY (company_id, party_id),
  FOREIGN KEY (company_id, receivable_account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, payable_account_id) REFERENCES core.account (company_id, account_id)
);

CREATE FUNCTION core.party_ledger_accounts_fit() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.receivable_account_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.account WHERE account_id = NEW.receivable_account_id AND control_kind = 'receivable') THEN
    RAISE EXCEPTION 'NOT_A_RECEIVABLE_ACCOUNT: the receivable account must be a receivable control account' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.payable_account_id IS NOT NULL AND NOT EXISTS (SELECT 1 FROM core.account WHERE account_id = NEW.payable_account_id AND control_kind = 'payable') THEN
    RAISE EXCEPTION 'NOT_A_PAYABLE_ACCOUNT: the payable account must be a payable control account' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER party_ledger_accounts_fit BEFORE INSERT OR UPDATE ON core.party_ledger
  FOR EACH ROW EXECUTE FUNCTION core.party_ledger_accounts_fit();

CREATE TABLE core.journal_entry (
  company_id        uuid NOT NULL REFERENCES core.company (company_id),
  entry_id          uuid PRIMARY KEY,
  posting_date      date NOT NULL,
  document_date     date,
  narration         text CHECK (length(narration) <= 500),
  source_context    text NOT NULL CHECK (source_context IN ('core', 'sales', 'inventory', 'purchase', 'rp')),
  source_doc_type   text NOT NULL CHECK (btrim(source_doc_type) <> '' AND length(source_doc_type) <= 40),
  source_doc_id     uuid,
  idempotency_key   text NOT NULL CHECK (btrim(idempotency_key) <> '' AND length(idempotency_key) <= 200),
  reverses_entry_id uuid,
  currency_code     char(3) NOT NULL CHECK (currency_code ~ '^[A-Z]{3}$'),
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        text NOT NULL,
  UNIQUE (company_id, entry_id),
  UNIQUE (company_id, idempotency_key),
  UNIQUE (reverses_entry_id),
  FOREIGN KEY (company_id, reverses_entry_id) REFERENCES core.journal_entry (company_id, entry_id),
  CHECK (reverses_entry_id IS NULL OR reverses_entry_id <> entry_id)
);
CREATE INDEX journal_entry_source ON core.journal_entry (company_id, source_doc_id);

CREATE TABLE core.journal_line (
  company_id    uuid NOT NULL,
  line_id       uuid PRIMARY KEY,
  entry_id      uuid NOT NULL,
  line_no       integer NOT NULL CHECK (line_no > 0),
  account_id    uuid NOT NULL,
  party_id      uuid,
  debit         numeric(18,2) NOT NULL DEFAULT 0,
  credit        numeric(18,2) NOT NULL DEFAULT 0,
  currency_code char(3) NOT NULL CHECK (currency_code ~ '^[A-Z]{3}$'),
  note          text CHECK (length(note) <= 500),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    text NOT NULL,
  UNIQUE (company_id, line_id),
  UNIQUE (entry_id, line_no),
  FOREIGN KEY (company_id, entry_id) REFERENCES core.journal_entry (company_id, entry_id), -- not deferred: the entry exists before its lines
  FOREIGN KEY (company_id, account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, party_id) REFERENCES core.party_ledger (company_id, party_id),
  CONSTRAINT journal_line_one_side CHECK (debit >= 0 AND credit >= 0 AND ((debit = 0) <> (credit = 0)))
);
CREATE INDEX journal_line_party ON core.journal_line (company_id, party_id, account_id);
CREATE INDEX journal_line_account ON core.journal_line (company_id, account_id);

-- Per line, at insert: the party rule both ways, the line's currency, manual entries off control accounts, blocked party.
CREATE FUNCTION core.journal_line_fits() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE a core.account; je core.journal_entry;
BEGIN
  SELECT * INTO a FROM core.account WHERE account_id = NEW.account_id;
  SELECT * INTO je FROM core.journal_entry WHERE entry_id = NEW.entry_id;
  IF a.subledger = 'party' AND NEW.party_id IS NULL THEN
    RAISE EXCEPTION 'PARTY_REQUIRED: line % on "%" must name a party', NEW.line_no, a.name USING ERRCODE = 'check_violation';
  END IF;
  IF a.subledger = 'none' AND NEW.party_id IS NOT NULL THEN
    RAISE EXCEPTION 'PARTY_NOT_ALLOWED: line % on "%" may not name a party', NEW.line_no, a.name USING ERRCODE = 'check_violation';
  END IF;
  IF NOT a.active THEN
    RAISE EXCEPTION 'ACCOUNT_INACTIVE: "%" is not active', a.name USING ERRCODE = 'check_violation';
  END IF;
  IF je.entry_id IS NOT NULL THEN
    IF NEW.currency_code <> je.currency_code THEN
      RAISE EXCEPTION 'CURRENCY_MISMATCH: line % is in %, the entry in %', NEW.line_no, NEW.currency_code, je.currency_code USING ERRCODE = 'check_violation';
    END IF;
    IF je.source_context = 'core' AND je.source_doc_type = 'manual' AND NOT a.allow_manual THEN
      RAISE EXCEPTION 'CONTROL_ACCOUNT_MANUAL: "%" takes no manual journal; use the document that settles it', a.name USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  IF NEW.party_id IS NOT NULL AND je.reverses_entry_id IS NULL
     AND EXISTS (SELECT 1 FROM core.party_ledger WHERE company_id = NEW.company_id AND party_id = NEW.party_id AND blocked) THEN
    RAISE EXCEPTION 'PARTY_BLOCKED: the party''s ledger is blocked for posting' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_line_fits BEFORE INSERT ON core.journal_line FOR EACH ROW EXECUTE FUNCTION core.journal_line_fits();

-- Per entry, at insert: an open period, the company's base currency (until note 005), a reversal of the same company.
CREATE FUNCTION core.journal_entry_fits() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE p core.fiscal_period; base char(3);
BEGIN
  SELECT * INTO p FROM core.fiscal_period
   WHERE company_id = NEW.company_id AND NEW.posting_date BETWEEN starts_on AND ends_on;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'NO_PERIOD: no period holds %', NEW.posting_date USING ERRCODE = 'check_violation';
  END IF;
  IF p.status <> 'open' THEN
    RAISE EXCEPTION 'PERIOD_CLOSED: % falls in a closed period (% to %)', NEW.posting_date, p.starts_on, p.ends_on USING ERRCODE = 'check_violation';
  END IF;
  SELECT base_currency INTO base FROM core.company WHERE company_id = NEW.company_id;
  IF NEW.currency_code <> base THEN
    RAISE EXCEPTION 'CURRENCY_NOT_BASE: entries are in the base currency % until foreign currency is built (note 005)', base USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER journal_entry_fits BEFORE INSERT ON core.journal_entry FOR EACH ROW EXECUTE FUNCTION core.journal_entry_fits();

-- At COMMIT: at least two lines, Dr = Cr, and a reversal mirrors its original's total.
CREATE FUNCTION core.journal_entry_balanced() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE eid uuid; n integer; dr numeric; cr numeric; je core.journal_entry; odr numeric;
BEGIN
  eid := NEW.entry_id;
  SELECT * INTO je FROM core.journal_entry WHERE entry_id = eid;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'ENTRY_MISSING: lines without their entry' USING ERRCODE = 'check_violation';
  END IF;
  SELECT count(*), coalesce(sum(debit), 0), coalesce(sum(credit), 0) INTO n, dr, cr FROM core.journal_line WHERE entry_id = eid;
  IF n < 2 THEN
    RAISE EXCEPTION 'TOO_FEW_LINES: an entry needs at least two lines (has %)', n USING ERRCODE = 'check_violation';
  END IF;
  IF dr <> cr THEN
    RAISE EXCEPTION 'NOT_BALANCED: debits % <> credits %', dr, cr USING ERRCODE = 'check_violation';
  END IF;
  IF je.reverses_entry_id IS NOT NULL THEN
    SELECT coalesce(sum(debit), 0) INTO odr FROM core.journal_line WHERE entry_id = je.reverses_entry_id;
    IF odr <> dr THEN
      RAISE EXCEPTION 'REVERSAL_MISMATCH: the reversal (%) differs from the original (%)', dr, odr USING ERRCODE = 'check_violation';
    END IF;
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER journal_entry_balanced AFTER INSERT ON core.journal_entry
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION core.journal_entry_balanced();
CREATE CONSTRAINT TRIGGER journal_line_balanced AFTER INSERT ON core.journal_line
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION core.journal_entry_balanced();

-- Posted rows are never edited or deleted: a correction is a reversal plus a new entry.
CREATE FUNCTION core.append_only() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  RAISE EXCEPTION 'APPEND_ONLY: % on %.% is not allowed; post a reversal instead', TG_OP, TG_TABLE_SCHEMA, TG_TABLE_NAME
    USING ERRCODE = 'check_violation';
END $$;
CREATE TRIGGER journal_entry_append_only BEFORE UPDATE OR DELETE ON core.journal_entry FOR EACH ROW EXECUTE FUNCTION core.append_only();
CREATE TRIGGER journal_line_append_only BEFORE UPDATE OR DELETE ON core.journal_line FOR EACH ROW EXECUTE FUNCTION core.append_only();
CREATE TRIGGER journal_entry_no_truncate BEFORE TRUNCATE ON core.journal_entry FOR EACH STATEMENT EXECUTE FUNCTION core.append_only();
CREATE TRIGGER journal_line_no_truncate BEFORE TRUNCATE ON core.journal_line FOR EACH STATEMENT EXECUTE FUNCTION core.append_only();
