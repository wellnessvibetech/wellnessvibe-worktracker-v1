/**
 * Functions the web page calls through google.script.run.
 * Every function checks who is calling before touching any data.
 */

function getBootstrap() {
  var user = getCurrentUser_();
  if (!user.role) return { denied: true, email: user.email };
  var out = {
    appName: APP_NAME,
    today: todayIso_(),
    user: { email: user.email, name: user.name, role: user.role, isAdmin: !!user.isAdmin },
    lists: readLists_(),
    valueOptions: VALUE_OPTIONS,
    smartOfficeValues: SMART_OFFICE_VALUES,
    employees: [],
  };
  if (user.isAdmin) {
    out.employees = readUsers_().map(function (u) {
      return { email: u.email, name: u.name, active: u.active };
    });
  }
  return out;
}

/** Creates a task, or updates one when task.id is set. Returns the saved task. */
function saveTask(task) {
  var user = requireUser_();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var existing = null;
    if (task && task.id) {
      existing = findLogById_(String(task.id));
      if (!existing || existing.deleted) throw new Error('This entry no longer exists. Refresh the page.');
      assertCanEdit_(user, existing);
    }
    var clean = validateTask_(task, { lists: readLists_(), today: todayIso_(), existing: existing });
    var now = new Date();
    var log;
    if (existing) {
      log = existing;
      Object.keys(clean).forEach(function (k) { log[k] = clean[k]; });
      log.updatedAt = now;
      writeLogRow_(log);
    } else {
      log = clean;
      log.id = Utilities.getUuid();
      log.createdAt = now;
      log.updatedAt = now;
      log.email = user.email;
      log.name = user.name;
      log.source = SOURCES.WEB;
      log.deleted = false;
      log.importKey = '';
      appendLogs_([log]);
    }
    return toClient_(log);
  } finally {
    lock.releaseLock();
  }
}

function deleteTask(id) {
  var user = requireUser_();
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var log = findLogById_(String(id || ''));
    if (!log || log.deleted) throw new Error('This entry no longer exists. Refresh the page.');
    assertCanEdit_(user, log);
    log.deleted = true;
    log.updatedAt = new Date();
    writeLogRow_(log);
    return { ok: true, id: log.id };
  } finally {
    lock.releaseLock();
  }
}

function getLogs(filter) {
  var user = requireUser_();
  var f = normalizeFilter_(filter, user, todayIso_());
  var rows = readLogs_().filter(function (l) { return matchesFilter_(l, f); });
  rows.sort(compareLogsDesc_);
  var totalMin = 0;
  var additionalMin = 0;
  rows.forEach(function (r) {
    totalMin += r.durationMin;
    if (r.isAdditional) additionalMin += r.durationMin;
  });
  return {
    range: f.range,
    total: rows.length,
    totalMin: totalMin,
    additionalMin: additionalMin,
    truncated: rows.length > LIMITS.MAX_ROWS_RETURNED,
    rows: rows.slice(0, LIMITS.MAX_ROWS_RETURNED).map(toClient_),
  };
}

function getDashboard(filter) {
  var user = requireUser_();
  var today = todayIso_();
  var f = normalizeFilter_(filter, user, today);
  var scoped = readLogs_().filter(function (l) { return !f.email || l.email === f.email; });
  var inRange = scoped.filter(function (l) { return inRange_(l.date, f.range); });
  return buildDashboard_(inRange, scoped, f.range, today, {
    workModes: readLists_().WorkModes,
    employees: user.isAdmin && !f.email ? readUsers_() : null,
  });
}
