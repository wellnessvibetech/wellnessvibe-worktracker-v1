/**
 * Functions the web page calls through google.script.run.
 * Every function checks who is calling before touching any data.
 */

function activePickerUsers_() {
  return readUsers_()
    .filter(function (u) { return u.active; })
    .map(function (u) { return { email: u.email, name: u.name, role: u.role }; })
    .sort(function (a, b) { return a.name.localeCompare(b.name) || a.email.localeCompare(b.email); });
}

function getBootstrap(requestedEmail, forcePicker) {
  var user = getCurrentUser_(requestedEmail, !!forcePicker);
  if (user.inactive) return { denied: true, email: user.email };
  var pickerUsers = user.selectionAllowed ? activePickerUsers_() : [];
  if (!user.role) {
    return {
      needsUserSelection: true,
      appName: APP_NAME,
      users: pickerUsers,
    };
  }
  var out = {
    appName: APP_NAME,
    today: todayIso_(),
    user: {
      email: user.email,
      name: user.name,
      role: user.role,
      isAdmin: !!user.isAdmin,
      canManageAll: !!user.canManageAll,
      selectionAllowed: !!user.selectionAllowed,
    },
    pickerUsers: pickerUsers,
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

function resolveTaskTarget_(user, task, existing) {
  var requested = task && task.employeeEmail ? String(task.employeeEmail).trim().toLowerCase() : '';
  if (!user.canManageAll) {
    if (requested && requested !== user.email) {
      throw new Error('Only HR, PC, or Admin can add tasks for another employee.');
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
function saveTask(task, actorEmail) {
  var user = requireUser_(actorEmail || (task && task.actorEmail));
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

function deleteTask(id, actorEmail) {
  var user = requireUser_(actorEmail);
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

function getLogs(filter, actorEmail) {
  var user = requireUser_(actorEmail);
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

function getDashboard(filter, actorEmail) {
  var user = requireUser_(actorEmail);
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
