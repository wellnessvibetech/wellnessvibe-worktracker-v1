/**
 * Input checks and filtering. Pure functions (no Apps Script services) so they
 * can be unit-tested in Node. The server never trusts the browser: every
 * field is re-checked here and access rules are applied here.
 */

function cleanText_(v, max) {
  var s = String(v == null ? '' : v).replace(/\r\n?/g, '\n').trim();
  return s.length > max ? s.slice(0, max) : s;
}

/**
 * Validates a task from the form.
 * ctx = {lists, today, existing} where existing is the stored log when editing.
 * Returns the cleaned fields, or throws an Error listing every problem.
 */
function validateTask_(input, ctx) {
  input = input || {};
  var lists = ctx.lists || {};
  var existing = ctx.existing || null;
  var errors = [];

  var date = String(input.date || '').trim();
  if (!isIsoDate_(date)) errors.push('Pick a valid date.');
  else if (date > ctx.today) errors.push('The date can\'t be in the future.');
  else if (date < '2020-01-01') errors.push('The date is too far in the past.');

  var activity = cleanText_(input.activity, LIMITS.ACTIVITY);
  if (!activity) errors.push('Describe the activity.');

  var status = cleanText_(input.status, LIMITS.LIST_VALUE) || 'Done';
  var statuses = lists.Statuses || [];
  if (statuses.length && statuses.indexOf(status) === -1 && !(existing && existing.status === status)) {
    errors.push('Pick a status from the list.');
  }

  var workMode = cleanText_(input.workMode, LIMITS.LIST_VALUE);
  var modes = lists.WorkModes || [];
  if (workMode && modes.length && modes.indexOf(workMode) === -1 && !(existing && existing.workMode === workMode)) {
    errors.push('Pick a work mode from the list.');
  }

  var value = cleanText_(input.value, 2).toUpperCase();
  var allowedValues = VALUE_OPTIONS.map(function (o) { return o.value; });
  if (value && allowedValues.indexOf(value) === -1) errors.push('Value must be HV, LV or NV.');

  var isAdditional = input.isAdditional === true || input.isAdditional === 'true';
  var smartOffice = '';
  if (isAdditional) {
    smartOffice = SMART_OFFICE_VALUES.indexOf(input.smartOffice) !== -1 ? input.smartOffice : 'Pending';
  }

  // Time: start + end, or minutes only.
  var startTime = String(input.startTime || '').trim();
  var endTime = String(input.endTime || '').trim();
  var sMin = startTime ? hhmmToMinutes_(startTime) : null;
  var eMin = endTime ? hhmmToMinutes_(endTime) : null;
  var durationMin = 0;
  var timeNote = '';
  if (startTime && sMin == null) errors.push('Start time is not valid.');
  if (endTime && eMin == null) errors.push('End time is not valid.');

  if (startTime || endTime) {
    if (!startTime || !endTime) {
      errors.push('Enter both a start and an end time, or clear both and enter the minutes.');
    } else if (sMin != null && eMin != null) {
      var dur = eMin - sMin;
      if (dur < 0) dur += 1440; // ends after midnight; the form asks the user to confirm this
      if (dur === 0) errors.push('Start and end time are the same.');
      else if (dur > LIMITS.MAX_DURATION_MIN) errors.push('That is more than 16 hours. Check the start and end times.');
      durationMin = dur;
    }
  } else {
    var rawMin = input.durationMin;
    var hasMin = rawMin !== '' && rawMin != null;
    var mins = Number(rawMin);
    if (hasMin && (!isFinite(mins) || Math.floor(mins) !== mins || mins < 1 || mins > LIMITS.MAX_DURATION_MIN)) {
      errors.push('Minutes must be a whole number from 1 to ' + LIMITS.MAX_DURATION_MIN + '.');
    } else if (hasMin) {
      durationMin = mins;
    } else if (existing && !(Number(existing.durationMin) > 0)) {
      // Imported rows without a time can still be edited (e.g. to untick "additional").
      timeNote = existing.timeNote || 'no time recorded';
    } else {
      errors.push('Enter a start and end time, or the minutes spent.');
    }
  }

  if (errors.length) throw new Error(errors.join(' '));

  return {
    date: date,
    day: dayNameIso_(date),
    activity: activity,
    withWhom: cleanText_(input.withWhom, LIMITS.SHORT_TEXT),
    department: cleanText_(input.department, LIMITS.LIST_VALUE),
    category: cleanText_(input.category, LIMITS.LIST_VALUE),
    status: status,
    startTime: startTime,
    endTime: endTime,
    durationMin: durationMin,
    timeNote: timeNote,
    isAdditional: isAdditional,
    workMode: workMode,
    value: value,
    smartOffice: smartOffice,
    notes: cleanText_(input.notes, LIMITS.NOTES),
  };
}

/**
 * Turns the browser's filter into a safe server-side filter.
 * Staff are always limited to their own email; Admin, HR, PC and EA can view any employee.
 */
function normalizeFilter_(filter, user, today) {
  filter = filter || {};
  var requested = String(filter.email || '').trim().toLowerCase();
  var email;
  if (user.canManageAll) {
    email = requested; // '' = everyone
  } else {
    if (requested && requested !== user.email) throw new Error('You can only see your own entries.');
    email = user.email;
  }
  return {
    email: email,
    range: resolveRange_(String(filter.preset || ''), today, filter.from, filter.to),
    workMode: cleanText_(filter.workMode, LIMITS.LIST_VALUE),
    additionalOnly: filter.additionalOnly === true || filter.additionalOnly === 'true',
    category: cleanText_(filter.category, LIMITS.LIST_VALUE),
    search: cleanText_(filter.search, 100).toLowerCase(),
  };
}

function inRange_(date, range) {
  if (!date) return !range.from && !range.to;
  if (range.from && date < range.from) return false;
  if (range.to && date > range.to) return false;
  return true;
}

function matchesWorkMode_(log, workMode) {
  if (!workMode) return true;
  if (workMode === '__unset__') return !log.workMode;
  return log.workMode === workMode;
}

function matchesFilter_(log, f) {
  if (f.email && log.email !== f.email) return false;
  if (!inRange_(log.date, f.range)) return false;
  if (!matchesWorkMode_(log, f.workMode)) return false;
  if (f.additionalOnly && !log.isAdditional) return false;
  if (f.category && log.category !== f.category) return false;
  if (f.search) {
    var hay = (log.activity + ' ' + log.withWhom + ' ' + log.notes + ' ' + log.name + ' ' + log.workMode).toLowerCase();
    if (hay.indexOf(f.search) === -1) return false;
  }
  return true;
}

/** Newest first: date, then start time, then creation time. */
function compareLogsDesc_(a, b) {
  if (a.date !== b.date) return a.date < b.date ? 1 : -1;
  if (a.startTime !== b.startTime) return a.startTime < b.startTime ? 1 : -1;
  if (a.createdAt !== b.createdAt) return a.createdAt < b.createdAt ? 1 : -1;
  return 0;
}

/** Plain object for the browser (google.script.run cannot send Date objects). */
function toClient_(log) {
  return {
    id: log.id,
    email: log.email,
    name: log.name,
    date: log.date,
    day: log.day,
    activity: log.activity,
    withWhom: log.withWhom,
    department: log.department,
    category: log.category,
    status: log.status,
    startTime: log.startTime,
    endTime: log.endTime,
    durationMin: Number(log.durationMin) || 0,
    isAdditional: !!log.isAdditional,
    workMode: log.workMode,
    value: log.value,
    smartOffice: log.smartOffice,
    notes: log.notes,
    timeNote: log.timeNote,
    source: log.source,
  };
}
