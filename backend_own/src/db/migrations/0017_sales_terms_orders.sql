-- 0017 · Sales: the customer agreement, the posting setup, number series, sales orders. Task #24, 11-Dec-2026, EV-001 / 001b.
-- Q-07 revised (11-Dec): credit days and credit limit belong to the Sales agreement (shared model M13), not P&C.
-- CLAUDE.md §3 box (REC-D1): the role app's accounting layer proposes the entry; the tax accounts it uses are set here.

CREATE SCHEMA sales;

CREATE TABLE sales.customer_agreement (
  company_id    uuid NOT NULL REFERENCES core.company (company_id),
  party_id      uuid NOT NULL REFERENCES pc.party (party_id),
  credit_days   integer NOT NULL DEFAULT 0 CHECK (credit_days BETWEEN 0 AND 3650),
  credit_limit  numeric(18,2) CHECK (credit_limit >= 0),
  currency_code char(3) NOT NULL DEFAULT 'INR' CHECK (currency_code ~ '^[A-Z]{3}$'),
  created_at    timestamptz NOT NULL DEFAULT now(),
  created_by    text NOT NULL,
  updated_at    timestamptz NOT NULL DEFAULT now(),
  updated_by    text NOT NULL,
  PRIMARY KEY (company_id, party_id)
);

CREATE TABLE sales.posting_setup (
  company_id     uuid PRIMARY KEY REFERENCES core.company (company_id),
  cgst_account_id uuid,
  sgst_account_id uuid,
  igst_account_id uuid,
  created_at     timestamptz NOT NULL DEFAULT now(),
  created_by     text NOT NULL,
  updated_at     timestamptz NOT NULL DEFAULT now(),
  updated_by     text NOT NULL,
  FOREIGN KEY (company_id, cgst_account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, sgst_account_id) REFERENCES core.account (company_id, account_id),
  FOREIGN KEY (company_id, igst_account_id) REFERENCES core.account (company_id, account_id)
);

-- SI/26-27/0420 = prefix 'SI/26-27/', next 420, width 4.
CREATE TABLE sales.number_series (
  company_id  uuid NOT NULL REFERENCES core.company (company_id),
  doc_kind    text NOT NULL CHECK (doc_kind IN ('invoice', 'order')),
  prefix      text NOT NULL DEFAULT '' CHECK (length(prefix) <= 20),
  suffix      text NOT NULL DEFAULT '' CHECK (length(suffix) <= 20),
  next_number integer NOT NULL DEFAULT 1 CHECK (next_number > 0),
  width       integer NOT NULL DEFAULT 1 CHECK (width BETWEEN 1 AND 9),
  created_at  timestamptz NOT NULL DEFAULT now(),
  created_by  text NOT NULL,
  updated_at  timestamptz NOT NULL DEFAULT now(),
  updated_by  text NOT NULL,
  PRIMARY KEY (company_id, doc_kind)
);

-- A sales order commits no value: no entry, no stock (a PO / SO does not post, CLAUDE.md §3).
CREATE TABLE sales.sales_order (
  company_id uuid NOT NULL REFERENCES core.company (company_id),
  order_id   uuid PRIMARY KEY,
  order_no   text NOT NULL CHECK (btrim(order_no) <> '' AND length(order_no) <= 50),
  order_date date NOT NULL,
  party_id   uuid NOT NULL REFERENCES pc.party (party_id),
  status     text NOT NULL DEFAULT 'open' CHECK (status IN ('open', 'closed')),
  narration  text CHECK (length(narration) <= 500),
  created_at timestamptz NOT NULL DEFAULT now(),
  created_by text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by text NOT NULL,
  UNIQUE (company_id, order_id),
  UNIQUE (company_id, order_no)
);

CREATE TABLE sales.sales_order_line (
  company_id       uuid NOT NULL,
  order_line_id    uuid PRIMARY KEY,
  order_id         uuid NOT NULL,
  line_no          integer NOT NULL CHECK (line_no > 0),
  item_id          uuid NOT NULL,
  qty              numeric(18,3) NOT NULL CHECK (qty > 0),
  rate             numeric(18,2) NOT NULL CHECK (rate >= 0),
  amount           numeric(18,2) NOT NULL,
  sales_account_id uuid,
  due_on           date,
  created_at       timestamptz NOT NULL DEFAULT now(),
  created_by       text NOT NULL,
  UNIQUE (company_id, order_line_id),
  UNIQUE (order_id, line_no),
  FOREIGN KEY (company_id, order_id) REFERENCES sales.sales_order (company_id, order_id),
  FOREIGN KEY (company_id, item_id) REFERENCES inv.stock_item (company_id, item_id),
  FOREIGN KEY (company_id, sales_account_id) REFERENCES core.account (company_id, account_id),
  CONSTRAINT order_line_amount CHECK (amount = round(qty * rate, 2))
);
CREATE TRIGGER sales_order_line_append_only BEFORE UPDATE OR DELETE ON sales.sales_order_line FOR EACH ROW EXECUTE FUNCTION core.append_only();
