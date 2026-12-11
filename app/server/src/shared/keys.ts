// Stable keys (S3, fix list 2): the same business fact always gets the same key, so a retry never makes a second record.
// A name-based UUID (RFC 4122 version 5: SHA-1 of a fixed namespace + the parts), never random.
import { createHash } from 'node:crypto';

const NAMESPACE = 'tally_maker:2026-12-11'; // fixed for ever: changing it would change every key

export function stableKey(...parts: (string | number)[]): string {
  const h = createHash('sha1').update(`${NAMESPACE}|${parts.join('|')}`).digest();
  h[6] = (h[6] & 0x0f) | 0x50; // version 5
  h[8] = (h[8] & 0x3f) | 0x80; // RFC 4122 variant
  const x = h.subarray(0, 16).toString('hex');
  return `${x.slice(0, 8)}-${x.slice(8, 12)}-${x.slice(12, 16)}-${x.slice(16, 20)}-${x.slice(20, 32)}`;
}
