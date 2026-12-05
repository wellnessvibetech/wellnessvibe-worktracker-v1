#!/usr/bin/env node
/**
 * Generates docs/mockup/index.html directly from src/ so the preview mockup
 * stays 100% aligned with the live Apps Script web app UI, styles, validation,
 * and dashboard logic. Run after any change to src/:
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
    width: auto; min-width: 240px; padding: 4px 8px; font-size: 12.5px;
    background: #2E2535; color: #FFFFFF; border: 1px solid #4E3C58; border-radius: 7px;
  }
  .mockup-bar .m-btn {
    border: 1px solid #4E3C58; background: #2E2535; color: #E4DAEA;
    border-radius: 7px; padding: 4px 10px; font-size: 12px; font-weight: 600; cursor: pointer;
  }
  .mockup-bar .m-btn:hover { background: #3B2F44; }
  .mockup-bar .m-btn[aria-pressed="true"] { background: #6A4472; color: #FFFFFF; border-color: #E6BDEC; }
  .mockup-bar .m-right { margin-left: auto; display: flex; gap: 6px; align-items: center; flex-wrap: wrap; }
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
  /* Adjust app sticky topbar beneath mockup bar when visible */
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
      <option value="profile-picker">1. Open Link — Employee Profile Picker</option>
      <option value="staff-tejal">2. Staff (Tejal) — Add Task &amp; My Logs</option>
      <option value="hr-add-other">3. HR — Add Task for Any Employee &amp; Team Logs</option>
      <option value="pc-coordinator">4. PC — Program Coordinator View &amp; Team Dashboard</option>
      <option value="admin-overview">5. Admin — Full Office vs Home Dashboard</option>
      <option value="edit-imported">6. Edit Imported Row (TimeNote &amp; Banner)</option>
      <option value="empty-logs">7. Empty Logs &amp; Empty Dashboard States</option>
      <option value="denied-inactive">8. Denied / Inactive Account</option>
      <option value="no-users">9. Fresh Setup — Empty Users Tab Fallback</option>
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
    try { return window.sessionStorage.getItem('wv_mockup_case') || 'admin-overview'; } catch (e) { return 'admin-overview'; }
  }
  function saveCaseParam(id) {
    try { window.sessionStorage.setItem('wv_mockup_case', id); } catch (e) {}
    try { window.history.replaceState(null, '', '#case=' + id); } catch (e) {}
  }

  var activeCase = readCaseParam();
  saveCaseParam(activeCase);

  var CASE_SESSION_EMAIL = {
    'profile-picker': '',
    'staff-tejal': 'tejal@wellnessvibe.com',
    'hr-add-other': 'hr@wellnessvibe.com',
    'pc-coordinator': 'pc@wellnessvibe.com',
    'admin-overview': 'tech@wellnessvibe.com',
    'edit-imported': 'tejal@wellnessvibe.com',
    'empty-logs': 'tejal@wellnessvibe.com',
    'denied-inactive': 'former@wellnessvibe.com',
    'no-users': '',
  };

  if (activeCase === 'profile-picker' || activeCase === 'no-users') {
    try { window.localStorage.removeItem('wv_worktracker_user_email'); } catch (e) {}
  }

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
    if (activeCase === 'no-users') return [];
    return [
      { email: 'tech@wellnessvibe.com', name: 'Tech Admin', role: 'Admin', active: true },
      { email: 'hr@wellnessvibe.com', name: 'Riya (HR)', role: 'HR', active: true },
      { email: 'pc@wellnessvibe.com', name: 'Maulie (PC)', role: 'PC', active: true },
      { email: 'tejal@wellnessvibe.com', name: 'Tejal', role: 'Staff', active: true },
      { email: 'tanvi@wellnessvibe.com', name: 'Tanvi', role: 'Staff', active: true },
      { email: 'former@wellnessvibe.com', name: 'Former Staff', role: 'Staff', active: false },
    ];
  }

  function seedLogs() {
    if (activeCase === 'empty-logs' || activeCase === 'no-users') return [];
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
        id: 'mock-3', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(1), activity: 'Calendly booking & customer follow-up calls',
        withWhom: 'Independently', department: 'CST', category: 'Calendar / Calendly Setup',
        status: 'Done', startTime: '11:30', endTime: '13:00', durationMin: 90,
        isAdditional: false, workMode: 'Office', value: 'LV', smartOffice: '',
        notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-4', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(2), activity: 'Early morning CLC Mentoring prep & workbook updates',
        withWhom: 'Tanvi', department: 'CLC', category: 'CLC / Mentoring - Prep',
        status: 'WIP', startTime: '06:30', endTime: '08:15', durationMin: 105,
        isAdditional: true, workMode: 'Home', value: 'HV', smartOffice: 'Done',
        notes: 'Logged early morning prep before normal shift.', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-5', email: 'tanvi@wellnessvibe.com', name: 'Tanvi',
        date: isoDaysAgo(1), activity: 'Mission Lehar school visit coordination & attendance audit',
        withWhom: 'Maulie & School Principal', department: 'BM - ML', category: 'Mission Lehar - School Visit',
        status: 'Done', startTime: '09:30', endTime: '13:30', durationMin: 240,
        isAdditional: false, workMode: 'Field', value: 'HV', smartOffice: '',
        notes: 'Added by PC during weekly sync.', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-6', email: 'tanvi@wellnessvibe.com', name: 'Tanvi',
        date: isoDaysAgo(3), activity: 'CST call audit & induction review for new joinee',
        withWhom: 'Riya (HR)', department: 'HR', category: 'CST Guidance / Training / Audit',
        status: 'Follow up', startTime: '15:00', endTime: '17:00', durationMin: 120,
        isAdditional: false, workMode: 'Office', value: 'HV', smartOffice: '',
        notes: 'Scheduled follow-up with HR.', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-7', email: 'pc@wellnessvibe.com', name: 'Maulie (PC)',
        date: isoDaysAgo(4), activity: 'Mission Lehar weekly review & curriculum tracking',
        withWhom: 'Tejal & Tanvi', department: 'BM - ML', category: 'Mission Lehar - Weekly Meeting',
        status: 'Done', startTime: '14:00', endTime: '16:00', durationMin: 120,
        isAdditional: false, workMode: 'Online', value: 'HV', smartOffice: '',
        notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-8', email: 'hr@wellnessvibe.com', name: 'Riya (HR)',
        date: isoDaysAgo(5), activity: 'Candidate screening & CST onboarding interviews',
        withWhom: 'Vaibhavji', department: 'HR', category: 'Interviews',
        status: 'Done', startTime: '10:30', endTime: '13:00', durationMin: 150,
        isAdditional: false, workMode: 'Office', value: 'HV', smartOffice: '',
        notes: '', timeNote: '', source: 'WebApp', deleted: false, importKey: '',
      },
      {
        id: 'mock-9', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(10), activity: 'Office work related to Voice Scan - Booking Calendars & zoom links',
        withWhom: 'Independently', department: 'CST', category: 'Voice Scan - Follow-up / Booking',
        status: 'Done', startTime: '', endTime: '', durationMin: 0,
        isAdditional: false, workMode: '', value: '', smartOffice: '',
        notes: 'Original category: Voice Scan Scheduling · Original time: Full day', timeNote: 'no time recorded',
        source: 'Import', deleted: false, importKey: 'legacy|Sheet1|sample-9',
      },
      {
        id: 'mock-10', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(18), activity: 'DGM - First day adding participants & solving Zoom Q&A',
        withWhom: 'Vibhushri & Team', department: 'Webinar', category: 'DGM - Hosting',
        status: 'Done', startTime: '20:00', endTime: '23:00', durationMin: 180,
        isAdditional: true, workMode: 'Home', value: 'HV', smartOffice: 'Done',
        notes: 'Day: Full time · Original time/place: 8 pm to 11 pm', timeNote: '',
        source: 'Import', deleted: false, importKey: 'legacy|Jan 2026- Tasks|sample-10',
      },
      {
        id: 'mock-11', email: 'tejal@wellnessvibe.com', name: 'Tejal',
        date: isoDaysAgo(35), activity: 'Review meeting & monthly updates across CST & Delivery',
        withWhom: 'Entire team', department: 'CST', category: 'Review Meeting',
        status: 'Done', startTime: '11:00', endTime: '13:30', durationMin: 150,
        isAdditional: false, workMode: 'Office', value: 'LV', smartOffice: '',
        notes: '', timeNote: '', source: 'Import', deleted: false, importKey: 'legacy|Sheet1|sample-11',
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

  // Build isolated Apps Script runtime scope inside the browser.
  var gasFn = new Function(
    'Session', 'Utilities', 'LockService', 'HtmlService',
    'readUsers_', 'readLists_', 'readLogs_', 'appendLogs_', 'findLogById_', 'writeLogRow_', 'todayIso_',
    gsSourceCode + '\\nreturn { getBootstrap: getBootstrap, saveTask: saveTask, deleteTask: deleteTask, getLogs: getLogs, getDashboard: getDashboard };'
  );

  var gasApi = gasFn(
    {
      getActiveUser: function () { return { getEmail: function () { return CASE_SESSION_EMAIL[activeCase] || ''; } }; },
      getEffectiveUser: function () { return { getEmail: function () { return 'tech@wellnessvibe.com'; } }; },
      getScriptTimeZone: function () { return 'Asia/Kolkata'; },
    },
    {
      getUuid: function () { return 'mock-' + Math.random().toString(36).slice(2, 10); },
      formatDate: function (d) { return d.toISOString(); },
    },
    {
      getScriptLock: function () { return { waitLock: function () {}, releaseLock: function () {} }; },
    },
    {},
    function () { return dbUsers.slice(); },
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

  // Polyfill google.script.run for the real app.js.html.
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

  // Wire the mockup case bar once DOM is ready.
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

    // Apply initial tab/edit actions for showcase cases once bootstrap completes.
    if (activeCase === 'admin-overview' || activeCase === 'pc-coordinator' || activeCase === 'empty-logs' || activeCase === 'edit-imported') {
      var tries = 0;
      var timer = setInterval(function () {
        tries++;
        var tabs = document.getElementById('tabs');
        if (tabs && !tabs.hidden) {
          clearInterval(timer);
          if (activeCase === 'admin-overview' || activeCase === 'pc-coordinator') {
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
