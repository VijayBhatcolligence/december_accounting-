-- 0005 · Step 0 masters, field by field, and P&C's own rules on the pc stand-in.
-- Field evidence: 03_tally/fields/01_masters_field_map.md (every field read from the recorded Tally run, frame cited).
-- P&C evidence: 03_tally/fields/00_pnc_alignment.md and docs/parties_contacts (P&C main @ 60a7a50, copied 2-Dec-2026).
-- Nothing in 0001 (core rev 19) is edited: P&C's checks are ADDED to its pc stand-in so the database refuses what the
-- real P&C refuses. Everything new in schema tally is OURS and PROPOSED; each column says its Tally field.

-- ================================================================== A. P&C catalogues and checks on the pc stand-in
-- Verbatim from P&C migration 001_platform_catalogues.sql (the four catalogues our writes touch).
CREATE TABLE pc.legal_form (
  legal_form_code   text NOT NULL,
  jurisdiction_code text NOT NULL,
  display_name      text NOT NULL,
  CONSTRAINT legal_form_pkey PRIMARY KEY (legal_form_code),
  CONSTRAINT legal_form_code_not_blank CHECK (btrim(legal_form_code) <> ''),
  CONSTRAINT legal_form_jurisdiction_code_not_blank CHECK (btrim(jurisdiction_code) <> ''),
  CONSTRAINT legal_form_display_name_not_blank CHECK (btrim(display_name) <> '')
);
CREATE TABLE pc.identifier_scheme (
  scheme_code       text NOT NULL,
  jurisdiction_code text NOT NULL,
  display_name      text NOT NULL,
  CONSTRAINT identifier_scheme_pkey PRIMARY KEY (scheme_code),
  CONSTRAINT identifier_scheme_code_not_blank CHECK (btrim(scheme_code) <> ''),
  CONSTRAINT identifier_scheme_jurisdiction_code_not_blank CHECK (btrim(jurisdiction_code) <> ''),
  CONSTRAINT identifier_scheme_display_name_not_blank CHECK (btrim(display_name) <> '')
);
CREATE TABLE pc.identifier_scheme_standing (
  scheme_code    text    NOT NULL,
  standing_code  text    NOT NULL,
  display_name   text    NOT NULL,
  definition     text    NOT NULL,
  requires_value boolean NOT NULL,
  CONSTRAINT identifier_scheme_standing_pkey PRIMARY KEY (scheme_code, standing_code),
  CONSTRAINT identifier_scheme_standing_scheme_fkey FOREIGN KEY (scheme_code) REFERENCES pc.identifier_scheme (scheme_code),
  CONSTRAINT identifier_scheme_standing_code_not_blank CHECK (btrim(standing_code) <> ''),
  CONSTRAINT identifier_scheme_standing_display_name_not_blank CHECK (btrim(display_name) <> ''),
  CONSTRAINT identifier_scheme_standing_definition_not_blank CHECK (btrim(definition) <> '')
);
CREATE TABLE pc.party_standing_type (
  standing_type_code text NOT NULL,
  display_name       text NOT NULL,
  definition         text NOT NULL,
  CONSTRAINT party_standing_type_pkey PRIMARY KEY (standing_type_code),
  CONSTRAINT party_standing_type_code_not_blank CHECK (btrim(standing_type_code) <> ''),
  CONSTRAINT party_standing_type_display_name_not_blank CHECK (btrim(display_name) <> ''),
  CONSTRAINT party_standing_type_definition_not_blank CHECK (btrim(definition) <> '')
);

-- Verbatim seeds from P&C migration 009_restore_indian_legal_identity_catalogue.sql.
INSERT INTO pc.legal_form (legal_form_code, jurisdiction_code, display_name) VALUES ('IN_PVT_LTD', 'IN', 'Private limited company');
INSERT INTO pc.identifier_scheme (scheme_code, jurisdiction_code, display_name) VALUES
  ('IN_PAN', 'IN', 'Permanent Account Number (PAN)'),
  ('IN_GST', 'IN', 'Goods and Services Tax Identification Number (GSTIN)');
INSERT INTO pc.identifier_scheme_standing (scheme_code, standing_code, display_name, definition, requires_value) VALUES
  ('IN_GST', 'active', 'Active', 'The authority currently records this GST registration as active.', true),
  ('IN_GST', 'suspended', 'Suspended', 'The authority currently records this GST registration as suspended.', true),
  ('IN_GST', 'cancelled', 'Cancelled', 'The authority records this GST registration as cancelled.', true),
  ('IN_GST', 'none_held', 'None held', 'It has been positively established that the Party holds no GST registration for the stated jurisdiction scope and effective period.', false);
-- NOT from P&C: P&C names "customer" but does not seed it (our ask A3). Stand-in until P&C seeds it.
INSERT INTO pc.party_standing_type (standing_type_code, display_name, definition) VALUES
  ('customer', 'Customer', 'STAND-IN (Tally maker, 2-Dec-2026): the party buys from the operated party. P&C names this type but has not seeded it (ask A3).');

-- P&C's checks (002, 003, 004, 005), added to the stand-in tables. Names as in P&C.
ALTER TABLE pc.party
  ADD CONSTRAINT party_kind_valid CHECK (party_kind IN ('person', 'organization')),
  ADD CONSTRAINT party_legal_form_fkey FOREIGN KEY (legal_form_code) REFERENCES pc.legal_form (legal_form_code),
  ADD CONSTRAINT party_legal_form_is_organization_only CHECK (party_kind = 'organization' OR legal_form_code IS NULL),
  ADD CONSTRAINT party_legal_name_not_blank CHECK (btrim(legal_name) <> '');

ALTER TABLE pc.party_identifier
  ADD CONSTRAINT party_identifier_scheme_fkey FOREIGN KEY (scheme_code) REFERENCES pc.identifier_scheme (scheme_code),
  ADD CONSTRAINT party_identifier_standing_belongs_to_scheme
    FOREIGN KEY (scheme_code, standing_code) REFERENCES pc.identifier_scheme_standing (scheme_code, standing_code),
  ADD CONSTRAINT party_identifier_jurisdiction_scope_code_is_iso_3166 CHECK (jurisdiction_scope_code ~ '^[A-Z]{2}(-[A-Z0-9]{1,3})?$'),
  ADD CONSTRAINT party_identifier_value_not_blank CHECK (btrim(value) <> ''),
  ADD CONSTRAINT party_identifier_period_is_ordered CHECK (since < until);

-- Verbatim from P&C 004: a value exactly when the standing requires one.
CREATE FUNCTION pc.party_identifier_value_fits_standing() RETURNS trigger
LANGUAGE plpgsql AS $function$
DECLARE
  v_requires_value boolean;
BEGIN
  IF NEW.standing_code IS NULL THEN
    v_requires_value := true;  -- absent only when a selected standing permits it
  ELSE
    SELECT requires_value INTO v_requires_value
      FROM pc.identifier_scheme_standing
     WHERE scheme_code = NEW.scheme_code AND standing_code = NEW.standing_code;
    IF NOT FOUND THEN
      RETURN NEW;  -- an unknown standing is the foreign key's to report
    END IF;
  END IF;
  IF v_requires_value AND NEW.value IS NULL THEN
    RAISE EXCEPTION 'a % identifier needs a value unless its standing permits a numberless fact', NEW.scheme_code
      USING ERRCODE = 'check_violation', CONSTRAINT = 'party_identifier_value_required',
            SCHEMA = 'pc', TABLE = 'party_identifier', COLUMN = 'value';
  END IF;
  IF NOT v_requires_value AND NEW.value IS NOT NULL THEN
    RAISE EXCEPTION 'standing % of scheme % records an absence and may not carry a value',
        NEW.standing_code, NEW.scheme_code
      USING ERRCODE = 'check_violation', CONSTRAINT = 'party_identifier_value_prohibited',
            SCHEMA = 'pc', TABLE = 'party_identifier', COLUMN = 'value';
  END IF;
  RETURN NEW;
END;
$function$;
CREATE TRIGGER party_identifier_value_fits_standing
  BEFORE INSERT OR UPDATE OF value, standing_code, scheme_code ON pc.party_identifier
  FOR EACH ROW EXECUTE FUNCTION pc.party_identifier_value_fits_standing();

ALTER TABLE pc.business_location
  ADD CONSTRAINT business_location_display_name_not_blank CHECK (btrim(display_name) <> ''),
  ADD CONSTRAINT business_location_address_lines_not_empty CHECK (address_lines IS NULL OR cardinality(address_lines) > 0),
  ADD CONSTRAINT business_location_locality_not_blank CHECK (btrim(locality) <> ''),
  ADD CONSTRAINT business_location_postal_code_not_blank CHECK (btrim(postal_code) <> ''),
  ADD CONSTRAINT business_location_administrative_area_code_is_iso_3166_2 CHECK (administrative_area_code ~ '^[A-Z]{2}-[A-Z0-9]{1,3}$'),
  ADD CONSTRAINT business_location_country_code_is_iso_3166_1 CHECK (country_code ~ '^[A-Z]{2}$'),
  ADD CONSTRAINT business_location_period_is_ordered CHECK (since < until);

ALTER TABLE pc.party_standing
  ADD CONSTRAINT party_standing_type_fkey FOREIGN KEY (standing_type_code) REFERENCES pc.party_standing_type (standing_type_code),
  ADD CONSTRAINT party_standing_period_is_ordered CHECK (since < until);

-- P&C 002: an organization is never a contact; a person answers for itself; a system or destination answers to a party.
ALTER TABLE pc.contact
  ADD CONSTRAINT contact_kind_valid CHECK (contact_kind IN ('person', 'system', 'destination')),
  ADD CONSTRAINT contact_accountable_party_iff_not_person CHECK ((contact_kind = 'person') = (accountable_party_id IS NULL)),
  ADD CONSTRAINT contact_destination_role_valid CHECK (destination_role IN ('general', 'qualified')),
  ADD CONSTRAINT contact_destination_role_iff_destination CHECK ((contact_kind = 'destination') = (destination_role IS NOT NULL)),
  ADD CONSTRAINT contact_display_name_not_blank CHECK (btrim(display_name) <> '');

-- P&C 005: a route is email, phone, url or postal; postal points at a location and carries no value.
ALTER TABLE pc.contact_point
  ADD CONSTRAINT contact_point_channel_kind_valid CHECK (channel_kind IN ('email', 'phone', 'url', 'postal')),
  ADD CONSTRAINT contact_point_postal_route_is_a_location CHECK ((channel_kind = 'postal') = (business_location_id IS NOT NULL)),
  ADD CONSTRAINT contact_point_other_routes_carry_a_value CHECK ((channel_kind = 'postal') = (route_value IS NULL)),
  ADD CONSTRAINT contact_point_route_value_not_blank CHECK (btrim(route_value) <> ''),
  ADD CONSTRAINT contact_point_period_is_ordered CHECK (since < until);

ALTER TABLE pc.contact_party_association
  ADD CONSTRAINT contact_party_association_is_not_to_own_party_facet CHECK (contact_id <> party_id),
  ADD CONSTRAINT contact_party_association_period_is_ordered CHECK (since < until);

-- ================================================================== B. Company (frame t_0057): name, state and GST now come from P&C / F11
-- tally.company kept only Tally's own facts; the name and state were copies of P&C (B6). GST on/off is an F11 feature.
ALTER TABLE tally.company DROP COLUMN display_name, DROP COLUMN state_gst_code, DROP COLUMN gst_enabled;
ALTER TABLE tally.company
  ADD COLUMN base_currency_symbol text NOT NULL DEFAULT '₹',   -- Tally "Base Currency symbol" (core plans fin.book.base_currency: T23)
  ADD COLUMN base_currency_code   text NOT NULL DEFAULT 'INR', -- Tally "Formal name" of the base currency
  ADD CONSTRAINT company_currency_inr CHECK (base_currency_code = 'INR'); -- core books are in rupees (no currency column): Q6
COMMENT ON TABLE tally.company IS 'OURS. Tally''s own facts about the company: mailing name, books beginning and base currency (both until core adds fin.book.books_from (G2) and base_currency (T23)). Name, address, state, PAN, GSTIN, phone, email live in P&C; the book and years in core.';

-- ================================================================== C. Company Features, F11 (frame t_0083)
CREATE TABLE tally.feature_definition (
  feature_code text PRIMARY KEY,
  section      text NOT NULL,       -- Tally's heading on the F11 screen
  label        text NOT NULL,       -- Tally's words
  sort_no      int  NOT NULL,
  supported    boolean NOT NULL,    -- false: our app cannot do it yet, so Yes is refused (not ignored)
  CONSTRAINT feature_section_valid CHECK (section IN ('Accounting', 'Inventory', 'Taxation', 'Online Access', 'Payroll', 'Others'))
);
INSERT INTO tally.feature_definition (feature_code, section, label, sort_no, supported) VALUES
  ('maintain_accounts', 'Accounting', 'Maintain Accounts', 10, true),
  ('bill_wise_entry', 'Accounting', 'Enable Bill-wise entry', 11, true),
  ('cost_centres', 'Accounting', 'Enable Cost Centres', 12, false),
  ('interest_calculation', 'Accounting', 'Enable Interest Calculation', 13, false),
  ('maintain_inventory', 'Inventory', 'Maintain Inventory', 20, true),
  ('integrate_accounts_inventory', 'Inventory', 'Integrate Accounts with Inventory', 21, true),
  ('price_levels', 'Inventory', 'Enable multiple Price Levels', 22, false),
  ('batches', 'Inventory', 'Enable Batches', 23, false),
  ('batch_expiry', 'Inventory', 'Maintain Expiry Date for Batches', 24, false),
  ('job_order_processing', 'Inventory', 'Enable Job Order Processing', 25, false),
  ('cost_tracking', 'Inventory', 'Enable Cost Tracking', 26, false),
  ('job_costing', 'Inventory', 'Enable Job Costing', 27, false),
  ('discount_column', 'Inventory', 'Use Discount column in invoices', 28, false),
  ('actual_billed_qty', 'Inventory', 'Use separate Actual and Billed Quantity columns in invoices', 29, false),
  ('gst', 'Taxation', 'Enable Goods and Services Tax (GST)', 30, true),
  ('company_gst_rate', 'Taxation', 'Set/Alter Company GST Rate and Other Details', 31, false),
  ('tds', 'Taxation', 'Enable Tax Deducted at Source (TDS)', 32, false),
  ('tcs', 'Taxation', 'Enable Tax Collected at Source (TCS)', 33, false),
  ('vat', 'Taxation', 'Enable Value Added Tax (VAT)', 34, false),
  ('excise', 'Taxation', 'Enable Excise', 35, false),
  ('service_tax', 'Taxation', 'Enable Service Tax', 36, false),
  ('browser_access', 'Online Access', 'Enable Browser Access for Reports', 40, true),
  ('tally_net', 'Online Access', 'Enable Tally.NET Services for Remote Access & Synchronisation', 41, false),
  ('payroll', 'Payroll', 'Maintain Payroll', 50, false),
  ('payroll_statutory', 'Payroll', 'Enable Payroll Statutory', 51, false),
  ('payment_request', 'Others', 'Enable Payment Request to share payment link/QR code', 60, false),
  ('multiple_addresses', 'Others', 'Enable multiple addresses', 61, false),
  ('mark_modified_vouchers', 'Others', 'Mark modified vouchers', 62, false);

CREATE TABLE tally.company_feature (
  workspace_id text NOT NULL,
  feature_code text NOT NULL REFERENCES tally.feature_definition (feature_code),
  enabled      boolean NOT NULL,     -- Tally Yes / No
  set_on       date NOT NULL,        -- the books-beginning date when set at creation
  recorded_at  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, feature_code)
);
COMMENT ON TABLE tally.company_feature IS 'OURS. Tally F11 Company Features, one row per feature. A feature that changes accounting is also a core book setting (fin.book_setting: inventory_mode).';

-- ================================================================== D. GST Details (frame t_0124)
-- The GSTIN itself: pc.party_identifier (value, standing active, scope IN-KA). The GSTIN as our branch: fin.branch.
-- What neither has yet, dated per GSTIN:
CREATE TABLE tally.gst_registration_detail (
  workspace_id                 text NOT NULL,
  party_identifier_id          uuid NOT NULL,   -- the GSTIN row in pc.party_identifier (plain uuid: no FK into P&C, R10)
  since                        date NOT NULL,   -- applies from (books beginning at creation)
  registration_type            text NOT NULL,   -- Tally "Registration type" → Q1 P&C
  assessee_of_other_territory  boolean NOT NULL DEFAULT false, -- Tally "Assessee of Other Territory" → Q1 P&C
  gstr1_periodicity            text NOT NULL,   -- Tally "Periodicity of GSTR-1" → Q6 core
  gst_username                 text,            -- Tally "GST Username" (Tally's portal link)
  mode_of_filing               text,            -- Tally "Mode of Filing" (Tally's portal link)
  einvoice_applicable          boolean NOT NULL, -- Tally "e-Invoicing applicable" → Q6 core
  eway_bill_applicable         boolean NOT NULL, -- Tally "e-Way Bill applicable" → Q6 core
  eway_bill_from               date,            -- Tally "Applicable from"
  eway_bill_intrastate         boolean,         -- Tally "Applicable for intrastate"
  recorded_at                  timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, party_identifier_id, since),
  CONSTRAINT gst_registration_type_valid CHECK (registration_type IN ('regular', 'composition', 'regular_sez')),
  CONSTRAINT gstr1_periodicity_valid CHECK (gstr1_periodicity IN ('monthly', 'quarterly')),
  CONSTRAINT eway_bill_details_when_applicable CHECK (eway_bill_applicable = (eway_bill_from IS NOT NULL AND eway_bill_intrastate IS NOT NULL))
);
COMMENT ON TABLE tally.gst_registration_detail IS 'PROPOSED (GAP-010). Tally GST Details of our company''s GSTIN that neither P&C (registration type: Q1) nor core (filing obligations: Q6) holds yet.';

-- ================================================================== E. Ledgers (frames t_0205 … t_0336)
ALTER TABLE tally.ledger_profile
  ADD COLUMN alias                        text,     -- Tally "(alias)"
  ADD COLUMN type_of_ledger               text,     -- Tally "Type of Ledger" (Not Applicable → NULL)
  ADD COLUMN include_in_assessable_value  text,     -- Tally "Include in Assessable Value calculation" (Not Applicable → NULL)
  ADD COLUMN hsn_sac_details              text,     -- Tally "HSN/SAC Details": as_per_company_group | specify_here
  ADD COLUMN hsn_sac                      text,     -- Tally "HSN/SAC" (when specified here)
  ADD COLUMN hsn_description              text,     -- Tally "Description"
  ADD COLUMN gst_rate_details             text,     -- Tally "GST Rate Details": as_per_company_group | specify_here
  ADD COLUMN taxability_type              text,     -- Tally "Taxability Type"
  ADD COLUMN gst_rate                     numeric(5,2), -- Tally "GST Rate"
  ADD COLUMN percentage_of_calculation    numeric(7,4), -- duty ledger: Tally "Percentage of calculation"
  ADD COLUMN rounding_method              text,     -- duty ledger: Tally "Rounding method"
  ADD COLUMN mailing_name                 text,     -- not a party: Tally "Mailing Details" print fields
  ADD COLUMN mailing_address_lines        text[],
  ADD COLUMN mailing_state_gst_code       text REFERENCES fin.gst_state_code (gst_code),
  ADD COLUMN mailing_country_code         text,
  ADD COLUMN mailing_pincode              text,
  ADD COLUMN pan                          text,     -- not a party: Tally "PAN/IT No."
  ADD COLUMN registration_type            text,     -- not a party: Tally "Registration type"
  ADD COLUMN gstin                        text,     -- not a party: Tally "GSTIN/UIN"
  ADD CONSTRAINT ledger_hsn_details_valid CHECK (hsn_sac_details IN ('as_per_company_group', 'specify_here')),
  ADD CONSTRAINT ledger_rate_details_valid CHECK (gst_rate_details IN ('as_per_company_group', 'specify_here')),
  ADD CONSTRAINT ledger_taxability_valid CHECK (taxability_type IN ('taxable', 'exempt', 'nil_rated', 'non_gst')),
  ADD CONSTRAINT ledger_gst_rate_range CHECK (gst_rate BETWEEN 0 AND 100),
  ADD CONSTRAINT ledger_gst_fields_need_gst CHECK (gst_applicable OR (hsn_sac_details IS NULL AND gst_rate_details IS NULL AND type_of_supply IS NULL));

-- Tally "Provide bank details" on a ledger under Bank Accounts: our OWN bank account. The account is core's
-- fin.party_bank_account with party_id = our company's party (A/c No, IFSC, holder = beneficiary, bank name, branch);
-- core has no tie from a bank LEDGER to that account, nor a SWIFT code: that tie is ours (Q7). Nothing is written while
-- A/c No is empty (as in the video: only the holder's name, which Tally fills itself).
CREATE TABLE tally.bank_ledger_account (
  workspace_id          text NOT NULL,
  ledger_account_code   text NOT NULL REFERENCES fin.ledger_account (account_code),
  party_bank_account_id uuid NOT NULL REFERENCES fin.party_bank_account (party_bank_account_id),
  swift_code            text,   -- Tally "SWIFT Code"
  recorded_at           timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, ledger_account_code)
);
COMMENT ON TABLE tally.bank_ledger_account IS 'PROPOSED (Q7). Which of our own bank accounts (core fin.party_bank_account) a bank ledger is.';

-- The customer's Tally-only options (the account itself is core fin.debtor_account).
CREATE TABLE tally.customer_profile (
  workspace_id      text NOT NULL,
  debtor_account_id uuid NOT NULL REFERENCES fin.debtor_account (debtor_account_id),
  alias             text,             -- Tally "(alias)"
  check_credit_days boolean NOT NULL DEFAULT false, -- Tally "Check for credit days during voucher entry" → Q8 core (party setting)
  recorded_at       timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, debtor_account_id)
);

-- ================================================================== F. Unit and stock item (frames t_0400, t_0438): out of core's inv schema
-- Core rev 19 has no unit or item master (GAP-001); ours lived in schema inv, which is core's. Moved to ours (Q9).
ALTER TABLE inv.unit SET SCHEMA tally;
ALTER TABLE inv.item SET SCHEMA tally;
ALTER TABLE tally.item RENAME TO stock_item;
ALTER TABLE tally.unit ADD COLUMN unit_type text NOT NULL DEFAULT 'simple', -- Tally "Type"
  ADD CONSTRAINT unit_type_simple CHECK (unit_type = 'simple');          -- compound units not built
ALTER TABLE tally.stock_item
  ADD COLUMN alias            text,                          -- Tally "(alias)"
  ADD COLUMN stock_group      text NOT NULL DEFAULT 'Primary', -- Tally "Under" (stock groups not built)
  ADD COLUMN hsn_sac_details  text,                          -- Tally "HSN/SAC Details"
  ADD COLUMN hsn_description  text,                          -- Tally "Description"
  ADD COLUMN gst_rate_details text,                          -- Tally "GST Rate Details"
  ADD COLUMN taxability_type  text,                          -- Tally "Taxability Type"
  ADD COLUMN type_of_supply   text,                          -- Tally "Type of Supply"
  ADD COLUMN rate_of_duty     numeric(9,4),                  -- Tally "Rate of Duty (eg 5)"
  ADD CONSTRAINT item_group_primary CHECK (stock_group = 'Primary'),
  ADD CONSTRAINT item_hsn_details_valid CHECK (hsn_sac_details IN ('as_per_company_group', 'specify_here')),
  ADD CONSTRAINT item_rate_details_valid CHECK (gst_rate_details IN ('as_per_company_group', 'specify_here')),
  ADD CONSTRAINT item_taxability_valid CHECK (taxability_type IN ('taxable', 'exempt', 'nil_rated', 'non_gst')),
  ADD CONSTRAINT item_supply_valid CHECK (type_of_supply IN ('goods', 'services', 'capital_goods'));
COMMENT ON TABLE tally.stock_item IS 'PROPOSED (GAP-001, Q9). Tally stock item master. Core has none; moved out of core''s inv schema on 2-Dec-2026.';

-- ================================================================== G. Voucher types: Tally lists all, some inactive (frame t_0471)
-- Tally ships Sales Order and Delivery Note inactive and asks "You need to activate the … voucher type. Activate now?"
ALTER TABLE tally.voucher_type ADD COLUMN is_active boolean NOT NULL DEFAULT true; -- Tally "Activate voucher type"
