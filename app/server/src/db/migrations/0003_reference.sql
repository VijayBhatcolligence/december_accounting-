-- 0003: reference data the Tally maker needs before any company exists. Law and standards only: GST state codes,
-- the Schedule III heads (as chart groups), Tally's 28 predefined groups, the book setting catalogue, and the receivable
-- control ledger that party ledgers sit on. Nothing here is a company's setup (no company, ledger, party or item):
-- those are created through screens (01_framework/events_and_setup.md).

-- GST state codes (from the AE app's onboarding catalogue).
INSERT INTO fin.gst_state_code (gst_code, iso_3166_2, display_name) VALUES
  ('01', 'IN-JK', 'Jammu and Kashmir'),
  ('02', 'IN-HP', 'Himachal Pradesh'),
  ('03', 'IN-PB', 'Punjab'),
  ('04', 'IN-CH', 'Chandigarh'),
  ('05', 'IN-UK', 'Uttarakhand'),
  ('06', 'IN-HR', 'Haryana'),
  ('07', 'IN-DL', 'Delhi'),
  ('08', 'IN-RJ', 'Rajasthan'),
  ('09', 'IN-UP', 'Uttar Pradesh'),
  ('10', 'IN-BR', 'Bihar'),
  ('11', 'IN-SK', 'Sikkim'),
  ('12', 'IN-AR', 'Arunachal Pradesh'),
  ('13', 'IN-NL', 'Nagaland'),
  ('14', 'IN-MN', 'Manipur'),
  ('15', 'IN-MZ', 'Mizoram'),
  ('16', 'IN-TR', 'Tripura'),
  ('17', 'IN-ML', 'Meghalaya'),
  ('18', 'IN-AS', 'Assam'),
  ('19', 'IN-WB', 'West Bengal'),
  ('20', 'IN-JH', 'Jharkhand'),
  ('21', 'IN-OD', 'Odisha'),
  ('22', 'IN-CG', 'Chhattisgarh'),
  ('23', 'IN-MP', 'Madhya Pradesh'),
  ('24', 'IN-GJ', 'Gujarat'),
  ('26', 'IN-DN', 'Dadra and Nagar Haveli and Daman and Diu'),
  ('27', 'IN-MH', 'Maharashtra'),
  ('29', 'IN-KA', 'Karnataka'),
  ('30', 'IN-GA', 'Goa'),
  ('31', 'IN-LD', 'Lakshadweep'),
  ('32', 'IN-KL', 'Kerala'),
  ('33', 'IN-TN', 'Tamil Nadu'),
  ('34', 'IN-PY', 'Puducherry'),
  ('35', 'IN-AN', 'Andaman and Nicobar Islands'),
  ('36', 'IN-TS', 'Telangana'),
  ('37', 'IN-AP', 'Andhra Pradesh'),
  ('38', 'IN-LA', 'Ladakh'),
  ('97', NULL, 'Other Territory');

-- Schedule III heads (Division I, draft catalogue from Swasthik) as chart groups: assignable heads only.
-- A ledger hangs under one of these; the financial statements group by them (GAP-004: the chart is not per company yet).
INSERT INTO fin.ledger_account (account_code, display_name, kind, is_group) VALUES
  ('BS-EL-1a', '(a) Share capital', 'equity', true),
  ('BS-EL-1b', '(b) Reserves and Surplus', 'equity', true),
  ('BS-EL-1c', '(c) Money received against share warrants', 'equity', true),
  ('BS-EL-2', '2. Share application money pending allotment', 'equity', true),
  ('BS-EL-3a', '(a) Long-term borrowings', 'liability', true),
  ('BS-EL-3b', '(b) Deferred tax liabilities (Net)', 'liability', true),
  ('BS-EL-3c', '(c) Other long term liabilities', 'liability', true),
  ('BS-EL-3d', '(d) Long-term provisions', 'liability', true),
  ('BS-EL-4a', '(a) Short-term borrowings', 'liability', true),
  ('BS-EL-4b', '(b) Trade Payables', 'liability', true),
  ('BS-EL-4bA', '(A) total outstanding dues of micro enterprises and small enterprises', 'liability', true),
  ('BS-EL-4bB', '(B) total outstanding dues of creditors other than micro enterprises and small enterprises', 'liability', true),
  ('BS-EL-4c', '(c) Other current liabilities', 'liability', true),
  ('BS-EL-4d', '(d) Short-term provisions', 'liability', true),
  ('BS-AS-1ai', '(i) Tangible assets', 'asset', true),
  ('BS-AS-1aii', '(ii) Intangible assets', 'asset', true),
  ('BS-AS-1aiii', '(iii) Capital Work-in-progress', 'asset', true),
  ('BS-AS-1aiv', '(iv) Intangible assets under development', 'asset', true),
  ('BS-AS-1b', '(b) Non-current investments', 'asset', true),
  ('BS-AS-1c', '(c) Deferred tax assets (Net)', 'asset', true),
  ('BS-AS-1d', '(d) Long-term loans and advances', 'asset', true),
  ('BS-AS-1e', '(e) Other non-current assets', 'asset', true),
  ('BS-AS-2a', '(a) Current investments', 'asset', true),
  ('BS-AS-2b', '(b) Inventories', 'asset', true),
  ('BS-AS-2c', '(c) Trade receivables', 'asset', true),
  ('BS-AS-2d', '(d) Cash and cash equivalents', 'asset', true),
  ('BS-AS-2e', '(e) Short-term loans and advances', 'asset', true),
  ('BS-AS-2f', '(f) Other current assets', 'asset', true),
  ('PL-I', 'I. Revenue from operations', 'income', true),
  ('PL-II', 'II. Other income', 'income', true),
  ('PL-IV-COM', 'Cost of materials consumed', 'expense', true),
  ('PL-IV-PUR', 'Purchases of Stock-in-Trade', 'expense', true),
  ('PL-IV-CHG', 'Changes in inventories of finished goods work-in-progress and Stock-in-Trade', 'expense', true),
  ('PL-IV-EMP', 'Employee benefits expense', 'expense', true),
  ('PL-IV-FIN', 'Finance costs', 'expense', true),
  ('PL-IV-DEP', 'Depreciation and amortization expense', 'expense', true),
  ('PL-IV-OTH', 'Other expenses', 'expense', true),
  ('PL-VI', 'VI. Exceptional items', 'expense', true),
  ('PL-VIII', 'VIII. Extraordinary Items', 'expense', true),
  ('PL-X-1', '(1) Current tax', 'expense', true),
  ('PL-X-2', '(2) Deferred tax', 'expense', true),
  ('PL-XII', 'XII. Profit/(loss) from discontinuing operations', 'expense', true),
  ('PL-XIII', 'XIII. Tax expense of discontinuing operations', 'expense', true);

-- The receivable control ledger behind Tally's Sundry Debtors: each party ledger is a customer account (fin.debtor_account)
-- on it, so a party's balance is Σ(debit − credit) of its lines (rev 5: no separate control ledger per party).
INSERT INTO fin.ledger_account (account_code, display_name, kind, parent_account_code, is_group, account_type) VALUES
  ('107010', 'Trade receivables (Sundry Debtors)', 'asset', 'BS-AS-2c', false, 'receivable');

INSERT INTO fin.debtor_category (debtor_category_code, display_name, ledger_account_code, customer_type_code, default_credit_days, sort_order, notes) VALUES
  ('DOMESTIC_B2B_REGULAR', 'Domestic B2B – Regular', '107010', 'b2b', 30, 1, 'Default for a party ledger created under Sundry Debtors in the Tally maker');

-- The book settings catalogue (as the AE app's S1 part 1). The Tally maker's book uses periodic inventory, as Tally does.
INSERT INTO fin.setting_definition (setting_code, display_name, allowed_values, owner_task, read_by) VALUES
  ('inventory_mode', 'Inventory accounting', ARRAY['perpetual', 'periodic'], 'S1 part 1; S4 owns it', 'sales voucher'),
  ('costing_method', 'Costing method', ARRAY['fifo', 'weighted_average'], 'S1 part 1; S4 owns it', 'sales voucher (perpetual only)'),
  ('return_stock_posting', 'Who posts the stock back on a sales return', ARRAY['stores_receipt', 'with_credit_note'], 'T25; S4 owns it', 'credit note');

-- Tally's 28 predefined groups (03_tally/reference/tally_basics.md) mapped to Schedule III heads.
-- The mapping is a DRAFT to confirm with the CA (Direct Expenses and Branch / Divisions above all).
INSERT INTO tally."group" (group_code, display_name, parent_group_code, is_primary, tally_nature, core_kind, core_head_code, party_kind, sort_order) VALUES
  ('CAPITAL',        'Capital Account',          NULL,          true,  'liability', 'equity',    'BS-EL-1a',  NULL, 1),
  ('LOANS_LIAB',     'Loans (Liability)',        NULL,          true,  'liability', 'liability', 'BS-EL-3a',  NULL, 2),
  ('CURRENT_LIAB',   'Current Liabilities',      NULL,          true,  'liability', 'liability', 'BS-EL-4c',  NULL, 3),
  ('FIXED_ASSETS',   'Fixed Assets',             NULL,          true,  'asset',     'asset',     'BS-AS-1ai', NULL, 4),
  ('INVESTMENTS',    'Investments',              NULL,          true,  'asset',     'asset',     'BS-AS-1b',  NULL, 5),
  ('CURRENT_ASSETS', 'Current Assets',           NULL,          true,  'asset',     'asset',     'BS-AS-2f',  NULL, 6),
  ('BRANCH_DIV',     'Branch / Divisions',       NULL,          true,  'liability', 'liability', 'BS-EL-4c',  NULL, 7),
  ('MISC_EXP_ASSET', 'Misc. Expenses (ASSET)',   NULL,          true,  'asset',     'asset',     'BS-AS-2f',  NULL, 8),
  ('SUSPENSE',       'Suspense A/c',             NULL,          true,  'liability', 'liability', 'BS-EL-4c',  NULL, 9),
  ('SALES',          'Sales Accounts',           NULL,          true,  'income',    'income',    'PL-I',      NULL, 10),
  ('PURCHASE',       'Purchase Accounts',        NULL,          true,  'expense',   'expense',   'PL-IV-PUR', NULL, 11),
  ('DIRECT_INC',     'Direct Incomes',           NULL,          true,  'income',    'income',    'PL-I',      NULL, 12),
  ('INDIRECT_INC',   'Indirect Incomes',         NULL,          true,  'income',    'income',    'PL-II',     NULL, 13),
  ('DIRECT_EXP',     'Direct Expenses',          NULL,          true,  'expense',   'expense',   'PL-IV-OTH', NULL, 14),
  ('INDIRECT_EXP',   'Indirect Expenses',        NULL,          true,  'expense',   'expense',   'PL-IV-OTH', NULL, 15),
  ('RESERVES',       'Reserves & Surplus',       'CAPITAL',     false, 'liability', 'equity',    'BS-EL-1b',  NULL, 16),
  ('BANK_OD',        'Bank OD A/c',              'LOANS_LIAB',  false, 'liability', 'liability', 'BS-EL-4a',  NULL, 17),
  ('SECURED_LOANS',  'Secured Loans',            'LOANS_LIAB',  false, 'liability', 'liability', 'BS-EL-3a',  NULL, 18),
  ('UNSECURED_LOANS','Unsecured Loans',          'LOANS_LIAB',  false, 'liability', 'liability', 'BS-EL-3a',  NULL, 19),
  ('DUTIES_TAXES',   'Duties & Taxes',           'CURRENT_LIAB',false, 'liability', 'liability', 'BS-EL-4c',  NULL, 20),
  ('PROVISIONS',     'Provisions',               'CURRENT_LIAB',false, 'liability', 'liability', 'BS-EL-4d',  NULL, 21),
  ('SUNDRY_CRED',    'Sundry Creditors',         'CURRENT_LIAB',false, 'liability', 'liability', 'BS-EL-4b',  'creditor', 22),
  ('STOCK',          'Stock-in-Hand',            'CURRENT_ASSETS',false,'asset',    'asset',     'BS-AS-2b',  NULL, 23),
  ('DEPOSITS',       'Deposits (Asset)',         'CURRENT_ASSETS',false,'asset',    'asset',     'BS-AS-2e',  NULL, 24),
  ('LOANS_ADV',      'Loans & Advances (Asset)', 'CURRENT_ASSETS',false,'asset',    'asset',     'BS-AS-2e',  NULL, 25),
  ('SUNDRY_DEBT',    'Sundry Debtors',           'CURRENT_ASSETS',false,'asset',    'asset',     'BS-AS-2c',  'debtor', 26),
  ('CASH',           'Cash-in-Hand',             'CURRENT_ASSETS',false,'asset',    'asset',     'BS-AS-2d',  NULL, 27),
  ('BANK',           'Bank Accounts',            'CURRENT_ASSETS',false,'asset',    'asset',     'BS-AS-2d',  NULL, 28);
