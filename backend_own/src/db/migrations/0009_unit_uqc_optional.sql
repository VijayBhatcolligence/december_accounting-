-- 0009 · Tally's Unit Quantity Code (UQC) starts as "Not Applicable" (frame t_0400): a unit may have none.
-- Empty = Not Applicable. When given it is the GST unit, three letters (NOS = NOS-NUMBERS).
ALTER TABLE tally.unit ALTER COLUMN uqc DROP NOT NULL;
ALTER TABLE tally.unit ADD CONSTRAINT unit_uqc_three_letters CHECK (uqc IS NULL OR uqc ~ '^[A-Z]{3}$');
COMMENT ON COLUMN tally.unit.uqc IS 'GST Unit Quantity Code (UQC), three letters. Empty = Tally''s "Not Applicable".';
