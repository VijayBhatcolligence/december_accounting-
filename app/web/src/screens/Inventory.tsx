import { useState } from 'react';
import { get, post, type Item } from '../api';
import { Done, Field, Panel, Problem, useLoad, useSave } from '../ui';

/** Create > Unit: every field of Tally's Unit Creation (frame t_0400). */
export function UnitScreen() {
  const s = useSave();
  const units = useLoad(() => get<{ unit_code: string; display_name: string; uqc: string }[]>('/api/units'));
  const [f, setF] = useState({ symbol: '', formalName: '', uqc: '', decimalPlaces: '0' });
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  return (
    <Panel title="Unit Creation" sub="Create > Unit" busy={s.busy}
      onSave={() => s.save(() => post('/api/units', { type: 'simple', symbol: f.symbol, formalName: f.formalName, uqc: f.uqc || undefined, decimalPlaces: Number(f.decimalPlaces || 0) }), () => `Unit ${f.symbol.toUpperCase()} created.`).then((r) => r && units.reload())}>
      <Field label="Type"><select defaultValue="simple"><option value="simple">Simple</option></select></Field>
      <Field label="Symbol"><input autoFocus value={f.symbol} onChange={set('symbol')} /></Field>
      <Field label="Formal name"><input value={f.formalName} onChange={set('formalName')} /></Field>
      <Field label="Unit Quantity Code (UQC)" note="The GST unit, e.g. NOS = NOS-NUMBERS. Empty = Not Applicable (Tally's default)"><input value={f.uqc} placeholder="Not Applicable" onChange={(e) => setF({ ...f, uqc: e.target.value.toUpperCase() })} maxLength={3} /></Field>
      <Field label="Number of decimal places"><input value={f.decimalPlaces} onChange={set('decimalPlaces')} inputMode="numeric" /></Field>
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
      <p className="muted">Units: {units.data?.map((u) => `${u.unit_code} (${u.uqc ?? 'Not Applicable'})`).join(', ') || 'none yet'}</p>
    </Panel>
  );
}

/** Create > Stock Item: every field of Tally's Stock Item Creation (frame t_0438). */
export function ItemScreen() {
  const s = useSave();
  const items = useLoad(() => get<Item[]>('/api/items'));
  const itemUnits = useLoad(() => get<{ unit_code: string }[]>('/api/units'));
  const blank = {
    name: '', alias: '', unit: '', gstApplicable: true, hsnSacDetails: 'specify_here', hsnSac: '', hsnDescription: '', gstRateDetails: 'specify_here',
    taxabilityType: 'taxable', gstRate: '', typeOfSupply: 'goods', rateOfDuty: '', openingQuantity: '', openingRate: '', openingValue: '',
  };
  const [f, setF] = useState(blank);
  const set = (k: keyof typeof blank) => (e: { target: { value: string } }) => setF({ ...f, [k]: e.target.value });
  const n = (x: string) => (x.trim() ? Number(x) : undefined);
  const accept = () =>
    s.save(
      () => post('/api/items', {
        name: f.name, alias: f.alias.trim() || undefined, stockGroup: 'Primary', unit: f.unit, gstApplicable: f.gstApplicable,
        hsnSacDetails: f.gstApplicable ? f.hsnSacDetails : undefined, hsnSac: f.hsnSac || undefined, hsnDescription: f.hsnDescription || undefined,
        gstRateDetails: f.gstApplicable ? f.gstRateDetails : undefined, taxabilityType: f.gstRateDetails === 'specify_here' ? f.taxabilityType : undefined,
        gstRate: n(f.gstRate), typeOfSupply: f.gstApplicable ? f.typeOfSupply : undefined, rateOfDuty: n(f.rateOfDuty),
        openingQuantity: n(f.openingQuantity), openingRate: n(f.openingRate), openingValue: n(f.openingValue),
      }),
      () => `Item "${f.name}" created.`,
    ).then((r) => r && (setF(blank), items.reload()));
  return (
    <Panel title="Stock Item Creation" sub="Create > Stock Item" busy={s.busy} onSave={accept}>
      <div className="split">
        <div>
          <Field label="Name"><input autoFocus value={f.name} onChange={set('name')} /></Field>
          <Field label="(alias)"><input value={f.alias} onChange={set('alias')} /></Field>
          <Field label="Under"><select defaultValue="Primary"><option>Primary</option></select></Field>
          {/* Tally picks the unit from its List of Units (frame t_0438) */}
          <Field label="Units">
            <select value={f.unit} onChange={(e) => setF({ ...f, unit: e.target.value })}>
              <option value="">(pick a unit)</option>
              {itemUnits.data?.map((u) => <option key={u.unit_code} value={u.unit_code}>{u.unit_code}</option>)}
            </select>
          </Field>
        </div>
        <div>
          <h2 className="side-title">Statutory Details</h2>
          <Field label="GST applicability"><select value={f.gstApplicable ? 'yes' : 'no'} onChange={(e) => setF({ ...f, gstApplicable: e.target.value === 'yes' })}><option value="yes">Applicable</option><option value="no">Not Applicable</option></select></Field>
          {f.gstApplicable && (
            <>
              <Field label="HSN/SAC Details"><select value={f.hsnSacDetails} onChange={set('hsnSacDetails')}><option value="specify_here">Specify Details Here</option><option value="as_per_company_group">As per Company/Group</option></select></Field>
              {f.hsnSacDetails === 'specify_here' && (
                <>
                  <Field label="HSN/SAC"><input value={f.hsnSac} onChange={set('hsnSac')} maxLength={8} /></Field>
                  <Field label="Description"><input value={f.hsnDescription} onChange={set('hsnDescription')} /></Field>
                </>
              )}
              <Field label="GST Rate Details"><select value={f.gstRateDetails} onChange={set('gstRateDetails')}><option value="specify_here">Specify Details Here</option><option value="as_per_company_group">As per Company/Group</option></select></Field>
              {f.gstRateDetails === 'specify_here' && (
                <>
                  <Field label="Taxability Type"><select value={f.taxabilityType} onChange={set('taxabilityType')}><option value="taxable">Taxable</option><option value="exempt">Exempt</option><option value="nil_rated">Nil Rated</option><option value="non_gst">Non-GST</option></select></Field>
                  <Field label="GST Rate" note="%"><input value={f.gstRate} onChange={set('gstRate')} inputMode="decimal" /></Field>
                </>
              )}
              <Field label="Type of Supply"><select value={f.typeOfSupply} onChange={set('typeOfSupply')}><option value="goods">Goods</option><option value="services">Services</option><option value="capital_goods">Capital Goods</option></select></Field>
            </>
          )}
          <Field label="Rate of Duty (eg 5)"><input value={f.rateOfDuty} onChange={set('rateOfDuty')} inputMode="decimal" /></Field>
        </div>
      </div>
      <h2 className="side-title">Opening Balance</h2>
      <div className="voucher-head">
        <Field label="Quantity"><input value={f.openingQuantity} onChange={set('openingQuantity')} inputMode="decimal" /></Field>
        <Field label="Rate"><input value={f.openingRate} onChange={set('openingRate')} inputMode="decimal" /></Field>
        <Field label="Value"><input value={f.openingValue} onChange={set('openingValue')} inputMode="decimal" /></Field>
      </div>
      <Problem error={s.error} />
      {s.ok && <Done>{s.ok}</Done>}
      <p className="muted">Items: {items.data?.map((i) => `${i.display_name} (${i.gst_rate ?? 0}%)`).join(', ') || 'none yet'}</p>
    </Panel>
  );
}
