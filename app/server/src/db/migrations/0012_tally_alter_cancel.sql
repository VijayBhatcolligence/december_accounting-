-- 0012 · Our app follows Tally (decision D-15, 4 Dec 2026), checked in the real TallyPrime: 03_tally/rules_check/2026-12-04.
-- 1. A posted Sales voucher can be altered (Day Book → Enter: Alter; r01, r02). With our maker-checker the alteration is a
--    new row (core's amendment design: amends_sales_invoice_id, revision_no, the same original_sales_invoice_id); on
--    approval the old entry is reversed, the new one posted, the old row becomes 'amended'.
-- 2. A posted voucher can be cancelled (X: Cancel Vch; r01): its entry is reversed, its number stays used.
-- 3. Duplicate voucher numbers: Tally allows them unless the voucher type says "Prevent creating duplicate Voucher Nos"
--    (shown with Automatic (Manual Override) and Manual; default No; r07). Core's "never twice" constraint refused them
--    always, so it goes; the app checks the voucher type's setting instead.

ALTER TABLE fin.sales_invoice DROP CONSTRAINT sales_invoice_stage_valid;
ALTER TABLE fin.sales_invoice ADD CONSTRAINT sales_invoice_stage_valid CHECK (stage IN ('draft', 'submitted', 'posted', 'rejected', 'amended', 'cancelled'));
ALTER TABLE fin.sales_invoice DROP CONSTRAINT sales_invoice_posted_has_journal;
ALTER TABLE fin.sales_invoice ADD CONSTRAINT sales_invoice_posted_has_journal CHECK (stage NOT IN ('posted', 'amended', 'cancelled') OR journal_entry_id IS NOT NULL);
ALTER TABLE fin.sales_invoice
  ADD COLUMN cancelled_by_contact_id uuid,
  ADD COLUMN cancelled_at            timestamptz,
  ADD COLUMN cancel_reason           text,
  ADD COLUMN cancel_journal_entry_id uuid,
  ADD CONSTRAINT sales_invoice_cancel_complete CHECK ((stage = 'cancelled') = (cancelled_at IS NOT NULL AND cancel_journal_entry_id IS NOT NULL));

ALTER TABLE fin.sales_invoice_history DROP CONSTRAINT sales_invoice_history_operation_valid;
ALTER TABLE fin.sales_invoice_history ADD CONSTRAINT sales_invoice_history_operation_valid
  CHECK (operation IN ('submit', 'decide', 'amended', 'save_draft', 'alter', 'cancel'));

ALTER TABLE fin.sales_invoice DROP CONSTRAINT sales_invoice_never_twice;
ALTER TABLE tally.voucher_type ADD COLUMN prevent_duplicates boolean NOT NULL DEFAULT false;
COMMENT ON COLUMN tally.voucher_type.prevent_duplicates IS 'Tally "Prevent creating duplicate Voucher Nos" (Automatic (Manual Override), Manual); default No';

-- 4. A Tally number belongs to the voucher, not to one version of it: an alteration (new row) carries the same number.
--    The "one number per voucher type and period" rule now holds across vouchers (record_id), not across versions.
ALTER TABLE tally.document_detail ADD COLUMN record_id uuid;
UPDATE tally.document_detail d SET record_id = coalesce((SELECT s.original_sales_invoice_id FROM fin.sales_invoice s WHERE d.source_type = 'sales_invoice' AND s.sales_invoice_id = d.source_id), d.source_id);
ALTER TABLE tally.document_detail ALTER COLUMN record_id SET NOT NULL;
DROP INDEX tally.document_detail_tally_no;
ALTER TABLE tally.document_detail ADD CONSTRAINT document_detail_tally_no
  EXCLUDE USING gist (workspace_id WITH =, tally_voucher_type WITH =, (coalesce(tally_no_period, DATE '0001-01-01')) WITH =, tally_voucher_no WITH =, record_id WITH <>)
  WHERE (tally_voucher_no IS NOT NULL);
