// Small helpers every module's routes use: run a command in one transaction, know who is acting, read input with zod.
import type { FastifyRequest } from 'fastify';
import { z, type ZodTypeAny } from 'zod';
import { APPROVALS } from '../config';
import { tx, type Tx } from '../db/pool';
import { userOf, type User } from '../modules/company/company.service';
import { AppError } from './errors';

export const run = <T>(fn: (c: Tx) => Promise<T>) => tx(fn);

export async function asUser<T>(req: FastifyRequest, fn: (c: Tx, user: User) => Promise<T>) {
  // Approvals off (Tally's way): one user, the Accounts Executive, whatever the browser remembers; the system approves.
  const code = APPROVALS ? (req.headers['x-user'] as string | undefined) : 'ae';
  return tx(async (c) => fn(c, await userOf(c, code)));
}

/** Parse the body (or query) with a zod schema; a refusal names the field, like every other refusal. */
export function parse<S extends ZodTypeAny>(schema: S, data: unknown): z.infer<S> {
  const r = schema.safeParse(data);
  if (!r.success) {
    const i = r.error.issues[0];
    throw new AppError('INPUT_NOT_VALID', `${i.path.join('.') || 'input'}: ${i.message}`, 400, i.path.join('.'));
  }
  return r.data;
}

export const isoDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'a date like 2026-11-02');
export { z };
