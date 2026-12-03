import type { Company } from '../api';
import type { Go } from '../App';
import { Panel } from '../ui';

/** Gateway > Create: the masters, in the order Tally needs them (the setup chain). */
export function CreateMenu({ go, company }: { go: Go; company: Company | null }) {
  const items: { label: string; screen: Parameters<Go>[0]; set: string; ready: boolean; why?: string }[] = [
    { label: 'Company', screen: 'company', set: 'SET-01', ready: !company, why: company ? 'already created' : undefined },
    { label: 'Company Features (F11)', screen: 'features', set: 'SET-01', ready: !!company, why: !company ? 'create the company first' : undefined },
    { label: 'GST Details', screen: 'gst', set: 'SET-02', ready: !!company && company.gstEnabled && !company.branch,
      why: !company ? 'create the company first' : company.branch ? 'already set' : !company.gstEnabled ? 'F11: Enable GST = Yes first' : undefined },
    { label: 'Ledger (incl. party under Sundry Debtors)', screen: 'ledger', set: 'SET-06 · 07 · 08', ready: !!company },
    { label: 'Unit', screen: 'unit', set: 'SET-09', ready: !!company },
    { label: 'Stock Item', screen: 'item', set: 'SET-09', ready: !!company },
    { label: 'Voucher Type: Sales (Alter, numbering)', screen: 'vouchertype', set: 'SET-04', ready: !!company, why: !company ? 'create the company first' : undefined },
  ];
  return (
    <Panel title="Create" sub="Masters, in Tally's order">
      <ul className="menu">
        {items.map((i) => (
          <li key={i.label}>
            <button className="menu__item" disabled={!i.ready} onClick={() => go(i.screen)}>
              {i.label}
              <span className="menu__tag">{i.set}</span>
              {i.why && <span className="menu__why">{i.why}</span>}
            </button>
          </li>
        ))}
      </ul>
    </Panel>
  );
}
