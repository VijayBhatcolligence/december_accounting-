// "What this screen sends": shown at the bottom of each Event 001 screen, live as the user types (Bijay, 7-Dec-2026:
// the other apps show, per screen, the JSON that goes to the backend). Split as in deliverables/aryan, /shivaprasad and
// /decision (event-001): to the Accounting Engine, to Parties and Contacts, and what stays with our app. The keys are our
// draft mapping; Aryan and Shivaprasad are correcting it. Not Tally's: Tally has no such panel.
type Block = { to: 'engine' | 'pnc' | 'ours'; title: string; json: unknown };

const LABEL = { engine: 'Accounting Engine (Aryan)', pnc: 'Parties and Contacts (Shivaprasad)', ours: 'Not saved anywhere yet (no place in the engine or P&C)' };

export function SendsPanel({ blocks, note }: { blocks: Block[]; note?: string }) {
  const shown = blocks.filter((b) => b.json && (typeof b.json !== 'object' || Object.keys(b.json as object).length));
  if (!shown.length) return null;
  return (
    <section className="sends">
      <h2 className="side-title">What this screen sends <span className="muted">· live · mapping in progress (our best sorting, being corrected)</span></h2>
      {note && <p className="muted sends__note">{note}</p>}
      <div className="sends__grid">
        {shown.map((b, i) => (
          <div key={i} className={`sends__block sends__block--${b.to}`}>
            <div className="sends__to">{LABEL[b.to]} · {b.title}</div>
            <pre className="engine-entry">{JSON.stringify(b.json, null, 2)}</pre>
          </div>
        ))}
      </div>
    </section>
  );
}

/** Empty strings and undefined are left out, so the JSON shows only what was typed or picked. */
export function compact<T extends Record<string, unknown>>(o: T): Partial<T> {
  return Object.fromEntries(
    Object.entries(o)
      .map(([k, v]) => [k, v && typeof v === 'object' && !Array.isArray(v) ? compact(v as Record<string, unknown>) : v])
      .filter(([, v]) => v !== '' && v !== undefined && !(v && typeof v === 'object' && !Array.isArray(v) && !Object.keys(v as object).length) && !(Array.isArray(v) && !v.filter(Boolean).length)),
  ) as Partial<T>;
}
