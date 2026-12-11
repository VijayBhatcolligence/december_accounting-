-- 0021 · Tally names over the neutral core (Tally layer; never balances). Task #24, 11-Dec-2026, EV-001.
-- Note 001 §3 C: a Tally ledger maps to one account, or to one (party, control account) pair: "Ganesh Engineering"
-- (Sundry Debtors) = Ganesh on Trade receivables. The app's adapter reads these (Q-12); Core never does.

CREATE TABLE tally.account_profile (
  company_id  uuid NOT NULL REFERENCES core.company (company_id),
  account_id  uuid NOT NULL,
  tally_name  text NOT NULL CHECK (btrim(tally_name) <> '' AND length(tally_name) <= 200),
  tally_group text NOT NULL CHECK (btrim(tally_group) <> '' AND length(tally_group) <= 100),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  text NOT NULL,
  PRIMARY KEY (company_id, account_id),
  UNIQUE (company_id, tally_name),
  FOREIGN KEY (company_id, account_id) REFERENCES core.account (company_id, account_id)
);

CREATE TABLE tally.party_ledger_profile (
  company_id  uuid NOT NULL,
  party_id    uuid NOT NULL,
  account_id  uuid NOT NULL,
  tally_name  text NOT NULL CHECK (btrim(tally_name) <> '' AND length(tally_name) <= 200),
  tally_group text NOT NULL CHECK (btrim(tally_group) <> '' AND length(tally_group) <= 100),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  text NOT NULL,
  PRIMARY KEY (company_id, party_id, account_id),
  UNIQUE (company_id, tally_name),
  FOREIGN KEY (company_id, party_id) REFERENCES core.party_ledger (company_id, party_id),
  FOREIGN KEY (company_id, account_id) REFERENCES core.account (company_id, account_id)
);

-- Tally ledger names are unique across all ledgers of a company (one name space).
CREATE FUNCTION tally.ledger_name_once() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF (TG_TABLE_NAME = 'account_profile' AND EXISTS (SELECT 1 FROM tally.party_ledger_profile WHERE company_id = NEW.company_id AND lower(tally_name) = lower(NEW.tally_name)))
  OR (TG_TABLE_NAME = 'party_ledger_profile' AND EXISTS (SELECT 1 FROM tally.account_profile WHERE company_id = NEW.company_id AND lower(tally_name) = lower(NEW.tally_name))) THEN
    RAISE EXCEPTION 'TALLY_NAME_TAKEN: a ledger named "%" already exists', NEW.tally_name USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER account_profile_name_once BEFORE INSERT OR UPDATE ON tally.account_profile FOR EACH ROW EXECUTE FUNCTION tally.ledger_name_once();
CREATE TRIGGER party_ledger_profile_name_once BEFORE INSERT OR UPDATE ON tally.party_ledger_profile FOR EACH ROW EXECUTE FUNCTION tally.ledger_name_once();
