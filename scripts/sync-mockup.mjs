#!/usr/bin/env node
/**
 * Generates docs/mockup/index.html directly from src/ so the preview mockup
 * stays 100% aligned with the live Apps Script web app UI, styles, auth,
 * validation, and dashboard logic. Run after any change to src/:
 *   node scripts/sync-mockup.mjs
 */

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const srcDir = path.join(rootDir, 'src');
const outFile = path.join(rootDir, 'docs', 'mockup', 'index.html');

function readSrc(name) {
  return fs.readFileSync(path.join(srcDir, name), 'utf8');
}

const indexHtml = readSrc('index.html');
const stylesHtml = readSrc('styles.html');
const appJsHtml = readSrc('app.js.html');

const gsModules = [
  'Config.gs',
  'Util.gs',
  'TimeParse.gs',
  'Validate.gs',
  'Dashboard.gs',
  'Auth.gs',
  'Api.gs',
].map(name => `// --- ${name} ---\n${readSrc(name)}`).join('\n\n');

const mockupStyles = `
<style>
  .mockup-bar {
    position: sticky; top: 0; z-index: 90;
    display: flex; align-items: center; gap: 10px; flex-wrap: wrap;
    padding: 8px 16px;
    background: #211A26; color: #E4DAEA;
    border-bottom: 1px solid #342A3B;
    font-family: var(--font); font-size: 12.5px;
  }
  .mockup-bar .m-badge {
    background: #3B2F44; color: #E6BDEC; border: 1px solid #4E3C58;
    border-radius: 999px; padding: 2px 9px; font-weight: 650; font-size: 11px;
    letter-spacing: 0.04em; text-transform: uppercase;
  }
  .mockup-bar label { display: inline-flex; align-items: center; gap: 6px; color: #A396AB; font-weight: 600; }
  .mockup-bar select {
    width: auto; min-width: 260px; padding: 4px 8px; font-size: 12.5px;
    background: #2E2535; color: #FFFFFF; border: 1px solid #4E3C58; border-radius: 7px;
  }
  .mockup-bar .m-btn {
    border: 1px solid #4E3C58; background: #2E2535; color: #E4DAEA;
    border-radius: 7px; padding: 4px 10px; font-size: 12px; font-weight: 600; cursor: pointer;
  }
  .mockup-bar .m-btn:hover { background: #3B2F44; }
  .mockup-bar .m-btn[aria-pressed="true"] { background: #6A4472; color: #FFFFFF; border-color: #E6BDEC; }
  .mockup-bar .m-right { margin-left: auto; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
  .mockup-creds {
    width: 100%; font-size: 11.5px; color: #CDC5D3;
    padding-top: 4px; border-top: 1px solid #342A3B;
  }
  .mockup-creds code {
    font-family: var(--f-mono); background: #2E2535; color: #E6BDEC;
    padding: 1px 5px; border-radius: 4px;
  }
  .mockup-reopen {
    position: fixed; right: 14px; bottom: 14px; z-index: 95;
    background: #211A26; color: #E6BDEC; border: 1px solid #4E3C58;
    border-radius: 999px; padding: 6px 12px; font-size: 12px; font-weight: 600;
    cursor: pointer; box-shadow: 0 6px 20px rgba(0, 0, 0, 0.25);
  }
  body.mockup-mobile { background: #1B1820; }
  body.mockup-mobile .topbar,
  body.mockup-mobile main {
    max-width: 390px;
    margin-left: auto; margin-right: auto;
    border-left: 1px solid var(--border);
    border-right: 1px solid var(--border);
  }
  body.mockup-mobile main { min-height: calc(100vh - 110px); background: var(--page); }
  body:not(.mockup-bar-hidden) .topbar { top: 45px; }
  @media (max-width: 720px) { body:not(.mockup-bar-hidden) .topbar { top: 0; } }
</style>
`;

const mockupBarHtml = `
<div class="mockup-bar" id="mockup-bar" role="region" aria-label="Preview Mockup Cases">
  <span class="m-badge">Preview Mockup · Synced from src/</span>
  <label for="m-case">
    <span>Case</span>
    <select id="m-case">
      <option value="login-screen">1. Sign In Screen (ID &amp; Password)</option>
      <option value="staff-tanvi">2. Staff (Tanvi) — Add Task &amp; My Logs</option>
      <option value="staff-tejal">3. Staff (Tejal) — Historical Prefilled Logs</option>
      <option value="hr-neha">4. HR (Neha) — Add Task for Any Employee</option>
      <option value="pc-pooja">5. PC (Pooja · Process Coordinator) — Team Dashboard</option>
      <option value="ea-manali">6. EA (Manali · Executive Assistant) — Team Logs</option>
      <option value="admin-kalpesh">7. Admin (Kalpesh) — Full Office vs Home Dashboard</option>
      <option value="admin-ninad">8. Admin (Ninad) — Full Team Overview</option>
      <option value="edit-imported">9. Edit Imported Row (TimeNote &amp; Banner)</option>
      <option value="empty-logs">10. Empty Logs &amp; Empty Dashboard States</option>
      <option value="inactive-login">11. Inactive Account Sign-In Error</option>
    </select>
  </label>
  <div class="m-right">
    <button type="button" class="m-btn" id="m-view-add">Add task</button>
    <button type="button" class="m-btn" id="m-view-logs">Logs</button>
    <button type="button" class="m-btn" id="m-view-dash">Dashboard</button>
    <button type="button" class="m-btn" id="m-mobile" aria-pressed="false">Mobile 390px</button>
    <button type="button" class="m-btn" id="m-reset">Reset demo data</button>
    <button type="button" class="m-btn" id="m-hide">Hide bar</button>
  </div>
  <div class="mockup-creds">
    Demo logins (ID / password):
    <code>tech@wellnessvibe.com</code> / <code>kalpesh</code> (Admin) ·
    <code>wellnessvibeit@gmail.com</code> / <code>ninad</code> (Admin) ·
    <code>neha@wellnessvibe.com</code> / <code>neha</code> (HR) ·
    <code>pc@wellnessvibe.com</code> / <code>pooja</code> (PC) ·
    <code>ea@wellnessvibe.com</code> / <code>manali</code> (EA) ·
    <code>tanvi@wellnessvibe.com</code> / <code>tanvi</code> (Staff) ·
    <code>tejal@wellnessvibe.com</code> / <code>tejal</code> (Staff)
  </div>
</div>
<button type="button" class="mockup-reopen" id="m-reopen" hidden>Show mockup cases</button>
`;

const mockBackendAndCaseScript = `
<script>
(function () {
  'use strict';

  function readCaseParam() {
    var m = /[?#&]case=([a-z0-9-]+)/i.exec(window.location.search + window.location.hash);
    if (m) return m[1];
    try { return window.sessionStorage.getItem('wv_mockup_case') || 'admin-kalpesh'; } catch (e) { return 'admin-kalpesh'; }
  }
  function saveCaseParam(id) {
    try { window.sessionStorage.setItem('wv_mockup_case', id); } catch (e) {}
    try { window.history.replaceState(null, '', '#case=' + id); } catch (e) {}
  }

  var activeCase = readCaseParam();
  saveCaseParam(activeCase);

  var CASE_CREDS = {
    'staff-tanvi': ['tanvi@wellnessvibe.com', 'tanvi'],
    'staff-tejal': ['tejal@wellnessvibe.com', 'tejal'],
    'hr-neha': ['neha@wellnessvibe.com', 'neha'],
    'pc-pooja': ['pc@wellnessvibe.com', 'pooja'],
    'ea-manali': ['ea@wellnessvibe.com', 'manali'],
    'admin-kalpesh': ['tech@wellnessvibe.com', 'kalpesh'],
    'admin-ninad': ['wellnessvibeit@gmail.com', 'ninad'],
    'edit-imported': ['tejal@wellnessvibe.com', 'tejal'],
    'empty-logs': ['tanvi@wellnessvibe.com', 'tanvi'],
  };

  function isoDaysAgo(days) {
    var d = new Date();
    d.setDate(d.getDate() - days);
    var y = d.getFullYear();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }

  var TODAY_ISO = isoDaysAgo(0);
  var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
  function dayOf(iso) {
    var p = iso.split('-').map(Number);
    return DAY_NAMES[new Date(Date.UTC(p[0], p[1] - 1, p[2])).getUTCDay()];
  }

  function seedUsers() {
    return [
      { email: 'tech@wellnessvibe.com', name: 'Kalpesh', role: 'Admin', active: true, password: 'kalpesh' },
      { email: 'wellnessvibeit@gmail.com', name: 'Ninad', role: 'Admin', active: true, password: 'ninad' },
      { email: 'neha@wellnessvibe.com', name: 'Neha', role: 'HR', active: true, password: 'neha' },
      { email: 'pc@wellnessvibe.com', name: 'Pooja', role: 'PC', active: true, password: 'pooja' },
      { email: 'ea@wellnessvibe.com', name: 'Manali', role: 'EA', active: true, password: 'manali' },
      { email: 'tanvi@wellnessvibe.com', name: 'Tanvi', role: 'Staff', active: true, password: 'tanvi' },
      { email: 'tejal@wellnessvibe.com', name: 'Tejal', role: 'Staff', active: true, password: 'tejal' },
      { email: 'former@wellnessvibe.com', name: 'Former Staff', role: 'Staff', active: false, password: 'former' },
    ];
  }

  function seedLogs() {
    if (activeCase === 'empty-logs') return [];
    var rows = [
      {
        id: 'mock-1', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(0), activity: 'Voice Scan report reading & 6-month onboarding call',
        withWhom: 'Sonali K. & Vibhushri', department: 'Voice Scan', category: 'Voice Scan - Report Reading',
        status: 'Done', startTime: '10:00', endTime: '11:30', durationMin: 90,
        isAdditional: false, workMode: 'Office', value: 'HV', smartOffice: '',
        notes: 'Completed 2 client reports in morning slot.', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-2', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(0), activity: 'Evening Webinar - Hosting & Q&A moderation',
        withWhom: 'Vibhushri & CST team', department: 'Webinar', category: 'Webinar - Hosting',
        status: 'Done', startTime: '20:00', endTime: '22:15', durationMin: 135,
        isAdditional: true, workMode: 'Home', value: 'HV', smartOffice: 'Pending',
        notes: 'Hosted evening batch from home.', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-3', email: 'tanvi@wellnessvibe.com', name: 'Tanvi',
        date: isoDaysAgo(0), activity: 'Calendly booking & customer follow-up calls',
        withWhom: 'Independently', department: 'CST', category: 'Calendar / Calendly Setup',
        status: 'Done', startTime: '11:30', endTime: '13:30', durationMin: 120,
        isAdditional: false, workMode: 'Office', value: 'LV', smartOffice: '',
        notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-4', email: 'tanvi@wellnessvibe.com', name: 'Tanvi',
        date: isoDaysAgo(2), activity: 'Early morning CLC Mentoring prep & workbook updates',
        withWhom: 'Tejal', department: 'CLC', category: 'CLC / Mentoring - Prep',
        status: 'WIP', startTime: '06:30', endTime: '08:15', durationMin: 105,
        isAdditional: true, workMode: 'Home', value: 'HV', smartOffice: 'Done',
        notes: 'Logged early morning prep before normal shift.', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-5', email: 'pc@wellnessvibe.com', name: 'Pooja',
        date: isoDaysAgo(1), activity: 'Mission Lehar process audit & school visit schedule',
        withWhom: 'Manali & School Principal', department: 'BM - ML', category: 'Mission Lehar - School Visit',
        status: 'Done', startTime: '09:30', endTime: '13:30', durationMin: 240,
        isAdditional: false, workMode: 'Field', value: 'HV', smartOffice: '',
        notes: 'Logged by Pooja (PC).', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-6', email: 'ea@wellnessvibe.com', name: 'Manali',
        date: isoDaysAgo(3), activity: 'Executive calendar coordination & weekly leadership review',
        withWhom: 'Kalpesh & Ninad', department: 'CST', category: 'Review Meeting',
        status: 'Done', startTime: '14:00', endTime: '16:00', durationMin: 120,
        isAdditional: false, workMode: 'Home', value: 'HV', smartOffice: '',
        notes: 'Coordinated weekly review across teams.', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-7', email: 'neha@wellnessvibe.com', name: 'Neha',
        date: isoDaysAgo(4), activity: 'Candidate interviews & CST onboarding induction',
        withWhom: 'Tanvi', department: 'HR', category: 'Interviews',
        status: 'Done', startTime: '10:30', endTime: '13:00', durationMin: 150,
        isAdditional: false, workMode: 'Office', value: 'HV', smartOffice: '',
        notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-8', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(10), activity: 'Office work related to Voice Scan - Booking Calendars & zoom links',
        withWhom: 'Independently', department: 'CST', category: 'Voice Scan - Follow-up / Booking',
        status: 'Done', startTime: '', endTime: '', durationMin: 0,
        isAdditional: false, workMode: '', value: '', smartOffice: '',
        notes: 'Original category: Voice Scan Scheduling · Original time: Full day', timeNote: 'no time recorded',
        source: 'Import', deleted: false, importKey: 'legacy|Sheet1|sample-8',
      },
      {
        id: 'mock-9', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(18), activity: 'DGM - First day adding participants & solving Zoom Q&A',
        withWhom: 'Vibhushri & Team', department: 'Webinar', category: 'DGM - Hosting',
        status: 'Done', startTime: '20:00', endTime: '23:00', durationMin: 180,
        isAdditional: true, workMode: 'Home', value: 'HV', smartOffice: 'Done',
        notes: 'Day: Full time · Original time/place: 8 pm to 11 pm', timeNote: '',
        source: 'Import', deleted: false, importKey: 'legacy|Jan 2026- Tasks|sample-9',
      },
      {
        id: 'mock-10', email: 'tanvi@wellnessvibe.com', name: 'Tanvi',
        date: isoDaysAgo(35), activity: 'Monthly CST team review & MIS reporting',
        withWhom: 'Pooja & Neha', department: 'CST', category: 'Review Meeting',
        status: 'Done', startTime: '11:00', endTime: '13:30', durationMin: 150,
        isAdditional: false, workMode: 'Office', value: 'LV', smartOffice: '',
        notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
    ];
    return rows.map(function (r) {
      r.day = dayOf(r.date);
      r.createdAt = r.date + 'T09:00:00';
      r.updatedAt = r.date + 'T09:00:00';
      return r;
    });
  }

  var STORE_KEY = 'wv_mockup_logs_' + activeCase;
  function loadStoredLogs() {
    try {
      var raw = window.sessionStorage.getItem(STORE_KEY);
      if (raw) return JSON.parse(raw);
    } catch (e) {}
    return seedLogs();
  }
  function saveStoredLogs(logs) {
    try { window.sessionStorage.setItem(STORE_KEY, JSON.stringify(logs)); } catch (e) {}
  }

  var dbLogs = loadStoredLogs();
  var dbUsers = seedUsers();
  var propsMem = { AUTH_SIGNING_SECRET: 'mockup-signing-secret-v1' };

  function strToBytes(str) {
    var out = [];
    for (var i = 0; i < str.length; i++) out.push(str.charCodeAt(i) & 0xff);
    return out;
  }
  function bytesToStr(bytes) {
    var out = '';
    for (var i = 0; i < bytes.length; i++) out += String.fromCharCode(bytes[i] & 0xff);
    return out;
  }
  function b64Web(input) {
    var raw = typeof input === 'string' ? unescape(encodeURIComponent(input)) : bytesToStr(input);
    return btoa(raw).replace(/\\+/g, '-').replace(/\\//g, '_').replace(/=+$/, '');
  }
  function b64WebDec(str) {
    var b64 = String(str).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4) b64 += '=';
    return strToBytes(atob(b64));
  }
  function simpleDigestBytes(val) {
    var h1 = 0x811c9dc5, h2 = 0x9e3779b9;
    var s = String(val);
    for (var i = 0; i < s.length; i++) {
      h1 ^= s.charCodeAt(i); h1 = Math.imul(h1, 0x01000193);
      h2 ^= (s.charCodeAt(i) + i); h2 = Math.imul(h2, 0x85ebca6b);
    }
    var arr = [];
    for (var b = 0; b < 4; b++) arr.push((h1 >>> (b * 8)) & 0xff, (h2 >>> (b * 8)) & 0xff);
    return arr;
  }

  var gasFn = new Function(
    'Session', 'Utilities', 'LockService', 'PropertiesService', 'HtmlService',
    'readUsers_', 'readLists_', 'readLogs_', 'appendLogs_', 'findLogById_', 'writeLogRow_', 'todayIso_',
    gsSourceCode + '\\nreturn { getBootstrap: getBootstrap, login: login, saveTask: saveTask, deleteTask: deleteTask, getLogs: getLogs, getDashboard: getDashboard };'
  );

  var gasApi = gasFn(
    {
      getActiveUser: function () { return { getEmail: function () { return 'tech@wellnessvibe.com'; } }; },
      getEffectiveUser: function () { return { getEmail: function () { return 'tech@wellnessvibe.com'; } }; },
      getScriptTimeZone: function () { return 'Asia/Kolkata'; },
    },
    {
      DigestAlgorithm: { SHA_256: 'SHA_256' },
      getUuid: function () { return 'mock-' + Math.random().toString(36).slice(2, 10); },
      formatDate: function (d) { return d.toISOString(); },
      computeDigest: function (alg, val) { return simpleDigestBytes(val); },
      computeHmacSha256Signature: function (val, key) { return simpleDigestBytes(key + '|' + val); },
      base64EncodeWebSafe: function (data) { return b64Web(data); },
      base64DecodeWebSafe: function (str) { return b64WebDec(str); },
      newBlob: function (bytes) { return { getDataAsString: function () { return decodeURIComponent(escape(bytesToStr(bytes))); } }; },
    },
    {
      getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; },
    },
    {
      getScriptProperties: function () {
        return {
          getProperty: function (k) { return propsMem[k] || null; },
          setProperty: function (k, v) { propsMem[k] = String(v); },
        };
      },
    },
    {},
    function () { return dbUsers.map(function (u) { return Object.assign({}, u); }); },
    function () {
      return {
        Departments: ['CST', 'Voice Scan', 'Webinar', 'BM', 'BM - ML', 'Nurturing', 'CLC', 'F-24', 'Social Media', 'Sales', 'Accounts', 'Automation', 'HR', 'Refund', 'Delivery', 'Other'],
        Categories: ['Voice Scan - Report Reading', 'Voice Scan - Follow-up / Booking', 'Voice Scan - 6-Month Journey', 'CLC / Mentoring - Hosting', 'CLC / Mentoring - Prep', 'Webinar - Hosting', 'Webinar - Prep / Flow Meeting', 'DGM - Hosting', 'Navel Activation Program', 'Nurturing Session', 'Review Meeting', 'Mission Lehar - School Visit', 'Mission Lehar - Weekly Meeting', 'BM / ML Follow-ups', 'F-24 Coordination', 'CST Guidance / Training / Audit', 'Tech & Customer Support', 'Calendar / Calendly Setup', 'Interviews', 'Research Paper (Aimlay)', 'Kirtan Practice', 'Task Sheet / Misc', 'Other'],
        Statuses: ['Done', 'WIP', 'Follow up'],
        WorkModes: ['Office', 'Home', 'Field', 'Online'],
      };
    },
    function (includeDeleted) {
      return dbLogs.filter(function (l) { return includeDeleted || !l.deleted; }).map(function (l) { return Object.assign({}, l); });
    },
    function (newRows) {
      newRows.forEach(function (r) {
        var copy = Object.assign({}, r);
        copy.createdAt = TODAY_ISO + 'T10:00:00';
        copy.updatedAt = TODAY_ISO + 'T10:00:00';
        dbLogs.push(copy);
      });
      saveStoredLogs(dbLogs);
    },
    function (id) {
      var hit = dbLogs.filter(function (l) { return l.id === id; })[0];
      return hit ? Object.assign({}, hit) : null;
    },
    function (updated) {
      for (var i = 0; i < dbLogs.length; i++) {
        if (dbLogs[i].id === updated.id) {
          dbLogs[i] = Object.assign({}, updated, { updatedAt: TODAY_ISO + 'T10:00:00' });
          saveStoredLogs(dbLogs);
          return;
        }
      }
    },
    function () { return TODAY_ISO; }
  );

  // Seed token in localStorage for the active showcase case before app.js boots.
  try {
    if (CASE_CREDS[activeCase]) {
      var authBoot = gasApi.login(CASE_CREDS[activeCase][0], CASE_CREDS[activeCase][1]);
      window.localStorage.setItem('wv_worktracker_token', authBoot.token);
    } else {
      window.localStorage.removeItem('wv_worktracker_token');
    }
  } catch (e) {}

  function makeRunner(onOk, onErr) {
    var runner = {
      withSuccessHandler: function (fn) { return makeRunner(fn, onErr); },
      withFailureHandler: function (fn) { return makeRunner(onOk, fn); },
    };
    Object.keys(gasApi).forEach(function (fnName) {
      runner[fnName] = function () {
        var args = Array.prototype.slice.call(arguments);
        setTimeout(function () {
          try {
            var res = gasApi[fnName].apply(null, args);
            if (onOk) onOk(JSON.parse(JSON.stringify(res)));
          } catch (err) {
            if (onErr) onErr(err);
          }
        }, 35);
      };
    });
    return runner;
  }
  window.google = { script: { run: makeRunner(null, null) } };

  document.addEventListener('DOMContentLoaded', function () {
    var sel = document.getElementById('m-case');
    if (sel) {
      sel.value = activeCase;
      sel.addEventListener('change', function () {
        saveCaseParam(sel.value);
        window.location.reload();
      });
    }
    var viewButtons = { 'm-view-add': 'tab-btn-add', 'm-view-logs': 'tab-btn-logs', 'm-view-dash': 'tab-btn-dash' };
    Object.keys(viewButtons).forEach(function (btnId) {
      var b = document.getElementById(btnId);
      if (b) b.addEventListener('click', function () {
        var tab = document.getElementById(viewButtons[btnId]);
        if (tab && !tab.closest('#tabs').hidden) tab.click();
      });
    });
    var mobBtn = document.getElementById('m-mobile');
    if (mobBtn) mobBtn.addEventListener('click', function () {
      var on = document.body.classList.toggle('mockup-mobile');
      mobBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    });
    var resetBtn = document.getElementById('m-reset');
    if (resetBtn) resetBtn.addEventListener('click', function () {
      try { window.sessionStorage.removeItem(STORE_KEY); } catch (e) {}
      window.location.reload();
    });
    var bar = document.getElementById('mockup-bar');
    var reopen = document.getElementById('m-reopen');
    var hideBtn = document.getElementById('m-hide');
    if (hideBtn && bar && reopen) {
      hideBtn.addEventListener('click', function () {
        bar.hidden = true;
        reopen.hidden = false;
        document.body.classList.add('mockup-bar-hidden');
      });
      reopen.addEventListener('click', function () {
        bar.hidden = false;
        reopen.hidden = true;
        document.body.classList.remove('mockup-bar-hidden');
      });
    }

    if (activeCase === 'inactive-login') {
      setTimeout(function () {
        var idEl = document.getElementById('login-id');
        var passEl = document.getElementById('login-pass');
        var btn = document.getElementById('login-btn');
        if (idEl && passEl && btn) {
          idEl.value = 'former@wellnessvibe.com';
          passEl.value = 'former';
          btn.click();
        }
      }, 90);
    }

    if (activeCase === 'admin-kalpesh' || activeCase === 'admin-ninad' || activeCase === 'pc-pooja' || activeCase === 'empty-logs' || activeCase === 'edit-imported') {
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        var tabs = document.getElementById('tabs');
        if (tabs && !tabs.hidden) {
          clearInterval(timer);
          if (activeCase === 'admin-kalpesh' || activeCase === 'admin-ninad' || activeCase === 'pc-pooja') {
            document.getElementById('tab-btn-dash').click();
          } else if (activeCase === 'empty-logs') {
            document.getElementById('tab-btn-logs').click();
          } else if (activeCase === 'edit-imported') {
            document.getElementById('tab-btn-logs').click();
            setTimeout(function () {
              var rows = document.querySelectorAll('#logs-body tr');
              for (var i = 0; i < rows.length; i++) {
                if (rows[i].textContent.indexOf('no time recorded') !== -1) {
                  var editBtn = rows[i].querySelector('button.btn.small');
                  if (editBtn) editBtn.click();
                  break;
                }
              }
            }, 140);
          }
        } else if (tries > 60) {
          clearInterval(timer);
        }
      }, 40);
    }
  });
})();
</script>
`;

const gsLiteral = JSON.stringify(gsModules);
const injectedMockScript = mockBackendAndCaseScript.replace('gsSourceCode', () => gsLiteral);

let out = indexHtml
  .replace('<?!= include_(\'styles\'); ?>', () => `${stylesHtml}\n${mockupStyles}`)
  .replace('<body>', () => `<body>\n${mockupBarHtml}`)
  .replace('<?!= include_(\'app.js\'); ?>', () => `${injectedMockScript}\n${appJsHtml}`);

fs.mkdirSync(path.dirname(outFile), { recursive: true });
fs.writeFileSync(outFile, out, 'utf8');
console.log('Generated synced preview mockup:', outFile, `(${out.length} bytes)`);
