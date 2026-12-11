const { chromium } = require('C:/Users/bijay/OneDrive/Desktop/role_wise_procure_to_pay/role-app-accounts-executive/app/sales/node_modules/playwright-core');
const OUT = 'C:/Users/bijay/OneDrive/Desktop/role_wise_procure_to_pay/december_start/team/results/T25_screens/';
const URL = 'http://localhost:5199/';
const log = [];
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
async function flow(page, tag, shots) {
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  await page.goto(URL); await wait(1200);
  await page.keyboard.press('v'); await wait(1200);
  const shot = async (n) => { if (shots.includes(n)) await page.screenshot({ path: `${OUT}${tag}_${n}.png`, fullPage: true }); };
  const active = () => page.evaluate(() => document.activeElement?.getAttribute('aria-label') || document.activeElement?.tagName);
  await shot('01_blank');
  log.push(`${tag} blank: party="${await page.inputValue('[aria-label="Party A/c name"]')}" ledger="${await page.inputValue('[aria-label="Sales ledger"]')}" item="${await page.inputValue('[aria-label="Item 1"]')}" focus=${await active()}`);
  const party = await page.$$eval('[aria-label="Party A/c name"] option', (o) => o.map((x) => [x.value, x.textContent]));
  const ganesh = party.find((p) => /Ganesh/.test(p[1])) || party.find((p) => p[0]);
  await page.selectOption('[aria-label="Party A/c name"]', ganesh[0]);
  await page.focus('[aria-label="Party A/c name"]'); await page.keyboard.press('Enter'); await wait(500);
  log.push(`${tag} after party Enter: dialog=${await page.getAttribute('.popup', 'aria-label')} focus=${await active()}`);
  await shot('02_dispatch');
  await page.keyboard.press('Control+a'); await wait(900);
  log.push(`${tag} after Ctrl+A: dialog=${await page.getAttribute('.popup', 'aria-label').catch(() => null)}`);
  await shot('03_party_details');
  await page.keyboard.press('Enter'); await wait(500);
  log.push(`${tag} after Enter on Party Details: popup=${!!(await page.$('.popup'))} focus=${await active()}`);
  const led = await page.$$eval('[aria-label="Sales ledger"] option', (o) => o.map((x) => [x.value, x.textContent]));
  await page.selectOption('[aria-label="Sales ledger"]', led.find((l) => /Domestic/.test(l[1]))[0]);
  await page.keyboard.press('Enter'); await wait(300);
  log.push(`${tag} after Sales ledger Enter: focus=${await active()}`);
  const its = await page.$$eval('[aria-label="Item 1"] option', (o) => o.map((x) => [x.value, x.textContent]));
  await page.selectOption('[aria-label="Item 1"]', its.find((l) => /Hydraulic/.test(l[1]))[0]);
  await page.keyboard.press('Enter'); await wait(300);
  log.push(`${tag} after Item Enter: focus=${await active()}`);
  await page.keyboard.type('100'); await page.keyboard.press('Enter'); await wait(400);
  const rate = await page.inputValue('[aria-label="Rate 1"]');
  if (!rate) await page.keyboard.type('5000');
  log.push(`${tag} rate offered="${rate}"`);
  await page.keyboard.press('Enter'); await wait(400);
  log.push(`${tag} after Rate Enter: focus=${await active()}`);
  await page.keyboard.press('Enter'); await wait(500); // End of List on item 2
  log.push(`${tag} after End of List (items): focus=${await active()}`);
  await page.keyboard.press('Enter'); await wait(500); // End of List on ledger line
  log.push(`${tag} after End of List (ledgers): focus=${await active()}`);
  await shot('04_lines');
  await page.selectOption('[aria-label="Provide GST/e-Way Bill details"]', 'yes');
  await page.keyboard.press('Enter'); await wait(500);
  log.push(`${tag} after GST Yes Enter: dialog=${await page.getAttribute('.popup', 'aria-label')}`);
  await shot('05_additional_details');
  await page.keyboard.press('Control+a'); await wait(500);
  log.push(`${tag} after Ctrl+A: dialog=${await page.getAttribute('.popup', 'aria-label').catch(() => null)} focus=${await active()}`);
  await page.keyboard.type('30'); await wait(700);
  await shot('06_billwise');
  await page.keyboard.press('Enter'); await wait(500);
  log.push(`${tag} after Enter on Credit days: popup=${!!(await page.$('.popup'))} focus=${await active()}`);
  await page.keyboard.type('Event 001 test, not saved'); await wait(500);
  await shot('07_filled');
  await page.keyboard.press('Control+h'); await wait(400);
  log.push(`${tag} Ctrl+H: dialog=${await page.getAttribute('.popup', 'aria-label')}`);
  await shot('08_change_mode');
  await page.keyboard.press('Escape'); await wait(300);
  log.push(`${tag} Esc from mode box: popup=${!!(await page.$('.popup'))} still on voucher=${!!(await page.$('.vch-top'))}`);
  await page.keyboard.press('F2'); await wait(300);
  log.push(`${tag} F2: dialog=${await page.getAttribute('.popup', 'aria-label')}`);
  await shot('09_date');
  await page.keyboard.press('Escape'); await wait(300);
  await page.keyboard.press('Control+i'); await wait(300);
  log.push(`${tag} Ctrl+I: dialog=${await page.getAttribute('.popup', 'aria-label')}`);
  await shot('10_more_details');
  await page.keyboard.press('Escape'); await wait(300);
  await page.click('[aria-label="Switch backend"]'); await wait(300);
  await page.keyboard.press('Enter'); await wait(500);
  log.push(`${tag} switch: dialog=${await page.getAttribute('.popup', 'aria-label')} problem=${await page.textContent('.popup .problem').catch(() => null)}`);
  await shot('11_switch');
  await page.keyboard.press('Escape'); await wait(300);
  log.push(`${tag} errors: ${errors.length ? errors.join(' | ') : 'none'}`);
  const overflow = await page.evaluate(() => document.documentElement.scrollWidth > window.innerWidth);
  log.push(`${tag} sideways scroll: ${overflow}`);
}
(async () => {
  const browser = await chromium.launch({ executablePath: 'C:/Users/bijay/AppData/Local/ms-playwright/chromium-1255/chrome-win64/chrome.exe' });
  const all = ['01_blank', '02_dispatch', '03_party_details', '04_lines', '05_additional_details', '06_billwise', '07_filled', '08_change_mode', '09_date', '10_more_details', '11_switch'];
  for (const [tag, opts, shots] of [
    ['wide', { viewport: { width: 1440, height: 900 } }, all],
    ['phone', { viewport: { width: 390, height: 844 }, isMobile: true }, ['01_blank', '02_dispatch', '06_billwise', '07_filled']],
    ['dark', { viewport: { width: 1440, height: 900 }, colorScheme: 'dark' }, ['01_blank', '03_party_details', '06_billwise', '07_filled', '11_switch']],
  ]) {
    const ctx = await browser.newContext({ ...opts, colorScheme: opts.colorScheme ?? 'light' });
    const page = await ctx.newPage();
    try { await flow(page, tag, shots); } catch (e) { log.push(`${tag} FAILED: ${e.message.split('\n')[0]}`); await page.screenshot({ path: `${OUT}${tag}_fail.png`, fullPage: true }); }
    await ctx.close();
  }
  await browser.close();
  console.log(log.join('\n'));
})();
