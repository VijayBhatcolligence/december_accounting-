// The shell: the top bar (company, date, who is working), the Gateway of Tally, and the keys that move between screens.
// Similar to TallyPrime, not a copy (decision D-5): same order of work, same names, the same keys where they help.
import { useEffect, useState } from 'react';
import { currentUser, get, setUser, showDate, type Company, type UserCode } from './api';
import { useLoad } from './ui';
import { Approvals } from './screens/Approvals';
import { CompanyScreen, FeaturesScreen, GstScreen } from './screens/CompanyScreen';
import { CreateMenu } from './screens/CreateMenu';
import { StockItemVouchers } from './screens/StockItemVouchers';
import { DayBook } from './screens/DayBook';
import { LedgerVouchers, OtherVoucher, type OtherType } from './screens/OtherVouchers';
import { ItemScreen, UnitScreen } from './screens/Inventory';
import { LedgerScreen } from './screens/LedgerScreen';
import { SalesVoucher } from './screens/SalesVoucher';
import { SetupChain } from './screens/SetupChain';
import { TrialBalance } from './screens/TrialBalance';
import { VoucherTypeScreen } from './screens/VoucherTypeScreen';
import { ChartOfAccounts, ProfitAndLoss } from './screens/Reports';

export type Screen = 'gateway' | 'create' | 'company' | 'features' | 'gst' | 'ledger' | 'unit' | 'item' | 'sales' | 'approvals' | 'daybook' | 'tb' | 'setup' | 'lv' | 'pl' | 'coa' | 'vouchertype' | 'stockvch' | OtherType;
const OTHERS: OtherType[] = ['receipt', 'journal', 'credit_note', 'debit_note', 'sales_order', 'delivery_note'];
export type Go = (s: Screen) => void;

const GATEWAY: { section: string; items: { key: string; label: string; screen: Screen }[] }[] = [
  { section: 'Masters', items: [{ key: 'C', label: 'Create', screen: 'create' }, { key: 'H', label: 'Chart of Accounts', screen: 'coa' }] },
  { section: 'Transactions', items: [
    { key: 'V', label: 'Vouchers: Sales (F8)', screen: 'sales' }, { key: 'O', label: 'Order: Sales Order (Ctrl+F8)', screen: 'sales_order' },
    { key: 'N', label: 'Note: Delivery Note (Alt+F8)', screen: 'delivery_note' }, { key: 'R', label: 'Receipt (F6)', screen: 'receipt' },
    { key: 'J', label: 'Journal (F7)', screen: 'journal' }, { key: 'E', label: 'Entry: Credit Note (Alt+F6)', screen: 'credit_note' },
    { key: 'B', label: 'Bill raise: Debit Note (Alt+F5)', screen: 'debit_note' }, { key: 'D', label: 'Day Book', screen: 'daybook' },
  ] },
  { section: 'Control (ours, not in Tally)', items: [{ key: 'A', label: 'Approvals', screen: 'approvals' }, { key: 'S', label: 'Setup chain', screen: 'setup' }] },
  { section: 'Reports', items: [{ key: 'P', label: 'Profit & Loss A/c', screen: 'pl' }, { key: 'T', label: 'Trial Balance', screen: 'tb' }, { key: 'L', label: 'Ledger Vouchers', screen: 'lv' }, { key: 'K', label: 'Stock Item Vouchers', screen: 'stockvch' }] },
];

export function App() {
  const [stack, setStack] = useState<Screen[]>(['gateway']);
  const [user, setU] = useState<UserCode>(currentUser());
  const [alterId, setAlterId] = useState<string | null>(null); // Day Book → Enter: Alter opens the Sales voucher with it
  const screen = stack[stack.length - 1];
  const company = useLoad(() => get<Company | null>('/api/company'), [screen]);
  const mode = useLoad(() => get<{ approvals: boolean }>('/api/mode'));
  const approvals = mode.data?.approvals ?? false; // off: like Tally, the executive's save posts at once
  const go: Go = (s) => setStack((st) => [...st, s]);
  const back = () => setStack((st) => (st.length > 1 ? st.slice(0, -1) : st));

  useEffect(() => {
    const k = (e: KeyboardEvent) => {
      const typing = (e.target as HTMLElement)?.closest('input, select, textarea');
      if (e.key === 'Escape') return back();
      const fkey: Record<string, Screen> = { F8: e.ctrlKey ? 'sales_order' : e.altKey ? 'delivery_note' : 'sales', F6: e.altKey ? 'credit_note' : 'receipt', F7: 'journal', ...(e.altKey ? { F5: 'debit_note' as Screen } : {}) };
      if (fkey[e.key]) {
        e.preventDefault();
        return go(fkey[e.key]);
      }
      if (screen === 'gateway' && !typing && !e.ctrlKey && !e.altKey) {
        const hit = GATEWAY.flatMap((g) => g.items).find((i) => i.key === e.key.toUpperCase());
        if (hit) go(hit.screen);
      }
    };
    window.addEventListener('keydown', k);
    return () => window.removeEventListener('keydown', k);
  });

  const switchUser = (u: UserCode) => {
    setUser(u);
    setU(u);
  };
  const co = company.data;

  return (
    <div className="app">
      <header className="topbar">
        <span className="topbar__brand">Aikyat · Tally maker</span>
        <span className="topbar__company">{co ? `${co.name}${co.branch ? ` · GSTIN ${co.branch.gstin}` : ' · GST not set up'}` : 'No company yet'}</span>
        <span className="topbar__date">{co ? `Books from ${showDate(co.booksFrom)}` : ''}</span>
        {!approvals && <span className="topbar__date">Accounts Executive</span>}
        {approvals && <span className="topbar__user" role="group" aria-label="Who is working">
          <span className="topbar__role-label" aria-hidden="true">Role</span>
          <button className={user === 'ae' ? 'on' : ''} onClick={() => switchUser('ae')}>Accounts Executive (maker)</button>
          <button className={user === 'am' ? 'on' : ''} onClick={() => switchUser('am')}>Accounts Manager (checker)</button>
        </span>}
      </header>
      <main className="main">
        {screen === 'gateway' && (
          <section className="gateway">
            <h1>Gateway of Tally</h1>
            {GATEWAY.filter((g) => approvals || !g.section.startsWith('Control')).map((g) => (
              <div key={g.section} className="gateway__group">
                <h2>{g.section}</h2>
                {g.items.map((i) => (
                  <button key={i.key} className="gateway__item" onClick={() => go(i.screen)}>
                    <u>{i.label[0]}</u>
                    {i.label.slice(1)}
                  </button>
                ))}
              </div>
            ))}
          </section>
        )}
        {screen === 'create' && <CreateMenu go={go} company={co ?? null} />}
        {screen === 'company' && <CompanyScreen onDone={() => go('features')} />}
        {screen === 'features' && <FeaturesScreen onDone={() => (company.data?.branch ? back() : go('gst'))} />}
        {screen === 'gst' && <GstScreen onDone={back} />}
        {screen === 'ledger' && <LedgerScreen />}
        {screen === 'unit' && <UnitScreen />}
        {screen === 'item' && <ItemScreen />}
        {screen === 'vouchertype' && <VoucherTypeScreen code="SALES" />}
        {screen === 'sales' && <SalesVoucher user={approvals ? user : 'ae'} alterId={alterId} onAltered={() => setAlterId(null)} />}
        {screen === 'approvals' && <Approvals user={user} />}
        {screen === 'stockvch' && <StockItemVouchers />}
        {screen === 'daybook' && <DayBook user={approvals ? user : 'ae'} approvals={!!approvals} onAlter={(id) => (setAlterId(id), go('sales'))} />}
        {screen === 'tb' && <TrialBalance />}
        {screen === 'pl' && <ProfitAndLoss />}
        {screen === 'coa' && <ChartOfAccounts />}
        {screen === 'setup' && <SetupChain />}
        {screen === 'lv' && <LedgerVouchers />}
        {OTHERS.includes(screen as OtherType) && <OtherVoucher key={screen} type={screen as OtherType} user={approvals ? user : 'ae'} />}
      </main>
      <aside className="keys" aria-label="Keys">
        <button onClick={back}><kbd>Esc</kbd><span className="sr">: </span>Back</button>
        <button onClick={() => go('sales')}><kbd>F8</kbd><span className="sr">: </span>Sales</button>
        <button onClick={() => go('receipt')}><kbd>F6</kbd><span className="sr">: </span>Receipt</button>
        <button onClick={() => go('journal')}><kbd>F7</kbd><span className="sr">: </span>Journal</button>
        <button onClick={() => go('lv')}><kbd>L</kbd><span className="sr">: </span>Ledger Vouchers</button>
        <button onClick={() => go('create')}><kbd>C</kbd><span className="sr">: </span>Create</button>
        <button onClick={() => go('daybook')}><kbd>D</kbd><span className="sr">: </span>Day Book</button>
        <button onClick={() => go('tb')}><kbd>T</kbd><span className="sr">: </span>Trial Balance</button>
        {approvals && <button onClick={() => go('approvals')}><kbd>A</kbd><span className="sr">: </span>Approvals</button>}
      </aside>
    </div>
  );
}
