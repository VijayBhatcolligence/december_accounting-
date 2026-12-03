// One error shape for the whole API: { code, message, field? }. A code is stable and searchable; the message is for people.
export class AppError extends Error {
  constructor(
    public code: string,
    message: string,
    public status = 400,
    public field?: string,
  ) {
    super(message);
  }
}

export const notFound = (what: string) => new AppError('NOT_FOUND', `${what} not found`, 404);
export const forbidden = (message: string) => new AppError('NOT_ALLOWED', message, 403);

/** A refusal from the database (CHECK, foreign key, trigger) → its code and words. Trigger messages start with the code. */
export function fromDatabase(e: unknown): AppError | null {
  const err = e as { code?: string; message?: string; constraint?: string; detail?: string };
  if (!err?.code || typeof err.code !== 'string' || err.code.length !== 5) return null;
  const m = err.message?.match(/^([A-Z][A-Z_]+): (.*)$/s);
  if (m) return new AppError(m[1], m[2], 409);
  if (err.code === '23505') return new AppError('ALREADY_EXISTS', `Already exists (${err.constraint ?? 'unique key'}): ${err.detail ?? ''}`.trim(), 409);
  if (err.code === '23503') return new AppError('REFERENCE_MISSING', `Refers to something that does not exist (${err.constraint ?? ''})`, 409);
  if (err.code === '23514' || err.code === '23P01') return new AppError('REFUSED_BY_DATABASE', `${err.constraint ?? 'a database rule'}: ${err.message}`, 409);
  return null;
}
