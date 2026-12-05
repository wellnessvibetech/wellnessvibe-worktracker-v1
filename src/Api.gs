/**
 * Functions the web page calls through google.script.run.
 * Every function checks who is calling before touching any data.
 */

function buildBootstrapPayload_(user, token) {
  var out = {
    appName: APP_NAME,
    today: todayIso_(),
    token: token,
    user: {
      email: user.email,
      name: user.name,
      role: user.role,
      isAdmin: !!user.isAdmin,
      canManageAll: !!user.canManageAll,
    },
    lists: readLists_(),
    valueOptions: VALUE_OPTIONS,
    smartOfficeValues: SMART_OFFICE_VALUES,
    employees: [],
  };
  if (user.canManageAll) {
    out.employees = readUsers_().map(function (u) {
      return { email: u.email, name: u.name, role: u.role, active: u.active };
    });
  }
  return out;
}

function getBootstrap(token) {
  var user = verifySessionToken_(token);
  if (!user) {
    return { needsLogin: true, appName: APP_NAME };
  }
  return buildBootstrapPayload_(user, token);
}

function login(id, password) {
  var auth = authenticateCredentials_(id, password);
  return buildBootstrapPayload_(auth.user, auth.token);
}

function resolveTaskTarget_(user, task, existing) {
  var requested = task && task.employeeEmail ? String(task.employeeEmail).trim().toLowerCase() : '';
  if (!user.canManageAll) {
    if (requested && requested !== user.email) {
      throw new Error('Only HR, PC, EA, or Admin can add tasks for another employee.');
    }
    return { email: user.email, name: user.name };
  }
  if (!requested) {
    return existing ? { email: existing.email, name: existing.name } : { email: user.email, name: user.name };
  }
  var match = readUsers_().filter(function (u) { return u.email === requested; })[0];
  if (!match || (!match.active && (!existing || existing.email !== match.email))) {
    throw new Error('Pick an active employee from the Users list.');
  }
  return { email: match.email, name: match.name };
}

/** Creates a task, or updates one when task.id is set. Returns the saved task. */
function saveTask(task, token) {
  var user = requireUser_(token);
  var lock = LockService.getScriptLock();
  lock.waitLock(20000);
  try {
    var existing = null;
    if (task && task.id) {
      existing = findLogById_(String(task.id));
      if (!existing || existing.deleted) throw new Error('This entry no longer exists. Refresh the page.');
      assertCanEdit_(user, existing);
    }
    var target = resolveTaskTarget_(user, task, existing);
    var clean = validateTask_(task, { lists: readLists_(), today: todayIso_(), existing: existing });
    var now = new Date();
    var log;
    if (existing) {
      log = existing;
      Object.keys(clean).forEach(function (k) { log[k] = clean[k]; });
      log.email = target.email;
      log.name = target.name;
      log.updatedAt = now;
      writeLogRow_(log);
    } else {
      log = clean;
      log.id = Utilities.getUuid();
      log.createdAt = now;
      log.updatedAt = now;
      log.email = target.email;
      log.name = target.name;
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

function deleteTask(id, token) {
  var user = requireUser_(token);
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

function getLogs(filter, token) {
  var user = requireUser_(token);
  var f = normalizeFilter_(filter, user, todayIso_());
  var rows = readLogs_().filter(function (l) { return matchesFilter_(l, f); });
  rows.sort(compareLogsDesc_);
  var totalMin = 0;
  var officeMin = 0;
  var homeMin = 0;
  var additionalMin = 0;
  rows.forEach(function (r) {
    totalMin += r.durationMin;
    if (r.workMode === 'Office') officeMin += r.durationMin;
    else if (r.workMode === 'Home') homeMin += r.durationMin;
    if (r.isAdditional) additionalMin += r.durationMin;
  });
  return {
    range: f.range,
    total: rows.length,
    totalMin: totalMin,
    officeMin: officeMin,
    homeMin: homeMin,
    additionalMin: additionalMin,
    truncated: rows.length > LIMITS.MAX_ROWS_RETURNED,
    rows: rows.slice(0, LIMITS.MAX_ROWS_RETURNED).map(toClient_),
  };
}

function getDashboard(filter, token) {
  var user = requireUser_(token);
  var today = todayIso_();
  var f = normalizeFilter_(filter, user, today);
  var scoped = readLogs_().filter(function (l) {
    if (f.email && l.email !== f.email) return false;
    if (!matchesWorkMode_(l, f.workMode)) return false;
    if (f.additionalOnly && !l.isAdditional) return false;
    return true;
  });
  var inRange = scoped.filter(function (l) { return inRange_(l.date, f.range); });
  return buildDashboard_(inRange, scoped, f.range, today, {
    workModes: readLists_().WorkModes,
    employees: user.canManageAll && !f.email ? readUsers_() : null,
  });
}
