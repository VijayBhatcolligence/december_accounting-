-- 0018 · Inventory: the delivery note (EV-001c). Task #24, 11-Dec-2026.
-- The delivery note moves the goods (and, perpetual, posts their cost: "cost of goods sold is posted by the delivery
-- challan, not by the invoice", CLAUDE.md §6). The invoice made from it then moves nothing (0019).
-- A line may name the Sales order line it delivers (EV-001b + c): an integrity link to Sales' table, read through Sales' service.

CREATE TABLE inv.delivery_note (
  company_id       uuid NOT NULL REFERENCES core.company (company_id),
  delivery_note_id uuid PRIMARY KEY,
  dn_no            text NOT NULL CHECK (btrim(dn_no) <> '' AND length(dn_no) <= 50),
  dn_date          date NOT NULL,
  party_id         uuid NOT NULL REFERENCES pc.party (party_id),
  movement_id      uuid NOT NULL,
  narration        text CHECK (length(narration) <= 500),
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       text NOT NULL,
  UNIQUE (company_id, delivery_note_id),
  UNIQUE (company_id, dn_no),
  FOREIGN KEY (company_id, movement_id) REFERENCES inv.goods_movement (company_id, movement_id)
);

CREATE TABLE inv.delivery_note_line (
  company_id       uuid NOT NULL,
  dn_line_id       uuid PRIMARY KEY,
  delivery_note_id uuid NOT NULL,
  line_no          integer NOT NULL CHECK (line_no > 0),
  item_id          uuid NOT NULL,
  qty              numeric(18,3) NOT NULL CHECK (qty > 0),
  rate             numeric(18,2) NOT NULL CHECK (rate >= 0),
  amount           numeric(18,2) NOT NULL,
  sales_account_id uuid,
  order_line_id    uuid,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       text NOT NULL,
  UNIQUE (company_id, dn_line_id),
  UNIQUE (delivery_note_id, line_no),
  FOREIGN KEY (company_id, delivery_note_id) REFERENCES inv.delivery_note (company_id, delivery_note_id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.stock_item (company_id, item_id),
  FOREIGN KEY (company_id, sales_account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, order_line_id) REFERENCES sales.sales_order_line (company_id, order_line_id),
  CONSTRAINT dn_line_amount CHECK (amount = round(qty * rate, 2))
);
CREATE TRIGGER delivery_note_append_only BEFORE UPDATE OR DELETE ON inv.delivery_note FOR EACH ROW EXECUTE FUNCTION core.append_only();
CREATE TRIGGER delivery_note_line_append_only BEFORE UPDATE OR DELETE ON inv.delivery_note_line FOR EACH ROW EXECUTE FUNCTION core.append_only();
