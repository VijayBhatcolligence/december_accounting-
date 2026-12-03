-- 0010 · Event 001 (Aryan, 3-Dec-2026): the Tally fields a Sales invoice carries that we did not keep yet.
-- Source: the real TallyPrime run of 3-Dec-2026 (company UAT Valves Private Limited) and Tally's own voucher XML export
-- (deliverables/aryan/event-001/exports/tally_daybook_2-Dec-26.xml). Rule: the engine must never lose a Tally field.

-- ------------------------------------------------------------------ Voucher Type Alteration > numbering (setup_10a, setup_10b)
-- Tally: Method of Voucher Numbering, Numbering behaviour on insertion/deletion, Set/Alter additional numbering details
-- (Starting Number, Width of Numerical Part, Prefill with zero), Show unused vch nos. Tally's defaults, as on the screen:
-- Automatic · Retain Original Voucher No. · 1 · 0 · No · Yes.
ALTER TABLE tally.voucher_type
  ADD COLUMN numbering_method    text    NOT NULL DEFAULT 'automatic',
  ADD COLUMN numbering_behaviour text    NOT NULL DEFAULT 'retain_original',
  ADD COLUMN starting_number     integer NOT NULL DEFAULT 1,
  ADD COLUMN prefill_with_zero   boolean NOT NULL DEFAULT false,
  ADD COLUMN show_unused_numbers boolean NOT NULL DEFAULT true,
  ADD CONSTRAINT voucher_type_numbering_method_valid CHECK (numbering_method IN ('automatic', 'automatic_manual_override', 'manual', 'multi_user_auto', 'none')),
  ADD CONSTRAINT voucher_type_numbering_behaviour_valid CHECK (numbering_behaviour IN ('retain_original', 'renumber')),
  ADD CONSTRAINT voucher_type_starting_number_valid CHECK (starting_number >= 1),
  ADD CONSTRAINT voucher_type_width_valid CHECK (number_width BETWEEN 0 AND 9);
-- Tally's "Width of Numerical Part" is 0 by default (no padding). 0002 had 4; nothing printed it yet without a prefix.
ALTER TABLE tally.voucher_type ALTER COLUMN number_width SET DEFAULT 0;
UPDATE tally.voucher_type SET number_width = 0 WHERE prefix = '' AND number_width = 4;

-- The three dated lists of the same sub-screen: Restart Numbering (Applicable From, Starting Number, Periodicity),
-- Prefix Details and Suffix Details (Applicable From, Particulars). One row per line on Tally's screen.
CREATE TABLE tally.voucher_numbering_row (
  workspace_id      text    NOT NULL,
  voucher_type_code text    NOT NULL,
  kind              text    NOT NULL,           -- restart / prefix / suffix
  applicable_from   date    NOT NULL,
  starting_number   integer,                    -- restart only
  periodicity       text,                       -- restart only: Tally Daily / Weekly / Monthly / Yearly / Never
  particulars       text,                       -- prefix and suffix only, e.g. "SI/26-27/"
  recorded_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, voucher_type_code, kind, applicable_from),
  FOREIGN KEY (workspace_id, voucher_type_code) REFERENCES tally.voucher_type (workspace_id, voucher_type_code),
  CONSTRAINT numbering_row_kind_valid CHECK (kind IN ('restart', 'prefix', 'suffix')),
  CONSTRAINT numbering_row_restart_shape CHECK ((kind = 'restart') = (starting_number IS NOT NULL AND periodicity IS NOT NULL)),
  CONSTRAINT numbering_row_text_shape CHECK ((kind <> 'restart') = (particulars IS NOT NULL)),
  CONSTRAINT numbering_row_start_valid CHECK (starting_number IS NULL OR starting_number >= 1),
  CONSTRAINT numbering_row_periodicity_valid CHECK (periodicity IS NULL OR periodicity IN ('daily', 'weekly', 'monthly', 'yearly', 'never'))
);
COMMENT ON TABLE tally.voucher_numbering_row IS 'Tally Voucher Type > Set/Alter additional numbering details: Restart Numbering, Prefix Details, Suffix Details (dated). APP (numbering is the product''s; the engine receives the finished invoice_no).';

-- Tally's No. restarts with a restart row, so the same No. can come back in a later period: the period is part of the key.
ALTER TABLE tally.document_detail ADD COLUMN tally_no_period date;  -- start of the numbering period the No. belongs to (NULL: never restarted)
-- Tally's voucher number as printed (prefix + numerical part + suffix, "SI/26-27/0420"); tally_voucher_no keeps the numerical part.
ALTER TABLE tally.document_detail ADD COLUMN tally_voucher_number text;
DROP INDEX tally.document_detail_tally_no;
CREATE UNIQUE INDEX document_detail_tally_no ON tally.document_detail (workspace_id, tally_voucher_type, coalesce(tally_no_period, DATE '0001-01-01'), tally_voucher_no) WHERE tally_voucher_no IS NOT NULL;

-- ------------------------------------------------------------------ Party Details and the consignee (invoice_03; XML)
-- Tally keeps on the voucher: PARTYPINCODE, BUYERPINNUMBER (PAN), and a consignee (ship-to) block CONSIGNEE* that is the
-- buyer unless changed. Copied at issue, like the other Party Details (P&C rule "keep what you used").
ALTER TABLE tally.document_detail
  ADD COLUMN buyer_pincode            text,   -- Tally PARTYPINCODE
  ADD COLUMN buyer_pan                text,   -- Tally BUYERPINNUMBER
  ADD COLUMN consignee_name           text,   -- Tally "Consignee (Ship to)" / CONSIGNEEMAILINGNAME
  ADD COLUMN consignee_address_lines  text[],
  ADD COLUMN consignee_state_gst_code text REFERENCES fin.gst_state_code (gst_code), -- CONSIGNEESTATENAME
  ADD COLUMN consignee_country_code   text,   -- CONSIGNEECOUNTRYNAME
  ADD COLUMN consignee_pincode        text,   -- CONSIGNEEPINCODE
  ADD COLUMN consignee_gstin          text,   -- CONSIGNEEGSTIN
  ADD COLUMN consignee_pan            text;   -- CONSIGNEEPINNUMBER

-- ------------------------------------------------------------------ Statutory Details: e-Way Bill (invoice_04; EWAYBILLDETAILS.LIST)
-- Tally "Additional Details : Local Sales - Taxable": e-Way Bill No., Date, Dispatch from, Ship to, Transporter Name,
-- Transporter ID, Part B Mode, Doc/Lading/RR/AirWay No., Date, Vehicle Number, Vehicle Type. The XML also carries the
-- document type ("Tax Invoice") and sub type ("Supply"). All blank in the Event 001 run except the last two.
ALTER TABLE tally.document_detail
  ADD COLUMN nature_of_transaction text,   -- Tally's heading "Local Sales - Taxable" (intrastate) / "Interstate Sales - Taxable"
  ADD COLUMN eway_bill_no          text,
  ADD COLUMN eway_bill_date        date,
  ADD COLUMN eway_dispatch_from    text,   -- "Place of Party > Dispatch from"
  ADD COLUMN eway_ship_to          text,   -- "Place of Party > Ship to"
  ADD COLUMN transporter_name      text,
  ADD COLUMN transporter_id        text,
  ADD COLUMN transport_mode        text,   -- Part B "Mode": Road / Rail / Air / Ship (Tally default Not Applicable = NULL)
  ADD COLUMN transport_doc_no      text,   -- "Doc/Lading/RR/AirWay No."
  ADD COLUMN transport_doc_date    date,
  ADD COLUMN vehicle_no            text,
  ADD COLUMN vehicle_type          text,   -- Regular / Over Dimensional Cargo (Tally default Not Applicable = NULL)
  ADD COLUMN eway_document_type    text,   -- XML DOCUMENTTYPE: "Tax Invoice"
  ADD COLUMN eway_sub_type         text,   -- XML SUBTYPE: "Supply"
  ADD CONSTRAINT detail_transport_mode_valid CHECK (transport_mode IS NULL OR transport_mode IN ('road', 'rail', 'air', 'ship')),
  ADD CONSTRAINT detail_vehicle_type_valid CHECK (vehicle_type IS NULL OR vehicle_type IN ('regular', 'over_dimensional_cargo'));

-- ------------------------------------------------------------------ The item line's godown and batch (XML BATCHALLOCATIONS.LIST)
-- Tally posts every stock line to a godown and a batch even when the company has neither: "Main Location", "Primary Batch".
ALTER TABLE fin.sales_invoice_line_detail
  ADD COLUMN godown_name text,
  ADD COLUMN batch_name  text;
