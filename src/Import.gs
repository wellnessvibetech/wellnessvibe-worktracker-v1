/**
 * One-time import of the old Excel daily-task log ("Tejal - Daily Task.xlsx").
 *
 * How to run: upload the .xlsx to Google Drive, open it with Google Sheets,
 * put its ID (or URL) in Settings > LegacySheetId and the employee's email in
 * Settings > LegacyOwnerEmail, then use WorkTracker > Import legacy Excel data.
 *
 * Two kinds of tab are recognised by their header row:
 *   - main log   (Sheet1): Date, Activity, ..., Start Time, End Time
 *   - extra log  ("Jan 2026- Tasks"): Date, Place/ Time, Purpose/ Task, Smart office Entry status
 * Every other tab (MIS, Observations) is ignored.
 *
 * Running it again is safe: each imported row has an ImportKey and rows
 * already in the Logs tab (even deleted ones) are skipped.
 */

/**
 * Nobody ticked "additional" on old rows, so the import guesses with these rules.
 * Main-log rows count as additional when any of these is true.
 * Every row in the extra-work log counts as additional.
 */
var IMPORT_RULES = {
  EARLY_START_BEFORE_MIN: 9 * 60, // started before 09:00
  LATE_END_AFTER_MIN: 19 * 60, // ended after 19:00
  SUNDAY_IS_ADDITIONAL: true,
  LEAVE_DAY_IS_ADDITIONAL: true, // the row's day note says the person was on leave
};

function importLegacyData() {
  requireSheetAdmin_();
  var settings = readSettings_();
  var id = extractSheetId_(settings.LegacySheetId);
  if (!id) throw new Error('First put the old file\'s Google Sheet ID or URL in Settings > LegacySheetId.');
  var owner = String(settings.LegacyOwnerEmail || '').trim().toLowerCase();
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(owner)) {
    throw new Error('First put the employee\'s email in Settings > LegacyOwnerEmail.');
  }
  var ownerUser = readUsers_().filter(function (u) { return u.email === owner; })[0];
  var legacy = SpreadsheetApp.openById(id);

  var ctx = {
    owner: owner,
    ownerName: ownerUser ? ownerUser.name : owner.split('@')[0],
    year: parseInt(settings.LegacyYear, 10) || new Date().getFullYear(),
    tz: legacy.getSpreadsheetTimeZone(),
    now: new Date(),
    existingKeys: {},
    stats: {
      imported: 0, additional: 0, timeNotes: 0, duplicates: 0,
      skippedLeave: 0, skippedNoDate: 0, tabs: [], ignoredTabs: [],
    },
  };

  var lock = LockService.getScriptLock();
  lock.waitLock(30000);
  try {
    readLogs_(true).forEach(function (l) {
      if (l.importKey) ctx.existingKeys[l.importKey] = true;
    });
    var logs = [];
    legacy.getSheets().forEach(function (sh) {
      var found = detectLegacyTab_(sh);
      var before = logs.length;
      if (found.kind === 'main') logs = logs.concat(parseMainLogSheet_(sh, found.headerRow, ctx));
      else if (found.kind === 'extra') logs = logs.concat(parseExtraLogSheet_(sh, found.headerRow, ctx));
      else {
        ctx.stats.ignoredTabs.push(sh.getName());
        return;
      }
      ctx.stats.tabs.push(sh.getName() + ': ' + (logs.length - before));
    });
    appendLogs_(logs);
    logs.forEach(function (l) {
      ctx.stats.imported++;
      if (l.isAdditional) ctx.stats.additional++;
      if (l.timeNote) ctx.stats.timeNotes++;
    });
  } finally {
    lock.releaseLock();
  }

  var s = ctx.stats;
  var msg = [
    'Imported ' + s.imported + ' rows for ' + ctx.owner + '.',
    'Per tab: ' + (s.tabs.join(', ') || 'none'),
    'Marked as additional time: ' + s.additional,
    'Rows needing a time check (see TimeNote): ' + s.timeNotes,
    'Skipped as already imported: ' + s.duplicates,
    'Skipped leave/holiday rows: ' + s.skippedLeave,
    'Skipped rows without a date: ' + s.skippedNoDate,
    'Tabs ignored: ' + (s.ignoredTabs.join(', ') || 'none'),
  ].join('\n');
  Logger.log(msg);
  var ui = tryUi_();
  if (ui) ui.alert('Import finished', msg, ui.ButtonSet.OK);
  return s;
}

/* ------------------------------------------------------- tab readers */

function detectLegacyTab_(sh) {
  var rows = Math.min(6, sh.getLastRow());
  var cols = sh.getLastColumn();
  if (rows < 1 || cols < 1) return { kind: '' };
  var top = sh.getRange(1, 1, rows, cols).getDisplayValues();
  for (var r = 0; r < top.length; r++) {
    var line = top[r].join(' | ').toLowerCase();
    if (line.indexOf('activity') !== -1 && line.indexOf('start time') !== -1) return { kind: 'main', headerRow: r };
    if (line.indexOf('purpose') !== -1 && line.indexOf('smart office') !== -1) return { kind: 'extra', headerRow: r };
  }
  return { kind: '' };
}

function findCol_(headers, re) {
  for (var i = 0; i < headers.length; i++) if (re.test(headers[i])) return i;
  return -1;
}

function parseMainLogSheet_(sh, headerRow, ctx) {
  var range = sh.getDataRange();
  var values = range.getValues();
  var display = range.getDisplayValues();
  var H = display[headerRow].map(function (h) { return normalizeText_(h).toLowerCase(); });
  var c = {
    note: findCol_(H, /^month/),
    date: findCol_(H, /^date/),
    activity: findCol_(H, /^activity/),
    withWhom: findCol_(H, /^with whom/),
    dept: findCol_(H, /^department/),
    category: findCol_(H, /^category/),
    status: findCol_(H, /^status/),
    start: findCol_(H, /^start/),
    end: findCol_(H, /^end/),
    total: findCol_(H, /^total/),
    value: findCol_(H, /hv\s*\/\s*lv/),
  };
  if (c.activity < 0 || c.date < 0) return [];
  function cell(row, col) { return col < 0 ? '' : normalizeText_(display[row][col]); }

  var out = [];
  var seen = {};
  var lastDate = '';
  for (var r = headerRow + 1; r < values.length; r++) {
    var activity = cell(r, c.activity);
    var iso = legacyCellToIso_(values[r][c.date], ctx.tz) || '';
    if (iso) lastDate = iso;
    if (!activity || isHeaderRow_(activity)) continue;
    if (isLeaveRow_(activity)) {
      ctx.stats.skippedLeave++;
      continue;
    }
    iso = iso || lastDate;
    if (!iso) {
      ctx.stats.skippedNoDate++;
      continue;
    }

    var noteVal = c.note < 0 ? '' : values[r][c.note];
    var dayNote = typeof noteVal === 'string' ? normalizeText_(noteVal) : '';
    if (dayNote && monthFromName_(dayNote) && dayNote.length <= 10) dayNote = ''; // "SEPTEMBER" section markers

    var rawStart = cell(r, c.start);
    var rawEnd = cell(r, c.end);
    var t = resolveTimes_(rawStart, rawEnd);
    var totalMin = c.total < 0 ? 0 : Number(values[r][c.total]);
    if (!t.durationMin && totalMin > 0 && totalMin <= MAX_TASK_MINUTES) {
      t.durationMin = Math.round(totalMin);
      t.note = '';
    }

    var rawCat = cell(r, c.category);
    var rawDept = cell(r, c.dept);
    var dept = rawDept ? normalizeDepartment_(rawDept) : '';
    var notes = [];
    if (rawCat) notes.push('Original category: ' + rawCat);
    if (rawDept && dept !== rawDept) notes.push('Original department: ' + rawDept);
    if (dayNote) notes.push('Day note: ' + dayNote);
    if (!t.durationMin && (rawStart || rawEnd)) notes.push('Original time: ' + [rawStart, rawEnd].filter(Boolean).join(' to '));

    var key = makeImportKey_(sh.getName(), iso, activity, rawStart, seen);
    if (ctx.existingKeys[key]) {
      ctx.stats.duplicates++;
      continue;
    }
    var value = cell(r, c.value).toUpperCase();
    out.push(makeImportedLog_(ctx, {
      key: key,
      date: iso,
      activity: activity,
      withWhom: cell(r, c.withWhom),
      department: dept,
      category: guessCategory_(activity + ' ' + rawCat),
      status: normalizeStatus_(cell(r, c.status)),
      times: t,
      isAdditional: isAdditionalByRule_(iso, t, dayNote),
      smartOffice: '',
      workMode: '',
      value: /^(HV|LV|NV)$/.test(value) ? value : '',
      notes: notes.join(' · '),
    }));
  }
  return out;
}

function parseExtraLogSheet_(sh, headerRow, ctx) {
  var range = sh.getDataRange();
  var values = range.getValues();
  var display = range.getDisplayValues();
  var H = display[headerRow].map(function (h) { return normalizeText_(h).toLowerCase(); });
  var c = {
    date: findCol_(H, /^date/),
    part: findCol_(H, /part or full/),
    place: findCol_(H, /^place/),
    task: findCol_(H, /^purpose|^task/),
    smart: findCol_(H, /smart office/),
  };
  if (c.task < 0 || c.date < 0) return [];
  function cell(row, col) { return col < 0 ? '' : normalizeText_(display[row][col]); }

  // The tab name says which month the day labels belong to: "Jan 2026- Tasks".
  var tabMonth = /([a-z]{3,})\s*-?\s*(\d{4})/i.exec(sh.getName());
  var month = tabMonth ? monthFromName_(tabMonth[1]) : 0;
  var year = tabMonth ? Number(tabMonth[2]) : ctx.year;

  var out = [];
  var seen = {};
  var lastDate = '';
  var dayPart = '';
  for (var r = headerRow + 1; r < values.length; r++) {
    var label = cell(r, c.date);
    if (label) {
      var iso = legacyCellToIso_(values[r][c.date], ctx.tz) || parseLegacyDayLabel_(label, month, year);
      if (iso) {
        lastDate = iso;
        month = Number(iso.slice(5, 7));
      }
      dayPart = cell(r, c.part);
    }
    var task = cell(r, c.task);
    if (!task || isHeaderRow_(task)) continue;
    if (isLeaveRow_(task)) {
      ctx.stats.skippedLeave++;
      continue;
    }
    if (!lastDate) {
      ctx.stats.skippedNoDate++;
      continue;
    }
    var place = cell(r, c.place);
    var t = parseRangeText_(place);
    var notes = [];
    if (dayPart) notes.push('Day: ' + dayPart);
    if (place) notes.push('Original time/place: ' + place);

    var key = makeImportKey_(sh.getName(), lastDate, task, place, seen);
    if (ctx.existingKeys[key]) {
      ctx.stats.duplicates++;
      continue;
    }
    out.push(makeImportedLog_(ctx, {
      key: key,
      date: lastDate,
      activity: task,
      withWhom: '',
      department: '',
      category: guessCategory_(task),
      status: 'Done',
      times: t,
      isAdditional: true,
      smartOffice: /done|yes|entered/i.test(cell(r, c.smart)) ? 'Done' : 'Pending',
      workMode: t.workMode || '',
      value: '',
      notes: notes.join(' · '),
    }));
  }
  return out;
}

function makeImportedLog_(ctx, f) {
  var t = f.times;
  var hasDuration = t.durationMin > 0;
  return {
    id: Utilities.getUuid(),
    createdAt: ctx.now,
    updatedAt: ctx.now,
    email: ctx.owner,
    name: ctx.ownerName,
    date: f.date,
    day: dayNameIso_(f.date),
    activity: f.activity.slice(0, LIMITS.ACTIVITY),
    withWhom: f.withWhom.slice(0, LIMITS.SHORT_TEXT),
    department: f.department,
    category: f.category,
    status: f.status,
    // Times are only kept when they gave a usable duration; otherwise the original text is in Notes.
    startTime: hasDuration && t.startMin != null ? minutesToHHMM_(t.startMin) : '',
    endTime: hasDuration && t.endMin != null ? minutesToHHMM_(t.endMin) : '',
    durationMin: hasDuration ? t.durationMin : 0,
    isAdditional: f.isAdditional,
    workMode: f.workMode,
    value: f.value,
    smartOffice: f.isAdditional ? f.smartOffice : '',
    notes: f.notes.slice(0, LIMITS.NOTES),
    timeNote: hasDuration ? '' : t.note || 'no time recorded',
    source: SOURCES.IMPORT,
    deleted: false,
    importKey: f.key,
  };
}

function legacyCellToIso_(v, tz) {
  if (Object.prototype.toString.call(v) === '[object Date]') {
    return isNaN(v.getTime()) ? '' : Utilities.formatDate(v, tz, 'yyyy-MM-dd');
  }
  if (typeof v === 'number' && v > 30000 && v < 80000) return serialToIso_(v);
  return '';
}

function tryUi_() {
  try {
    return SpreadsheetApp.getUi();
  } catch (e) {
    return null;
  }
}

/* --------------------------------------- pure helpers (tested in Node) */

/** Spreadsheet day number (days since 1899-12-30) -> ISO date. */
function serialToIso_(n) {
  return utcToIso_(new Date(Date.UTC(1899, 11, 30) + Math.floor(n) * 86400000));
}

function extractSheetId_(s) {
  s = String(s || '').trim();
  var m = /\/d\/([a-zA-Z0-9_-]{20,})/.exec(s);
  if (m) return m[1];
  return /^[a-zA-Z0-9_-]{20,}$/.test(s) ? s : '';
}

function monthFromName_(s) {
  var i = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec']
    .indexOf(String(s || '').trim().slice(0, 3).toLowerCase());
  return i + 1; // 0 when not a month
}

/** "2nd Jan- Friday", "14th ", "29h Thurs" -> ISO date, using defaultMonth when no month is written. */
function parseLegacyDayLabel_(label, defaultMonth, year) {
  var m = /(\d{1,2})\s*(?:st|nd|rd|th|h)?\b[\s-]*([a-z]+)?/i.exec(String(label || ''));
  if (!m) return '';
  var day = Number(m[1]);
  var month = (m[2] && monthFromName_(m[2])) || defaultMonth;
  if (!month || !year) return '';
  var iso = year + '-' + pad2_(month) + '-' + pad2_(day);
  return isIsoDate_(iso) ? iso : '';
}

function isLeaveRow_(text) {
  var s = String(text || '');
  return /^\s*(on leave|offici?all?y on leave|holiday|was unwell|unwell|sick)\b/i.test(s) ||
    /^\s*leave\s*$/i.test(s) ||
    /\bholiday\s*$/i.test(s); // "Diwali holiday"
}

/** Header text repeated inside the sheet (a new month's block), not a task. */
function isHeaderRow_(activity) {
  return /^\s*(activity|time log sheet|purpose\s*\/?\s*task)\s*$/i.test(String(activity || ''));
}

function normalizeStatus_(s) {
  s = String(s || '');
  if (/done|complete/i.test(s)) return 'Done';
  if (/wip|progress/i.test(s)) return 'WIP';
  if (/follow/i.test(s)) return 'Follow up';
  return '';
}

/** Additional-time guess for old main-log rows; see IMPORT_RULES. */
function isAdditionalByRule_(iso, t, dayNote) {
  if (IMPORT_RULES.SUNDAY_IS_ADDITIONAL && dayNameIso_(iso) === 'Sunday') return true;
  if (IMPORT_RULES.LEAVE_DAY_IS_ADDITIONAL && /leave/i.test(dayNote || '')) return true;
  if (!(t.durationMin > 0) && t.note !== 'end time missing' && t.note !== 'start time missing') return false;
  if (t.startMin != null && t.startMin < IMPORT_RULES.EARLY_START_BEFORE_MIN) return true;
  if (t.endMin != null && (t.crossesMidnight || t.endMin > IMPORT_RULES.LATE_END_AFTER_MIN)) return true;
  return false;
}

/** Stable key so re-running the import skips rows it already brought in. */
function makeImportKey_(tab, iso, activity, timeText, seen) {
  var base = ['legacy', tab, iso, normalizeText_(activity).toLowerCase().slice(0, 120), normalizeText_(timeText).toLowerCase()].join('|');
  seen[base] = (seen[base] || 0) + 1;
  return base + '#' + seen[base];
}

var DEPARTMENT_RULES = [
  [/refund/i, 'Refund'],
  [/account/i, 'Accounts'],
  [/sales/i, 'Sales'],
  [/automation/i, 'Automation'],
  [/social/i, 'Social Media'],
  [/\bml\b|mission lehar/i, 'BM - ML'],
  [/\bbm\b|bodh/i, 'BM'],
  [/\bcst\b|\bcrm\b|customer/i, 'CST'],
  [/\bhr\b|interview/i, 'HR'],
  [/voi?ce? ?scan|voce/i, 'Voice Scan'],
  [/webinar/i, 'Webinar'],
  [/nurtur/i, 'Nurturing'],
  [/\bclc\b/i, 'CLC'],
  [/\bf\s*-?\s*24\b|fortune/i, 'F-24'],
  [/deliver/i, 'Delivery'],
];

function normalizeDepartment_(raw) {
  raw = normalizeText_(raw);
  if (!raw) return '';
  for (var i = 0; i < DEPARTMENT_RULES.length; i++) {
    if (DEPARTMENT_RULES[i][0].test(raw)) return DEPARTMENT_RULES[i][1];
  }
  return 'Other';
}

/** First matching rule wins, so the more specific rules come first. */
var CATEGORY_RULES = [
  [/6[\s-]?months?|journey|voice scan mentoring/i, 'Voice Scan - 6-Month Journey'],
  [/repor?t? reading|listening to the (voice )?recording|report understanding|voice (reading|listening) of/i, 'Voice Scan - Report Reading'],
  [/interview/i, 'Interviews'],
  [/aimlay|research|journal/i, 'Research Paper (Aimlay)'],
  [/kirtan/i, 'Kirtan Practice'],
  [/\bf\s*-?\s*24\b|fortune ?24/i, 'F-24 Coordination'],
  [/tech (and|&) general support|general support|tech support/i, 'Tech & Customer Support'],
  [/nurtur/i, 'Nurturing Session'],
  [/\bdgm\b|growth matrix|groth matrix/i, 'DGM - Hosting'],
  [/navel/i, 'Navel Activation Program'],
  [/voi?ce ?scan|voce scan|\bvs\b/i, 'Voice Scan - Follow-up / Booking'],
  [/calend[ae]r|calendly|calednly/i, 'Calendar / Calendly Setup'],
  [/webinar|weinar|business dna|community warrior|dna warrior|repattern|\bl0\b/i, function (t) {
    return /prep|flow|discussion|meeting|practi[cs]e|ppt|slides|guidance/i.test(t) && !/hosting/i.test(t)
      ? 'Webinar - Prep / Flow Meeting'
      : 'Webinar - Hosting';
  }],
  [/\bclc\b|compassionate leader|mentoring/i, function (t) {
    return /prep|work on|exercises? for|notes|ppt|workbook|pdf|curriculum/i.test(t)
      ? 'CLC / Mentoring - Prep'
      : 'CLC / Mentoring - Hosting';
  }],
  [/maulie.*(weekly|meet)|weekly.*(maulie|mission lehar|\bml\b)/i, 'Mission Lehar - Weekly Meeting'],
  [/(school|cosmos|\bdav\b|dyaneshwar|kandivali).*(visit|session)|(visit|session).*(school|cosmos|\bdav\b|dyaneshwar)/i, 'Mission Lehar - School Visit'],
  [/\bml\b|mission lehar|\bbm\b|bodh|spanda|curriculum|stock|vendor|time ?table|volunteer|maulie|school|principal/i, 'BM / ML Follow-ups'],
  [/\bcst\b|call audit|audit|checklist|\bkra\b|training|handover|new joinee|induction|guiding|guidance/i, 'CST Guidance / Training / Audit'],
  [/review|monthly meeting|meeting - monthly|stand ?-?up|entire (office|team)|updates about the work/i, 'Review Meeting'],
  [/support|quer(y|ies)|customer|client/i, 'Tech & Customer Support'],
  [/task sheet|daily task|sales order|updation|misc/i, 'Task Sheet / Misc'],
];

function guessCategory_(text) {
  text = normalizeText_(text);
  for (var i = 0; i < CATEGORY_RULES.length; i++) {
    var rule = CATEGORY_RULES[i];
    if (rule[0].test(text)) return typeof rule[1] === 'function' ? rule[1](text) : rule[1];
  }
  return 'Other';
}
