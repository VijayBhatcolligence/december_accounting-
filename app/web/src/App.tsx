// The shell: the top bar (company, date, who is working), the Gateway of Tally, and the keys that move between screens.
// Similar to TallyPrime, not a copy (decision D-5): same order of work, same names, the same keys where they help.
import { useEffect, useState } from 'react';
import { backendShort, currentCompanyDb, currentUser, get, setCompanyDb, setUser, showDate, switchBackend, type Company, type CompanyEntry, type Mode, type UserCode } from './api';
import { isDirty, PickList, Popup, popupOpen, Problem, useLoad, YesNo } from './ui';
import { Approvals } from './screens/Approvals';
import { CompanyScreen, FeaturesScreen, GstScreen } from './screens/CompanyScreen';
import { AlterMenu, ChangeCompany, CompanyMenu, CreateMenu, MoreReportsMenu } from './screens/CreateMenu';
import { StockItemVouchers } from './screens/StockItemVouchers';
import { DayBook } from './screens/DayBook';
import { EngineScreen } from './screens/EngineScreen';
import { LedgerVouchers, OtherVoucher, type OtherType } from './screens/OtherVouchers';
import { ItemScreen, UnitScreen } from './screens/Inventory';
import { LedgerScreen } from './screens/LedgerScreen';
import { SalesVoucher } from './screens/SalesVoucher';
import { NoteVoucher } from './screens/NoteVoucher';
import { SetupChain } from './screens/SetupChain';
import { TrialBalance } from './screens/TrialBalance';
import { VoucherTypeScreen } from './screens/VoucherTypeScreen';
import { ChartOfAccounts, ProfitAndLoss } from './screens/Reports';
import { LATER, QUIT_BOX, VARIANTS_001 } from './scope';

export type Screen = 'gateway' | 'create' | 'company' | 'features' | 'gst' | 'ledger' | 'unit' | 'item' | 'sales' | 'approvals' | 'daybook' | 'tb' | 'setup' | 'lv' | 'pl' | 'coa' | 'vouchertype' | 'stockvch' | 'alter' | 'companymenu' | 'morereports' | 'changecompany' | 'engine' | OtherType;
const OTHERS: OtherType[] = ['receipt', 'journal', 'credit_note', 'debit_note', 'sales_order', 'delivery_note'];
export type Go = (s: Screen) => void;

// Gateway of Tally as TallyPrime shows it (03_tally/ui_check/2026-12-04/ui_01): Masters, Transactions, Reports.
// Keys as Tally's: C Create, A Alter, H Chart of Accounts, V Vouchers, K Day Book, P Profit & Loss, D Display More Reports.
// Tally's Banking, Balance Sheet, Stock Summary, Ratio Analysis and Dashboard are not built: 06_gaps/ui_next_part.md.
// Event 001 (scope.ts) shows only what its contract lists: Chart of Accounts and P&L come back with their events.
const GATEWAY: { section: string; items: { key: string; label: string; screen: Screen }[] }[] = [
  { section: 'Masters', items: [{ key: 'C', label: 'Create', screen: 'create' }, { key: 'A', label: 'Alter', screen: 'alter' }, ...(LATER ? [{ key: 'H', label: 'Chart of Accounts', screen: 'coa' as Screen }] : [])] },
  { section: 'Transactions', items: [{ key: 'V', label: 'Vouchers', screen: 'sales' }, { key: 'K', label: 'Day Book', screen: 'daybook' }] },
  { section: 'Reports', items: [...(LATER ? [{ key: 'P', label: 'Profit & Loss A/c', screen: 'pl' as Screen }] : []), { key: 'D', label: 'Display More Reports', screen: 'morereports' }] },
  { section: 'Control (ours, not in Tally)', items: [{ key: 'W', label: 'Approvals', screen: 'approvals' }, { key: 'U', label: 'Setup chain', screen: 'setup' }] },
];
// The voucher keys of Tally's right-hand bar (F6, F7, F8, Alt+F5, Alt+F6, Ctrl+F8, Alt+F8), shown on voucher screens.
// Event 001 has the Sales voucher only; the others come back with their events (scope.ts).
const VOUCHER_KEYS: { key: string; label: string; screen: Screen }[] = LATER ? [
  { key: 'F6', label: 'Receipt', screen: 'receipt' }, { key: 'F7', label: 'Journal', screen: 'journal' }, { key: 'F8', label: 'Sales', screen: 'sales' },
  { key: 'Alt+F5', label: 'Debit Note', screen: 'debit_note' }, { key: 'Alt+F6', label: 'Credit Note', screen: 'credit_note' },
  { key: 'Ctrl+F8', label: 'Sales Order', screen: 'sales_order' }, { key: 'Alt+F8', label: 'Delivery Note', screen: 'delivery_note' },
] : [{ key: 'F6', label: 'Receipt', screen: 'receipt' }, { key: 'F7', label: 'Journal', screen: 'journal' }, { key: 'F8', label: 'Sales', screen: 'sales' },
  // EV-004, EV-005: F6 Receipt and F7 Journal as the engine's manual journal
  // the sales events after the invoice (EV-008, EV-009, EV-010): Tally's credit and debit notes, on the engine
  { key: 'Alt+F5', label: 'Debit Note', screen: 'debit_note' }, { key: 'Alt+F6', label: 'Credit Note', screen: 'credit_note' },
  ...(VARIANTS_001 ? [{ key: 'Ctrl+F8', label: 'Sales Order', screen: 'sales_order' as Screen }, { key: 'Alt+F8', label: 'Delivery Note', screen: 'delivery_note' as Screen }] : [])];
const VOUCHER_SCREENS: Screen[] = ['sales', ...OTHERS];

export function App() {
  const [stack, setStack] = useState<Screen[]>(['gateway']);
  const [user, setU] = useState<UserCode>(currentUser());
  const [alterId, setAlterId] = useState<string | null>(null); // Day Book → Enter: Alter opens the Sales voucher with it
  const screen = stack[stack.length - 1];
  const [companyDb, setCompanyDbState] = useState(currentCompanyDb()); // Tally's current company (F3 changes it)
  const company = useLoad(() => get<Company | null>('/api/company'), [screen, companyDb]);
  const companies = useLoad(() => get<CompanyEntry[]>('/api/companies'), [screen, companyDb]);
  const mode = useLoad(() => get<Mode>('/api/mode'));
  const [switching, setSwitching] = useState(false); // the backend switch box (Q-11)
  const [switchError, setSwitchError] = useState<unknown>(null);
  const [quitAsk, setQuitAsk] = useState(false); // Tally's "Quit ?" box (scope.ts QUIT_BOX, waits V-05)
  const approvals = mode.data?.approvals ?? false; // off: like Tally, the executive's save posts at once
  const co = company.data;
  const go: Go = (s) => setStack((st) => (st[st.length - 1] === s ? st : [...st, s])); // pressing the same key twice does not stack it
  const back = () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));
  // Esc or Q on a voucher with something typed: Tally asks "Quit ?" (only once V-05 confirms it; until then, back at once)
  const quit = () => (QUIT_BOX && VOUCHER_SCREENS.includes(screen) && isDirty() ? setQuitAsk(true) : back());
  // The voucher's own keys, from the right bar by mouse: the same key the keyboard sends, so one path does the work
  const sendKey = (key: string, mods: { ctrlKey?: boolean; altKey?: boolean } = {}) => window.dispatchEvent(new KeyboardEvent('keydown', { key, ...mods }));

  // Q-11: after a switch the app goes back to the Home page (Gateway) and reads everything again from the switched backend.
  // Also when the server says the remembered company belongs to the other backend (409 BACKEND_CHANGED, proposed in
  // backend_switch.md §7): the company list opens.
  const toHome = (thenCompanies: boolean) => {
    setCompanyDb('');
    setCompanyDbState('');
    setStack(thenCompanies ? ['gateway', 'changecompany'] : ['gateway']);
    mode.reload(); company.reload(); companies.reload();
  };
  useEffect(() => {
    const h = () => toHome(true);
    window.addEventListener('tm-backend-changed', h);
    return () => window.removeEventListener('tm-backend-changed', h);
  });
  const pickBackend = (to: 'external' | 'own') => {
    setSwitchError(null);
    switchBackend(to).then(() => (setSwitching(false), toHome(false))).catch(setSwitchError);
  };

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, select, textarea');
      if (popupOpen()) return; // a pop-up has the keys until it closes
      if (e.key === 'Escape') return quit();
      const fkey: Record<string, Screen> = LATER
        ? { F8: e.ctrlKey ? 'sales_order' : e.altKey ? 'delivery_note' : 'sales', F6: e.altKey ? 'credit_note' : 'receipt', F7: 'journal', ...(e.altKey ? { F5: 'debit_note' as Screen } : {}) }
        : VARIANTS_001 ? { F8: e.ctrlKey ? 'sales_order' : e.altKey ? 'delivery_note' : 'sales', F6: e.altKey ? 'credit_note' : 'receipt', ...(e.ctrlKey || e.altKey ? {} : { F7: 'journal' as Screen }), ...(e.altKey ? { F5: 'debit_note' as Screen } : {}) } : e.ctrlKey || e.altKey ? {} : { F8: 'sales' };
      if (fkey[e.key] && co) {
        e.preventDefault();
        return go(fkey[e.key]);
      }
      if (e.key === 'F3' && !e.altKey && !e.ctrlKey) {
        e.preventDefault();
        return go('changecompany');
      }
      if (e.altKey && e.code === 'KeyK') {
        e.preventDefault();
        return go('companymenu');
      }
      if (e.key === 'F11' && co) {
        e.preventDefault();
        return go('features');
      }
      if (screen === 'gateway' && !co && company.loaded && !typing && !e.ctrlKey && !e.altKey && (e.key === 'c' || e.key === 'C')) {
        e.preventDefault();
        return go('company');
      }
      if (screen === 'gateway' && co && !typing && !e.ctrlKey && !e.altKey) {
        const hit = GATEWAY.filter((g) => approvals || !g.section.startsWith('Control')).flatMap((g) => g.items).find((i) => i.key === e.key.toUpperCase());
        if (hit) {
          e.preventDefault();
          go(hit.screen);
        }
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const switchUser = (u: UserCode) => {
    setUser(u);
    setU(u);
  };

  return (
    <div className="app">
      <header className="topbar">
        <span className="topbar__brand">Aikyat · Tally maker</span>
        <button className="topbar__menu" onClick={() => go('companymenu')}><u>K</u>: Company</button>
        <span className="topbar__company">{co ? `${co.name}${co.branch ? ` · GSTIN ${co.branch.gstin}` : ' · GST not set up'}` : 'No company yet'}</span>
        <span className="topbar__date">{co ? `Books from ${showDate(co.booksFrom)}` : ''}</span>
        {/* Which backend the app reads and writes (brief v3 §1). Not a Tally element: our own marker */}
        <span className={`badge-backend${mode.data?.backend === 'own' ? ' badge-backend--own' : mode.data?.backend === 'external' ? ' badge-backend--ext' : ''}`} title={mode.data?.label ?? mode.data?.backend ?? ''} aria-label="Active backend">
          {backendShort(mode.data)}
        </span>
        {mode.data?.double && <span className="badge-double" title="ENGINE_STANDIN=on: the engine's test double, not Aryan's engine">TEST DOUBLE</span>}
        <button className="topbar__menu" onClick={() => (setSwitchError(null), setSwitching(true))} aria-label="Switch backend">Switch</button>
        {!approvals && <span className="topbar__date">Accounts Executive</span>}
        {approvals && <span className="topbar__user" role="group" aria-label="Who is working">
          <span className="topbar__role-label" aria-hidden="true">Role</span>
          <button className={user === 'ae' ? 'on' : ''} onClick={() => switchUser('ae')}>Accounts Executive (maker)</button>
          <button className={user === 'am' ? 'on' : ''} onClick={() => switchUser('am')}>Accounts Manager (checker)</button>
        </span>}
      </header>
      <main className="main">
        {screen === 'gateway' && !co && company.loaded && (
          <section className="gateway">
            <h1>Gateway of Tally</h1>
            <p className="gateway__empty">No company is open. As in TallyPrime, create one first: <b>Alt+K Company &gt; Create</b>.</p>
            <div className="gateway__group">
              <h2>Company</h2>
              {!!companies.data?.length && <button className="gateway__item" autoFocus onClick={() => go('changecompany')}>Select Company <kbd>F3</kbd></button>}
              <button className="gateway__item" autoFocus={!companies.data?.length} onClick={() => go('company')}><u>C</u>reate Company</button>
            </div>
          </section>
        )}
        {screen === 'gateway' && co && (
          <section className="gateway">
            <h1>Gateway of Tally</h1>
            {GATEWAY.filter((g) => approvals || !g.section.startsWith('Control')).map((g) => (
              <div key={g.section} className="gateway__group">
                <h2>{g.section}</h2>
                {g.items.map((i) => {
                  const at = i.label.toUpperCase().indexOf(i.key);
                  return (
                    <button key={i.key} className="gateway__item" onClick={() => go(i.screen)}>
                      {i.label.slice(0, at)}<u>{i.label[at]}</u>{i.label.slice(at + 1)}
                    </button>
                  );
                })}
              </div>
            ))}
          </section>
        )}
        {screen === 'create' && <CreateMenu go={go} company={co ?? null} />}
        {screen === 'alter' && <AlterMenu go={go} company={co} />}
        {screen === 'companymenu' && <CompanyMenu go={go} company={co ?? null} />}
        {screen === 'morereports' && <MoreReportsMenu go={go} />}
        {screen === 'company' && <CompanyScreen onDone={() => (setCompanyDbState(currentCompanyDb()), setStack(['gateway', 'features']))} />}
        {screen === 'changecompany' && <ChangeCompany current={companyDb || (companies.data?.[0]?.database ?? '')} go={go} onPick={(d) => (setCompanyDbState(d), setStack(['gateway']))} />}
        {screen === 'features' && <FeaturesScreen onDone={back} />}
        {screen === 'gst' && <GstScreen onDone={back} />}
        {screen === 'ledger' && <LedgerScreen />}
        {screen === 'unit' && <UnitScreen />}
        {screen === 'item' && <ItemScreen />}
        {screen === 'vouchertype' && <VoucherTypeScreen code="SALES" />}
        {screen === 'sales' && <SalesVoucher user={approvals ? user : 'ae'} approvals={approvals} alterId={alterId} onAltered={() => setAlterId(null)} />}
        {screen === 'approvals' && <Approvals user={user} />}
        {screen === 'stockvch' && <StockItemVouchers />}
        {screen === 'daybook' && <DayBook user={approvals ? user : 'ae'} approvals={!!approvals} onAlter={(id) => (setAlterId(id), go('sales'))} />}
        {screen === 'tb' && <TrialBalance />}
        {screen === 'engine' && <EngineScreen />}
        {screen === 'pl' && <ProfitAndLoss />}
        {screen === 'coa' && <ChartOfAccounts />}
        {screen === 'setup' && <SetupChain />}
        {screen === 'lv' && <LedgerVouchers />}
        {(screen === 'credit_note' || screen === 'debit_note') && <NoteVoucher key={screen} kind={screen} user={approvals ? user : 'ae'} />}
        {OTHERS.includes(screen as OtherType) && screen !== 'credit_note' && screen !== 'debit_note' && <OtherVoucher key={screen} type={screen as OtherType} user={approvals ? user : 'ae'} />}
      </main>
      <aside className="keys" aria-label="Keys">
        <button onClick={quit}><kbd>Esc</kbd><span className="sr">: </span>Back</button>
        <button onClick={() => go('companymenu')}><kbd>Alt+K</kbd><span className="sr">: </span>Company</button>
        <button onClick={() => go('changecompany')}><kbd>F3</kbd><span className="sr">: </span>Change Company</button>
        {co && <button onClick={() => go('features')}><kbd>F11</kbd><span className="sr">: </span>Features</button>}
        {/* Tally's voucher buttons (e1/invoice_01): F2 Date, H Change Mode, I More Details; bottom bar Q Quit, A Accept.
            Keys per Tally documentation (checklist R-C02, R-C04). L Optional, T Post-Dated, O Related Reports, D Delete,
            X Cancel Vch and F12 are not built for Event 001 (report 4, U-22) */}
        {co && screen === 'sales' && <>
          <button onClick={() => sendKey('F2')}><kbd>F2</kbd><span className="sr">: </span>Date</button>
          <button onClick={() => sendKey('h', { ctrlKey: true })}><kbd>Ctrl+H</kbd><span className="sr">: </span>Change Mode</button>
          <button onClick={() => sendKey('i', { ctrlKey: true })}><kbd>Ctrl+I</kbd><span className="sr">: </span>More Details</button>
          <button onClick={() => sendKey('a', { ctrlKey: true })}><kbd>Ctrl+A</kbd><span className="sr">: </span>Accept</button>
          <button onClick={quit}><kbd>Q</kbd><span className="sr">: </span>Quit</button>
        </>}
        {co && VOUCHER_SCREENS.includes(screen) && VOUCHER_KEYS.map((k) => (
          <button key={k.key} className={screen === k.screen ? 'on' : ''} onClick={() => go(k.screen)}><kbd>{k.key}</kbd><span className="sr">: </span>{k.label}</button>
        ))}
        {approvals && <button onClick={() => go('approvals')}><kbd>W</kbd><span className="sr">: </span>Approvals</button>}
      </aside>
      {quitAsk && <YesNo question="Quit ?" onYes={() => (setQuitAsk(false), back())} onNo={() => setQuitAsk(false)} />}
      {switching && (
        <Popup title="Change Backend" onAccept={() => setSwitching(false)} onBack={() => setSwitching(false)} accept="Close">
          <p className="note">In use: <b>{backendShort(mode.data)}</b>{mode.data?.label ? ` (${mode.data.label})` : ''}. Switching takes the app back to the Gateway; it then reads and writes the other backend. Nothing is copied between them (decision Q-11).</p>
          <PickList title="List of Backends" current={mode.data?.backend === 'own' ? 'Backend 1.2 · own (our backend)' : "Backend 1.1 · external (Aryan's engine + Shivaprasad's P&C)"} items={[
            { label: "Backend 1.1 · external (Aryan's engine + Shivaprasad's P&C)", onPick: () => pickBackend('external') },
            { label: 'Backend 1.2 · own (our backend)', onPick: () => pickBackend('own') },
          ]} />
          <Problem error={switchError} />
        </Popup>
      )}
    </div>
  );
}
