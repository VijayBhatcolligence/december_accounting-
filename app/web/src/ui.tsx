// Shared parts of every screen: a Tally-like panel with a title, labelled fields, the error line and Ctrl+A to save.
import { cloneElement, isValidElement, useEffect, useId, useState, type ReactElement, type ReactNode } from 'react';
import { ApiError } from './api';

export function Panel({ title, sub, children, onSave, saveLabel = 'Accept (Ctrl+A)', busy }: { title: string; sub?: string; children: ReactNode; onSave?: () => void; saveLabel?: string; busy?: boolean }) {
  useEffect(() => {
    if (!onSave) return;
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey && (e.key === 'a' || e.key === 'A')) {
        e.preventDefault();
        if (!busy) onSave();
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  }, [onSave, busy]);
  return (
    <section className="panel">
      <header className="panel__head">
        <h1>{title}</h1>
        {sub && <span className="panel__sub">{sub}</span>}
      </header>
      <div className="panel__body">{children}</div>
      {onSave && (
        <footer className="panel__foot">
          <button className="btn btn--primary" onClick={onSave} disabled={busy}>{busy ? 'Saving…' : saveLabel}</button>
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
