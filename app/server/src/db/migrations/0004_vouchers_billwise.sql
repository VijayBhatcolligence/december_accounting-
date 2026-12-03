-- 0004 · The Tally maker's vouchers that core rev 19 has no document for, Tally's bill-wise references, and the
-- journal-entry references agreed in the 1-Dec-2026 meeting. Everything here is OURS (schema tally) and PROPOSED: each
-- table names the owner we suggest and the gap file that asks the question (06_gaps/GAP-006 … GAP-009).
-- Evidence for every column: the recorded Tally run 05_verification/runs/2026-12-01_S2_tally_run.md and Tally's own
-- storage (03_tally/reference/tally_storage_research.md: VOUCHER, ALLLEDGERENTRIES.LIST, ALLINVENTORYENTRIES.LIST,
-- BATCHALLOCATIONS.LIST (ORDERNO, TRACKINGNUMBER, ORDERDUEDATE), BILLALLOCATIONS.LIST (NAME, BILLTYPE, BILLCREDITPERIOD)).
-- What core already owns is used, not copied: the sales invoice and the DEBIT note stay in fin.sales_invoice (rev 18),
-- every posting goes through fin.journal_entry / journal_line, customers are fin.debtor_account.

-- ------------------------------------------------------------------ GAP-006 · voucher documents core does not have
-- Tally keeps every voucher as one VOUCHER object; core rev 19 has documents only for sales/purchase invoices and notes.
-- Receipt (F6), Journal (F7), Sales Order (Ctrl+F8), Delivery Note (Alt+F8) and the RETURN credit note under periodic
-- stock (core's credit note with reason 'return' needs inv.stock_return with stock lots, which periodic books do not
-- have) are kept here. Suggested owner: core engine (Billing/Stores documents, G30/G37); returns: core inventory.
CREATE TABLE tally.voucher (
  voucher_id uuid PRIMARY KEY,
  workspace_id text NOT NULL,                       -- one database, one workspace per company (1-Dec meeting)
  operated_party_id uuid NOT NULL REFERENCES pc.operated_party (operated_party_id),
  voucher_type text NOT NULL,                       -- Tally VOUCHERTYPENAME
  voucher_no text NOT NULL,                         -- Tally VOUCHERNUMBER (Order no. "SO 0391" for an order)
  voucher_date date NOT NULL,                       -- Tally DATE
  debtor_account_id uuid REFERENCES fin.debtor_account (debtor_account_id), -- Tally PARTYLEDGERNAME, as our customer account
  against_sales_invoice_id uuid REFERENCES fin.sales_invoice (sales_invoice_id), -- credit note: "Original Invoice No./Date"
  note_reason text,                                 -- credit note: GST reason ("01-Sales Return")
  narration text,                                   -- Tally NARRATION
  posts_to_books boolean NOT NULL,                  -- orders and delivery notes never touch ledgers (Tally: memo/inventory only)
  stage text NOT NULL,                              -- maker-checker (ours, as for invoices): recorded | submitted | posted | rejected
  submitted_by_contact_id uuid NOT NULL REFERENCES pc.contact (contact_id),
  submitted_at timestamptz NOT NULL DEFAULT now(),
  decided_by_contact_id uuid REFERENCES pc.contact (contact_id),
  decided_at timestamptz,
  decision_reason text,
  journal_entry_id uuid REFERENCES fin.journal_entry (journal_entry_id),
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT voucher_type_valid CHECK (voucher_type IN ('receipt', 'journal', 'credit_note', 'sales_order', 'delivery_note')),
  CONSTRAINT voucher_posts_by_type CHECK (posts_to_books = (voucher_type IN ('receipt', 'journal', 'credit_note'))),
  CONSTRAINT voucher_stage_valid CHECK (stage IN ('recorded', 'submitted', 'posted', 'rejected')),
  CONSTRAINT voucher_memo_is_recorded CHECK (posts_to_books OR stage = 'recorded'),
  CONSTRAINT voucher_posted_has_journal CHECK ((stage = 'posted') = (journal_entry_id IS NOT NULL)),
  CONSTRAINT voucher_maker_may_not_decide CHECK (decided_by_contact_id IS NULL OR decided_by_contact_id <> submitted_by_contact_id),
  CONSTRAINT voucher_note_names_invoice CHECK ((voucher_type = 'credit_note') = (against_sales_invoice_id IS NOT NULL)),
  CONSTRAINT voucher_note_reason CHECK ((voucher_type = 'credit_note') = (note_reason IS NOT NULL)),
  CONSTRAINT voucher_note_reason_valid CHECK (note_reason IS NULL OR note_reason IN ('sales_return')),
  CONSTRAINT voucher_party_where_needed CHECK (voucher_type NOT IN ('sales_order', 'delivery_note', 'credit_note') OR debtor_account_id IS NOT NULL),
  CONSTRAINT voucher_no_not_blank CHECK (btrim(voucher_no) <> '')
);
CREATE UNIQUE INDEX voucher_no_per_type ON tally.voucher (workspace_id, operated_party_id, voucher_type, voucher_no);
COMMENT ON TABLE tally.voucher IS 'PROPOSED (GAP-006). Tally voucher documents core rev 19 has no table for: receipt, journal, sales order, delivery note, and the sales-return credit note under periodic stock. Owner suggested: core engine (Billing/Stores).';

-- One line per Tally ledger entry or inventory entry. A line that posts names exactly one of a ledger or a customer
-- account (like fin.sales_invoice_line); an order / delivery line names the item.
CREATE TABLE tally.voucher_line (
  voucher_id uuid NOT NULL REFERENCES tally.voucher (voucher_id),
  line_no int NOT NULL,
  workspace_id text NOT NULL,
  side text,                                        -- Tally ISDEEMEDPOSITIVE: Yes = Dr; NULL on order / delivery lines
  ledger_account_code text REFERENCES fin.ledger_account (account_code), -- Tally LEDGERNAME
  debtor_account_id uuid REFERENCES fin.debtor_account (debtor_account_id), -- the party's line: posts to its receivable ledger
  amount numeric(18, 2) NOT NULL,                   -- Tally AMOUNT, always positive here; the side carries the sign
  item_code text,                                   -- Tally STOCKITEMNAME (as our item code)
  quantity numeric(18, 3),                          -- Tally ACTUALQTY / BILLEDQTY
  rate numeric(18, 2),                              -- Tally RATE
  due_on date,                                      -- sales order: Tally ORDERDUEDATE ("Due on")
  order_voucher_id uuid REFERENCES tally.voucher (voucher_id), -- delivery note line: Tally ORDERNO (which order it fills)
  bill_plan jsonb,                                  -- party line: the bill-wise rows as typed (Tally BILLALLOCATIONS); become tally.bill_allocation when posted
  PRIMARY KEY (voucher_id, line_no),
  CONSTRAINT voucher_line_side_valid CHECK (side IS NULL OR side IN ('Dr', 'Cr')),
  CONSTRAINT voucher_line_amount_not_negative CHECK (amount >= 0),
  CONSTRAINT voucher_line_one_target CHECK (side IS NULL OR ((ledger_account_code IS NULL) <> (debtor_account_id IS NULL))),
  CONSTRAINT voucher_line_item_has_qty CHECK (item_code IS NULL OR quantity > 0)
);

-- ------------------------------------------------------------------ GAP-007 · bill-wise references (core gap G29)
-- Tally BILLALLOCATIONS.LIST on every party line: New Ref opens a bill (the invoice), Agst Ref settles it (advance
-- adjustment, credit note, debit note, discount, receipt), Advance and On Account hold money not yet matched.
-- Outstanding of a bill = the sum of its rows. This is what makes "₹4,90,000 due" and "nothing left open" true.
-- Suggested owner: core engine (receivables). Amount is debit-positive, like Tally's ledger view: an invoice +,
-- a receipt or credit note −, a debit note +.
CREATE TABLE tally.bill_allocation (
  bill_allocation_id uuid PRIMARY KEY,
  workspace_id text NOT NULL,
  debtor_account_id uuid NOT NULL REFERENCES fin.debtor_account (debtor_account_id),
  journal_entry_id uuid NOT NULL REFERENCES fin.journal_entry (journal_entry_id), -- the posting that made it (no draft allocations)
  source_type text NOT NULL,                        -- which document: sales_invoice (core) or voucher (ours)
  source_id uuid NOT NULL,
  bill_type text NOT NULL,                          -- Tally BILLTYPE
  bill_name text NOT NULL,                          -- Tally NAME: the bill's reference ("SI/26-27/0420")
  bill_date date NOT NULL,
  due_date date,                                    -- New Ref only: bill date + Tally BILLCREDITPERIOD
  amount numeric(18, 2) NOT NULL,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT bill_type_valid CHECK (bill_type IN ('new_ref', 'agst_ref', 'advance', 'on_account')),
  CONSTRAINT bill_source_valid CHECK (source_type IN ('sales_invoice', 'voucher')),
  CONSTRAINT bill_amount_not_zero CHECK (amount <> 0),
  CONSTRAINT bill_name_not_blank CHECK (btrim(bill_name) <> ''),
  CONSTRAINT bill_due_only_on_new_ref CHECK ((bill_type = 'new_ref') = (due_date IS NOT NULL))
);
CREATE INDEX bill_by_customer ON tally.bill_allocation (workspace_id, debtor_account_id, bill_name);
CREATE UNIQUE INDEX bill_opened_once ON tally.bill_allocation (workspace_id, debtor_account_id, bill_name) WHERE bill_type = 'new_ref';
COMMENT ON TABLE tally.bill_allocation IS 'PROPOSED (GAP-007, core G29). Tally bill-wise references; a bill''s outstanding is the sum of its rows. Owner suggested: core engine (receivables).';

-- ------------------------------------------------------------------ GAP-008 · journal-entry references (1-Dec meeting)
-- "For every journal entry we can have references: of this type, this one" (quotation, sales order, delivery note,
-- agreement, a link). Quotations and orders are not accounting; the entry only points at them. Also links an order to
-- the delivery and the invoice that fill it, and an advance to its order (UAT step 3 "Linked to SO 0391").
-- Suggested owner: core engine (journal), as agreed in principle in the meeting.
CREATE TABLE tally.document_reference (
  document_reference_id uuid PRIMARY KEY,
  workspace_id text NOT NULL,
  from_type text NOT NULL,                          -- the document that points: sales_invoice | voucher
  from_id uuid NOT NULL,
  journal_entry_id uuid REFERENCES fin.journal_entry (journal_entry_id), -- set once the pointing document is posted
  ref_type text NOT NULL,                           -- what it points at
  ref_id uuid,                                      -- our document's id, when it is ours
  ref_no text NOT NULL,                             -- its number as people read it ("SO 0391"); for an outside document, the only key
  recorded_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT reference_from_valid CHECK (from_type IN ('sales_invoice', 'voucher')),
  CONSTRAINT reference_type_valid CHECK (ref_type IN ('quotation', 'sales_order', 'delivery_note', 'sales_invoice', 'agreement', 'link'))
);
CREATE INDEX reference_from ON tally.document_reference (workspace_id, from_type, from_id);
CREATE INDEX reference_to ON tally.document_reference (workspace_id, ref_type, ref_id);
COMMENT ON TABLE tally.document_reference IS 'PROPOSED (GAP-008, 1-Dec-2026 meeting). References from a document / journal entry to quotation, order, delivery note, agreement or link. Owner suggested: core engine (journal).';
