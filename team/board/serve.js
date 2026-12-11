#!/usr/bin/env node
// The TALLY_Accounting live board: node team/board/serve.js  → http://localhost:5190
// Plain Node, no packages. Reads the team's files and pushes a fresh status to the page whenever one changes
// (server-sent events), so the page updates by itself. It writes only when Bijay answers a question
// (team/questions.json, a line in team/decisions.md and team/log.jsonl). History is built from the same files plus daily/*.md.
//
// Sources: team/events_index.json (the 149 events), 02_events/status.csv (status per event), team/log.jsonl (hooks),
// team/results/T*.md (results and reviews), team/lessons.md, team/gaps.md, team/reports/*.md, and Claude Code's own
// task list in ~/.claude/tasks/<team>/ (read best-effort: its file format is Claude Code's, not ours).
const http = require('http');
const fs = require('fs');
const os = require('os');
const path = require('path');

const ROOT = path.resolve(__dirname, '..', '..');
const TEAM = path.join(ROOT, 'team');
const PORT = Number(process.env.BOARD_PORT || 5190);
const TASKS_HOME = path.join(os.homedir(), '.claude', 'tasks');

const ROSTER = [
  { n: 0, name: 'lead', type: 'lead', role: 'Orchestrator' },
  { n: 1, name: 'analyst', type: 'tally-analyst', role: 'How Tally does it' },
  { n: 2, name: 'ui', type: 'tally-ui', role: 'Screens' },
  { n: 3, name: 'external', type: 'external-analyst', role: 'External engine & P&C (Aryan, Shivaprasad)' },
  { n: 4, name: 'own', type: 'own-backend', role: 'Our backend (backend_own)' },
  { n: 5, name: 'integration', type: 'integration', role: 'Integration (both backends)' },
  { n: 6, name: 'qa', type: 'qa', role: 'Tests and reports' },
  { n: 7, name: 'reviewer', type: 'accounting-reviewer', role: 'Accounting check' },
  { n: 8, name: 'tracker', type: 'tally-tracker', role: 'Progress and lessons' },
];

const read = (p, d = '') => { try { return fs.readFileSync(p, 'utf8'); } catch { return d; } };
const mtime = (p) => { try { return fs.statSync(p).mtimeMs; } catch { return 0; } };

function csv(text) {
  const lines = text.split(/\r?\n/).filter(Boolean);
  const head = (lines.shift() || '').split(',');
  return lines.map((line) => {
    const cells = []; let cur = '', q = false;
    for (const ch of line) {
      if (ch === '"') q = !q; else if (ch === ',' && !q) { cells.push(cur); cur = ''; } else cur += ch;
    }
    cells.push(cur);
    return Object.fromEntries(head.map((h, i) => [h, cells[i] ?? '']));
  });
}

function events() {
  let index = [];
  try { index = JSON.parse(read(path.join(TEAM, 'events_index.json'), '{}')).events || []; } catch { index = []; }
  const status = Object.fromEntries(csv(read(path.join(ROOT, '02_events', 'status.csv'))).map((r) => [r.event_id, r]));
  const ids = index.length ? index.map((e) => e.id) : Object.keys(status);
  return ids.map((id) => {
    const e = index.find((x) => x.id === id) || {};
    const s = status[id] || {};
    return { id, area: e.area || '', name: e.name || '', status: s.status || 'todo', updated: s.updated || '', gap: s.gap || '', note: s.note || '' };
  });
}

function log() {
  return read(path.join(TEAM, 'log.jsonl')).split(/\r?\n/).filter(Boolean).map((l) => { try { return JSON.parse(l); } catch { return null; } }).filter(Boolean);
}

function results() {
  const dir = path.join(TEAM, 'results');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => /^T.+\.md$/.test(f)); } catch { files = []; }
  return files.map((f) => {
    const t = read(path.join(dir, f));
    const field = (k) => (t.match(new RegExp(`^${k}:\\s*(.*)$`, 'm')) || [])[1] || '';
    const reviews = (t.match(/^Review:.*$/gm) || []);
    return {
      task: f.replace(/\.md$/, ''), title: (t.match(/^#\s*(.*)$/m) || [])[1] || '', agent: field('Agent'), event: field('Event'), result: field('Result'),
      reviews: reviews.length, redo: reviews.filter((r) => /^Review:\s*fail/i.test(r)).length,
      firstPass: reviews.length ? /^Review:\s*pass/i.test(reviews[0]) : null, passed: reviews.length ? /^Review:\s*pass/i.test(reviews[reviews.length - 1]) : null,
      lastReview: reviews[reviews.length - 1] || '', updated: mtime(path.join(dir, f)),
    };
  }).sort((a, b) => b.updated - a.updated);
}

function lessons() {
  const t = read(path.join(TEAM, 'lessons.md'));
  return t.split(/^## /m).slice(1).filter((b) => /^L-\d+/.test(b)).map((b) => {
    const head = b.split(/\r?\n/)[0];
    const [id, ...rule] = head.split('·');
    const f = (k) => (b.match(new RegExp(`^- ${k}:\\s*(.*)$`, 'm')) || [])[1] || '';
    return { id: id.trim(), rule: rule.join('·').trim(), area: f('Area'), screen: f('Screen'), failed: f('Failed'), brokenAgain: Number(f('Broken again') || 0) };
  });
}

function gaps() {
  const rows = read(path.join(TEAM, 'gaps.md')).split(/\r?\n/).filter((l) => /^\|\s*[EP]\d+/.test(l));
  return rows.map((l) => {
    const c = l.split('|').slice(1, -1).map((x) => x.trim());
    return { id: c[0], gap: c[1], owner: c[2], events: c[3], opened: c[4], state: c[5] };
  });
}

function reports() {
  const dir = path.join(TEAM, 'reports');
  let files = [];
  try { files = fs.readdirSync(dir).filter((f) => f.endsWith('.md') && f !== 'README.md'); } catch { files = []; }
  return files.map((f) => {
    const t = read(path.join(dir, f));
    return { file: f, title: ((t.match(/^#\s*(.*)$/m) || [])[1] || f), result: ((t.match(/^Result:\s*(.*)$/m) || [])[1] || ''), updated: mtime(path.join(dir, f)) };
  });
}

// Claude Code's shared task list. Best-effort: the newest team folder, every JSON file in it.
function claudeTasks() {
  let dirs = [];
  try { dirs = fs.readdirSync(TASKS_HOME).map((d) => path.join(TASKS_HOME, d)).filter((d) => fs.statSync(d).isDirectory()); } catch { return { team: null, tasks: [] }; }
  if (!dirs.length) return { team: null, tasks: [] };
  dirs.sort((a, b) => mtime(b) - mtime(a));
  const dir = dirs[0];
  const out = [];
  const walk = (p) => {
    for (const f of fs.readdirSync(p)) {
      const full = path.join(p, f);
      if (fs.statSync(full).isDirectory()) walk(full);
      else if (f.endsWith('.json')) {
        try {
          const j = JSON.parse(read(full));
          const list = Array.isArray(j) ? j : Array.isArray(j.tasks) ? j.tasks : [j];
          for (const t of list) if (t && (t.subject || t.title || t.id)) out.push({ id: String(t.id ?? ''), subject: t.subject || t.title || '', status: t.status || '', owner: t.owner || t.assignee || '', blockedBy: t.blockedBy || t.blocked_by || [] });
        } catch { /* not a task file */ }
      }
    }
  };
  try { walk(dir); } catch { /* ignore */ }
  return { team: path.basename(dir), tasks: out };
}


// ---- plan stages, "needs you", for the simple report view ----
function cells(line) { return line.split('|').slice(1, -1).map((x) => x.trim()); }

function stages(lg, res, ct) {
  const plan = read(path.join(TEAM, 'plan.md'));
  const start = plan.search(/^## Phase/m);
  if (start < 0) return { title: '', rows: [] };
  const rest = plan.slice(start);
  const end = rest.slice(3).search(/^## /m);
  const sec = end < 0 ? rest : rest.slice(0, end + 3);
  const title = (sec.match(/^## (.*)$/m) || [])[1] || '';
  const rows = sec.split(/\r?\n/).filter((l) => /^\|\s*\d/.test(l)).map(cells);
  const subjects = (t) => t.replace(/`/g, '').trim();
  const out = rows.map((c) => ({ id: c[0], subject: subjects(c[1] || ''), who: (c[2] || '').split('(')[0].trim(), waits: c[3] || '', doneWhen: c[4] || '' }));
  for (const r of out) {
    const rf0 = res.find((x) => x.title.includes(r.subject));
    const done = lg.some((x) => x.event === 'TaskCompleted' && !x.blocked && x.subject === r.subject);
    const created = lg.some((x) => x.event === 'TaskCreated' && !x.blocked && x.subject === r.subject);
    const t = ct.tasks.find((x) => x.subject === r.subject);
    if (rf0 && /^\**\s*blocked/i.test(rf0.result)) r.state = 'Blocked';
    else if (done || (t && /complete/i.test(t.status))) r.state = 'Done';
    else if (rf0) r.state = 'Reported';
    else if ((t && /progress/i.test(t.status)) || created) r.state = 'In progress';
    else if (/bijay/i.test(r.waits)) r.state = 'Needs you';
    else r.state = 'Not started';
    const rf = res.find((x) => x.title.includes(r.subject));
    r.result = rf ? rf.result : '';
    r.file = rf ? rf.task : '';
  }
  for (const r of out) if (r.state === 'Not started' || r.state === 'Needs you') {
    const deps = (r.waits.match(/\d+\.\d+/g) || []).filter((d) => out.find((o) => o.id === d && o.state !== 'Done'));
    if (deps.length && r.state === 'Not started') r.state = `Waiting on ${deps.join(', ')}`;
  }
  return { title, rows: out, done: out.filter((r) => r.state === 'Done').length };
}

function needsYou(st, qs) {
  const items = [];
  if (qs && qs.length) for (const q of qs.filter((x) => x.status === 'open')) items.push({ kind: q.kind || 'Decide', title: q.title, detail: q.problem, id: q.id });
  const daily = read(path.join(TEAM, 'reports', 'daily.md'));
  const m = qs && qs.length ? null : daily.match(/^## Conflicts[^\n]*\n([\s\S]*?)(?=^## |$(?![\s\S]))/m);
  if (m) for (const l of m[1].split(/\r?\n/).filter((x) => /^- /.test(x))) {
    const t = l.replace(/^- /, '');
    const head = (t.match(/^\*\*(.+?)\*\*:?\s*/) || [])[1] || 'Decision';
    items.push({ kind: 'Decide', title: head.replace(/:$/, ''), detail: t.replace(/^\*\*.+?\*\*:?\s*/, '').replace(/`/g, '') });
  }
  if (!(qs && qs.length)) for (const r of st.rows.filter((x) => x.state === 'Needs you' || x.state === 'Blocked')) items.push({ kind: 'Approve', title: `${r.id} · ${r.subject.replace(/^\[[^\]]+\]\s*/, '')}`, detail: r.state === 'Blocked' ? r.result : r.waits });
  const tv = read(path.join(TEAM, 'parity', 'to_verify.md')).split(/\r?\n/);
  const head = tv.find((l) => /^\|\s*#\s*\|/.test(l) && /Answer/i.test(l));
  const ai = head ? cells(head).findIndex((h) => /answer/i.test(h)) : -1;
  const checks = tv.filter((l) => /^\|\s*V-\d+/.test(l)).map(cells);
  const open = checks.filter((c) => ai < 0 || !(c[ai] || '').trim() || /to verify/i.test(c[ai] || '')).length;
  return { items, tallyChecks: { total: checks.length, open } };
}

// ---- questions for Bijay: read, and answer from the board ----
const QFILE = path.join(TEAM, 'questions.json');
function questions() {
  try { return JSON.parse(read(QFILE, '{"questions":[]}')).questions || []; } catch { return []; }
}
function answer(body) {
  const id = String(body.id || ''), choice = String(body.choice || '').slice(0, 20), note = String(body.note || '').slice(0, 2000);
  const doc = JSON.parse(read(QFILE, '{"questions":[]}'));
  const q = (doc.questions || []).find((x) => x.id === id);
  if (!q) return { ok: false, error: 'unknown question' };
  if (!choice && !note) return { ok: false, error: 'pick an option or write a note' };
  if (choice && !(q.options || []).some((o) => o.key === choice)) return { ok: false, error: 'unknown option' };
  const at = new Date().toISOString();
  q.status = 'answered';
  q.answer = { choice, label: (q.options || []).find((o) => o.key === choice)?.label || '', note, by: 'Bijay', at };
  const tmp = QFILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(doc, null, 2));
  fs.renameSync(tmp, QFILE);
  const line = `| ${at.slice(0, 10)} | ${q.id} ${q.title.replace(/\|/g, '/')} → ${choice ? choice + ' (' + q.answer.label + ')' : 'note'}${note ? ': ' + note.replace(/\r?\n/g, ' ').replace(/\|/g, '/') : ''} | Answered on the board | Bijay |\n`;
  try { fs.appendFileSync(path.join(TEAM, 'decisions.md'), line); } catch { /* decisions log is best effort */ }
  try { fs.appendFileSync(path.join(TEAM, 'log.jsonl'), JSON.stringify({ t: at, event: 'Answered', task_id: null, subject: `${q.id} → ${choice || 'note'}`, teammate: 'Bijay' }) + '\n'); } catch { /* ignore */ }
  return { ok: true, question: q };
}


// ---- history: everything done, newest first, from files the team already writes ----
const MON = { Jan: '01', Feb: '02', Mar: '03', Apr: '04', May: '05', Jun: '06', Jul: '07', Aug: '08', Sep: '09', Oct: '10', Nov: '11', Dec: '12' };
const localDay = (d) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
const strip = (s) => String(s || '').replace(/\*\*(.+?)\*\*/g, '$1').replace(/`([^`]+)`/g, '$1').replace(/\[([^\]]+)\]\([^)]*\)/g, '$1').trim();
function history(lg, res, qs) {
  const out = [];
  const add = (e) => { const d = e.t ? new Date(e.t) : null; out.push({ ...e, day: e.day || (d ? localDay(d) : ''), sort: e.sort ?? (d ? d.getTime() : 0) }); };
  const byTask = Object.fromEntries(res.map((r) => [r.task, r]));
  const finished = new Set();
  let lastStop = '';
  for (const x of lg) {
    const who = x.teammate || 'lead';
    if (x.event === 'TaskCreated') add({ t: x.t, kind: 'started', who, title: x.subject || '' });
    else if (x.event === 'TaskCompleted' && x.blocked) {
      const k = `${x.task_id}|${x.reason}`;
      if (k === lastStop && out.length && out[out.length - 1].kind === 'stopped') { out[out.length - 1].times++; continue; }
      lastStop = k; add({ t: x.t, kind: 'stopped', who, title: x.subject || '', detail: x.reason || '', times: 1 });
    } else if (x.event === 'TaskCompleted') {
      const r = byTask['T' + x.task_id]; const again = finished.has('T' + x.task_id); finished.add('T' + x.task_id);
      add({ t: x.t, kind: /^BLOCKED/i.test((r && r.result) || '') ? 'blocked' : 'finished', who, title: x.subject || '', detail: r ? r.result : '', file: r ? `results/${r.task}.md` : '', review: r ? r.lastReview : '', again });
    } else if (x.event === 'Answered') {
      const id = String(x.subject || '').split(' ')[0], q = qs.find((y) => y.id === id);
      add({ t: x.t, kind: 'answered', who: 'Bijay', title: q ? `${q.id} ${q.title}` : x.subject, detail: q && q.answer ? `${q.answer.choice ? q.answer.choice + ' · ' + q.answer.label : ''}${q.answer.note ? (q.answer.choice ? ' — ' : '') + q.answer.note : ''}` : '' });
    }
  }
  // results written without a hook (subagents in the desktop app, or a hook that did not fire)
  for (const r of res) if (!finished.has(r.task)) add({ t: new Date(r.updated).toISOString(), kind: /^BLOCKED/i.test(r.result) ? 'blocked' : 'reported', who: r.agent || '?', title: r.title.replace(/^T\S+\s*·\s*/, ''), detail: r.result, file: `results/${r.task}.md`, review: r.lastReview });
  for (const q of qs) if (q.status === 'closed' && q.closedAt) add({ t: q.closedAt, kind: 'acted', who: 'lead', title: `${q.id} ${q.title}`, detail: q.done || '' });
  // team decisions (rows answered on the board are already in the log)
  for (const line of read(path.join(TEAM, 'decisions.md')).split(/\r?\n/)) {
    const c = line.startsWith('|') ? cells(line) : [];
    const m = c[0] && c[0].match(/^(\d{2})-(\w{3})-(\d{4})$/);
    if (!m || /Answered on the board/.test(c[2] || '')) continue;
    const day = `${m[3]}-${MON[m[2]] || '01'}-${m[1]}`;
    add({ day, sort: Date.parse(day + 'T23:59:00Z') - 1, kind: 'decision', who: c[3] || '', title: strip(c[1]), detail: strip(c[2]) });
  }
  // the daily notes: what was achieved each day, before and alongside the team
  let days = [];
  try { days = fs.readdirSync(path.join(ROOT, 'daily')).filter((f) => /^\d{4}-\d{2}-\d{2}\.md$/.test(f)); } catch { days = []; }
  for (const f of days) {
    const day = f.slice(0, 10); let on = false, n = 0;
    for (const line of read(path.join(ROOT, 'daily', f)).split(/\r?\n/)) {
      if (/^## /.test(line)) { on = /^## (Achieved|Built)/i.test(line); continue; }
      if (on && /^- /.test(line)) { n++; add({ day, sort: Date.parse(day + 'T12:00:00Z') - n, kind: 'daynote', who: 'Bijay + Claude', title: strip(line.slice(2)).slice(0, 400), detail: '', file: `daily/${f}` }); }
      else if (on && /^\s{2,}- /.test(line) && out.length && out[out.length - 1].kind === 'daynote') { const e = out[out.length - 1]; if (e.detail.length < 600) e.detail += (e.detail ? ' · ' : '') + strip(line.replace(/^\s+- /, '')); }
    }
  }
  return out.sort((a, b) => b.sort - a.sort).slice(0, 800);
}
function fileText(f) {
  const s = String(f || '');
  if (/^(results|reports|parity)\/[\w.-]+\.md$/.test(s)) return read(path.join(TEAM, s), null);
  if (/^daily\/[\w.-]+\.md$/.test(s)) return read(path.join(ROOT, s), null);
  return null;
}

function status() {
  const ev = events();
  const lg = log();
  const res = results();
  const ct = claudeTasks();
  const st = stages(lg, res, ct);
  const currentTeam = (lg.filter((x) => x.team).slice(-1)[0] || {}).team || null;
  const counts = { certified: 0, posts: 0, screen: 0, blocked: 0, todo: 0 };
  for (const e of ev) counts[e.status] = (counts[e.status] || 0) + 1;
  const areas = {};
  for (const e of ev) {
    const a = areas[e.area || 'Other'] || (areas[e.area || 'Other'] = { area: e.area || 'Other', total: 0, certified: 0, posts: 0, screen: 0, blocked: 0, todo: 0 });
    a.total++; a[e.status] = (a[e.status] || 0) + 1;
  }
  const agents = ROSTER.map((r) => {
    const mine = lg.filter((x) => (x.teammate || '').toLowerCase() === r.name);
    const last = mine[mine.length - 1];
    const myRes = res.filter((x) => (x.agent || '').toLowerCase() === r.name);
    const reviewed = myRes.filter((x) => x.firstPass !== null);
    const open = ct.tasks.filter((t) => (t.owner || '').toLowerCase() === r.name && /progress/i.test(t.status));
    const blockedNow = last && last.blocked;
    // Without hooks (subagents in the desktop app write no log), a results file still shows the agent has reported
    const lastRes = myRes[0];
    let state = 'Not started';
    if (open.length) state = 'Working';
    else if (blockedNow) state = 'Blocked';
    else if (last && last.event === 'TeammateIdle') state = 'Idle';
    else if (last && (!lastRes || Date.parse(last.t) > lastRes.updated)) state = 'Working';
    else if (lastRes) state = lastRes.passed === false ? 'Reported · review failed' : 'Reported';
    return {
      ...r, state, current: open[0]?.subject || (last && last.subject) || ((mine.filter((x) => x.event === 'TaskCompleted' && !x.blocked).slice(-1)[0] || {}).subject ? `last finished: ${(mine.filter((x) => x.event === 'TaskCompleted' && !x.blocked).slice(-1)[0]).subject}` : '') || (lastRes ? `${lastRes.task} · ${lastRes.result}` : ''), lastAt: last ? last.t : lastRes ? new Date(lastRes.updated).toISOString() : null,
      done: myRes.length, accepted: myRes.filter((x) => x.passed !== false).length, redo: myRes.reduce((s, x) => s + x.redo, 0),
      firstPass: reviewed.length ? Math.round(100 * reviewed.filter((x) => x.firstPass).length / reviewed.length) : null,
      blockedSteps: mine.filter((x) => x.blocked).length,
      inTeam: Boolean(currentTeam && mine.some((x) => x.team === currentTeam)),
    };
  });
  const reviewed = res.filter((x) => x.firstPass !== null);
  return {
    at: new Date().toISOString(),
    events: { total: ev.length, counts, areas: Object.values(areas).sort((a, b) => b.total - a.total), list: ev },
    agents,
    quality: {
      tasksDone: res.length, reviewed: reviewed.length, redo: res.reduce((s, x) => s + x.redo, 0),
      firstPass: reviewed.length ? Math.round(100 * reviewed.filter((x) => x.firstPass).length / reviewed.length) : null,
      blockedSteps: lg.filter((x) => x.blocked).length,
    },
    results: res.slice(0, 30), lessons: lessons(), gaps: gaps(), reports: reports(),
    feed: lg.slice(-40).reverse(), claude: ct,
    stages: st, needs: needsYou(st, questions()), team: currentTeam, questions: questions(), history: history(lg, res, questions()),
  };
}

// ---- server: page, JSON, and a live stream ----
const clients = new Set();
let lastSig = '';
function signature() {
  const files = [QFILE, path.join(TEAM, 'plan.md'), path.join(TEAM, 'reports', 'daily.md'), path.join(TEAM, 'parity', 'to_verify.md'), path.join(ROOT, '02_events', 'status.csv'), path.join(TEAM, 'log.jsonl'), path.join(TEAM, 'lessons.md'), path.join(TEAM, 'gaps.md'), path.join(TEAM, 'events_index.json'), path.join(TEAM, 'decisions.md')];
  const dirs = [path.join(TEAM, 'results'), path.join(TEAM, 'reports'), path.join(ROOT, 'daily')];
  let sig = files.map(mtime).join(',');
  for (const d of dirs) { try { sig += '|' + fs.readdirSync(d).map((f) => f + mtime(path.join(d, f))).join(','); } catch { /* none */ } }
  try { const ct = fs.readdirSync(TASKS_HOME); sig += '|' + ct.map((d) => d + mtime(path.join(TASKS_HOME, d))).join(','); } catch { /* none */ }
  return sig;
}
function push() {
  const sig = signature();
  if (sig === lastSig) return;
  lastSig = sig;
  const data = `data: ${JSON.stringify(status())}\n\n`;
  for (const res of clients) res.write(data);
}
setInterval(push, 1500); // polling the files' times works the same on Windows, OneDrive and Linux
setInterval(() => { for (const res of clients) res.write(': ping\n\n'); }, 20000);

http.createServer((req, res) => {
  if (req.url === '/events') {
    res.writeHead(200, { 'Content-Type': 'text/event-stream', 'Cache-Control': 'no-cache', Connection: 'keep-alive' });
    res.write(`data: ${JSON.stringify(status())}\n\n`);
    clients.add(res);
    req.on('close', () => clients.delete(res));
    return;
  }
  if (req.url === '/api/answer' && req.method === 'POST') {
    let raw = '';
    req.on('data', (c) => { raw += c; if (raw.length > 20000) req.destroy(); });
    req.on('end', () => {
      let out;
      try { out = answer(JSON.parse(raw || '{}')); } catch (e) { out = { ok: false, error: String(e.message || e) }; }
      res.writeHead(out.ok ? 200 : 400, { 'Content-Type': 'application/json' });
      res.end(JSON.stringify(out));
      lastSig = ''; push();
    });
    return;
  }
  if (req.url.startsWith('/api/file?')) {
    const f = new URL(req.url, 'http://x').searchParams.get('f');
    const t = fileText(f);
    res.writeHead(t === null ? 404 : 200, { 'Content-Type': 'text/plain; charset=utf-8' });
    res.end(t === null ? 'not found' : t);
    return;
  }
  if (req.url === '/api/status') {
    res.writeHead(200, { 'Content-Type': 'application/json' });
    res.end(JSON.stringify(status()));
    return;
  }
  if (req.url === '/' || req.url === '/index.html') {
    res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8' });
    res.end(read(path.join(__dirname, 'index.html')));
    return;
  }
  res.writeHead(404); res.end('not found');
}).listen(PORT, '127.0.0.1', () => console.log(`TALLY_Accounting board: http://localhost:${PORT}`));
