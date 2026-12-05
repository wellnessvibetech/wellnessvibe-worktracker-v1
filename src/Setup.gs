/**
 * One-time setup and the WorkTracker menu in the Google Sheet.
 * setup() is safe to run again: it only adds what is missing.
 */

function onOpen() {
  SpreadsheetApp.getUi()
    .createMenu('WorkTracker')
    .addItem('Set up / repair tabs', 'setup')
    .addItem('Open web app link', 'showWebAppLink')
    .addSeparator()
    .addItem('Import legacy Excel data', 'importLegacyData')
    .addToUi();
}

function setup() {
  // Public so the menu can call it. Block anyone but the owner or an admin
  // (the web app runs as the owner, so this guard matters).
  var email = currentEmail_();
  var owner = ownerEmail_();
  var hasUsersTab = !!ss_().getSheetByName(SHEETS.USERS);
  var isSheetAdmin = hasUsersTab && !!readUsers_().filter(function (u) {
    return u.email === email && u.active && u.role === ROLES.ADMIN;
  })[0];
  if (email !== owner && !isSheetAdmin) {
    throw new Error('Only the owner of this Sheet or an admin can run setup.');
  }

  var ss = ss_();
  var notes = [];
  if (ss.getSpreadsheetTimeZone() !== tz_()) {
    ss.setSpreadsheetTimeZone(tz_());
    notes.push('Sheet timezone set to ' + tz_() + '.');
  }

  setupLogs_(ss);
  setupUsers_(ss, owner, notes);
  setupLists_(ss);
  setupSettings_(ss);

  // A new bound Sheet starts with an empty "Sheet1"; remove it once our tabs exist.
  var blank = ss.getSheetByName('Sheet1');
  if (blank && blank.getLastRow() === 0 && ss.getSheets().length > 1) ss.deleteSheet(blank);

  var msg = 'Setup complete.\n\n' + (notes.length ? notes.join('\n') + '\n\n' : '') +
    'Next: add your staff to the Users tab, then deploy the web app (see README).';
  var ui = tryUi_();
  if (ui) ui.alert(APP_NAME, msg, ui.ButtonSet.OK);
  return msg;
}

function ensureSheet_(ss, name, headers) {
  var sh = ss.getSheetByName(name) || ss.insertSheet(name);
  var lastCol = sh.getLastColumn();
  var existing = lastCol ? sh.getRange(1, 1, 1, lastCol).getValues()[0].map(String) : [];
  var missing = headers.filter(function (h) { return existing.indexOf(h) === -1; });
  if (!existing.filter(String).length) {
    sh.getRange(1, 1, 1, headers.length).setValues([headers]);
  } else if (missing.length) {
    sh.getRange(1, lastCol + 1, 1, missing.length).setValues([missing]);
  }
  sh.setFrozenRows(1);
  sh.getRange(1, 1, 1, sh.getLastColumn()).setFontWeight('bold').setBackground('#f3f3f3');
  return sh;
}

function columnOf_(sh, header) {
  var headers = sh.getRange(1, 1, 1, sh.getLastColumn()).getValues()[0].map(String);
  return headers.indexOf(header) + 1;
}

function setupLogs_(ss) {
  var sh = ensureSheet_(ss, SHEETS.LOGS, LOG_HEADERS);
  var maxRows = sh.getMaxRows();
  function fmt(header, format) {
    var col = columnOf_(sh, header);
    if (col) sh.getRange(2, col, maxRows - 1, 1).setNumberFormat(format);
  }
  fmt('Date', 'yyyy-mm-dd');
  fmt('CreatedAt', 'yyyy-mm-dd hh:mm');
  fmt('UpdatedAt', 'yyyy-mm-dd hh:mm');
  fmt('StartTime', '@'); // keep "HH:mm" as plain text
  fmt('EndTime', '@');
  fmt('DurationMin', '0');
  var idCol = columnOf_(sh, 'ID');
  if (idCol) sh.getRange(2, idCol, maxRows - 1, 1).setNumberFormat('@');
}

function setupUsers_(ss, owner, notes) {
  var sh = ensureSheet_(ss, SHEETS.USERS, ['Email', 'Name', 'Role', 'Active']);
  var synced = syncSeedUsers_(sh);
  if (synced > 0) notes.push('Updated Users tab with ' + synced + ' configured team change(s).');
  if (sh.getLastRow() < 2 && owner) {
    var name = owner.split('@')[0];
    sh.getRange(2, 1, 1, 5).setValues([[owner, name, ROLES.ADMIN, 'Yes', name.toLowerCase()]]);
    notes.push('Added ' + owner + ' as the first Admin.');
  }
  var rows = sh.getMaxRows() - 1;
  var roleCol = columnOf_(sh, 'Role');
  var activeCol = columnOf_(sh, 'Active');
  var passCol = columnOf_(sh, 'Password');
  sh.getRange(2, roleCol, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList([ROLES.ADMIN, ROLES.HR, ROLES.PC, ROLES.EA, ROLES.STAFF], true).setAllowInvalid(false).build());
  sh.getRange(2, activeCol, rows, 1).setDataValidation(
    SpreadsheetApp.newDataValidation().requireValueInList(['Yes', 'No'], true).setAllowInvalid(false).build());
  if (passCol) sh.getRange(2, passCol, rows, 1).setNumberFormat('@');
  sh.getRange('F1').setValue('How to use');
  sh.getRange('F2').setValue('One row per employee. Email is their login ID; Password is their login password. ' +
    'Role: Admin, HR, PC and EA can add/edit tasks for any employee and view all logs; Staff sees only their own. ' +
    'Active: No blocks access (blank counts as Yes).');
  sh.getRange('F1').setFontWeight('bold');
  sh.setColumnWidth(6, 420);
  sh.getRange('F2').setWrap(true);
}

function setupLists_(ss) {
  var existed = !!ss.getSheetByName(SHEETS.LISTS);
  var sh = ensureSheet_(ss, SHEETS.LISTS, LIST_KEYS);
  if (existed && sh.getLastRow() > 1) {
    // Fill only list columns that are still empty (e.g. a column added in an update).
    LIST_KEYS.forEach(function (k) {
      var col = columnOf_(sh, k);
      var vals = sh.getRange(2, col, Math.max(sh.getLastRow() - 1, 1), 1).getValues().filter(function (r) { return String(r[0]).trim(); });
      if (!vals.length) writeListColumn_(sh, col, DEFAULT_LISTS[k]);
    });
    return;
  }
  LIST_KEYS.forEach(function (k) { writeListColumn_(sh, columnOf_(sh, k), DEFAULT_LISTS[k]); });
  sh.autoResizeColumns(1, LIST_KEYS.length);
}

function writeListColumn_(sh, col, values) {
  if (!values || !values.length) return;
  sh.getRange(2, col, values.length, 1).setValues(values.map(function (v) { return [v]; }));
}

function setupSettings_(ss) {
  var sh = ensureSheet_(ss, SHEETS.SETTINGS, ['Key', 'Value', 'Help']);
  var keys = sh.getLastRow() > 1 ? sh.getRange(2, 1, sh.getLastRow() - 1, 1).getValues().map(function (r) { return String(r[0]); }) : [];
  var add = SETTINGS_DEFAULTS.filter(function (row) { return keys.indexOf(row[0]) === -1; });
  if (add.length) sh.getRange(sh.getLastRow() + 1, 1, add.length, 3).setValues(add);
  sh.getRange(2, 2, Math.max(sh.getLastRow() - 1, 1), 1).setNumberFormat('@');
  sh.setColumnWidth(2, 320);
  sh.setColumnWidth(3, 480);
}

function showWebAppLink() {
  var ui = tryUi_();
  var url = '';
  try {
    url = ScriptApp.getService().getUrl() || '';
  } catch (e) {
    url = '';
  }
  var msg = url
    ? 'Share this link with your staff:\n\n' + url
    : 'The web app is not deployed yet. In the Apps Script editor use Deploy > New deployment > Web app (see README).';
  if (ui) ui.alert('Web app link', msg, ui.ButtonSet.OK);
  return msg;
}
