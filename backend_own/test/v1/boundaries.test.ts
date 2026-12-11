// Bounded contexts (brief v3 §2, task #24): a context's code touches only its own schema in SQL. Others are reached
// through their service. Shared reference data (fin.gst_state_code) is allowed. The use cases hold no SQL at all.
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';

const ROOT = join(__dirname, '../../src/contexts');
const OWN: Record<string, string[]> = {
  core: ['core'], rp: ['rp'], gst: ['gst'], inventory: ['inv'], sales: ['sales'], pnc: ['pc'], tally: ['tally'], app: [],
};
const SCHEMAS = ['core', 'rp', 'gst', 'inv', 'sales', 'pc', 'tally', 'fin'];
const REFERENCE = ['fin.gst_state_code'];

function sqlRefs(src: string) {
  const strings = src.match(/`[^`]*`/g) ?? [];
  const refs = new Set<string>();
  for (const s of strings) for (const m of s.matchAll(/\b(core|rp|gst|inv|sales|pc|tally|fin)\.([a-z_]+)\b/g)) refs.add(`${m[1]}.${m[2]}`);
  return [...refs];
}

describe('each context writes and reads only its own schema in SQL', () => {
  for (const ctx of Object.keys(OWN)) {
    it(`${ctx}`, () => {
      const files = readdirSync(join(ROOT, ctx)).filter((f) => f.endsWith('.ts'));
      expect(files.length).toBeGreaterThan(0);
      const foreign: string[] = [];
      for (const f of files) {
        for (const r of sqlRefs(readFileSync(join(ROOT, ctx, f), 'utf8'))) {
          const schema = r.split('.')[0];
          if (SCHEMAS.includes(schema) && !OWN[ctx].includes(schema) && !REFERENCE.includes(r)) foreign.push(`${f}: ${r}`);
        }
      }
      expect(foreign).toEqual([]);
    });
  }
});
