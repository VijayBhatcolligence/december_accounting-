-- 0019 · Sales: the tax invoice, its lines, the document party (bill-to / ship-to snapshot) and terms. Task #24, EV-001.
-- Q-27: a draft lives here and writes nothing in Core. Posting asks Core for the entry, R&P for the bill, Inventory for
-- the goods (unless a delivery note moved them). Cancel = Core reversal + R&P settlement + goods back. Nothing is deleted.
-- Note 004: document_party and document_terms are Sales' (bill-to, ship-to picked from P&C addresses, Q-07; order terms).

CREATE TABLE sales.invoice (
  company_id        uuid NOT NULL REFERENCES core.company (company_id),
  invoice_id        uuid PRIMARY KEY,
  invoice_no        text CHECK (btrim(invoice_no) <> '' AND length(invoice_no) <= 16), -- GST rule 46: up to 16 characters
  invoice_date      date NOT NULL,
  party_id          uuid NOT NULL REFERENCES pc.party (party_id),
  status            text NOT NULL DEFAULT 'draft' CHECK (status IN ('draft', 'posted', 'cancelled', 'discarded')),
  ship_to_party_id    uuid REFERENCES pc.party (party_id),                    -- Q-07: picked on the invoice (kept on a draft)
  ship_to_location_id uuid REFERENCES pc.business_location (business_location_id),
  place_of_supply   char(2) NOT NULL CHECK (place_of_supply ~ '^[0-9]{2}$'),
  supply            text NOT NULL CHECK (supply IN ('intra', 'inter')),
  credit_days       integer NOT NULL DEFAULT 0 CHECK (credit_days BETWEEN 0 AND 3650),
  due_date          date NOT NULL,
  taxable_total     numeric(18,2) NOT NULL CHECK (taxable_total >= 0),
  cgst_total        numeric(18,2) NOT NULL DEFAULT 0 CHECK (cgst_total >= 0),
  sgst_total        numeric(18,2) NOT NULL DEFAULT 0 CHECK (sgst_total >= 0),
  igst_total        numeric(18,2) NOT NULL DEFAULT 0 CHECK (igst_total >= 0),
  grand_total       numeric(18,2) NOT NULL,
  currency_code     char(3) NOT NULL DEFAULT 'INR' CHECK (currency_code ~ '^[A-Z]{3}$'),
  narration         text CHECK (length(narration) <= 500),
  journal_entry_id  uuid,
  open_item_id      uuid,
  movement_id       uuid,
  reversal_entry_id uuid,
  posted_at         timestamptz,
  posted_by         text,
  cancelled_at      timestamptz,
  cancelled_by      text,
  cancel_reason     text CHECK (length(cancel_reason) <= 200),
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        text NOT NULL,
  updated_at        timestamptz NOT NULL DEFAULT now(),
  updated_by        text NOT NULL,
  UNIQUE (company_id, invoice_id),
  UNIQUE (company_id, invoice_no),
  FOREIGN KEY (company_id, journal_entry_id) REFERENCES core.journal_entry (company_id, entry_id),
  FOREIGN KEY (company_id, reversal_entry_id) REFERENCES core.journal_entry (company_id, entry_id),
  FOREIGN KEY (company_id, open_item_id) REFERENCES rp.open_item (company_id, open_item_id),
  FOREIGN KEY (company_id, movement_id) REFERENCES inv.goods_movement (company_id, movement_id),
  CONSTRAINT invoice_grand_total CHECK (grand_total = taxable_total + cgst_total + sgst_total + igst_total),
  CONSTRAINT invoice_tax_by_supply CHECK ((supply = 'intra' AND igst_total = 0) OR (supply = 'inter' AND cgst_total = 0 AND sgst_total = 0)),
  CONSTRAINT invoice_due_not_before CHECK (due_date >= invoice_date),
  CONSTRAINT invoice_draft_has_no_entry CHECK (status NOT IN ('draft', 'discarded') OR (journal_entry_id IS NULL AND posted_at IS NULL)),
  CONSTRAINT invoice_posted_has_entry CHECK (status NOT IN ('posted', 'cancelled')
    OR (invoice_no IS NOT NULL AND journal_entry_id IS NOT NULL AND posted_at IS NOT NULL AND posted_by IS NOT NULL)),
  CONSTRAINT invoice_cancel_has_reversal CHECK ((status = 'cancelled') = (reversal_entry_id IS NOT NULL AND cancelled_at IS NOT NULL))
);

CREATE TABLE sales.invoice_line (
  company_id       uuid NOT NULL,
  invoice_line_id  uuid PRIMARY KEY,
  invoice_id       uuid NOT NULL,
  line_no          integer NOT NULL CHECK (line_no > 0),
  item_id          uuid NOT NULL,
  qty              numeric(18,3) NOT NULL CHECK (qty > 0),
  rate             numeric(18,2) NOT NULL CHECK (rate >= 0),
  taxable          numeric(18,2) NOT NULL,
  sales_account_id uuid NOT NULL,
  hsn_sac          text CHECK (hsn_sac ~ '^[0-9]{4,8}$'),
  gst_rate         numeric(5,2) NOT NULL CHECK (gst_rate >= 0 AND gst_rate <= 100),
  cgst             numeric(18,2) NOT NULL DEFAULT 0 CHECK (cgst >= 0),
  sgst             numeric(18,2) NOT NULL DEFAULT 0 CHECK (sgst >= 0),
  igst             numeric(18,2) NOT NULL DEFAULT 0 CHECK (igst >= 0),
  order_line_id    uuid,
  dn_line_id       uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       text NOT NULL,
  UNIQUE (company_id, invoice_line_id),
  UNIQUE (invoice_id, line_no),
  FOREIGN KEY (company_id, invoice_id) REFERENCES sales.invoice (company_id, invoice_id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.stock_item (company_id, item_id),
  FOREIGN KEY (company_id, sales_account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, order_line_id) REFERENCES sales.sales_order_line (company_id, order_line_id),
  FOREIGN KEY (company_id, dn_line_id) REFERENCES inv.delivery_note_line (company_id, dn_line_id),
  CONSTRAINT invoice_line_taxable CHECK (taxable = round(qty * rate, 2))
);

-- A posted invoice is frozen: only posted -> cancelled (with its reversal); a draft may change or be discarded.
CREATE FUNCTION sales.invoice_frozen_once_posted() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'APPEND_ONLY: an invoice is never deleted (discard a draft, cancel a posted one)' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status IN ('cancelled', 'discarded') THEN
    RAISE EXCEPTION 'INVOICE_CLOSED: a % invoice is not changed', OLD.status USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'posted' AND NOT (NEW.status = 'cancelled'
      AND (NEW.invoice_no, NEW.invoice_date, NEW.party_id, NEW.grand_total, NEW.taxable_total, NEW.due_date, NEW.journal_entry_id, NEW.open_item_id)
          IS NOT DISTINCT FROM (OLD.invoice_no, OLD.invoice_date, OLD.party_id, OLD.grand_total, OLD.taxable_total, OLD.due_date, OLD.journal_entry_id, OLD.open_item_id)) THEN
    RAISE EXCEPTION 'INVOICE_POSTED: a posted invoice is not edited; cancel it (a reversal) and issue a new one' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER invoice_frozen_once_posted BEFORE UPDATE OR DELETE ON sales.invoice FOR EACH ROW EXECUTE FUNCTION sales.invoice_frozen_once_posted();

CREATE FUNCTION sales.invoice_line_only_on_draft() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE st text;
BEGIN
  SELECT status INTO st FROM sales.invoice WHERE invoice_id = coalesce(NEW.invoice_id, OLD.invoice_id);
  IF st <> 'draft' THEN
    RAISE EXCEPTION 'INVOICE_POSTED: lines of a % invoice are not changed', st USING ERRCODE = 'check_violation';
  END IF;
  RETURN coalesce(NEW, OLD);
END $$;
CREATE TRIGGER invoice_line_only_on_draft BEFORE INSERT OR UPDATE OR DELETE ON sales.invoice_line FOR EACH ROW EXECUTE FUNCTION sales.invoice_line_only_on_draft();

-- At COMMIT: the header's totals are the sum of its lines (posted invoices).
CREATE FUNCTION sales.invoice_totals_match() RETURNS trigger LANGUAGE plpgsql AS $$
DECLARE t record;
BEGIN
  IF NEW.status <> 'posted' THEN RETURN NULL; END IF;
  SELECT coalesce(sum(taxable), 0) AS tx, coalesce(sum(cgst), 0) AS c, coalesce(sum(sgst), 0) AS s, coalesce(sum(igst), 0) AS i, count(*) AS n
    INTO t FROM sales.invoice_line WHERE invoice_id = NEW.invoice_id;
  IF t.n = 0 OR t.tx <> NEW.taxable_total OR t.c <> NEW.cgst_total OR t.s <> NEW.sgst_total OR t.i <> NEW.igst_total THEN
    RAISE EXCEPTION 'INVOICE_TOTALS: the header does not equal its lines' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NULL;
END $$;
CREATE CONSTRAINT TRIGGER invoice_totals_match AFTER INSERT OR UPDATE ON sales.invoice
  DEFERRABLE INITIALLY DEFERRED FOR EACH ROW EXECUTE FUNCTION sales.invoice_totals_match();

-- Bill-to and ship-to as used on the invoice ("keep what you used"), written once at posting.
CREATE TABLE sales.document_party (
  company_id          uuid NOT NULL,
  invoice_id          uuid PRIMARY KEY,
  bill_to_party_id    uuid NOT NULL REFERENCES pc.party (party_id),
  bill_to_name        text NOT NULL,
  bill_to_address     text[],
  bill_to_state       char(2),
  bill_to_postal_code text,
  bill_to_gstin       text,
  ship_to_party_id    uuid REFERENCES pc.party (party_id),
  ship_to_location_id uuid REFERENCES pc.business_location (business_location_id),
  ship_to_name        text,
  ship_to_address     text[],
  ship_to_state       char(2),
  ship_to_postal_code text,
  ship_to_gstin       text,
  place_of_supply     char(2) NOT NULL,
  created_at          timestamptz NOT NULL DEFAULT now(),
  created_by          text NOT NULL,
  FOREIGN KEY (company_id, invoice_id) REFERENCES sales.invoice (company_id, invoice_id)
);
CREATE TRIGGER document_party_append_only BEFORE UPDATE OR DELETE ON sales.document_party FOR EACH ROW EXECUTE FUNCTION core.append_only();

CREATE TABLE sales.document_terms (
  company_id             uuid NOT NULL,
  invoice_id             uuid PRIMARY KEY,
  order_refs             text CHECK (length(order_refs) <= 200),
  payment_terms          text CHECK (length(payment_terms) <= 200),
  other_refs             text CHECK (length(other_refs) <= 200),
  delivery_terms         text CHECK (length(delivery_terms) <= 200),
  buyers_debit_note_no   text CHECK (length(buyers_debit_note_no) <= 50),
  buyers_debit_note_date date,
  created_at             timestamptz NOT NULL DEFAULT now(),
  created_by             text NOT NULL,
  updated_at             timestamptz NOT NULL DEFAULT now(),
  updated_by             text NOT NULL,
  FOREIGN KEY (company_id, invoice_id) REFERENCES sales.invoice (company_id, invoice_id)
);
