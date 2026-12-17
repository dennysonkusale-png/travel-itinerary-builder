/* =====================================================================
   Import / Export Centre
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, IO = APP.IO;

  const S = (APP.ioState = APP.ioState || {
    tab: 'export',
    scope: 'all',
    tripIds: [],
    dayIds: [],
    modules: {},
    format: 'pdf',
    password: '',
    options: {
      cover: true, coverImage: true, pageSize: 'A4', orientation: 'portrait',
      pageNumbers: true, headerText: '', footerText: '', layout: 'detailed',
      include: { travellers: true, expenses: true, photos: true, maps: true, notes: true, attachments: true, shopping: true, packing: true, transport: true, stays: true, meals: true }
    }
  });
  if (!S.tripIds.length && APP.prefs.activeTripId) S.tripIds = [APP.prefs.activeTripId];
  IO.MODULES.forEach(function (m) { if (S.modules[m.id] === undefined) S.modules[m.id] = true; });

  function sel() {
    const modules = {};
    IO.MODULES.forEach(function (m) { modules[m.id] = S.modules[m.id] !== false; });
    return IO.selection({ scope: S.scope, tripIds: S.tripIds, tripId: APP.prefs.activeTripId, dayIds: S.dayIds, modules: modules });
  }
  APP.ioSelection = sel;

  function countChips(selObj) {
    const c = IO.counts(selObj);
    const items = [
      [c.trips, 'trip'], [c.days, 'day'], [c.activities, 'activity'], [c.travellers, 'traveller'],
      [c.expenses, 'expense'], [c.meals, 'meal'], [c.shopping, 'shopping item'], [c.packing, 'packing item'],
      [c.transport, 'booking'], [c.stays, 'stay'], [c.documents, 'document'], [c.notes, 'note'], [c.photos, 'photo']
    ];
    return '<div class="row" style="gap:6px">' + items.filter(function (x) { return x[0]; }).map(function (x) {
      return '<span class="chip">' + x[0] + ' ' + x[1] + (x[0] === 1 ? '' : 's') + '</span>';
    }).join('') + '</div>';
  }

  APP.views.io = function () {
    const s = sel();
    const tab = S.tab;
    let html = '<div class="card" style="margin-bottom:16px"><div class="row" style="gap:12px">' +
      '<div style="flex:1 1 240px;min-width:0"><h2>Import / Export Centre</h2>' +
      '<div class="small muted">Move your trips between devices, build reports, and keep a lossless backup.</div></div>' +
      '<div class="row" style="gap:6px">' +
        '<button class="btn" data-act="io-quick-backup">' + APP.ico('download') + ' Full backup</button>' +
        '<button class="btn btn-primary" data-act="io-restore-pick">' + APP.ico('upload') + ' Restore backup</button>' +
      '</div></div>' +
      '<div class="tabs" style="margin-top:12px">' +
        [['export', 'Export'], ['import', 'Import'], ['backups', 'Backups']].map(function (t) {
          return '<button type="button" data-act="io-tab" data-tab="' + t[0] + '" class="' + (tab === t[0] ? 'active' : '') + '">' + t[1] + '</button>';
        }).join('') +
      '</div></div>';

    if (tab === 'export') html += exportTab(s);
    else if (tab === 'import') html += importTab();
    else html += backupsTab();
    return html;
  };

  /* --------------------------------------------------------------- export */
  function exportTab(s) {
    if (!S.formatPicked && APP.AUTH && APP.AUTH.user && APP.AUTH.user.defaultFormat) {
      const pref = IO.FORMATS.find(function (f) { return f.id === APP.AUTH.user.defaultFormat; });
      if (pref) S.format = pref.id;
    }
    const fmt = IO.FORMATS.find(function (f) { return f.id === S.format; }) || IO.FORMATS[0];
    const isReport = ['pdf', 'html', 'docx', 'pptx'].indexOf(fmt.id) !== -1;
    const isBackup = fmt.id === 'zip';
    let html = '<div class="split"><div class="stack">';

    // scope
    html += '<div class="card"><div class="card-head"><h2>1 · What to export</h2></div>' +
      '<div class="row" style="gap:6px;margin-bottom:12px">' +
        [['all', 'Entire application'], ['trips', 'Selected trips'], ['trip', 'Current trip'], ['days', 'Selected days']].map(function (o) {
          return '<button type="button" class="btn btn-sm ' + (S.scope === o[0] ? 'btn-primary' : '') + '" data-act="io-scope" data-scope="' + o[0] + '">' + o[1] + '</button>';
        }).join('') +
      '</div>';

    if (S.scope === 'trips') {
      html += '<div class="item-list" style="max-height:220px;overflow-y:auto">' + (APP.trips.length ? APP.trips.map(function (t) {
        const on = S.tripIds.indexOf(t.id) !== -1;
        return '<label class="item" style="cursor:pointer"><input type="checkbox" data-io-trip="' + U.attr(t.id) + '"' + (on ? ' checked' : '') + ' style="width:17px;height:17px;accent-color:var(--accent)">' +
          '<span class="body"><strong>' + U.esc(t.title) + '</strong><span class="meta"><span>' + U.esc(U.rangeLabel(t.departDate, t.returnDate)) + '</span></span></span></label>';
      }).join('') : '<p class="small muted">No trips yet.</p>') + '</div>' +
        '<div class="row" style="gap:6px;margin-top:8px"><button class="btn btn-sm" data-act="io-trips-all">Select all</button>' +
        '<button class="btn btn-sm" data-act="io-trips-none">Clear</button></div>';
    } else if (S.scope === 'trip') {
      const t = APP.activeTrip();
      html += t ? '<p class="small">Exporting <strong>' + U.esc(t.title) + '</strong> (' + U.esc(U.rangeLabel(t.departDate, t.returnDate)) + ')</p>'
        : '<p class="small muted">No current trip selected — pick one in the top bar.</p>';
    } else if (S.scope === 'days') {
      const t = APP.activeTrip();
      html += t ? '<p class="small">' + S.dayIds.length + ' day(s) selected from <strong>' + U.esc(t.title) + '</strong></p>' +
        '<button class="btn btn-sm" data-act="io-pick-days">' + APP.ico('days') + ' Choose days & activities</button>'
        : '<p class="small muted">No current trip selected.</p>';
    } else {
      html += '<p class="small muted">Everything in this browser: ' + APP.trips.length + ' trip(s).</p>';
    }

    html += '<div class="divider"></div><div class="small muted" style="margin-bottom:6px">Modules to include</div>' +
      '<div class="row" style="gap:6px;margin-bottom:8px">' +
        '<button class="btn btn-sm" data-act="io-mods-all">Select all</button>' +
        '<button class="btn btn-sm" data-act="io-mods-none">Clear</button></div>' +
      '<div class="form-grid" style="gap:4px">' + IO.MODULES.map(function (m) {
        return '<label class="checkline" style="padding:4px 0"><input type="checkbox" data-io-mod="' + m.id + '"' + (S.modules[m.id] !== false ? ' checked' : '') + '> ' + U.esc(m.label) + '</label>';
      }).join('') + '</div>';
    html += '<div class="divider"></div>' + countChips(s) + '</div>';

    // formats
    html += '<div class="card"><div class="card-head"><h2>2 · Format</h2></div>';
    ['Report', 'Data', 'Calendar'].forEach(function (g) {
      html += '<div class="small muted" style="margin:6px 0 4px">' + g + '</div><div class="row" style="gap:6px;margin-bottom:8px">' +
        IO.FORMATS.filter(function (f) { return f.group === g; }).map(function (f) {
          return '<button type="button" class="btn btn-sm ' + (S.format === f.id ? 'btn-primary' : '') + '" data-act="io-format" data-fmt="' + f.id + '">' + U.esc(f.label) + '</button>';
        }).join('') + '</div>';
    });
    if (APP.AUTH && APP.AUTH.user && APP.AUTH.user.defaultFormat) {
      const df = IO.FORMATS.find(function (f) { return f.id === APP.AUTH.user.defaultFormat; });
      if (df) html += '<p class="tiny muted" style="margin-top:6px">Your account default is <strong>' + U.esc(df.label) + '</strong> — change it under the account button → Account &amp; export settings.</p>';
    }
    html += '<p class="tiny muted" style="margin-top:6px">JSON is the canonical, lossless format. CSV and XLSX are tabular views and cannot hold every relationship. PDF, DOCX and PPTX are presentation formats, not backups.</p></div>';
    html += '</div>';

    // right column: options + action
    html += '<div class="stack">';
    if (isReport) {
      html += '<div class="card"><div class="card-head"><h2>Report options</h2></div><div class="form-grid">' +
        '<div class="field"><label for="io-page">Page size</label><select id="io-page">' +
          ['A4', 'Letter'].map(function (v) { return '<option value="' + v + '"' + (S.options.pageSize === v ? ' selected' : '') + '>' + v + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label for="io-orient">Orientation</label><select id="io-orient">' +
          [['portrait', 'Portrait'], ['landscape', 'Landscape']].map(function (v) { return '<option value="' + v[0] + '"' + (S.options.orientation === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label for="io-layout">Layout</label><select id="io-layout">' +
          [['detailed', 'Detailed'], ['compact', 'Compact']].map(function (v) { return '<option value="' + v[0] + '"' + (S.options.layout === v[0] ? ' selected' : '') + '>' + v[1] + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label for="io-header">Header text (optional)</label><input type="text" id="io-header" value="' + U.attr(S.options.headerText) + '" placeholder="Family holiday 2027"></div>' +
        '<div class="field" style="grid-column:1/-1"><label for="io-footer">Footer text (optional)</label><input type="text" id="io-footer" value="' + U.attr(S.options.footerText) + '" placeholder="Prepared by Denny"></div>' +
      '</div>' +
      '<div class="form-grid" style="margin-top:10px">' +
        '<label class="checkline"><input type="checkbox" id="io-cover"' + (S.options.cover ? ' checked' : '') + '> Cover page</label>' +
        '<label class="checkline"><input type="checkbox" id="io-coverimg"' + (S.options.coverImage ? ' checked' : '') + '> Cover photo</label>' +
        '<label class="checkline"><input type="checkbox" id="io-pagenums"' + (S.options.pageNumbers ? ' checked' : '') + '> Page numbers</label>' +
      '</div>' +
      '<div class="small muted" style="margin:10px 0 4px">Include</div><div class="form-grid" style="gap:2px">' +
        Object.keys(S.options.include).map(function (k) {
          return '<label class="checkline" style="padding:3px 0"><input type="checkbox" data-io-inc="' + k + '"' + (S.options.include[k] ? ' checked' : '') + '> ' + k.charAt(0).toUpperCase() + k.slice(1) + '</label>';
        }).join('') +
      '</div></div>';
    }
    if (isBackup) {
      html += '<div class="card"><div class="card-head"><h2>Backup options</h2></div>' +
        '<p class="small muted">Creates a ZIP package with manifest.json, trips.json, attachments/ and README.txt. Checksums are recorded so the package can be validated before restoring.</p>' +
        '<div class="field"><label for="io-pass">Password (optional)</label><input type="password" id="io-pass" placeholder="Leave empty for an unencrypted backup" autocomplete="new-password">' +
        '<span class="hint">AES-256-GCM with PBKDF2-HMAC-SHA256 (210,000 iterations). The password is never stored — if you lose it, the backup cannot be opened.</span></div>' +
        '</div>';
    }
    const me = APP.AUTH && APP.AUTH.user;
    const canEmail = !!me;
    html += '<div class="card"><div class="card-head"><h2>3 · Export</h2></div>' +
      (canEmail ? '<label class="checkline" style="margin-bottom:8px"><input type="checkbox" id="io-email"' + (me.emailOnExport ? ' checked' : '') + '> Email me a copy</label>' +
        '<p class="tiny muted" style="margin:-2px 0 10px">Sends to <strong>' + U.esc(me.email) + '</strong>' +
        (APP.AUTH.mode === 'server' ? ' through your server.' : ' — without a server the app opens your share sheet, or downloads the file and opens a draft you attach it to.') + '</p>' : '') +
      '<button class="btn btn-primary btn-block" data-act="io-export" data-fmt="' + fmt.id + '">' + APP.ico('download') + ' Export ' + U.esc(fmt.label) + '</button>' +
      '<p class="tiny muted" style="margin-top:8px">' + (APP.prefs.lastExport ? 'Last export: ' + U.esc(APP.prefs.lastExport.name) + ' · ' + U.esc(new Date(APP.prefs.lastExport.at).toLocaleString('en-IN')) : 'No export created yet in this browser.') + '</p>' +
      '<div id="io-status" class="small" style="margin-top:6px"></div></div>';
    html += '</div></div>';
    return html;
  }

  /* --------------------------------------------------------------- import */
  function importTab() {
    const imp = APP.importState;
    let html = '<div class="split"><div class="stack">';
    html += '<div class="card"><div class="card-head"><h2>Import a file</h2></div>' +
      '<p class="small muted">Supported: <strong>JSON</strong> (canonical), <strong>ZIP backup</strong> (plain or encrypted), <strong>XML</strong>, <strong>CSV</strong>, <strong>XLSX</strong>, <strong>ICS</strong>, and document sources <strong>DOCX</strong>, <strong>PPTX</strong>, <strong>ODT</strong>, <strong>HTML</strong> for review.</p>' +
      (window.TIBAndroid ? '<div class="banner" style="margin-bottom:10px">' + APP.ico('info') +
        '<div>On the phone: tap <strong>Choose file</strong> and pick your backup from <strong>Downloads</strong>. You can also open a .json or .zip backup from the Files app and choose <em>Travel Planner</em> — it lands on this screen.</div></div>' : '') +
      '<div class="row" style="gap:8px"><span class="btn filebtn btn-primary">' + APP.ico('upload') + ' Choose file<input type="file" id="io-import-file" accept=".json,.zip,.xml,.csv,.xlsx,.ics,.docx,.pptx,.odt,.html,.txt"></span>' +
      '<button class="btn" data-act="io-import-clear">Clear</button></div>' +
      '<div class="banner warn" style="margin-top:12px">' + APP.ico('alert') +
      '<div>PDF import is not supported — reliable PDF text extraction needs a PDF engine this app does not bundle. PDF/DOCX/PPTX exports are presentation formats; the JSON and ZIP backups are the lossless ones.</div></div></div>';

    if (!imp) {
      html += '<div class="card"><div class="card-head"><h2>Nothing loaded yet</h2></div>' +
        APP.emptyState('file', 'Choose a file to preview', 'Nothing is written to your trips until you review the preview and confirm.', null) + '</div>';
    } else if (imp.loading) {
      html += '<div class="card"><div class="row" style="gap:10px">' + APP.ico('refresh') +
        '<div><strong>Reading “' + U.esc(imp.file && imp.file.name || 'file') + '”…</strong>' +
        '<div class="small muted">Detecting format, validating structure and checking for duplicates.</div></div></div></div>';
    } else if (imp.error) {
      html += '<div class="card"><div class="banner danger">' + APP.ico('alert') + '<div><strong>Import failed.</strong><br>' + U.esc(imp.error) + '</div></div>' +
        (imp.needsPassword ? '<div class="field" style="margin-top:12px"><label for="io-import-pass">Backup password</label><input type="password" id="io-import-pass" autocomplete="off"></div>' +
          '<button class="btn btn-primary btn-sm" style="margin-top:8px" data-act="io-import-retry">Unlock backup</button>' : '') + '</div>';
    } else if (imp.text) {
      html += documentImportCard(imp);
    } else {
      html += '<div class="card"><div class="card-head"><h2>Preview</h2><span class="chip">' + U.esc((imp.kind || 'file').toUpperCase()) + '</span></div>' +
        '<div class="table-wrap"><table class="data"><thead><tr><th>Trip</th><th>Dates</th><th>Days</th><th>Activities</th><th>Match</th></tr></thead><tbody>' +
        imp.rows.map(function (r) {
          return '<tr><td><strong>' + U.esc(r.trip.title) + '</strong></td>' +
            '<td class="nowrap">' + U.esc(U.rangeLabel(r.trip.departDate, r.trip.returnDate)) + '</td>' +
            '<td class="num">' + (r.trip.days || []).length + '</td>' +
            '<td class="num">' + (r.trip.days || []).reduce(function (a, d) { return a + (d.activities || []).length; }, 0) + '</td>' +
            '<td>' + (r.existing ? '<span class="chip warn">Exists · ' + U.esc(r.reason) + '</span>' : '<span class="chip ok">New</span>') + '</td></tr>';
        }).join('') + '</tbody></table></div>' +
        (imp.warnings && imp.warnings.length ? '<div class="banner warn" style="margin-top:10px">' + APP.ico('alert') + '<div>' + imp.warnings.map(U.esc).join('<br>') + '</div></div>' : '') +
        '<div class="field" style="margin-top:12px"><label for="io-policy">When a trip already exists</label>' +
          '<select id="io-policy">' +
            [['merge', 'Merge — add new records, keep existing ones'], ['replace', 'Replace — use the imported trip'], ['skip', 'Skip — leave mine untouched'], ['keep-both', 'Keep both — import as a copy']].map(function (o) {
              return '<option value="' + o[0] + '"' + ((imp.policy || 'merge') === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
            }).join('') + '</select></div>' +
        '<div class="row" style="gap:8px;margin-top:12px">' +
          '<button class="btn btn-primary" data-act="io-import-apply">' + APP.ico('check') + ' Import ' + imp.rows.length + ' trip(s)</button>' +
          '<button class="btn" data-act="io-import-clear">Cancel</button></div>' +
        '<p class="tiny muted" style="margin-top:8px">Nothing is changed until you press Import. A JSON backup of your current data is worth taking first.</p>' +
        '</div>';
    }
    html += '</div>';

    html += '<div class="card"><div class="card-head"><h2>Import rules</h2></div><div class="stack" style="gap:8px">' +
      '<div class="item"><span class="ico">' + APP.ico('checkSquare') + '</span><span class="body"><strong>Validate before writing</strong><span class="meta"><span>Files are parsed, checked against the schema and previewed first.</span></span></span></div>' +
      '<div class="item"><span class="ico">' + APP.ico('copy') + '</span><span class="body"><strong>Duplicates are never silent</strong><span class="meta"><span>Matching ids or title + dates are flagged; you choose merge, replace, skip or keep both.</span></span></span></div>' +
      '<div class="item"><span class="ico">' + APP.ico('alert') + '</span><span class="body"><strong>Lossy formats say so</strong><span class="meta"><span>CSV/XLSX lose nested data; DOCX/PPTX give text you review before it becomes activities.</span></span></span></div>' +
      '</div></div></div>';
    return html;
  }

  function documentImportCard(imp) {
    const lines = IO.parseTextLines(imp.text);
    const preview = imp.text.split(/\r?\n/).filter(function (l) { return l.trim(); }).slice(0, 24);
    return '<div class="card"><div class="card-head"><h2>Document preview</h2><span class="chip">' + U.esc((imp.kind || 'file').toUpperCase()) + '</span></div>' +
      '<p class="small muted">Text was extracted for review. ' + (lines.length ? '<strong>' + lines.filter(function (l) { return l.time; }).length + ' timed line(s)</strong> look like activities.' : 'No time-prefixed lines were detected.') + '</p>' +
      '<pre style="max-height:220px;overflow:auto;background:var(--panel-2);border:1px solid var(--line);border-radius:10px;padding:10px;font-size:.78rem;white-space:pre-wrap">' +
      U.esc(preview.join('\n')) + '</pre>' +
      '<div class="form-grid" style="margin-top:12px">' +
        '<div class="field"><label for="io-doc-trip">Add to trip</label><select id="io-doc-trip">' +
          APP.trips.map(function (t) { return '<option value="' + U.attr(t.id) + '"' + (t.id === APP.prefs.activeTripId ? ' selected' : '') + '>' + U.esc(t.title) + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label for="io-doc-date">Start date for undated lines</label><input type="date" id="io-doc-date" value="' + U.attr((APP.activeTrip() || {}).departDate || U.todayISO()) + '"></div>' +
      '</div>' +
      '<div class="row" style="gap:8px;margin-top:12px">' +
        '<button class="btn btn-primary" data-act="io-doc-create"' + (lines.filter(function (l) { return l.time; }).length ? '' : ' disabled') + '>' + APP.ico('plus') + ' Create activities from timed lines</button>' +
        '<button class="btn" data-act="io-import-clear">Cancel</button></div>' +
      '<p class="tiny muted" style="margin-top:8px">Only lines that begin with a time (for example “09:00 Acropolis Museum”) become activities; everything else stays in the preview so nothing is invented.</p></div>';
  }

  /* -------------------------------------------------------------- backups */
  function backupsTab() {
    const last = APP.prefs.lastBackup;
    let html = '<div class="split"><div class="stack">';
    html += '<div class="card"><div class="card-head"><h2>Create a backup</h2></div>' +
      '<p class="small muted">A ZIP package with <code>manifest.json</code>, <code>trips.json</code>, <code>attachments/</code> and <code>README.txt</code>. Attachments are stored as real files and referenced by relative path, so the package stays portable.</p>' +
      '<div class="field"><label for="io-backup-pass">Password (optional)</label><input type="password" id="io-backup-pass" placeholder="Encrypt with a password" autocomplete="new-password">' +
      '<span class="hint">AES-256-GCM · PBKDF2-HMAC-SHA256 · 210,000 iterations. Not stored anywhere — losing it means losing the backup.</span></div>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn btn-primary" data-act="io-backup-full">' + APP.ico('download') + ' Back up everything</button>' +
        '<button class="btn" data-act="io-backup-trip">' + APP.ico('suitcase') + ' Back up current trip</button></div>' +
      (last ? '<p class="tiny muted" style="margin-top:10px">Last backup: ' + U.esc(last.name) + ' · ' + U.esc(new Date(last.at).toLocaleString('en-IN')) + '</p>' : '') +
      '</div>';
    html += '<div class="card"><div class="card-head"><h2>Restore</h2></div>' +
      '<p class="small muted">Select a .zip backup. The package is validated (manifest, schema version, SHA-256 checksums) and previewed before anything changes.</p>' +
      '<span class="btn filebtn">' + APP.ico('upload') + ' Choose backup file<input type="file" id="io-restore-file" accept=".zip,.json"></span>' +
      '<div class="field" style="margin-top:10px"><label for="io-restore-pass">Password (only if the backup is encrypted)</label><input type="password" id="io-restore-pass" autocomplete="off"></div>' +
      '<button class="btn btn-sm" style="margin-top:8px" data-act="io-validate">Validate package only</button>' +
      '</div>';
    html += '</div><div class="card"><div class="card-head"><h2>What a backup contains</h2></div>' +
      '<div class="stack" style="gap:6px">' +
        '<div class="item"><span class="ico">' + APP.ico('file') + '</span><span class="body"><strong>manifest.json</strong><span class="meta"><span>app + schema version, backup date, counts, checksums, encryption parameters</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('days') + '</span><span class="body"><strong>trips.json</strong><span class="meta"><span>canonical trip data — the same JSON the app imports</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('image') + '</span><span class="body"><strong>attachments/</strong><span class="meta"><span>photos, receipts, tickets and documents referenced by relative path</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('info') + '</span><span class="body"><strong>README.txt</strong><span class="meta"><span>restore instructions and format notes</span></span></span></div>' +
      '</div>' +
      '<div class="banner" style="margin-top:12px">' + APP.ico('info') + '<div>Data in this browser is <strong>not encrypted</strong> by IndexedDB or localStorage. Use an encrypted backup if you store passport scans or other sensitive documents.</div></div>' +
      '</div></div>';
    return html;
  }

  /* -------------------------------------------------------------- actions */
  APP.actions['io-tab'] = function (el) { S.tab = el.dataset.tab; APP.renderView(); };
  APP.actions['io-scope'] = function (el) {
    S.scope = el.dataset.scope;
    if (S.scope === 'trips' && !S.tripIds.length && APP.prefs.activeTripId) S.tripIds = [APP.prefs.activeTripId];
    APP.renderView();
  };
  APP.actions['io-format'] = function (el) { S.format = el.dataset.fmt; S.formatPicked = true; APP.renderView(); };
  APP.actions['io-trips-all'] = function () { S.tripIds = APP.trips.map(function (t) { return t.id; }); APP.renderView(); };
  APP.actions['io-trips-none'] = function () { S.tripIds = []; APP.renderView(); };
  APP.actions['io-mods-all'] = function () { IO.MODULES.forEach(function (m) { S.modules[m.id] = true; }); APP.renderView(); };
  APP.actions['io-mods-none'] = function () { IO.MODULES.forEach(function (m) { S.modules[m.id] = false; }); APP.renderView(); };
  APP.actions['io-pick-days'] = function () {
    const t = APP.activeTrip();
    if (!t) return;
    APP.openModal({
      title: 'Choose days to export',
      body: '<p class="small muted">Only these days (with their activities) will be included.</p><div class="item-list" style="max-height:50vh;overflow:auto">' +
        (t.days || []).map(function (d, i) {
          return '<label class="item" style="cursor:pointer"><input type="checkbox" data-day="' + U.attr(d.id) + '"' + (S.dayIds.indexOf(d.id) !== -1 ? ' checked' : '') + ' style="width:17px;height:17px;accent-color:var(--accent)">' +
            '<span class="body"><strong>Day ' + (i + 1) + ' · ' + U.fmtDate(d.date) + '</strong><span class="meta"><span>' + (d.activities || []).length + ' activities</span></span></span></label>';
        }).join('') + '</div>',
      footer: '<button class="btn" data-close type="button">Cancel</button><button class="btn btn-primary" data-save type="button">Use these days</button>',
      onMount: function (modal, close) {
        modal.querySelector('[data-save]').addEventListener('click', function () {
          S.dayIds = Array.prototype.slice.call(modal.querySelectorAll('[data-day]:checked')).map(function (i) { return i.dataset.day; });
          close();
          APP.renderView();
        });
      }
    });
  };

  function readOptions() {
    const o = S.options;
    const byId = function (id) { return U.byId(id); };
    if (byId('io-page')) o.pageSize = byId('io-page').value;
    if (byId('io-orient')) o.orientation = byId('io-orient').value;
    if (byId('io-layout')) o.layout = byId('io-layout').value;
    if (byId('io-header')) o.headerText = byId('io-header').value.trim();
    if (byId('io-footer')) o.footerText = byId('io-footer').value.trim();
    if (byId('io-cover')) o.cover = byId('io-cover').checked;
    if (byId('io-coverimg')) o.coverImage = byId('io-coverimg').checked;
    if (byId('io-pagenums')) o.pageNumbers = byId('io-pagenums').checked;
    return o;
  }

  APP.actions['io-export'] = async function (el) {
    const fmt = el.dataset.fmt;
    const status = U.byId('io-status');
    const setStatus = function (txt, kind) {
      if (status) status.innerHTML = '<span class="chip ' + (kind || '') + '">' + U.esc(txt) + '</span>';
    };
    const s = sel();
    if (!s.trips.length) return APP.toast('Nothing selected to export.', 'err');
    if (S.scope === 'days' && !S.dayIds.length) return APP.toast('Choose at least one day first.', 'err');
    const opts = readOptions();
    opts.password = (U.byId('io-pass') || {}).value || '';
    if (fmt === 'zip' && opts.password && opts.password.length < 8) {
      return APP.toast('Use at least 8 characters for the backup password.', 'err');
    }
    const emailBox = U.byId('io-email');
    const wantEmail = !!(emailBox && emailBox.checked);
    el.disabled = true;
    setStatus('Preparing…');
    try {
      const out = await IO.export(fmt, s, opts);
      let name = out.filename;
      const nativeSaver = !!(window.TIBAndroid && window.TIBAndroid.saveFile);
      if (out.doc) {
        if (wantEmail || nativeSaver) {
          out.data = new Uint8Array(out.doc.output('arraybuffer'));
        } else {
          out.doc.save(out.filename);
          APP.prefs.lastExport = { name: out.filename, at: new Date().toISOString() };
          APP.savePrefs();
        }
      }
      if (wantEmail) {
        setStatus('Sending email…');
        const res = await APP.emailExport({ data: out.data, filename: out.filename, mime: out.mime });
        setStatus(res.message, res.via === 'email' ? 'ok' : 'warn');
        APP.toast(res.message, res.via === 'email' ? 'ok' : '', 6000);
      } else if (!out.doc) {
        IO.download(out.data, out.filename, out.mime);
      }
      if (!wantEmail) setStatus('Exported ' + name, 'ok');
      if (!wantEmail) APP.toast('Exported ' + name, 'ok', 4000);
      if (fmt === 'zip') {
        APP.prefs.lastBackup = { name: name, at: new Date().toISOString() };
        APP.savePrefs();
      }
      APP.renderView();
    } catch (e) {
      console.error(e);
      setStatus('Export failed', 'danger');
      APP.toast('Export failed: ' + e.message, 'err', 6000);
    } finally {
      el.disabled = false;
    }
  };

  /* --------------------------------------------------------------- import */
  APP.actions['io-import-clear'] = function () { APP.importState = null; APP.renderView(); };
  APP.actions['io-import-retry'] = async function () {
    const pass = (U.byId('io-import-pass') || {}).value || '';
    if (!pass) return APP.toast('Enter the backup password.', 'err');
    const file = APP.importState && APP.importState.file;
    if (!file) return;
    await loadImport(file, pass);
  };
  APP.actions['io-import-apply'] = async function () {
    // the free plan caps how many itineraries an account can hold
    const st = APP.importState;
    if (st && st.trips && APP.plan && !APP.isPro()) {
      const existing = (APP.trips || []).map(function (t) { return t.id; });
      const incomingNew = st.trips.filter(function (t) { return existing.indexOf(t.id) === -1; }).length;
      const remaining = APP.planRemaining();
      if (incomingNew > remaining) {
        return APP.toast('This import would add ' + incomingNew + ' itineraries but your free plan has room for ' +
          remaining + '. Upgrade to Pro, or import fewer trips.', 'err', 8000);
      }
    }
    const imp = APP.importState;
    if (!imp || !imp.rows) return;
    const policyEl = U.byId('io-policy');
    const policy = policyEl ? policyEl.value : 'merge';
    const ok = await APP.confirm({
      title: 'Import ' + imp.rows.length + ' trip(s)?',
      message: 'Policy: ' + policy + '. Trips you already have may be updated.',
      detail: 'Take a JSON backup first if you are unsure.',
      confirmLabel: 'Import now'
    });
    if (!ok) return;
    try {
      const summary = await IO.applyImport(imp.rows.map(function (r) { return r.trip; }), policy);
      APP.importState = null;
      APP.renderView();
      APP.renderTripSwitch();
      APP.toast('Import complete: ' + summary.added + ' added, ' + summary.merged + ' merged, ' +
        summary.replaced + ' replaced, ' + summary.copied + ' copied, ' + summary.skipped + ' skipped.', 'ok', 7000);
    } catch (e) {
      console.error(e);
      APP.toast('Import failed: ' + e.message, 'err', 6000);
    }
  };
  APP.actions['io-doc-create'] = async function () {
    const imp = APP.importState;
    if (!imp || !imp.text) return;
    const tripId = (U.byId('io-doc-trip') || {}).value;
    const startDate = (U.byId('io-doc-date') || {}).value || U.todayISO();
    const t = APP.trip(tripId);
    if (!t) return APP.toast('Pick a trip first.', 'err');
    const lines = IO.parseTextLines(imp.text).filter(function (l) { return l.time; });
    if (!lines.length) return APP.toast('No timed lines found.', 'err');
    const ok = await APP.confirm({
      title: 'Create ' + lines.length + ' activit' + (lines.length === 1 ? 'y' : 'ies') + '?',
      message: 'They will be added to “' + t.title + '” on ' + U.fmtDate(startDate) + '.',
      confirmLabel: 'Create activities'
    });
    if (!ok) return;
    let day = (t.days || []).find(function (d) { return d.date === startDate; });
    if (!day) {
      day = { id: U.uid('day'), date: startDate, title: '', location: '', photo: '', notes: '', activities: [] };
      t.days = (t.days || []).concat([day]);
      t.days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
    }
    lines.forEach(function (l) {
      day.activities.push({
        id: U.uid('act'), title: l.title, category: 'other', description: 'Imported from ' + (imp.kind || 'file').toUpperCase(),
        duration: '', location: '', address: '', lat: '', lng: '', mapLink: '',
        startDate: startDate, startTime: l.time, endDate: startDate, endTime: '',
        estCost: '', actCost: '', currency: t.currency, booking: '', contact: '', photo: '', notes: '',
        done: false, fav: false, paymentStatus: 'Unpaid', priority: 'Medium', assigned: [], attachments: []
      });
    });
    await APP.saveTrip(t);
    APP.importState = null;
    APP.prefs.activeTripId = t.id;
    APP.savePrefs();
    APP.setRoute('itinerary');
    APP.toast(lines.length + ' activit' + (lines.length === 1 ? 'y' : 'ies') + ' added to ' + U.fmtShort(startDate) + '.', 'ok');
  };

  async function loadImport(file, password) {
    APP.importState = { loading: true, file: file };
    APP.renderView();
    try {
      const parsed = await IO.parseImportFile(file, password);
      if (parsed.trips) {
        const rows = IO.findDuplicates(parsed.trips);
        APP.importState = {
          file: file, kind: parsed.kind, rows: rows, warnings: parsed.warnings || [],
          manifest: parsed.manifest || null, policy: 'merge'
        };
      } else {
        APP.importState = { file: file, kind: parsed.kind, text: parsed.text };
      }
    } catch (e) {
      APP.importState = { file: file, error: e.message, needsPassword: !!e.needsPassword };
    }
    APP.renderView();
  }
  APP.loadImportFile = loadImport;

  /* -------------------------------------------------------------- backups */
  APP.actions['io-quick-backup'] = async function () {
    const s = IO.selection({ scope: 'all', modules: {} });
    try {
      APP.toast('Building backup…');
      const name = await IO.runExport('zip', s, { password: '' });
      APP.prefs.lastBackup = { name: name, at: new Date().toISOString() };
      APP.savePrefs();
      APP.toast('Backup downloaded: ' + name, 'ok', 5000);
      APP.renderView();
    } catch (e) {
      APP.toast('Backup failed: ' + e.message, 'err', 6000);
    }
  };
  APP.actions['io-backup-full'] = async function () {
    const pass = (U.byId('io-backup-pass') || {}).value || '';
    if (pass && pass.length < 8) return APP.toast('Use at least 8 characters for the password.', 'err');
    const s = IO.selection({ scope: 'all', modules: {} });
    try {
      APP.toast('Building backup…');
      const name = await IO.runExport('zip', s, { password: pass });
      APP.prefs.lastBackup = { name: name, at: new Date().toISOString(), encrypted: !!pass };
      APP.savePrefs();
      APP.toast('Backup downloaded: ' + name, 'ok', 5000);
      APP.renderView();
    } catch (e) { APP.toast('Backup failed: ' + e.message, 'err', 6000); }
  };
  APP.actions['io-backup-trip'] = async function () {
    const t = APP.activeTrip();
    if (!t) return APP.toast('No current trip.', 'err');
    const pass = (U.byId('io-backup-pass') || {}).value || '';
    if (pass && pass.length < 8) return APP.toast('Use at least 8 characters for the password.', 'err');
    const s = IO.selection({ scope: 'trip', tripId: t.id, modules: {} });
    try {
      const name = await IO.runExport('zip', s, { password: pass });
      APP.prefs.lastBackup = { name: name, at: new Date().toISOString(), encrypted: !!pass };
      APP.savePrefs();
      APP.toast('Trip backup downloaded: ' + name, 'ok', 5000);
      APP.renderView();
    } catch (e) { APP.toast('Backup failed: ' + e.message, 'err', 6000); }
  };
  APP.actions['io-restore-pick'] = function () {
    S.tab = 'backups';
    APP.renderView();
    setTimeout(function () {
      const inp = U.byId('io-restore-file');
      if (inp) inp.click();
    }, 120);
  };
  APP.actions['io-validate'] = async function () {
    const inp = U.byId('io-restore-file');
    if (!inp || !inp.files || !inp.files[0]) return APP.toast('Choose a backup file first.', 'err');
    const pass = (U.byId('io-restore-pass') || {}).value || '';
    try {
      const bytes = new Uint8Array(await inp.files[0].arrayBuffer());
      const res = await IO.openBackup(bytes, pass);
      APP.openModal({
        title: 'Package is valid',
        size: 'narrow',
        body: '<dl class="kv">' +
          '<dt>App version</dt><dd>' + U.esc(res.manifest.app_version) + '</dd>' +
          '<dt>Schema</dt><dd>v' + U.esc(res.manifest.schema_version) + ' (this app: v' + APP.SCHEMA + ')</dd>' +
          '<dt>Created</dt><dd>' + U.esc(new Date(res.manifest.backup_date).toLocaleString('en-IN')) + '</dd>' +
          '<dt>Encrypted</dt><dd>' + (res.manifest.encrypted ? 'Yes · ' + U.esc(res.manifest.encryption.algo) : 'No') + '</dd>' +
          '<dt>Trips</dt><dd>' + res.counts.trips + '</dd>' +
          '<dt>Days</dt><dd>' + res.counts.days + '</dd>' +
          '<dt>Activities</dt><dd>' + res.counts.activities + '</dd>' +
          '<dt>Attachments</dt><dd>' + res.counts.attachments + '</dd>' +
          '</dl>' + (res.warnings.length ? '<div class="banner warn" style="margin-top:10px">' + APP.ico('alert') + '<div>' + res.warnings.map(U.esc).join('<br>') + '</div></div>' : ''),
        footer: '<button class="btn btn-primary" data-close type="button">Close</button>'
      });
    } catch (e) {
      APP.toast('Validation failed: ' + e.message, 'err', 6000);
    }
  };

  /* ---------------------------------------------------------------- wiring */
  APP.bindIO = function () {
    const impFile = U.byId('io-import-file');
    if (impFile) impFile.addEventListener('change', function () {
      const f = impFile.files && impFile.files[0];
      if (f) loadImport(f, '');
    });
    const restore = U.byId('io-restore-file');
    if (restore) restore.addEventListener('change', async function () {
      const f = restore.files && restore.files[0];
      if (!f) return;
      const pass = (U.byId('io-restore-pass') || {}).value || '';
      S.tab = 'import';
      await loadImport(f, pass);
    });
    document.querySelectorAll('[data-io-mod]').forEach(function (cb) {
      cb.addEventListener('change', function () { S.modules[cb.dataset.ioMod] = cb.checked; });
    });
    document.querySelectorAll('[data-io-trip]').forEach(function (cb) {
      cb.addEventListener('change', function () {
        const id = cb.dataset.ioTrip;
        if (cb.checked) { if (S.tripIds.indexOf(id) === -1) S.tripIds.push(id); }
        else S.tripIds = S.tripIds.filter(function (x) { return x !== id; });
      });
    });
    document.querySelectorAll('[data-io-inc]').forEach(function (cb) {
      cb.addEventListener('change', function () { S.options.include[cb.dataset.ioInc] = cb.checked; });
    });
  };
})();
