-- 0008 · Tally keeps its predefined "Profit & Loss A/c" ledger under Primary (no group). We had filed it under
-- Reserves & Surplus, which would show it in the wrong place in the Chart of Accounts. Empty group = Primary.
-- Its core head (fin.ledger_account.parent_account_code BS-EL-1b, Reserves & Surplus) is unchanged: that is where the
-- profit sits in a Schedule III balance sheet.
ALTER TABLE tally.ledger_profile ALTER COLUMN tally_group_code DROP NOT NULL;
COMMENT ON COLUMN tally.ledger_profile.tally_group_code IS 'Tally group the ledger is under. Empty = Primary (only Tally''s own Profit & Loss A/c).';
UPDATE tally.ledger_profile SET tally_group_code = NULL WHERE ledger_account_code = '300010';
