#!/usr/bin/env node
/**
 * Unit, syntax, and preview-mockup verification suite for WellnessVibe WorkTracker.
 * Run: node tests/run-tests.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import assert from 'node:assert';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'src');

function readSrc(name) {
  return fs.readFileSync(path.join(srcDir, name), 'utf8');
}

// 1. Validate manifests & syntax of every .gs file and app.js.html
JSON.parse(readSrc('appsscript.json'));
JSON.parse(fs.readFileSync(path.join(rootDir, '.clasp.json'), 'utf8'));
const gsFiles = fs.readdirSync(srcDir).filter(f => f.endsWith('.gs'));
for (const f of gsFiles) {
  new vm.Script(readSrc(f), { filename: `src/${f}` });
}
const appJs = readSrc('app.js.html').replace(/^<script>/, '').replace(/<\/script>\s*$/, '');
new vm.Script(appJs, { filename: 'src/app.js.html' });

// 2. Build test sandbox loading pure + API modules
let logsDb = [
  {
    id: 'l-1', email: 'tejal@wellnessvibe.com', name: 'Tejal',
    date: '2026-12-05', day: 'Saturday', activity: 'Morning Voice Scan reading',
    withWhom: 'Client A', department: 'Voice Scan', category: 'Voice Scan - Report Reading',
    status: 'Done', startTime: '10:00', endTime: '11:30', durationMin: 90,
    isAdditional: false, workMode: 'Office', value: 'HV', smartOffice: '',
    notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
    createdAt: '2026-12-05T10:00:00', updatedAt: '2026-12-05T10:00:00',
  },
  {
    id: 'l-2', email: 'tejal@wellnessvibe.com', name: 'Tejal',
    date: '2026-12-04', day: 'Friday', activity: 'Evening Webinar hosting',
    withWhom: 'Team', department: 'Webinar', category: 'Webinar - Hosting',
    status: 'Done', startTime: '20:00', endTime: '21:30', durationMin: 90,
    isAdditional: true, workMode: 'Home', value: 'HV', smartOffice: 'Pending',
    notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
    createdAt: '2026-12-04T20:00:00', updatedAt: '2026-12-04T20:00:00',
  },
  {
    id: 'l-3', email: 'tanvi@wellnessvibe.com', name: 'Tanvi',
    date: '2026-12-05', day: 'Saturday', activity: 'Field visit',
    withWhom: 'School', department: 'BM - ML', category: 'Mission Lehar - School Visit',
    status: 'Done', startTime: '09:00', endTime: '11:00', durationMin: 120,
    isAdditional: false, workMode: 'Field', value: 'HV', smartOffice: '',
    notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
    createdAt: '2026-12-05T09:00:00', updatedAt: '2026-12-05T09:00:00',
  },
];

const usersDb = [
  { email: 'tech@wellnessvibe.com', name: 'Tech Admin', role: 'Admin', active: true },
  { email: 'hr@wellnessvibe.com', name: 'Riya (HR)', role: 'HR', active: true },
  { email: 'pc@wellnessvibe.com', name: 'Maulie (PC)', role: 'PC', active: true },
  { email: 'tejal@wellnessvibe.com', name: 'Tejal', role: 'Staff', active: true },
  { email: 'tanvi@wellnessvibe.com', name: 'Tanvi', role: 'Staff', active: true },
  { email: 'old@wellnessvibe.com', name: 'Old Staff', role: 'Staff', active: false },
];

let sessionEmail = '';
let uuidSeq = 100;

const ctx = vm.createContext({
  Session: {
    getActiveUser: () => ({ getEmail: () => sessionEmail }),
    getEffectiveUser: () => ({ getEmail: () => 'tech@wellnessvibe.com' }),
    getScriptTimeZone: () => 'Asia/Kolkata',
  },
  HtmlService: {
    createTemplateFromFile: (name) => ({
      _file: name,
      evaluate() { return { setTitle() { return this; }, addMetaTag() { return this; }, _file: name }; },
    }),
  },
  Utilities: {
    formatDate: () => '2026-12-05',
    getUuid: () => `uuid-${uuidSeq++}`,
  },
  LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
  todayIso_: () => '2026-12-05',
  readUsers_: () => usersDb.slice(),
  readLists_: () => ({
    Departments: ['CST', 'Voice Scan', 'Webinar', 'BM - ML', 'HR'],
    Categories: ['Voice Scan - Report Reading', 'Webinar - Hosting', 'Mission Lehar - School Visit', 'Other'],
    Statuses: ['Done', 'WIP', 'Follow up'],
    WorkModes: ['Office', 'Home', 'Field', 'Online'],
  }),
  readLogs_: (includeDeleted) => logsDb.filter(l => includeDeleted || !l.deleted).map(l => ({ ...l })),
  appendLogs_: (rows) => {
    for (const r of rows) {
      logsDb.push({ ...r, createdAt: '2026-12-05T12:00:00', updatedAt: '2026-12-05T12:00:00' });
    }
  },
  findLogById_: (id) => {
    const hit = logsDb.find(l => l.id === id);
    return hit ? { ...hit } : null;
  },
  writeLogRow_: (row) => {
    const i = logsDb.findIndex(l => l.id === row.id);
    if (i !== -1) logsDb[i] = { ...row, updatedAt: '2026-12-05T12:05:00' };
  },
});

for (const f of ['Config.gs', 'Util.gs', 'TimeParse.gs', 'Validate.gs', 'Dashboard.gs', 'Auth.gs', 'Code.gs', 'Api.gs']) {
  vm.runInContext(readSrc(f), ctx, { filename: `src/${f}` });
}

// 3. Time parsing tests
assert.strictEqual(ctx.resolveTimes_('6.00 am', '7.30 am').durationMin, 90);
assert.strictEqual(ctx.resolveTimes_('15 mins', '').durationMin, 15);
assert.strictEqual(ctx.parseRangeText_('From Home - 11.30 to 12.15').workMode, 'Home');

// 4. Open access (anonymous) & inactive blocking
sessionEmail = '';
assert.strictEqual(ctx.doGet()._file, 'index');
let boot = ctx.getBootstrap('', false);
assert.strictEqual(boot.needsUserSelection, true);
assert.strictEqual(boot.users.length, 5); // excludes inactive

sessionEmail = 'old@wellnessvibe.com';
assert.strictEqual(ctx.doGet()._file, 'denied');
assert.strictEqual(ctx.getBootstrap('', false).denied, true);

// 5. HR & PC can add tasks for another employee and view/filter Office + Home overall
for (const managerEmail of ['hr@wellnessvibe.com', 'pc@wellnessvibe.com']) {
  sessionEmail = managerEmail;
  boot = ctx.getBootstrap('', false);
  assert.strictEqual(boot.user.canManageAll, true);
  assert.strictEqual(boot.employees.length, 6);

  const created = ctx.saveTask({
    employeeEmail: 'tejal@wellnessvibe.com',
    date: '2026-12-05',
    activity: `Task added by ${managerEmail}`,
    workMode: 'Home',
    durationMin: 45,
    status: 'Done',
    isAdditional: false,
  });
  assert.strictEqual(created.email, 'tejal@wellnessvibe.com');
  assert.strictEqual(created.name, 'Tejal');
  assert.strictEqual(created.workMode, 'Home');
  assert.strictEqual(created.durationMin, 45);
}

// 6. Staff cannot add tasks for others or view others' logs
sessionEmail = 'tejal@wellnessvibe.com';
boot = ctx.getBootstrap('', false);
assert.strictEqual(boot.user.canManageAll, false);
assert.throws(() => ctx.saveTask({
  employeeEmail: 'tanvi@wellnessvibe.com',
  date: '2026-12-05',
  activity: 'Unauthorized',
  durationMin: 30,
  status: 'Done',
}), /Only HR, PC, or Admin/);
assert.throws(() => ctx.getLogs({ preset: 'all', email: 'tanvi@wellnessvibe.com' }), /only see your own/);

// 7. Overall + Office/Home dashboard & filter verification
sessionEmail = 'pc@wellnessvibe.com';
const dashAll = ctx.getDashboard({ preset: 'all' });
assert.strictEqual(dashAll.tiles.totalMin, 90 + 90 + 120 + 45 + 45);
assert.strictEqual(dashAll.tiles.officeMin, 90);
assert.strictEqual(dashAll.tiles.homeMin, 90 + 45 + 45);
assert.strictEqual(dashAll.tiles.additionalMin, 90);
assert.strictEqual(dashAll.employees.find(e => e.email === 'tejal@wellnessvibe.com').officeMin, 90);
assert.strictEqual(dashAll.employees.find(e => e.email === 'tejal@wellnessvibe.com').homeMin, 180);

const logsHome = ctx.getLogs({ preset: 'all', workMode: 'Home' });
assert.strictEqual(logsHome.total, 3);
assert.strictEqual(logsHome.homeMin, 180);
assert.strictEqual(logsHome.officeMin, 0);

// 8. Verify synced preview mockup (docs/mockup/index.html)
const mockupHtml = fs.readFileSync(path.join(rootDir, 'docs', 'mockup', 'index.html'), 'utf8');
assert(!mockupHtml.includes('<?'), 'Found unreplaced Apps Script template syntax in docs/mockup/index.html');
const scripts = [...mockupHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.strictEqual(scripts.length, 3, 'Mockup should contain 3 inline scripts');
scripts.forEach((code, idx) => new vm.Script(code, { filename: `mockup-script-${idx}` }));

// Execute mockup backend script (scripts[1]) in a minimal browser stub to verify zero runtime errors
const mockupWin = {
  location: { search: '?case=hr-add-other', hash: '', reload() {} },
  sessionStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  localStorage: { getItem: () => null, setItem() {}, removeItem() {} },
  history: { replaceState() {} },
  google: null,
};
const mockupDoc = { addEventListener() {} };
const mCtx = vm.createContext({ window: mockupWin, document: mockupDoc, setTimeout, clearTimeout, setInterval, clearInterval });
mCtx.window.window = mockupWin;
vm.runInContext(scripts[1], mCtx, { filename: 'mockup-backend' });
assert.ok(mCtx.window.google && mCtx.window.google.script && mCtx.window.google.script.run, 'Mockup google.script.run polyfill missing');

await new Promise((resolve, reject) => {
  mCtx.window.google.script.run
    .withSuccessHandler(res => {
      try {
        assert.strictEqual(res.user.role, 'HR');
        assert.strictEqual(res.user.canManageAll, true);
        assert.ok(res.employees.length >= 5);
        resolve();
      } catch (e) { reject(e); }
    })
    .withFailureHandler(reject)
    .getBootstrap('', false);
});

console.log(`ALL TESTS PASSED (${gsFiles.length} .gs files, app.js.html, Office/Home/HR/PC flows, and synced mockup)`);
