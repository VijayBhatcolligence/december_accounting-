-- 0013 · Tally lets one customer have a second bill of the same name: it warns "'SI/26-27/0420' has been used earlier!"
-- and goes on (03_tally/rules_check/2026-12-04, r11, r12). Our bill-wise index refused it, so it goes; the app warns instead.
DROP INDEX tally.bill_opened_once;
