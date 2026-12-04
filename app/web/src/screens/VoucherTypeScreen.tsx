// Alter > Voucher Type > Sales: the numbering fields and "Set/Alter additional numbering details", as TallyPrime shows them
// (Event 001 screenshots setup_10a and setup_10b). The server builds every voucher number from these.
import { useEffect, useState } from 'react';
import { get, post, showDate } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';

type Restart = { applicableFrom: string; startingNumber: number; periodicity: 'daily' | 'weekly' | 'monthly' | 'yearly' | 'never' };
type Text = { applicableFrom: string; particulars: string };
interface Numbering {
  code: string; name: string; method: string; behaviour: string; showUnusedNumbers: boolean; preventDuplicates: boolean; startingNumber: number; width: number; prefillWithZero: boolean;
  restart: Restart[]; prefix: Text[]; suffix: Text[];
}

const METHODS: [string, string][] = [['automatic', 'Automatic'], ['automatic_manual_override', 'Automatic (Manual Override)'], ['manual', 'Manual'], ['multi_user_auto', 'Multi-user Auto'], ['none', 'None']];
const PERIODS: Restart['periodicity'][] = ['daily', 'monthly', 'never', 'weekly', 'yearly'];
const cap = (s: string) => s[0].toUpperCase() + s.slice(1);

/** The number Tally would give next, from the fields on this screen (shown, not saved). */
function sample(n: Numbering, date: string, no: number) {
  const inForce = <T extends { applicableFrom: string }>(xs: T[]) => [...xs].filter((x) => x.applicableFrom <= date).sort((a, b) => b.applicableFrom.localeCompare(a.applicableFrom))[0];
  const digits = n.prefillWithZero ? String(no).padStart(n.width, '0') : String(no);
  return `${inForce(n.prefix)?.particulars ?? ''}${digits}${inForce(n.suffix)?.particulars ?? ''}`;
}

export function VoucherTypeScreen({ code = 'SALES' }: { code?: string }) {
  const loaded = useLoad(() => get<Numbering>(`/api/voucher-types/${code}/numbering`), [code]);
  const s = useSave();
  const [n, setN] = useState<Numbering | null>(null);
  useEffect(() => { if (loaded.data) setN(loaded.data); }, [loaded.data]);
  if (!n) return <Panel title="Voucher Type Alteration"><Problem error={loaded.error} /></Panel>;

  const set = <K extends keyof Numbering>(k: K, v: Numbering[K]) => setN({ ...n, [k]: v });
  const firstNo = n.restart.length ? [...n.restart].sort((a, b) => a.applicableFrom.localeCompare(b.applicableFrom))[0].startingNumber : n.startingNumber;
  const from = n.restart[0]?.applicableFrom ?? n.prefix[0]?.applicableFrom ?? new Date().toISOString().slice(0, 10);
  const save = () =>
    s.save(() => post<Numbering>(`/api/voucher-types/${code}/numbering`, {
      method: n.method, behaviour: n.behaviour, showUnusedNumbers: n.showUnusedNumbers, preventDuplicates: n.preventDuplicates, startingNumber: Number(n.startingNumber), width: Number(n.width),
      prefillWithZero: n.prefillWithZero, restart: n.restart.map((r) => ({ ...r, startingNumber: Number(r.startingNumber) })), prefix: n.prefix, suffix: n.suffix,
    }), () => `Saved ${n.name}: the next voucher is numbered by these settings.`).then((r) => r && setN(r));

  const textList = (k: 'prefix' | 'suffix', label: string) => (
    <fieldset className="subscreen subscreen--wide">
      <legend>{label} Details</legend>
      <table className="list">
        <thead><tr><th>Applicable From</th><th>Particulars</th><th></th></tr></thead>
        <tbody>
          {n[k].map((r, i) => (
            <tr key={i}>
              <td><input type="date" aria-label={`${label} applicable from`} value={r.applicableFrom} onChange={(e) => set(k, n[k].map((x, j) => (j === i ? { ...x, applicableFrom: e.target.value } : x)))} /></td>
              <td><input aria-label={`${label} particulars`} value={r.particulars} onChange={(e) => set(k, n[k].map((x, j) => (j === i ? { ...x, particulars: e.target.value } : x)))} placeholder={k === 'prefix' ? 'SI/26-27/' : ''} /></td>
              <td><button className="btn" onClick={() => set(k, n[k].filter((_, j) => j !== i))}>Remove</button></td>
            </tr>
          ))}
        </tbody>
      </table>
      <button className="btn" onClick={() => set(k, [...n[k], { applicableFrom: from, particulars: '' }])}>+ {label} line</button>
    </fieldset>
  );

  return (
    <Panel title="Voucher Type Alteration" sub={`${n.name} · numbering`} onSave={save} busy={s.busy}>
      <div className="voucher-head">
        <Field label="Name"><input value={n.name} readOnly /></Field>
        <Field label="Method of Voucher Numbering">
          <select value={n.method} onChange={(e) => set('method', e.target.value)}>{METHODS.map(([v, l]) => <option key={v} value={v}>{l}</option>)}</select>
        </Field>
        {(n.method === 'automatic_manual_override' || n.method === 'manual') && (
          <Field label="Prevent creating duplicate Voucher Nos" note="As Tally: shown for Automatic (Manual Override) and Manual; default No">
            <select value={n.preventDuplicates ? 'yes' : 'no'} onChange={(e) => set('preventDuplicates', e.target.value === 'yes')}><option value="no">No</option><option value="yes">Yes</option></select>
          </Field>
        )}
        <Field label="Numbering behaviour on insertion/deletion">
          <select value={n.behaviour} onChange={(e) => set('behaviour', e.target.value)}><option value="retain_original">Retain Original Voucher No.</option><option value="renumber">Renumber Vouchers</option></select>
        </Field>
        <Field label="Show unused vch nos. in transactions for Retain Original Voucher No. behaviour">
          <select value={n.showUnusedNumbers ? 'yes' : 'no'} onChange={(e) => set('showUnusedNumbers', e.target.value === 'yes')}><option value="yes">Yes</option><option value="no">No</option></select>
        </Field>
      </div>
      <div className="subscreens">
        <fieldset className="subscreen">
          <legend>Set/Alter additional numbering details</legend>
          <Field label="Starting Number"><input inputMode="numeric" value={n.startingNumber} onChange={(e) => set('startingNumber', Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field>
          <Field label="Width of Numerical Part"><input inputMode="numeric" value={n.width} onChange={(e) => set('width', Number(e.target.value.replace(/\D/g, '')) || 0)} /></Field>
          <Field label="Prefill with zero"><select value={n.prefillWithZero ? 'yes' : 'no'} onChange={(e) => set('prefillWithZero', e.target.value === 'yes')}><option value="no">No</option><option value="yes">Yes</option></select></Field>
        </fieldset>
        <fieldset className="subscreen subscreen--wide">
          <legend>Restart Numbering</legend>
          <table className="list">
            <thead><tr><th>Applicable From</th><th>Starting Number</th><th>Periodicity</th><th></th></tr></thead>
            <tbody>
              {n.restart.map((r, i) => (
                <tr key={i}>
                  <td><input type="date" aria-label="Restart applicable from" value={r.applicableFrom} onChange={(e) => set('restart', n.restart.map((x, j) => (j === i ? { ...x, applicableFrom: e.target.value } : x)))} /></td>
                  <td><input aria-label="Restart starting number" inputMode="numeric" value={r.startingNumber} onChange={(e) => set('restart', n.restart.map((x, j) => (j === i ? { ...x, startingNumber: Number(e.target.value.replace(/\D/g, '')) || 0 } : x)))} /></td>
                  <td><select aria-label="Periodicity" value={r.periodicity} onChange={(e) => set('restart', n.restart.map((x, j) => (j === i ? { ...x, periodicity: e.target.value as Restart['periodicity'] } : x)))}>{PERIODS.map((p) => <option key={p} value={p}>{cap(p)}</option>)}</select></td>
                  <td><button className="btn" onClick={() => set('restart', n.restart.filter((_, j) => j !== i))}>Remove</button></td>
                </tr>
              ))}
            </tbody>
          </table>
          <button className="btn" onClick={() => set('restart', [...n.restart, { applicableFrom: from, startingNumber: n.startingNumber || 1, periodicity: 'yearly' }])}>+ Restart line</button>
        </fieldset>
        {textList('prefix', 'Prefix')}
        {textList('suffix', 'Suffix')}
      </div>
      <p className="muted">First number from {showDate(from)} with these settings: <strong>{sample(n, from, firstNo)}</strong></p>
      <Problem error={s.error ?? loaded.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}
