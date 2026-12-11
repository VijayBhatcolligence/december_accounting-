-- 0015 · Receivables & Payables (the party sub-ledger). Task #24, 11-Dec-2026, Event 001.
-- Design: backend_own/design/003b_bill_home_by_separation.md (Q-22 delegated: bills are not Core's), 002 (neutral words).
-- R&P writes no journal line. It keeps, per posted party line: the open item (bill / advance / settling / unallocated),
-- its dated due-date facts (changeable without a reversal, D-COI-02) and the settlements between items.
-- Tally's words are the adapter's (Q-12): bill = New Ref, settling = Agst Ref, advance = Advance, unallocated = On Account.

CREATE SCHEMA rp;

CREATE TABLE rp.open_item (
  company_id      uuid NOT NULL REFERENCES core.company (company_id),
  open_item_id    uuid PRIMARY KEY,
  line_id         uuid NOT NULL,
  party_id        uuid NOT NULL,
  account_id      uuid NOT NULL,
  kind            text NOT NULL CHECK (kind IN ('bill', 'advance', 'settling', 'unallocated')),
  side            text NOT NULL CHECK (side IN ('dr', 'cr')),
  reference       text NOT NULL CHECK (btrim(reference) <> '' AND length(reference) <= 100),
  bill_date       date NOT NULL,
  amount          numeric(18,2) NOT NULL CHECK (amount > 0),
  currency_code   char(3) NOT NULL CHECK (currency_code ~ '^[A-Z]{3}$'),
  source_doc_type text NOT NULL CHECK (length(source_doc_type) <= 40),
  source_doc_id   uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      text NOT NULL,
  UNIQUE (company_id, open_item_id),
  UNIQUE (line_id), -- one open item per party line (003 §6: one reference per line)
  FOREIGN KEY (company_id, line_id) REFERENCES core.journal_line (company_id, line_id),
  FOREIGN KEY (company_id, account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, party_id) REFERENCES core.party_ledger (company_id, party_id)
);
-- A bill or an advance name is used once per party and control account (Tally matches bills by name).
CREATE UNIQUE INDEX open_item_reference_once ON rp.open_item (company_id, party_id, account_id, reference)
  WHERE kind IN ('bill', 'advance');

-- The item copies its line: same party, account, amount, side, currency (R&P reads Core's line; it never writes it).
CREATE FUNCTION rp.open_item_fits_line() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE l core.journal_line;
BEGIN
  SELECT * INTO l FROM core.journal_line WHERE line_id = NEW.line_id;
  IF NOT FOUND OR l.party_id IS NULL THEN
    RAISE EXCEPTION 'NOT_A_PARTY_LINE: an open item needs a posted party line' USING ERRCODE = 'check_violation';
  END IF;
  IF l.party_id <> NEW.party_id OR l.account_id <> NEW.account_id OR l.currency_code <> NEW.currency_code
     OR NEW.amount <> greatest(l.debit, l.credit) OR NEW.side <> (CASE WHEN l.debit > 0 THEN 'dr' ELSE 'cr' END) THEN
    RAISE EXCEPTION 'OPEN_ITEM_NOT_ITS_LINE: the open item must copy its line (party, account, amount, side, currency)' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER open_item_fits_line BEFORE INSERT ON rp.open_item FOR EACH ROW EXECUTE FUNCTION rp.open_item_fits_line();

-- Due dates are dated facts: the latest row is the current due date. Only a bill has one.
CREATE TABLE rp.due_date_fact (
  company_id   uuid NOT NULL,
  fact_id      uuid PRIMARY KEY,
  open_item_id uuid NOT NULL,
  due_date     date NOT NULL,
  credit_days  integer CHECK (credit_days >= 0),
  reason       text NOT NULL CHECK (btrim(reason) <> '' AND length(reason) <= 200),
  recorded_at  timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by  text NOT NULL,
  FOREIGN KEY (company_id, open_item_id) REFERENCES rp.open_item (company_id, open_item_id)
);
CREATE INDEX due_date_fact_item ON rp.due_date_fact (open_item_id, recorded_at DESC);

CREATE FUNCTION rp.due_date_fits() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE i rp.open_item;
BEGIN
  SELECT * INTO i FROM rp.open_item WHERE open_item_id = NEW.open_item_id;
  IF i.kind <> 'bill' THEN
    RAISE EXCEPTION 'DUE_DATE_ONLY_ON_A_BILL: % "%" has no due date', i.kind, i.reference USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.due_date < i.bill_date THEN
    RAISE EXCEPTION 'DUE_BEFORE_BILL: due date % is before the bill date %', NEW.due_date, i.bill_date USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER due_date_fits BEFORE INSERT ON rp.due_date_fact FOR EACH ROW EXECUTE FUNCTION rp.due_date_fits();

-- A settlement matches a debit item with a credit item of the same party and account (never across accounts, D-X45-07).
CREATE TABLE rp.settlement (
  company_id      uuid NOT NULL REFERENCES core.company (company_id),
  settlement_id   uuid PRIMARY KEY,
  debit_item_id   uuid NOT NULL,
  credit_item_id  uuid NOT NULL,
  amount          numeric(18,2) NOT NULL CHECK (amount > 0),
  currency_code   char(3) NOT NULL CHECK (currency_code ~ '^[A-Z]{3}$'),
  settled_on      date NOT NULL,
  source_doc_type text NOT NULL CHECK (length(source_doc_type) <= 40),
  source_doc_id   uuid,
  created_at      timestamptz NOT NULL DEFAULT now(),
  created_by      text NOT NULL,
  FOREIGN KEY (company_id, debit_item_id) REFERENCES rp.open_item (company_id, open_item_id),
  FOREIGN KEY (company_id, credit_item_id) REFERENCES rp.open_item (company_id, open_item_id),
  CHECK (debit_item_id <> credit_item_id)
);
CREATE INDEX settlement_debit ON rp.settlement (debit_item_id);
CREATE INDEX settlement_credit ON rp.settlement (credit_item_id);

CREATE FUNCTION rp.settlement_fits() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE d rp.open_item; c rp.open_item; used numeric;
BEGIN
  -- a lock per item: two settlements of the same bill never race (Aryan's _bill_lock, 003b §5)
  SELECT * INTO d FROM rp.open_item WHERE open_item_id = NEW.debit_item_id FOR UPDATE;
  SELECT * INTO c FROM rp.open_item WHERE open_item_id = NEW.credit_item_id FOR UPDATE;
  IF d.side <> 'dr' OR c.side <> 'cr' THEN
    RAISE EXCEPTION 'SETTLEMENT_SIDES: a settlement matches a debit item with a credit item' USING ERRCODE = 'check_violation';
  END IF;
  IF d.party_id <> c.party_id OR d.account_id <> c.account_id THEN
    RAISE EXCEPTION 'SETTLEMENT_ACROSS: items of different parties or accounts cannot settle each other' USING ERRCODE = 'check_violation';
  END IF;
  IF NEW.currency_code <> d.currency_code OR NEW.currency_code <> c.currency_code THEN
    RAISE EXCEPTION 'CURRENCY_MISMATCH: settlement currency differs from its items' USING ERRCODE = 'check_violation';
  END IF;
  SELECT coalesce(sum(amount), 0) INTO used FROM rp.settlement WHERE debit_item_id = d.open_item_id OR credit_item_id = d.open_item_id;
  IF used + NEW.amount > d.amount THEN
    RAISE EXCEPTION 'EXCEEDS_OPEN: "%" has % open, % asked', d.reference, d.amount - used, NEW.amount USING ERRCODE = 'check_violation';
  END IF;
  SELECT coalesce(sum(amount), 0) INTO used FROM rp.settlement WHERE debit_item_id = c.open_item_id OR credit_item_id = c.open_item_id;
  IF used + NEW.amount > c.amount THEN
    RAISE EXCEPTION 'EXCEEDS_OPEN: "%" has % open, % asked', c.reference, c.amount - used, NEW.amount USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER settlement_fits BEFORE INSERT ON rp.settlement FOR EACH ROW EXECUTE FUNCTION rp.settlement_fits();

CREATE TRIGGER open_item_append_only BEFORE UPDATE OR DELETE ON rp.open_item FOR EACH ROW EXECUTE FUNCTION core.append_only();
CREATE TRIGGER due_date_fact_append_only BEFORE UPDATE OR DELETE ON rp.due_date_fact FOR EACH ROW EXECUTE FUNCTION core.append_only();
CREATE TRIGGER settlement_append_only BEFORE UPDATE OR DELETE ON rp.settlement FOR EACH ROW EXECUTE FUNCTION core.append_only();

-- What is open: amount less what was settled. A view, nothing stored twice.
CREATE VIEW rp.open_item_balance AS
SELECT i.*,
       coalesce((SELECT sum(s.amount) FROM rp.settlement s WHERE s.debit_item_id = i.open_item_id OR s.credit_item_id = i.open_item_id), 0) AS settled,
       i.amount - coalesce((SELECT sum(s.amount) FROM rp.settlement s WHERE s.debit_item_id = i.open_item_id OR s.credit_item_id = i.open_item_id), 0) AS open_amount,
       (SELECT f.due_date FROM rp.due_date_fact f WHERE f.open_item_id = i.open_item_id ORDER BY f.recorded_at DESC, f.fact_id LIMIT 1) AS due_date,
       (SELECT f.credit_days FROM rp.due_date_fact f WHERE f.open_item_id = i.open_item_id ORDER BY f.recorded_at DESC, f.fact_id LIMIT 1) AS credit_days
  FROM rp.open_item i;

-- The tie-out, at COMMIT (owned by R&P; it reads Core's line and writes nothing there): every party line on a bill-wise
-- party ledger has its open item, and a bill has its first due date.
CREATE FUNCTION rp.party_line_has_open_item() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.party_id IS NOT NULL
     AND EXISTS (SELECT 1 FROM core.party_ledger WHERE company_id = NEW.company_id AND party_id = NEW.party_id AND bill_wise)
     AND NOT EXISTS (SELECT 1 FROM rp.open_item WHERE line_id = NEW.line_id) THEN
    RAISE EXCEPTION 'OPEN_ITEM_MISSING: line % names a bill-wise party but has no open item (R&P)', NEW.line_no USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER party_line_has_open_item AFTER INSERT ON core.journal_line
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION rp.party_line_has_open_item();

CREATE FUNCTION rp.bill_has_due_date() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NEW.kind = 'bill' AND NOT EXISTS (SELECT 1 FROM rp.due_date_fact WHERE open_item_id = NEW.open_item_id) THEN
    RAISE EXCEPTION 'DUE_DATE_MISSING: bill "%" has no due date', NEW.reference USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER bill_has_due_date AFTER INSERT ON rp.open_item
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION rp.bill_has_due_date();
