/**
 * Who is using the app.
 *
 * The web app runs as the owner ("Execute as: Me") with access set to anyone.
 * When Google provides a signed-in Workspace email via Session.getActiveUser(),
 * that user is matched directly; otherwise (external/anonymous visitors), the
 * user picks an active profile from the Users tab.
 */

function currentEmail_() {
  return String(Session.getActiveUser().getEmail() || '').trim().toLowerCase();
}

function ownerEmail_() {
  return String(Session.getEffectiveUser().getEmail() || '').trim().toLowerCase();
}

function canManageAll_(role) {
  return role === ROLES.ADMIN || role === ROLES.HR || role === ROLES.PC;
}

function toAuthUser_(match, selectionAllowed) {
  return {
    email: match.email,
    name: match.name,
    role: match.role,
    isAdmin: match.role === ROLES.ADMIN,
    canManageAll: canManageAll_(match.role),
    selectionAllowed: !!selectionAllowed,
  };
}

/**
 * Resolves the active user from the Google session, or (when Google hides the
 * visitor's email or an admin switches profiles) from the selected email.
 */
function getCurrentUser_(requestedEmail, forcePicker) {
  var sessionEmail = currentEmail_();
  var users = readUsers_();
  var requested = String(requestedEmail || '').trim().toLowerCase();

  if (sessionEmail) {
    var sessionMatch = users.filter(function (u) { return u.email === sessionEmail; })[0];
    if (sessionMatch) {
      if (!sessionMatch.active) {
        return { email: sessionEmail, role: null, inactive: true, selectionAllowed: false };
      }
      var isSessionAdmin = sessionMatch.role === ROLES.ADMIN;
      if (!isSessionAdmin) {
        return toAuthUser_(sessionMatch, false);
      }
      if (forcePicker) {
        return { email: sessionEmail, role: null, selectionAllowed: true };
      }
      if (requested && requested !== sessionEmail) {
        var adminPicked = users.filter(function (u) { return u.email === requested && u.active; })[0];
        if (adminPicked) return toAuthUser_(adminPicked, true);
      }
      return toAuthUser_(sessionMatch, true);
    }
  }

  if (forcePicker || !requested) {
    return { email: sessionEmail, role: null, selectionAllowed: true };
  }
  var picked = users.filter(function (u) { return u.email === requested && u.active; })[0];
  if (!picked) return { email: sessionEmail, role: null, selectionAllowed: true };
  return toAuthUser_(picked, true);
}

function requireUser_(requestedEmail) {
  var u = getCurrentUser_(requestedEmail);
  if (!u.role) {
    throw new Error(u.inactive
      ? 'Access denied. Ask an admin to re-enable ' + (u.email || 'your account') + ' in the Users tab.'
      : 'Select an active employee profile first.');
  }
  return u;
}

function requireAdmin_(requestedEmail) {
  var u = requireUser_(requestedEmail);
  if (!u.isAdmin) throw new Error('Only admins can do this.');
  return u;
}

function assertCanEdit_(user, log) {
  if (!user.canManageAll && log.email !== user.email) {
    throw new Error('You can only change your own entries.');
  }
}
