// Company Creation (Alt+K), Company Features (F11) and GST Details, field for field as in the recorded Tally run
// (03_tally/fields/01_masters_field_map.md §1–3; frames t_0057, t_0083, t_0124). Where each field is stored is the
// server's business; the screen only sends what was typed or picked.
import { useEffect, useState } from 'react';
import { type Company, currentCompanyDb, get, post, put, setCompanyDb } from '../api';
import { Done, Field, NotSaved, Panel, Problem, useLoad, useSave } from '../ui';
import { compact, SendsPanel } from './sends';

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
    name: '', mailingName: '', address1: '', address2: '', stateGstCode: '', countryCode: 'IN', pin: '', telephone: '', mobile: '', fax: '', email: '', website: '',
    baseCurrencySymbol: '₹', baseCurrencyCode: 'INR', financialYearFrom: '2026-04-01', booksFrom: '2026-04-01',
  });
  const [mailingTouched, setMailingTouched] = useState(false);
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  // Alt+K > Create: every company gets its own books (its own database on the server, as Tally's own data folder).
  // If the company is refused, the company that was open stays open.
  const accept = () =>
    s.save(
      async () => {
        const before = currentCompanyDb();
        setCompanyDb((await post<{ database: string }>('/api/companies/new')).database);
        try {
          return await post('/api/company', { ...f, mailingName: f.mailingName || f.name, addressLines: [f.address1, f.address2] });
        } catch (e) {
          setCompanyDb(before);
          throw e;
        }
      },
      () => 'Company created successfully. Enable the features as per your business needs (F11).',
    ).then((r) => r && setTimeout(onDone, 1200));
  return (
    <Panel title="Company Creation" sub="Alt+K > Create" busy={s.busy} onSave={accept}>
      <NotSaved>P&amp;C has no route to create a company (E12: who creates companies for apps that are not HR is with the team lead). UAT Valves already exists: pick it with F3.</NotSaved>
      <div className="split">
        <div>
          <Field label="Company Name">
            <input autoFocus value={f.name} onChange={(e) => setF({ ...f, name: e.target.value, mailingName: mailingTouched ? f.mailingName : e.target.value })} />
          </Field>
          <Field label="Mailing Name"><input value={f.mailingName} onChange={(e) => { setMailingTouched(true); set('mailingName')(e); }} /></Field>
          <Field label="Address"><input value={f.address1} onChange={set('address1')} /></Field>
          <Field label={'\u00a0'}><input aria-label="Address, second line" value={f.address2} onChange={set('address2')} /></Field>
          <Field label="State">
            <select value={f.stateGstCode} onChange={set('stateGstCode')}>
              <option value="">Not Applicable</option>
              {states.data?.map((x) => <option key={x.gst_code} value={x.gst_code}>{x.display_name}</option>)}
            </select>
          </Field>
          <Field label="Country"><select value={f.countryCode} onChange={set('countryCode')}><option value="IN">India</option></select></Field>
          <Field label="Pincode"><input value={f.pin} onChange={set('pin')} maxLength={6} inputMode="numeric" /></Field>
          {/* Telephone … Website: on Tally's screen (setup_01), empty in Event 001. Their owner is P&C (contact_point),
              which is not in the engine's P&C slice yet, and P&C has no fax route: shown empty and locked, as the
              contract says (deliverables/decision/event-001, S1 "next part"). */}
          {['Telephone', 'Mobile', 'Fax', 'E-mail', 'Website'].map((l) => (
            <Field key={l} label={l} note={l === 'Telephone' ? 'next part' : undefined}><input value={l === 'Mobile' ? '+91' : ''} readOnly /></Field>
          ))}
          {/* The book's currency (engine): Event 001 uses Tally's default, ₹ / INR */}
          <Field label="Base Currency symbol"><input value={f.baseCurrencySymbol} readOnly /></Field>
          <Field label="Formal name"><input value={f.baseCurrencyCode} readOnly /></Field>
        </div>
        <div>
          <Field label="Financial year beginning from"><input type="date" value={f.financialYearFrom} onChange={set('financialYearFrom')} /></Field>
          <Field label="Books beginning from"><input type="date" value={f.booksFrom} onChange={set('booksFrom')} /></Field>
        </div>
      </div>
      <SendsPanel blocks={[
        { to: 'engine', title: 'the book of this company (E1)', json: compact({ book: { for_party: "our company's P&C id (picked from C1: S1)", currency: f.baseCurrencyCode, currency_symbol: f.baseCurrencySymbol, financial_year_from: f.financialYearFrom, books_from: f.booksFrom } }) },
        { to: 'pnc', title: 'our company (read C1 for Event 001; create C4 later)', json: compact({ legal_name: f.name, mailing_name: f.mailingName || f.name, address_lines: [f.address1, f.address2].filter(Boolean), state_gst_code: f.stateGstCode, country_code: f.countryCode, postal_code: f.pin, contact_points_later: { telephone: f.telephone, mobile: f.mobile, email: f.email, website: f.website } }) },
      ]} />
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}

type Feature = { code: string; section: string; label: string; supported: boolean; enabled: boolean | null };

// TallyPrime's F11 for a new Indian company opens with "Show more features: No" and these 7 rows, with these values
// (03_tally/ui_check/2026-12-04/ui_04; event-001 setup_02). The other 21 rows ("Show more features: Yes", frame t_0100)
// do nothing in this app yet, so they are not shown: they keep Tally's default (Browser Access Yes, the rest No) and
// are listed in 06_gaps/ui_next_part.md.
const SHOWN: { code: string; tally: boolean }[] = [
  { code: 'maintain_accounts', tally: true }, { code: 'bill_wise_entry', tally: true },
  { code: 'maintain_inventory', tally: true }, { code: 'integrate_accounts_inventory', tally: true },
  { code: 'gst', tally: true }, { code: 'company_gst_rate', tally: false }, { code: 'tds', tally: false },
];
const HIDDEN_DEFAULT_YES = ['browser_access'];

/** F11 Company Features, as TallyPrime shows it (Show more features: No). */
export function FeaturesScreen({ onDone }: { onDone: () => void }) {
  const s = useSave();
  const list = useLoad(() => get<Feature[]>('/api/company/features'));
  const [v, setV] = useState<Record<string, boolean>>({});
  const tallyDefault = (code: string) => SHOWN.find((x) => x.code === code)?.tally ?? HIDDEN_DEFAULT_YES.includes(code);
  const value = (x: Feature) => (x.supported ? v[x.code] ?? x.enabled ?? tallyDefault(x.code) : false);
  const shown = SHOWN.map((r) => list.data?.find((x) => x.code === r.code)).filter((x): x is Feature => !!x);
  const accept = () =>
    s.save(
      () => post('/api/company/features', { features: Object.fromEntries((list.data ?? []).map((x) => [x.code, value(x)])) }),
      () => 'Company features saved.',
    ).then((r) => r && setTimeout(onDone, 1000));
  const row = (x: Feature, indent = false) => (
    <Field key={x.code} label={indent ? `\u00a0\u00a0${x.label}` : x.label} note={x.supported ? undefined : 'next part: No for now'}>
      {x.supported ? yesNo(value(x), (b) => setV({ ...v, [x.code]: b }), x.label) : <input value="No" readOnly aria-label={x.label} />}
    </Field>
  );
  return (
    <Panel title="Company Features" sub="F11 · Alt+K > Features" busy={s.busy} onSave={accept}>
      <Field label="Show more features" note="next part: the other 21 rows (06_gaps/ui_next_part.md)"><input value="No" readOnly aria-label="Show more features" /></Field>
      <div className="split">
        <div>
          <h2 className="side-title">Accounting</h2>
          {shown.filter((x) => x.section === 'Accounting').map((x) => row(x, x.code !== 'maintain_accounts'))}
          <h2 className="side-title">Inventory</h2>
          {shown.filter((x) => x.section === 'Inventory').map((x) => row(x, x.code !== 'maintain_inventory'))}
        </div>
        <div>
          <h2 className="side-title">Taxation</h2>
          {shown.filter((x) => x.section === 'Taxation').map((x) => row(x, x.code === 'company_gst_rate'))}
        </div>
      </div>
      <SendsPanel blocks={[
        { to: 'engine', title: "the book's settings (E1)", json: { book_settings: Object.fromEntries(shown.map((x) => [x.code, value(x)])) } },
        { to: 'ours', title: 'Tally screen setting (decision group 1)', json: { show_more_features: false } },
      ]} />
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
  // Once it exists, Tally opens the same screen as "GST Registration Alteration" (setup_03), filled with what was saved
  const existing = useLoad(() => get<Record<string, any> | null>('/api/company/gst').catch(() => null));
  const altering = !!existing.data;
  useEffect(() => {
    const d = existing.data;
    if (!d) return;
    setF({
      gstin: d.gstin, registrationType: d.registration_type, assesseeOfOtherTerritory: !!d.assessee_of_other_territory, gstr1Periodicity: d.gstr1_periodicity,
      gstUsername: d.gst_username ?? '', modeOfFiling: d.mode_of_filing ?? 'Not Applicable', einvoiceApplicable: !!d.einvoice_applicable,
      ewayBillApplicable: !!d.eway_bill_applicable, ewayBillFrom: (d.eway_bill_from ?? '2026-04-01').slice(0, 10), ewayBillIntrastate: d.eway_bill_intrastate ?? true,
    });
  }, [existing.data]);
  const accept = () =>
    s.save(
      () => (altering ? put : post)('/api/company/gst', { ...f, ewayBillFrom: f.ewayBillApplicable ? f.ewayBillFrom : undefined, ewayBillIntrastate: f.ewayBillApplicable ? f.ewayBillIntrastate : undefined }),
      () => (altering ? 'GST registration altered.' : 'GST registration saved. The GSTIN is now the branch every voucher is kept under.'),
    ).then((r) => r && setTimeout(onDone, 1200));
  return (
    <Panel title={altering ? 'GST Registration Alteration' : 'GST Registration'} sub={altering ? 'Alter > Statutory Masters' : 'Create > Statutory Masters'} busy={s.busy} onSave={accept}>
      <NotSaved>The GSTIN is read from P&amp;C; a GST registration is set up through the engine's setup routes (E15, next week).</NotSaved>
      <Field label="Registration status"><input value="Active" readOnly /></Field>
      <div className="split">
        <div>
          <h2 className="side-title">GST Registration Details</h2>
          <Field label="State" note="the company's state"><input value={stateName} readOnly /></Field>
          <Field label="Registration type">
            <select value={f.registrationType} onChange={set('registrationType')}><option value="regular">Regular</option><option value="composition">Composition</option><option value="regular_sez">Regular - SEZ</option></select>
          </Field>
          <Field label="Assessee of Other Territory">{yesNo(f.assesseeOfOtherTerritory, (b) => setF({ ...f, assesseeOfOtherTerritory: b }))}</Field>
          <Field label="GSTIN/UIN" note={altering ? 'changing the GSTIN: next part' : undefined}><input autoFocus={!altering} value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} readOnly={altering} /></Field>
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
      <SendsPanel blocks={[
        { to: 'pnc', title: "our GST registration (read C1; type changes later C6)", json: compact({ gstin: f.gstin, state: stateName, status: 'active', registration_type: f.registrationType }) },
        { to: 'ours', title: 'compliance settings: Taxation, not yet named (decision D5)', json: { assessee_of_other_territory: f.assesseeOfOtherTerritory, gstr1_periodicity: f.gstr1Periodicity, gst_username: f.gstUsername || null, mode_of_filing: f.modeOfFiling, e_invoicing_applicable: f.einvoiceApplicable, e_way_bill: f.ewayBillApplicable ? { applicable: true, from: f.ewayBillFrom, intrastate: f.ewayBillIntrastate } : { applicable: false } } },
      ]} />
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
    </Panel>
  );
}
