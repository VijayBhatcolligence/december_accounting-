-- 0007 · Step 0 of the design study (2-Dec-2026): one fact, one place.
-- Checked table by table against fin (core rev 19). Two of our tally tables repeated a table core already has:
--   A. tally.company        repeats fin.book (both are "the books we keep for our operated party")
--   B. tally.company_feature repeats fin.book_setting (core's dated settings) and tally.feature_definition repeats
--      fin.setting_definition (core's catalogue: "a new setting is a row, not a column")
--   C. tally.customer_profile.check_credit_days sits apart from fin.debtor_account.credit_days, the setting it controls
-- Data is moved before anything is dropped, so a database that already holds a company keeps it.

-- ================================================================== A. tally.company → fin.book
ALTER TABLE fin.book
  ADD COLUMN books_from           date,  -- Tally "Books beginning from" (core plans it here: gap G2)
  ADD COLUMN base_currency_code   text,  -- Tally "Base currency" (core plans it here: T23)
  ADD COLUMN base_currency_symbol text,
  ADD COLUMN mailing_name         text;  -- Tally "Mailing Name": the name the books print. P&C trade name? (Q5)
UPDATE fin.book b
   SET books_from = tc.books_from, base_currency_code = tc.base_currency_code,
       base_currency_symbol = tc.base_currency_symbol, mailing_name = tc.mailing_name
  FROM tally.company tc
 WHERE b.workspace_id = tc.workspace_id AND b.operated_party_id = tc.operated_party_id AND b.is_primary;
-- Guard: every company row must have landed on a primary book, or stop here (nothing is dropped).
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM tally.company tc WHERE NOT EXISTS (SELECT 1 FROM fin.book b WHERE b.workspace_id = tc.workspace_id
             AND b.operated_party_id = tc.operated_party_id AND b.is_primary AND b.books_from IS NOT DISTINCT FROM tc.books_from)) THEN
    RAISE EXCEPTION '0007: a tally.company row has no primary fin.book to move into; nothing changed';
  END IF;
END $$;
ALTER TABLE fin.book ADD CONSTRAINT book_primary_has_start CHECK (NOT is_primary OR books_from IS NOT NULL);
COMMENT ON COLUMN fin.book.books_from IS 'The first date the books accept (Tally "Books beginning from"). No entry may be dated before it.';
COMMENT ON COLUMN fin.book.mailing_name IS 'The name printed on this book''s documents (Tally "Mailing Name"). Open: should P&C hold it as a trade name (Q5)?';
DROP TABLE tally.company;

-- ================================================================== B. F11 Company Features → core's setting catalogue
-- The catalogue gains the concern (who owns the setting), so "every GST setting" is a query.
ALTER TABLE fin.setting_definition ADD COLUMN concern text;
UPDATE fin.setting_definition SET concern = 'inventory';
ALTER TABLE fin.setting_definition ALTER COLUMN concern SET NOT NULL,
  ADD CONSTRAINT setting_concern_valid CHECK (concern IN ('accounting', 'inventory', 'gst', 'tax_other', 'screen', 'payroll'));
COMMENT ON COLUMN fin.setting_definition.concern IS 'Who owns the setting: accounting | inventory | gst | tax_other | screen | payroll';

INSERT INTO fin.setting_definition (setting_code, display_name, allowed_values, owner_task, read_by, concern)
SELECT d.feature_code, d.label, ARRAY['yes', 'no'], 'Tally F11 Company Features',
       CASE d.feature_code
         WHEN 'bill_wise_entry' THEN 'receipt, journal, sales, notes: the Bill-wise Details screen'
         WHEN 'maintain_inventory' THEN 'trial balance (Opening Stock row); item masters'
         WHEN 'integrate_accounts_inventory' THEN 'stock valuation in the balance sheet'
         WHEN 'gst' THEN 'GST Details screen; tax lines on sales'
         ELSE 'not read yet (Yes is refused while not built)' END,
       CASE d.section WHEN 'Accounting' THEN 'accounting' WHEN 'Inventory' THEN 'inventory'
         WHEN 'Taxation' THEN CASE WHEN d.feature_code IN ('gst', 'company_gst_rate') THEN 'gst' ELSE 'tax_other' END
         WHEN 'Payroll' THEN 'payroll' ELSE 'screen' END
  FROM tally.feature_definition d;

-- Values: one dated row per feature on the primary book, from the books beginning, approved by the company's checker.
INSERT INTO fin.book_setting (workspace_id, book_id, setting_code, setting_value, effective_from, reason, approved_by_contact_id, approved_at)
SELECT f.workspace_id, b.book_id, f.feature_code, CASE WHEN f.enabled THEN 'yes' ELSE 'no' END, b.books_from,
       'Tally F11 Company Features', u.contact_id, f.recorded_at
  FROM tally.company_feature f
  JOIN fin.book b ON b.workspace_id = f.workspace_id AND b.is_primary
  JOIN tally.app_user u ON u.workspace_id = f.workspace_id AND u.user_code = 'am';
-- Guard: every F11 answer must have landed as a book setting with the same value, or stop here.
DO $$ BEGIN
  IF EXISTS (SELECT 1 FROM tally.company_feature f WHERE NOT EXISTS (
       SELECT 1 FROM fin.book_setting s JOIN fin.book b ON b.book_id = s.book_id
        WHERE b.workspace_id = f.workspace_id AND b.is_primary AND s.setting_code = f.feature_code AND s.effective_until IS NULL
          AND s.setting_value = CASE WHEN f.enabled THEN 'yes' ELSE 'no' END)) THEN
    RAISE EXCEPTION '0007: an F11 answer could not be moved (no primary book or no ''am'' user); nothing changed';
  END IF;
END $$;
DROP TABLE tally.company_feature;

-- What stays Tally's own: where each switch sits on the F11 screen, and whether our app can do it yet.
ALTER TABLE tally.feature_definition RENAME TO f11_screen;
ALTER TABLE tally.f11_screen RENAME COLUMN feature_code TO setting_code;
ALTER TABLE tally.f11_screen DROP COLUMN label;
ALTER TABLE tally.f11_screen ADD FOREIGN KEY (setting_code) REFERENCES fin.setting_definition (setting_code);
COMMENT ON TABLE tally.f11_screen IS 'OURS, screen only. Where each F11 switch sits on Tally''s screen (section, order) and whether our app can do it yet. The switch itself is fin.setting_definition; its value per book and date is fin.book_setting.';

-- ================================================================== C. Check credit days goes beside credit days
ALTER TABLE fin.debtor_account ADD COLUMN check_credit_days boolean;
UPDATE fin.debtor_account d SET check_credit_days = p.check_credit_days
  FROM tally.customer_profile p WHERE p.workspace_id = d.workspace_id AND p.debtor_account_id = d.debtor_account_id;
COMMENT ON COLUMN fin.debtor_account.check_credit_days IS 'Tally "Check for credit days during voucher entry": warn when a sale goes past credit_days. Empty = not answered (accounts opened before 0007 hold false where it was not answered: the old column could not be empty).';
ALTER TABLE tally.customer_profile DROP COLUMN check_credit_days;
COMMENT ON TABLE tally.customer_profile IS 'OURS, screen only. Tally''s alias for a customer ledger. Everything else about the customer is P&C (who) or fin.debtor_account (our account).';
-- A blank alias is "not known": no row (rows written before 0007 kept an empty one).
DELETE FROM tally.customer_profile WHERE alias IS NULL OR btrim(alias) = '';
ALTER TABLE tally.customer_profile ALTER COLUMN alias SET NOT NULL,
  ADD CONSTRAINT customer_profile_alias_not_blank CHECK (btrim(alias) <> '');
