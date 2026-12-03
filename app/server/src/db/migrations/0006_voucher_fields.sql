-- 0006 · The voucher screens, field by field (03_tally/fields/02_voucher_fields_from_video.md, frames cited there).
-- What the voucher's own tables already hold is not repeated here: dates, party, ledgers, items, amounts, narration
-- (tally.voucher / voucher_line, core fin.sales_invoice / line), the original invoice of a note (against_sales_invoice_id:
-- its number and date are READ from that invoice), the note's reason (note_reason), the order a delivery fills
-- (voucher_line.order_voucher_id) and the delivery note an invoice came from (tally.document_reference).
-- Everything here is OURS and PROPOSED (GAP-011): Tally keeps these on the voucher; core documents have no columns for them.

-- ------------------------------------------------------------------ The details Tally keeps on a voucher
CREATE TABLE tally.document_detail (
  workspace_id          text NOT NULL,
  source_type           text NOT NULL,     -- the document: core fin.sales_invoice (Sales, Debit Note) or our tally.voucher
  source_id             uuid NOT NULL,
  tally_voucher_type    text NOT NULL,     -- Tally's voucher type
  tally_voucher_no      int,               -- Tally "No." of a core document, per voucher type (Sales 1, Debit Note 1 …). A tally.voucher
                                           -- keeps its own in voucher_no. Core's internal_ref_no is one series for all its documents.
  voucher_mode          text,              -- Tally "Change Voucher Mode": Item Invoice / Accounting Invoice / As Voucher
  -- Order Details (Sales Order, Delivery Note: frames 490–493, 620)
  order_no              text,              -- Tally "Order no." ("SO 0391")
  terms_of_payment      text,              -- Tally "Mode/Terms of Payment" ("30 Days")
  other_references      text,              -- Tally "Other References" ("Quotation confirmed")
  terms_of_delivery     text,              -- Tally "Terms of Delivery"
  -- Dispatch Details (all blank in the video, kept so they can be typed)
  dispatch_doc_no       text,              -- Tally "Dispatch Doc No."
  dispatched_through    text,              -- Tally "Dispatched through"
  destination           text,              -- Tally "Destination"
  carrier_name          text,              -- Tally "Carrier Name/Agent"
  bill_of_lading_no     text,              -- Tally "Bill of Lading/LR-RR No."
  bill_of_lading_date   date,              -- its date
  motor_vehicle_no      text,              -- Tally "Motor Vehicle No."
  -- Party Details AS ON THE DOCUMENT (frame 499). P&C rule "keep what you used": copied from P&C and the account at issue,
  -- never re-read later.
  buyer_name            text,              -- Tally "Buyer (Bill to)"
  buyer_mailing_name    text,              -- Tally "Mailing Name"
  buyer_address_lines   text[],            -- Tally "Address"
  buyer_state_gst_code  text REFERENCES fin.gst_state_code (gst_code), -- Tally "State"
  buyer_country_code    text,              -- Tally "Country"
  buyer_registration_type text,            -- Tally "GST Registration type"
  buyer_gstin           text,              -- Tally "GSTIN/UIN"
  place_of_supply_gst_code text REFERENCES fin.gst_state_code (gst_code), -- Tally "Place of Supply"
  -- Notes (Credit Note statutory details, frame 971)
  buyer_debit_note_no   text,              -- Tally "Buyer's Debit Note No."
  buyer_debit_note_date date,              -- its date
  provide_gst_details   boolean,           -- Tally "Provide GST/e-Way Bill details" (Delivery Note Yes, Sales No, Credit Note Yes)
  recorded_at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, source_type, source_id),
  CONSTRAINT detail_source_valid CHECK (source_type IN ('sales_invoice', 'voucher')),
  CONSTRAINT detail_number_on_core_documents CHECK ((source_type = 'sales_invoice') = (tally_voucher_no IS NOT NULL)),
  CONSTRAINT detail_type_valid CHECK (tally_voucher_type IN ('Sales', 'Debit Note', 'Credit Note', 'Receipt', 'Journal', 'Sales Order', 'Delivery Note')),
  CONSTRAINT detail_mode_valid CHECK (voucher_mode IN ('item_invoice', 'accounting_invoice', 'as_voucher'))
);
CREATE UNIQUE INDEX document_detail_tally_no ON tally.document_detail (workspace_id, tally_voucher_type, tally_voucher_no) WHERE tally_voucher_no IS NOT NULL;
COMMENT ON TABLE tally.document_detail IS 'PROPOSED (GAP-011). Tally''s voucher details that neither core fin.sales_invoice nor our tally.voucher has columns for: Tally''s own No. for core documents, voucher mode, order and dispatch details, the party details as printed, the buyer''s debit note. Owner suggested: core engine (Billing documents).';

-- ------------------------------------------------------------------ Bank Allocations of a bank line (Receipt 2: frame 1218)
CREATE TABLE tally.bank_allocation (
  workspace_id     text NOT NULL,
  voucher_id       uuid NOT NULL REFERENCES tally.voucher (voucher_id),
  line_no          int NOT NULL,           -- the bank line it details
  allocation_no    int NOT NULL,
  transaction_type text NOT NULL,          -- Tally "Transaction Type"
  amount           numeric(18, 2) NOT NULL, -- Tally "Amount"
  instrument_no    text,                   -- Tally "Inst No."
  instrument_date  date,                   -- Tally "Inst Date"
  bank_name        text,                   -- Tally "Bank Name" (the payer's bank)
  recorded_at      timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (voucher_id, line_no, allocation_no),
  FOREIGN KEY (voucher_id, line_no) REFERENCES tally.voucher_line (voucher_id, line_no),
  CONSTRAINT bank_transaction_type_valid CHECK (transaction_type IN ('cheque_dd', 'e_fund_transfer', 'upi', 'others')),
  CONSTRAINT bank_amount_positive CHECK (amount > 0)
);
COMMENT ON TABLE tally.bank_allocation IS 'PROPOSED (GAP-011). Tally Bank Allocations on a bank line: how the money came (e-Fund Transfer, cheque …), instrument no. and date. Owner suggested: core (bank and cash capability).';

-- The Sales Order's "Order no." moves to tally.document_detail; tally.voucher.voucher_no is Tally's own "No." (1, 2 …).
COMMENT ON COLUMN tally.voucher.voucher_no IS 'Tally "No." of the voucher, per voucher type (1, 2 …). A sales order''s "Order no." is tally.document_detail.order_no.';
