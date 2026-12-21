/* =====================================================================
   Photos are kept out of backups — and users are told so, up front
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  const IO = APP.IO;
  APP.actions = APP.actions || {};
  if (!IO || !IO.export) return;   // must load after io2.js

  /** Remove every photo from a trip clone; returns { trip, removed }. */
  APP.stripPhotos = function (trip) {
    const copy = U.clone(trip);
    let removed = 0;
    const drop = function (list) {
      (list || []).forEach(function (item) {
        if (!item) return;
        if (Array.isArray(item.photos) && item.photos.length) {
          removed += item.photos.length;      // the cover is already in the array
          item.photos = [];
        } else if (item.photo) {
          removed++;
        }
        item.photo = '';
      });
    };
    if (Array.isArray(copy.gallery)) { removed += copy.gallery.length; copy.gallery = []; }
    drop(copy.days);
    (copy.days || []).forEach(function (d) { drop(d.activities); });
    drop(copy.stays);
    drop(copy.meals);
    copy.photosOmitted = removed;
    return { trip: copy, removed: removed };
  };

  /** How much a backup saves by leaving the photos out. */
  APP.photoSpaceSaved = function (sel) {
    const trips = (sel && sel.trips) || [];
    const full = JSON.stringify(trips).length;
    const stripped = JSON.stringify(trips.map(function (t) { return APP.stripPhotos(t).trip; })).length;
    return { saved: Math.max(0, full - stripped), withPhotos: full, withoutPhotos: stripped };
  };

  /** How many photos this selection holds. */
  APP.countPhotos = function (sel) {
    let n = 0;
    (sel.trips || []).forEach(function (t) {
      n += (t.gallery || []).length;
      n += (t.days || []).filter(function (d) { return d.photo || (d.photos || []).length; }).length;
      n += APP.allActivities(t).filter(function (a) { return a.photo || (a.photos || []).length; }).length;
    });
    return n;
  };

  /** Collect the actual photo data URLs for a selection. */
  function collectPhotos(sel) {
    const out = [];
    (sel.trips || []).forEach(function (t) {
      const slug = U.safeFile(t.title || 'trip');
      (t.gallery || []).forEach(function (g, i) {
        out.push({ name: slug + '/' + String(i + 1).padStart(3, '0') + (g.caption ? '-' + U.safeFile(g.caption) : '') + '.jpg', src: g.src });
      });
      APP.allActivities(t).forEach(function (a) {
        const list = (a.photos && a.photos.length) ? a.photos : (a.photo ? [{ src: a.photo }] : []);
        list.forEach(function (p, i) {
          out.push({ name: slug + '/activities/' + U.safeFile(a.title || 'activity') + '-' + (i + 1) + '.jpg', src: p.src });
        });
      });
    });
    return out;
  }

  /** Download all photos as a ZIP of JPEG files (local storage / cloud upload). */
  APP.downloadPhotos = async function (sel) {
    const photos = collectPhotos(sel || IO.selection({ scope: 'all', modules: {} }));
    if (!photos.length) return APP.toast('There are no photos to download.', '', 4000);
    const files = [];
    let n = 0;
    for (const p of photos) {
      const comma = p.src.indexOf(',');
      if (comma < 0) continue;
      const meta = p.src.slice(5, comma);
      const b64 = p.src.slice(comma + 1);
      const bytes = meta.indexOf('base64') !== -1
        ? Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); })
        : new TextEncoder().encode(decodeURIComponent(b64));
      files.push({ name: p.name, data: bytes, store: true });
      n++;
      if (n % 10 === 0) await new Promise(function (r) { setTimeout(r, 0); });
    }
    const readme =
      'Your photos from Travel Itinerary Builder\n' +
      '=======================================\n\n' +
      n + ' photo(s), downloaded ' + new Date().toLocaleString('en-IN') + '.\n\n' +
      'Backups do not include photos, so keep this folder somewhere safe — your phone, an SD card,\n' +
      'or a cloud drive (Google Photos, Drive, iCloud, OneDrive).\n';
    files.push({ name: 'README.txt', data: readme, store: true });
    const bytes = await IO.zipWrite(files);
    IO.download(bytes, 'tib-photos-' + U.todayISO() + '.zip', 'application/zip');
    APP.toast(n + ' photo(s) downloaded as a ZIP.', 'ok', 5000);
  };

  /**
   * Shown before any backup is built. Explains that photos stay out of it and
   * offers to download them first.
   */
  APP.photoBackupNotice = function (sel) {
    const count = APP.countPhotos(sel);
    const space = APP.photoSpaceSaved(sel);
    return new Promise(function (resolve) {
      if (!count) return resolve(true);       // nothing to warn about
      let done = false;
      APP.openModal({
        title: 'Your backup will not include photos',
        size: 'narrow',
        body:
          '<div class="banner" style="margin-bottom:12px">' + APP.ico('image') +
            '<div><strong>' + count + ' photo' + (count === 1 ? '' : 's') + '</strong> stay on this device and are left out of the backup file.</div></div>' +
          '<p class="small">A backup contains your trips, days, activities, travellers, expenses, notes and documents — ' +
            'everything you typed. Photos are different: they are large files, so they are kept out to keep backups small and quick to restore.</p>' +
          '<p class="small"><strong>Where your photos live:</strong> in this browser or app on this device. To keep them safe, download them to your ' +
            'phone or upload them to your own cloud storage (Google Photos, Google Drive, iCloud, OneDrive).</p>' +
          '<div class="size-compare">' +
            '<div><span class="tiny muted">Backup without photos</span><strong>' + APP.fmtBytes(space.withoutPhotos) + '</strong></div>' +
            '<div><span class="tiny muted">Would be with photos</span><strong class="muted">' + APP.fmtBytes(space.withPhotos) + '</strong></div>' +
            '<div><span class="tiny muted">Space saved</span><strong class="ok-text">' + APP.fmtBytes(space.saved) + '</strong></div>' +
          '</div>' +
          '<p class="tiny muted" style="margin-bottom:0">Tip: download them now, then keep the backup and the photo folder together.</p>',
        footer:
          '<button class="btn" data-close type="button" data-cancel>Cancel</button>' +
          '<button class="btn" type="button" data-photos>' + APP.ico('download') + ' Download photos (' + count + ')</button>' +
          '<button class="btn btn-primary" type="button" data-go>Back up without photos</button>',
        onMount: function (modal, close) {
          modal.querySelector('[data-cancel]').addEventListener('click', function () {
            done = true; close(); resolve(false);
          });
          modal.querySelector('[data-go]').addEventListener('click', function () {
            done = true; close(); resolve(true);
          });
          modal.querySelector('[data-photos]').addEventListener('click', async function () {
            const btn = this;
            btn.disabled = true;
            btn.textContent = 'Preparing…';
            try { await APP.downloadPhotos(sel); } catch (e) { APP.toast(e.message, 'err', 6000); }
            btn.disabled = false;
            btn.innerHTML = APP.ico('check') + ' Photos downloaded';
          });
          const obs = new MutationObserver(function () {
            if (!document.body.contains(modal)) {
              obs.disconnect();
              if (!done) resolve(false);
            }
          });
          obs.observe(document.body, { childList: true, subtree: true });
        }
      });
    });
  };

  /* ------------------------------------------- strip photos from backups */
  const baseExport = IO.export;
  IO.export = async function (fmt, sel, opts) {
    // only data backups drop photos; reports and spreadsheets are not backups
    if (fmt !== 'zip' && fmt !== 'json' && fmt !== 'xml') return baseExport(fmt, sel, opts);
    let removed = 0;
    const stripped = {
      trips: sel.trips.map(function (t) {
        const r = APP.stripPhotos(t);
        removed += r.removed;
        return r.trip;
      }),
      modules: sel.modules,
      scope: sel.scope
    };
    const out = await baseExport(fmt, stripped, opts);
    out.photosOmitted = removed;
    out.filename = out.filename;   // unchanged
    if (removed) APP.prefs.lastBackupPhotosOmitted = removed;
    return out;
  };

  /* -------------------------------- tell people again on the export page */
  const baseView = APP.views.io;
  if (baseView) {
    APP.views.io = function () {
      let html = baseView();
      const sel = IO.selection({ scope: 'all', modules: {} });
      const n = APP.countPhotos(sel);
      if (n) {
        const banner =
          '<div class="card" style="margin-bottom:16px;border-color:color-mix(in srgb, var(--warn) 45%, var(--line))">' +
          '<div class="row" style="gap:10px"><span class="ico" style="flex:none">' + APP.ico('image') + '</span>' +
          '<div style="flex:1 1 260px"><strong>Backups leave photos out</strong>' +
          '<p class="small muted" style="margin:4px 0 0">You have ' + n + ' photo' + (n === 1 ? '' : 's') + ' in this selection. ' +
          'They stay on this device — download them or keep them in your cloud storage, because the backup file will not contain them. ' +
          'Leaving them out keeps the backup small: ' + APP.fmtBytes(APP.photoSpaceSaved(sel).withoutPhotos) + ' instead of ' +
          APP.fmtBytes(APP.photoSpaceSaved(sel).withPhotos) + '.</p></div>' +
          '<button class="btn" data-act="io-download-photos">' + APP.ico('download') + ' Download photos</button>' +
          '<button class="btn" data-act="io-full-archive" title="One large ZIP with the backup and every photo">' +
            APP.ico('archive') + ' Full copy with photos</button></div></div>';
        html = html.replace('<div class="card"', banner + '<div class="card"');
      }
      return html;
    };
  }

  APP.actions['io-download-photos'] = async function () {
    const s = IO.selection({ scope: 'all', modules: {} });
    try { await APP.downloadPhotos(s); } catch (e) { APP.toast(e.message, 'err', 6000); }
  };

  /* --------------------------- gate the two backup entry points on the notice */
  const baseQuick = APP.actions['io-quick-backup'];
  APP.actions['io-quick-backup'] = async function () {
    const s = IO.selection({ scope: 'all', modules: {} });
    const go = await APP.photoBackupNotice(s);
    if (!go) return;
    return baseQuick();
  };

  const baseFull = APP.actions['io-backup-full'];
  if (baseFull) {
    APP.actions['io-backup-full'] = async function () {
      const s = IO.selection({ scope: 'all', modules: {} });
      const go = await APP.photoBackupNotice(s);
      if (!go) return;
      return baseFull();
    };
  }

  const baseExportAction = APP.actions['io-export'];
  APP.actions['io-export'] = async function (el) {
    const fmt = el.dataset.fmt;
    if (fmt === 'zip' || fmt === 'json') {
      const s = IO.selection({ scope: 'all', modules: {} });
      const go = await APP.photoBackupNotice(s);
      if (!go) return;
    }
    return baseExportAction(el);
  };
})();

/* =====================================================================
   Full copy with photos, and a 30-day nudge to download them
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, IO = APP.IO;
  if (!IO || !IO.zipWrite) return;
  APP.actions = APP.actions || {};

  const REMIND_DAYS = 30;
  const SNOOZE_DAYS = 7;

  function daysSince(iso) {
    if (!iso) return Infinity;
    const then = new Date(iso).getTime();
    if (!isFinite(then)) return Infinity;
    return Math.floor((Date.now() - then) / 86400000);
  }

  APP.photoReminderDue = function () {
    const p = APP.prefs || {};
    if (p.photoReminderOff) return false;
    const trip = APP.activeTrip();
    const anyPhotos = (APP.trips || []).some(function (t) {
      return (t.gallery || []).length || APP.allActivities(t).some(function (a) { return a.photo || (a.photos || []).length; });
    });
    if (!anyPhotos) return false;
    if (p.photoReminderSnoozedAt && daysSince(p.photoReminderSnoozedAt) < SNOOZE_DAYS) return false;
    const last = p.lastPhotoDownload || null;
    return daysSince(last) >= REMIND_DAYS;
  };

  APP.photoReminderBanner = function () {
    if (!APP.photoReminderDue()) return '';
    const last = APP.prefs.lastPhotoDownload;
    const since = last ? 'You last downloaded them ' + daysSince(last) + ' days ago.' : 'You have not downloaded them yet.';
    return '<div class="card reminder-card" style="margin-bottom:16px">' +
      '<div class="row" style="gap:10px"><span class="ico" style="flex:none">' + APP.ico('image') + '</span>' +
      '<div style="flex:1 1 260px"><strong>Keep your photos safe</strong>' +
      '<p class="small muted" style="margin:4px 0 0">' + U.esc(since) + ' Backups leave photos out, so they live only on this device — ' +
      'download them, or upload them to your cloud storage.</p></div></div>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn btn-primary" data-act="photos-download-now">' + APP.ico('download') + ' Download photos</button>' +
        '<button class="btn" data-act="photos-remind-later">Remind me in ' + SNOOZE_DAYS + ' days</button>' +
        '<button class="btn btn-ghost" data-act="photos-remind-off">Do not remind me</button>' +
      '</div></div>';
  };

  APP.actions['photos-download-now'] = async function () {
    const s = IO.selection({ scope: 'all', modules: {} });
    try {
      await APP.downloadPhotos(s);
      APP.prefs.lastPhotoDownload = new Date().toISOString();
      APP.prefs.photoReminderSnoozedAt = null;
      APP.savePrefs();
      APP.renderView();
    } catch (e) { APP.toast(e.message, 'err', 6000); }
  };
  APP.actions['photos-remind-later'] = function () {
    APP.prefs.photoReminderSnoozedAt = new Date().toISOString();
    APP.savePrefs();
    APP.renderView();
    APP.toast('We will remind you again in ' + SNOOZE_DAYS + ' days.', 'ok');
  };
  APP.actions['photos-remind-off'] = function () {
    APP.prefs.photoReminderOff = true;
    APP.savePrefs();
    APP.renderView();
    APP.toast('Reminders off. You can turn them back on in Settings.', '', 4000);
  };
  APP.actions['photos-remind-on'] = function () {
    APP.prefs.photoReminderOff = false;
    APP.prefs.photoReminderSnoozedAt = null;
    APP.savePrefs();
    APP.renderView();
    APP.toast('Reminders on.', 'ok');
  };

  /** Show the banner in the gallery and on the dashboard. */
  const baseGallery = APP.views.gallery;
  APP.views.gallery = function () {
    let html = baseGallery();
    const banner = APP.photoReminderBanner();
    if (banner) html = html.replace('<div class="card"', banner + '<div class="card"');
    return html;
  };
  const baseDashboard = APP.views.dashboard;
  if (baseDashboard) {
    APP.views.dashboard = function () {
      let html = baseDashboard();
      const banner = APP.photoReminderBanner();
      if (banner) {
        const i = html.indexOf('<div class="split"');
        html = i >= 0 ? html.slice(0, i) + banner + html.slice(i) : banner + html;
      }
      return html;
    };
  }

  /* --------------------------------------------- full archive, photos inside */
  APP.downloadFullArchive = async function (sel) {
    sel = sel || IO.selection({ scope: 'all', modules: {} });
    const photos = [];
    (sel.trips || []).forEach(function (t) {
      const slug = U.safeFile(t.title || 'trip');
      (t.gallery || []).forEach(function (g, i) {
        photos.push({ tripId: t.id, file: 'photos/' + slug + '/' + String(i + 1).padStart(3, '0') + '.jpg',
          caption: g.caption || '', date: g.date || '', dayId: g.dayId || '', src: g.src });
      });
      APP.allActivities(t).forEach(function (a) {
        const list = (a.photos && a.photos.length) ? a.photos : (a.photo ? [{ src: a.photo }] : []);
        list.forEach(function (p, i) {
          photos.push({ tripId: t.id, activityId: a.id, file: 'photos/' + slug + '/activities/' + U.safeFile(a.title || 'activity') + '-' + (i + 1) + '.jpg',
            caption: p.caption || a.title || '', src: p.src });
        });
      });
    });

    const stripped = { trips: sel.trips.map(function (t) { return APP.stripPhotos(t).trip; }), modules: sel.modules, scope: sel.scope };
    const files = [];
    const index = [];
    for (const p of photos) {
      const comma = p.src.indexOf(',');
      if (comma < 0) continue;
      const meta = p.src.slice(5, comma);
      const b64 = p.src.slice(comma + 1);
      const bytes = meta.indexOf('base64') !== -1
        ? Uint8Array.from(atob(b64), function (c) { return c.charCodeAt(0); })
        : new TextEncoder().encode(decodeURIComponent(b64));
      files.push({ name: p.file, data: bytes, store: true });
      index.push({ tripId: p.tripId, activityId: p.activityId || null, dayId: p.dayId || null,
        caption: p.caption, date: p.date, file: p.file });
    }

    const manifest = {
      app: 'Travel Itinerary Builder',
      app_version: APP.version,
      schema_version: APP.SCHEMA,
      format: 'tib-backup',
      backup_date: new Date().toISOString(),
      scope: sel.scope,
      counts: IO.counts(stripped),
      photos_included: true,
      photo_count: index.length,
      encrypted: false,
      files: []
    };
    const tripsJson = JSON.stringify(stripped.trips, null, 2);
    manifest.files.push({ path: 'trips.json', bytes: IO.bytes(tripsJson).length, sha256: await IO.sha256(IO.bytes(tripsJson)) });
    const readme =
      'Travel Itinerary Builder — full copy with photos\n' +
      '================================================\n\n' +
      'trips.json    your trips, days, activities, expenses and notes\n' +
      'photos/       every photo as a normal JPEG, filed by trip\n' +
      'photos/index.json  which photo belongs to which trip and activity\n\n' +
      'This archive can be restored in the app (Import / Export → Restore backup):\n' +
      'the trips come back and the photos are put back where they belong.\n\n' +
      'Created ' + new Date().toLocaleString('en-IN') + ' · ' + index.length + ' photo(s).\n';
    const bytes = await IO.zipWrite(
      [{ name: 'manifest.json', data: JSON.stringify(manifest, null, 2) },
       { name: 'trips.json', data: tripsJson },
       { name: 'photos/index.json', data: JSON.stringify(index, null, 2) },
       { name: 'README.txt', data: readme }]
        .concat(files)
    );
    IO.download(bytes, 'tib-full-with-photos-' + U.todayISO() + '.zip', 'application/zip');
    APP.prefs.lastPhotoDownload = new Date().toISOString();
    APP.savePrefs();
    APP.toast('Full copy downloaded — ' + index.length + ' photo(s) inside.', 'ok', 5000);
  };

  APP.actions['io-full-archive'] = async function () {
    const sel = IO.selection({ scope: 'all', modules: {} });
    try {
      APP.toast('Building the full archive…');
      await APP.downloadFullArchive(sel);
      APP.renderView();
    } catch (e) {
      APP.toast('Could not build the archive: ' + e.message, 'err', 7000);
    }
  };

  /* ------------------------- restoring an archive puts the photos back */
  const baseOpen = IO.openBackup;
  IO.openBackup = async function (bytes, password) {
    const res = await baseOpen(bytes, password);
    try {
      const entries = await IO.zipRead(bytes);
      const map = {};
      entries.forEach(function (e) { map[e.name] = e.data; });
      const indexRaw = map['photos/index.json'];
      if (!indexRaw) return res;
      const index = JSON.parse(IO.text(indexRaw));
      const byTrip = {};
      index.forEach(function (item) {
        const data = map[item.file];
        if (!data) return;
        const b64 = btoa(String.fromCharCode.apply(null, data));
        (byTrip[item.tripId] = byTrip[item.tripId] || []).push(Object.assign({}, item, { src: 'data:image/jpeg;base64,' + b64 }));
      });
      res.trips.forEach(function (t) {
        const list = byTrip[t.id];
        if (!list || !list.length) return;
        t.gallery = t.gallery || [];
        list.filter(function (p) { return !p.activityId; }).forEach(function (p) {
          t.gallery.push({ id: U.uid('ph'), src: p.src, caption: p.caption || '', date: p.date || U.todayISO(), dayId: p.dayId || '' });
        });
        const acts = {};
        APP.allActivities(t).forEach(function (a) { acts[a.id] = a; });
        list.filter(function (p) { return p.activityId; }).forEach(function (p) {
          const a = acts[p.activityId];
          if (!a) return;
          a.photos = a.photos || [];
          a.photos.push({ id: U.uid('ph'), src: p.src, caption: p.caption || '' });
          if (!a.photo) a.photo = p.src;
        });
        res.warnings.push('Photos for “' + (t.title || 'trip') + '” were restored from the archive.');
      });
      res.photosRestored = Object.keys(byTrip).reduce(function (s, k) { return s + byTrip[k].length; }, 0);
    } catch (e) {
      res.warnings.push('The photos in this archive could not be read: ' + e.message);
    }
    return res;
  };

  /* ------------------------------- settings switch + export page button */
  const baseSettings = APP.views.settings;
  if (baseSettings) {
    APP.views.settings = function () {
      let html = baseSettings();
      const off = !!(APP.prefs.photoReminderOff);
      const last = APP.prefs.lastPhotoDownload;
      const card = '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Photo reminders</h2>' +
        '<span class="spacer"></span><span class="chip">' + (off ? 'off' : 'every ' + REMIND_DAYS + ' days') + '</span></div>' +
        '<p class="small muted" style="margin:0 0 8px">Photos are not in backups, so the app nudges you to download them. ' +
        (last ? 'Last download: ' + U.fmtDate(last.slice(0, 10)) + '.' : 'You have not downloaded them yet.') + '</p>' +
        '<div class="row" style="gap:8px">' +
          '<button class="btn" data-act="photos-download-now">' + APP.ico('download') + ' Download photos now</button>' +
          (off ? '<button class="btn" data-act="photos-remind-on">Turn reminders on</button>'
               : '<button class="btn" data-act="photos-remind-off">Turn reminders off</button>') +
        '</div></div>';
      return html + card;
    };
  }
})();

/* =====================================================================
   Bringing downloaded photos back in
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, IO = APP.IO;
  if (!IO || !IO.zipRead) {
    console.error('photoBackup.js must load after io2.js — photo import is disabled');
    return;
  }
  APP.actions = APP.actions || {};

  const IMAGE_RE = /\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i;

  function bytesToDataUrl(bytes, name) {
    let mime = 'image/jpeg';
    if (/\.png$/i.test(name)) mime = 'image/png';
    else if (/\.webp$/i.test(name)) mime = 'image/webp';
    else if (/\.gif$/i.test(name)) mime = 'image/gif';
    let bin = '';
    const chunk = 0x8000;
    for (let i = 0; i < bytes.length; i += chunk) {
      bin += String.fromCharCode.apply(null, bytes.subarray(i, i + chunk));
    }
    return 'data:' + mime + ';base64,' + btoa(bin);
  }

  /** Find the trip a folder name belongs to (folder names are slugged titles). */
  function matchTrip(folder, trips) {
    if (!folder) return null;
    const f = String(folder).toLowerCase();
    return trips.find(function (t) {
      return U.safeFile(t.title || '').toLowerCase() === f;
    }) || trips.find(function (t) {
      return (t.title || '').toLowerCase().indexOf(f) !== -1 || f.indexOf(U.safeFile(t.title || '').toLowerCase()) !== -1;
    }) || null;
  }

  /**
   * Import photos from a downloaded ZIP (plain photo archive or the full copy
   * with photos) or from loose image files. Returns a summary.
   */
  APP.importPhotos = async function (files, opts) {
    opts = opts || {};
    const list = Array.prototype.slice.call(files || []);
    if (!list.length) return { added: 0 };
    const trips = APP.trips || [];
    const active = APP.activeTrip();
    const loose = [];
    let added = 0;
    const perTrip = {};
    const unmatched = [];

    for (const file of list) {
      if (/\.zip$/i.test(file.name || '') || file.type === 'application/zip') {
        const bytes = new Uint8Array(await file.arrayBuffer());
        let entries;
        try { entries = await IO.zipRead(bytes); } catch (e) {
          APP.toast('That ZIP could not be read: ' + e.message, 'err', 6000);
          continue;
        }
        const map = {};
        entries.forEach(function (en) { map[en.name] = en.data; });

        // 1) a full archive carries an exact index
        if (map['photos/index.json']) {
          let index = [];
          try { index = JSON.parse(IO.text(map['photos/index.json'])); } catch (e) { index = []; }
          const byTrip = {};
          index.forEach(function (item) {
            const data = map[item.file];
            if (!data) return;
            (byTrip[item.tripId] = byTrip[item.tripId] || []).push({ item: item, data: data });
          });
          Object.keys(byTrip).forEach(function (tripId) {
            const trip = trips.find(function (t) { return t.id === tripId; }) || active;
            if (!trip) return;
            byTrip[tripId].forEach(function (rec) {
              const src = bytesToDataUrl(rec.data, rec.item.file);
              if (rec.item.activityId) {
                const act = APP.allActivities(trip).find(function (a) { return a.id === rec.item.activityId; });
                if (act) {
                  act.photos = act.photos || [];
                  act.photos.push({ id: U.uid('ph'), src: src, caption: rec.item.caption || '' });
                  if (!act.photo) act.photo = src;
                  added++; perTrip[trip.title || trip.id] = (perTrip[trip.title || trip.id] || 0) + 1;
                  return;
                }
              }
              trip.gallery = trip.gallery || [];
              trip.gallery.push({ id: U.uid('ph'), src: src, caption: rec.item.caption || '',
                date: rec.item.date || U.todayISO(), dayId: rec.item.dayId || '' });
              added++; perTrip[trip.title || trip.id] = (perTrip[trip.title || trip.id] || 0) + 1;
            });
          });
          continue;
        }

        // 2) a plain photo archive: one folder per trip (named after the trip)
        for (const name of Object.keys(map)) {
          if (!IMAGE_RE.test(name)) continue;                       // README.txt, manifest.json …
          if (name.indexOf('photos/index.json') === 0) continue;
          const parts = name.split('/').filter(Boolean);
          let folder = '';
          if (parts.length >= 3) folder = parts[0] === 'photos' ? parts[1] : parts[0];
          else if (parts.length === 2) folder = parts[0];
          const trip = matchTrip(folder, trips) || active;
          if (!trip) { unmatched.push(name); continue; }
          const src = bytesToDataUrl(map[name], name);
          trip.gallery = trip.gallery || [];
          trip.gallery.push({ id: U.uid('ph'), src: src, caption: '', date: U.todayISO(), dayId: '' });
          added++; perTrip[trip.title || trip.id] = (perTrip[trip.title || trip.id] || 0) + 1;
        }
        continue;
      }
      if (IMAGE_RE.test(file.name || '') || /^image\//.test(file.type || '')) loose.push(file);
    }

    // 3) loose image files go through the normal photo pipeline (resized, thumbnails)
    if (loose.length) {
      const res = await APP.addPhotos(loose, { trip: active });
      added += (res.added || []).length;
      if (active) perTrip[active.title || active.id] = (perTrip[active.title || active.id] || 0) + (res.added || []).length;
    }

    if (added) await APP.saveTrip(active);
    if (APP.renderView) APP.renderView();
    const summary = Object.keys(perTrip).map(function (k) { return perTrip[k] + ' → ' + k; }).join(' · ');
    if (added) {
      APP.toast(added + ' photo' + (added === 1 ? '' : 's') + ' imported' + (summary ? ' (' + summary + ')' : ''), 'ok', 6000);
    } else {
      APP.toast('No photos found in those files.', '', 5000);
    }
    if (unmatched.length) {
      APP.toast(unmatched.length + ' photo(s) had no matching trip and were skipped.', '', 6000);
    }
    return { added: added, perTrip: perTrip, unmatched: unmatched };
  };

  /* ------------------------------------------------------------ entry points */
  APP.photoImportCard = function () {
    return '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Import photos</h2></div>' +
      '<p class="small muted" style="margin:0 0 10px">Bring back a photo backup you downloaded earlier — the ' +
      '<strong>tib-photos-…zip</strong> or a <strong>full copy with photos</strong> archive, or just pick image files. ' +
      'Photos are matched to the trip by its name; anything else goes into the trip you have open.</p>' +
      '<div class="row" style="gap:8px">' +
        '<span class="btn filebtn">' + APP.ico('upload') + ' Choose a ZIP or photos' +
          '<input type="file" accept="image/*,.zip,application/zip" multiple id="photo-import-input"></span>' +
        '<span class="tiny muted" id="photo-import-note">Nothing selected yet</span>' +
      '</div></div>';
  };

  APP.bindPhotoImport = function () {
    const inp = U.byId('photo-import-input');
    if (!inp || inp._wired) return;
    inp._wired = true;
    inp.addEventListener('change', async function () {
      const files = Array.prototype.slice.call(inp.files || []);
      inp.value = '';
      if (!files.length) return;
      const note = U.byId('photo-import-note');
      if (note) note.textContent = 'Importing ' + files.length + ' file(s)…';
      try {
        await APP.importPhotos(files, {});
      } catch (e) {
        APP.toast('Import failed: ' + e.message, 'err', 6000);
      }
      if (note) note.textContent = 'Nothing selected yet';
    });
  };

  // a button in the gallery header
  const baseGallery = APP.views.gallery;
  APP.views.gallery = function () {
    let html = baseGallery();
    const btn = '<span class="btn filebtn" title="Import a downloaded photo backup">' + APP.ico('upload') +
      ' Import photos<input type="file" accept="image/*,.zip,application/zip" multiple id="photo-import-input"></span>';
    html = html.replace(/(<span class="btn filebtn"[^>]*>[\s\S]*?id="gallery-camera"[\s\S]*?<\/span>)/, '$1' + btn);
    return html;
  };
  const baseBindGallery = APP.bindGallery;
  APP.bindGallery = function () {
    baseBindGallery();
    APP.bindPhotoImport();
  };

  // and a card on the Import / Export page
  const baseIo = APP.views.io;
  if (baseIo) {
    APP.views.io = function () {
      let html = baseIo();
      html = html.replace('<div class="card"', APP.photoImportCard() + '<div class="card"');
      return html;
    };
  }
  const baseBindIO = APP.bindIO;
  if (baseBindIO) {
    APP.bindIO = function () {
      baseBindIO();
      APP.bindPhotoImport();
    };
  }
})();
