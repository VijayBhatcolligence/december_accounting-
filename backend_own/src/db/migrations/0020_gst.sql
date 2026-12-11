-- 0020 · GST compliance: the company's registration, the e-way bill and its Part B history. Task #24, EV-001, note 004.
-- Law: CGST Rules 2017 rule 138 and Form GST EWB-01 (Part A / Part B): **to verify against the notified text** (note 004 §2).
-- An e-way bill has a life: generated, Part B updated (history kept), cancelled (then never edited). Portal generation is out
-- of scope (the number is recorded as given, as Tally records it).

CREATE SCHEMA gst;

CREATE TABLE gst.registration (
  company_id        uuid NOT NULL REFERENCES core.company (company_id),
  registration_id   uuid PRIMARY KEY,
  gstin             text NOT NULL CHECK (gstin ~ '^[0-9]{2}[A-Z]{3}[ABCFGHLJPTK][A-Z][0-9]{4}[A-Z][1-9A-Z]Z[0-9A-Z]$'),
  state_code        char(2) NOT NULL REFERENCES fin.gst_state_code (gst_code),
  registration_type text NOT NULL CHECK (registration_type IN ('regular', 'composition')),
  effective_from    date NOT NULL,
  created_at        timestamptz NOT NULL DEFAULT now(),
  created_by        text NOT NULL,
  UNIQUE (company_id, gstin),
  UNIQUE (company_id, effective_from),
  CONSTRAINT registration_state_is_gstin CHECK (state_code = substr(gstin, 1, 2))
);
CREATE TRIGGER registration_append_only BEFORE UPDATE OR DELETE ON gst.registration FOR EACH ROW EXECUTE FUNCTION core.append_only();

CREATE TABLE gst.eway_bill (
  company_id    uuid NOT NULL REFERENCES core.company (company_id),
  eway_bill_id  uuid PRIMARY KEY,
  eway_bill_no  text NOT NULL CHECK (eway_bill_no ~ '^[0-9]{12}$'),
  generated_at  timestamptz NOT NULL,
  valid_until   timestamptz,
  document_kind text NOT NULL CHECK (document_kind IN ('sales_invoice', 'delivery_note')),
  document_id   uuid NOT NULL,
  doc_type      text NOT NULL CHECK (doc_type IN ('tax_invoice', 'bill_of_supply', 'delivery_challan', 'other')),
  sub_type      text NOT NULL CHECK (sub_type IN ('supply', 'export', 'job_work', 'others')),
  from_gstin    text NOT NULL CHECK (length(from_gstin) <= 15),
  to_gstin      text NOT NULL CHECK (length(to_gstin) <= 15), -- 'URP' for an unregistered recipient (to verify)
  from_place    text CHECK (length(from_place) <= 100),
  from_pin      text CHECK (from_pin ~ '^[0-9]{6}$'),
  to_place      text CHECK (length(to_place) <= 100),
  to_pin        text CHECK (to_pin ~ '^[0-9]{6}$'),
  value         numeric(18,2) NOT NULL CHECK (value >= 0),
  distance_km   integer CHECK (distance_km >= 0),
  shipment_id   uuid,
  status        text NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  cancelled_at  timestamptz,
  cancel_reason text CHECK (length(cancel_reason) <= 200),
  cancelled_by  text,
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    text NOT NULL,
  UNIQUE (company_id, eway_bill_id),
  UNIQUE (company_id, eway_bill_no),
  FOREIGN KEY (company_id, shipment_id) REFERENCES inv.shipment (company_id, shipment_id),
  CONSTRAINT eway_cancel_fields CHECK ((status = 'cancelled') = (cancelled_at IS NOT NULL AND cancel_reason IS NOT NULL))
);

-- Only the cancel may change an e-way bill; a cancelled one is never edited.
CREATE FUNCTION gst.eway_bill_life() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP = 'DELETE' THEN
    RAISE EXCEPTION 'APPEND_ONLY: an e-way bill is never deleted; cancel it' USING ERRCODE = 'check_violation';
  END IF;
  IF OLD.status = 'cancelled' THEN
    RAISE EXCEPTION 'EWAY_CANCELLED: e-way bill % is cancelled and cannot change', OLD.eway_bill_no USING ERRCODE = 'check_violation';
  END IF;
  IF (to_jsonb(NEW) - '{status,cancelled_at,cancel_reason,cancelled_by}'::text[]) <> (to_jsonb(OLD) - '{status,cancelled_at,cancel_reason,cancelled_by}'::text[]) THEN
    RAISE EXCEPTION 'EWAY_PART_A_FIXED: Part A is not edited; cancel and generate a new e-way bill' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER eway_bill_life BEFORE UPDATE OR DELETE ON gst.eway_bill FOR EACH ROW EXECUTE FUNCTION gst.eway_bill_life();

CREATE TABLE gst.eway_bill_part_b (
  company_id         uuid NOT NULL,
  part_b_id          uuid PRIMARY KEY,
  eway_bill_id       uuid NOT NULL,
  vehicle_no         text CHECK (vehicle_no ~ '^[A-Z0-9]{4,15}$'),
  mode               text NOT NULL CHECK (mode IN ('road', 'rail', 'air', 'ship')),
  vehicle_type       text CHECK (vehicle_type IN ('regular', 'over_dimensional')),
  transport_doc_no   text CHECK (length(transport_doc_no) <= 50),
  transport_doc_date date,
  from_place         text CHECK (length(from_place) <= 100),
  reason             text NOT NULL CHECK (btrim(reason) <> '' AND length(reason) <= 200),
  recorded_at        timestamptz NOT NULL DEFAULT clock_timestamp(),
  recorded_by        text NOT NULL,
  FOREIGN KEY (company_id, eway_bill_id) REFERENCES gst.eway_bill (company_id, eway_bill_id),
  CONSTRAINT part_b_vehicle_or_doc CHECK (vehicle_no IS NOT NULL OR transport_doc_no IS NOT NULL)
);

CREATE FUNCTION gst.part_b_on_active() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM gst.eway_bill WHERE eway_bill_id = NEW.eway_bill_id AND status = 'active') THEN
    RAISE EXCEPTION 'EWAY_CANCELLED: Part B only on an active e-way bill' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END $$;
CREATE TRIGGER part_b_on_active BEFORE INSERT ON gst.eway_bill_part_b FOR EACH ROW EXECUTE FUNCTION gst.part_b_on_active();
CREATE TRIGGER part_b_append_only BEFORE UPDATE OR DELETE ON gst.eway_bill_part_b FOR EACH ROW EXECUTE FUNCTION core.append_only();
