// Create > Ledger, field for field as Tally shows it for each group (03_tally/fields/01_masters_field_map.md §4–5;
// frames t_0205 … t_0376). Under Sundry Debtors it is a customer: the party goes to P&C, the account to core.
import { useEffect, useState } from 'react';
import { get, post, type Group, type Ledger } from '../api';
import { Done, Field, NotSaved, Panel, Problem, useLoad, useSave } from '../ui';
import { LATER } from '../scope';
import { compact, SendsPanel } from './sends';

type State = { gst_code: string; display_name: string };
const GST_GROUPS = ['SALES', 'PURCHASE', 'DIRECT_INC', 'INDIRECT_INC', 'DIRECT_EXP', 'INDIRECT_EXP'];
// Groups whose mailing details Tally fills with the ledger name and the company's state (frames t_0247, t_0265, t_0376).
const MAILING_FILLED = ['BANK', 'CURRENT_LIAB', 'SUNDRY_DEBT'];

const blank = {
  name: '', alias: '', groupCode: 'SALES', typeOfLedger: 'Not Applicable', includeInAssessableValue: 'Not Applicable',
  gstApplicable: true, hsnSacDetails: 'as_per_company_group', hsnSac: '', hsnDescription: '', gstRateDetails: 'as_per_company_group', taxabilityType: 'taxable', gstRate: '',
  typeOfSupply: 'goods', taxType: 'central', percentageOfCalculation: '0', roundingMethod: '',
  billWise: true, creditDays: '', checkCreditDays: false,
  mailingName: '', address1: '', address2: '', stateGstCode: '', countryCode: '', pin: '',
  provideBankDetails: false, holder: '', accountNo: '', ifsc: '', swift: '', bankName: '', branch: '',
  pan: '', registrationType: 'regular', gstin: '', openingBalance: '',
};

export function LedgerScreen() {
  const groups = useLoad(() => get<Group[]>('/api/groups'));
  const ledgers = useLoad(() => get<Ledger[]>('/api/ledgers'));
  const states = useLoad(() => get<State[]>('/api/states'));
  const company = useLoad(() => get<{ name: string; stateGstCode: string } | null>('/api/company'));
  const s = useSave();
  const [f, setF] = useState(blank);
  const [mailingTouched, setMailingTouched] = useState(false);
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const g = groups.data?.find((x) => x.group_code === f.groupCode);
  const party = g?.party_kind === 'debtor';
  const duty = f.groupCode === 'DUTIES_TAXES';
  const bank = f.groupCode === 'BANK';
  const gstGroup = GST_GROUPS.includes(f.groupCode);
  const filled = MAILING_FILLED.includes(f.groupCode) || party;
  const showState = filled || ['INDIRECT_EXP', 'DIRECT_EXP', 'INDIRECT_INC', 'DIRECT_INC'].includes(f.groupCode);
  const showRegistration = party || f.groupCode === 'CURRENT_LIAB';

  useEffect(() => {
    if (company.data && bank && !f.holder) setF((x) => ({ ...x, holder: company.data!.name }));
  }, [bank, company.data]); // eslint-disable-line react-hooks/exhaustive-deps

  const t = (x: string) => x.trim() || undefined;
  const accept = () =>
    s.save(
      () =>
        party
          ? post<{ name: string; stage?: string }>('/api/customers', {
              name: f.name, alias: t(f.alias), mailingName: t(f.mailingName) ?? f.name, billWise: f.billWise, creditDays: Number(f.creditDays || 0), checkCreditDays: f.checkCreditDays,
              addressLines: [f.address1, f.address2], stateGstCode: f.stateGstCode, pin: t(f.pin), pan: t(f.pan),
              registrationType: f.registrationType, gstin: f.registrationType === 'regular' ? f.gstin : undefined,
            })
          : post<{ name: string; stage?: string }>('/api/ledgers', {
              name: f.name, alias: t(f.alias), groupCode: f.groupCode,
              typeOfLedger: gstGroup && f.typeOfLedger !== 'Not Applicable' ? f.typeOfLedger : undefined,
              includeInAssessableValue: f.includeInAssessableValue !== 'Not Applicable' ? f.includeInAssessableValue : undefined,
              gstApplicable: gstGroup ? f.gstApplicable : undefined,
              hsnSacDetails: gstGroup && f.gstApplicable ? f.hsnSacDetails : undefined, hsnSac: t(f.hsnSac), hsnDescription: t(f.hsnDescription),
              gstRateDetails: gstGroup && f.gstApplicable ? f.gstRateDetails : undefined,
              taxabilityType: f.gstRateDetails === 'specify_here' ? f.taxabilityType : undefined, gstRate: f.gstRateDetails === 'specify_here' ? Number(f.gstRate || 0) : undefined,
              typeOfSupply: gstGroup && f.gstApplicable ? f.typeOfSupply : undefined,
              typeOfDuty: duty ? 'gst' : undefined, taxType: duty ? f.taxType : undefined,
              percentageOfCalculation: duty ? Number(f.percentageOfCalculation || 0) : undefined, roundingMethod: duty ? t(f.roundingMethod) : undefined,
              mailingName: t(f.mailingName), mailingAddressLines: [f.address1, f.address2].filter((x) => x.trim()),
              mailingStateGstCode: showState ? t(f.stateGstCode) : undefined, mailingCountryCode: showState ? t(f.countryCode) : undefined, mailingPincode: t(f.pin),
              pan: bank ? undefined : t(f.pan), registrationType: showRegistration ? f.registrationType : undefined, gstin: t(f.gstin),
              bank: bank ? { accountHolderName: t(f.holder), accountNo: t(f.accountNo), ifsc: t(f.ifsc), swiftCode: t(f.swift), bankName: t(f.bankName), branch: t(f.branch) } : undefined,
              openingBalance: f.openingBalance ? Number(f.openingBalance) : undefined,
            }),
      (r) => (party ? (r.stage === 'posted' ? `Ledger "${r.name}" created under Sundry Debtors.` : `"${r.name}" submitted. The Accounts Manager approves it in Approvals (W).`) : `Ledger "${r.name}" created.`),
    ).then((r) => {
      if (r) {
        setF({ ...blank, groupCode: f.groupCode, stateGstCode: filled ? (company.data?.stateGstCode ?? '') : '', countryCode: filled ? 'IN' : '' });
        setMailingTouched(false);
        ledgers.reload();
      }
    });

  const onName = (v: string) => setF({ ...f, name: v, mailingName: filled && !mailingTouched ? v : f.mailingName });
  const onGroup = (code: string) => {
    const fill = MAILING_FILLED.includes(code) || groups.data?.find((x) => x.group_code === code)?.party_kind === 'debtor';
    setF({ ...f, groupCode: code, mailingName: fill && !mailingTouched ? f.name : mailingTouched ? f.mailingName : '', stateGstCode: fill ? (company.data?.stateGstCode ?? '') : '', countryCode: fill ? 'IN' : '' });
  };

  return (
    <Panel title="Ledger Creation" sub={party ? 'Under Sundry Debtors: a customer' : 'Create > Ledger'} onSave={accept} busy={s.busy}>
      {party
        ? <NotSaved>A customer is a P&amp;C party: P&amp;C has no create route yet (P1, Shivaprasad shares its shape first). Use the sample customers.</NotSaved>
        : <NotSaved>Only the name and its nature go to the engine (POST /accounting-core/accounts). Under, GST details, mailing details and opening balance have no place yet (E5, E6): shown, not saved.</NotSaved>}
      <div className="split">
        <div>
          <Field label="Name"><input autoFocus value={f.name} onChange={(e) => onName(e.target.value)} /></Field>
          <Field label="(alias)"><input value={f.alias} onChange={set('alias')} /></Field>
          <Field label="Under">
            <select value={f.groupCode} onChange={(e) => onGroup(e.target.value)}>
              {groups.data?.map((x) => <option key={x.group_code} value={x.group_code}>{x.parent_group_code ? '  ' : ''}{x.display_name}</option>)}
            </select>
          </Field>

          {party && (
            <>
              <Field label="Maintain balances bill-by-bill"><select value={f.billWise ? 'yes' : 'no'} onChange={(e) => setF({ ...f, billWise: e.target.value === 'yes' })}><option value="yes">Yes</option><option value="no">No</option></select></Field>
              <Field label="Default credit period" note="days"><input value={f.creditDays} onChange={set('creditDays')} inputMode="numeric" /></Field>
              <Field label="Check for credit days during voucher entry"><select value={f.checkCreditDays ? 'yes' : 'no'} onChange={(e) => setF({ ...f, checkCreditDays: e.target.value === 'yes' })}><option value="no">No</option><option value="yes">Yes</option></select></Field>
            </>
          )}

          {/* Bank ledgers are not in Event 001; their details' owner (banking) is open (decision/event-001) */}
          {bank && LATER && (
            <>
              <h2 className="side-title">Bank Account Details</h2>
              <Field label="A/c Holder's Name"><input value={f.holder} onChange={set('holder')} /></Field>
              <Field label="A/c No."><input value={f.accountNo} onChange={set('accountNo')} /></Field>
              <Field label="IFS Code"><input value={f.ifsc} onChange={(e) => setF({ ...f, ifsc: e.target.value.toUpperCase() })} maxLength={11} /></Field>
              <Field label="SWIFT Code"><input value={f.swift} onChange={set('swift')} /></Field>
              <Field label="Bank Name"><input value={f.bankName} onChange={set('bankName')} placeholder="Not Applicable" /></Field>
              <Field label="Branch"><input value={f.branch} onChange={set('branch')} /></Field>
            </>
          )}

          {gstGroup && <Field label="Type of Ledger"><select value={f.typeOfLedger} onChange={set('typeOfLedger')}><option>Not Applicable</option></select></Field>}

          {duty && (
            <>
              <Field label="Type of Duty/Tax"><input value="GST" readOnly /></Field>
              <Field label="Tax type"><select value={f.taxType} onChange={set('taxType')}><option value="central">CGST</option><option value="state">SGST/UTGST</option><option value="integrated">IGST</option></select></Field>
              <Field label="Percentage of calculation"><input value={f.percentageOfCalculation} onChange={set('percentageOfCalculation')} inputMode="decimal" /></Field>
              <Field label="Rounding method"><input value={f.roundingMethod} onChange={set('roundingMethod')} /></Field>
            </>
          )}

          {(gstGroup || f.groupCode === 'CURRENT_LIAB') && (
            <>
              <h2 className="side-title">Statutory Details</h2>
              <Field label="Include in Assessable Value calculation"><select value={f.includeInAssessableValue} onChange={set('includeInAssessableValue')}><option>Not Applicable</option></select></Field>
            </>
          )}
          {gstGroup && (
            <>
              <Field label="GST applicability"><select value={f.gstApplicable ? 'yes' : 'no'} onChange={(e) => setF({ ...f, gstApplicable: e.target.value === 'yes' })}><option value="yes">Applicable</option><option value="no">Not Applicable</option></select></Field>
              {f.gstApplicable && (
                <>
                  <Field label="HSN/SAC Details"><select value={f.hsnSacDetails} onChange={set('hsnSacDetails')}><option value="as_per_company_group">As per Company/Group</option><option value="specify_here">Specify Details Here</option></select></Field>
                  {f.hsnSacDetails === 'specify_here' && (
                    <>
                      <Field label="HSN/SAC"><input value={f.hsnSac} onChange={set('hsnSac')} maxLength={8} /></Field>
                      <Field label="Description"><input value={f.hsnDescription} onChange={set('hsnDescription')} /></Field>
                    </>
                  )}
                  <Field label="GST Rate Details"><select value={f.gstRateDetails} onChange={set('gstRateDetails')}><option value="as_per_company_group">As per Company/Group</option><option value="specify_here">Specify Details Here</option></select></Field>
                  {f.gstRateDetails === 'specify_here' && (
                    <>
                      <Field label="Taxability Type"><select value={f.taxabilityType} onChange={set('taxabilityType')}><option value="taxable">Taxable</option><option value="exempt">Exempt</option><option value="nil_rated">Nil Rated</option></select></Field>
                      <Field label="GST Rate" note="%"><input value={f.gstRate} onChange={set('gstRate')} inputMode="decimal" /></Field>
                    </>
                  )}
                  <Field label="Type of Supply"><select value={f.typeOfSupply} onChange={set('typeOfSupply')}><option value="goods">Goods</option><option value="services">Services</option></select></Field>
                </>
              )}
            </>
          )}
        </div>

        <div>
          <h2 className="side-title">Mailing Details</h2>
          <Field label="Mailing Name"><input value={f.mailingName} onChange={(e) => { setMailingTouched(true); set('mailingName')(e); }} /></Field>
          <Field label="Address"><input value={f.address1} onChange={set('address1')} /></Field>
          <Field label={'\u00a0'}><input aria-label="Address, second line" value={f.address2} onChange={set('address2')} /></Field>
          {showState && (
            <>
              <Field label="State"><select value={f.stateGstCode} onChange={set('stateGstCode')}><option value="">&nbsp;</option>{states.data?.map((x) => <option key={x.gst_code} value={x.gst_code}>{x.display_name}</option>)}</select></Field>
              <Field label="Country"><select value={f.countryCode} onChange={set('countryCode')}><option value="">&nbsp;</option><option value="IN">India</option></select></Field>
              <Field label="Pincode"><input value={f.pin} onChange={set('pin')} maxLength={6} inputMode="numeric" /></Field>
            </>
          )}
          {!bank && (
            <>
              <h2 className="side-title">Banking Details</h2>
              <Field label="Provide bank details"><select value={f.provideBankDetails ? 'yes' : 'no'} onChange={(e) => setF({ ...f, provideBankDetails: e.target.value === 'yes' })}><option value="no">No</option></select></Field>
            </>
          )}
          <h2 className="side-title">Tax Registration Details</h2>
          {!bank && <Field label="PAN/IT No."><input value={f.pan} onChange={(e) => setF({ ...f, pan: e.target.value.toUpperCase() })} maxLength={10} /></Field>}
          {showRegistration && (
            <Field label="Registration type"><select value={f.registrationType} onChange={set('registrationType')}><option value="regular">Regular</option><option value="unregistered">Unregistered/Consumer</option></select></Field>
          )}
          {(bank || (showRegistration && f.registrationType === 'regular')) && (
            <Field label="GSTIN/UIN"><input value={f.gstin} onChange={(e) => setF({ ...f, gstin: e.target.value.toUpperCase() })} maxLength={15} /></Field>
          )}
          {showRegistration && <Field label="Set/Alter additional GST details"><select defaultValue="no"><option value="no">No</option></select></Field>}
          {/* An opening entry is the engine's; Event 001 has none: next part (decision/event-001 S4–S6) */}
          {LATER
            ? <Field label="Opening Balance" note="on the books-beginning date"><input value={f.openingBalance} onChange={set('openingBalance')} inputMode="decimal" /></Field>
            : <Field label="Opening Balance" note="next part"><input value="" readOnly /></Field>}
          <SendsPanel blocks={party ? [
            { to: 'engine', title: 'no new account: Trade Receivables + party tag (A3)', json: { account: 'Trade Receivables', party_tag: "the customer's P&C id", open_items_by_bill: f.billWise } },
            { to: 'pnc', title: 'the customer (read C2/C3 for Event 001; create C4 later)', json: compact({ legal_name: f.name, mailing_name: f.mailingName || f.name, address_lines: [f.address1, f.address2].filter(Boolean), state_gst_code: f.stateGstCode, country_code: f.countryCode, postal_code: f.pin, pan: f.pan, registration_type: f.registrationType, gstin: f.gstin, relationship: 'customer of our company' }) },
            { to: 'ours', title: 'decision: sales terms (D1), banking (D2), alias (open)', json: compact({ alias: f.alias, default_credit_period_days: f.creditDays, check_credit_days: f.checkCreditDays, provide_bank_details: f.provideBankDetails }) },
          ] : [
            { to: 'engine', title: 'an account in our book, with its attributes (E2)', json: compact({ name: f.name, alias: f.alias, under: g?.display_name, ...(duty ? { type_of_duty: 'GST', tax_type: f.taxType, percentage_of_calculation: f.percentageOfCalculation, rounding_method: f.roundingMethod || 'Not Applicable' } : { type_of_ledger: f.typeOfLedger, include_in_assessable_value: f.includeInAssessableValue, gst: gstGroup ? { applicable: f.gstApplicable, hsn_sac_details: f.hsnSacDetails, hsn_sac: f.hsnSac, gst_rate_details: f.gstRateDetails, gst_rate: f.gstRate, type_of_supply: f.typeOfSupply } : undefined }) }) },
            { to: 'ours', title: 'print details of a ledger that is not a party (decision group 2)', json: compact({ mailing_name: f.mailingName, address_lines: [f.address1, f.address2].filter(Boolean), pan: f.pan }) },
          ]} />
          <Problem error={s.error} />
          {s.ok && <Done>{s.ok}</Done>}
        </div>
      </div>
    </Panel>
  );
}
