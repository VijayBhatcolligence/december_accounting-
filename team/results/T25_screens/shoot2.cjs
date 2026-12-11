const { chromium } = require('C:/Users/bijay/OneDrive/Desktop/role_wise_procure_to_pay/role-app-accounts-executive/app/sales/node_modules/playwright-core');
const OUT = 'C:/Users/bijay/OneDrive/Desktop/role_wise_procure_to_pay/december_start/team/results/T25_screens/';
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
(async () => {
  const b = await chromium.launch({ executablePath: 'C:/Users/bijay/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe' });
  const page = await (await b.newContext({ viewport: { width: 1440, height: 900 } })).newPage();
  let body = null; let posts = 0;
  page.on('request', (r) => { if (r.url().includes('/api/sales-vouchers/preview')) body = r.postData(); if (r.method() === 'POST' && /\/api\/sales-vouchers$/.test(r.url())) posts++; });
  const active = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName);
  await page.goto('http://localhost:5199/'); await wait(1000); await page.keyboard.press('v'); await wait(1000);
  // item invoice body
  const opt = async (sel, re) => (await page.$$eval(`${sel} option`, (o) => o.map((x) => [x.value, x.textContent]))).find((x) => re.test(x[1]))[0];
  await page.selectOption('[aria-label="Party A/c name"]', await opt('[aria-label="Party A/c name"]', /Ganesh/));
  await page.selectOption('[aria-label="Sales ledger"]', await opt('[aria-label="Sales ledger"]', /Domestic/));
  await page.selectOption('[aria-label="Item 1"]', await opt('[aria-label="Item 1"]', /Hydraulic/));
  await page.fill('[aria-label="Quantity 1"]', '100'); await page.fill('[aria-label="Rate 1"]', '5000'); await wait(1200);
  console.log('item body keys:', Object.keys(JSON.parse(body)).join(','), '| details keys:', Object.keys(JSON.parse(body).details).join(','));
  console.log('item body:', body);
  // Accounting Invoice through the Change Voucher Mode box
  await page.keyboard.press('Control+h'); await wait(300);
  await page.keyboard.press('ArrowDown'); await page.keyboard.press('Enter'); await wait(400);
  console.log('mode now:', await page.textContent('.panel__sub'), 'focus=', await active());
  await page.focus('[aria-label="Party A/c name"]'); await page.keyboard.press('Enter'); await wait(400);
  await page.keyboard.press('Control+a'); await wait(700); await page.keyboard.press('Enter'); await wait(400);
  console.log('after Party Details:', 'focus=', await active());
  await page.selectOption('[aria-label="Particulars 1"]', await opt('[aria-label="Particulars 1"]', /AMC/));
  await page.fill('[aria-label="Amount 1"]', '60000'); await page.focus('[aria-label="Amount 1"]'); await page.keyboard.press('Enter'); await wait(500);
  await page.keyboard.press('Enter'); await wait(1200); // End of List
  console.log('after End of List:', 'dialog=', await page.getAttribute('.popup', 'aria-label').catch(() => null));
  await page.screenshot({ path: `${OUT}wide_12_accounting_invoice_billwise.png`, fullPage: true });
  await page.keyboard.press('Control+a'); await wait(400);
  console.log('after Ctrl+A:', 'focus=', await active(), 'accept POSTs sent:', posts);
  console.log('acct body:', body);
  await b.close();
})();
