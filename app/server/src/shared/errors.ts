// One error shape for the whole API: { code, message, field?, side? }. A code is stable and searchable; the message is for people.
// side says which backend part refused (rule: "a failure says which side"): engine = Aryan's engine (Connection A),
// pnc = Shivaprasad's P&C (Connection B), own = our Backend 1.2, app = this server's own check.
export type Side = 'engine' | 'pnc' | 'own' | 'app';

export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public field?: string,
    public side: Side = 'app',
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new AppError('NOT_FOUND', `${what} not found`, 404);
export const forbidden = (message: string) => new AppError('NOT_ALLOWED', message, 403);

/** A screen whose data has no place in the active backend yet: shown, but nothing is saved (Bijay, 9-Dec). */
export const notSaved = (what: string, why: string, side: Side = 'app') => new AppError('NOT_SAVED', `${what} is not saved: ${why}`, 501, undefined, side);
