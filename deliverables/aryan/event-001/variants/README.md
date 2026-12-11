# Event 001 variants: 001b and 001c

Event 001 is the credit sale of goods within Karnataka (AE-EV-001). A variant is the same sale with the same 4-line entry, made a different way in Tally.
Both variants were run in TallyPrime on 9-Dec-2026 on company UAT Valves Private Limited, with party Ganesh Engineering, item Hydraulic Valve at 5,000 and GST 18%.

Only the fields that these two variants need were added to our app. Nothing else from the Tally screens was added.

| Variant | What changes | Entry |
|---|---|---|
| 001b | The invoice is made against a Sales Order | The same 4 lines. The order posts nothing. |
| 001c | The invoice is made against a Delivery Note | The same 4 lines. The note posts quantity only. |

## 001b: invoice against a Sales Order

### In Tally (`001b_invoice_against_sales_order/screens/tally/`)

- **Sales Order (Ctrl+F8)** (`so_01`, `so_new_01`…`04`)
  - The head shows No., Party A/c name, Sales ledger and **Order no.** Tally fills Order no. with the No.: No. 2, Order no. 2.
  - The Order Details sub-screen has **Mode/Terms of Payment**, **Other References** and **Terms of Delivery**. Mode/Terms of Payment is filled from the party's credit days ("30 Days").
  - The order also has Dispatch Details and Party Details.
  - Each item has its own **Due on** date, which starts at the order date.
  - The order posts no ledger amounts. The Day Book shows Sales Order 1 with no debit or credit.
- **Invoice** (`new_03`, `new_04`, `inv_01`…`05`)
  - The item allocation asks for **Order No.**
  - The list shows each order with its **Due On** and **Balance**.
  - Picking an order fills the quantity still pending (40), the rate (5,000) and "Due on".
  - More Details shows the order's **No. and date** (1 / 2-Dec-26) and its Mode/Terms of Payment (30 Days).
- **After the invoice**
  - Sales Order Outstanding (`after_02`) shows 40 still pending after SI/26-27/0423 billed 60.
  - The Day Book (`after_01`) has the same 4-line entry as Event 001.

### In our app (`screens/app/`)

- **F8 Sales.** When the party has orders pending, an **Order No.** column appears.
  - Its list reads "1 · Due on 12-Dec-2026 · Balance 40".
  - Picking an order fills the quantity and rate.
  - An **Order Details** sub-screen then shows the order's No., date, Mode/Terms, Other References and Terms of Delivery. These are read-only, as in Tally.
- **Ctrl+F8 Sales Order** has:
  - Order no. on the head (left empty, it becomes the same as the No.);
  - Mode/Terms prefilled from the party's credit days;
  - Due on per item, and the per column;
  - Current balance.
- **Server**
  - Each invoice line keeps its order (`fin.sales_invoice_line_detail.order_voucher_id`, `order_due_on`, migration 0014).
  - `GET /api/customers/:id/pending-orders` gives the balance: ordered quantity, minus what delivery notes delivered, minus what invoices billed.
  - Billing more than the balance is refused (`MORE_THAN_ORDER_PENDING`).
- **Test:** `event001.e2e.test.ts`, "001b". The order shows Balance 100, then 40 after the invoice; 41 is refused.

## 001c: invoice against a Delivery Note

### In Tally (`001c_invoice_against_delivery_note/screens/tally/`)

- **Delivery Note (Alt+F8)** (`dn_00`…`06`)
  - The voucher type has to be activated first.
  - Order Details starts with **Order No(s)**. It was "Not Applicable": this note is not against an order.
  - Mode/Terms of Payment shows 30 Days. Dispatch Details includes Dispatch Doc No.
  - Each item has **Tracking No.**, which is the note's own No. (1), and Order No. (Not Applicable).
  - Tally asks whether to provide GST/e-Way Bill details.
  - The note posts quantity only: 10 NOS outward, no amounts.
- **Invoice** (`inv_01`…`06`)
  - Dispatch Details starts with **Delivery Note No(s)**: a list of the party's notes not yet billed.
  - Picking note 1 fills the item, quantity (10), rate (5,000) and the sales ledger.
  - The line shows its Tracking No. (1).
- **After the invoice** (`after_01`, `after_02`)
  - SI/26-27/0424 is the same 4-line entry: Ganesh Dr 59,000; Sales – Domestic Cr 50,000; Output CGST 4,500; Output SGST 4,500.
  - Not yet checked: whether Tally's Stock Summary counts the 10 NOS out once or twice.

### In our app (`screens/app/`)

- **F8 Sales.** Dispatch Details starts with **Delivery Note No(s)**.
  - It lists the party's notes not yet billed.
  - Picking a note fills the item, quantity, rate and sales ledger, and shows the **Tracking No.** column.
- **Alt+F8 Delivery Note** has:
  - Order No(s) inside Order Details (Not Applicable by default);
  - Mode/Terms prefilled;
  - Tracking No. per item (the note's No.), and the per column;
  - Current balance.
- **Server**
  - The delivery note list now says whether each note is `invoiced`.
  - A note's lines now include their sales ledger.
- **Test:** `event001.e2e.test.ts`, "001c". The note posts nothing. It is listed until it is billed. The invoice is 50,000 + 4,500 + 4,500 = 59,000.

## The new fields: 16 (P&C: 0)

The party, sales ledger, items, Dispatch Details and Party Details are the same fields as in Event 001, so they are not counted again.

| # | Field | Where | Why it is new | Engine / P&C |
|---|---|---|---|---|
| 001b-1 | Sales Order No. | Ctrl+F8 | A new document, the order | Missing. Is there a billing kind `sales_order` that does not post? (E19) |
| 001b-2 | Sales Order Date | Ctrl+F8 | Same | Missing (E19) |
| 001b-3 | Order no. | Order head | Tally prints it on the invoice | To call: `details.order_no` |
| 001b-4 | Mode/Terms of Payment | Order Details | Default from credit days | To call: `details.terms_of_payment` |
| 001b-5 | Other References | Order Details | Typed on the order | To call: `details.other_references` |
| 001b-6 | Terms of Delivery | Order Details | Typed on the order | To call: `details.terms_of_delivery` |
| 001b-7 | Due on (per item) | Order item | Shown in the invoice's order list | To call: line `details.order_due_on` |
| 001b-8 | Balance (pending quantity) | Order No. list | Picking fills it; Sales Order Outstanding | Missing: the engine has no order to count against (E20) |
| 001b-9 | Order No. on the invoice line | Invoice item allocation | Which order the line bills | To call: line `details.order_no`; `against_line_id` once orders exist (E19) |
| 001b-10 | Order No(s) and date on the invoice | Invoice More Details | Printed on the invoice | To call: `details.order_refs` (`against_document_id` once orders exist) |
| 001c-1 | Delivery Note No. | Alt+F8 | A new document, the note | Missing. Is there a billing kind `delivery_note`, or is the note's No. `document_no` on the movement? (E19) |
| 001c-2 | Delivery Note Date | Alt+F8 | Same | Missing (E19); the movement's `on` covers the date only |
| 001c-3 | Order No(s) on the note | Note Order Details | Not Applicable here | To call: `details.order_refs` |
| 001c-4 | Tracking No. | Note item, invoice item | Links the invoice line to the note line | To call: line `details.tracking_no` |
| 001c-5 | Delivery Note No(s) on the invoice | Invoice Dispatch Details | Which note the invoice bills | To call: `details.order_refs` (type `delivery_note`) |
| 001c-6 | Goods out on the note, quantity only | Note (stock) | Stock leaves at the note, not at the invoice | To call: `POST /accounting-inventory/movements` kind `issued`, then approve the invoice with `issue_goods` off |

- **Totals:** 11 can go through APIs the engine already has (document and line `details`, `order_refs`, inventory movements). 5 are missing:
  - 4 need order and delivery-note documents in the engine (E19);
  - 1 needs a pending-order balance (E20).
- **P&C:** no new fields. The order and the note use the same party read (R1) as the invoice.
- **Already sent on Accept:**
  - `order_refs`: 001b-10, 001c-5;
  - line `order_no` and `order_due_on`: 001b-7, 001b-9;
  - the order's terms in `details`: 001b-3…6.
- **Not wired yet:** the order and note themselves (E19), and the inventory movement at the note.
- **New questions for Aryan:**
  - **E19:** Does billing take `sales_order` and `delivery_note` documents that do not post, with `against_document_id` and `against_line_id` from the invoice? If not, is a delivery note an inventory movement with `document_no`?
  - **E20:** Can the engine say how much of an order is still pending?
