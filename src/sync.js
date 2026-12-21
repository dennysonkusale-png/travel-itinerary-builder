/* =====================================================================
   One account, one set of trips — web and phone on the same server
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  const HEALTH_TIMEOUT = 6000;

  function normalise(url) {
    let u = String(url || '').trim();
    if (!u) return '';
    if (!/^https?:\/\//i.test(u)) u = 'https://' + u;
    return u.replace(/\/+$/, '');
  }

  /** Ask a server whether it is a Travel Itinerary Builder server. */
  APP.probeServer = async function (url) {
    const base = normalise(url);
    if (!base) throw new Error('Enter the address of your server.');
    let res;
    try {
      const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
      const t = ctrl ? setTimeout(function () { ctrl.abort(); }, HEALTH_TIMEOUT) : null;
      res = await fetch(base + '/api/health', { signal: ctrl ? ctrl.signal : undefined });
      if (t) clearTimeout(t);
    } catch (e) {
      throw new Error('Could not reach ' + base + '. Check the address and that the server is running.');
    }
    if (!res.ok) throw new Error('That address answered with ' + res.status + ' — is it the right server?');
    let info;
    try { info = await res.json(); } catch (e) { throw new Error('That address is not a Travel Itinerary Builder server.'); }
    if (!info || info.app !== 'travel-itinerary-builder') {
      throw new Error('That address is not a Travel Itinerary Builder server.');
    }
    return { base: base, info: info };
  };

  /* ------------------------------------------------------------- the dialog */
  APP.serverConnectModal = function (opts) {
    opts = opts || {};
    const current = APP.prefs.serverUrl || '';
    APP.openModal({
      title: 'Use the same trips on every device',
      size: 'narrow',
      body:
        '<p class="small">Sign in to your own server and the web page and the phone app share one account — ' +
        'the same trips, expenses and notes, with no exporting or importing.</p>' +
        '<div class="field" style="margin:10px 0"><label for="srv-url">Server address</label>' +
          '<input type="text" id="srv-url" value="' + U.attr(current) + '" placeholder="https://trips.example.com" autocomplete="url">' +
          '<span class="hint">The address where you deployed the server (see docs/DEPLOY-ONLINE.md).</span>' +
          '<span class="err" id="srv-err"></span></div>' +
        '<div class="row" style="gap:8px"><button class="btn" type="button" data-srv-test>Test connection</button>' +
        '<span class="small muted" id="srv-status">Not checked yet</span></div>' +
        '<div class="banner" style="margin-top:12px">' + APP.ico('info') +
          '<div class="small">On this device the app then works against that server: your data lives there, not in this browser. ' +
          'The same address on your phone gives you the same trips.</div></div>',
      footer:
        '<button class="btn" data-close type="button">Cancel</button>' +
        (current ? '<button class="btn" type="button" data-srv-off>Back to this device only</button>' : '') +
        '<button class="btn btn-primary" type="button" data-srv-use>Use this server</button>',
      onMount: function (modal, close) {
        const input = modal.querySelector('#srv-url');
        const status = modal.querySelector('#srv-status');
        const errEl = modal.querySelector('#srv-err');
        let checked = null;

        const test = async function () {
          status.textContent = 'Checking…';
          errEl.textContent = '';
          try {
            const res = await APP.probeServer(input.value);
            checked = res.base;
            const extra = [];
            if (res.info.freeTripLimit) extra.push('free plan: ' + res.info.freeTripLimit + ' trips');
            if (res.info.features && res.info.features.registrationCode) extra.push('invite code required');
            status.innerHTML = '<span class="chip ok">Server found</span> <span class="tiny muted">' +
              U.esc(res.base.replace(/^https?:\/\//, '')) + (extra.length ? ' · ' + U.esc(extra.join(' · ')) : '') + '</span>';
            return res.base;
          } catch (e) {
            checked = null;
            status.textContent = '';
            errEl.textContent = e.message;
            return null;
          }
        };

        modal.querySelector('[data-srv-test]').addEventListener('click', test);
        input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); test(); } });

        modal.querySelector('[data-srv-use]').addEventListener('click', async function () {
          const base = checked || await test();
          if (!base) return;
          APP.prefs.serverUrl = base;
          APP.savePrefs();
          close();
          APP.toast('Connected to ' + base.replace(/^https?:\/\//, '') + ' — reloading.', 'ok', 3000);
          setTimeout(function () { location.reload(); }, 900);
        });

        const off = modal.querySelector('[data-srv-off]');
        if (off) off.addEventListener('click', function () {
          APP.prefs.serverUrl = '';
          APP.savePrefs();
          close();
          APP.toast('Back to this device only.', 'ok');
          setTimeout(function () { location.reload(); }, 700);
        });

        if (current) setTimeout(test, 150);
      }
    });
  };

  APP.actions['server-connect'] = function () { APP.serverConnectModal(); };

  APP.actions['server-sync-now'] = async function () {
    if (APP.AUTH.mode !== 'server') return APP.toast('This device is not connected to a server yet.', '', 4000);
    try {
      await APP.loadUserTrips();
      APP.renderView();
      APP.setSyncState && APP.setSyncState('Synced');
      APP.toast('Pulled the latest from your server.', 'ok', 3000);
    } catch (e) {
      APP.toast('Could not sync: ' + e.message, 'err', 5000);
    }
  };

  /* --------------------------------------- a way in from the sign-in screen */
  const baseRender = APP.showAuth;
  if (baseRender) {
    APP.showAuth = function (err) {
      baseRender(err);
      const screen = U.byId('auth-screen');
      if (!screen || APP.AUTH.mode === 'server') return;
      const card = screen.querySelector('.auth-card');
      if (!card || card.querySelector('[data-srv-link]')) return;
      const p = document.createElement('p');
      p.className = 'tiny muted';
      p.style.marginTop = '12px';
      p.innerHTML = 'Using your own server? <a href="#" data-srv-link>Connect to it</a> to share one account between this page and the phone app.';
      p.querySelector('[data-srv-link]').addEventListener('click', function (e) {
        e.preventDefault();
        APP.serverConnectModal();
      });
      card.appendChild(p);
    };
  }

  /* ------------------------------------------------ settings: data & sync */
  const baseSettings = APP.views.settings;
  if (baseSettings) {
    APP.views.settings = function () {
      let html = baseSettings();
      const server = APP.AUTH.mode === 'server';
      const url = (APP.API && APP.API.base) || APP.prefs.serverUrl || '';
      const card = '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Data &amp; sync</h2>' +
        '<span class="spacer"></span><span class="chip ' + (server ? 'ok' : '') + '">' + (server ? 'server account' : 'this device only') + '</span></div>' +
        (server
          ? '<p class="small muted" style="margin:0 0 8px">Signed in to <strong>' + U.esc(url.replace(/^https?:\/\//, '')) + '</strong>. ' +
            'Your trips live on that server, so the web page and the phone app show the same data — changes sync every 25 seconds.</p>' +
            '<div class="row" style="gap:8px">' +
              '<button class="btn btn-primary" data-act="server-sync-now">' + APP.ico('refresh') + ' Sync now</button>' +
              '<button class="btn" data-act="server-connect">Change server</button></div>'
          : '<p class="small muted" style="margin:0 0 8px">Everything is stored in this browser only, so another device cannot see it. ' +
            'Connect to your own server and the web page and the phone app share one account — no exporting or importing.</p>' +
            '<div class="row" style="gap:8px">' +
              '<button class="btn btn-primary" data-act="server-connect">' + APP.ico('globe') + ' Connect to a server</button>' +
              '<a class="btn" href="https://github.com/dennysonkusale-png/travel-itinerary-builder/blob/main/docs/DEPLOY-ONLINE.md" target="_blank" rel="noopener">How to deploy one</a></div>') +
        '</div>';
      const i = html.indexOf('<div class="split">');
      return i >= 0 ? html.slice(0, i) + card + html.slice(i) : html + card;
    };
  }

  /* ------------------------------- pull when the app comes back into view */
  let lastPull = 0;
  const pull = function () {
    if (APP.AUTH.mode !== 'server' || !APP.AUTH.user || !APP.API || !APP.API.token) return;
    if (Date.now() - lastPull < 20000) return;
    lastPull = Date.now();
    APP.loadUserTrips().then(function () {
      APP.renderView();
      APP.setSyncState && APP.setSyncState('Synced');
    }).catch(function () { /* offline: the queue keeps the change */ });
  };
  document.addEventListener('visibilitychange', function () { if (!document.hidden) pull(); });
  window.addEventListener('focus', pull);
})();
