#!/usr/bin/env node
/**
 * Unit, syntax, and preview-mockup verification suite for WellnessVibe WorkTracker.
 * Run: node tests/run-tests.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import crypto from 'node:crypto';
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

// 2. Build test sandbox loading Config, Util, TimeParse, Validate, Dashboard, Repo, Auth, Code, Api, Import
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

// Mock Sheet backing Users tab (starting with old placeholder state to test auto-seeding!)
let usersSheetRows = [
  ['Email', 'Name', 'Role', 'Active', '', 'How to use'],
  ['tech@wellnessvibe.com', 'tech', 'Admin', 'Yes', '', ''],
  ['tejal@wellnessvibe.com', 'Tejal', 'Staff', 'Yes', '', ''],
];

function makeFakeUsersSheet() {
  return {
    getLastRow: () => usersSheetRows.length,
    getLastColumn: () => Math.max(...usersSheetRows.map(r => r.length)),
    getDataRange: () => ({ getValues: () => usersSheetRows.map(r => r.slice()) }),
    getRange: (r1, c1, nr = 1, nc = 1) => ({
      setValue(v) {
        while (usersSheetRows.length < r1) usersSheetRows.push([]);
        while (usersSheetRows[r1 - 1].length < c1) usersSheetRows[r1 - 1].push('');
        usersSheetRows[r1 - 1][c1 - 1] = v;
        return this;
      },
      setFontWeight() { return this; },
      setBackground() { return this; },
      setValues(grid) {
        for (let ri = 0; ri < grid.length; ri++) {
          const targetRow = r1 - 1 + ri;
          while (usersSheetRows.length <= targetRow) usersSheetRows.push([]);
          for (let ci = 0; ci < grid[ri].length; ci++) {
            const targetCol = c1 - 1 + ci;
            while (usersSheetRows[targetRow].length <= targetCol) usersSheetRows[targetRow].push('');
            usersSheetRows[targetRow][targetCol] = grid[ri][ci];
          }
        }
        return this;
      },
    }),
  };
}

const fakeUsersSheet = makeFakeUsersSheet();
const propsStore = {};
let sessionEmail = '';
let uuidSeq = 100;

const ctx = vm.createContext({
  Session: {
    getActiveUser: () => ({ getEmail: () => sessionEmail }),
    getEffectiveUser: () => ({ getEmail: () => 'tech@wellnessvibe.com' }),
    getScriptTimeZone: () => 'Asia/Kolkata',
  },
  SpreadsheetApp: {
    getActiveSpreadsheet: () => ({
      getSheetByName: (name) => (name === 'Users' ? fakeUsersSheet : null),
    }),
  },
  HtmlService: {
    XFrameOptionsMode: { ALLOWALL: 'ALLOWALL', DEFAULT: 'DEFAULT' },
    createTemplateFromFile: (name) => ({
      _file: name,
      evaluate() {
        return {
          setTitle() { return this; },
          addMetaTag() { return this; },
          setXFrameOptionsMode(mode) { this._xframe = mode; return this; },
          _file: name,
        };
      },
    }),
  },
  Utilities: {
    DigestAlgorithm: { SHA_256: 'SHA_256' },
    formatDate: () => '2026-12-05',
    getUuid: () => `uuid-${uuidSeq++}`,
    computeDigest: (_alg, val) => Array.from(crypto.createHash('sha256').update(String(val)).digest()),
    computeHmacSha256Signature: (val, key) => Array.from(crypto.createHmac('sha256', String(key)).update(String(val)).digest()),
    base64EncodeWebSafe: (data) => {
      const buf = typeof data === 'string' ? Buffer.from(data, 'utf8') : Buffer.from(data);
      return buf.toString('base64url');
    },
    base64DecodeWebSafe: (str) => Array.from(Buffer.from(String(str), 'base64url')),
    newBlob: (bytes) => ({ getDataAsString: () => Buffer.from(bytes).toString('utf8') }),
  },
  LockService: {
    getScriptLock: () => ({ tryLock: () => true, waitLock() {}, releaseLock() {} }),
  },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperty: (k) => propsStore[k] || null,
      setProperty: (k, v) => { propsStore[k] = String(v); },
    }),
  },
  todayIso_: () => '2026-12-05',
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

for (const f of ['Config.gs', 'Util.gs', 'TimeParse.gs', 'Validate.gs', 'Dashboard.gs', 'Repo.gs', 'Auth.gs', 'Code.gs', 'Api.gs']) {
  vm.runInContext(readSrc(f), ctx, { filename: `src/${f}` });
}

// Restore the test readLogs_/appendLogs_/findLogById_/writeLogRow_ stubs if Repo.gs overwrote them
ctx.readLogs_ = (includeDeleted) => logsDb.filter(l => includeDeleted || !l.deleted).map(l => ({ ...l }));
ctx.appendLogs_ = (rows) => {
  for (const r of rows) logsDb.push({ ...r, createdAt: '2026-12-05T12:00:00', updatedAt: '2026-12-05T12:00:00' });
};
ctx.findLogById_ = (id) => { const h = logsDb.find(l => l.id === id); return h ? { ...h } : null; };
ctx.writeLogRow_ = (row) => { const i = logsDb.findIndex(l => l.id === row.id); if (i !== -1) logsDb[i] = { ...row, updatedAt: '2026-12-05T12:05:00' }; };
ctx.todayIso_ = () => '2026-12-05';
ctx.readLists_ = () => ({
  Departments: ['CST', 'Voice Scan', 'Webinar', 'BM - ML', 'HR'],
  Categories: ['Voice Scan - Report Reading', 'Webinar - Hosting', 'Mission Lehar - School Visit', 'Other'],
  Statuses: ['Done', 'WIP', 'Follow up'],
  WorkModes: ['Office', 'Home', 'Field', 'Online'],
});

// 3. Auto-seeding & role alias checks
const seededUsers = ctx.readUsers_();
assert.strictEqual(seededUsers.length, 7);
assert.strictEqual(seededUsers.find(u => u.email === 'tech@wellnessvibe.com').name, 'Kalpesh');
assert.strictEqual(seededUsers.find(u => u.email === 'wellnessvibeit@gmail.com').role, 'Admin');
assert.strictEqual(seededUsers.find(u => u.email === 'neha@wellnessvibe.com').role, 'HR');
assert.strictEqual(seededUsers.find(u => u.email === 'pc@wellnessvibe.com').role, 'PC');
assert.strictEqual(seededUsers.find(u => u.email === 'ea@wellnessvibe.com').role, 'EA');
assert.strictEqual(seededUsers.find(u => u.email === 'tanvi@wellnessvibe.com').role, 'Staff');
assert.strictEqual(seededUsers.find(u => u.email === 'tejal@wellnessvibe.com').password, 'tejal');
assert.strictEqual(usersSheetRows[0][4], 'Password'); // placed in col E before "How to use" in F

assert.strictEqual(ctx.normalizeRole_('user'), 'Staff');
assert.strictEqual(ctx.normalizeRole_('EA'), 'EA');
assert.strictEqual(ctx.normalizeRole_('Executive Assistant'), 'EA');
assert.strictEqual(ctx.normalizeRole_('Process Coordinator'), 'PC');

// Add an inactive test row to Users sheet
usersSheetRows.push(['old@wellnessvibe.com', 'Old Staff', 'Staff', 'No', 'old']);
ctx._usersCache = null;

// 4. Time parsing tests
assert.strictEqual(ctx.resolveTimes_('6.00 am', '7.30 am').durationMin, 90);
assert.strictEqual(ctx.resolveTimes_('15 mins', '').durationMin, 15);
assert.strictEqual(ctx.parseRangeText_('From Home - 11.30 to 12.15').workMode, 'Home');

// 5. ID & Password auth & Google Sites framing tests
const pageOut = ctx.doGet();
assert.strictEqual(pageOut._file, 'index');
assert.strictEqual(pageOut._xframe, 'ALLOWALL');
assert.strictEqual(ctx.getBootstrap('').needsLogin, true);
assert.strictEqual(ctx.getBootstrap('tampered.token').needsLogin, true);
assert.throws(() => ctx.login('tanvi@wellnessvibe.com', 'wrongpass'), /Invalid ID or password/);
assert.throws(() => ctx.login('old@wellnessvibe.com', 'old'), /inactive/);
assert.throws(() => ctx.saveTask({ date: '2026-12-05', activity: 'No token', durationMin: 15 }, ''), /AUTH_REQUIRED/);

// 6. HR, PC, and EA can log in, add tasks for others, and manage team logs; passwords never leak
const tokens = {};
for (const [id, pass, expectedRole] of [
  ['neha@wellnessvibe.com', 'neha', 'HR'],
  ['pc@wellnessvibe.com', 'pooja', 'PC'],
  ['ea@wellnessvibe.com', 'manali', 'EA'],
  ['tech@wellnessvibe.com', 'kalpesh', 'Admin'],
  ['wellnessvibeit@gmail.com', 'ninad', 'Admin'],
]) {
  const b = ctx.login(id, pass);
  assert.strictEqual(b.user.role, expectedRole);
  assert.strictEqual(b.user.canManageAll, true);
  assert.ok(!b.user.password, 'User payload must not expose password');
  assert.ok(b.employees.every(e => e.password === undefined), 'Employees list must not expose password');
  tokens[id] = b.token;
}

for (const mgr of ['neha@wellnessvibe.com', 'pc@wellnessvibe.com', 'ea@wellnessvibe.com']) {
  const created = ctx.saveTask({
    employeeEmail: 'tejal@wellnessvibe.com',
    date: '2026-12-05',
    activity: `Task added by ${mgr}`,
    workMode: 'Home',
    durationMin: 30,
    status: 'Done',
    isAdditional: false,
  }, tokens[mgr]);
  assert.strictEqual(created.email, 'tejal@wellnessvibe.com');
  assert.strictEqual(created.name, 'Tejal');
  assert.strictEqual(created.workMode, 'Home');
}

// 7. Staff (Tanvi) login & isolation
const tanviBoot = ctx.login('tanvi@wellnessvibe.com', 'tanvi');
assert.strictEqual(tanviBoot.user.role, 'Staff');
assert.strictEqual(tanviBoot.user.canManageAll, false);
assert.throws(() => ctx.saveTask({
  employeeEmail: 'tejal@wellnessvibe.com',
  date: '2026-12-05',
  activity: 'Unauthorized',
  durationMin: 30,
  status: 'Done',
}, tanviBoot.token), /Only HR, PC, EA, or Admin/);
assert.throws(() => ctx.getLogs({ preset: 'all', email: 'tejal@wellnessvibe.com' }, tanviBoot.token), /only see your own/);

// Password change in Sheet immediately revokes existing token
const tanviRowIdx = usersSheetRows.findIndex(r => r[0] === 'tanvi@wellnessvibe.com');
usersSheetRows[tanviRowIdx][4] = 'tanvi-new';
ctx._usersCache = null;
assert.strictEqual(ctx.getBootstrap(tanviBoot.token).needsLogin, true);
assert.throws(() => ctx.getLogs({ preset: 'all' }, tanviBoot.token), /AUTH_REQUIRED/);

// 8. Overall + Office/Home dashboard verification (using Ninad Admin token)
const dashAll = ctx.getDashboard({ preset: 'all' }, tokens['wellnessvibeit@gmail.com']);
assert.strictEqual(dashAll.tiles.totalMin, 90 + 90 + 120 + 30 + 30 + 30);
assert.strictEqual(dashAll.tiles.officeMin, 90);
assert.strictEqual(dashAll.tiles.homeMin, 90 + 30 + 30 + 30);
assert.strictEqual(dashAll.tiles.additionalMin, 90);

const logsHome = ctx.getLogs({ preset: 'all', workMode: 'Home' }, tokens['ea@wellnessvibe.com']);
assert.strictEqual(logsHome.total, 4);
assert.strictEqual(logsHome.homeMin, 180);

// 9. Sheet-menu admin helper still works via Session email
sessionEmail = 'tech@wellnessvibe.com';
assert.strictEqual(ctx.requireSheetAdmin_().isAdmin, true);

// 10. Verify synced preview mockup (docs/mockup/index.html)
const mockupHtml = fs.readFileSync(path.join(rootDir, 'docs', 'mockup', 'index.html'), 'utf8');
assert(!mockupHtml.includes('<?'), 'Found unreplaced Apps Script template syntax in docs/mockup/index.html');
const scripts = [...mockupHtml.matchAll(/<script>([\s\S]*?)<\/script>/g)].map(m => m[1]);
assert.strictEqual(scripts.length, 3, 'Mockup should contain 3 inline scripts');
scripts.forEach((code, idx) => new vm.Script(code, { filename: `mockup-script-${idx}` }));

const storeMem = {};
const mockupWin = {
  location: { search: '?case=ea-manali', hash: '', reload() {} },
  sessionStorage: { getItem: (k) => storeMem[k] || null, setItem: (k, v) => { storeMem[k] = v; }, removeItem: (k) => { delete storeMem[k]; } },
  localStorage: { getItem: (k) => storeMem['ls_' + k] || null, setItem: (k, v) => { storeMem['ls_' + k] = v; }, removeItem: (k) => { delete storeMem['ls_' + k]; } },
  history: { replaceState() {} },
  google: null,
};
const mockupDoc = { addEventListener() {} };
const mCtx = vm.createContext({ window: mockupWin, document: mockupDoc, setTimeout, clearTimeout, setInterval, clearInterval, btoa, atob });
mCtx.window.window = mockupWin;
vm.runInContext(scripts[1], mCtx, { filename: 'mockup-backend' });
assert.ok(storeMem['ls_wv_worktracker_token'], 'Mockup case ea-manali should seed auth token');

await new Promise((resolve, reject) => {
  mCtx.window.google.script.run
    .withSuccessHandler(res => {
      try {
        assert.strictEqual(res.user.email, 'ea@wellnessvibe.com');
        assert.strictEqual(res.user.name, 'Manali');
        assert.strictEqual(res.user.role, 'EA');
        assert.strictEqual(res.user.canManageAll, true);
        resolve();
      } catch (e) { reject(e); }
    })
    .withFailureHandler(reject)
    .getBootstrap(storeMem['ls_wv_worktracker_token']);
});

console.log(`ALL TESTS PASSED (${gsFiles.length} .gs files, ID+password auth, EA/HR/PC/Admin/Staff, auto-seeding, and synced mockup)`);
