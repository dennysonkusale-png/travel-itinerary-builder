/* =====================================================================
   IO v2 — selection, export orchestration, ZIP backup/restore,
   import parsers (JSON/XML/CSV/XLSX/ICS/DOCX/PPTX/ODT) and merge logic.
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, IO = APP.IO;

  const MODULES = (IO.MODULES = [
    { id: 'itinerary', label: 'Daily itinerary' },
    { id: 'travellers', label: 'Travellers' },
    { id: 'expenses', label: 'Expenses & budget' },
    { id: 'transport', label: 'Transport' },
    { id: 'stays', label: 'Accommodation' },
    { id: 'meals', label: 'Food plans' },
    { id: 'shopping', label: 'Shopping list' },
    { id: 'packing', label: 'Packing list' },
    { id: 'notes', label: 'Notes & reminders' },
    { id: 'documents', label: 'Documents' },
    { id: 'gallery', label: 'Photographs' }
  ]);

  /* ------------------------------------------------------------- selection */
  IO.selection = function (opts) {
    opts = opts || {};
    const scope = opts.scope || 'all';
    const mods = opts.modules || {};
    const want = function (m) { return mods[m] !== false; };
    let trips = (APP.trips || []).slice();
    if (scope === 'trip') trips = trips.filter(function (t) { return t.id === (opts.tripId || APP.prefs.activeTripId); });
    else if (scope === 'trips') {
      const ids = opts.tripIds || [];
      trips = trips.filter(function (t) { return ids.indexOf(t.id) !== -1; });
    }
    const dayIds = opts.dayIds || [];
    const filtered = trips.map(function (t) {
      const copy = U.clone(t);
      if (scope === 'days' && dayIds.length) {
        copy.days = (copy.days || []).filter(function (d) { return dayIds.indexOf(d.id) !== -1; });
      }
      if (!want('itinerary')) copy.days = [];
      if (!want('travellers')) copy.travellers = [];
      if (!want('expenses')) copy.expenses = [];
      if (!want('transport')) copy.transport = [];
      if (!want('stays')) copy.stays = [];
      if (!want('meals')) { copy.meals = []; copy.dishes = []; }
      if (!want('shopping')) copy.shopping = [];
      if (!want('packing')) copy.packing = [];
      if (!want('notes')) copy.notesList = [];
      if (!want('documents')) copy.documents = [];
      if (!want('gallery')) copy.gallery = [];
      return copy;
    });
    return { trips: filtered, modules: mods, scope: scope };
  };

  IO.scopeLabel = function (sel) {
    if (sel.trips.length === 1) return U.safeFile(sel.trips[0].title);
    if (sel.scope === 'all') return 'all-trips';
    return sel.trips.length + '-trips';
  };

  /* --------------------------------------------------------- attachments */
  const DATAURL_KEYS = ['cover', 'photo', 'receipt', 'src', 'data'];

  function walkFiles(trip, files, counter) {
    function extract(value, label) {
      if (typeof value !== 'string' || value.indexOf('data:') !== 0) return value;
      const m = /^data:([^;,]+)[^,]*,/.exec(value);
      const mime = m ? m[1] : 'application/octet-stream';
      const ext = mime.indexOf('image/png') === 0 ? 'png' : mime.indexOf('image/jpeg') === 0 ? 'jpg'
        : mime.indexOf('image/webp') === 0 ? 'webp' : mime.indexOf('image/gif') === 0 ? 'gif'
        : mime.indexOf('application/pdf') === 0 ? 'pdf' : mime.indexOf('text/plain') === 0 ? 'txt' : 'bin';
      const name = 'attachments/' + U.safeFile(trip.title).slice(0, 30) + '/' + label + '-' + (counter.n++) + '.' + ext;
      const base64 = value.split(',')[1] || '';
      let bytes;
      try {
        const bin = atob(base64);
        bytes = new Uint8Array(bin.length);
        for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
      } catch (e) { return value; }
      files.push({ path: name, data: bytes, mime: mime });
      return { __file: name, mime: mime };
    }
    trip.cover = extract(trip.cover, 'cover');
    (trip.travellers || []).forEach(function (p, i) { p.photo = extract(p.photo, 'traveller' + i); });
    (trip.days || []).forEach(function (d, di) {
      d.photo = extract(d.photo, 'day' + (di + 1));
      (d.activities || []).forEach(function (a, ai) {
        a.photo = extract(a.photo, 'activity' + (di + 1) + '-' + (ai + 1));
        (a.attachments || []).forEach(function (att, k) {
          if (att && att.data) att.data = extract(att.data, 'attachment' + (di + 1) + '-' + (ai + 1) + '-' + k);
        });
      });
    });
    (trip.meals || []).forEach(function (m, i) { m.photo = extract(m.photo, 'meal' + i); });
    (trip.shopping || []).forEach(function (x, i) { x.photo = extract(x.photo, 'shopping' + i); });
    (trip.stays || []).forEach(function (s, i) { s.photo = extract(s.photo, 'stay' + i); });
    (trip.expenses || []).forEach(function (e, i) { e.receipt = extract(e.receipt, 'receipt' + i); });
    (trip.gallery || []).forEach(function (g, i) { g.src = extract(g.src, 'photo' + i); });
    (trip.documents || []).forEach(function (d, i) { d.data = extract(d.data, 'document' + i); });
    (trip.transport || []).forEach(function (x, i) { if (x.file && x.file.data) x.file.data = extract(x.file.data, 'ticket' + i); });
    return trip;
  }

  async function inlineFiles(trip, fileMap) {
    function inline(value) {
      if (!value || typeof value !== 'object' || !value.__file) return value;
      const f = fileMap[value.__file];
      if (!f) return '';
      let bin = '';
      const chunk = 0x8000;
      for (let i = 0; i < f.length; i += chunk) {
        bin += String.fromCharCode.apply(null, f.subarray(i, i + chunk));
      }
      return 'data:' + (value.mime || 'application/octet-stream') + ';base64,' + btoa(bin);
    }
    trip.cover = inline(trip.cover);
    (trip.travellers || []).forEach(function (p) { p.photo = inline(p.photo); });
    (trip.days || []).forEach(function (d) {
      d.photo = inline(d.photo);
      (d.activities || []).forEach(function (a) {
        a.photo = inline(a.photo);
        (a.attachments || []).forEach(function (att) { if (att) att.data = inline(att.data); });
      });
    });
    (trip.meals || []).forEach(function (m) { m.photo = inline(m.photo); });
    (trip.shopping || []).forEach(function (x) { x.photo = inline(x.photo); });
    (trip.stays || []).forEach(function (s) { s.photo = inline(s.photo); });
    (trip.expenses || []).forEach(function (e) { e.receipt = inline(e.receipt); });
    (trip.gallery || []).forEach(function (g) { g.src = inline(g.src); });
    (trip.documents || []).forEach(function (d) { d.data = inline(d.data); });
    (trip.transport || []).forEach(function (x) { if (x.file && x.file.data) x.file.data = inline(x.file.data); });
    return trip;
  }

  /* ------------------------------------------------------------- backup */
  IO.buildBackup = async function (sel, opts) {
    opts = opts || {};
    const counter = { n: 1 };
    const files = [];
    const trips = sel.trips.map(function (t) {
      const copy = U.clone(t);
      walkFiles(copy, files, counter);
      return copy;
    });
    const dataJson = JSON.stringify({
      app: 'Travel Itinerary Builder',
      app_version: APP.version,
      schema_version: APP.SCHEMA,
      format: 'tib-backup',
      exported_at: new Date().toISOString(),
      scope: sel.scope,
      modules: sel.modules,
      trips: trips
    }, null, 1);
    const readme = [
      'Travel Itinerary Builder — backup package',
      '=========================================',
      '',
      'Created: ' + new Date().toISOString(),
      'App version: ' + APP.version + '   Schema version: ' + APP.SCHEMA,
      'Trips: ' + trips.length,
      '',
      'Contents',
      '  manifest.json  package metadata, counts, checksums, encryption details',
      '  trips.json     canonical trip data (JSON, the lossless interchange format)',
      '  attachments/   photographs, receipts, tickets and documents referenced from trips.json',
      '  README.txt     this file',
      '',
      'Restoring',
      '  Open the app, go to Import / Export, choose "Restore backup" and select this .zip.',
      '  The package is validated (checksums + schema version) before anything is written.',
      '  You will be asked whether to merge, replace, skip or keep both for trips that already exist.',
      '',
      'Notes',
      '  - If the package was created with a password, trips.json is inside an AES-256-GCM',
      '    encrypted payload (payload.enc) and the password is required to restore.',
      '  - Backups never include your device settings; only trip data and attachments.',
      '  - PDF, DOCX and PPTX exports are presentation formats, not backups.'
    ].join('\r\n');

    const innerFiles = [{ name: 'trips.json', data: dataJson }].concat(
      files.map(function (f) { return { name: f.path, data: f.data, store: false }; })
    );

    if (opts.password) {
      const innerZip = await IO.zipWrite(innerFiles);
      const enc = await IO.encrypt(innerZip, opts.password);
      const manifest = {
        app: 'Travel Itinerary Builder',
        app_version: APP.version,
        schema_version: APP.SCHEMA,
        format: 'tib-backup',
        backup_date: new Date().toISOString(),
        scope: sel.scope,
        counts: IO.counts(sel),
        encrypted: true,
        encryption: enc.meta,
        payload: 'payload.enc',
        files: [{ path: 'payload.enc', sha256: await IO.sha256(enc.data), bytes: enc.data.length }]
      };
      return IO.zipWrite([
        { name: 'manifest.json', data: JSON.stringify(manifest, null, 2) },
        { name: 'payload.enc', data: enc.data, store: true },
        { name: 'README.txt', data: readme }
      ]);
    }

    const manifest = {
      app: 'Travel Itinerary Builder',
      app_version: APP.version,
      schema_version: APP.SCHEMA,
      format: 'tib-backup',
      backup_date: new Date().toISOString(),
      scope: sel.scope,
      counts: IO.counts(sel),
      encrypted: false,
      files: []
    };
    for (const f of innerFiles) {
      manifest.files.push({ path: f.name, sha256: await IO.sha256(IO.bytes(f.data)), bytes: IO.bytes(f.data).length });
    }
    return IO.zipWrite(
      [{ name: 'manifest.json', data: JSON.stringify(manifest, null, 2) }]
        .concat(innerFiles.map(function (f) { return { name: f.name, data: f.data, store: !!f.store }; }))
        .concat([{ name: 'README.txt', data: readme }])
    );
  };

  /* -------------------------------------------------------------- restore */
  IO.openBackup = async function (bytes, password) {
    const entries = await IO.zipRead(bytes);
    const map = {};
    entries.forEach(function (e) { map[e.name] = e.data; });
    if (!map['manifest.json']) throw new Error('This ZIP has no manifest.json — it is not a Travel Itinerary Builder backup.');
    let manifest;
    try { manifest = JSON.parse(IO.text(map['manifest.json'])); } catch (e) { throw new Error('manifest.json is not valid JSON.'); }
    if (manifest.app !== 'Travel Itinerary Builder') throw new Error('This backup was created by another application.');
    if (manifest.schema_version > APP.SCHEMA) {
      throw new Error('This backup uses schema v' + manifest.schema_version + ', newer than this app (v' + APP.SCHEMA + '). Update the app first.');
    }
    const warnings = [];
    let dataFiles = map;
    if (manifest.encrypted) {
      if (!password) {
        const err = new Error('This backup is encrypted. Enter its password.');
        err.needsPassword = true;
        err.manifest = manifest;
        throw err;
      }
      const payload = map[manifest.payload || 'payload.enc'];
      if (!payload) throw new Error('The encrypted payload is missing from this package.');
      let inner;
      try {
        inner = await IO.decrypt(payload, password, manifest.encryption);
      } catch (e) {
        throw new Error('Could not decrypt the backup — the password is wrong or the file is damaged.');
      }
      const innerEntries = await IO.zipRead(inner);
      dataFiles = {};
      innerEntries.forEach(function (e) { dataFiles[e.name] = e.data; });
    }
    // integrity validation — against the outer package when the payload is encrypted
    const checkMap = manifest.encrypted ? map : dataFiles;
    const integrity = [];
    if (Array.isArray(manifest.files) && manifest.files.length) {
      for (const f of manifest.files) {
        const data = checkMap[f.path];
        if (!data) { integrity.push('Missing file: ' + f.path); continue; }
        if (f.sha256 && f.sha256 !== 'unavailable') {
          const actual = await IO.sha256(data);
          if (actual !== f.sha256) integrity.push('Checksum mismatch: ' + f.path);
        }
      }
    }
    if (integrity.length) {
      const err = new Error('This package failed its integrity check and was not restored: ' + integrity.join('; ') +
        '. Ask for a fresh backup rather than restoring a damaged one.');
      err.integrity = integrity;
      throw err;
    }
    if (!dataFiles['trips.json']) throw new Error('trips.json is missing from the package.');
    let payload;
    try { payload = JSON.parse(IO.text(dataFiles['trips.json'])); } catch (e) { throw new Error('trips.json is not valid JSON.'); }
    const rawTrips = Array.isArray(payload) ? payload : (payload.trips || []);
    if (!rawTrips.length) throw new Error('The package contains no trips.');
    const fileMap = {};
    Object.keys(dataFiles).forEach(function (k) {
      if (k.indexOf('attachments/') === 0) fileMap[k] = dataFiles[k];
    });
    const trips = [];
    for (const raw of rawTrips) {
      const t = APP.migrateTrip(raw);
      if (!t) continue;
      await inlineFiles(t, fileMap);
      trips.push(t);
    }
    return {
      manifest: manifest, trips: trips, warnings: warnings,
      counts: {
        trips: trips.length,
        days: trips.reduce(function (s, t) { return s + (t.days || []).length; }, 0),
        activities: trips.reduce(function (s, t) {
          return s + (t.days || []).reduce(function (a, d) { return a + (d.activities || []).length; }, 0);
        }, 0),
        attachments: Object.keys(fileMap).length
      }
    };
  };

  /* ------------------------------------------------------- import parsers */
  function parseCSVRows(text) {
    const rows = [];
    let row = [], cell = '', inQuotes = false;
    const s = String(text || '').replace(/^\uFEFF/, '');
    for (let i = 0; i < s.length; i++) {
      const c = s[i];
      if (inQuotes) {
        if (c === '"') {
          if (s[i + 1] === '"') { cell += '"'; i++; } else inQuotes = false;
        } else cell += c;
      } else if (c === '"') inQuotes = true;
      else if (c === ',') { row.push(cell); cell = ''; }
      else if (c === '\n') { row.push(cell); rows.push(row); row = []; cell = ''; }
      else if (c === '\r') { /* skip */ }
      else cell += c;
    }
    if (cell.length || row.length) { row.push(cell); rows.push(row); }
    return rows.filter(function (r) { return r.some(function (c) { return String(c).trim() !== ''; }); });
  }

  function xmlToValue(node) {
    const children = Array.prototype.filter.call(node.children || [], function (c) { return c.nodeType === 1; });
    if (!children.length) return (node.textContent || '').trim();
    const out = {};
    children.forEach(function (c) {
      const v = xmlToValue(c);
      if (out[c.nodeName] === undefined) out[c.nodeName] = v;
      else if (Array.isArray(out[c.nodeName])) out[c.nodeName].push(v);
      else out[c.nodeName] = [out[c.nodeName], v];
    });
    return out;
  }

  function tripsFromXML(text) {
    const doc = new DOMParser().parseFromString(text, 'application/xml');
    if (doc.getElementsByTagName('parsererror').length) throw new Error('The XML file could not be parsed.');
    const nodes = doc.getElementsByTagName('trip');
    if (!nodes.length) throw new Error('No <trip> elements found in the XML file.');
    const trips = [];
    Array.prototype.forEach.call(nodes, function (n) {
      const obj = xmlToValue(n);
      const raw = {};
      Object.keys(obj).forEach(function (k) {
        raw[k] = obj[k];
      });
      // normalise arrays that the XML represented as repeated elements
      ['travellers', 'destinations', 'days', 'meals', 'expenses', 'shopping', 'transport', 'stays', 'documents', 'packing', 'notesList', 'gallery', 'dishes']
        .forEach(function (key) {
          if (raw[key] && !Array.isArray(raw[key])) {
            const inner = raw[key];
            const arrKey = Object.keys(inner)[0];
            if (arrKey === undefined) { raw[key] = []; return; }
            raw[key] = Array.isArray(inner[arrKey]) ? inner[arrKey] : [inner[arrKey]];
          }
        });
      if (raw.days && Array.isArray(raw.days)) {
        raw.days = raw.days.map(function (d) {
          if (d.activities && !Array.isArray(d.activities)) {
            const inner = d.activities;
            const k = Object.keys(inner)[0];
            d.activities = k === undefined ? [] : (Array.isArray(inner[k]) ? inner[k] : [inner[k]]);
          } else if (!d.activities) d.activities = [];
          return d;
        });
      }
      ['assigned', 'sharedWith'].forEach(function (k) {
        if (raw[k] && !Array.isArray(raw[k])) {
          const inner = raw[k];
          const kk = Object.keys(inner)[0];
          raw[k] = kk === undefined ? [] : (Array.isArray(inner[kk]) ? inner[kk] : [inner[kk]]);
        }
      });
      const t = APP.migrateTrip(raw);
      if (t) trips.push(t);
    });
    return trips;
  }

  function tripsFromJSON(text) {
    let data;
    try { data = JSON.parse(text); } catch (e) { throw new Error('The JSON file could not be parsed.'); }
    const raw = Array.isArray(data) ? data : (data.trips || (data.id || data.title ? [data] : []));
    if (!raw || !raw.length) throw new Error('No trips found in this JSON file.');
    return raw.map(function (r) { return APP.migrateTrip(r); }).filter(Boolean);
  }

  function tripsFromCSV(text) {
    const rows = parseCSVRows(text);
    if (!rows.length) throw new Error('The CSV file is empty.');
    const head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
    const idx = function (name) { return head.indexOf(name.toLowerCase()); };
    const trips = {};
    const getTrip = function (title) {
      const key = title || 'Imported trip';
      if (!trips[key]) {
        trips[key] = APP.emptyTrip({
          title: key, departDate: U.todayISO(), returnDate: U.todayISO(),
          category: 'Other', currency: APP.prefs.currency || 'INR'
        });
        trips[key].days = [];
      }
      return trips[key];
    };
    if (idx('section') !== -1) {
      rows.slice(1).forEach(function (r) {
        const section = (r[idx('section')] || '').trim().toLowerCase();
        const trip = getTrip(r[idx('trip')]);
        const date = (r[idx('date')] || '').trim();
        const time = (r[idx('time')] || '').trim();
        const title = (r[idx('title')] || '').trim();
        const amount = parseFloat(String(r[idx('amount')] || '').replace(/[^0-9.\-]/g, '')) || 0;
        const status = (r[idx('status')] || '').trim();
        const notes = (r[idx('notes')] || '').trim();
        if (section === 'itinerary' && title) {
          let day = trip.days.find(function (d) { return d.date === date; });
          if (!day) {
            day = { id: U.uid('day'), date: date || trip.departDate, title: '', location: (r[idx('location')] || '').trim(), photo: '', notes: '', activities: [] };
            trip.days.push(day);
          }
          day.activities.push({
            id: U.uid('act'), title: title, category: 'other', description: '', duration: '',
            location: (r[idx('location')] || '').trim(), address: '', lat: '', lng: '', mapLink: '',
            startDate: date || day.date, startTime: time, endDate: date || day.date, endTime: '',
            estCost: '', actCost: amount || '', currency: trip.currency, booking: '', contact: '',
            photo: '', notes: notes, done: /complete|done/i.test(status), fav: false
          });
        } else if (section === 'expenses' && title) {
          trip.expenses.push({
            id: U.uid('exp'), title: title, category: (r[idx('category')] || 'Miscellaneous').trim(),
            date: date, time: time, amount: amount, currency: trip.currency,
            method: status || 'Other', paidBy: '', sharedWith: [], planned: '', receipt: '', notes: notes
          });
        } else if (section === 'travellers' && title) {
          trip.travellers.push({ id: U.uid('tr'), name: title, type: 'Adult', role: trip.travellers.length ? 'Member' : 'Organiser', phone: (r[idx('location')] || '').trim(), notes: notes });
        } else if (section === 'shopping' && title) {
          trip.shopping.push({ id: U.uid('shop'), name: title, shop: (r[idx('category')] || '').trim(), qty: 1, estPrice: '', actPrice: amount || '', date: date, buyer: '', priority: 'Medium', status: status || 'To buy', photo: '', description: notes });
        } else if (section === 'notes' && title) {
          trip.notesList.push({ id: U.uid('note'), title: title, type: (r[idx('category')] || 'General').trim(), body: notes, date: date, time: time, reminder: /reminder/i.test(status) });
        }
      });
    } else {
      // generic table: treat each row as an activity
      const trip = getTrip('Imported from CSV');
      const tIdx = head.indexOf('title') >= 0 ? head.indexOf('title') : 0;
      rows.slice(1).forEach(function (r) {
        const title = String(r[tIdx] || '').trim();
        if (!title) return;
        const date = idx('date') >= 0 ? (r[idx('date')] || '').trim() : trip.departDate;
        let day = trip.days.find(function (d) { return d.date === date; });
        if (!day) {
          day = { id: U.uid('day'), date: date, title: '', location: '', photo: '', notes: '', activities: [] };
          trip.days.push(day);
        }
        day.activities.push({
          id: U.uid('act'), title: title, category: 'other', description: '', duration: '',
          location: idx('location') >= 0 ? (r[idx('location')] || '').trim() : '', address: '', lat: '', lng: '', mapLink: '',
          startDate: date, startTime: idx('time') >= 0 ? (r[idx('time')] || '').trim() : '', endDate: date, endTime: '',
          estCost: '', actCost: '', currency: trip.currency, booking: '', contact: '', photo: '', notes: '', done: false, fav: false
        });
      });
    }
    const list = Object.keys(trips).map(function (k) {
      const t = trips[k];
      t.days.sort(function (a, b) { return (a.date || '') < (b.date || '') ? -1 : 1; });
      if (t.days.length) {
        t.departDate = t.days[0].date;
        t.returnDate = t.days[t.days.length - 1].date;
      }
      return t;
    }).filter(function (t) { return t.days.length || t.expenses.length || t.shopping.length || t.travellers.length || t.notesList.length; });
    if (!list.length) throw new Error('No usable rows found in this CSV file.');
    return list;
  }

  function tripsFromICS(text) {
    const unfolded = String(text || '').replace(/\r\n[ \t]/g, '').replace(/\n[ \t]/g, '');
    const lines = unfolded.split(/\r?\n/);
    const events = [];
    let cur = null;
    lines.forEach(function (l) {
      if (l === 'BEGIN:VEVENT') cur = {};
      else if (l === 'END:VEVENT') { if (cur) events.push(cur); cur = null; }
      else if (cur) {
        const i = l.indexOf(':');
        if (i < 0) return;
        const key = l.slice(0, i).split(';')[0].toUpperCase();
        const val = l.slice(i + 1);
        cur[key] = val;
      }
    });
    if (!events.length) throw new Error('No events found in this calendar file.');
    function unescapeICS(s) {
      return String(s || '').replace(/\\n/gi, '\n').replace(/\\,/g, ',').replace(/\\;/g, ';').replace(/\\\\/g, '\\');
    }
    const trips = {};
    events.forEach(function (e) {
      const summary = unescapeICS(e.SUMMARY || 'Event');
      const m = /\[([^\]]+)\]\s*$/.exec(summary);
      const tripTitle = m ? m[1] : 'Imported calendar';
      const title = m ? summary.replace(m[0], '').trim() : summary;
      const dt = (e.DTSTART || '').replace(/[^0-9T]/g, '');
      const date = dt.length >= 8 ? dt.slice(0, 4) + '-' + dt.slice(4, 6) + '-' + dt.slice(6, 8) : U.todayISO();
      const time = dt.length >= 13 ? dt.slice(9, 11) + ':' + dt.slice(11, 13) : '';
      if (!trips[tripTitle]) {
        trips[tripTitle] = APP.emptyTrip({ title: tripTitle, departDate: date, returnDate: date, category: 'Other', currency: APP.prefs.currency || 'INR' });
        trips[tripTitle].days = [];
      }
      const trip = trips[tripTitle];
      let day = trip.days.find(function (d) { return d.date === date; });
      if (!day) {
        day = { id: U.uid('day'), date: date, title: '', location: '', photo: '', notes: '', activities: [] };
        trip.days.push(day);
      }
      day.activities.push({
        id: U.uid('act'), title: title, category: 'other', description: unescapeICS(e.DESCRIPTION || ''),
        duration: '', location: unescapeICS(e.LOCATION || ''), address: '', lat: '', lng: '', mapLink: '',
        startDate: date, startTime: time, endDate: date, endTime: '',
        estCost: '', actCost: '', currency: trip.currency, booking: '', contact: '', photo: '', notes: '', done: false, fav: false
      });
    });
    return Object.keys(trips).map(function (k) {
      const t = trips[k];
      t.days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      t.departDate = t.days[0].date;
      t.returnDate = t.days[t.days.length - 1].date;
      return t;
    });
  }

  function tripsFromSheets(sheets) {
    const trips = {};
    const getTrip = function (title) {
      const key = title || 'Imported workbook';
      if (!trips[key]) {
        trips[key] = APP.emptyTrip({ title: key, departDate: U.todayISO(), returnDate: U.todayISO(), category: 'Other', currency: APP.prefs.currency || 'INR' });
        trips[key].days = [];
      }
      return trips[key];
    };
    sheets.forEach(function (sheet) {
      const rows = sheet.rows;
      if (rows.length < 2) return;
      const head = rows[0].map(function (h) { return String(h).trim().toLowerCase(); });
      const idx = function (n) { return head.indexOf(n.toLowerCase()); };
      const name = sheet.name.toLowerCase();
      rows.slice(1).forEach(function (r) {
        const cell = function (n) { const i = idx(n); return i >= 0 ? String(r[i] == null ? '' : r[i]).trim() : ''; };
        const trip = getTrip(cell('trip'));
        if (name.indexOf('itinerary') === 0 || (idx('activity') >= 0 && idx('day') >= 0)) {
          const date = cell('date');
          const title = cell('activity') || cell('title');
          if (!title) return;
          let day = trip.days.find(function (d) { return d.date === date; });
          if (!day) {
            day = { id: U.uid('day'), date: date || trip.departDate, title: '', location: cell('location'), photo: '', notes: '', activities: [] };
            trip.days.push(day);
          }
          day.activities.push({
            id: U.uid('act'), title: title, category: 'other', description: '', duration: '',
            location: cell('location'), address: cell('address'), lat: '', lng: '', mapLink: '',
            startDate: date || day.date, startTime: cell('start'), endDate: date || day.date, endTime: cell('end'),
            estCost: cell('estimated cost'), actCost: cell('actual cost'), currency: cell('currency') || trip.currency,
            booking: cell('booking'), contact: '', photo: '', notes: cell('notes'), done: /complete/i.test(cell('status')), fav: false
          });
        } else if (name.indexOf('traveller') === 0) {
          const nm = cell('name');
          if (!nm) return;
          trip.travellers.push({ id: U.uid('tr'), name: nm, type: cell('type') || 'Adult', role: cell('role') || 'Member', phone: cell('phone'), email: cell('email'), notes: cell('notes'), contribution: cell('contribution') });
        } else if (name.indexOf('expense') === 0) {
          const title = cell('title');
          if (!title) return;
          trip.expenses.push({
            id: U.uid('exp'), title: title, category: cell('category') || 'Miscellaneous', date: cell('date'), time: cell('time'),
            amount: U.num(cell('amount')), currency: cell('currency') || trip.currency, method: cell('payment method'),
            paidBy: '', sharedWith: [], planned: cell('planned'), receipt: '', notes: cell('notes')
          });
        } else if (name.indexOf('shopping') === 0) {
          const nm = cell('item');
          if (!nm) return;
          trip.shopping.push({ id: U.uid('shop'), name: nm, shop: cell('shop'), qty: U.num(cell('quantity')) || 1, estPrice: cell('estimated price'), actPrice: cell('actual price'), date: cell('purchase date'), buyer: cell('for'), priority: cell('priority') || 'Medium', status: cell('status') || 'To buy', photo: '', description: cell('notes') });
        } else if (name.indexOf('packing') === 0) {
          const nm = cell('item');
          if (!nm) return;
          trip.packing.push({ id: U.uid('pack'), name: nm, category: cell('category') || 'Custom', qty: U.num(cell('quantity')) || 1, packed: /yes/i.test(cell('packed')), notes: cell('notes') });
        } else if (name.indexOf('meal') === 0) {
          const place = cell('place');
          if (!place) return;
          trip.meals.push({ id: U.uid('meal'), meal: (cell('meal') || 'lunch').toLowerCase(), place: place, cuisine: cell('cuisine'), location: cell('location'), address: '', date: cell('date'), time: cell('time'), estCost: cell('estimated'), actCost: cell('actual'), people: cell('people'), reservation: cell('reservation'), contact: '', website: '', photo: '', instructions: '', done: /yes/i.test(cell('done')), fav: false });
        } else if (name.indexOf('booking') === 0) {
          const kind = (cell('type') || '').toLowerCase();
          if (kind.indexOf('accommodation') === 0) {
            trip.stays.push({ id: U.uid('stay'), name: cell('name / route'), address: cell('from'), contact: cell('terminal'), inDate: cell('start date'), inTime: cell('start time'), outDate: cell('end date'), outTime: cell('end time'), roomType: cell('seat'), rooms: 1, guests: 1, ref: cell('reference'), website: '', estPrice: cell('estimated'), actPrice: cell('actual'), payStatus: cell('status'), cancel: '', instructions: cell('notes'), photo: '' });
          } else {
            trip.transport.push({ id: U.uid('trn'), type: cell('type') || 'Transport', from: cell('from'), to: cell('to'), depDate: cell('start date'), depTime: cell('start time'), arrDate: cell('end date'), arrTime: cell('end time'), ref: cell('reference'), ticket: '', seat: cell('seat'), terminal: cell('terminal'), operator: cell('operator'), estFare: cell('estimated'), actFare: cell('actual'), website: '', file: null, notes: cell('notes') });
          }
        } else if (name.indexOf('note') === 0) {
          const title = cell('title');
          if (!title) return;
          trip.notesList.push({ id: U.uid('note'), title: title, type: cell('type') || 'General', body: cell('body'), date: cell('date'), time: cell('time'), reminder: /yes/i.test(cell('reminder')) });
        }
      });
    });
    const list = Object.keys(trips).map(function (k) {
      const t = trips[k];
      t.days.sort(function (a, b) { return (a.date || '') < (b.date || '') ? -1 : 1; });
      if (t.days.length) { t.departDate = t.days[0].date; t.returnDate = t.days[t.days.length - 1].date; }
      return t;
    });
    if (!list.length) throw new Error('No recognisable sheets found in this workbook.');
    return list;
  }

  function textFromDOCX(bytes) {
    return IO.zipRead(bytes).then(function (entries) {
      const doc = entries.find(function (e) { return e.name === 'word/document.xml'; });
      if (!doc) throw new Error('This .docx file has no word/document.xml.');
      const xml = IO.text(doc.data);
      const parsed = new DOMParser().parseFromString(xml, 'application/xml');
      const paras = Array.prototype.map.call(parsed.getElementsByTagName('w:p'), function (p) {
        return Array.prototype.map.call(p.getElementsByTagName('w:t'), function (t) { return t.textContent; }).join('');
      });
      return paras.filter(function (p) { return p.trim(); }).join('\n');
    });
  }
  function textFromPPTX(bytes) {
    return IO.zipRead(bytes).then(function (entries) {
      const slides = entries.filter(function (e) { return /^ppt\/slides\/slide\d+\.xml$/.test(e.name); })
        .sort(function (a, b) {
          return (+a.name.replace(/\D/g, '')) - (+b.name.replace(/\D/g, ''));
        });
      if (!slides.length) throw new Error('No slides found in this .pptx file.');
      return slides.map(function (s, i) {
        const parsed = new DOMParser().parseFromString(IO.text(s.data), 'application/xml');
        const lines = Array.prototype.map.call(parsed.getElementsByTagName('a:p'), function (p) {
          return Array.prototype.map.call(p.getElementsByTagName('a:t'), function (t) { return t.textContent; }).join('');
        }).filter(function (l) { return l.trim(); });
        return '--- Slide ' + (i + 1) + ' ---\n' + lines.join('\n');
      }).join('\n');
    });
  }
  function textFromODT(bytes) {
    return IO.zipRead(bytes).then(function (entries) {
      const content = entries.find(function (e) { return e.name === 'content.xml'; });
      if (!content) throw new Error('This .odt file has no content.xml.');
      const parsed = new DOMParser().parseFromString(IO.text(content.data), 'application/xml');
      const paras = Array.prototype.map.call(parsed.getElementsByTagName('*'), function (n) { return n.nodeName; });
      void paras;
      const text = Array.prototype.map.call(parsed.getElementsByTagName('p'), function (p) { return p.textContent; })
        .filter(function (p) { return p.trim(); });
      return text.join('\n');
    });
  }

  /** detect + parse an import file; returns {kind, trips?, text?, warnings} */
  IO.parseImportFile = async function (file, password) {
    const name = (file.name || '').toLowerCase();
    const ext = (name.split('.').pop() || '');
    const readText = function () { return new Promise(function (res, rej) { const fr = new FileReader(); fr.onload = function () { res(fr.result); }; fr.onerror = function () { rej(new Error('Could not read the file.')); }; fr.readAsText(file); }); };
    const readBytes = function () { return new Promise(function (res, rej) { const fr = new FileReader(); fr.onload = function () { res(new Uint8Array(fr.result)); }; fr.onerror = function () { rej(new Error('Could not read the file.')); }; fr.readAsArrayBuffer(file); }); };

    if (ext === 'json') {
      const trips = tripsFromJSON(await readText());
      return { kind: 'json', trips: trips };
    }
    if (ext === 'xml') return { kind: 'xml', trips: tripsFromXML(await readText()) };
    if (ext === 'csv' || ext === 'txt') return { kind: 'csv', trips: tripsFromCSV(await readText()) };
    if (ext === 'ics') return { kind: 'ics', trips: tripsFromICS(await readText()) };
    if (ext === 'zip') {
      const res = await IO.openBackup(await readBytes(), password);
      return { kind: 'backup', trips: res.trips, manifest: res.manifest, warnings: res.warnings, counts: res.counts };
    }
    if (ext === 'xlsx') return { kind: 'xlsx', trips: tripsFromSheets(await IO.readXLSX(await readBytes())) };
    if (ext === 'docx') return { kind: 'docx', text: await textFromDOCX(await readBytes()) };
    if (ext === 'pptx') return { kind: 'pptx', text: await textFromPPTX(await readBytes()) };
    if (ext === 'odt') return { kind: 'odt', text: await textFromODT(await readBytes()) };
    if (ext === 'html' || ext === 'htm') {
      const text = await readText();
      const parsed = new DOMParser().parseFromString(text, 'text/html');
      return { kind: 'html', text: (parsed.body ? parsed.body.innerText : text) };
    }
    if (ext === 'pdf') {
      throw new Error('PDF import is not supported: reliable text extraction from PDF needs a PDF engine this app does not bundle. Export a JSON backup, or paste the text into a note. PDF export from this app works normally.');
    }
    throw new Error('Unsupported file type “.' + ext + '”. Use JSON, XML, CSV, XLSX, ICS, DOCX, PPTX, ODT, HTML or a .zip backup.');
  };

  /** parse free text (docx/pptx/html) into candidate itinerary lines */
  function timeOnly(l) {
    const m = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*(?:[-–—]\s*(\d{1,2})[:.](\d{2})\s*(am|pm)?)?$/i.exec(l);
    if (!m) return null;
    let h = +m[1];
    if (m[3] && /pm/i.test(m[3]) && h < 12) h += 12;
    return String(h).padStart(2, '0') + ':' + m[2];
  }
  IO.parseTextLines = function (text) {
    const lines = String(text || '').split(/\r?\n/).map(function (l) { return l.trim(); }).filter(Boolean);
    const out = [];
    // second pass: a paragraph that is only a clock time is paired with the next paragraph (Word tables)
    lines.forEach(function (l, i) {
      const t = timeOnly(l);
      if (!t) return;
      const next = lines.slice(i + 1).find(function (x) { return /[a-z]/i.test(x) && !timeOnly(x); });
      if (next) out.push({ time: t, title: next, raw: l + ' ' + next });
    });
    lines.forEach(function (l) {
      const m = /^(\d{1,2})[:.](\d{2})\s*(am|pm)?\s*[-–—:]?\s*(.+)$/i.exec(l);
      if (m) {
        const title = (m[4] || '').trim();
        // ignore lines whose "title" is only another clock time (table time cells)
        if (!/[a-z]/i.test(title) || /^\d{1,2}[:.]\d{2}\s*(am|pm)?$/i.test(title)) {
          out.push({ time: null, raw: l });
          return;
        }
        let h = +m[1];
        const mm = m[2];
        if ((m[3] && /pm/i.test(m[3])) && h < 12) h += 12;
        out.push({ time: String(h).padStart(2, '0') + ':' + mm, title: title, raw: l });
      } else if (/^(day\s*\d+)/i.test(l)) {
        out.push({ day: l, raw: l });
      }
    });
    return out;
  };

  /* -------------------------------------------------------- duplicate logic */
  IO.findDuplicates = function (trips) {
    return trips.map(function (t) {
      const byId = (APP.trips || []).find(function (x) { return x.id === t.id; });
      const byTitle = (APP.trips || []).find(function (x) {
        return (x.title || '').toLowerCase() === (t.title || '').toLowerCase() && x.departDate === t.departDate;
      });
      return { trip: t, existing: byId || byTitle || null, reason: byId ? 'same id' : (byTitle ? 'same title and dates' : '') };
    });
  };

  IO.applyImport = async function (trips, policy) {
    const summary = { added: 0, replaced: 0, merged: 0, skipped: 0, copied: 0, failed: 0, errors: [] };
    const me = APP.AUTH && APP.AUTH.user ? APP.AUTH.user.id : null;
    /**
     * A restored backup was written by another account (or before accounts
     * existed), so it must belong to whoever imports it — otherwise the app
     * treats it as somebody else's trip and opens it read-only.
     */
    const adopt = function (trip) {
      if (!trip) return trip;
      if (!trip.ownerId || trip.ownerId !== me) {
        trip.ownerId = me;
        trip.ownerName = (APP.AUTH.user && APP.AUTH.user.name) || '';
        // members kept from another device would no longer be meaningful
        if (!Array.isArray(trip.members)) trip.members = [];
      }
      return trip;
    };
    const save = async function (trip) {
      try {
        const ok = await APP.saveTrip(trip, true);
        if (ok === false) throw new Error('could not be saved');
        return true;
      } catch (e) {
        summary.failed++;
        summary.errors.push((trip.title || trip.id || 'trip') + ': ' + e.message);
        return false;
      }
    };
    for (const t of trips) {
      adopt(t);
      const existingIdx = (APP.trips || []).findIndex(function (x) {
        return x.id === t.id || ((x.title || '').toLowerCase() === (t.title || '').toLowerCase() && x.departDate === t.departDate);
      });
      if (existingIdx === -1) {
        APP.trips.push(t);
        if (await save(t)) summary.added++;
        continue;
      }
      if (policy === 'skip') { summary.skipped++; continue; }
      if (policy === 'keep-both') {
        const copy = APP.reid(t);
        copy.title = t.title + ' (imported)';
        adopt(copy);
        APP.trips.push(copy);
        if (await save(copy)) summary.copied++;
        continue;
      }
      if (policy === 'replace') {
        adopt(t);
        APP.trips[existingIdx] = t;
        if (await save(t)) summary.replaced++;
        continue;
      }
      // merge
      const target = APP.trips[existingIdx];
      const merged = U.clone(target);
      const mergeArrays = function (key, idPrefix) {
        const incoming = t[key] || [];
        const have = merged[key] || [];
        incoming.forEach(function (item) {
          const idx = have.findIndex(function (x) { return x.id === item.id; });
          if (idx >= 0) have[idx] = item;
          else have.push(Object.assign({}, item, { id: item.id || U.uid(idPrefix) }));
        });
        merged[key] = have;
      };
      mergeArrays('travellers', 'tr');
      mergeArrays('expenses', 'exp');
      mergeArrays('shopping', 'shop');
      mergeArrays('packing', 'pack');
      mergeArrays('transport', 'trn');
      mergeArrays('stays', 'stay');
      mergeArrays('meals', 'meal');
      mergeArrays('documents', 'doc');
      mergeArrays('notesList', 'note');
      mergeArrays('gallery', 'ph');
      mergeArrays('destinations', 'dst');
      const incomingDays = t.days || [];
      merged.days = merged.days || [];
      incomingDays.forEach(function (day) {
        const idx = merged.days.findIndex(function (d) { return d.date === day.date; });
        if (idx === -1) { merged.days.push(day); return; }
        const have = merged.days[idx].activities || [];
        (day.activities || []).forEach(function (a) {
          let ai = have.findIndex(function (x) { return x.id === a.id; });
          if (ai < 0) {
            ai = have.findIndex(function (x) {
              return (x.title || '') === (a.title || '') && (x.startTime || '') === (a.startTime || '');
            });
          }
          if (ai >= 0) have[ai] = a; else have.push(a);
        });
        merged.days[idx].activities = have;
        if (!merged.days[idx].title && day.title) merged.days[idx].title = day.title;
      });
      merged.days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
      merged.title = target.title || t.title;
      adopt(merged);
      APP.trips[existingIdx] = merged;
      if (await save(merged)) summary.merged++;
    }
    APP.trips.sort(function (a, b) { return (a.departDate || '') < (b.departDate || '') ? 1 : -1; });
    return summary;
  };

  /* ------------------------------------------------------ export dispatch */
  IO.FORMATS = [
    { id: 'pdf', label: 'PDF report', ext: 'pdf', mime: 'application/pdf', group: 'Report' },
    { id: 'html', label: 'HTML report', ext: 'html', mime: 'text/html', group: 'Report' },
    { id: 'docx', label: 'Word document', ext: 'docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document', group: 'Report' },
    { id: 'pptx', label: 'PowerPoint deck', ext: 'pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation', group: 'Report' },
    { id: 'json', label: 'JSON (canonical)', ext: 'json', mime: 'application/json', group: 'Data' },
    { id: 'zip', label: 'ZIP backup package', ext: 'zip', mime: 'application/zip', group: 'Data' },
    { id: 'xlsx', label: 'Excel workbook', ext: 'xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet', group: 'Data' },
    { id: 'csv', label: 'CSV (all sections)', ext: 'csv', mime: 'text/csv', group: 'Data' },
    { id: 'xml', label: 'XML', ext: 'xml', mime: 'application/xml', group: 'Data' },
    { id: 'yaml', label: 'YAML', ext: 'yaml', mime: 'text/yaml', group: 'Data' },
    { id: 'ics', label: 'Calendar (ICS)', ext: 'ics', mime: 'text/calendar', group: 'Calendar' }
  ];

  IO.export = async function (fmt, sel, opts) {
    opts = opts || {};
    const base = 'tib-' + IO.scopeLabel(sel) + '-' + U.todayISO();
    const model = function () { return IO.reportModel(sel, opts); };
    switch (fmt) {
      case 'json': return { data: IO.toJSON(sel, opts), filename: base + '.json', mime: 'application/json' };
      case 'xml': return { data: IO.toXML(sel, opts), filename: base + '.xml', mime: 'application/xml' };
      case 'yaml': return { data: IO.toYAML(sel), filename: base + '.yaml', mime: 'text/yaml' };
      case 'csv': return { data: IO.toCSV(sel), filename: base + '.csv', mime: 'text/csv;charset=utf-8' };
      case 'ics': return { data: IO.toICS(sel), filename: base + '.ics', mime: 'text/calendar' };
      case 'html': return { data: IO.reportHTML(model(), opts), filename: base + '.html', mime: 'text/html' };
      case 'xlsx': return { data: await IO.toXLSX(sel), filename: base + '.xlsx', mime: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet' };
      case 'docx': return { data: await IO.toDOCX(model(), opts), filename: base + '.docx', mime: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document' };
      case 'pptx': return { data: await IO.toPPTX(model(), opts), filename: base + '.pptx', mime: 'application/vnd.openxmlformats-officedocument.presentationml.presentation' };
      case 'zip': return { data: await IO.buildBackup(sel, { password: opts.password }), filename: base + '.zip', mime: 'application/zip' };
      case 'pdf': {
        const doc = IO.reportPDF(model(), opts);
        return { doc: doc, filename: base + '.pdf', mime: 'application/pdf' };
      }
      default: throw new Error('Unknown export format: ' + fmt);
    }
  };

  IO.runExport = async function (fmt, sel, opts) {
    const out = await IO.export(fmt, sel, opts);
    if (out.doc) { out.doc.save(out.filename); APP.prefs.lastExport = { name: out.filename, at: new Date().toISOString() }; APP.savePrefs(); }
    else IO.download(out.data, out.filename, out.mime);
    return out.filename;
  };
})();
