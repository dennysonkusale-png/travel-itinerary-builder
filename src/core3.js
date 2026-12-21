/* =====================================================================
   Core v3 — accounts, sessions, per-user data, server sync
   Local mode: accounts in IndexedDB, PBKDF2 passwords, no server needed.
   Server mode: same UI against the bundled Node API (auto-detected).
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;

  APP.version = '3.18.0';
  APP.built = '13 Dec 2026';
  APP.SCHEMA = 2;

  const SESSION_KEY = 'tib.session.v3';
  const USERS_DB = 'tib-auth';
  const ITER = 210000;

  /* ------------------------------------------------------------- auth DB */
  const AuthDB = {
    db: null,
    open: function () {
      return new Promise(function (res, rej) {
        try {
          const req = indexedDB.open(USERS_DB, 2);
          req.onupgradeneeded = function () {
            const db = req.result;
            if (!db.objectStoreNames.contains('users')) db.createObjectStore('users', { keyPath: 'id' });
            if (!db.objectStoreNames.contains('activity')) db.createObjectStore('activity', { keyPath: 'id' });
          };
          req.onsuccess = function () { AuthDB.db = req.result; res(true); };
          req.onerror = function () { rej(new Error('Account storage is unavailable in this browser.')); };
        } catch (e) { rej(e); }
      });
    },
    all: function () {
      return new Promise(function (res) {
        if (!AuthDB.db) return res([]);
        try {
          const tx = AuthDB.db.transaction('users', 'readonly');
          const req = tx.objectStore('users').getAll();
          req.onsuccess = function () { res(req.result || []); };
          req.onerror = function () { res([]); };
        } catch (e) { res([]); }
      });
    },
    put: function (user) {
      return new Promise(function (res, rej) {
        if (!AuthDB.db) return rej(new Error('Account storage is unavailable.'));
        try {
          const tx = AuthDB.db.transaction('users', 'readwrite');
          tx.objectStore('users').put(user);
          tx.oncomplete = function () { res(true); };
          tx.onerror = function () { rej(new Error('Could not save the account.')); };
        } catch (e) { rej(e); }
      });
    },
    del: function (id) {
      return new Promise(function (res) {
        if (!AuthDB.db) return res(false);
        try {
          const tx = AuthDB.db.transaction('users', 'readwrite');
          tx.objectStore('users').delete(id);
          tx.oncomplete = function () { res(true); };
          tx.onerror = function () { res(false); };
        } catch (e) { res(false); }
      });
    },
    get: function (id) {
      return AuthDB.all().then(function (list) { return list.find(function (u) { return u.id === id; }) || null; });
    },
    activityAll: function () {
      return new Promise(function (res) {
        if (!AuthDB.db) return res([]);
        try {
          const tx = AuthDB.db.transaction('activity', 'readonly');
          const req = tx.objectStore('activity').getAll();
          req.onsuccess = function () { res(req.result || []); };
          req.onerror = function () { res([]); };
        } catch (e) { res([]); }
      });
    },
    activityPut: function (entry) {
      return new Promise(function (res) {
        if (!AuthDB.db) return res(false);
        try {
          const tx = AuthDB.db.transaction('activity', 'readwrite');
          tx.objectStore('activity').put(entry);
          tx.oncomplete = function () { res(true); };
          tx.onerror = function () { res(false); };
        } catch (e) { res(false); }
      });
    },
    activityClear: function () {
      return new Promise(function (res) {
        if (!AuthDB.db) return res(false);
        try {
          const tx = AuthDB.db.transaction('activity', 'readwrite');
          tx.objectStore('activity').clear();
          tx.oncomplete = function () { res(true); };
          tx.onerror = function () { res(false); };
        } catch (e) { res(false); }
      });
    }
  };
  APP.AuthDB = AuthDB;

  /* ---------------------------------------------------------- password hash */
  function b64(bytes) {
    let s = '';
    const arr = new Uint8Array(bytes);
    for (let i = 0; i < arr.length; i += 0x8000) s += String.fromCharCode.apply(null, arr.subarray(i, i + 0x8000));
    return btoa(s);
  }
  function unb64(str) {
    const bin = atob(str);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }
  async function hashPassword(password, saltB64, iterations) {
    if (!window.crypto || !crypto.subtle) throw new Error('This browser cannot hash passwords (Web Crypto unavailable).');
    const salt = saltB64 ? unb64(saltB64) : crypto.getRandomValues(new Uint8Array(16));
    const base = await crypto.subtle.importKey('raw', new TextEncoder().encode(password), 'PBKDF2', false, ['deriveBits']);
    const bits = await crypto.subtle.deriveBits({ name: 'PBKDF2', salt: salt, iterations: iterations || ITER, hash: 'SHA-256' }, base, 256);
    return { hash: b64(bits), salt: b64(salt), iterations: iterations || ITER };
  }
  APP.hashPassword = hashPassword;

  /* -------------------------------------------------------------- API client */
  const API = {
    base: '',
    token: '',
    timeout: 9000,
    call: function (path, opts) {
      opts = opts || {};
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, opts.timeout || API.timeout) : null;
      const headers = Object.assign({ 'Content-Type': 'application/json' }, opts.headers || {});
      if (API.token) headers.Authorization = 'Bearer ' + API.token;
      return fetch(API.base + path, {
        method: opts.method || 'GET',
        headers: headers,
        body: opts.body ? JSON.stringify(opts.body) : undefined,
        signal: ctrl ? ctrl.signal : undefined
      }).then(function (res) {
        if (timer) clearTimeout(timer);
        return res.text().then(function (text) {
          let data = null;
          try { data = text ? JSON.parse(text) : null; } catch (e) { data = { error: text }; }
          if (!res.ok) {
            const err = new Error((data && (data.error || data.message)) || ('Server returned ' + res.status));
            err.status = res.status;
            throw err;
          }
          return data;
        });
      }).catch(function (e) {
        if (timer) clearTimeout(timer);
        if (e.name === 'AbortError') throw new Error('The server did not respond in time.');
        throw e;
      });
    }
  };
  APP.API = API;

  /* --------------------------------------------------------------- auth state */
  const AUTH = (APP.AUTH = {
    mode: 'local',
    user: null,
    ready: false,
    serverInfo: null
  });

  APP.isAdmin = function () { return !!(AUTH.user && AUTH.user.role === 'admin'); };

  function sessionSave(s) {
    try {
      const keep = s.keep !== false;                     // remembered by default
      const payload = JSON.stringify(Object.assign({}, s, { keep: keep }));
      if (keep) {
        localStorage.setItem(SESSION_KEY, payload);
        sessionStorage.removeItem(SESSION_KEY);
      } else {
        sessionStorage.setItem(SESSION_KEY, payload);    // gone when the app closes
        localStorage.removeItem(SESSION_KEY);
      }
    } catch (e) {}
  }
  function sessionLoad() {
    try {
      const kept = sessionStorage.getItem(SESSION_KEY);
      if (kept) return JSON.parse(kept);
    } catch (e) {}
    try { return JSON.parse(localStorage.getItem(SESSION_KEY) || 'null'); } catch (e) { return null; }
  }
  function sessionClear() { try { localStorage.removeItem(SESSION_KEY); } catch (e) {} }

  /* server detection: same origin /api/health, or a URL saved in preferences */
  APP.detectServer = async function () {
    const candidates = [];
    if (APP.prefs.serverUrl) candidates.push(APP.prefs.serverUrl.replace(/\/$/, ''));
    // remember a failed probe for the session so a static host is not asked again on every load
    let skipSameOrigin = false;
    try { skipSameOrigin = !APP.prefs.serverUrl && sessionStorage.getItem('tib.noServer') === '1'; } catch (e) {}
    if (!skipSameOrigin && (location.protocol === 'http:' || location.protocol === 'https:')) candidates.push(location.origin);
    for (const base of candidates) {
      try {
        const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
        const t = ctrl ? setTimeout(function () { ctrl.abort(); }, 1800) : null;
        const res = await fetch(base + '/api/health', { signal: ctrl ? ctrl.signal : undefined });
        if (t) clearTimeout(t);
        if (!res.ok) continue;
        const info = await res.json();
        if (info && info.app === 'travel-itinerary-builder') {
          API.base = base;
          AUTH.serverInfo = info;
          return { mode: 'server', base: base, info: info };
        }
      } catch (e) { /* try next */ }
    }
    if (!APP.prefs.serverUrl) {
      try { sessionStorage.setItem('tib.noServer', '1'); } catch (e) {}
    }
    return { mode: 'local' };
  };

  /* ------------------------------------------------------------ local accounts */
  function normaliseEmail(e) { return String(e || '').trim().toLowerCase(); }

  APP.localUsers = async function () {
    const list = await AuthDB.all();
    return list.sort(function (a, b) { return (a.createdAt || '') < (b.createdAt || '') ? -1 : 1; });
  };

  APP.registerLocal = async function (input) {
    const users = await AuthDB.all();
    const email = normaliseEmail(input.email);
    if (!input.name || !input.name.trim()) throw new Error('Enter your name.');
    if (!email || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) throw new Error('Enter a valid email address.');
    if (users.some(function (u) { return u.email === email; })) throw new Error('An account with that email already exists on this device.');
    if (input.password && input.password.length < 8) throw new Error('Use at least 8 characters for the password.');
    let pw = { hash: '', salt: '', iterations: ITER };
    if (input.password) pw = await hashPassword(input.password);
    const user = {
      id: U.uid('usr'),
      name: input.name.trim(),
      email: email,
      role: users.length ? 'member' : 'admin',
      hash: pw.hash, salt: pw.salt, iterations: pw.iterations,
      hasPassword: !!input.password,
      defaultFormat: input.defaultFormat || 'pdf',
      plan: { tier: 'free', since: new Date().toISOString(), source: 'default' },
      createdAt: new Date().toISOString(),
      lastLoginAt: new Date().toISOString(),
      disabled: false,
      mode: 'local'
    };
    await AuthDB.put(user);
    return user;
  };

  APP.loginLocal = async function (email, password) {
    const users = await AuthDB.all();
    const user = users.find(function (u) { return u.email === normaliseEmail(email); });
    // Same message for an unknown email and a wrong password, so the sign-in form
    // cannot be used to discover who has an account on this device.
    const invalid = 'Email or password is not correct.';
    if (!user) throw new Error(invalid);
    if (user.disabled) throw new Error('This account has been disabled by the administrator.');
    if (user.hasPassword) {
      if (!password) throw new Error(invalid);
      const check = await hashPassword(password, user.salt, user.iterations);
      if (check.hash !== user.hash) throw new Error(invalid);
    }
    user.lastLoginAt = new Date().toISOString();
    await AuthDB.put(user);
    return user;
  };

  APP.changeLocalPassword = async function (user, newPassword) {
    if (newPassword && newPassword.length < 8) throw new Error('Use at least 8 characters.');
    const pw = newPassword ? await hashPassword(newPassword) : { hash: '', salt: '', iterations: ITER };
    user.hash = pw.hash; user.salt = pw.salt; user.iterations = pw.iterations; user.hasPassword = !!newPassword;
    await AuthDB.put(user);
    return user;
  };

  /* ------------------------------------------------------------------ session */
  APP.startSession = async function (user, token) {
    APP.adminState = { users: null, loading: false, error: '' };
    if (AUTH.mode === 'local') {
      // always re-read the account so a disabled or deleted account cannot slip through a stale list
      const fresh = await AuthDB.get(user.id);
      if (!fresh) throw new Error('That account no longer exists on this device.');
      if (fresh.disabled) throw new Error('This account has been disabled by the administrator.');
      user = fresh;
    }
    AUTH.user = user;
    if (token) API.token = token;
    sessionSave({ userId: user.id, token: token || '', mode: AUTH.mode, at: Date.now(),
      keep: APP.prefs.keepSignedIn !== false, email: user.email || '',
      user: { id: user.id, name: user.name, email: user.email, role: user.role, plan: user.plan } });
    document.body.classList.remove('auth-locked');
    const screen = U.byId('auth-screen');
    if (screen) screen.hidden = true;
    const app = document.querySelector('.app');
    if (app) app.style.display = '';
    await APP.loadUserTrips();
    APP.renderUserChip();
    const r = (location.hash || '').replace(/^#\/?/, '');
    const known = (APP.NAV || []).filter(function (n) { return !n.sep; }).map(function (n) { return n.id; });
    APP.setRoute(known.indexOf(r) !== -1 ? r : 'dashboard');
    APP.applyTripTheme(APP.activeTrip());
    await APP.offerLegacyTrips();
    if (APP.claimLocalInvites) await APP.claimLocalInvites();
    await APP.loadUserTrips();
    APP.syncPull && APP.syncPull();
    if (APP.startCollabPolling) APP.startCollabPolling();
    if (APP.refreshPlan) APP.refreshPlan();
    if (APP.pendingExternalFile) {
      const pending = APP.pendingExternalFile;
      APP.pendingExternalFile = null;
      setTimeout(function () { APP.receiveExternalFile(pending); }, 700);
    }
  };

  APP.signOut = function () {
    // nothing about the previous account may survive into the next session
    APP.adminState = { users: null, loading: false, error: '' };
    AUTH.user = null;
    API.token = '';
    sessionClear();
    APP.trips = [];
    APP.allStoredTrips = [];
    APP.importState = null;
    APP.pendingExternalFile = null;
    if (APP.ioState) {
      APP.ioState.tripIds = [];
      APP.ioState.dayIds = [];
      APP.ioState.tab = 'export';
      APP.ioState.formatPicked = false;
    }
    if (APP.destroyCharts) APP.destroyCharts();
    APP.prefs.activeTripId = null;
    APP.prefs.lastExport = null;
    APP.prefs.lastBackup = null;
    APP.savePrefs();
    try { localStorage.removeItem('tib.sync.v3'); } catch (e) {}
    // the audit trail belongs to the accounts, not to the session: keep it, but
    // never render it without an administrator signed in
    try { sessionStorage.removeItem('tib.noServer'); } catch (e) {}
    location.hash = '';
    if (APP.resetAuthTab) APP.resetAuthTab();
    APP.showAuth();
  };

  APP.restoreSession = async function () {
    const s = sessionLoad();
    if (!s) return false;
    if (AUTH.mode === 'server') {
      if (!s.token) return false;
      API.token = s.token;
      try {
        const me = await API.call('/api/auth/me');
        AUTH.user = me.user;
        APP.offlineSession = false;
        return true;
      } catch (e) {
        // only a rejected token ends the session — being offline must not sign anyone out
        const status = e && (e.status || e.statusCode);
        const rejected = status === 401 || status === 403 || /not correct|expired|unauthor/i.test(e.message || '');
        if (rejected) { sessionClear(); return false; }
        if (s.user) {
          AUTH.user = s.user;
          APP.offlineSession = true;
          return true;
        }
        return false;
      }
    }
    const user = await AuthDB.get(s.userId);
    if (!user || user.disabled) { sessionClear(); return false; }
    AUTH.user = user;
    return true;
  };

  /* -------------------------------------------------------------- user trips */
  /**
   * The server sends people back with #oauth=<token> (or #oauth_error=<message>).
   * Read it, sign in, and clean the address bar so the token does not linger.
   */
  APP.handleOauthReturn = function () {
    const hash = location.hash || '';
    const ok = /#oauth=([^&]+)/.exec(hash);
    const bad = /#oauth_error=([^&]*)/.exec(hash);
    if (!ok && !bad) return;
    const clean = function () {
      try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { location.hash = ''; }
    };
    if (bad) {
      APP.pendingAuthError = decodeURIComponent(bad[1] || 'Sign-in failed.');
      clean();
      return;
    }
    const token = decodeURIComponent(ok[1]);
    clean();
    APP.oauthPendingToken = token;
  };

  APP.completeOauthSignIn = async function () {
    if (!APP.oauthPendingToken) return false;
    const token = APP.oauthPendingToken;
    APP.oauthPendingToken = null;
    API.base = AUTH.serverUrl || '';
    API.token = token;
    try {
      const res = await API.call('/api/auth/me');
      if (!res || !res.user) throw new Error('Could not complete the sign-in.');
      await APP.startSession(res.user, token);
      APP.toast('Signed in with ' + ((res.user.providers || []).join(', ') || 'your account') + '.', 'ok', 4000);
      return true;
    } catch (e) {
      API.token = '';
      APP.pendingAuthError = e.message;
      return false;
    }
  };

  APP.loadUserTrips = async function () {
    const all = await APP.Store.all();
    const uid = AUTH.user ? AUTH.user.id : null;
    APP.allStoredTrips = all || [];
    APP.trips = (all || []).filter(function (t) {
      if (t.ownerId === uid) return true;
      // trips shared with this account (owner keeps them in their own list)
      return (t.members || []).some(function (m) { return m.userId === uid; });
    }).map(function (t) { return APP.migrateTrip(t); }).sort(function (a, b) {
      return (a.departDate || '') < (b.departDate || '') ? 1 : -1;
    });
    if (!APP.prefs.activeTripId || !APP.trips.some(function (t) { return t.id === APP.prefs.activeTripId; })) {
      APP.prefs.activeTripId = APP.trips[0] ? APP.trips[0].id : null;
      APP.savePrefs();
    }
    return APP.trips;
  };

  APP.legacyTrips = function () {
    return (APP.allStoredTrips || []).filter(function (t) { return !t.ownerId; });
  };

  APP.offerLegacyTrips = async function () {
    if (!APP.isAdmin()) return;
    const legacy = APP.legacyTrips();
    if (!legacy.length) return;
    const ok = await APP.confirm({
      title: legacy.length + ' trip(s) from before accounts',
      message: 'This browser has ' + legacy.length + ' trip(s) saved before sign-in was added. Add them to your account?',
      detail: 'Only an administrator can claim them. If you choose No, they stay in storage but stay hidden.',
      confirmLabel: 'Add to my account'
    });
    if (!ok) return;
    for (const t of legacy) {
      t.ownerId = AUTH.user.id;
      await APP.Store.put(t);
    }
    await APP.loadUserTrips();
    APP.setRoute('dashboard');
    APP.toast(legacy.length + ' trip(s) added to your account.', 'ok');
  };

  /* ----------------------------------------------------- save/delete overrides */
  /**
   * Audit trail shown on the administrator's dashboard. Stored locally in every
   * mode (so the feed still works offline); in server mode the server keeps its
   * own copy and the dashboard reads that one.
   */
  APP.logEvent = function (action, trip) {
    if (!AUTH.user || !trip) return Promise.resolve(false);
    const entry = {
      id: U.uid('ev'),
      at: new Date().toISOString(),
      action: action,                       // created | updated | deleted | imported
      userId: AUTH.user.id,
      userName: AUTH.user.name,
      userEmail: AUTH.user.email,
      tripId: trip.id,
      tripTitle: trip.title,
      days: (trip.days || []).length,
      activities: (trip.days || []).reduce(function (a, d) { return a + (d.activities || []).length; }, 0)
    };
    return AuthDB.activityAll().then(function (list) {
      // collapse repeated saves of the same trip within two minutes
      const last = list.sort(function (a, b) { return (a.at || '') < (b.at || '') ? 1 : -1; })[0];
      if (last && last.tripId === entry.tripId && last.action === entry.action &&
          (Date.now() - new Date(last.at).getTime()) < 120000) {
        entry.id = last.id;
      }
      const write = AuthDB.activityPut(entry);
      if (list.length > 900) {
        const drop = list.sort(function (a, b) { return (a.at || '') < (b.at || '') ? -1 : 1; }).slice(0, list.length - 800);
        return write.then(function () { return Promise.all(drop.map(function (e) { return AuthDB.activityPut(Object.assign({}, e)); })); })
          .then(function () { return pruneActivity(); });
      }
      return write;
    }).catch(function () { return false; });
  };
  function pruneActivity() {
    // keep the newest ~800 entries
    return AuthDB.activityAll().then(function (list) {
      if (list.length <= 800) return true;
      const sorted = list.sort(function (a, b) { return (a.at || '') < (b.at || '') ? -1 : 1; });
      const remove = sorted.slice(0, list.length - 800);
      return Promise.all(remove.map(function (e) {
        return new Promise(function (res) {
          try {
            const tx = AuthDB.db.transaction('activity', 'readwrite');
            tx.objectStore('activity').delete(e.id);
            tx.oncomplete = function () { res(true); };
            tx.onerror = function () { res(false); };
          } catch (err) { res(false); }
        });
      }));
    }).catch(function () { return false; });
  }
  APP.pruneActivity = pruneActivity;

  const origSaveTrip = APP.saveTrip;
  APP.saveTrip = function (trip, silent) {
    // a shared trip keeps its owner; only a brand-new trip is owned by the writer
    if (trip && AUTH.user && !trip.ownerId) trip.ownerId = AUTH.user.id;
    const known = !!(trip && (APP.trips || []).some(function (t) { return t.id === trip.id; }));
    return origSaveTrip(trip, silent).then(function (ok) {
      if (ok && APP.syncPush) APP.syncPush(trip);
      if (ok && trip && !APP.prefs.activeTripId) {
        APP.prefs.activeTripId = trip.id;   // first trip becomes the active one
        APP.savePrefs();
      }
      if (ok && trip) APP.logEvent(known ? 'updated' : 'created', trip);
      return ok;
    });
  };
  const origRemoveTrip = APP.removeTrip;
  APP.removeTrip = function (id) {
    const trip = (APP.trips || []).find(function (t) { return t.id === id; });
    return origRemoveTrip(id).then(function (r) {
      if (APP.syncDelete) APP.syncDelete(id);
      if (trip) APP.logEvent('deleted', trip);
      return r;
    });
  };

  /* ------------------------------------------------------------ server sync */
  const QUEUE_KEY = 'tib.sync.v3';
  function queueRead() { try { return JSON.parse(localStorage.getItem(QUEUE_KEY) || '{}'); } catch (e) { return {}; } }
  function queueWrite(q) { try { localStorage.setItem(QUEUE_KEY, JSON.stringify(q)); } catch (e) {} }

  APP.syncPush = function (trip) {
    if (AUTH.mode !== 'server' || !AUTH.user || !API.token) return;
    API.call('/api/trips/' + encodeURIComponent(trip.id), { method: 'PUT', body: { trip: trip } })
      .then(function () { APP.setSyncState('Synced'); })
      .catch(function (e) {
        const q = queueRead();
        q[trip.id] = { at: Date.now() };
        queueWrite(q);
        APP.setSyncState('Offline — queued');
      });
  };
  APP.syncDelete = function (id) {
    if (AUTH.mode !== 'server' || !AUTH.user || !API.token) return;
    API.call('/api/trips/' + encodeURIComponent(id), { method: 'DELETE' })
      .catch(function () {
        const q = queueRead();
        q[id] = { at: Date.now(), deleted: true };
        queueWrite(q);
      });
  };
  APP.syncPull = async function () {
    if (AUTH.mode !== 'server' || !AUTH.user || !API.token) return;
    try {
      const res = await API.call('/api/trips');
      const remote = (res && res.trips) || [];
      const byId = {};
      (APP.allStoredTrips || []).forEach(function (t) { byId[t.id] = t; });
      let changed = 0;
      for (const rt of remote) {
        const local = byId[rt.id];
        if (!local || (rt.updatedAt || '') > (local.updatedAt || '')) {
          const merged = APP.migrateTrip(rt);
          merged.ownerId = AUTH.user.id;
          await APP.Store.put(merged);
          changed++;
        }
      }
      // push queued + local-only trips
      const queue = queueRead();
      for (const id of Object.keys(queue)) {
        if (queue[id].deleted) {
          try { await API.call('/api/trips/' + encodeURIComponent(id), { method: 'DELETE' }); } catch (e) { continue; }
        } else {
          const local = (await APP.Store.all()).find(function (t) { return t.id === id; });
          if (local) { try { await API.call('/api/trips/' + encodeURIComponent(id), { method: 'PUT', body: { trip: local } }); } catch (e) { continue; } }
        }
        delete queue[id];
      }
      queueWrite(queue);
      const remoteIds = {};
      remote.forEach(function (r) { remoteIds[r.id] = 1; });
      const locals = (await APP.Store.all()).filter(function (t) { return t.ownerId === AUTH.user.id; });
      for (const lt of locals) {
        if (!remoteIds[lt.id]) {
          try { await API.call('/api/trips/' + encodeURIComponent(lt.id), { method: 'PUT', body: { trip: lt } }); } catch (e) { break; }
        }
      }
      if (changed) {
        await APP.loadUserTrips();
        APP.renderView();
        APP.renderTripSwitch();
      }
      APP.setSyncState(changed ? 'Pulled ' + changed : 'Synced');
    } catch (e) {
      APP.setSyncState('Offline');
    }
  };
  APP.setSyncState = function (txt) {
    const el = U.byId('save-state');
    if (el && AUTH.mode === 'server') el.title = 'Server sync: ' + txt;
  };

  /* -------------------------------------------------------------- user chip */
  APP.renderUserChip = function () {
    const box = U.byId('user-chip');
    if (!box || !AUTH.user) return;
    const u = AUTH.user;
    const initials = (u.name || '?').split(/\s+/).map(function (p) { return p.charAt(0); }).join('').slice(0, 2).toUpperCase();
    box.innerHTML = '<button class="user-btn" data-act="user-menu" aria-haspopup="menu" aria-label="Account menu for ' + U.attr(u.name) + '">' +
      (u.photo ? '<img src="' + U.attr(u.photo) + '" alt="">' : '<span class="avatar">' + U.esc(initials) + '</span>') +
      '<span class="user-name">' + U.esc(u.name) + '</span>' +
      (APP.isAdmin() ? '<span class="chip" style="font-size:.62rem">Admin</span>' : '') +
      '</button>';
  };

  /* ------------------------------------------------------------------ boot */
  APP.boot = function () {
    APP.loadPrefs();
    APP.applyTheme();
    APP.initShell();
    APP.views = APP.views || {};
    return APP.Store.open().then(function () { return AuthDB.open(); }).then(function () {
      if (APP.handleOauthReturn) APP.handleOauthReturn();
      if (APP.bindAuth) APP.bindAuth();
      return APP.detectServer();
    }).then(async function (det) {
      AUTH.mode = det.mode;
      if (det.mode === 'server') {
        API.base = det.base;
        AUTH.serverInfo = det.info;
      }
      if (AUTH.mode === 'server') {
        // know which social providers exist before the sign-in screen is drawn
        try {
          const res = await APP.API.call('/api/auth/providers');
          AUTH.providers = res.providers || [];
          AUTH.providersLoaded = true;
        } catch (e) { AUTH.providers = []; }
      }
      if (APP.oauthPendingToken) {
        return APP.completeOauthSignIn().then(function (done) {
          return done ? true : APP.restoreSession();
        });
      }
      return APP.restoreSession();
    }).then(function (ok) {
      // register the service worker on every load (PWA install + offline shell)
      if (APP.setupServiceWorker) APP.setupServiceWorker();
      if (APP.renderCredit) APP.renderCredit();
      const st = U.byId('stamp-text');
      if (st) st.textContent = 'Travel Itinerary Builder v' + APP.version + ' · ' + APP.built + ' · ' + (AUTH.mode === 'server' ? 'server accounts' : 'local accounts');
      if (ok) {
        if (APP.offlineSession) APP.toast('Signed in from this device — offline until the server is reachable.', '', 5000);
        return APP.startSession(AUTH.user);
      }
      APP.showAuth(APP.pendingAuthError || '');
      APP.pendingAuthError = '';
    }).catch(function (e) {
      console.error(e);
      APP.trips = [];
      APP.showAuth(e.message);
    });
  };

  /* ------------------------------------- files handed over by the Android app */
  /**
   * A backup or data file opened from the phone (Files app, mail attachment,
   * "Share to Travel Planner") arrives here as a File object and goes straight
   * into the normal Import preview — nothing is written until the user confirms.
   */
  APP.receiveExternalFile = function (file) {
    if (!file) return;
    if (!AUTH.user) {
      APP.pendingExternalFile = file;
      APP.toast('Sign in and the backup will open automatically.', '', 6000);
      return;
    }
    APP.ioState = APP.ioState || {};
    APP.ioState.tab = 'import';
    APP.setRoute('io');
    if (APP.loadImportFile) APP.loadImportFile(file, '');
  };

  // Called by the Android wrapper: window.TIBImport.receiveFromPath('/incoming/abc.json', name, mime)
  window.TIBImport = {
    receiveFromPath: async function (path, name, mime) {
      try {
        const res = await fetch('https://appassets.androidplatform.net' + path);
        if (!res.ok) throw new Error('HTTP ' + res.status);
        const buf = await res.arrayBuffer();
        const file = new File([buf], name || 'backup', { type: mime || '' });
        APP.receiveExternalFile(file);
        return 'ok';
      } catch (e) {
        APP.toast('Could not read that file: ' + e.message, 'err', 6000);
        return 'error';
      }
    },
    receive: function (name, mime, base64) {
      try {
        const bin = atob(base64);
        const arr = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
        APP.receiveExternalFile(new File([arr], name || 'backup', { type: mime || '' }));
        return 'ok';
      } catch (e) {
        APP.toast('Could not read that file: ' + e.message, 'err', 6000);
        return 'error';
      }
    }
  };

  /* ------------------------------------------------------------ email export */
  APP.emailExport = async function (file) {
    const user = AUTH.user;
    if (!user) throw new Error('Sign in first.');
    if (!file || !file.data) throw new Error('Nothing to send.');
    const bytes = file.data instanceof Uint8Array ? file.data : IO_bytes(file.data);
    if (AUTH.mode === 'server' && API.token) {
      let bin = '';
      for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
      const res = await API.call('/api/email', {
        method: 'POST',
        body: {
          to: user.email,
          subject: 'Your travel itinerary — ' + file.filename,
          text: 'Attached: ' + file.filename + '\n\nSent from Travel Itinerary Builder.',
          filename: file.filename,
          contentType: file.mime || 'application/octet-stream',
          base64: btoa(bin)
        },
        timeout: 20000
      });
      if (res && res.sent) return { via: 'email', message: 'Sent to ' + user.email };
      if (res && res.queued) return { via: 'outbox', message: 'Queued on the server (no SMTP configured) — see data/outbox on the server.' };
      throw new Error((res && res.error) || 'The server did not confirm the email.');
    }
    // browser fallback: share sheet, else download + mail draft
    try {
      const blob = new Blob([bytes], { type: file.mime || 'application/octet-stream' });
      const f = new File([blob], file.filename, { type: file.mime || 'application/octet-stream' });
      if (navigator.canShare && navigator.canShare({ files: [f] })) {
        await navigator.share({ files: [f], title: file.filename, text: 'Travel itinerary export' });
        return { via: 'share', message: 'Shared — choose Mail or another app to send it.' };
      }
    } catch (e) { /* fall through */ }
    const a = document.createElement('a');
    a.href = URL.createObjectURL(new Blob([bytes], { type: file.mime || 'application/octet-stream' }));
    a.download = file.filename;
    document.body.appendChild(a); a.click(); a.remove();
    const subject = encodeURIComponent('My travel itinerary — ' + file.filename);
    const body = encodeURIComponent('Hi,\n\nAttach the file that was just downloaded (' + file.filename + ') to this email.\n\nSent from Travel Itinerary Builder.');
    window.location.href = 'mailto:' + encodeURIComponent(user.email || '') + '?subject=' + subject + '&body=' + body;
    return { via: 'manual', message: 'File downloaded and a draft opened — attach the file before sending.' };
  };
  function IO_bytes(x) { return APP.IO && APP.IO.bytes ? APP.IO.bytes(x) : new Uint8Array(); }
})();
