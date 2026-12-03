// Money is rupees with two decimals. All arithmetic goes through paise (integers) so 0.1 + 0.2 never drifts.
export const toPaise = (rupees: number) => Math.round(rupees * 100);
export const fromPaise = (paise: number) => paise / 100;
export const r2 = (rupees: number) => fromPaise(toPaise(rupees));
export const sum = (xs: number[]) => fromPaise(xs.reduce((t, x) => t + toPaise(x), 0));

/** dd-Mon-yyyy, as everywhere in our docs. */
export function showDate(iso: string) {
  const [y, m, d] = iso.split('-');
  return `${d}-${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][Number(m) - 1]}-${y}`;
}

export function addDays(iso: string, days: number) {
  const t = new Date(`${iso}T00:00:00Z`);
  t.setUTCDate(t.getUTCDate() + days);
  return t.toISOString().slice(0, 10);
}
