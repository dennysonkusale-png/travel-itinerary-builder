/* =====================================================================
   Settings v2 — appearance studio, saved themes, formats, notifications
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  const MODES = [['light', 'Light', 'sun'], ['dark', 'Dark', 'moon'], ['system', 'System', 'globe']];

  APP.views.settings = function () {
    const p = APP.prefs;
    const t = APP.activeTrip();
    const me = APP.AUTH && APP.AUTH.user;
    let html = '';

    /* account */
    if (me) {
      html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Your account</h2>' +
        '<span class="spacer"></span><span class="chip ' + (APP.AUTH.mode === 'server' ? 'ok' : '') + '">' +
        (APP.AUTH.mode === 'server' ? 'server accounts' : 'local accounts') + '</span></div>' +
        '<div class="row" style="gap:12px">' +
          '<span class="avatar" style="width:44px;height:44px;font-size:1rem">' + U.esc((me.name || '?').slice(0, 2).toUpperCase()) + '</span>' +
          '<div style="flex:1 1 200px;min-width:0"><strong>' + U.esc(me.name) + '</strong>' +
            '<div class="tiny muted">' + U.esc(me.email) + ' · ' + (me.role === 'admin' ? 'Administrator' : 'Member') + '</div>' +
            '<div class="tiny muted">Default export: ' + U.esc(((APP.IO.FORMATS || []).find(function (f) { return f.id === me.defaultFormat; }) || {}).label || 'PDF report') + '</div></div>' +
          '<div class="row" style="gap:6px">' +
            '<button class="btn btn-sm" data-act="account-open">' + APP.ico('settings') + ' Account settings</button>' +
            (APP.isAdmin() ? '<button class="btn btn-sm" data-act="goto" data-route="admin">' + APP.ico('users') + ' Admin dashboard</button>' : '') +
            '<button class="btn btn-sm" data-act="goto" data-route="manual">' + APP.ico('file') + ' Manual</button>' +
            '<button class="btn btn-sm" data-act="account-signout">' + APP.ico('left') + ' Sign out</button>' +
          '</div></div>';

      if (APP.AUTH.mode === 'local') {
        html += '<div class="divider"></div>' +
          '<p class="small muted" style="margin-bottom:8px">This copy uses accounts stored in this browser. To use server accounts (so people can sign in from any device and exports can be emailed), point it at a Travel Itinerary Builder server.</p>' +
          '<div class="form-grid" style="gap:8px"><div class="field" style="grid-column:1/-1"><label for="server-url">Server address (optional)</label>' +
            '<input type="text" id="server-url" placeholder="https://trips.example.com" value="' + U.attr(APP.prefs.serverUrl || '') + '">' +
            '<span class="hint">Leave empty to stay fully local. Reload after saving.</span></div></div>' +
          '<div class="row" style="gap:6px;margin-top:8px">' +
            '<button class="btn btn-sm btn-primary" data-act="settings-server-save">Save &amp; test</button>' +
            (APP.prefs.serverUrl ? '<button class="btn btn-sm" data-act="settings-server-clear">Disconnect</button>' : '') +
            '<span class="tiny muted" id="server-state"></span></div>';
      }
      html += '</div>';
    }

    /* appearance */
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Appearance</h2>' +
      '<span class="spacer"></span><span class="chip">' + U.esc((APP.THEMES[p.preset] || {}).name || 'Custom') + '</span></div>' +
      '<div class="row" style="gap:6px;margin-bottom:14px">' + MODES.map(function (m) {
        return '<button type="button" class="btn btn-sm ' + (p.theme === m[0] ? 'btn-primary' : '') + '" data-act="set-mode" data-mode="' + m[0] + '">' +
          APP.ico(m[2]) + ' ' + m[1] + '</button>';
      }).join('') +
      '<span class="spacer" style="margin-left:auto"></span>' +
      '<span class="tiny muted">Text size</span>' +
      [['sm', 'A−'], ['md', 'A'], ['lg', 'A+']].map(function (z) {
        return '<button type="button" class="btn btn-sm ' + (p.textSize === z[0] ? 'btn-primary' : '') + '" data-act="set-textsize" data-size="' + z[0] + '">' + z[1] + '</button>';
      }).join('') + '</div>' +
      '<div class="theme-grid">' + Object.keys(APP.THEMES).map(function (k) {
        const th = APP.THEMES[k];
        const active = p.preset === k;
        return '<button type="button" class="theme-card' + (active ? ' active' : '') + '" data-act="set-theme" data-theme="' + k + '" aria-pressed="' + active + '">' +
          '<span class="theme-swatch" style="background:linear-gradient(135deg,' + th.nav[1] + ',' + th.bg + ')">' +
            '<i style="background:' + th.accent + '"></i><i style="background:' + th.accent2 + ';left:32px"></i></span>' +
          '<span>' + U.esc(th.name) + '</span></button>';
      }).join('') + '</div></div>';

    /* custom colours */
    html += '<div class="split" style="margin-bottom:16px">';
    html += '<div class="card"><div class="card-head"><h2>Custom colours</h2><span class="spacer"></span>' +
      '<span class="chip">Applies live</span></div>' +
      '<div class="form-grid">' +
        '<div class="field"><label for="c-accent">Primary / accent</label><input type="color" id="c-accent" value="' + U.attr(p.accent) + '"></div>' +
        '<div class="field"><label for="c-accent2">Secondary</label><input type="color" id="c-accent2" value="' + U.attr(p.accent2) + '"></div>' +
        '<div class="field"><label for="c-bg">Background</label><input type="color" id="c-bg" value="' + U.attr(p.bgColour || (APP.THEMES[p.preset] || APP.THEMES.ocean).bg) + '"></div>' +
        '<div class="field"><label for="c-surface">Surface / cards</label><input type="color" id="c-surface" value="' + U.attr(p.surface || (p.theme === 'dark' ? '#11202e' : '#ffffff')) + '"></div>' +
        '<div class="field"><label for="c-text">Text</label><input type="color" id="c-text" value="' + U.attr(p.textColour || (p.theme === 'dark' ? '#e6eef6' : '#0e2233')) + '"></div>' +
        '<div class="field"><label for="c-font">Font</label><select id="c-font">' +
          [['sans', 'Modern sans'], ['serif', 'Serif'], ['rounded', 'Rounded'], ['mono', 'Monospace']].map(function (f) {
            return '<option value="' + f[0] + '"' + (p.font === f[0] ? ' selected' : '') + '>' + f[1] + '</option>';
          }).join('') + '</select></div>' +
        '<div class="field"><label for="c-cards">Card style</label><select id="c-cards">' +
          [['default', 'Soft shadow'], ['soft', 'Flat'], ['outline', 'Outlined']].map(function (f) {
            return '<option value="' + f[0] + '"' + (p.cardStyle === f[0] ? ' selected' : '') + '>' + f[1] + '</option>';
          }).join('') + '</select></div>' +
      '</div>' +
      '<div class="row" style="gap:8px;margin-top:12px">' +
        '<button class="btn btn-primary btn-sm" data-act="apply-custom">Apply</button>' +
        '<button class="btn btn-sm" data-act="save-theme">Save as theme…</button>' +
        '<button class="btn btn-sm" data-act="reset-theme">Reset to default</button></div>' +
      '<p class="tiny muted" style="margin-top:8px">Colours are previewed on this page before you save them to your preferences.</p></div>';

    /* background */
    html += '<div class="card"><div class="card-head"><h2>Background photo</h2></div>' +
      '<div class="row" style="gap:8px;margin-bottom:10px">' +
        '<span class="btn btn-sm filebtn">' + APP.ico('upload') + ' Choose image<input type="file" accept="image/*" id="bg-input"></span>' +
        (p.bgImage ? '<button class="btn btn-sm" data-act="clear-bg">Remove</button>' : '') + '</div>' +
      '<div class="field" style="margin-bottom:10px"><label for="bg-opacity">Opacity <span class="muted" id="bg-op-val">' + Math.round(p.bgOpacity * 100) + '%</span></label>' +
        '<input type="range" id="bg-opacity" min="0" max="100" value="' + Math.round(p.bgOpacity * 100) + '"></div>' +
      '<div class="field" style="margin-bottom:10px"><label for="bg-blur">Blur <span class="muted" id="bg-blur-val">' + p.bgBlur + 'px</span></label>' +
        '<input type="range" id="bg-blur" min="0" max="14" value="' + p.bgBlur + '"></div>' +
      '<div class="field"><label for="bg-pos">Position</label><select id="bg-pos">' +
        ['center', 'top', 'bottom', 'left', 'right'].map(function (x) {
          return '<option value="' + x + '"' + (p.bgPos === x ? ' selected' : '') + '>' + x.charAt(0).toUpperCase() + x.slice(1) + '</option>';
        }).join('') + '</select></div></div>';
    html += '</div>';

    /* saved themes */
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Saved themes</h2>' +
      '<span class="spacer"></span><button class="btn btn-sm" data-act="save-theme">' + APP.ico('plus') + ' Save current</button></div>';
    if (!(p.savedThemes || []).length) {
      html += '<p class="small muted">No saved themes yet. Set your colours above and choose “Save as theme”.</p>';
    } else {
      html += '<div class="theme-grid">' + p.savedThemes.map(function (th) {
        return '<div class="theme-card" style="cursor:default">' +
          '<span class="theme-swatch" style="background:linear-gradient(135deg,' + (th.colours.accent2 || '#0f9e93') + ',' + (th.colours.bgColour || '#f2f6fb') + ')"><i style="background:' + th.colours.accent + '"></i></span>' +
          '<span style="display:block;margin-bottom:6px">' + U.esc(th.name) + '</span>' +
          '<div class="row" style="gap:4px"><button class="btn btn-sm" data-act="apply-saved-theme" data-id="' + U.attr(th.id) + '">Apply</button>' +
          '<button class="icon-btn" data-act="del-saved-theme" data-id="' + U.attr(th.id) + '" title="Delete theme">' + APP.ico('trash') + '</button></div></div>';
      }).join('') + '</div>';
    }
    html += '</div>';

    /* per-trip theme */
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>This trip’s appearance</h2></div>';
    if (!t) {
      html += '<p class="small muted">Open a trip to give it its own accent colours.</p>';
    } else {
      const cur = t.theme && t.theme.preset ? t.theme.preset : '';
      html += '<p class="small muted">Optional: a trip can use its own palette while you are planning it. Other trips keep the global theme.</p>' +
        '<div class="form-grid"><div class="field"><label for="trip-theme">Trip palette</label><select id="trip-theme">' +
          '<option value="">Use global theme</option>' +
          Object.keys(APP.THEMES).filter(function (k) { return k !== 'custom'; }).map(function (k) {
            return '<option value="' + k + '"' + (cur === k ? ' selected' : '') + '>' + U.esc(APP.THEMES[k].name) + '</option>';
          }).join('') + '</select></div>' +
          '<div class="field"><label for="trip-tz">Time zone</label><input type="text" id="trip-tz" value="' + U.attr(t.timezone || '') + '" placeholder="Asia/Kolkata"></div></div>' +
        '<button class="btn btn-sm" style="margin-top:10px" data-act="save-trip-appearance">Save for “' + U.esc(t.title) + '”</button>';
    }
    html += '</div>';

    /* formats */
    const f = p.formats || {};
    html += '<div class="split" style="margin-bottom:16px">';
    html += '<div class="card"><div class="card-head"><h2>Date, time & number formats</h2></div><div class="form-grid">' +
      '<div class="field"><label for="fmt-clock">Clock</label><select id="fmt-clock">' +
        [['24', '24-hour (18:30)'], ['12', '12-hour (6:30 PM)']].map(function (o) {
          return '<option value="' + o[0] + '"' + (f.clock === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="fmt-date">Date order</label><select id="fmt-date">' +
        [['dmy', 'Day month year'], ['mdy', 'Month day year']].map(function (o) {
          return '<option value="' + o[0] + '"' + (f.dateOrder === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="fmt-week">Week starts on</label><select id="fmt-week">' +
        [['1', 'Monday'], ['0', 'Sunday']].map(function (o) {
          return '<option value="' + o[0] + '"' + (String(f.weekStart) === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="fmt-locale">Number format</label><select id="fmt-locale">' +
        [['en-IN', 'Indian (1,50,000)'], ['en-US', 'US (150,000)'], ['de-DE', 'European (150.000)']].map(function (o) {
          return '<option value="' + o[0] + '"' + (f.numberLocale === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') + '</select></div>' +
      '</div><button class="btn btn-primary btn-sm" style="margin-top:10px" data-act="save-formats">Save formats</button>' +
      '<p class="tiny muted" style="margin-top:8px">Example: ' + U.esc(U.fmtDate(U.todayISO())) + ' · ' + U.esc(U.fmtTime('18:30')) + ' · ' + U.esc(U.money(150000, 'INR')) + '</p></div>';

    /* notifications */
    html += '<div class="card"><div class="card-head"><h2>Reminders & notifications</h2></div>' +
      '<p class="small muted">Show a browser notification for notes and activities due in the next 24 hours. This only runs while the app is open in a tab — there is no background service.</p>' +
      '<div class="row" style="gap:8px"><button class="btn btn-sm" data-act="enable-notifications">' + APP.ico('bell') + ' Enable notifications</button>' +
      '<button class="btn btn-sm" data-act="test-notification">Send a test</button>' +
      '<button class="btn btn-sm" data-act="check-reminders">Check now</button></div>' +
      '<p class="tiny muted" style="margin-top:8px" id="notif-state">' +
      (typeof Notification === 'undefined' ? 'Notifications are not supported in this browser.'
        : 'Permission: ' + Notification.permission) + '</p></div>';
    html += '</div>';

    /* data */
    const bytes = JSON.stringify(APP.trips).length;
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Data, backup & install</h2>' +
      '<span class="chip">' + (APP.Store.mode === 'idb' ? 'IndexedDB' : 'localStorage') + '</span></div>' +
      '<p class="small muted">' + APP.trips.length + ' trip(s) · about ' + Math.max(1, Math.round(bytes / 1024)) + ' KB of trip data in this browser. Nothing is uploaded anywhere.</p>' +
      '<div class="banner" style="margin-bottom:12px">' + APP.ico('info') + '<div>IndexedDB and localStorage are <strong>not encrypted</strong>. Use an encrypted ZIP backup for sensitive documents.</div></div>' +
      '<div class="row" style="gap:8px">' +
        '<button class="btn" data-act="goto" data-route="io">' + APP.ico('download') + ' Import / Export Centre</button>' +
        '<button class="btn" data-act="io-quick-backup">' + APP.ico('archive') + ' Full backup</button>' +
        '<button class="btn" data-act="install-app">' + APP.ico('plus') + ' Install app</button>' +
        '<button class="btn btn-danger" data-act="wipe-all">' + APP.ico('trash') + ' Delete all data</button>' +
      '</div><p class="tiny muted" style="margin-top:8px" id="install-state"></p></div>';

    /* about */
    /* designed-by credit */
    const cr = APP.credit();
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Designed by</h2>' +
      '<span class="spacer"></span><span class="chip">' + (cr.show ? 'shown' : 'hidden') + '</span></div>' +
      '<p class="small muted" style="margin:0 0 10px">This credit appears at the bottom of the menu, in the footer and on exported reports.</p>' +
      '<div class="form-grid">' +
        '<div class="field"><label for="credit-role">Label</label><input type="text" id="credit-role" value="' + U.attr(cr.role) + '" placeholder="Designed &amp; built by"></div>' +
        '<div class="field"><label for="credit-name">Name</label><input type="text" id="credit-name" value="' + U.attr(cr.name) + '" placeholder="Your name"></div>' +
        '<div class="field span2"><label for="credit-link">Link (optional)</label><input type="text" id="credit-link" value="' + U.attr(cr.link) + '" placeholder="mailto:you@example.com or https://…"></div>' +
        '<label class="checkline span2"><input type="checkbox" id="credit-show"' + (cr.show ? ' checked' : '') + '> Show the credit in the app and in exports</label>' +
      '</div>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn btn-primary" data-act="credit-save">Save credit</button>' +
        '<button class="btn" data-act="credit-reset">Reset to default</button>' +
        '<span class="spacer"></span><span class="small muted">Preview: ' + APP.creditLine({ short: false }) + '</span>' +
      '</div></div>';

    html += '<div class="split"><div class="card"><div class="card-head"><h2>About</h2></div><dl class="kv">' +
      '<dt>Version</dt><dd>v' + APP.version + ' · ' + APP.built + '</dd>' +
      '<dt>Schema</dt><dd>v' + APP.SCHEMA + '</dd>' +
      '<dt>Storage</dt><dd>' + (APP.Store.mode === 'idb' ? 'IndexedDB' : 'localStorage fallback') + '</dd>' +
      '<dt>Charts</dt><dd>' + (window.Chart ? 'Chart.js' : 'Built-in SVG fallback') + '</dd>' +
      '<dt>PDF</dt><dd>' + (window.jspdf ? 'jsPDF' : 'Print fallback') + '</dd>' +
      '<dt>ZIP</dt><dd>' + (typeof CompressionStream !== 'undefined' ? 'CompressionStream' : 'Stored (no compression)') + '</dd>' +
      '<dt>Encryption</dt><dd>' + (window.crypto && crypto.subtle ? 'Web Crypto · AES-256-GCM' : 'Unavailable in this browser') + '</dd>' +
      '<dt>Designed by</dt><dd>' + U.esc(APP.credit().name) + '</dd>' +
      '</dl></div>' +
      '<div class="card"><div class="card-head"><h2>Online features</h2></div>' +
      '<p class="small muted">Everything else works offline. These need a connection and fail with a clear message:</p>' +
      '<div class="item-list">' +
        '<div class="item"><span class="ico">' + APP.ico('globe') + '</span><span class="body"><strong>Map tiles</strong><span class="meta"><span>OpenStreetMap via Leaflet</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('sun') + '</span><span class="body"><strong>Weather forecast</strong><span class="meta"><span>Open-Meteo · ~16 days ahead</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('pin') + '</span><span class="body"><strong>Coordinate lookup</strong><span class="meta"><span>Open-Meteo geocoding</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('wallet') + '</span><span class="body"><strong>Currency rates</strong><span class="meta"><span>Frankfurter (ECB) · rate date shown</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('plane') + '</span><span class="body"><strong>Route distance</strong><span class="meta"><span>OSRM public demo server</span></span></span></div>' +
      '</div></div></div>';
    return html;
  };

  /* --------------------------------------------------------------- actions */
  APP.actions['account-open'] = function () { APP.accountModal(); };
  APP.actions['account-signout'] = function () {
    APP.confirm({ title: 'Sign out?', message: 'Your trips stay saved. You can sign back in any time.', confirmLabel: 'Sign out' })
      .then(function (ok) { if (ok) APP.signOut(); });
  };
  APP.actions['settings-server-save'] = async function () {
    const url = ((U.byId('server-url') || {}).value || '').trim().replace(/\/$/, '');
    const state = U.byId('server-state');
    if (!url) { if (state) state.textContent = 'Enter a server address first.'; return; }
    if (!/^https?:\/\//.test(url)) { if (state) state.textContent = 'The address must start with http:// or https://'; return; }
    if (state) state.textContent = 'Testing…';
    APP.prefs.serverUrl = url;
    APP.savePrefs();
    try {
      const res = await fetch(url + '/api/health');
      if (!res.ok) throw new Error('HTTP ' + res.status);
      const info = await res.json();
      if (info.app !== 'travel-itinerary-builder') throw new Error('That address is not a Travel Itinerary Builder server.');
      if (state) state.textContent = 'Connected to ' + (info.host || url) + ' — reloading…';
      APP.toast('Server found. Reloading to switch to server accounts.', 'ok', 4000);
      setTimeout(function () { location.reload(); }, 1200);
    } catch (e) {
      APP.prefs.serverUrl = '';
      APP.savePrefs();
      if (state) state.textContent = 'Could not reach that server: ' + e.message;
      APP.toast('Server test failed: ' + e.message, 'err', 5000);
    }
  };
  APP.actions['settings-server-clear'] = function () {
    APP.prefs.serverUrl = '';
    APP.savePrefs();
    APP.toast('Disconnected — reloading.', 'ok');
    setTimeout(function () { location.reload(); }, 800);
  };
  APP.actions['set-mode'] = function (el) {
    APP.prefs.theme = el.dataset.mode;
    APP.savePrefs(); APP.applyTheme(); APP.renderView();
  };
  APP.actions['set-textsize'] = function (el) {
    APP.prefs.textSize = el.dataset.size;
    APP.savePrefs(); APP.applyTheme(); APP.renderView();
  };
  APP.actions['set-theme'] = function (el) {
    const k = el.dataset.theme;
    const th = APP.THEMES[k];
    APP.prefs.preset = k;
    APP.prefs.accent = th.accent;
    APP.prefs.accent2 = th.accent2;
    APP.prefs.surface = '';
    APP.prefs.textColour = '';
    APP.prefs.bgColour = '';
    if (k !== 'custom' && th.mode) APP.prefs.theme = th.mode;
    APP.savePrefs(); APP.applyTheme(); APP.renderView();
  };
  APP.actions['apply-custom'] = function () {
    const g = function (id) { return (U.byId(id) || {}).value; };
    APP.prefs.preset = 'custom';
    APP.prefs.accent = g('c-accent') || APP.prefs.accent;
    APP.prefs.accent2 = g('c-accent2') || APP.prefs.accent2;
    APP.prefs.bgColour = g('c-bg') || '';
    APP.prefs.surface = g('c-surface') || '';
    APP.prefs.textColour = g('c-text') || '';
    APP.prefs.font = g('c-font') || 'sans';
    APP.prefs.cardStyle = g('c-cards') || 'default';
    APP.savePrefs(); APP.applyTheme(); APP.renderView();
    APP.toast('Custom colours applied.', 'ok');
  };
  APP.actions['save-theme'] = function () {
    APP.openForm({
      title: 'Save current appearance as a theme',
      size: 'narrow',
      fields: [{ k: 'name', label: 'Theme name', required: true, span: 2, placeholder: 'My coastal palette' }],
      values: { name: '' },
      onSubmit: function (v) {
        APP.saveThemeAs(v.name);
        APP.renderView();
        APP.toast('Theme “' + v.name + '” saved.', 'ok');
      }
    });
  };
  APP.actions['apply-saved-theme'] = function (el) {
    if (APP.applySavedTheme(el.dataset.id)) {
      APP.renderView();
      APP.toast('Theme applied.', 'ok');
    }
  };
  APP.actions['del-saved-theme'] = function (el) {
    APP.deleteSavedTheme(el.dataset.id);
    APP.renderView();
  };
  APP.actions['reset-theme'] = function () {
    Object.assign(APP.prefs, {
      preset: 'ocean', accent: '#0f6fb8', accent2: '#0f9e93', theme: 'light',
      font: 'sans', cardStyle: 'default', bgImage: '', bgOpacity: 0.35, bgBlur: 0, bgPos: 'center',
      surface: '', textColour: '', bgColour: '', textSize: 'md'
    });
    APP.savePrefs(); APP.applyTheme(); APP.renderView();
    APP.toast('Appearance reset.', 'ok');
  };
  APP.actions['clear-bg'] = function () {
    APP.prefs.bgImage = ''; APP.savePrefs(); APP.applyTheme(); APP.renderView();
  };
  APP.actions['save-trip-appearance'] = function () {
    const t = APP.activeTrip();
    if (!t) return;
    const preset = (U.byId('trip-theme') || {}).value;
    const tz = ((U.byId('trip-tz') || {}).value || '').trim();
    t.timezone = tz;
    if (preset) {
      const th = APP.THEMES[preset];
      t.theme = { preset: preset, accent: th.accent, accent2: th.accent2 };
    } else {
      t.theme = null;
    }
    APP.saveTrip(t).then(function () {
      APP.applyTheme();
      APP.applyTripTheme(t);
      APP.renderView();
      APP.toast('Trip appearance saved.', 'ok');
    });
  };
  APP.actions['save-formats'] = function () {
    APP.prefs.formats = {
      clock: (U.byId('fmt-clock') || {}).value || '24',
      dateOrder: (U.byId('fmt-date') || {}).value || 'dmy',
      weekStart: +((U.byId('fmt-week') || {}).value || 1),
      numberLocale: (U.byId('fmt-locale') || {}).value || 'en-IN'
    };
    APP.savePrefs();
    APP.applyTheme();
    APP.renderView();
    APP.toast('Formats saved.', 'ok');
  };

  /* notifications */
  APP.actions['enable-notifications'] = function () {
    if (typeof Notification === 'undefined') return APP.toast('This browser does not support notifications.', 'err');
    Notification.requestPermission().then(function (perm) {
      APP.prefs.notifyReminders = perm === 'granted';
      APP.savePrefs();
      const el = U.byId('notif-state');
      if (el) el.textContent = 'Permission: ' + perm;
      APP.toast(perm === 'granted' ? 'Reminders enabled for this browser.' : 'Notifications were not allowed.', perm === 'granted' ? 'ok' : 'err');
    });
  };
  APP.actions['test-notification'] = function () {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      return APP.toast('Enable notifications first.', 'err');
    }
    new Notification('Travel Itinerary Builder', { body: 'Reminders are working. You will see due items here.' });
  };
  APP.actions['check-reminders'] = function () {
    const due = APP.dueReminders();
    if (!due.length) return APP.toast('Nothing due in the next 24 hours.');
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') {
      APP.openModal({
        title: 'Due in the next 24 hours',
        size: 'narrow',
        body: '<div class="item-list">' + due.map(function (r) {
          return '<div class="item"><span class="ico">' + APP.ico('bell') + '</span><span class="body"><strong>' + U.esc(r.title) + '</strong>' +
            '<span class="meta"><span>' + U.esc(r.when) + '</span><span>' + U.esc(r.trip) + '</span></span></span></div>';
        }).join('') + '</div>',
        footer: '<button class="btn btn-primary" data-close type="button">Close</button>'
      });
      return;
    }
    due.forEach(function (r) {
      new Notification(r.title, { body: r.when + ' · ' + r.trip });
    });
    APP.toast(due.length + ' reminder(s) sent.', 'ok');
  };

  /* install */
  APP.actions['install-app'] = function () {
    if (APP.installPrompt) {
      APP.installPrompt.prompt();
      APP.installPrompt.userChoice.then(function (c) {
        APP.toast(c.outcome === 'accepted' ? 'Installing…' : 'Install dismissed.', c.outcome === 'accepted' ? 'ok' : '');
        APP.installPrompt = null;
      });
      return;
    }
    APP.openModal({
      title: 'Install this app',
      size: 'narrow',
      body: '<p class="small">This app installs as a PWA when it is served over <strong>http(s)</strong> — for example from a local server or a static host.</p>' +
        '<ul class="small" style="margin:0 0 8px 18px;padding:0">' +
        '<li>Chrome / Edge on desktop: the install icon appears in the address bar.</li>' +
        '<li>Android Chrome: menu → “Add to Home screen”.</li>' +
        '<li>iOS Safari: Share → “Add to Home Screen”.</li></ul>' +
        '<p class="small muted">Opened straight from a file (file://), browsers block service workers, so installation is unavailable — the app itself still works.</p>',
      footer: '<button class="btn btn-primary" data-close type="button">Got it</button>'
    });
  };

  APP.dueReminders = function () {
    const out = [];
    const now = new Date();
    const horizon = new Date(now.getTime() + 24 * 3600 * 1000);
    (APP.trips || []).forEach(function (t) {
      (t.notesList || []).forEach(function (n) {
        if (!n.reminder || !n.date) return;
        const d = U.parseISO(n.date);
        if (!d) return;
        if (n.time) { const hm = n.time.split(':'); d.setHours(+hm[0], +hm[1] || 0, 0, 0); }
        if (d >= now && d <= horizon) {
          out.push({ title: n.title || 'Reminder', when: U.fmtDate(n.date) + (n.time ? ' ' + U.fmtTime(n.time) : ''), trip: t.title });
        }
      });
      (t.days || []).forEach(function (day) {
        (day.activities || []).forEach(function (a) {
          if (!a.reminder || !a.reminder.date) return;
          const d = U.parseISO(a.reminder.date);
          if (!d) return;
          if (a.reminder.time) { const hm = a.reminder.time.split(':'); d.setHours(+hm[0], +hm[1] || 0, 0, 0); }
          if (d >= now && d <= horizon) {
            out.push({ title: a.title, when: U.fmtDate(a.reminder.date) + (a.reminder.time ? ' ' + U.fmtTime(a.reminder.time) : ''), trip: t.title });
          }
        });
      });
    });
    return out.sort(function (a, b) { return a.when < b.when ? -1 : 1; });
  };

  /* ---------------------------------------------------------------- wiring */
  APP.bindSettings = function () {
    const bg = U.byId('bg-input');
    if (bg) bg.addEventListener('change', function () {
      const f = bg.files && bg.files[0];
      if (!f) return;
      U.readImage(f, 1600, 0.68).then(function (data) {
        APP.prefs.bgImage = data;
        APP.savePrefs(); APP.applyTheme(); APP.renderView();
        APP.toast('Background photo set.', 'ok');
      }).catch(function (e) { APP.toast(e.message, 'err'); });
    });
    const op = U.byId('bg-opacity');
    if (op) op.addEventListener('input', function () {
      APP.prefs.bgOpacity = +op.value / 100;
      U.byId('bg-op-val').textContent = op.value + '%';
      APP.savePrefs(); APP.applyTheme();
    });
    const bl = U.byId('bg-blur');
    if (bl) bl.addEventListener('input', function () {
      APP.prefs.bgBlur = +bl.value;
      U.byId('bg-blur-val').textContent = bl.value + 'px';
      APP.savePrefs(); APP.applyTheme();
    });
    const pos = U.byId('bg-pos');
    if (pos) pos.addEventListener('change', function () {
      APP.prefs.bgPos = pos.value; APP.savePrefs(); APP.applyTheme();
    });
    // live colour preview
    ['c-accent', 'c-accent2', 'c-bg', 'c-surface', 'c-text'].forEach(function (id) {
      const el = U.byId(id);
      if (!el) return;
      el.addEventListener('input', function () {
        const root = document.documentElement.style;
        if (id === 'c-accent') {
          root.setProperty('--accent', el.value);
          root.setProperty('--accent-soft', APP.hexA(el.value, APP.resolvedMode() === 'dark' ? 0.2 : 0.12));
        }
        if (id === 'c-accent2') root.setProperty('--accent-2', el.value);
        if (id === 'c-bg') root.setProperty('--bg', el.value);
        if (id === 'c-surface') { root.setProperty('--panel', el.value); root.setProperty('--panel-2', APP.shade(el.value, -3)); }
        if (id === 'c-text') root.setProperty('--text', el.value);
      });
    });
    const inst = U.byId('install-state');
    if (inst) {
      inst.textContent = APP.installPrompt ? 'This app can be installed on this device.'
        : (location.protocol === 'file:' ? 'Opened from a file — install needs http(s).' : 'Installation is available from your browser menu.');
    }
  };
})();
