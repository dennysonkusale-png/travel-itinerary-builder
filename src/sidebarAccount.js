/* =====================================================================
   Who is signed in, and a way out — at the bottom of the left panel
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, AUTH = APP.AUTH;
  APP.actions = APP.actions || {};

  APP.renderSidebarAccount = function () {
    const box = U.byId('sidebar-account');
    if (!box) return;
    const u = AUTH.user;
    if (!u) { box.innerHTML = ''; return; }
    const initials = (u.name || '?').split(/\s+/).map(function (p) { return p.charAt(0); }).join('').slice(0, 2).toUpperCase();
    box.innerHTML =
      '<button class="side-user" data-act="user-menu" title="Account menu">' +
        '<span class="avatar">' + U.esc(initials) + '</span>' +
        '<span class="side-user-text"><strong>' + U.esc(u.name || 'Signed in') + '</strong>' +
          '<span class="tiny muted">' + U.esc(u.email || '') + '</span></span>' +
      '</button>' +
      '<button class="btn btn-block side-signout" data-act="account-signout" title="Sign out of this account">' +
        APP.ico('left') + ' Sign out</button>';
  };

  // keep it in step with the session
  const baseStart = APP.startSession;
  if (baseStart) {
    APP.startSession = function (user, token) {
      return Promise.resolve(baseStart(user, token)).then(function (r) {
        APP.renderSidebarAccount();
        return r;
      });
    };
  }
  const baseSignOut = APP.signOut;
  if (baseSignOut) {
    APP.signOut = function () {
      const r = baseSignOut.apply(this, arguments);
      setTimeout(function () { APP.renderSidebarAccount(); }, 60);
      return r;
    };
  }

  const baseBoot = APP.boot;
  if (baseBoot) {
    APP.boot = function () {
      const p = baseBoot.apply(this, arguments);
      setTimeout(function () { APP.renderSidebarAccount(); }, 300);
      return p;
    };
  }
})();
