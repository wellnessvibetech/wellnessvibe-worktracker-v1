/**
 * Who is using the app.
 *
 * Web app visitors authenticate with their WorkTracker ID (their email in the
 * Users tab) and Password. Successful sign-in issues a server-signed HMAC
 * session token valid for 7 days; changing a user's password or setting
 * Active = No in the Users tab invalidates existing tokens immediately.
 */

var SESSION_TTL_MS_ = 7 * 24 * 60 * 60 * 1000;
var _ephemeralSecret_ = null;

function currentEmail_() {
  return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
}

function ownerEmail_() {
  return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
}

function canManageAll_(role) {
  return role === ROLES.ADMIN || role === ROLES.HR || role === ROLES.PC || role === ROLES.EA;
}

function toAuthUser_(match) {
  return {
    email: match.email,
    name: match.name,
    role: match.role,
    isAdmin: match.role === ROLES.ADMIN,
    canManageAll: canManageAll_(match.role),
  };
}

function authSecret_() {
  try {
    var props = PropertiesService.getScriptProperties();
    var sec = props.getProperty('AUTH_SIGNING_SECRET');
    if (!sec) {
      sec = Utilities.getUuid() + Utilities.getUuid();
      props.setProperty('AUTH_SIGNING_SECRET', sec);
    }
    return sec;
  } catch (e) {
    if (!_ephemeralSecret_) _ephemeralSecret_ = Utilities.getUuid() + Utilities.getUuid();
    return _ephemeralSecret_;
  }
}

function constantTimeEqual_(a, b) {
  a = String(a == null ? '' : a);
  b = String(b == null ? '' : b);
  var maxLen = Math.max(a.length, b.length);
  var diff = a.length ^ b.length;
  for (var i = 0; i < maxLen; i++) {
    var ca = i < a.length ? a.charCodeAt(i) : 0;
    var cb = i < b.length ? b.charCodeAt(i) : 0;
    diff |= ca ^ cb;
  }
  return diff === 0;
}

function passwordTag_(password) {
  var digest = Utilities.computeDigest(Utilities.DigestAlgorithm.SHA_256, String(password || ''));
  return Utilities.base64EncodeWebSafe(digest).slice(0, 12);
}

function createSessionToken_(user) {
  var payloadJson = JSON.stringify({
    e: user.email,
    x: Date.now() + SESSION_TTL_MS_,
    p: passwordTag_(user.password),
  });
  var payloadB64 = Utilities.base64EncodeWebSafe(payloadJson);
  var sig = Utilities.computeHmacSha256Signature(payloadB64, authSecret_());
  return payloadB64 + '.' + Utilities.base64EncodeWebSafe(sig);
}

function verifySessionToken_(token) {
  if (!token || typeof token !== 'string') return null;
  var dot = token.indexOf('.');
  if (dot <= 0) return null;
  var payloadB64 = token.slice(0, dot);
  var sigB64 = token.slice(dot + 1);
  if (!payloadB64 || !sigB64) return null;

  var expectedSig = Utilities.base64EncodeWebSafe(Utilities.computeHmacSha256Signature(payloadB64, authSecret_()));
  if (!constantTimeEqual_(sigB64, expectedSig)) return null;

  var payload;
  try {
    var jsonStr = Utilities.newBlob(Utilities.base64DecodeWebSafe(payloadB64)).getDataAsString();
    payload = JSON.parse(jsonStr);
  } catch (e) {
    return null;
  }
  if (!payload || !payload.e || !payload.x || Number(payload.x) <= Date.now()) return null;

  var email = String(payload.e).trim().toLowerCase();
  var match = readUsers_().filter(function (u) { return u.email === email; })[0];
  if (!match || !match.active || !match.password) return null;
  if (!constantTimeEqual_(String(payload.p || ''), passwordTag_(match.password))) return null;
  return toAuthUser_(match);
}

function authenticateCredentials_(id, password) {
  var loginId = String(id || '').trim().toLowerCase();
  var pass = String(password == null ? '' : password).trim();
  if (!loginId || !pass) {
    throw new Error('Enter both your ID (email) and password.');
  }
  var match = readUsers_().filter(function (u) { return u.email === loginId; })[0];
  if (!match || !match.password || !constantTimeEqual_(pass, match.password)) {
    throw new Error('Invalid ID or password.');
  }
  if (!match.active) {
    throw new Error('This account is inactive. Contact an admin.');
  }
  var user = toAuthUser_(match);
  return { user: user, token: createSessionToken_(match) };
}

function requireUser_(token) {
  var u = verifySessionToken_(token);
  if (!u) {
    throw new Error('AUTH_REQUIRED: Please sign in with your ID and password.');
  }
  return u;
}

/** Used by Sheet-menu admin commands (Setup.gs, Import.gs). */
function requireSheetAdmin_() {
  var email = currentEmail_();
  var owner = ownerEmail_();
  if (email && owner && email === owner) {
    return { email: email, name: email.split('@')[0], role: ROLES.ADMIN, isAdmin: true, canManageAll: true };
  }
  var match = email ? readUsers_().filter(function (u) { return u.email === email && u.active && u.role === ROLES.ADMIN; })[0] : null;
  if (!match) throw new Error('Only the Sheet owner or an admin can do this.');
  return toAuthUser_(match);
}

function assertCanEdit_(user, log) {
  if (!user.canManageAll && log.email !== user.email) {
    throw new Error('You can only change your own entries.');
  }
}
