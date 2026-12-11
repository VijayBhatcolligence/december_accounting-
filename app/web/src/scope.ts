// Which event's screens the app shows (07-Dec-2026, Bijay: restrict the screens to Event 001).
// The contract is deliverables/decision/event-001/: every field our screens show is listed there with its owner
// (engine, P&C, our app). Screens built early for later events stay in the code; they come back by setting
// SCOPE to 'all' (for example for the full sales-flow demo), or when their event gets its own contract.
export const SCOPE: 'event-001' | 'all' = 'event-001';
export const EVENT_001 = SCOPE === 'event-001';

/** Shown only outside Event 001: the other vouchers, Optional, alteration and cancellation, and the extra reports. */
export const LATER = !EVENT_001;

/** Event 001 variants run in TallyPrime on 9-Dec-2026 (deliverables/aryan/event-001/variants/): the same credit sale of goods,
 *  made against a Sales Order (001b: Ctrl+F8, "Order No." in the invoice's item allocation) or against a Delivery Note
 *  (001c: Alt+F8, "Delivery Note No(s)" in the invoice's Dispatch Details). Only these two vouchers and these two picks come back;
 *  the other later vouchers stay hidden. */
export const VARIANTS_001 = EVENT_001;

/** Tally's "Accept ? Yes or No" box after Ctrl+A (S2 video frame t_0734; in UAT Valves unverified: check V-04) and its
 *  "Quit ? Yes or No" box on Esc from a typed voucher (seen on a blank receipt, t_1236; on a filled Sales voucher: V-05).
 *  Both are built (ui.tsx YesNo) and stay off until the analyst's screen checks answer V-04 and V-05 (task #25). */
export const ACCEPT_BOX = false;
export const QUIT_BOX = false;
