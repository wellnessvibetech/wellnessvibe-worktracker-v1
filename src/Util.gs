/**
 * Pure helpers for ISO dates ("yyyy-MM-dd") and small formatting jobs.
 * No Apps Script services are used here, so tests/run-tests.js can load this
 * file in Node.
 *
 * ISO dates are calendar days with no timezone. They are converted with
 * Date.UTC so the result never depends on the server's timezone.
 */

var DAY_NAMES = ['Sunday', 'Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday'];
var MONTH_SHORT = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

function pad2_(n) {
  return (n < 10 ? '0' : '') + n;
}

function isIsoDate_(s) {
  if (typeof s !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(s)) return false;
  var p = s.split('-').map(Number);
  var d = new Date(Date.UTC(p[0], p[1] - 1, p[2]));
  return d.getUTCFullYear() === p[0] && d.getUTCMonth() === p[1] - 1 && d.getUTCDate() === p[2];
}

function isoToUtc_(s) {
  var p = s.split('-').map(Number);
  return new Date(Date.UTC(p[0], p[1] - 1, p[2]));
}

function utcToIso_(d) {
  return d.getUTCFullYear() + '-' + pad2_(d.getUTCMonth() + 1) + '-' + pad2_(d.getUTCDate());
}

function addDaysIso_(s, n) {
  var d = isoToUtc_(s);
  d.setUTCDate(d.getUTCDate() + n);
  return utcToIso_(d);
}

function dayNameIso_(s) {
  return DAY_NAMES[isoToUtc_(s).getUTCDay()];
}

/** Monday of the week containing s. */
function weekStartIso_(s) {
  var d = isoToUtc_(s);
  var offset = (d.getUTCDay() + 6) % 7;
  d.setUTCDate(d.getUTCDate() - offset);
  return utcToIso_(d);
}

function monthStartIso_(s) {
  return s.slice(0, 8) + '01';
}

function monthEndIso_(s) {
  var p = s.split('-').map(Number);
  return utcToIso_(new Date(Date.UTC(p[0], p[1], 0)));
}

function addMonthsIso_(s, n) {
  var p = s.split('-').map(Number);
  return utcToIso_(new Date(Date.UTC(p[0], p[1] - 1 + n, 1)));
}

function daysBetweenIso_(a, b) {
  return Math.round((isoToUtc_(b).getTime() - isoToUtc_(a).getTime()) / 86400000);
}

/** "2026-12-05" -> "05 Dec" */
function formatIsoShort_(s) {
  var p = s.split('-').map(Number);
  return pad2_(p[2]) + ' ' + MONTH_SHORT[p[1] - 1];
}

/** "2026-12-05" -> "Dec 2026" */
function formatIsoMonth_(s) {
  var p = s.split('-').map(Number);
  return MONTH_SHORT[p[1] - 1] + ' ' + p[0];
}

/** Minutes since midnight -> "HH:mm" (wraps past midnight). */
function minutesToHHMM_(m) {
  if (m == null || isNaN(m)) return '';
  m = ((Math.round(m) % 1440) + 1440) % 1440;
  return pad2_(Math.floor(m / 60)) + ':' + pad2_(m % 60);
}

/** "HH:mm" -> minutes since midnight, or null. */
function hhmmToMinutes_(s) {
  if (typeof s !== 'string') return null;
  var m = /^(\d{2}):(\d{2})$/.exec(s.trim());
  if (!m) return null;
  var h = Number(m[1]);
  var mm = Number(m[2]);
  if (h > 23 || mm > 59) return null;
  return h * 60 + mm;
}

/**
 * Resolves a date-range preset to {from, to} (inclusive ISO dates).
 * "all" returns empty strings, which means no limit.
 */
function resolveRange_(preset, todayIso, customFrom, customTo) {
  switch (preset) {
    case 'this-week':
      return { from: weekStartIso_(todayIso), to: todayIso };
    case 'last-7':
      return { from: addDaysIso_(todayIso, -6), to: todayIso };
    case 'this-month':
      return { from: monthStartIso_(todayIso), to: todayIso };
    case 'last-month': {
      var start = addMonthsIso_(todayIso, -1);
      return { from: start, to: monthEndIso_(start) };
    }
    case 'last-3-months':
      return { from: addMonthsIso_(todayIso, -2), to: todayIso };
    case 'this-year':
      return { from: todayIso.slice(0, 4) + '-01-01', to: todayIso };
    case 'all':
      return { from: '', to: '' };
    case 'custom': {
      var from = isIsoDate_(customFrom) ? customFrom : '';
      var to = isIsoDate_(customTo) ? customTo : '';
      if (from && to && from > to) {
        var t = from;
        from = to;
        to = t;
      }
      return { from: from, to: to };
    }
    default:
      return { from: monthStartIso_(todayIso), to: todayIso };
  }
}
