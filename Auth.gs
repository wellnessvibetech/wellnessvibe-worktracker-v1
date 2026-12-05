/**
 * Who is using the app.
 *
 * The web app runs as the owner ("Execute as: Me") and is limited to the
 * Workspace domain, so Session.getActiveUser() returns the signed-in employee's
 * email. Only people listed (and not marked inactive) in the Users tab get in.
 */

function currentEmail_() {
  return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
}

function ownerEmail_() {
  return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
}

/** Returns {email, name, role, isAdmin} for a registered active user, or {email, role: null}. */
function getCurrentUser_() {
  var email = currentEmail_();
  if (!email) return { email: '', role: null };
  var match = readUsers_().filter(function (u) { return u.email === email && u.active; })[0];
  if (!match) return { email: email, role: null };
  return { email: email, name: match.name, role: match.role, isAdmin: match.role === ROLES.ADMIN };
}

function requireUser_() {
  var u = getCurrentUser_();
  if (!u.role) {
    throw new Error('Access denied. Ask an admin to add ' + (u.email || 'your account') + ' to the Users tab.');
  }
  return u;
}

function requireAdmin_() {
  var u = requireUser_();
  if (!u.isAdmin) throw new Error('Only admins can do this.');
  return u;
}

function assertCanEdit_(user, log) {
  if (!user.isAdmin && log.email !== user.email) {
    throw new Error('You can only change your own entries.');
  }
}
