/**
 * Time parsing shared by the web form and the legacy import.
 * Pure functions (no Apps Script services) so they can be unit-tested in Node.
 *
 * The old Excel log has times typed by hand: "6.00 am", "3.00 pm,", "12.00 noon",
 * "4.30" (no am/pm), "15 mins", "Full day", day fractions like 0.5416, and
 * ranges like "From Home - 11.30 to 12.15". These helpers turn them into
 * minutes since midnight.
 */

var MAX_TASK_MINUTES = 16 * 60;

function normalizeText_(v) {
  return String(v == null ? '' : v).replace(/\s+/g, ' ').trim();
}

/** True for text that is a length of time ("15 mins", "1 hr") rather than a clock time. */
function isDurationText_(s) {
  s = normalizeText_(s).toLowerCase();
  if (!s) return false;
  if (/\b(a\.?m|p\.?m|noon)\b|\d\s*(am|pm)\b/.test(s)) return false;
  return /\d\s*(m|min|mins|minute|minutes|h|hr|hrs|hour|hours)\b/.test(s);
}

/** "15 mins" -> 15, "1 hr 30 min" -> 90, "1.5 hrs" -> 90. Returns null if nothing found. */
function parseDurationText_(s) {
  s = normalizeText_(s).toLowerCase();
  var total = 0;
  var found = false;
  var h = /(\d+(?:\.\d+)?)\s*(?:h|hr|hrs|hour|hours)\b/.exec(s);
  if (h) {
    total += Math.round(parseFloat(h[1]) * 60);
    found = true;
  }
  var m = /(\d+)\s*(?:m|min|mins|minute|minutes)\b/.exec(s);
  if (m) {
    total += parseInt(m[1], 10);
    found = true;
  }
  return found && total > 0 ? total : null;
}

/**
 * Parses one clock time.
 * Returns {min, ambiguous, hour} or null.
 * ambiguous = true when there is no am/pm and the hour could be morning or evening
 * (for example "4.30"). In that case min is the morning reading.
 */
function parseClock_(raw) {
  if (raw == null || raw === '') return null;

  if (Object.prototype.toString.call(raw) === '[object Date]') {
    if (isNaN(raw.getTime())) return null;
    return { min: raw.getHours() * 60 + raw.getMinutes(), ambiguous: false, hour: raw.getHours() };
  }

  if (typeof raw === 'number') {
    if (raw >= 0 && raw < 1) return fractionToClock_(raw);
    return hourDotMinute_(Math.floor(raw), Math.round((raw - Math.floor(raw)) * 100), null);
  }

  var s = normalizeText_(raw).toLowerCase().replace(/[,;]+$/, '').trim();
  if (!s) return null;
  if (isDurationText_(s)) return null;

  // A bare number: below 1 is a day fraction (0.5 = 12:00), otherwise H.MM.
  if (/^\d+(\.\d+)?$/.test(s)) {
    var n = parseFloat(s);
    if (n < 1 && s.indexOf('.') !== -1) return fractionToClock_(n);
    var parts = s.split('.');
    return hourDotMinute_(parseInt(parts[0], 10), parts[1] ? minutePart_(parts[1]) : 0, null);
  }

  // Machine formats from spreadsheet display values: "13:30", "09:00:00", "1:30:00 PM".
  var machine = /^(\d{1,2}):(\d{2})(:\d{2})?\s*(am|pm)?$/.exec(s);
  if (machine) {
    var mh = parseInt(machine[1], 10);
    var mm = parseInt(machine[2], 10);
    if (machine[4]) return hourDotMinute_(mh, mm, machine[4]);
    var looks24h = machine[3] || machine[1].length === 2;
    var c = hourDotMinute_(mh, mm, null);
    if (c && looks24h) c.ambiguous = false;
    return c;
  }

  var t = /(\d{1,2})(?:\s*[.:]\s*(\d{1,2}))?\s*(a\.?\s?m\.?|p\.?\s?m\.?|noon|midnight)?/.exec(s);
  if (!t) return null;
  var mer = t[3] ? t[3].replace(/[.\s]/g, '') : null;
  return hourDotMinute_(parseInt(t[1], 10), t[2] ? minutePart_(t[2]) : 0, mer);
}

/** "3" -> 30 (from "4.3" meaning 4:30), "05" -> 5, "30" -> 30 */
function minutePart_(str) {
  return str.length === 1 ? parseInt(str, 10) * 10 : parseInt(str, 10);
}

function fractionToClock_(f) {
  var min = Math.round(f * 1440) % 1440;
  return { min: min, ambiguous: false, hour: Math.floor(min / 60) };
}

function hourDotMinute_(h, m, mer) {
  if (isNaN(h) || isNaN(m) || h < 0 || h > 23 || m < 0 || m > 59) return null;
  if (mer === 'noon') return h === 12 || h === 0 ? { min: 720 + m, ambiguous: false, hour: 12 } : null;
  if (mer === 'midnight') return { min: m, ambiguous: false, hour: 0 };
  if (mer === 'am' || mer === 'pm') {
    if (h > 12) return { min: h * 60 + m, ambiguous: false, hour: h };
    var hh = h % 12 + (mer === 'pm' ? 12 : 0);
    return { min: hh * 60 + m, ambiguous: false, hour: hh };
  }
  if (h === 0 || h > 12) return { min: h * 60 + m, ambiguous: false, hour: h };
  return { min: h * 60 + m, ambiguous: true, hour: h };
}

/** Possible minute values for a parsed clock: "4.30" could be 04:30 or 16:30. */
function clockCandidates_(c) {
  if (!c.ambiguous || c.hour === 12) return [c.min];
  return [c.min, c.min + 720];
}

/** Best guess for a lone time with no am/pm: 1-6 -> pm, 7-11 -> am, 12 -> noon. */
function guessWorkdayClock_(c) {
  if (!c.ambiguous) return c.min;
  if (c.hour >= 1 && c.hour <= 6) return c.min + 720;
  return c.min;
}

/**
 * Resolves a start/end pair into minutes.
 * Returns {startMin, endMin, durationMin, crossesMidnight, note}.
 * note is '' when the result is trusted, otherwise one of:
 *   'duration only', 'no time recorded', 'start time missing',
 *   'end time missing', 'check times'
 */
function resolveTimes_(startRaw, endRaw) {
  var out = { startMin: null, endMin: null, durationMin: 0, crossesMidnight: false, note: '' };

  if (typeof startRaw === 'string' && isDurationText_(startRaw) && (endRaw == null || normalizeText_(endRaw) === '')) {
    var d = parseDurationText_(startRaw);
    if (d) {
      out.durationMin = d;
      out.note = 'duration only';
      return out;
    }
  }

  var s = parseClock_(startRaw);
  var e = parseClock_(endRaw);

  if (!s && !e) {
    out.note = 'no time recorded';
    return out;
  }
  if (!s || !e) {
    if (s) out.startMin = guessWorkdayClock_(s);
    if (e) out.endMin = guessWorkdayClock_(e);
    out.note = s ? 'end time missing' : 'start time missing';
    return out;
  }

  var sMin;
  var eMin;
  if (!s.ambiguous && !e.ambiguous) {
    sMin = s.min;
    eMin = e.min;
  } else if (!s.ambiguous) {
    sMin = s.min;
    eMin = pickCandidate_(clockCandidates_(e), function (v) { return v >= sMin; }, 'min');
  } else if (!e.ambiguous) {
    eMin = e.min;
    sMin = pickCandidate_(clockCandidates_(s), function (v) { return v <= eMin; }, 'max');
  } else {
    sMin = guessWorkdayClock_(s);
    eMin = pickCandidate_(clockCandidates_(e), function (v) { return v >= sMin; }, 'min');
  }

  out.startMin = sMin;
  out.endMin = eMin;
  var dur = eMin - sMin;
  if (dur < 0 && sMin >= 18 * 60 && eMin <= 4 * 60) {
    dur += 1440;
    out.crossesMidnight = true;
  }
  if (dur <= 0 || dur > MAX_TASK_MINUTES) {
    out.note = 'check times';
    return out;
  }
  out.durationMin = dur;
  return out;
}

/** Picks the smallest ('min') or largest ('max') candidate passing ok(); falls back to the first one. */
function pickCandidate_(cands, ok, mode) {
  var passing = cands.filter(ok);
  if (!passing.length) return cands[0];
  return mode === 'max' ? Math.max.apply(null, passing) : Math.min.apply(null, passing);
}

/**
 * Parses free text holding a time range, as in the "Place/ Time" column of the
 * old "Jan 2026- Tasks" tab: "From Home - 11.30 to 12.15", "8 pm to 11 pm",
 * "Between 11 am to 9 pm", "10 mins", "First half".
 * Returns the resolveTimes_ result plus workMode ('Home', 'Office' or '').
 */
function parseRangeText_(raw) {
  var s = normalizeText_(raw).toLowerCase();
  var workMode = /\bhome\b/.test(s) ? 'Home' : /\boffice\b/.test(s) ? 'Office' : '';
  // "3.30 m to 4.00 pm" -> "3.30 to 4.00 pm" (a stray "m" typed instead of am/pm)
  s = s.replace(/(\d)\s+m\b/g, '$1');

  var timeTok = '(\\d{1,2}(?:[.:]\\d{1,2})?\\s*(?:a\\.?m\\.?|p\\.?m\\.?|noon)?)';
  var range = new RegExp(timeTok + '\\s*(?:to|till|until|-|–)\\s*' + timeTok).exec(s);
  var result;
  if (range) {
    result = resolveTimes_(range[1].trim(), range[2].trim());
  } else if (isDurationText_(s)) {
    result = resolveTimes_(s, '');
  } else {
    result = { startMin: null, endMin: null, durationMin: 0, crossesMidnight: false, note: 'no time recorded' };
  }
  result.workMode = workMode;
  return result;
}
