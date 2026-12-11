-- 0016 · Inventory: units, items, stock setting, goods movements, shipments. Task #24, 11-Dec-2026, Event 001.
-- Q-06: periodic and perpetual, chosen per company, default periodic (Tally's way, S2 run; accounting.md Treatment 1).
-- Perpetual: the goods movement asks Core to post Dr Cost of goods sold · Cr Inventory (the document that moves the goods).
-- Note 004: the shipment (transport leg) is Inventory's. Delivery notes follow in 0018 (they link to Sales orders, 0017).
-- The old tally.unit / tally.stock_item (crossing C-4) are untouched; these are the neutral masters of Backend 1.2.

CREATE TABLE inv.unit_of_measure (
  company_id uuid NOT NULL REFERENCES core.company (company_id),
  unit_id    uuid PRIMARY KEY,
  symbol     text NOT NULL CHECK (btrim(symbol) <> '' AND length(symbol) <= 20),
  name       text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 100),
  uqc        text CHECK (length(uqc) <= 10),
  decimals   integer NOT NULL DEFAULT 0 CHECK (decimals BETWEEN 0 AND 3),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by text NOT NULL,
  UNIQUE (company_id, unit_id),
  UNIQUE (company_id, symbol)
);

CREATE TABLE inv.stock_item (
  company_id    uuid NOT NULL REFERENCES core.company (company_id),
  item_id       uuid PRIMARY KEY,
  name          text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 200),
  unit_id       uuid NOT NULL,
  hsn_sac       text CHECK (hsn_sac ~ '^[0-9]{4,8}$'),
  gst_rate      numeric(5,2) CHECK (gst_rate >= 0 AND gst_rate <= 100), -- the rate list is GST law: not fixed here
  standard_cost numeric(18,4) CHECK (standard_cost >= 0),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    text NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    text NOT NULL,
  UNIQUE (company_id, item_id),
  UNIQUE (company_id, name),
  FOREIGN KEY (company_id, unit_id) REFERENCES inv.unit_of_measure (company_id, unit_id)
);

-- Where stock is kept (Tally: Main Location). One default per company, made with the company.
CREATE TABLE inv.location (
  company_id  uuid NOT NULL REFERENCES core.company (company_id),
  location_id uuid PRIMARY KEY,
  name        text NOT NULL CHECK (btrim(name) <> '' AND length(name) <= 100),
  is_default  boolean NOT NULL DEFAULT false,
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text NOT NULL,
  UNIQUE (company_id, location_id),
  UNIQUE (company_id, name)
);
CREATE UNIQUE INDEX location_one_default ON inv.location (company_id) WHERE is_default;

-- The company's stock treatment (Q-06). Cost method: to settle with V-24 (plan §6); weighted average is the default.
CREATE TABLE inv.stock_setting (
  company_id           uuid PRIMARY KEY REFERENCES core.company (company_id),
  stock_method         text NOT NULL DEFAULT 'periodic' CHECK (stock_method IN ('periodic', 'perpetual')),
  cost_method          text NOT NULL DEFAULT 'weighted_average' CHECK (cost_method IN ('weighted_average', 'standard')),
  inventory_account_id uuid,
  cogs_account_id      uuid,
  created_at           timestamptz NOT NULL DEFAULT now(),
  created_by           text NOT NULL,
  updated_at           timestamptz NOT NULL DEFAULT now(),
  updated_by           text NOT NULL,
  FOREIGN KEY (company_id, inventory_account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, cogs_account_id) REFERENCES core.account (company_id, account_id),
  CONSTRAINT perpetual_needs_accounts CHECK (stock_method = 'periodic' OR (inventory_account_id IS NOT NULL AND cogs_account_id IS NOT NULL))
);

CREATE TABLE inv.number_series (
  company_id  uuid NOT NULL REFERENCES core.company (company_id),
  doc_kind    text NOT NULL CHECK (doc_kind IN ('delivery_note')),
  prefix      text NOT NULL DEFAULT '' CHECK (length(prefix) <= 20),
  suffix      text NOT NULL DEFAULT '' CHECK (length(suffix) <= 20),
  next_number integer NOT NULL DEFAULT 1 CHECK (next_number > 0),
  width       integer NOT NULL DEFAULT 1 CHECK (width BETWEEN 1 AND 9),
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  text NOT NULL,
  PRIMARY KEY (company_id, doc_kind)
);

-- A goods movement records quantities (and, perpetual, value). It keeps the method it was made under, so a later change
-- of the company setting never re-reads history. Perpetual issues and returns carry their Core entry; nothing else does.
CREATE TABLE inv.goods_movement (
  company_id          uuid NOT NULL REFERENCES core.company (company_id),
  movement_id         uuid PRIMARY KEY,
  movement_date       date NOT NULL,
  kind                text NOT NULL CHECK (kind IN ('opening', 'receipt', 'issue', 'return')),
  stock_method        text NOT NULL CHECK (stock_method IN ('periodic', 'perpetual')),
  source_context      text NOT NULL CHECK (source_context IN ('inventory', 'sales', 'purchase')),
  source_doc_type     text NOT NULL CHECK (length(source_doc_type) <= 40),
  source_doc_id       uuid,
  returns_movement_id uuid,
  journal_entry_id    uuid,
  created_at          timestamptz NOT NULL DEFAULT now(),
  created_by          text NOT NULL,
  UNIQUE (company_id, movement_id),
  FOREIGN KEY (company_id, journal_entry_id) REFERENCES core.journal_entry (company_id, entry_id),
  FOREIGN KEY (company_id, returns_movement_id) REFERENCES inv.goods_movement (company_id, movement_id),
  CONSTRAINT movement_cost_entry CHECK ((stock_method = 'perpetual' AND kind IN ('issue', 'return')) = (journal_entry_id IS NOT NULL)),
  CONSTRAINT movement_return_names_issue CHECK ((kind = 'return') = (returns_movement_id IS NOT NULL))
);
CREATE UNIQUE INDEX goods_movement_returned_once ON inv.goods_movement (returns_movement_id) WHERE returns_movement_id IS NOT NULL;

CREATE TABLE inv.goods_movement_line (
  company_id       uuid NOT NULL,
  movement_line_id uuid PRIMARY KEY,
  movement_id      uuid NOT NULL,
  line_no          integer NOT NULL CHECK (line_no > 0),
  item_id          uuid NOT NULL,
  location_id      uuid NOT NULL,
  qty              numeric(18,3) NOT NULL CHECK (qty > 0),
  unit_cost        numeric(18,4) CHECK (unit_cost >= 0),
  value            numeric(18,2) CHECK (value >= 0),
  source_line_id   uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       text NOT NULL,
  UNIQUE (movement_id, line_no),
  FOREIGN KEY (company_id, movement_id) REFERENCES inv.goods_movement (company_id, movement_id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.stock_item (company_id, item_id),
  FOREIGN KEY (company_id, location_id) REFERENCES inv.location (company_id, location_id),
  CONSTRAINT movement_line_value_with_cost CHECK ((unit_cost IS NULL) = (value IS NULL))
);
CREATE INDEX goods_movement_line_item ON inv.goods_movement_line (company_id, item_id);

CREATE TRIGGER goods_movement_append_only BEFORE UPDATE OR DELETE ON inv.goods_movement FOR EACH ROW EXECUTE FUNCTION core.append_only();
CREATE TRIGGER goods_movement_line_append_only BEFORE UPDATE OR DELETE ON inv.goods_movement_line FOR EACH ROW EXECUTE FUNCTION core.append_only();

-- Note 004: one transport leg; the carrier is a P&C party (or a name when not registered); addresses are P&C locations.
CREATE TABLE inv.shipment (
  company_id          uuid NOT NULL REFERENCES core.company (company_id),
  shipment_id         uuid PRIMARY KEY,
  shipment_date       date NOT NULL,
  dispatch_doc_no     text CHECK (length(dispatch_doc_no) <= 50),
  dispatched_through  text CHECK (length(dispatched_through) <= 100),
  destination         text CHECK (length(destination) <= 100),
  carrier_party_id    uuid REFERENCES pc.party (party_id),
  carrier_name        text CHECK (length(carrier_name) <= 200),
  transporter_id      text CHECK (length(transporter_id) <= 15),
  lr_no               text CHECK (length(lr_no) <= 50),
  lr_date             date,
  mode                text CHECK (mode IN ('road', 'rail', 'air', 'ship')),
  vehicle_no          text CHECK (vehicle_no ~ '^[A-Z0-9]{4,15}$'),
  vehicle_type        text CHECK (vehicle_type IN ('regular', 'over_dimensional')),
  from_location_id    uuid REFERENCES pc.business_location (business_location_id),
  to_location_id      uuid REFERENCES pc.business_location (business_location_id),
  created_at          timestamptz NOT NULL DEFAULT now(),
  created_by          text NOT NULL,
  UNIQUE (company_id, shipment_id)
);

CREATE TABLE inv.shipment_document (
  company_id    uuid NOT NULL,
  shipment_id   uuid NOT NULL,
  document_kind text NOT NULL CHECK (document_kind IN ('sales_invoice', 'delivery_note')),
  document_id   uuid NOT NULL,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    text NOT NULL,
  PRIMARY KEY (shipment_id, document_kind, document_id),
  FOREIGN KEY (company_id, shipment_id) REFERENCES inv.shipment (company_id, shipment_id)
);
