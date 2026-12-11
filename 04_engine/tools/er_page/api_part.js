// ───────────────────────────── the API (from the app's OpenAPI + real answers) ─────────────────────────────
const TID = n => (TABLES.find(t => t.name === n) || {}).id || n;
const SHORT = p => p.replace('/accounting-', '/');
const USE = {};
API.routes.forEach(r => [...r.reads, ...r.writes].forEach(t => {
  const w = r.writes.includes(t);
  USE[t] = (USE[t] ? USE[t] + ' · ' : '') + `<code>${r.method} ${esc(SHORT(r.path))}</code>${w ? ' (writes)' : ''}`;
}));
const J = v => esc(JSON.stringify(v, null, 2));
const stCls = s => s < 300 ? 'ok' : 'bad';
function exampleHTML(x, open) {
  const q = x.params ? '?' + Object.entries(x.params).map(([k, v]) => `${k}=${v}`).join('&') : '';
  const hdr = Object.entries(x.headers).map(([k, v]) => `${k}: ${v}`).join('\n');
  const code = x.response && x.response.detail && x.response.detail.code ? ` · <code>${esc(x.response.detail.code)}</code>` : '';
  return `<details class="ex"${open ? ' open' : ''}><summary><span class="st ${stCls(x.status)}">${x.status}</span> ${esc(x.step)}${code}</summary>
    <div class="pair"><div><div class="lbl">Request</div><pre class="js">${esc(x.method)} ${esc(x.path)}${esc(q)}\n${esc(hdr)}${x.body ? '\n\n' + J(x.body) : ''}</pre></div>
    <div><div class="lbl">Engine's answer · ${x.status}${x.trimmed ? ' · shortened' : ''}</div><pre class="js">${x.response === null ? '(empty)' : J(x.response)}</pre></div></div></details>`;
}
function tchips(ts, w) { return ts.map(t => `<button class="tchip${w ? ' w' : ''}" data-id="${TID(t)}">${t}</button>`).join(''); }
function routeHTML(r, i) {
  return `<div class="d route" id="route-${i}"><h2><span class="m ${r.deprecated ? 'dep' : r.method}">${r.method}</span>${esc(r.path)}<small>${esc(r.title)}${r.deprecated ? ' · deprecated' : ''}</small></h2>
    <div class="two"><div><div class="lbl">Business words (for the CA)</div><p>${r.biz}</p></div>
    <div><div class="lbl">Engineer words</div><p>${r.eng}</p>
      ${r.writes.length ? `<div>Writes: ${tchips(r.writes, true)}</div>` : '<div>Writes: nothing</div>'}${r.reads.length ? `<div>Reads: ${tchips(r.reads)}</div>` : ''}</div></div>
    ${r.params.length ? `<div class="lbl">Parameters</div><div class="tw"><table class="ftab">${r.params.map(p => `<tr><td>${esc(p.name)}${p.required ? ' <span class="req">*</span>' : ''}</td><td class="t">${esc(p.in)} · ${esc(p.type)}</td><td class="dv">${esc(p.desc || '')}</td></tr>`).join('')}</table></div>` : ''}
    ${r.body.length ? `<div class="lbl">Body: <code style="overflow-wrap:anywhere">${esc(r.bodyName.replace(/^backend__capabilities__w+?__schemas__/, ""))}</code> (<span class="req">*</span> required)</div><div class="tw"><table class="ftab">${r.body.map(f => `<tr><td>${esc(f.f)}${f.req ? ' <span class="req">*</span>' : ''}</td><td class="t">${esc(f.type)}</td><td class="dv">${esc(f.desc || '')}</td></tr>`).join('')}</table></div>` : ''}
    <div class="lbl">Answers</div><ul>${r.responses.map(x => `<li><span class="st ${stCls(+x.code)}">${esc(x.code)}</span> ${esc(x.desc)}</li>`).join('')}</ul>
    ${r.examples.length ? `<div class="lbl">Real examples (${r.examples.length})</div>${r.examples.map((x, k) => exampleHTML(x, k === 0 && i < 1)).join('')}` : '<p class="n"><i class="n">Not called in our run.</i></p>'}
  </div>`;
}
function renderApi() {
  const groups = [['billing', 'Billing: invoices, notes and number series'], ['inventory', 'Inventory: items, goods out and back'], ['banking', 'Banking: receipts and advances (10-Dec)'], ['tax', 'Tax: codes and registrations'], ['write', 'Books: the write door'], ['read', 'Books: reads to fill your screens'], ['setup', 'Books: set-up']];
  const R = API.routes;
  let h = `<h2 class="part" id="api-part">API, route by route</h2>
    <p class="lead">${R.length} routes under <code>/accounting-core</code>, <code>/accounting-billing</code>, <code>/accounting-tax</code>, <code>/accounting-inventory</code> and <code>/accounting-banking</code> (shortened below to <code>/core</code>, <code>/billing</code> …). An invoice goes to billing, its goods to inventory, a receipt to banking (which hands back the entry to post); a manual journal to <code>/core/entries</code>. Send the header <code>x-workspace-id: sales-uat</code> on every call. Each route shows what it means for the CA, the tables it touches, every field its body takes, and the engine's real answers from our run.</p>
    <div class="chips">${groups.map(([g, label]) => `<h4>${label}</h4>` + R.map((r, i) => r.group === g ? `<a class="tl" href="#route-${i}" style="text-decoration:none"><span class="m ${r.deprecated ? 'dep' : r.method}" style="min-width:0;margin-right:5px">${r.method}</span>${esc(SHORT(r.path))}</a>` : '').join('') + '<span class="sep"></span>').join('')}</div>`;
  groups.forEach(([g, label]) => { h += `<h2 class="sec" style="margin:26px 0 10px;font-size:15px">${label}</h2>` + R.map((r, i) => r.group === g ? routeHTML(r, i) : '').join(''); });
  h += `<h2 class="part" id="run-part">Event 001, both ways</h2>
    <p class="lead">Ganesh Engineering, 100 valves at ₹5,000, CGST and SGST 9% each. Expected: Dr Trade Receivables 5,90,000; Cr Sales – Domestic 5,00,000; Cr Output CGST 45,000; Cr Output SGST 45,000. <b>Part 1</b>: Aryan's original steps on <code>POST /core/entries</code> (SI/26-27/0420), then the refusals. <b>Part 2</b>: the same sale through billing (draft, the app's own key, the tax check, preview, approve), then the goods by their own call to inventory at cost 3,000 (Dr Cost of Goods Sold 3,00,000; Cr Inventory 3,00,000), a credit note for 10 valves, a debit note, goods on a delivery challan and their return; a second invoice paid through banking (advance 1,00,000, adjusted, then 4,90,000 received); set-up of a number series, a stock item and a P&amp;C customer; the cancels; and the never-silent checks. <b>${API.run.filter(x => x.ok).length} of ${API.run.length}</b> answers were what we expected.</p>
    <div class="d"><div class="tw"><table class="run"><tr><td><b>#</b></td><td><b>What we sent</b></td><td><b>Call</b></td><td><b>Answer</b></td><td><b>Expected?</b></td></tr>${API.run.map((x, n) => `${n === 0 || API.run[n - 1].part !== x.part ? `<tr><td colspan="5" style="background:var(--panel-2)"><b>${x.part === 1 ? 'Part 1 · his original steps, on /core/entries' : 'Part 2 · the new way: billing, tax, inventory, banking, set-up and P&amp;C (8-Dec to 10-Dec)'}</b></td></tr>` : ''}<tr><td>${n + 1}</td><td>${esc(x.step)}</td><td class="t">${esc(x.method)} ${esc(x.short)}</td><td><span class="st ${stCls(x.status)}">${x.status}</span> ${x.code ? `<code>${esc(x.code)}</code>` : ''} ${esc(x.result || '')}</td><td>${x.ok ? 'yes' : '<b>no</b>'}</td></tr>`).join('')}</table></div></div>`;
  h += `<h2 class="part" id="codes-part">Refusal codes</h2>
    <p class="lead">Every refusal is <code>422 {"detail": {"code", "reason"}}</code>; a read of something that is not there is 404; a temporary database fault is <code>503 database_busy</code> (send the same request again). A body of the wrong shape gets FastAPI's own 422, a list of the fields at fault. <span class="st bad">seen</span> marks the codes our run produced.</p>
    <div class="d"><div class="tw"><table>${API.codes.map(([g, cs]) => `<tr><td style="white-space:normal"><b>${esc(g)}</b></td><td style="white-space:normal;font-family:inherit">${cs.map(c => `<code>${esc(c)}</code>${API.seen[c] ? ' <span class="st bad">seen</span>' : ''}`).join(' · ')}</td></tr>`).join('')}</table></div></div>`;
  h += `<h2 class="part" id="find-part">What we found</h2>
    <div class="d"><h3>To send back to Aryan</h3><ul class="find">${API.findings.map(f => `<li>${f}</li>`).join('')}</ul>
    <h3>Our Sales voucher → a billing document (our reading, to agree)</h3>
    <div class="tw"><table class="ftab"><tr><td><b>Tally screen</b></td><td><b>Goes to</b></td><td style="font-family:inherit"><b>Note</b></td></tr>${API.tally.map(([a, b, c]) => `<tr><td>${esc(a)}</td><td class="t" style="white-space:normal">${esc(b)}</td><td class="dv" style="font-family:inherit">${c}</td></tr>`).join('')}</table></div></div>`;
  const el = document.getElementById('api');
  el.innerHTML = h;
  el.querySelectorAll('.tchip').forEach(b => b.onclick = () => { reveal(b.dataset.id); select(b.dataset.id); centerOn(byId[b.dataset.id]); canvas.scrollIntoView({ behavior: 'smooth', block: 'start' }); });
}
