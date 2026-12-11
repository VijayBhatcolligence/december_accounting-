// Shared parts of every screen: a Tally-like panel with a title, labelled fields, the error line and Ctrl+A to save.
import { cloneElement, isValidElement, useEffect, useId, useRef, useState, type KeyboardEvent as KeyEvent, type ReactElement, type ReactNode } from 'react';
import { ApiError, type FieldMarks } from './api';
import { ACCEPT_BOX } from './scope';

/** Tally's keyboard: Enter accepts a field and moves to the next one (inputs and lists, in screen order, skipping read-only
 *  and folded parts). A screen that needs its own Enter (the item lines) handles it first and stops it. */
export function nextField(from: HTMLElement, step = 1) {
  const root = from.closest('.popup') ?? from.closest('.panel'); // inside a pop-up, Enter stays in the pop-up
  if (!root) return;
  const all = [...root.querySelectorAll<HTMLElement>('input, select, textarea')].filter((el) => {
    const f = el as HTMLInputElement;
    return !f.disabled && !f.readOnly && f.type !== 'hidden' && el.offsetParent !== null && !el.closest('details:not([open])');
  });
  const next = all[all.indexOf(from) + step];
  if (next) { next.focus(); if (next instanceof HTMLInputElement && next.type !== 'date') next.select(); }
}
function enterMovesOn(e: KeyEvent) {
  const t = e.target as HTMLElement;
  if (e.defaultPrevented || e.key !== 'Enter' || e.ctrlKey || e.altKey || e.metaKey || !t.matches('input, select')) return;
  e.preventDefault();
  nextField(t, e.shiftKey ? -1 : 1); // Shift+Enter goes back one field
}

export function Panel({ title, sub, tag, children, onSave, saveLabel = 'Accept (Ctrl+A)', busy, askAccept }: { title: string; sub?: string; tag?: ReactNode; children: ReactNode; onSave?: () => void; saveLabel?: string; busy?: boolean; askAccept?: boolean }) {
  // Tally asks "Accept ?" before saving a voucher (askAccept); off until V-04 is answered (scope.ts ACCEPT_BOX)
  const [asking, setAsking] = useState(false);
  const save = () => (askAccept && ACCEPT_BOX ? setAsking(true) : onSave?.());
  useEffect(() => {
    if (!onSave) return;
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        if (popupOpen()) return; // Ctrl+A accepts the open pop-up, not the screen under it
        if (!busy) save();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <section className="panel" onKeyDown={enterMovesOn}>
      <header className="panel__head">
        <h1>{title}</h1>
        {tag}
        {sub && <span className="panel__sub">{sub}</span>}
      </header>
      <div className="panel__body">{children}</div>
      {asking && <YesNo question="Accept ?" onYes={() => (setAsking(false), onSave?.())} onNo={() => setAsking(false)} />}
      {onSave && (
        <footer className="panel__foot">
          <button className="btn btn--primary" onClick={save} disabled={busy}>{busy ? 'Saving…' : saveLabel}</button>
          <span className="hint"><kbd>Esc</kbd><span className="sr">: </span>back</span>
        </footer>
      )}
    </section>
  );
}

/** A label and its input, linked by id (so a screen reader, and a test, finds the input by its label alone). */
export function Field({ label, children, note }: { label: string; children: ReactNode; note?: string }) {
  const id = useId();
  const input = isValidElement(children) ? cloneElement(children as ReactElement<{ id?: string }>, { id }) : children;
  return (
    <div className="field">
      <label className="field__label" htmlFor={id}>{label}</label>
      <span className="field__input">{input}</span>
      {note && <span className="field__note">{note}</span>}
    </div>
  );
}

export function Problem({ error }: { error: unknown }) {
  if (!error) return null;
  const e = error as ApiError;
  return (
    <p className="problem" role="alert">
      <b>{e.code ?? 'Error'}</b> {e.message}
    </p>
  );
}

/** A screen, or part of one, whose data has no place in the engine or P&C yet: shown as Tally has it, nothing saved. */
export function NotSaved({ children }: { children: ReactNode }) {
  return <p className="not-saved" role="note"><b>Not saved</b> {children}</p>;
}

export function Done({ children }: { children: ReactNode }) {
  return <p className="done" role="status">{children}</p>;
}

/** Load once, and again when asked. */
export function useLoad<T>(fn: () => Promise<T>, deps: unknown[] = []) {
  const [data, setData] = useState<T | null>(null);
  const [error, setError] = useState<unknown>(null);
  const [n, setN] = useState(0);
  const [loaded, setLoaded] = useState(false); // false until the first answer: tells "nothing yet" from "nothing"
  useEffect(() => {
    let live = true;
    fn().then((d) => live && (setData(d), setError(null), setLoaded(true))).catch((e) => live && setError(e));
    return () => {
      live = false;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [...deps, n]);
  return { data, error, loaded, reload: () => setN((x) => x + 1) };
}

/** Run a save: busy while it runs, the server's refusal shown as it came. */
export function useSave() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  const [ok, setOk] = useState<string | null>(null);
  async function save<T>(fn: () => Promise<T>, done: (r: T) => string) {
    setBusy(true);
    setError(null);
    setOk(null);
    try {
      const r = await fn();
      setOk(done(r));
      return r;
    } catch (e) {
      setError(e);
      return null;
    } finally {
      setBusy(false);
    }
  }
  return { busy, error, ok, save };
}

// ---------------------------------------------------------------- Pop-ups (lesson L-03)
// Tally opens each sub-screen (Dispatch, Party Details, Bill-wise, Additional Details …) as a box over the voucher, at a set
// moment. Inside it Enter moves from field to field (Enter on the last one accepts), Ctrl+A accepts, Esc goes back. After it
// closes, the voucher shows one summary line for it. Values stay in the screen's own state: a pop-up adds no field.

/** True while a pop-up is open: the screen's own keys (Esc back, Ctrl+A save, F-keys) wait until it closes. */
export const popupOpen = () => typeof document !== 'undefined' && !!document.querySelector('.popup');

const focusables = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('input, select, textarea, button')].filter((el) => {
    const f = el as HTMLInputElement;
    return !f.disabled && f.type !== 'hidden' && el.offsetParent !== null;
  });
const fieldsOf = (root: HTMLElement) =>
  [...root.querySelectorAll<HTMLElement>('.popup__body input, .popup__body select, .popup__body textarea')].filter((el) => {
    const f = el as HTMLInputElement;
    return !f.disabled && !f.readOnly && f.type !== 'hidden' && el.offsetParent !== null;
  });

export function Popup({ title, screen, onAccept, onBack, children, accept = 'Accept', wide }: {
  title: string; screen?: string; onAccept: () => void; onBack: () => void; children: ReactNode; accept?: string; wide?: boolean;
}) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const box = ref.current;
    if (!box || box.contains(document.activeElement)) return; // a child already took the focus (autoFocus)
    const first = fieldsOf(box)[0] ?? box.querySelector<HTMLElement>('.popup__body button:not(:disabled)');
    (first ?? box).focus();
    if (first instanceof HTMLInputElement && first.type !== 'date') first.select();
  }, []);
  const key = (e: KeyEvent<HTMLDivElement>) => {
    const box = ref.current!;
    const t = e.target as HTMLElement;
    const stop = () => (e.preventDefault(), e.stopPropagation());
    if (e.key === 'Escape') return (stop(), onBack());
    if (e.ctrlKey && (e.key === 'a' || e.key === 'A')) return (stop(), onAccept());
    if (e.key === 'Tab') { // the focus stays in the box
      const all = focusables(box);
      const i = all.indexOf(t);
      if (e.shiftKey && i <= 0) return (stop(), all[all.length - 1]?.focus());
      if (!e.shiftKey && i === all.length - 1) return (stop(), all[0]?.focus());
      return;
    }
    if (e.key !== 'Enter' || e.ctrlKey || e.altKey || e.metaKey || e.defaultPrevented) return;
    if (t === box) return (stop(), onAccept()); // a read-only box: Enter accepts it
    if (!t.matches('input, select, textarea')) return; // a button: Enter clicks it
    stop();
    const fields = fieldsOf(box);
    const i = fields.indexOf(t);
    const next = fields[i + (e.shiftKey ? -1 : 1)];
    if (!e.shiftKey && !next) return onAccept(); // Enter past the last field accepts, as in Tally
    if (next) { next.focus(); if (next instanceof HTMLInputElement && next.type !== 'date') next.select(); }
  };
  return (
    <div className="popup-backdrop" onMouseDown={(e) => e.target === e.currentTarget && e.preventDefault()}>
      <div ref={ref} className={`popup${wide ? ' popup--wide' : ''}`} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1} onKeyDown={key}>
        {screen && <div className="popup__screen">{screen}</div>}
        <h2 className="popup__title">{title}</h2>
        <div className="popup__body">{children}</div>
        <footer className="popup__foot">
          <button className="btn btn--primary" onClick={onAccept}><kbd>Ctrl+A</kbd><span className="sr">: </span>{accept}</button>
          <button className="btn" onClick={onBack}><kbd>Esc</kbd><span className="sr">: </span>Back</button>
        </footer>
      </div>
    </div>
  );
}

/** A Tally list inside a pop-up ("List of Modes/Usages", "List of More Details"): arrows move, Enter picks. */
export function PickList({ title, items, current }: { title: string; items: { label: string; onPick?: () => void; why?: string }[]; current?: string }) {
  const move = (e: KeyEvent<HTMLUListElement>) => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    e.preventDefault();
    const all = [...e.currentTarget.querySelectorAll<HTMLButtonElement>('button:not(:disabled)')];
    const i = all.indexOf(document.activeElement as HTMLButtonElement);
    all[(i + (e.key === 'ArrowDown' ? 1 : all.length - 1)) % all.length]?.focus();
  };
  return (
    <div className="picklist">
      <div className="picklist__title">{title}</div>
      <ul className="menu" onKeyDown={move}>
        {items.map((it) => (
          <li key={it.label}>
            <button className="menu__item popup__pick" disabled={!it.onPick} autoFocus={it.label === current} onClick={it.onPick}>
              {it.label}{it.why && <span className="menu__why">{it.why}</span>}
            </button>
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One line on the voucher for a closed pop-up: its name (opens it again) and what was given. */
export function SummaryLine({ label, children, onOpen, marks }: { label: string; children: ReactNode; onOpen?: () => void; marks?: ReactNode }) {
  return (
    <p className="summary-line">
      {onOpen ? <button className="summary-line__open" onClick={onOpen}>{label}</button> : <b>{label}</b>}
      <span className="summary-line__text">{children}</span>
      {marks}
    </p>
  );
}

/** Tally's "Accept ?" and "Quit ?" boxes: Yes or No. Y or Enter = Yes; N or Esc = No. */
export function YesNo({ question, onYes, onNo }: { question: string; onYes: () => void; onNo: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => ref.current?.focus(), []);
  const key = (e: KeyEvent<HTMLDivElement>) => {
    const k = e.key.toLowerCase();
    if (k === 'y' || k === 'enter') (e.preventDefault(), e.stopPropagation(), onYes());
    else if (k === 'n' || k === 'escape') (e.preventDefault(), e.stopPropagation(), onNo());
  };
  return (
    <div className="popup-backdrop">
      <div ref={ref} className="popup popup--yesno" role="alertdialog" aria-label={question} tabIndex={-1} onKeyDown={key}>
        <p className="yesno__q">{question}</p>
        <p className="yesno__a"><button className="btn btn--primary" onClick={onYes}>Yes</button> or <button className="btn" onClick={onNo}>No</button></p>
      </div>
    </div>
  );
}

// A voucher with something typed tells the shell, so the "Quit ?" box (when switched on, scope.ts QUIT_BOX) can ask first.
let dirty = false;
export const setDirty = (d: boolean) => { dirty = d; };
export const isDirty = () => dirty;

/** "parked" / "Not saved" / "missing" chips for a part of the screen, from the active backend's answer only (never a list
 *  kept here). match: the field names (or their prefix) of that part, as the answer writes them. Today's server sends no
 *  marks, so nothing shows: waits task #22 (screen_api.md) and S8. */
export function Marks({ marks, match }: { marks?: FieldMarks | null; match: string[] }) {
  if (!marks) return null;
  const hit = (list?: string[]) => (list ?? []).filter((f) => match.some((m) => f.startsWith(m)));
  const parked = hit(marks.parked), notSaved = hit(marks.notSaved), missing = hit(marks.missing);
  if (!parked.length && !notSaved.length && !missing.length) return null;
  return (
    <span className="marks">
      {!!parked.length && <span className="chip chip--parked" title={parked.join(' · ')}>parked</span>}
      {!!notSaved.length && <span className="chip chip--notsaved" title={notSaved.join(' · ')}>Not saved</span>}
      {!!missing.length && <span className="chip chip--wait" title={missing.join(' · ')}>missing</span>}
    </span>
  );
}
