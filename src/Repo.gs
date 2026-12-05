/**
 * Reading and writing the spreadsheet tabs.
 * Columns are found by their header text, so reordering columns in the sheet
 * is safe as long as the header names stay the same.
 */

var _ss = null;
var _usersCache = null;
var _listsCache = null;

function ss_() {
  if (!_ss) _ss = SpreadsheetApp.getActiveSpreadsheet();
  if (!_ss) throw new Error('This script must stay attached to its Google Sheet.');
  return _ss;
}

function sheet_(name) {
  var sh = ss_().getSheetByName(name);
  if (!sh) throw new Error('The "' + name + '" tab is missing. Open the Sheet and run WorkTracker > Set up / repair tabs.');
  return sh;
}

function tz_() {
  return Session.getScriptTimeZone() || APP_TZ;
}

function todayIso_() {
  return Utilities.formatDate(new Date(), tz_(), 'yyyy-MM-dd');
}

function toBool_(v) {
  if (v === true) return true;
  if (v === false || v == null) return false;
  return /^(true|yes|y|1)$/i.test(String(v).trim());
}

/** Prevents text that starts with = + - @ from being read by Sheets as a formula. */
function safeCell_(v) {
  if (typeof v === 'string' && /^[=+\-@]/.test(v)) return "'" + v;
  return v;
}

function cellToIso_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz_(), 'yyyy-MM-dd');
  }
  var s = String(v == null ? '' : v).trim();
  return isIsoDate_(s) ? s : '';
}

function cellToHHMM_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz_(), 'HH:mm');
  }
  var s = String(v == null ? '' : v).trim();
  return hhmmToMinutes_(s) == null ? '' : s;
}

function cellToDateTimeText_(v) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz_(), "yyyy-MM-dd'T'HH:mm:ss");
  }
  return String(v == null ? '' : v);
}

/** ISO calendar date -> Date at local midnight in the script timezone (the Sheet uses the same zone). */
function isoToSheetDate_(iso) {
  var p = iso.split('-').map(Number);
  return new Date(p[0], p[1] - 1, p[2]);
}

function headerIndex_(headers) {
  var idx = {};
  headers.forEach(function (h, i) {
    var key = String(h).trim();
    if (key && !(key in idx)) idx[key] = i;
  });
  return idx;
}

/* ------------------------------------------------------------------ Logs */

/** Field name in code -> header in the Logs tab. */
var LOG_FIELDS = {
  id: 'ID', createdAt: 'CreatedAt', updatedAt: 'UpdatedAt', email: 'Email', name: 'Name',
  date: 'Date', day: 'Day', activity: 'Activity', withWhom: 'WithWhom', department: 'Department',
  category: 'Category', status: 'Status', startTime: 'StartTime', endTime: 'EndTime',
  durationMin: 'DurationMin', isAdditional: 'IsAdditional', workMode: 'WorkMode', value: 'Value',
  smartOffice: 'SmartOfficeEntry', notes: 'Notes', timeNote: 'TimeNote', source: 'Source',
  deleted: 'Deleted', importKey: 'ImportKey',
};

function logsTable_() {
  var sh = sheet_(SHEETS.LOGS);
  var lastCol = sh.getLastColumn();
  var headers = sh.getRange(1, 1, 1, lastCol).getValues()[0];
  var idx = headerIndex_(headers);
  Object.keys(LOG_FIELDS).forEach(function (f) {
    if (!(LOG_FIELDS[f] in idx)) {
      throw new Error('The Logs tab has no "' + LOG_FIELDS[f] + '" column. Run WorkTracker > Set up / repair tabs.');
    }
  });
  return { sheet: sh, headers: headers, idx: idx };
}

function rowToLog_(row, idx, rowNumber) {
  function g(f) { return row[idx[LOG_FIELDS[f]]]; }
  var date = cellToIso_(g('date'));
  return {
    _row: rowNumber,
    _rawRow: row,
    id: String(g('id') || ''),
    createdAt: cellToDateTimeText_(g('createdAt')),
    updatedAt: cellToDateTimeText_(g('updatedAt')),
    email: String(g('email') || '').trim().toLowerCase(),
    name: String(g('name') || ''),
    date: date,
    day: date ? dayNameIso_(date) : String(g('day') || ''),
    activity: String(g('activity') || ''),
    withWhom: String(g('withWhom') || ''),
    department: String(g('department') || ''),
    category: String(g('category') || ''),
    status: String(g('status') || ''),
    startTime: cellToHHMM_(g('startTime')),
    endTime: cellToHHMM_(g('endTime')),
    durationMin: Number(g('durationMin')) || 0,
    isAdditional: toBool_(g('isAdditional')),
    workMode: String(g('workMode') || ''),
    value: String(g('value') || ''),
    smartOffice: String(g('smartOffice') || ''),
    notes: String(g('notes') || ''),
    timeNote: String(g('timeNote') || ''),
    source: String(g('source') || ''),
    deleted: toBool_(g('deleted')),
    importKey: String(g('importKey') || ''),
  };
}

/** All log rows. Deleted rows are left out unless includeDeleted is true. */
function readLogs_(includeDeleted) {
  var t = logsTable_();
  var last = t.sheet.getLastRow();
  if (last < 2) return [];
  var values = t.sheet.getRange(2, 1, last - 1, t.headers.length).getValues();
  var out = [];
  for (var i = 0; i < values.length; i++) {
    var log = rowToLog_(values[i], t.idx, i + 2);
    if (!log.id) continue;
    if (log.deleted && !includeDeleted) continue;
    out.push(log);
  }
  return out;
}

/**
 * Builds the sheet row for a log. When the log was read from the sheet, its
 * original row is the starting point, so extra columns an admin added are kept.
 * CreatedAt/UpdatedAt are only written when they are Date objects; text read
 * back from the sheet keeps the original cell value.
 */
function logToRow_(log, t) {
  var row = log._rawRow ? log._rawRow.slice() : [];
  for (var i = 0; i < t.headers.length; i++) if (row[i] === undefined) row[i] = '';
  row.length = t.headers.length;
  Object.keys(LOG_FIELDS).forEach(function (f) {
    var v = log[f];
    var isDate = Object.prototype.toString.call(v) === '[object Date]';
    if ((f === 'createdAt' || f === 'updatedAt') && !isDate && log._rawRow) return;
    if (f === 'date') v = v ? isoToSheetDate_(v) : '';
    else if (f === 'isAdditional' || f === 'deleted') v = !!v;
    else if (f === 'durationMin') v = Number(v) || 0;
    else if (v == null) v = '';
    else if (!isDate) v = safeCell_(String(v));
    row[t.idx[LOG_FIELDS[f]]] = v;
  });
  return row;
}

function appendLogs_(logs) {
  if (!logs.length) return;
  var t = logsTable_();
  var rows = logs.map(function (l) { return logToRow_(l, t); });
  var CHUNK = 500;
  for (var i = 0; i < rows.length; i += CHUNK) {
    var part = rows.slice(i, i + CHUNK);
    t.sheet.getRange(t.sheet.getLastRow() + 1, 1, part.length, t.headers.length).setValues(part);
  }
}

function findLogById_(id) {
  var t = logsTable_();
  var col = t.idx[LOG_FIELDS.id] + 1;
  var last = t.sheet.getLastRow();
  if (last < 2 || !id) return null;
  var hit = t.sheet.getRange(2, col, last - 1, 1).createTextFinder(id).matchEntireCell(true).findNext();
  if (!hit) return null;
  var r = hit.getRow();
  var row = t.sheet.getRange(r, 1, 1, t.headers.length).getValues()[0];
  return rowToLog_(row, t.idx, r);
}

function writeLogRow_(log) {
  var t = logsTable_();
  t.sheet.getRange(log._row, 1, 1, t.headers.length).setValues([logToRow_(log, t)]);
}

/* ----------------------------------------------------------------- Users */

function readUsers_() {
  if (_usersCache) return _usersCache;
  var sh = sheet_(SHEETS.USERS);
  var values = sh.getDataRange().getValues();
  var idx = headerIndex_(values[0] || []);
  var out = [];
  for (var i = 1; i < values.length; i++) {
    var email = String(values[i][idx.Email] || '').trim().toLowerCase();
    if (!email) continue;
    var roleRaw = String(values[i][idx.Role] || '').trim().toLowerCase();
    var role = ROLES.STAFF;
    if (roleRaw === 'admin') role = ROLES.ADMIN;
    else if (roleRaw === 'hr') role = ROLES.HR;
    else if (roleRaw === 'pc' || roleRaw === 'program coordinator' || roleRaw === 'project coordinator') role = ROLES.PC;
    var activeRaw = values[i][idx.Active];
    var inactive = activeRaw === false || /^(false|no|n|0)$/i.test(String(activeRaw == null ? '' : activeRaw).trim());
    out.push({
      email: email,
      name: String(values[i][idx.Name] || '').trim() || email.split('@')[0],
      role: role,
      active: !inactive,
    });
  }
  _usersCache = out;
  return out;
}

/* ----------------------------------------------------------------- Lists */

function readLists_() {
  if (_listsCache) return _listsCache;
  var sh = sheet_(SHEETS.LISTS);
  var values = sh.getDataRange().getValues();
  var headers = values[0] || [];
  var out = {};
  LIST_KEYS.forEach(function (k) { out[k] = []; });
  headers.forEach(function (h, c) {
    var key = String(h).trim();
    if (!(key in out)) return;
    var seen = {};
    for (var r = 1; r < values.length; r++) {
      var v = String(values[r][c] == null ? '' : values[r][c]).trim();
      if (v && !seen[v.toLowerCase()]) {
        seen[v.toLowerCase()] = true;
        out[key].push(v);
      }
    }
  });
  _listsCache = out;
  return out;
}

/* -------------------------------------------------------------- Settings */

function readSettings_() {
  var sh = sheet_(SHEETS.SETTINGS);
  var values = sh.getDataRange().getValues();
  var out = {};
  for (var i = 1; i < values.length; i++) {
    var k = String(values[i][0] || '').trim();
    if (k) out[k] = String(values[i][1] == null ? '' : values[i][1]).trim();
  }
  return out;
}
