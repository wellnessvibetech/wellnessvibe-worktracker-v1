/**
 * Dashboard totals. Pure functions (no Apps Script services), unit-tested in Node.
 *
 * rows        logs inside the selected date range (already limited to the employee filter)
 * scopedRows  all logs for the same employee filter, used for the fixed
 *             "this week" and "this month" tiles
 */

var NOT_SET = 'Not set';
var EVERYTHING_ELSE = 'Everything else';
var TOP_GROUPS = 10;

function sumMinutes_(list) {
  var t = 0;
  for (var i = 0; i < list.length; i++) t += Number(list[i].durationMin) || 0;
  return t;
}

function buildDashboard_(rows, scopedRows, range, today, opts) {
  opts = opts || {};
  var additional = rows.filter(function (r) { return r.isAdditional; });
  var additionalMin = sumMinutes_(additional);
  var totalMin = sumMinutes_(rows);

  var weekFrom = weekStartIso_(today);
  var monthFrom = monthStartIso_(today);
  var scopedAdditional = scopedRows.filter(function (r) { return r.isAdditional; });

  var tiles = {
    additionalMin: additionalMin,
    additionalCount: additional.length,
    totalMin: totalMin,
    totalCount: rows.length,
    additionalPct: totalMin ? Math.round((additionalMin / totalMin) * 100) : 0,
    smartOfficePending: additional.filter(function (r) { return r.smartOffice === 'Pending'; }).length,
    noTimeCount: rows.filter(function (r) { return !!r.timeNote && !(r.durationMin > 0); }).length,
    thisWeekAdditionalMin: sumMinutes_(scopedAdditional.filter(function (r) { return r.date >= weekFrom && r.date <= today; })),
    thisMonthAdditionalMin: sumMinutes_(scopedAdditional.filter(function (r) { return r.date >= monthFrom && r.date <= today; })),
  };

  var resolved = resolveDisplayRange_(rows, range, today);

  return {
    range: resolved,
    tiles: tiles,
    trend: buildTrend_(rows, resolved.from, resolved.to),
    byCategory: rankedGroups_(additional, 'category'),
    byDepartment: rankedGroups_(additional, 'department'),
    byWorkMode: orderedGroups_(additional, 'workMode', opts.workModes || []),
    byValue: orderedGroups_(additional, 'value', ['HV', 'LV', 'NV']),
    employees: opts.employees ? employeeTable_(rows, opts.employees) : null,
    recent: additional.slice().sort(compareLogsDesc_).slice(0, 10).map(toClient_),
  };
}

/** Fills in open ends of the range ("All time") from the data. */
function resolveDisplayRange_(rows, range, today) {
  var from = range.from;
  var to = range.to;
  if (!from || !to) {
    var dates = rows.map(function (r) { return r.date; }).filter(Boolean).sort();
    if (!from) from = dates[0] || today;
    if (!to) to = dates.length && dates[dates.length - 1] > today ? dates[dates.length - 1] : today;
  }
  return { from: from, to: to };
}

function trendGranularity_(from, to) {
  var span = daysBetweenIso_(from, to) + 1;
  if (span <= 14) return 'day';
  if (span <= 120) return 'week';
  return 'month';
}

function bucketKey_(iso, gran) {
  if (gran === 'day') return iso;
  if (gran === 'week') return weekStartIso_(iso);
  return monthStartIso_(iso);
}

function nextBucket_(key, gran) {
  if (gran === 'day') return addDaysIso_(key, 1);
  if (gran === 'week') return addDaysIso_(key, 7);
  return addMonthsIso_(key, 1);
}

function bucketLabel_(key, gran) {
  return gran === 'month' ? formatIsoMonth_(key) : formatIsoShort_(key);
}

/** Additional and total minutes per day, week (starting Monday) or month, with empty buckets kept. */
function buildTrend_(rows, from, to) {
  var gran = trendGranularity_(from, to);
  var keys = [];
  var pos = {};
  var key = bucketKey_(from, gran);
  var last = bucketKey_(to, gran);
  while (key <= last && keys.length < 400) {
    pos[key] = keys.length;
    keys.push(key);
    key = nextBucket_(key, gran);
  }
  var additionalMin = keys.map(function () { return 0; });
  var totalMin = keys.map(function () { return 0; });
  rows.forEach(function (r) {
    if (!r.date) return;
    var i = pos[bucketKey_(r.date, gran)];
    if (i === undefined) return;
    totalMin[i] += Number(r.durationMin) || 0;
    if (r.isAdditional) additionalMin[i] += Number(r.durationMin) || 0;
  });
  return {
    granularity: gran,
    keys: keys,
    labels: keys.map(function (k) { return bucketLabel_(k, gran); }),
    additionalMin: additionalMin,
    totalMin: totalMin,
  };
}

function groupBy_(list, field) {
  var map = {};
  list.forEach(function (r) {
    var label = String(r[field] || '').trim() || NOT_SET;
    if (!map[label]) map[label] = { label: label, min: 0, count: 0 };
    map[label].min += Number(r.durationMin) || 0;
    map[label].count += 1;
  });
  return map;
}

/** Largest first; past TOP_GROUPS the rest fold into "Everything else". */
function rankedGroups_(list, field) {
  var map = groupBy_(list, field);
  var groups = Object.keys(map).map(function (k) { return map[k]; });
  groups.sort(function (a, b) { return b.min - a.min || b.count - a.count || (a.label < b.label ? -1 : 1); });
  if (groups.length <= TOP_GROUPS) return groups;
  var head = groups.slice(0, TOP_GROUPS - 1);
  var tail = groups.slice(TOP_GROUPS - 1);
  head.push({
    label: EVERYTHING_ELSE,
    min: sumMinutes_(tail.map(function (g) { return { durationMin: g.min }; })),
    count: tail.reduce(function (a, g) { return a + g.count; }, 0),
    folded: tail.length,
  });
  return head;
}

/**
 * Groups in a fixed order (so each value keeps its colour on every filter),
 * then any unexpected values, then "Not set". Zero groups are kept.
 */
function orderedGroups_(list, field, order) {
  var map = groupBy_(list, field);
  var out = order.map(function (label) { return map[label] || { label: label, min: 0, count: 0 }; });
  Object.keys(map).sort().forEach(function (label) {
    if (order.indexOf(label) === -1 && label !== NOT_SET) out.push(map[label]);
  });
  out.push(map[NOT_SET] || { label: NOT_SET, min: 0, count: 0 });
  return out;
}

/** One row per employee: registered active users plus anyone who appears in the data. */
function employeeTable_(rows, users) {
  var map = {};
  users.forEach(function (u) {
    if (u.active) map[u.email] = { email: u.email, name: u.name, additionalMin: 0, totalMin: 0, additionalCount: 0, pending: 0 };
  });
  rows.forEach(function (r) {
    if (!map[r.email]) map[r.email] = { email: r.email, name: r.name || r.email, additionalMin: 0, totalMin: 0, additionalCount: 0, pending: 0 };
    var e = map[r.email];
    var m = Number(r.durationMin) || 0;
    e.totalMin += m;
    if (r.isAdditional) {
      e.additionalMin += m;
      e.additionalCount += 1;
      if (r.smartOffice === 'Pending') e.pending += 1;
    }
  });
  return Object.keys(map).map(function (k) { return map[k]; }).sort(function (a, b) {
    return b.additionalMin - a.additionalMin || b.totalMin - a.totalMin || (a.name < b.name ? -1 : 1);
  });
}
