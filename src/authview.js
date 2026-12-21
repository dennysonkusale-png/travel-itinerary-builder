/* =====================================================================
   Sign-in screen, account menu, account settings
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, AUTH = APP.AUTH;
  APP.actions = APP.actions || {};

  let tab = 'signin';          // signin | create
  let pendingEmail = '';
  let pendingName = '';
  let error = '';

  APP.resetAuthTab = function () { tab = 'signin'; pendingEmail = ''; pendingName = ''; error = ''; };

  APP.showAuth = function (err) {
    if (err) error = err;
    const screen = U.byId('auth-screen');
    if (!screen) return;
    document.body.classList.add('auth-locked');
    const appEl = document.querySelector('.app');
    if (appEl) appEl.style.display = 'none';
    screen.hidden = false;
    screen.innerHTML = renderScreen();
    const first = screen.querySelector('input');
    if (first) setTimeout(function () { first.focus(); }, 120);
    if (AUTH.mode === 'server' && !AUTH.providersLoaded) {
      AUTH.providersLoaded = true;
      APP.API.call('/api/auth/providers').then(function (res) {
        AUTH.providers = (res.providers || []);
        if (document.body.classList.contains('auth-locked')) {
          const s3 = U.byId('auth-screen');
          if (s3 && !s3.hidden) s3.innerHTML = renderScreen();
        }
      }).catch(function () { /* no provider info: the email form still works */ });
    }
    // keep a private count only (to label the first account as administrator); the
    // list of accounts is never rendered — each person signs in with their own email.
    if (AUTH.mode === 'local') {
      APP.localUsers().then(function (list) { APP.localUsersCache = list; });
    }
  };

  function modeBadge() {
    if (AUTH.mode === 'server') {
      const host = (AUTH.serverInfo && AUTH.serverInfo.host) || APP.API.base || '';
      return '<span class="chip ok">' + APP.ico('globe') + ' Server accounts</span>' +
        '<span class="tiny muted">' + U.esc(host) + '</span>';
    }
    return '<span class="chip">' + APP.ico('suitcase') + ' Local accounts on this device</span>' +
      '<span class="tiny muted">No server needed — accounts and trips stay in this browser.</span>';
  }

  function renderScreen() {
    let html = '<div class="auth-wrap"><div class="auth-card">' +
      '<div class="auth-brand">' +
        '<span class="brand-mark">' + APP.ico('globe') + '</span>' +
        '<div><strong>Travel Itinerary Builder</strong><small>Plan Smart. Travel Better.</small></div>' +
      '</div>' +
      '<div class="row" style="gap:8px;margin-bottom:14px">' + modeBadge() + '</div>';

    if (error) {
      html += '<div class="banner danger" style="margin-bottom:12px">' + APP.ico('alert') + '<div>' + U.esc(error) + '</div></div>';
    }

    html += providerButtons();
    html += '<div class="tabs" style="width:100%;margin-bottom:14px">' +
      '<button type="button" data-act="auth-tab" data-tab="signin" class="' + (tab === 'signin' ? 'active' : '') + '">Sign in</button>' +
      '<button type="button" data-act="auth-tab" data-tab="create" class="' + (tab === 'create' ? 'active' : '') + '">Create account</button>' +
      '</div>';

    if (tab === 'create') html += createForm();
    else html += signInForm();

    html += '<p class="tiny muted" style="margin-top:14px">' +
      (AUTH.mode === 'server'
        ? 'Accounts are stored on your server. Your trips sync to it, and can be exported from any device you sign in on.'
        : 'Accounts are stored only in this browser. Use Export → ZIP backup to move trips to another device.') +
      '</p>';
    html += '</div></div>';
    return html;
  }

  const PROVIDER_MARK = {
    google: '<span class="pm pm-google">G</span>',
    apple: '<span class="pm pm-apple">' + APP.ico('apple') + '</span>',
    facebook: '<span class="pm pm-facebook">f</span>',
    zoho: '<span class="pm pm-zoho">Z</span>',
    linkedin: '<span class="pm pm-linkedin">in</span>',
    twitter: '<span class="pm pm-twitter">X</span>'
  };

  function providerButtons() {
    const list = (AUTH.providers || []).filter(function (p) { return p.configured !== false; });
    if (AUTH.mode !== 'server') {
      return '<p class="tiny muted" style="margin:0 0 10px">Social sign-in (Google, Apple, Facebook, Zoho) appears when the app runs on your server. On this device you sign in with an email.</p>';
    }
    if (!list.length) {
      return '<p class="tiny muted" style="margin:0 0 10px">Social sign-in is not set up on this server yet — use your email below.</p>';
    }
    return '<div class="oauth-list">' + list.map(function (p) {
      return '<a class="oauth-btn" href="' + U.attr((APP.API && APP.API.base ? APP.API.base : '') + '/api/auth/oauth/' + p.id + '/start') + '">' +
        (PROVIDER_MARK[p.id] || '<span class="pm">' + U.esc(p.name.slice(0, 1)) + '</span>') +
        '<span>Continue with ' + U.esc(p.name) + '</span></a>';
    }).join('') + '</div>' +
      '<div class="or-divider"><span>or use your email</span></div>';
  }

  function keepRow(prefix) {
    const keep = APP.prefs.keepSignedIn !== false;
    return '<label class="checkline" style="margin:12px 0 2px"><input type="checkbox" id="' + prefix + '-keep"' + (keep ? ' checked' : '') + '> ' +
      'Keep me signed in on this device</label>' +
      '<span class="tiny muted" style="display:block;margin-bottom:6px">' +
      (AUTH.mode === 'server'
        ? 'Stays signed in for a year — sign out any time from the account menu.'
        : 'Stays signed in on this device until you sign out.') + '</span>';
  }

  function readKeep(prefix) {
    const box = U.byId(prefix + '-keep');
    if (!box) return;
    APP.prefs.keepSignedIn = !!box.checked;
    APP.savePrefs();
  }

  function signInForm() {
    return '<form id="auth-signin" novalidate>' +
      '<div class="field"><label for="su-email">Email</label><input type="email" id="su-email" value="' + U.attr(pendingEmail) + '" placeholder="you@example.com" autocomplete="username" required></div>' +
      '<div class="field" style="margin-top:10px"><label for="su-pass">Password</label>' +
        '<input type="password" id="su-pass" placeholder="Your password" autocomplete="current-password">' +
        '<span class="hint">Leave empty if your account has no password.</span></div>' +
      keepRow('su') +
      '<button class="btn btn-primary btn-block" type="submit" style="margin-top:14px">Sign in</button>' +
      '</form>';
  }

  function createForm() {
    const isFirst = AUTH.mode === 'local' && !(APP.localUsersCache && APP.localUsersCache.length);
    return '<form id="auth-create" novalidate>' +
      '<div class="field"><label for="cu-name">Your name</label><input type="text" id="cu-name" value="' + U.attr(pendingName) + '" placeholder="Denny Sonkusale" autocomplete="name" required></div>' +
      '<div class="field" style="margin-top:10px"><label for="cu-email">Email</label><input type="email" id="cu-email" value="' + U.attr(pendingEmail) + '" placeholder="you@example.com" autocomplete="username" required></div>' +
      ((AUTH.mode === 'server' && AUTH.serverInfo && AUTH.serverInfo.features && AUTH.serverInfo.features.registrationCode)
        ? '<div class="field" style="margin-top:10px"><label for="cu-code">Invitation code</label>' +
          '<input type="text" id="cu-code" placeholder="Ask the administrator for the code" autocomplete="off">' +
          '<span class="hint">This server only accepts new accounts with an invitation code.</span></div>'
        : '') +
      '<div class="field" style="margin-top:10px"><label for="cu-pass">Password <span class="muted">(optional)</span></label>' +
        '<input type="password" id="cu-pass" placeholder="At least 8 characters" autocomplete="new-password">' +
        '<span class="hint">' + (isFirst
          ? 'You are creating the first account, so it becomes the administrator. A password protects your trips from other people using this device.'
          : 'Without a password, anyone using this browser can open your trips. A password is recommended.') + '</span></div>' +
      keepRow('cu') +
      '<button class="btn btn-primary btn-block" type="submit" style="margin-top:14px">Create account</button>' +
      (isFirst ? '<p class="tiny muted" style="margin-top:10px">The first account is the administrator and can see the user list.</p>' : '') +
      '</form>';
  }

  /* ---------------------------------------------------------------- actions */
  APP.actions['auth-tab'] = function (el) {
    tab = el.dataset.tab;
    error = '';
    APP.showAuth();
  };

  APP.actions['user-menu'] = function () {
    const u = AUTH.user;
    if (!u) return;
    APP.openModal({
      title: u.name,
      size: 'narrow',
      body: '<div class="row" style="gap:10px;margin-bottom:12px">' +
        '<span class="avatar" style="width:44px;height:44px;font-size:1rem">' + U.esc((u.name || '?').slice(0, 2).toUpperCase()) + '</span>' +
        '<div><strong>' + U.esc(u.name) + '</strong><div class="tiny muted">' + U.esc(u.email) + '</div>' +
        '<div class="tiny muted">' + (u.role === 'admin' ? 'Administrator' : 'Member') + ' · ' +
        (AUTH.mode === 'server' ? 'server account' : 'local account') + '</div></div></div>' +
        '<div class="stack" style="gap:6px">' +
          '<button class="btn btn-block" data-m="plan" style="justify-content:space-between">' +
            '<span>' + APP.ico('star') + ' Plan</span><span>' + (APP.planChip ? APP.planChip() : '') + '</span></button>' +
          '<button class="btn btn-block" data-m="account">' + APP.ico('settings') + ' Account & export settings</button>' +
          '<button class="btn btn-block" data-m="manual">' + APP.ico('file') + ' User manual</button>' +
          (APP.isAdmin() ? '<button class="btn btn-block" data-m="admin">' + APP.ico('users') + ' Admin dashboard</button>' : '') +
          '<button class="btn btn-block" data-m="io">' + APP.ico('download') + ' Import / Export</button>' +
          (AUTH.mode === 'server' ? '<button class="btn btn-block" data-m="sync">' + APP.ico('refresh') + ' Sync now</button>' : '') +
          '<button class="btn btn-block btn-danger" data-m="signout">' + APP.ico('left') + ' Sign out</button>' +
        '</div>',
      footer: '<button class="btn" data-close type="button">Close</button>',
      onMount: function (modal, close) {
        modal.querySelectorAll('[data-m]').forEach(function (b) {
          b.addEventListener('click', function () {
            const k = b.dataset.m;
            close();
            setTimeout(function () {
              if (k === 'plan') APP.upgradeModal();
              else if (k === 'account') APP.accountModal();
              else if (k === 'manual') APP.setRoute('manual');
              else if (k === 'admin') APP.setRoute('admin');
              else if (k === 'io') APP.setRoute('io');
              else if (k === 'sync') APP.syncPull().then(function () { APP.toast('Sync finished.', 'ok'); });
              else if (k === 'signout') {
                APP.confirm({ title: 'Sign out?', message: 'Your trips stay saved. You can sign back in any time.', confirmLabel: 'Sign out' })
                  .then(function (ok) { if (ok) APP.signOut(); });
              }
            }, 40);
          });
        });
      }
    });
  };

  APP.accountModal = function () {
    const u = AUTH.user;
    if (!u) return;
    APP.openForm({
      title: 'Account & export settings',
      submitLabel: 'Save',
      fields: [
        { k: 'name', label: 'Name', required: true, span: 2 },
        { k: 'email', label: 'Email', type: 'email', required: true, span: 2, help: 'Exports can be emailed to this address.' },
        { k: 'defaultFormat', label: 'Default export format', type: 'select',
          options: (APP.IO && APP.IO.FORMATS ? APP.IO.FORMATS : []).map(function (f) { return { v: f.id, l: f.label }; }),
          help: 'The Export Centre pre-selects this format for you.' },
        { k: 'newPassword', label: 'New password', type: 'password', help: AUTH.mode === 'server' ? 'Leave empty to keep the current password.' : 'Leave empty to keep the current password, or to remove it.' },
        { k: 'emailOnExport', label: 'Email me a copy', type: 'checkbox', checkLabel: 'Ask to email each export to this address' }
      ],
      values: {
        name: u.name, email: u.email, defaultFormat: u.defaultFormat || 'pdf',
        emailOnExport: !!u.emailOnExport, newPassword: ''
      },
      validate: function (v) {
        const e = {};
        if (v.email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(v.email)) e.email = 'Enter a valid email address.';
        if (v.newPassword && v.newPassword.length < 8) e.newPassword = 'Use at least 8 characters.';
        return e;
      },
      onSubmit: async function (v) {
        try {
          if (AUTH.mode === 'server') {
            const res = await APP.API.call('/api/auth/me', {
              method: 'PATCH',
              body: { name: v.name, email: v.email, defaultFormat: v.defaultFormat, emailOnExport: v.emailOnExport, password: v.newPassword || undefined }
            });
            AUTH.user = res.user;
          } else {
            const user = AUTH.user;
            const email = String(v.email).trim().toLowerCase();
            const others = (await APP.AuthDB.all()).filter(function (x) { return x.id !== user.id && x.email === email; });
            if (others.length) throw new Error('Another account on this device already uses that email.');
            user.name = v.name.trim();
            user.email = email;
            user.defaultFormat = v.defaultFormat;
            user.emailOnExport = !!v.emailOnExport;
            if (v.newPassword) await APP.changeLocalPassword(user, v.newPassword);
            await APP.AuthDB.put(user);
            AUTH.user = user;
          }
          APP.renderUserChip();
          APP.toast('Account updated.', 'ok');
          APP.renderView();
        } catch (e) {
          APP.toast(e.message, 'err', 5000);
          return false;
        }
      }
    });
  };

  /* --------------------------------------------------------------- wiring */
  APP.bindAuth = function () {
    APP.localUsers().then(function (list) {
      APP.localUsersCache = list;
      if (!AUTH.user) APP.showAuth();
    });
    document.addEventListener('submit', function (e) {
      if (e.target.id === 'auth-signin') { e.preventDefault(); readKeep('su'); doSignIn(); }
      if (e.target.id === 'auth-create') { e.preventDefault(); readKeep('cu'); doCreate(); }
    });
    document.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' && document.body.classList.contains('auth-locked')) {
        if (U.byId('auth-signin') && U.byId('su-email') && document.activeElement && document.activeElement.closest('#auth-signin')) doSignIn();
        else if (U.byId('auth-create') && document.activeElement && document.activeElement.closest('#auth-create')) doCreate();
      }
    });
  };

  async function doSignIn() {
    const email = (U.byId('su-email') || {}).value || '';
    const pass = (U.byId('su-pass') || {}).value || '';
    error = '';
    try {
      if (AUTH.mode === 'server') {
        const res = await APP.API.call('/api/auth/login', {
          method: 'POST',
          body: { email: email, password: pass, remember: APP.prefs.keepSignedIn !== false }
        });
        AUTH.user = res.user;
        await APP.startSession(res.user, res.token);
        APP.toast('Welcome back, ' + res.user.name.split(' ')[0] + '.', 'ok');
      } else {
        const user = await APP.loginLocal(email, pass);
        await APP.startSession(user);
        APP.toast('Welcome back, ' + user.name.split(' ')[0] + '.', 'ok');
      }
    } catch (e) {
      error = e.message;
      pendingEmail = email;          // keep the address so the user only retypes the password
      APP.showAuth();
    }
  }

  async function doCreate() {
    const name = (U.byId('cu-name') || {}).value || '';
    const email = (U.byId('cu-email') || {}).value || '';
    const pass = (U.byId('cu-pass') || {}).value || '';
    error = '';
    try {
      if (AUTH.mode === 'server') {
        const code = (U.byId('cu-code') || {}).value || '';
        const res = await APP.API.call('/api/auth/register', {
          method: 'POST',
          body: { name: name, email: email, password: pass, code: code, remember: APP.prefs.keepSignedIn !== false }
        });
        AUTH.user = res.user;
        await APP.startSession(res.user, res.token);
      } else {
        const user = await APP.registerLocal({ name: name, email: email, password: pass });
        APP.localUsersCache = await APP.localUsers();
        await APP.startSession(user);
      }
      APP.toast('Account created. Create your first trip to begin.', 'ok', 4500);
    } catch (e) {
      error = e.message;
      pendingEmail = email;
      pendingName = name;
      APP.showAuth();
    }
  }
})();
