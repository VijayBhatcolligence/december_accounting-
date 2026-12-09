import { useEffect } from 'react';
import { get, setCompanyDb, showDate, type Company, type CompanyEntry } from '../api';
import type { Go, Screen } from '../App';
import { Panel, Problem, useLoad } from '../ui';
import { LATER } from '../scope';

// TallyPrime's menus, copied in order and grouping from the real screens (03_tally/ui_check/2026-12-04):
//   ui_02  Gateway > Create: "List of Masters"
//   ui_03  Alt+K Company menu
//   ui_01  Gateway of Tally; Display More Reports
// Only what this app has built is listed. What Tally lists and we have not built is written down in
// 06_gaps/ui_next_part.md (no empty screens: a field with no data behind it is not shown).

export type MenuItem = { label: string; screen: Screen; ready?: boolean; why?: string; key?: string };
export type MenuGroup = { heading: string; items: MenuItem[] };

export function MenuList({ title, sub, groups, go }: { title: string; sub?: string; groups: MenuGroup[]; go: Go }) {
  // Tally picks a menu item by its first letter.
  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.altKey || e.metaKey || (e.target as HTMLElement)?.closest('input, select, textarea')) return;
      const hit = groups.flatMap((g) => g.items).find((i) => i.ready !== false && i.label[0].toUpperCase() === e.key.toUpperCase());
      if (hit) {
        e.preventDefault(); // or the letter lands in the next screen's first field
        go(hit.screen);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });
  return (
    <Panel title={title} sub={sub}>
      {groups.map((g) => (
        <div key={g.heading} className="masters__group">
          {g.heading && <h2 className="side-title">{g.heading}</h2>}
          <ul className="menu">
            {g.items.map((i) => (
              <li key={i.label}>
                <button className="menu__item" disabled={i.ready === false} onClick={() => go(i.screen)}>
                  <span><u>{i.label[0]}</u>{i.label.slice(1)}</span>
                  {i.key && <kbd className="menu__key">{i.key}</kbd>}
                  {i.why && <span className="menu__why">{i.why}</span>}
                </button>
              </li>
            ))}
          </ul>
        </div>
      ))}
    </Panel>
  );
}

/** Gateway > Create: Tally's "List of Masters" (ui_02), the built masters only, in Tally's groups and order. */
export function CreateMenu({ go, company }: { go: Go; company: Company | null }) {
  // Once created, Tally opens the same screen as GST Registration Alteration (setup_03)
  const gstWhy = !company?.gstEnabled ? 'F11: Enable GST = Yes first' : company.branch ? 'opens for alteration' : undefined;
  return (
    <MenuList title="Master Creation" sub="List of Masters" go={go} groups={[
      { heading: 'Accounting Masters', items: [{ label: 'Ledger', screen: 'ledger' }] },
      { heading: 'Inventory Masters', items: [{ label: 'Stock Item', screen: 'item' }, { label: 'Unit', screen: 'unit' }] },
      { heading: 'Statutory Masters', items: [{ label: 'GST Registration', screen: 'gst', ready: !!company?.gstEnabled, why: gstWhy }] },
    ]} />
  );
}

/** Gateway > Alter: the masters this app can alter today. */
export function AlterMenu({ go, company }: { go: Go; company?: Company | null }) {
  return (
    <MenuList title="Master Alteration" sub="List of Masters" go={go} groups={[
      { heading: 'Accounting Masters', items: [{ label: 'Voucher Type: Sales', screen: 'vouchertype', why: 'numbering: prefix, starting number' }] },
      { heading: 'Statutory Masters', items: [{ label: 'GST Registration', screen: 'gst', ready: !!company?.branch, why: company?.branch ? `${company.branch.gstin}` : 'not created yet' }] },
    ]} />
  );
}

/** Alt+K Company (ui_03): Create (always: Tally keeps many companies), Change (F3) to another company, Features (F11).
 *  Tally's Alter, Select (more than one open at once) and Shut are not built: 06_gaps/ui_next_part.md. */
export function CompanyMenu({ go, company }: { go: Go; company: Company | null }) {
  return (
    <MenuList title="Company" sub="Alt+K" go={go} groups={[
      { heading: '', items: [{ label: 'Create', screen: 'company' }, { label: 'Change', screen: 'changecompany', key: 'F3' }] },
      { heading: 'Configure', items: [{ label: 'Features', screen: 'features', ready: !!company, key: 'F11' }] },
    ]} />
  );
}

/** F3 / Alt+K > Change: Tally's List of Companies; picking one makes it the company every screen works in. */
export function ChangeCompany({ current, onPick, go }: { current: string; onPick: (database: string) => void; go: Go }) {
  const list = useLoad(() => get<CompanyEntry[]>('/api/companies'));
  const pick = (c: CompanyEntry) => (setCompanyDb(c.database), onPick(c.database));
  return (
    <Panel title="Change Company" sub="List of Companies (F3)">
      <ul className="menu">
        {list.data?.map((c) => (
          <li key={c.database}>
            <button className="menu__item" onClick={() => pick(c)} autoFocus={c.database === current}>
              <span>{c.name}{c.database === current ? ' (open)' : ''}</span>
              <span className="menu__why">Books from {showDate(c.booksFrom)}{c.gstin ? ` · GSTIN ${c.gstin}` : ''}</span>
            </button>
          </li>
        ))}
        {list.loaded && !list.data?.length && <li className="muted">No company yet</li>}
        <li><button className="menu__item" onClick={() => go('company')}><span>Create Company</span><kbd className="menu__key">Alt+K &gt; Create</kbd></button></li>
      </ul>
      <Problem error={list.error} />
    </Panel>
  );
}

/** Gateway > Display More Reports: the built reports, under Tally's headings. */
export function MoreReportsMenu({ go }: { go: Go }) {
  return (
    <MenuList title="Display More Reports" go={go} groups={[
      { heading: 'Accounts', items: [{ label: 'Trial Balance', screen: 'tb' }, { label: 'Day Book', screen: 'daybook' }] },
      // Not Tally's: the same two reports as Aryan's engine holds them (ENGINE_URL)
      { heading: 'Accounting Engine', items: [{ label: 'Day Book and Trial Balance (engine)', screen: 'engine' as Screen }] },
      // Event 001's contract asks the engine for the Day Book and the Trial Balance only (scope.ts)
      ...(LATER ? [
        { heading: 'Account Books', items: [{ label: 'Ledger Vouchers', screen: 'lv' as Screen }] },
        { heading: 'Inventory Books', items: [{ label: 'Stock Item Vouchers', screen: 'stockvch' as Screen }] },
      ] : []),
    ]} />
  );
}
