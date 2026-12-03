// Demo driver: replays the Ganesh Engineering scenario through our screens, visibly, one step at a time.
// Injected into the app page; every action goes through the real screens (labels, selects, the Accept button).
// Demo change for the meeting: the advance ledger is named "Ganesh" (was "Advance From Customers – Ganesh").
(() => {
  const ADV = 'Ganesh';
  const SPEED = { type: 18, field: 250, screen: 600 };
  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const until = async (fn, what, ms = 6000) => { const t0 = Date.now(); for (;;) { const v = fn(); if (v) return v; if (Date.now() - t0 > ms) throw new Error('not found: ' + what); await sleep(60); } };
  const byLabel = (l) => {
    for (const lab of document.querySelectorAll('label[for]')) if (lab.textContent.trim() === l) { const el = document.getElementById(lab.htmlFor); if (el) return el; }
    return document.querySelector(`[aria-label="${CSS.escape(l)}"]`);
  };
  const flash = (el) => { el.scrollIntoView({ block: 'center', behavior: 'smooth' }); el.style.outline = '3px solid #f59e0b'; setTimeout(() => (el.style.outline = ''), 700); };
  const setNative = (el, v) => { const proto = el.tagName === 'TEXTAREA' ? HTMLTextAreaElement.prototype : HTMLInputElement.prototype; Object.getOwnPropertyDescriptor(proto, 'value').set.call(el, v); el.dispatchEvent(new Event('input', { bubbles: true })); };
  const fill = async (l, v, el) => {
    el = el || (await until(() => byLabel(l), l)); flash(el); el.focus();
    v = String(v);
    if (el.type === 'date' || el.type === 'number' || SPEED.type === 0) setNative(el, v);
    else { setNative(el, ''); for (let i = 1; i <= v.length; i++) { setNative(el, v.slice(0, i)); await sleep(SPEED.type); } }
    el.dispatchEvent(new Event('change', { bubbles: true })); el.blur(); await sleep(SPEED.field);
  };
  const pick = async (l, t) => {
    const el = await until(() => { const e = byLabel(l); return e && [...e.options].some((o) => o.text.trim() === t || o.text.includes(t)) ? e : null; }, `${l} = ${t}`);
    const o = [...el.options].find((x) => x.text.trim() === t) || [...el.options].find((x) => x.text.includes(t));
    flash(el); Object.getOwnPropertyDescriptor(HTMLSelectElement.prototype, 'value').set.call(el, o.value);
    el.dispatchEvent(new Event('change', { bubbles: true })); await sleep(SPEED.field);
  };
  // Exact name first (ignoring the key letter in <kbd>), then "ends with", then "contains"; the main screen before the side keys.
  const button = (name) => {
    const all = [...document.querySelectorAll('main button'), ...document.querySelectorAll('button:not(main button)')];
    const label = (b) => { const c = b.cloneNode(true); c.querySelectorAll('kbd, .sr').forEach((k) => k.remove()); return c.textContent.replace(/\s+/g, ' ').trim(); };
    return all.find((b) => label(b) === name) || all.find((b) => label(b).endsWith(name)) || all.find((b) => label(b).includes(name));
  };
  const click = async (name) => { const b = await until(() => button(name), 'button ' + name); flash(b); b.click(); await sleep(SPEED.screen); };
  const home = async () => { for (let i = 0; i < 25 && !document.querySelector('.gateway'); i++) { const b = [...document.querySelectorAll('aside.keys button')].find((x) => x.textContent.includes('Back')); b.click(); await sleep(80); } };
  const go = async (...path) => { await home(); for (const t of path) await click(t); };
  const save = async () => {
    const b = await until(() => document.querySelector('.panel__foot .btn--primary:not([disabled])'), 'Accept');
    const msg = () => document.querySelector('.done, .problem');
    const before = msg(), beforeText = before?.textContent;
    flash(b); b.click();
    const r = await until(() => { const m = msg(); return m && (m !== before || m.textContent !== beforeText) && !document.querySelector('.panel__foot .btn--primary[disabled]') ? m : null; }, 'result', 10000);
    if (r.classList.contains('problem')) throw new Error(r.textContent);
    await sleep(SPEED.screen); return r.textContent;
  };
  const line = async (i, side, ledger, amt, bill) => {
    await pick(`Line ${i} side`, side); await pick(`Line ${i} particulars`, ledger);
    if (bill) { await sleep(400); await pick(`Line ${i} type of ref`, 'Agst Ref'); await pick(`Line ${i} bill`, bill); }
    await fill(`Line ${i} ${side === 'Dr' ? 'debit' : 'credit'}`, amt);
  };
  const activateIfAsked = async () => { await sleep(500); if (document.querySelector('.confirm')) { const q = document.querySelector('.confirm p').textContent; await click('Yes'); await sleep(400); return q; } return null; };
  const ledger = async (name, group, extra) => { await fill('Name', name); await pick('Under', group); await sleep(150); if (extra) await extra(); return save(); };

  const STEPS = [
    ['Company creation', async () => { await go('Create', 'Company');
      await fill('Company Name', 'Sahyadri Hydraulics Pvt Ltd'); await fill('Address', 'Plot 18, Peenya Industrial Area'); await fill('Address line 2', 'Bengaluru');
      await pick('State', 'Karnataka'); await fill('Pincode', '560058'); return save(); }],
    ['F11 Company Features', async () => { await until(() => byLabel('Enable Goods and Services Tax (GST)'), 'F11 screen');
      await pick('Enable Goods and Services Tax (GST)', 'Yes'); await pick('Enable Browser Access for Reports', 'Yes'); return save(); }],
    ['GST Details', async () => { await fill('GSTIN/UIN', '29AABCS4821K1Z5'); const r = await save();
      await sleep(1800); return r; }], // the GST screen goes back by itself 1.2 s after saving
    ['Ledgers: Sales, CGST, SGST, HDFC Bank', async () => { await go('Create', 'Ledger'); const out = [];
      out.push(await ledger('Sales – Domestic', 'Sales Accounts'));
      out.push(await ledger('Output CGST', 'Duties & Taxes', () => pick('Tax type', 'CGST')));
      out.push(await ledger('Output SGST', 'Duties & Taxes', () => pick('Tax type', 'SGST/UTGST')));
      out.push(await ledger('HDFC Bank', 'Bank Accounts')); return out.join(' | '); }],
    [`Ledgers: ${ADV} (advance), Sales Returns, Discount Allowed`, async () => { const out = [];
      out.push(await ledger(ADV, 'Current Liabilities'));
      out.push(await ledger('Sales Returns', 'Sales Accounts'));
      out.push(await ledger('Discount Allowed', 'Indirect Expenses', () => pick('GST applicability', 'Not Applicable'))); return out.join(' | '); }],
    ['Customer ledger: Ganesh Engineering', async () => ledger('Ganesh Engineering', 'Sundry Debtors', async () => {
      await fill('Default credit period', '30'); await fill('Address', '12, 3rd Main, Rajajinagar Industrial Estate'); await fill('Address line 2', 'Bengaluru');
      await pick('State', 'Karnataka'); await fill('Pincode', '560044'); await fill('PAN/IT No.', 'AAPFG7315M'); await fill('GSTIN/UIN', '29AAPFG7315M1ZQ'); })],
    ['Unit NOS and Stock Item Hydraulic Valve', async () => { await go('Create', 'Unit');
      await fill('Symbol', 'NOS'); await fill('Formal name', 'Numbers'); await fill('Unit Quantity Code (UQC)', 'NOS'); const a = await save();
      await go('Create', 'Stock Item');
      await fill('Name', 'Hydraulic Valve'); await pick('Units', 'NOS'); await fill('HSN/SAC', '8481'); await fill('Description', 'Valves'); await fill('GST Rate', '18');
      return a + ' | ' + (await save()); }],
    ['Sales Order SO 0391 (1-Nov)', async () => { await go('Order: Sales Order'); const q = await activateIfAsked();
      await fill('Date', '2026-11-01'); await fill('Due on', '2026-11-01');
      await fill('Order no.', 'SO 0391'); await fill('Mode/Terms of Payment', '30 Days'); await fill('Other References', 'Quotation confirmed');
      await fill('Item 1 quantity', '100'); await fill('Item 1 rate', '5000'); return (q ? `[${q} → Yes] ` : '') + (await save()); }],
    ['Receipt 1: advance ₹1,00,000 (1-Nov)', async () => { await go('Receipt (F6)');
      await fill('Date', '2026-11-01'); await line(1, 'Dr', 'HDFC Bank', 100000); await line(2, 'Cr', ADV, 100000); return save(); }],
    ['Delivery Note against SO 0391 (2-Nov)', async () => { await go('Note: Delivery Note'); const q = await activateIfAsked();
      await fill('Date', '2026-11-02'); await pick('Order no(s)', 'SO 0391'); await sleep(400); return (q ? `[${q} → Yes] ` : '') + (await save()); }],
    ['Sales invoice SI/26-27/0420 (2-Nov)', async () => { await go('Vouchers: Sales');
      await fill('Date', '2026-11-02'); await fill('Invoice no.', 'SI/26-27/0420'); await pick('Party A/c name', 'Ganesh Engineering');
      await pick('Delivery note no(s)', 'Delivery Note 1'); await pick('Sales ledger', 'Sales – Domestic');
      const g = document.querySelectorAll('table.grid input'); await fill(null, '100', g[0]); await fill(null, '5000', g[1]);
      await pick('Provide GST/e-Way Bill details', 'No'); await sleep(800); return save(); }],
    ['Journal 1: advance adjusted (2-Nov)', async () => { await go('Journal (F7)');
      await fill('Date', '2026-11-02'); await line(1, 'Dr', ADV, 100000); await line(2, 'Cr', 'Ganesh Engineering', 100000, 'SI/26-27/0420'); return save(); }],
    ['Credit Note: 5 valves returned (1-Dec)', async () => { await go('Entry: Credit Note');
      await fill('Date', '2026-12-01'); await sleep(400); await pick('Sales returns ledger', 'Sales Returns');
      await fill('Item 1 quantity', '5'); await fill('Item 1 rate', '5000');
      await fill('Narration', 'UAT step 8: 5 damaged units returned against SI/26-27/0420 dated 2-Nov-2026'); return save(); }],
    ['Debit Note: price +₹100 on 95 (1-Dec)', async () => { await go('Bill raise: Debit Note');
      await fill('Date', '2026-12-01'); await sleep(300); await fill('Increase in value (taxable)', '9500');
      await fill('Narration', 'UAT step 9: price escalation Rs 100 on 95 units kept, against SI/26-27/0420'); return save(); }],
    ['Journal 2: discount ₹10,000 (2-Dec)', async () => { await go('Journal (F7)');
      await fill('Date', '2026-12-02'); await line(1, 'Dr', 'Discount Allowed', 10000); await line(2, 'Cr', 'Ganesh Engineering', 10000, 'SI/26-27/0420');
      await fill('Narration', 'UAT step 10: prompt-payment discount approved by Sales Manager; no GST change'); return save(); }],
    ['Receipt 2: balance ₹4,61,710 by NEFT (2-Dec)', async () => { await go('Receipt (F6)');
      await fill('Date', '2026-12-02'); await line(1, 'Dr', 'HDFC Bank', 461710); await line(2, 'Cr', 'Ganesh Engineering', 461710, 'SI/26-27/0420');
      await pick('Provide bank allocations', 'Yes'); await pick('Transaction Type', 'e-Fund Transfer'); await fill('Inst Date', '2026-12-02');
      await fill('Narration', 'UAT step 11: balance received by NEFT, allocated to SI/26-27/0420; nothing left open'); return save(); }],
    ['Report: Ganesh Engineering ledger', async () => { await go('Ledger Vouchers'); await pick('Name of ledger', 'Ganesh Engineering'); await sleep(800); return document.querySelector('main').innerText.split('\n').filter((x) => /Closing|Total/i.test(x)).join(' | '); }],
    ['Report: Trial Balance', async () => { await go('Trial Balance'); await sleep(800); return [...document.querySelectorAll('tr.total')].map((r) => r.innerText.replace(/\s+/g, ' ')).join(' | '); }],
    ['Report: Profit & Loss A/c', async () => { await go('Profit & Loss A/c'); await sleep(800); return [...document.querySelectorAll('.pl tr')].map((r) => r.innerText.replace(/\s+/g, ' ')).filter((x) => /Nett|Gross Profit c/.test(x)).join(' | '); }],
    ['Report: Chart of Accounts', async () => { await go('Chart of Accounts'); await sleep(800); return document.querySelector('.panel__sub').textContent; }],
  ];
  let next = 0;
  window.DEMO = {
    list: () => STEPS.map((s, i) => `${i + 1}. ${s[0]}${i === next ? '   ← next' : ''}`).join('\n'),
    /** Runs the next step (or step n, 1-based) and reports what the screen said. */
    async step(n) { const i = n ? n - 1 : next; const [name, f] = STEPS[i]; try { const r = await f(); next = i + 1; return `✓ ${i + 1}. ${name}: ${r}`; } catch (e) { return `✗ ${i + 1}. ${name}: ${e.message}`; } },
    /** Runs steps from..to without pausing (stops at the first failure). */
    async run(from = next + 1, to = STEPS.length) { const out = []; for (let n = from; n <= to; n++) { const r = await this.step(n); out.push(r); if (r.startsWith('✗')) break; } return out.join('\n'); },
    speed(s) { Object.assign(SPEED, s); return SPEED; },
    get next() { return next + 1; },
  };
  return 'DEMO ready: ' + STEPS.length + ' steps';
})();
