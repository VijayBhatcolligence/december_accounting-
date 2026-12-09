# Engine and apps: a suggested way to work together

From: Bijay (Tally maker app) · To: Aryan (accounting engine) · 08-Dec-2026
Status: a suggestion from a colleague, for you to take, change or drop.

With this file: [accounting_core_schema_and_api.html](accounting_core_schema_and_api.html). It is a page we made from your branch `aryan/accounting-core-hardening` @ `f32988c`: your 15 tables read from a real database (your 44 migrations, run unchanged), all 21 routes with every field, and the engine's real answers when we sent Event 001. Download it and open it in a browser. It is one file and works offline.

---

## 1. Why I am writing this

There are 5 or 6 maker apps (Tally, Odoo, Zoho, QuickBooks …) and one engine. Each of us is finding fields, gaps and questions every day. If they reach you by chat and meetings, some will get lost, and each app will start to bend the engine its own way.

The meeting on 07-Dec said it clearly: **the engine sets the terms**, the apps adapt, and the same business event must give the same entry from every app ("same recipe, same taste"). This note suggests a simple, fixed way to do that, so we can work in parallel without waiting on each other.

## 2. What you have already built (and it is the right shape)

Going through your code, most of what I wanted to suggest is already there:

| What the engine needs | What you have |
|---|---|
| Work one business event at a time | `event_type`: 9 events, starting with `invoice_approved` |
| A fixed input template per event | `GET /rules/{event_type}` lists the facts (14 for an invoice) |
| Fixed debits and credits, approved by the CA | `posting_rule` + `posting_rule_line`, versioned (v2) |
| One door for every app; nobody bends the core | `POST /entries` refuses lines that are not what the rule gives (`lines_do_not_match_rule`, `account_not_allowed`) |
| A place for what an app sends beyond accounting | `app_extras`, kept untouched in `app_holding` |
| Reads to rebuild our screens | books, accounts, day book, party ledger, open items, trial balance |
| Cancel without editing | `POST /entries/{id}/reverse` |
| Clear refusals | `422 {code, reason}`, about 45 codes |
| Each app keeps its own words | `GET /vocabulary` |

Event 001 went through exactly as your brief said: Dr Trade Receivables 5,90,000 · Cr Sales – Domestic 5,00,000 · Cr Output CGST 45,000 · Cr Output SGST 45,000. A retry gave 200 and the same entry; a repeated invoice number was refused.

So this note is not "work like this". It is: **keep this shape, and add the few pieces below so 6 apps can talk to you in one way.**

## 3. The way of working I suggest

### Step 1: You choose the event and its order
You decide which event comes next (as you did with Event 001). We follow your order.

### Step 2: For each event you publish one pack
| In the pack | Why |
|---|---|
| **Facts template**: the JSON the event takes (already `GET /rules`) | Every app fills the same form |
| **The rule**: which account is debited and credited, from which fact (already `posting_rule`) | The CA approves it once |
| **Scenarios**: the variants of the event, each with its expected lines | One scenario is not enough (see below) |
| **A test file**: for each scenario, input JSON → expected lines | Every app runs the same file. If an app's lines differ, the bug is in that app |
| **Refusal codes** for the event | We show them to the user in our own words |
| **The reads** the event's screens need | So the app can show its screen again from the engine alone |

Scenarios for the sales invoice, for example:
- same state (CGST + SGST) and other state (IGST)
- goods and a service on one invoice (your `income_parts`)
- discount, round-off, TCS
- against a sales order, billed in part (in Tally: order of 100, invoice of 60, 40 left pending)
- with an advance received earlier
- cancel (reversal), alter (reverse and post again), credit note against it

### Step 3: Apps send gaps in one fixed form
When an app finds that the engine is missing something, it sends one row:

| Field | Example |
|---|---|
| App and screen | Tally · Sales voucher · item line |
| Field | Cost centre |
| Event and scenario | `invoice_approved` · goods, same state |
| Why it is needed | changes a debit or credit / the law needs it on the entry / display only |
| Where we think it belongs | facts · a line · `app_extras` · another engine (sales, inventory, P&C) |
| Example JSON | `lines[1].tags = ["Branch-BLR"]` |

### Step 4: You answer each row with one of four answers
- **Accepted**: comes in rule vN+1 or a new field (with the date)
- **Goes to `app_extras`**: the engine does not need it; keep sending it there
- **Belongs to another engine**: sales / inventory / P&C; held until that engine exists
- **Rejected**: with the reason

One shared list, one row per gap, with its status. Nothing is lost in chat, and every app sees the answers given to the others.

### A simple test for "engine or not"
A field goes into the engine only if **it changes a debit or a credit, or the law needs it on the entry**. Everything else is `app_extras` today and moves to the sales or inventory engine later. This one rule settles most of the 220 fields we listed for Tally.

## 4. Tables: one engine per kind of knowledge

Once an event's business meaning is clear, its data has a natural home:

| Engine | Holds | Today |
|---|---|---|
| **Accounting core** | books, chart, periods, entries, lines, bills | yours, 15 tables |
| **Parties and Contacts** | our companies, customers, GSTINs, addresses | Shivaprasad's |
| **Sales** | quotations, orders, invoices as documents, items, terms | not yet: in `app_extras.sales` |
| **Inventory** | items, units, godowns, stock moves | not yet: in `app_extras.inventory` |
| **App-specific** | screen settings of one app only | stays in the app |

The app calls each engine's API in the order it needs (party from P&C, entry to accounting, the rest to sales). The engines do not call each other.

## 5. Our first gaps (from your branch, to put in the list)

1. **Cost centres**: `tags` are refused (`tags_not_supported`), so Tally's cost centre allocation has no place yet.
2. **Journal to a party**: a manual journal cannot touch Trade Receivables. How does a Tally Journal voucher to a party (write-off, adjustment) reach the books? Through a rule per action?
3. **Chart per workspace, not per book**: two books (company and branch) share one chart. Intended?
4. **`made_by` / `approved_by`**: free text today. Should we send our user name or a P&C contact id (`x-performer-contact-id`)?
5. **Parties**: the engine reads its own `pc` test schema, not the real P&C. When does it switch?
6. **Order reference**: `source_refs` keeps the sales order number, but nothing checks it. Fine for now (it belongs to sales); just confirming.
7. **A retry compares money, not words**: a retry with a new narration returns the first narration. Fine, but worth writing down for every app.
8. **Closed months**: the sample book has Apr–Nov closed, so our test runs must be dated in December.

## 6. What we will do from our side

- Map our app's live "what this screen sends" JSON onto your `POST /entries` body, and send you every field that does not fit, in the gap form above.
- Run your Event 001 test file (when there is one) from our app.
- Follow your event order; not ask for changes outside the gap list.

Happy to change any of this. It is only meant to give the 6 apps and the engine one way to talk.
