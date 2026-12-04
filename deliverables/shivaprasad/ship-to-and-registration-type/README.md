# Ship-to address and GST registration type · TallyPrime screens

4 December 2026 · Bijay (Tally maker app) for P&C (Shivaprasad) · sample data only

Your ask (group, 4 Dec): screenshots of the screens where these fields appear, the customer form and the invoice.
Taken in the real TallyPrime, company UAT Valves Private Limited, customer Ganesh Engineering. Nothing was changed in Tally
(the F12 setting turned on for the screens was put back to No).

## 1. GST registration type (customer form)

- On the customer ledger, GST Registration Details → **Registration type** (`customer_01`). Tally's full list, 12 values
  (`customer_02`): Unknown, Composition, Regular, Unregistered/Consumer, Government entity/TDS, Regular – SEZ,
  Regular – Deemed Exporter, Regular – Exports (EOU), e-Commerce Operator, Input Service Distributor, Embassy/UN Body,
  Non-Resident Taxpayer.
- It is kept **with history**: "GST Registration Details (History)" holds a dated row for each change (`customer_03`).
  So for Tally the type is a dated fact of the party's registration, not a fixed classification.

## 2. Ship-to address

- **Customer form:** one mailing address only, with "Mailing Details (History)" (dated changes) (`customer_04`). There is no
  list of several addresses and no "default shipping address" on the ledger (`customer_05`, F12 has no such option).
- **Invoice:** the ship-to is chosen on the invoice. F12 → "Provide separate Buyer and Consignee details" (default **No**,
  `invoice_01`). With No, Party Details show the buyer only (`invoice_02`). With Yes, **Consignee (Ship to)** appears and
  defaults to the buyer (`invoice_03`); it is picked from any ledger or typed as a "New Party" just for this invoice (`invoice_04`).
- **e-Way bill:** its sub-screen has its own Dispatch From and Ship To addresses (`invoice_05`).

## What it means for P&C (our reading)

- Registration type: a dated value per party registration (Tally keeps history).
- Ship-to: Tally has no default ship-to on the customer; the default is "same as buyer", and another party (any ledger) can be
  the consignee. So P&C needs: one address per party, plus "consignee = another party" on the document.
