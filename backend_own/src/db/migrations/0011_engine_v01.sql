-- 0011 · the Accounting Engine's common form v0.1 (decisions of 4 December 2026).
-- 1. The India invoice-number model: a sales voucher may be saved as a draft and altered (its number too) only while it
--    is a draft, or after the checker rejects it; once approved it is locked (fix by a note, or cancel and reissue).
--    The history keeps each save and alteration.
-- 2. Our ids → the engine's ids. Our app keeps its own parties, book, ledgers and users; the engine and Parties and
--    Contacts have their own ids (Ganesh dcd8f864-…, UAT Valves 852e36a7-…). One table maps ours to theirs, by kind.
--    Unmapped ids are sent as "<not linked: …>" so a missing link is seen, never guessed.

ALTER TABLE fin.sales_invoice_history DROP CONSTRAINT sales_invoice_history_operation_valid;
ALTER TABLE fin.sales_invoice_history ADD CONSTRAINT sales_invoice_history_operation_valid
  CHECK (operation IN ('submit', 'decide', 'amended', 'save_draft', 'alter'));

CREATE TABLE tally.engine_link (
  workspace_id text NOT NULL,
  kind         text NOT NULL,   -- book · own_party · counterparty (our debtor account) · account (our ledger code, or 'trade_receivables') · user (our user code)
  local_id     text NOT NULL,
  engine_id    text NOT NULL,   -- the engine's or P&C's id (an account may be linked by its engine name)
  linked_at    timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (workspace_id, kind, local_id),
  CONSTRAINT engine_link_kind_valid CHECK (kind IN ('book', 'own_party', 'counterparty', 'account', 'user')),
  CONSTRAINT engine_link_not_blank CHECK (btrim(engine_id) <> '')
);
COMMENT ON TABLE tally.engine_link IS 'Our id → the Accounting Engine''s / Parties and Contacts'' id, used when the v0.1 entry is built (Approve).';
