// Which event's screens the app shows (07-Dec-2026, Bijay: restrict the screens to Event 001).
// The contract is deliverables/decision/event-001/: every field our screens show is listed there with its owner
// (engine, P&C, our app). Screens built early for later events stay in the code; they come back by setting
// SCOPE to 'all' (for example for the full sales-flow demo), or when their event gets its own contract.
export const SCOPE: 'event-001' | 'all' = 'event-001';
export const EVENT_001 = SCOPE === 'event-001';

/** Shown only outside Event 001: the other vouchers, Optional, alteration and cancellation, and the extra reports. */
export const LATER = !EVENT_001;
