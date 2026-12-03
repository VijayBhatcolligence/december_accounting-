// Company Creation (Alt+K), Company Features (F11) and GST Details, field for field as in the recorded Tally run
// (03_tally/fields/01_masters_field_map.md §1–3; frames t_0057, t_0083, t_0124). Where each field is stored is the
// server's business; the screen only sends what was typed or picked.
import { useState } from 'react';
import { type Company, get, post } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';

type State = { gst_code: string; display_name: string };
const yesNo = (v: boolean, on: (b: boolean) => void, label?: string) => (
  <select aria-label={label} value={v ? 'yes' : 'no'} onChange={(e) => on(e.target.value === 'yes')}>
    <option value="yes">Yes</option>
    <option value="no">No</option>
  </select>
);

/** Company Creation: every field of Tally's screen. */
export function CompanyScreen({ onDone }: { onDone: () => void }) {
  const s = useSave();
  const states = useLoad(() => get<State[]>('/api/states'));
  const [f, setF] = useState({
    name: '', mailingName: '', address1: '', address2: '', stateGstCode: '29', countryCode: 'IN', pin: '', telephone: '', mobile: '', fax: '', email: '', website: '',
    baseCurrencySymbol: '₹', baseCurrencyCode: 'INR', financialYearFrom: '2026-04-01', booksFrom: '2026-04-01',
  });
  const [mailingTouched, setMailingTouched] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const accept = () =>
    s.save(
      () => post('/api/company', { ...f, mailingName: f.mailingName || f.name, addressLines: [f.address1, f.address2] }),
      () => 'Company created successfully. Enable the features as per your business needs (F11).',
    ).then((r) => r && setTimeout(onDone, 1200));
  return (
    <Panel title="Company Creation" sub="Alt+K > Create" busy={s.busy} onSave={accept}>
      <div className="split">
        <div>
          <Field label="Company Name">
            <input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, mailingName: mailingTouched ? f.mailingName : e.target.value })} />
          </Field>
          <Field label="Mailing Name"><input value={f.mailingName} onChange={(e) => { setMailingTouched(true); set('mailingName')(e); }} /></Field>
          <Field label="Address"><input value={f.address1} onChange={set('address1')} /></Field>
          <Field label="Address line 2"><input value={f.address2} onChange={set('address2')} /></Field>
          <Field label="State">
            <select value={f.stateGstCode} onChange={set('stateGstCode')}>
              {states.data?.map((x) => <option key={x.gst_code} value={x.gst_code}>{x.display_name}</option>)}
            </select>
          </Field>
          <Field label="Country"><select value={f.countryCode} onChange={set('countryCode')}><option value="IN">India</option></select></Field>
          <Field label="Pincode"><input value={f.pin} onChange={set('pin')} maxLength={6} inputMode="numeric" /></Field>
          <Field label="Telephone"><input value={f.telephone} onChange={set('telephone')} /></Field>
          <Field label="Mobile"><input value={f.mobile} onChange={set('mobile')} placeholder="+91" /></Field>
          <Field label="Fax" note="No fax route in P&C yet: leave empty"><input value={f.fax} onChange={set('fax')} /></Field>
          <Field label="E-mail"><input value={f.email} onChange={set('email')} /></Field>
          <Field label="Website"><input value={f.website} onChange={set('website')} /></Field>
          <Field label="Base Currency symbol"><input value={f.baseCurrencySymbol} onChange={set('baseCurrencySymbol')} /></Field>
          <Field label="Formal name"><input value={f.baseCurrencyCode} readOnly /></Field>
        </div>
        <div>
          <Field label="Financial year beginning from"><input type="date" value={f.financialYearFrom} onChange={set('financialYearFrom')} /></Field>
          <Field label="Books beginning from"><input type="date" value={f.booksFrom} onChange={set('booksFrom')} /></Field>
        </div>
      </div>
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}

type Feature = { code: string; section: string; label: string; supported: boolean; enabled: boolean | null };

/** F11 Company Features: every Yes / No of Tally's screen. A feature not built yet can only be No. */
export function FeaturesScreen({ onDone }: { onDone: () => void }) {
  const s = useSave();
  const list = useLoad(() => get<Feature[]>('/api/company/features'));
  const [v, setV] = useState<Record<string, boolean>>({});
  const value = (x: Feature) => v[x.code] ?? x.enabled ?? ['maintain_accounts', 'bill_wise_entry', 'maintain_inventory', 'integrate_accounts_inventory'].includes(x.code);
  const sections = [...new Set(list.data?.map((x) => x.section) ?? [])];
  const accept = () =>
    s.save(
      () => post('/api/company/features', { features: Object.fromEntries((list.data ?? []).map((x) => [x.code, value(x)])) }),
      () => 'Company features saved.',
    ).then((r) => r && setTimeout(onDone, 1000));
  return (
    <Panel title="Company Features" sub="F11 · Show all features" busy={s.busy} onSave={accept}>
      <div className="split">
        {[sections.filter((x) => ['Accounting', 'Inventory'].includes(x)), sections.filter((x) => !['Accounting', 'Inventory'].includes(x))].map((col, i) => (
          <div key={i}>
            {col.map((sec) => (
              <div key={sec}>
                <h2 className="side-title">{sec}</h2>
                {list.data?.filter((x) => x.section === sec).map((x) => (
                  <Field key={x.code} label={x.label} note={x.supported ? undefined : 'not built yet: No'}>
                    {yesNo(value(x), (b) => setV({ ...v, [x.code]: b }))}
                  </Field>
                ))}
              </div>
            ))}
          </div>
        ))}
      </div>
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}

/** GST Details (F11 > Enable GST > Yes): every field of Tally's screen. */
export function GstScreen({ onDone }: { onDone: () => void }) {
  const s = useSave();
  // Tally shows the company's state by name here (frame t_0124), not a placeholder.
  const co = useLoad(() => get<Company | null>('/api/company'));
  const states = useLoad(() => get<State[]>('/api/states'));
  const stateName = states.data?.find((x) => x.gst_code === co.data?.stateGstCode)?.display_name ?? '';
  const [f, setF] = useState({
    gstin: '', registrationType: 'regular', assesseeOfOtherTerritory: false, gstr1Periodicity: 'monthly', gstUsername: '', modeOfFiling: 'Not Applicable',
    einvoiceApplicable: false, ewayBillApplicable: true, ewayBillFrom: '2026-04-01', ewayBillIntrastate: true,
  });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const accept = () =>
    s.save(
      () => post('/api/company/gst', { ...f, ewayBillFrom: f.ewayBillApplicable ? f.ewayBillFrom : undefined, ewayBillIntrastate: f.ewayBillApplicable ? f.ewayBillIntrastate : undefined }),
      () => 'GST registration saved. The GSTIN is now the branch every voucher is kept under.',
    ).then((r) => r && setTimeout(onDone, 1200));
  return (
    <Panel title="GST Details" sub="GST Registration · F11 > Enable GST" busy={s.busy} onSave={accept}>
      <Field label="Registration status"><input value="Active" readOnly /></Field>
      <div className="split">
        <div>
          <h2 className="side-title">GST Registration Details</h2>
          <Field label="State" note="the company's state"><input value={stateName} readOnly /></Field>
          <Field label="Registration type">
            <select value={f.registrationType} onChange={set('registrationType')}><option value="regular">Regular</option><option value="composition">Composition</option><option value="regular_sez">Regular - SEZ</option></select>
          </Field>
          <Field label="Assessee of Other Territory">{yesNo(f.assesseeOfOtherTerritory, (b) => setF({ ...f, assesseeOfOtherTerritory: b }))}</Field>
          <Field label="GSTIN/UIN"><input autoFocus value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} /></Field>
          <Field label="Periodicity of GSTR-1">
            <select value={f.gstr1Periodicity} onChange={set('gstr1Periodicity')}><option value="monthly">Monthly</option><option value="quarterly">Quarterly</option></select>
          </Field>
          <h2 className="side-title">Connected GST Details</h2>
          <Field label="GST Username"><input value={f.gstUsername} onChange={set('gstUsername')} /></Field>
          <Field label="Mode of Filing"><select value={f.modeOfFiling} onChange={set('modeOfFiling')}><option>Not Applicable</option></select></Field>
          <h2 className="side-title">e-Invoice Details</h2>
          <Field label="e-Invoicing applicable">{yesNo(f.einvoiceApplicable, (b) => setF({ ...f, einvoiceApplicable: b }))}</Field>
        </div>
        <div>
          <h2 className="side-title">e-Way Bill Details</h2>
          <Field label="e-Way Bill applicable">{yesNo(f.ewayBillApplicable, (b) => setF({ ...f, ewayBillApplicable: b }))}</Field>
          {f.ewayBillApplicable && (
            <>
              <Field label="Applicable from"><input type="date" value={f.ewayBillFrom} onChange={set('ewayBillFrom')} /></Field>
              <Field label="Applicable for intrastate">{yesNo(f.ewayBillIntrastate, (b) => setF({ ...f, ewayBillIntrastate: b }))}</Field>
            </>
          )}
        </div>
      </div>
      <Field label="Create another GST Registration for the Company"><input value="No" readOnly /></Field>
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}
