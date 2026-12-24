/* =====================================================================
   Travel Itinerary Builder — core
   Vanilla JS. Data layer: IndexedDB (localStorage fallback).
   ===================================================================== */
(function () {
  'use strict';

  const APP = (window.APP = window.APP || {});
  APP.version = '1.0.0';
  APP.built = '12 Dec 2026';
  APP.trips = [];          // replaced by the stored trips once the data layer opens
  APP.itinDay = null;

  /* ---------------------------------------------------------------- icons */
  const ICONS = {
    home: '<path d="M3 10.2 12 3l9 7.2V20a1 1 0 0 1-1 1h-5.5v-6.5h-5V21H4a1 1 0 0 1-1-1z"/>',
    suitcase: '<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M9 7V5a2 2 0 0 1 2-2h2a2 2 0 0 1 2 2v2M3 13h18"/>',
    days: '<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M8 3v4M16 3v4M3 10h18M8 14h2M14 14h2M8 18h2"/>',
    users: '<circle cx="9" cy="8" r="3.2"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 5.2a3.2 3.2 0 0 1 0 6.1"/><path d="M17.5 14.4A6 6 0 0 1 21.5 20"/>',
    pin: '<path d="M12 21s7-6.1 7-11a7 7 0 1 0-14 0c0 4.9 7 11 7 11z"/><circle cx="12" cy="10" r="2.6"/>',
    plane: '<path d="M10.2 13.8 3 11.4l1-2 7.4 1.6 3.2-3.2a2 2 0 0 1 2.8 2.8l-3.2 3.2L15.6 21l-2 1-2.4-7.2z"/>',
    bed: '<path d="M3 18v-7h13a5 5 0 0 1 5 5v2"/><path d="M3 11V7M3 18h18"/><circle cx="7.5" cy="9" r="1.6"/>',
    food: '<path d="M6 3v7a2 2 0 0 0 4 0V3M8 10v11M16 3c-1.7 1-2.5 2.6-2.5 4.5S14.3 11 16 12v9"/>',
    wallet: '<rect x="3" y="6" width="18" height="13" rx="2.5"/><path d="M3 10h18M16.5 14.5h1.6"/>',
    bag: '<path d="M5 8h14l-1 12H6z"/><path d="M9 8V6a3 3 0 0 1 6 0v2"/>',
    check: '<path d="M4 12.5l5 5L20 6.5"/>',
    checkSquare: '<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M8 12.5l2.6 2.6L16.5 9"/>',
    file: '<path d="M14 3H7a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2V8z"/><path d="M14 3v5h5"/>',
    image: '<rect x="3" y="4" width="18" height="16" rx="2"/><circle cx="8.5" cy="9.5" r="1.6"/><path d="M21 16l-5-5-9 9"/>',
    bell: '<path d="M18 16V11a6 6 0 1 0-12 0v5l-2 3h16z"/><path d="M10 22h4"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>',
    camera: '<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    heart: '<path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9z"/>',
    apple: '<path d="M15.6 12.4c0-1.9 1.5-2.8 1.6-2.9-.9-1.3-2.3-1.5-2.8-1.5-1.2-.1-2.3.7-2.9.7-.6 0-1.5-.7-2.5-.7-1.3 0-2.5.8-3.1 1.9-1.3 2.3-.3 5.7 1 7.6.6.9 1.4 1.9 2.4 1.9s1.4-.6 2.6-.6 1.5.6 2.5.6 1.7-.9 2.3-1.8c.7-1 1-2 1-2.1-.1 0-2.1-.8-2.1-3.1z"/><path d="M13.8 6.5c.5-.6.9-1.5.8-2.4-.8 0-1.7.5-2.3 1.2-.5.6-.9 1.5-.8 2.4.9.1 1.7-.5 2.3-1.2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    mic: '<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0"/><path d="M12 18v3"/>',
    camera: '<path d="M4 8h3l2-2h6l2 2h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    heart: '<path d="M12 20s-7-4.3-7-9a4 4 0 0 1 7-2.6A4 4 0 0 1 19 11c0 4.7-7 9-7 9z"/>',
    apple: '<path d="M15.6 12.4c0-1.9 1.5-2.8 1.6-2.9-.9-1.3-2.3-1.5-2.8-1.5-1.2-.1-2.3.7-2.9.7-.6 0-1.5-.7-2.5-.7-1.3 0-2.5.8-3.1 1.9-1.3 2.3-.3 5.7 1 7.6.6.9 1.4 1.9 2.4 1.9s1.4-.6 2.6-.6 1.5.6 2.5.6 1.7-.9 2.3-1.8c.7-1 1-2 1-2.1-.1 0-2.1-.8-2.1-3.1z"/><path d="M13.8 6.5c.5-.6.9-1.5.8-2.4-.8 0-1.7.5-2.3 1.2-.5.6-.9 1.5-.8 2.4.9.1 1.7-.5 2.3-1.2z"/>',
    mail: '<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 7l9 6 9-6"/>',
    settings: '<circle cx="12" cy="12" r="3"/><path d="M12 2v3M12 19v3M4.2 4.2l2.1 2.1M17.7 17.7l2.1 2.1M2 12h3M19 12h3M4.2 19.8l2.1-2.1M17.7 6.3l2.1-2.1"/>',
    search: '<circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/>',
    plus: '<path d="M12 5v14M5 12h14"/>',
    edit: '<path d="M4 20h4l10-10a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/>',
    trash: '<path d="M4 7h16M9 7V4h6v3M6 7l1 14h10l1-14"/><path d="M10 11v6M14 11v6"/>',
    copy: '<rect x="9" y="9" width="11" height="11" rx="2"/><path d="M15 5.5A2.5 2.5 0 0 0 12.5 3H6a2 2 0 0 0-2 2v8"/>',
    download: '<path d="M12 3v12M7 11l5 5 5-5M4 20h16"/>',
    upload: '<path d="M12 16V4M7 9l5-5 5 5M4 20h16"/>',
    clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3.5 2"/>',
    star: '<path d="M12 3.5l2.7 5.5 6 .9-4.4 4.2 1 6-5.3-2.9-5.3 2.9 1-6L3.3 9.9l6-.9z"/>',
    x: '<path d="M6 6l12 12M18 6L6 18"/>',
    right: '<path d="M9 5l7 7-7 7"/>',
    left: '<path d="M15 5l-7 7 7 7"/>',
    menu: '<path d="M4 7h16M4 12h16M4 17h16"/>',
    moon: '<path d="M20 14.5A8.5 8.5 0 0 1 9.5 4a8.5 8.5 0 1 0 10.5 10.5z"/>',
    sun: '<circle cx="12" cy="12" r="4.2"/><path d="M12 2v2M12 20v2M2 12h2M20 12h2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4"/>',
    globe: '<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c3 3.6 3 14.4 0 18M12 3c-3 3.6-3 14.4 0 18"/>',
    printer: '<path d="M7 8V3h10v5"/><rect x="3" y="8" width="18" height="8" rx="2"/><path d="M7 16h10v5H7z"/>',
    share: '<circle cx="18" cy="5" r="2.6"/><circle cx="6" cy="12" r="2.6"/><circle cx="18" cy="19" r="2.6"/><path d="M8.3 10.8l7.4-4.3M8.3 13.2l7.4 4.3"/>',
    drag: '<circle cx="9" cy="6" r="1.4"/><circle cx="9" cy="12" r="1.4"/><circle cx="9" cy="18" r="1.4"/><circle cx="15" cy="6" r="1.4"/><circle cx="15" cy="12" r="1.4"/><circle cx="15" cy="18" r="1.4"/>',
    heart: '<path d="M12 20s-7-4.4-7-9.2A3.8 3.8 0 0 1 12 8a3.8 3.8 0 0 1 7 2.8C19 15.6 12 20 12 20z"/>',
    alert: '<path d="M12 3l9 16H3z"/><path d="M12 9v5M12 17h.01"/>',
    chart: '<path d="M4 20V4M4 20h16"/><rect x="7" y="12" width="3" height="5"/><rect x="12" y="8" width="3" height="9"/><rect x="17" y="14" width="3" height="3"/>',
    refresh: '<path d="M20 11a8 8 0 1 0-2.3 6.3"/><path d="M20 4v7h-7"/>',
    grip: '<path d="M4 8h16M4 16h16"/>',
    tag: '<path d="M3 12V5a2 2 0 0 1 2-2h7l9 9-9 9z"/><circle cx="8" cy="8" r="1.5"/>',
    phone: '<path d="M6 3h3l2 5-2.5 1.5a12 12 0 0 0 6 6L16 13l5 2v3a2 2 0 0 1-2.2 2A17 17 0 0 1 4 5.2A2 2 0 0 1 6 3z"/>',
    info: '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8h.01"/>',
    archive: '<rect x="3" y="4" width="18" height="5" rx="1.5"/><path d="M5 9v10a1 1 0 0 0 1 1h12a1 1 0 0 0 1-1V9M10 13h4"/>'
  };
  APP.ico = function (name, cls) {
    const p = ICONS[name] || ICONS.info;
    return '<svg class="i ' + (cls || '') + '" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + p + '</svg>';
  };

  /* ---------------------------------------------------------------- utils */
  const U = (APP.U = {});
  U.uid = function (p) {
    return (p || 'id') + '_' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  };
  U.esc = function (s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  };
  U.attr = function (s) { return U.esc(s); };
  U.clamp = function (n, a, b) { return Math.min(b, Math.max(a, n)); };
  U.num = function (v) {
    if (typeof v === 'number') return isFinite(v) ? v : 0;
    // tolerates "₹5,844.95", "Rs. 300", "1 200", "300/-" and plain numbers
    let str = String(v == null ? '' : v).trim().replace(/^[^\d-]+/, '');
    str = str.replace(/[^\d.-]/g, '');
    const n = parseFloat(str);
    return isFinite(n) ? n : 0;
  };
  U.todayISO = function () {
    const d = new Date();
    return U.iso(d);
  };
  U.iso = function (d) {
    const p = function (n) { return String(n).padStart(2, '0'); };
    return d.getFullYear() + '-' + p(d.getMonth() + 1) + '-' + p(d.getDate());
  };
  U.parseISO = function (s) {
    if (!s) return null;
    const m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (!m) return null;
    return new Date(+m[1], +m[2] - 1, +m[3]);
  };
  U.addDays = function (isoStr, n) {
    const d = U.parseISO(isoStr) || new Date();
    d.setDate(d.getDate() + n);
    return U.iso(d);
  };
  U.diffDays = function (a, b) {
    const A = U.parseISO(a), B = U.parseISO(b);
    if (!A || !B) return 0;
    return Math.round((B - A) / 86400000);
  };
  const MON = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  const DOW = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  U.MON = MON; U.DOW = DOW;
  U.fmtDate = function (isoStr, opts) {
    const d = U.parseISO(isoStr);
    if (!d) return isoStr || '—';
    const o = opts || {};
    const dow = o.dow === false ? '' : DOW[d.getDay()] + ', ';
    const yr = o.year === false ? '' : ' ' + d.getFullYear();
    return dow + d.getDate() + ' ' + MON[d.getMonth()] + yr;
  };
  U.fmtShort = function (isoStr) {
    const d = U.parseISO(isoStr);
    return d ? d.getDate() + ' ' + MON[d.getMonth()] : (isoStr || '—');
  };
  U.fmtTime = function (t) {
    if (!t) return '';
    const m = /^(\d{1,2}):(\d{2})/.exec(t);
    if (!m) return t;
    let h = +m[1];
    const mm = m[2], ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + mm + ' ' + ap;
  };
  U.rangeLabel = function (a, b) {
    if (!a && !b) return 'Dates not set';
    if (!b) return U.fmtDate(a);
    const A = U.parseISO(a), B = U.parseISO(b);
    if (A && B && A.getFullYear() === B.getFullYear()) {
      return A.getDate() + ' ' + MON[A.getMonth()] + ' – ' + B.getDate() + ' ' + MON[B.getMonth()] + ' ' + B.getFullYear();
    }
    return U.fmtDate(a) + ' – ' + U.fmtDate(b);
  };
  U.money = function (n, cur) {
    const v = U.num(n);
    const c = cur || 'INR';
    try {
      return new Intl.NumberFormat('en-IN', {
        style: 'currency', currency: c, maximumFractionDigits: 0
      }).format(v);
    } catch (e) {
      return c + ' ' + Math.round(v).toLocaleString('en-IN');
    }
  };
  U.compactMoney = function (n, cur) {
    const v = U.num(n), c = cur || 'INR';
    if (Math.abs(v) >= 100000) return (v / 100000).toFixed(1).replace(/\.0$/, '') + 'L';
    if (Math.abs(v) >= 1000) return (v / 1000).toFixed(1).replace(/\.0$/, '') + 'k';
    return String(Math.round(v));
  };
  U.debounce = function (fn, ms) {
    let t;
    return function () { const a = arguments, s = this; clearTimeout(t); t = setTimeout(function () { fn.apply(s, a); }, ms || 250); };
  };
  U.byId = function (id) { return document.getElementById(id); };
  U.clone = function (o) { return JSON.parse(JSON.stringify(o)); };
  U.download = function (filename, content, mime) {
    const blob = content instanceof Blob ? content : new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 400);
  };
  U.csv = function (rows) {
    return rows.map(function (r) {
      return r.map(function (c) {
        const s = c == null ? '' : String(c);
        return /[",\n]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
      }).join(',');
    }).join('\r\n');
  };
  U.slug = function (s) { return String(s || 'trip').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'trip'; };

  /* --------------------------------------------------------------- images */
  U.readImage = function (file, maxW, quality) {
    return new Promise(function (res, rej) {
      if (!file) return rej(new Error('No file selected'));
      const okTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp'];
      if (okTypes.indexOf(file.type) === -1) return rej(new Error('Please choose a JPG, PNG, WEBP or GIF image.'));
      if (file.size > 12 * 1024 * 1024) return rej(new Error('Image is larger than 12 MB. Please pick a smaller photo.'));
      const fr = new FileReader();
      fr.onerror = function () { rej(new Error('Could not read that file.')); };
      fr.onload = function () {
        const img = new Image();
        img.onerror = function () { rej(new Error('That image could not be decoded.')); };
        img.onload = function () {
          const W = maxW || 1400;
          const scale = Math.min(1, W / img.width);
          const w = Math.max(1, Math.round(img.width * scale));
          const h = Math.max(1, Math.round(img.height * scale));
          const cv = document.createElement('canvas');
          cv.width = w; cv.height = h;
          const ctx = cv.getContext('2d');
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);
          res(cv.toDataURL('image/jpeg', quality || 0.72));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  };
  U.readFileAsDataURL = function (file, maxBytes) {
    return new Promise(function (res, rej) {
      const limit = maxBytes || 5 * 1024 * 1024;
      const okTypes = ['application/pdf', 'image/jpeg', 'image/png', 'image/webp', 'text/plain',
        'application/msword', 'application/vnd.openxmlformats-officedocument.wordprocessingml.document'];
      if (okTypes.indexOf(file.type) === -1) return rej(new Error('Allowed files: PDF, JPG, PNG, WEBP, TXT, DOC, DOCX.'));
      if (file.size > limit) return rej(new Error('File is larger than ' + Math.round(limit / 1048576) + ' MB.'));
      const fr = new FileReader();
      fr.onerror = function () { rej(new Error('Could not read that file.')); };
      fr.onload = function () { res({ data: fr.result, size: file.size, type: file.type, name: file.name }); };
      fr.readAsDataURL(file);
    });
  };

  /* -------------------------------------------------------------- storage */
  const Store = (APP.Store = {
    mode: 'idb',
    db: null,
    LS_KEY: 'tib.trips.v1',
    MODE_KEY: 'tib.store.mode',
    open: function () {
      return new Promise(function (res) {
        let settled = false;
        const done = function (m) { if (!settled) { settled = true; res(m); } };
        try {
          // a previous run already fell back: keep using the same engine, otherwise
          // the records written there would look lost after a reload
          if (localStorage.getItem(Store.MODE_KEY) === 'local') {
            Store.mode = 'local';
            return done('local');
          }
        } catch (e) {}
        try {
          if (!window.indexedDB) return done('local');
          const req = indexedDB.open('travel-itinerary-builder', 1);
          req.onupgradeneeded = function () {
            const db = req.result;
            if (!db.objectStoreNames.contains('trips')) db.createObjectStore('trips', { keyPath: 'id' });
          };
          req.onsuccess = function () {
            Store.db = req.result;
            Store.mode = 'idb';
            done('idb');
          };
          req.onerror = function () { Store.mode = 'local'; done('local'); };
          req.onblocked = function () { Store.mode = 'local'; done('local'); };
          setTimeout(function () { if (!settled) { Store.mode = 'local'; done('local'); } }, 2500);
        } catch (e) { Store.mode = 'local'; done('local'); }
      });
    },
    _ls: function () {
      try { return JSON.parse(localStorage.getItem(this.LS_KEY) || '[]'); } catch (e) { return []; }
    },
    _lsWrite: function (arr) {
      try {
        localStorage.setItem(this.LS_KEY, JSON.stringify(arr));
        return true;
      } catch (e) {
        APP.toast('Storage is full — remove some photos or documents, then try again.', 'err', 6000);
        return false;
      }
    },
    all: function () {
      if (this.mode === 'idb' && this.db) {
        return new Promise(function (res) {
          try {
            const tx = Store.db.transaction('trips', 'readonly');
            const req = tx.objectStore('trips').getAll();
            req.onsuccess = function () {
              const rows = req.result || [];
              const extra = Store._ls();
              extra.forEach(function (t) {
                if (!rows.some(function (x) { return x.id === t.id; })) rows.push(t);
              });
              res(rows);
            };
            req.onerror = function () { Store.fallback('read failed').then(function () { res(Store._ls()); }); };
          } catch (e) { Store.fallback('read could not start').then(function () { res(Store._ls()); }); }
        });
      }
      return Promise.resolve(this._ls());
    },
    /** One-time switch to localStorage, migrating whatever IDB still holds. */
    fallback: function (reason) {
      if (this.mode === 'local') return Promise.resolve(false);
      const fromIdb = this.db ? new Promise(function (res) {
        try {
          const tx = Store.db.transaction('trips', 'readonly');
          const req = tx.objectStore('trips').getAll();
          req.onsuccess = function () { res(req.result || []); };
          req.onerror = function () { res([]); };
        } catch (e) { res([]); }
      }) : Promise.resolve([]);
      return fromIdb.then(function (rows) {
        const merged = Store._ls();
        rows.forEach(function (t) { merge(merged, t); });
        const ok = Store._lsWrite(merged);
        if (ok) {
          Store.mode = 'local';
          Store.db = null;
          Store.fallbackReason = reason || 'database unavailable';
          try { localStorage.setItem(Store.MODE_KEY, 'local'); } catch (e) {}
          if (!Store.warned) {
            Store.warned = true;
            APP.toast('Saved in browser storage instead of the database — your changes are kept, but space is smaller.', '', 7000);
          }
        }
        return ok;
      });
    },
    put: function (trip) {
      if (this.mode === 'idb' && this.db) {
        return new Promise(function (res) {
          let settled = false;
          const done = function (v) { if (!settled) { settled = true; res(v); } };
          let tx;
          try {
            tx = Store.db.transaction('trips', 'readwrite');
          } catch (e) {
            return Store.fallback('transaction could not start').then(function (ok) {
              done(ok ? Store._lsWrite(merge(Store._ls(), trip)) : false);
            });
          }
          try { tx.objectStore('trips').put(trip); } catch (e) { /* handled below */ }
          tx.oncomplete = function () { done(true); };
          tx.onerror = function () {
            Store.fallback('write failed').then(function (ok) {
              done(ok ? Store._lsWrite(merge(Store._ls(), trip)) : false);
            });
          };
          tx.onabort = function () {
            Store.fallback('write was aborted').then(function (ok) {
              done(ok ? Store._lsWrite(merge(Store._ls(), trip)) : false);
            });
          };
        });
      }
      return Promise.resolve(this._lsWrite(merge(this._ls(), trip)));
    },
    del: function (id) {
      if (this.mode === 'idb' && this.db) {
        return new Promise(function (res) {
          let settled = false;
          const done = function (v) { if (!settled) { settled = true; res(v); } };
          let tx;
          try {
            tx = Store.db.transaction('trips', 'readwrite');
          } catch (e) {
            return Store.fallback('delete could not start').then(function () {
              done(Store._lsWrite(Store._ls().filter(function (t) { return t.id !== id; })));
            });
          }
          try { tx.objectStore('trips').delete(id); } catch (e) { /* handled below */ }
          tx.oncomplete = function () { done(true); };
          tx.onerror = function () {
            Store.fallback('delete failed').then(function () {
              done(Store._lsWrite(Store._ls().filter(function (t) { return t.id !== id; })));
            });
          };
          tx.onabort = function () {
            Store.fallback('delete was aborted').then(function () {
              done(Store._lsWrite(Store._ls().filter(function (t) { return t.id !== id; })));
            });
          };
        });
      }
      return Promise.resolve(this._lsWrite(this._ls().filter(function (t) { return t.id !== id; })));
    },
    clear: function () {
      if (this.mode === 'idb' && this.db) {
        return new Promise(function (res) {
          let settled = false;
          const done = function (v) { if (!settled) { settled = true; res(v); } };
          let tx;
          try {
            tx = Store.db.transaction('trips', 'readwrite');
          } catch (e) {
            return Store.fallback('clear could not start').then(function () {
              try { localStorage.removeItem(Store.LS_KEY); done(true); } catch (err) { done(false); }
            });
          }
          try { tx.objectStore('trips').clear(); } catch (e) { /* handled below */ }
          tx.oncomplete = function () { done(true); };
          tx.onerror = function () {
            Store.fallback('clear failed').then(function () {
              try { localStorage.removeItem(Store.LS_KEY); done(true); } catch (err) { done(false); }
            });
          };
          tx.onabort = function () {
            Store.fallback('clear was aborted').then(function () {
              try { localStorage.removeItem(Store.LS_KEY); done(true); } catch (err) { done(false); }
            });
          };
        });
      }
      try { localStorage.removeItem(this.LS_KEY); } catch (e) { return Promise.resolve(false); }
      return Promise.resolve(true);
    }
  });

  function merge(arr, trip) {
    const i = arr.findIndex(function (t) { return t.id === trip.id; });
    if (i >= 0) arr[i] = trip; else arr.push(trip);
    return arr;
  }

  /* ---------------------------------------------------------------- prefs */
  const PREFS_KEY = 'tib.prefs.v1';
  const DEFAULT_PREFS = {
    theme: 'light',
    accent: '#0f6fb8',
    accent2: '#0f9e93',
    preset: 'ocean',
    font: 'sans',
    cardStyle: 'default',
    bgImage: '',
    bgOpacity: 0.35,
    bgBlur: 0,
    bgPos: 'center',
    activeTripId: null,
    route: 'dashboard',
    currency: 'INR',
    sidebarCollapsed: false
  };
  APP.prefs = Object.assign({}, DEFAULT_PREFS);
  APP.loadPrefs = function () {
    try {
      const raw = localStorage.getItem(PREFS_KEY);
      if (raw) APP.prefs = Object.assign({}, DEFAULT_PREFS, JSON.parse(raw));
    } catch (e) { APP.prefs = Object.assign({}, DEFAULT_PREFS); }
  };
  APP.savePrefs = function () {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(APP.prefs)); } catch (e) {}
  };

  const THEMES = (APP.THEMES = {
    ocean: { name: 'Ocean Blue', accent: '#0f6fb8', accent2: '#0f9e93', bg: '#f2f6fb', nav: ['#081a2c', '#123a5e'], mode: 'light' },
    tropical: { name: 'Tropical Paradise', accent: '#00897b', accent2: '#f2a33c', bg: '#f1fbf8', nav: ['#04302c', '#0a5a4f'], mode: 'light' },
    mountain: { name: 'Mountain Adventure', accent: '#4a6fa5', accent2: '#6aa84f', bg: '#f3f5f9', nav: ['#1b2534', '#2f4058'], mode: 'light' },
    sunset: { name: 'Sunset Orange', accent: '#e2622b', accent2: '#e8a13a', bg: '#fdf6f1', nav: ['#3a1a10', '#6b2d16'], mode: 'light' },
    forest: { name: 'Forest Green', accent: '#2f7d4f', accent2: '#8aa83a', bg: '#f2f8f2', nav: ['#0d2417', '#1c452c'], mode: 'light' },
    luxury: { name: 'Luxury Gold', accent: '#b8892b', accent2: '#8c6b1f', bg: '#faf7f0', nav: ['#211a0d', '#3f331a'], mode: 'light' },
    minimal: { name: 'Minimal White', accent: '#3d5a80', accent2: '#98a6b8', bg: '#ffffff', nav: ['#f4f6f9', '#e7ecf3'], mode: 'light' },
    midnight: { name: 'Midnight Dark', accent: '#3a9ee5', accent2: '#22c3a6', bg: '#0a141f', nav: ['#06121e', '#0d2a44'], mode: 'dark' },
    pastel: { name: 'Pastel Travel', accent: '#7a7bd1', accent2: '#f2a2c0', bg: '#f8f6fc', nav: ['#2b2b48', '#4a4570'], mode: 'light' },
    custom: { name: 'Custom Theme', accent: '#0f6fb8', accent2: '#0f9e93', bg: '#f2f6fb', nav: ['#081a2c', '#123a5e'], mode: 'light' }
  });

  APP.applyTheme = function () {
    const p = APP.prefs, root = document.documentElement;
    root.setAttribute('data-theme', p.theme === 'dark' ? 'dark' : 'light');
    root.setAttribute('data-font', p.font || 'sans');
    root.setAttribute('data-cardstyle', p.cardStyle || 'default');
    const s = root.style;
    s.setProperty('--accent', p.accent);
    s.setProperty('--accent-2', p.accent2);
    s.setProperty('--accent-soft', hexA(p.accent, p.theme === 'dark' ? 0.2 : 0.12));
    const th = THEMES[p.preset] || THEMES.ocean;
    if (p.preset !== 'custom') {
      s.setProperty('--nav-from', p.theme === 'dark' ? '#06121e' : th.nav[0]);
      s.setProperty('--nav-to', p.theme === 'dark' ? '#0d2a44' : th.nav[1]);
      if (p.theme !== 'dark') s.setProperty('--bg', th.bg);
    }
    if (p.theme === 'dark') {
      s.setProperty('--bg', '#0a141f');
      s.setProperty('--bg-2', '#0d1a27');
    } else {
      s.setProperty('--bg-2', shade(th.bg || '#f2f6fb', -4));
    }
    s.setProperty('--bg-image', p.bgImage ? 'url("' + p.bgImage + '")' : 'none');
    s.setProperty('--bg-opacity', String(p.bgOpacity));
    s.setProperty('--bg-blur', p.bgBlur + 'px');
    s.setProperty('--bg-pos', p.bgPos || 'center');
  };
  function hexA(hex, a) {
    const h = (hex || '#0f6fb8').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h, 16);
    return 'rgba(' + ((n >> 16) & 255) + ',' + ((n >> 8) & 255) + ',' + (n & 255) + ',' + a + ')';
  }
  function shade(hex, pct) {
    const h = (hex || '#ffffff').replace('#', '');
    const n = parseInt(h.length === 3 ? h.split('').map(function (c) { return c + c; }).join('') : h, 16);
    const f = function (v) { return Math.max(0, Math.min(255, Math.round(v + (v * pct) / 100))); };
    return '#' + [f((n >> 16) & 255), f((n >> 8) & 255), f(n & 255)].map(function (v) { return v.toString(16).padStart(2, '0'); }).join('');
  }
  APP.hexA = hexA;

  /* --------------------------------------------------------------- toasts */
  APP.toast = function (msg, kind, ms) {
    const root = U.byId('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast ' + (kind || '');
    el.innerHTML = '<span>' + U.esc(msg) + '</span>';
    root.appendChild(el);
    const t = setTimeout(remove, ms || 2800);
    function remove() { clearTimeout(t); el.style.opacity = '0'; el.style.transform = 'translateY(6px)'; setTimeout(function () { el.remove(); }, 200); }
    el.addEventListener('click', remove);
  };
  APP.toastUndo = function (msg, undoFn) {
    const root = U.byId('toast-root');
    if (!root) return;
    const el = document.createElement('div');
    el.className = 'toast';
    el.innerHTML = '<span>' + U.esc(msg) + '</span><button type="button">Undo</button>';
    root.appendChild(el);
    const t = setTimeout(function () { el.remove(); }, 7000);
    el.querySelector('button').addEventListener('click', function () {
      clearTimeout(t); el.remove();
      try { undoFn(); } catch (e) { console.error(e); }
      APP.toast('Restored', 'ok');
    });
  };

  /* --------------------------------------------------------------- modals */
  /** Close the dialog that is on top, if any. */
  APP.closeModal = function () {
    const all = document.querySelectorAll('#modal-root .modal-backdrop');
    if (!all.length) return false;
    const top = all[all.length - 1];
    const btn = top.querySelector('[data-close]');
    if (btn) btn.click(); else top.remove();
    return true;
  };

  APP.openModal = function (opts) {
    const root = U.byId('modal-root');
    const back = document.createElement('div');
    back.className = 'modal-backdrop';
    const size = opts.size === 'wide' ? ' wide' : opts.size === 'narrow' ? ' narrow' : '';
    back.innerHTML =
      '<div class="modal' + size + '" role="dialog" aria-modal="true" aria-label="' + U.attr(opts.title || 'Dialog') + '">' +
        '<div class="modal-head"><h2>' + U.esc(opts.title || '') + '</h2>' +
          '<button class="icon-btn" type="button" data-close aria-label="Close">' + APP.ico('x') + '</button></div>' +
        '<div class="modal-body">' + (opts.body || '') + '</div>' +
        (opts.footer === null ? '' : '<div class="modal-foot">' + (opts.footer || '') + '</div>') +
      '</div>';
    root.appendChild(back);
    const modal = back.querySelector('.modal');
    modal._close = function () { const b = modal.closest('.modal-backdrop'); if (b) b.remove(); };
    const prevFocus = document.activeElement;
    function close() {
      back.remove();
      document.removeEventListener('keydown', onKey);
      if (prevFocus && prevFocus.focus) try { prevFocus.focus(); } catch (e) {}
      if (opts.onClose) opts.onClose();
    }
    function onKey(e) {
      if (e.key === 'Escape') { e.stopPropagation(); close(); }
      if (e.key === 'Tab') {
        const f = modal.querySelectorAll('button,input,select,textarea,a[href]');
        if (!f.length) return;
        const first = f[0], last = f[f.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    }
    back.addEventListener('mousedown', function (e) { if (e.target === back) close(); });
    back.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', close); });
    document.addEventListener('keydown', onKey);
    if (APP.bindPlaceFields) APP.bindPlaceFields(modal);
    if (opts.onMount) opts.onMount(modal, close);
    setTimeout(function () {
      const first = modal.querySelector('.modal-body input:not([type=hidden]),.modal-body select,.modal-body textarea');
      if (first) first.focus();
    }, 40);
    return { close: close, el: modal };
  };

  APP.confirm = function (opts) {
    return new Promise(function (res) {
      const m = APP.openModal({
        title: opts.title || 'Are you sure?',
        size: 'narrow',
        body: '<p class="small">' + (opts.message || '') + '</p>' +
          (opts.detail ? '<div class="banner ' + (opts.danger ? 'danger' : '') + '">' + APP.ico('alert') + '<div>' + opts.detail + '</div></div>' : ''),
        footer: '<button class="btn" data-close type="button">Cancel</button>' +
          '<button class="btn ' + (opts.danger ? 'btn-danger' : 'btn-primary') + '" data-yes type="button">' + U.esc(opts.confirmLabel || 'Confirm') + '</button>',
        onMount: function (modal, close) {
          modal.querySelector('[data-yes]').addEventListener('click', function () { res(true); close(); });
          modal.querySelectorAll('[data-close]').forEach(function (b) { b.addEventListener('click', function () { res(false); }); });
        },
        onClose: function () { res(false); }
      });
      void m;
    });
  };

  /* ----------------------------------------------------------- form builder */
  /**
   * field: {k,label,type,options,required,span,help,placeholder,rows,step,min,max,accept}
   * types: text, textarea, number, date, time, select, multiselect, checkbox, image, file, color, range, tel, url, email, section
   */
  APP.openForm = function (cfg) {
    const fields = cfg.fields || [];
    const values = Object.assign({}, cfg.values || {});
    const body = '<form class="form-grid" novalidate>' + fields.map(function (f) { return fieldHTML(f, values[f.k]); }).join('') + '</form>';
    const m = APP.openModal({
      title: cfg.title,
      size: cfg.size,
      body: body,
      footer: (cfg.extraFooter || '') +
        '<button class="btn" data-cancel type="button">Cancel</button>' +
        '<button class="btn btn-primary" data-save type="button">' + U.esc(cfg.submitLabel || 'Save') + '</button>',
      onMount: function (modal, close) {
        const form = modal.querySelector('form');
        modal.querySelectorAll('[data-cancel]').forEach(function (b) { b.addEventListener('click', close); });
        modal.querySelector('[data-save]').addEventListener('click', submit);
        form.addEventListener('submit', function (e) { e.preventDefault(); submit(); });
        form.addEventListener('keydown', function (e) {
          if (e.key === 'Enter' && e.target.tagName !== 'TEXTAREA' && e.target.type !== 'file') { e.preventDefault(); submit(); }
        });
        if (cfg.onMount) cfg.onMount(modal, close, values);

        function submit() {
          const out = {};
          let bad = null;
          form.querySelectorAll('.field').forEach(function (wrap) {
            wrap.classList.remove('invalid');
            const k = wrap.dataset.k;
            const f = fields.find(function (x) { return x.k === k; });
            if (!f) return;
            out[k] = readField(wrap, f);
            if (wrap._place) {
              out[k + 'Lat'] = wrap._place.lat;
              out[k + 'Lng'] = wrap._place.lng;
            }
            if (wrap._photos) out[k + 'Photos'] = wrap._photos;
            if (f.required) {
              const v = out[k];
              const empty = v === '' || v == null || (Array.isArray(v) && !v.length);
              if (empty) { wrap.classList.add('invalid'); if (!bad) bad = wrap; }
            }
            if (f.type === 'number' && out[k] !== '' && out[k] != null) {
              if (f.min != null && out[k] < f.min) { wrap.classList.add('invalid'); if (!bad) bad = wrap; }
              if (f.max != null && out[k] > f.max) { wrap.classList.add('invalid'); if (!bad) bad = wrap; }
            }
          });
          if (bad) {
            bad.scrollIntoView({ block: 'center', behavior: 'smooth' });
            const inp = bad.querySelector('input,select,textarea');
            if (inp) inp.focus();
            APP.toast('Please fill the highlighted field.', 'err');
            return;
          }
          if (cfg.validate) {
            const errs = cfg.validate(out) || {};
            const keys = Object.keys(errs);
            if (keys.length) {
              keys.forEach(function (k) {
                const w = form.querySelector('.field[data-k="' + k + '"]');
                if (w) {
                  w.classList.add('invalid');
                  const e = w.querySelector('.err');
                  if (e) e.textContent = errs[k];
                }
              });
              const w0 = form.querySelector('.field[data-k="' + keys[0] + '"]');
              if (w0) w0.scrollIntoView({ block: 'center', behavior: 'smooth' });
              return;
            }
          }
          let r;
          try { r = cfg.onSubmit ? cfg.onSubmit(out, close) : null; } catch (e) {
            console.error(e);
            APP.toast(e.message || 'Could not save.', 'err');
            return;
          }
          if (r === false) return;
          if (r && typeof r.then === 'function') {
            const btn = modal.querySelector('[data-save]');
            btn.disabled = true; btn.textContent = 'Saving…';
            r.then(function (ok) {
              btn.disabled = false;
              if (ok !== false) close();
            }).catch(function (e) {
              btn.disabled = false;
              btn.textContent = cfg.submitLabel || 'Save';
              APP.toast(e.message || 'Could not save.', 'err', 5000);
            });
            return;
          }
          close();
        }
      }
    });
    return m;
  };

  function fieldHTML(f, val) {
    if (f.type === 'section') return '<div class="form-section">' + U.esc(f.label) + '</div>';
    const span = f.span === 2 || f.span === 3 ? ' span2' : '';
    const id = 'f_' + f.k + '_' + Math.random().toString(36).slice(2, 6);
    const lbl = '<label for="' + id + '">' + U.esc(f.label) + (f.required ? ' <span style="color:var(--danger)">*</span>' : '') + '</label>';
    const hint = f.help ? '<span class="hint">' + U.esc(f.help) + '</span>' : '';
    const err = '<span class="err"></span>';
    let input = '';
    const v = val == null ? '' : val;
    switch (f.type) {
      case 'textarea':
        input = '<textarea id="' + id + '" rows="' + (f.rows || 3) + '" placeholder="' + U.attr(f.placeholder || '') + '">' + U.esc(v) + '</textarea>';
        break;
      case 'select':
        input = '<select id="' + id + '">' + (f.placeholder ? '<option value="">' + U.esc(f.placeholder) + '</option>' : '') +
          (f.options || []).map(function (o) {
            const ov = typeof o === 'string' ? o : o.v;
            const ol = typeof o === 'string' ? o : o.l;
            return '<option value="' + U.attr(ov) + '"' + (String(v) === String(ov) ? ' selected' : '') + '>' + U.esc(ol) + '</option>';
          }).join('') + '</select>';
        break;
      case 'multiselect':
        input = '<div class="scroll-x" style="max-height:132px;overflow-y:auto;border:1px solid var(--line);border-radius:10px;padding:6px 10px">' +
          (f.options || []).map(function (o) {
            const ov = typeof o === 'string' ? o : o.v;
            const ol = typeof o === 'string' ? o : o.l;
            const sel = Array.isArray(v) && v.indexOf(ov) !== -1;
            return '<label class="checkline" style="padding:3px 0"><input type="checkbox" value="' + U.attr(ov) + '"' + (sel ? ' checked' : '') + '> ' + U.esc(ol) + '</label>';
          }).join('') + '</div>';
        break;
      case 'checkbox':
        input = '<label class="checkline"><input type="checkbox"' + (v ? ' checked' : '') + '> ' + U.esc(f.checkLabel || 'Yes') + '</label>';
        break;
      case 'image':
        if (f.multi) {
          const photos = Array.isArray(f.photos) ? f.photos : (v ? [{ id: 'one', src: v }] : []);
          APP._photoStash = APP._photoStash || {};
          APP._photoStash[f.k] = photos;   // the wiring reads this instead of re-embedding base64
          input = '<div class="img-field multi" data-multi>' +
            '<div class="multi-grid" data-mgrid>' + photos.map(function (p, i) {
              return '<div class="multi-item" data-pid="' + U.attr(p.id || i) + '">' +
                '<img src="' + U.attr(p.thumb || p.src) + '" alt="">' +
                '<button type="button" class="rm" data-rm="' + U.attr(p.id || i) + '" title="Remove">' + APP.ico('x') + '</button>' +
                '</div>';
            }).join('') + '</div>' +
            '<div class="row" style="gap:6px;margin-top:8px">' +
              '<span class="btn btn-sm filebtn">' + APP.ico('upload') + ' Add photos<input type="file" accept="image/*" multiple data-imginput data-multi></span>' +
              '<span class="tiny muted" data-count>' + photos.length + ' photo' + (photos.length === 1 ? '' : 's') + '</span>' +
            '</div>' +
            '<span class="tiny muted">The first photo is used as the cover. You can add as many as you like.</span>' +
            '</div>';
          break;
        }
        input = '<div class="img-field">' +
          '<div class="img-preview" data-preview>' + (v ? '<img src="' + U.attr(v) + '" alt="">' : 'No photo') + '</div>' +
          '<div class="row" style="gap:6px">' +
            '<span class="btn btn-sm filebtn">' + APP.ico('upload') + ' Upload<input type="file" accept="image/*" data-imginput></span>' +
            (v ? '<button class="btn btn-sm" type="button" data-clear>Remove</button>' : '') +
          '</div></div><input type="hidden" value="' + U.attr(typeof v === 'string' ? v : '') + '">';
        break;
      case 'file':
        input = '<div class="row" style="gap:8px"><span class="btn btn-sm filebtn">' + APP.ico('upload') + ' Choose file<input type="file" data-fileinput></span>' +
          '<span class="tiny muted" data-filename>' + (v && v.name ? U.esc(v.name) : 'No file attached') + '</span>' +
          (v && v.name ? '<button class="btn btn-sm" type="button" data-clearfile>Remove</button>' : '') + '</span></div>';
        break;
      case 'place':
        input = APP.placeFieldHTML(id, v, f.lat, f.lng, f.placeholder);
        break;
      case 'color':
        input = '<input type="color" id="' + id + '" value="' + U.attr(v || '#0f6fb8') + '">';
        break;
      case 'range':
        input = '<div class="range-row"><input type="range" id="' + id + '" min="' + (f.min != null ? f.min : 0) + '" max="' + (f.max != null ? f.max : 100) + '" step="' + (f.step || 1) + '" value="' + U.attr(v === '' ? (f.min || 0) : v) + '"><output class="small" data-out>' + U.esc(v) + '</output></div>';
        break;
      case 'number':
        input = '<input type="number" id="' + id + '" value="' + U.attr(v) + '" placeholder="' + U.attr(f.placeholder || '') + '"' +
          (f.min != null ? ' min="' + f.min + '"' : '') + (f.max != null ? ' max="' + f.max + '"' : '') + ' step="' + (f.step || 'any') + '">';
        break;
      case 'date':
        input = '<input type="date" id="' + id + '" value="' + U.attr(v) + '">';
        break;
      case 'time':
        input = '<input type="time" id="' + id + '" value="' + U.attr(v) + '">';
        break;
      case 'tel':
        input = '<input type="tel" id="' + id + '" value="' + U.attr(v) + '" placeholder="' + U.attr(f.placeholder || '') + '">';
        break;
      case 'url':
        input = '<input type="url" id="' + id + '" value="' + U.attr(v) + '" placeholder="' + U.attr(f.placeholder || 'https://') + '">';
        break;
      case 'email':
        input = '<input type="email" id="' + id + '" value="' + U.attr(v) + '">';
        break;
      default:
        input = '<input type="text" id="' + id + '" value="' + U.attr(v) + '" placeholder="' + U.attr(f.placeholder || '') + '">';
    }
    return '<div class="field' + span + '" data-k="' + U.attr(f.k) + '" data-type="' + U.attr(f.type || 'text') + '">' +
      (f.type === 'checkbox' ? '<span class="lbl">' + U.esc(f.label) + '</span>' : lbl) + input + hint + err + '</div>';
  }

  function readField(wrap, f) {
    const t = f.type || 'text';
    if (t === 'section') return null;
    if (t === 'checkbox') {
      const c = wrap.querySelector('input[type=checkbox]');
      return !!(c && c.checked);
    }
    if (t === 'multiselect') {
      return Array.prototype.slice.call(wrap.querySelectorAll('input[type=checkbox]:checked')).map(function (i) { return i.value; });
    }
    if (t === 'image') {
      if (wrap._photos) {
        wrap._photos = wrap._photos || [];
        return wrap._photos.length ? wrap._photos[0].src : '';
      }
      const h = wrap.querySelector('input[type=hidden]');
      return h ? h.value : '';
    }
    if (t === 'file') {
      return wrap._fileValue || null;
    }
    if (t === 'place') {
      const nameEl = wrap.querySelector('[data-placename]');
      const latEl = wrap.querySelector('[data-placelat]');
      const lngEl = wrap.querySelector('[data-placelng]');
      wrap._place = {
        lat: latEl && latEl.value !== '' ? Number(latEl.value) : null,
        lng: lngEl && lngEl.value !== '' ? Number(lngEl.value) : null
      };
      return nameEl ? nameEl.value.trim() : '';
    }
    const el = wrap.querySelector('input,select,textarea');
    if (!el) return '';
    if (t === 'number') {
      const v = el.value.trim();
      return v === '' ? '' : parseFloat(v);
    }
    if (t === 'range') return parseFloat(el.value);
    return el.value.trim();
  }

  // wire image/file inputs inside any container (called after form render)
  APP.wireFileFields = function (scope) {
    // multi-photo field: several files at once, first one is the cover
    scope.querySelectorAll('.field[data-type=image] .img-field.multi').forEach(function (box) {
      const wrap = box.closest('.field');
      const grid = box.querySelector('[data-mgrid]');
      const count = box.querySelector('[data-count]');
      const inp = box.querySelector('[data-imginput]');
      wrap._photos = ((APP._photoStash || {})[wrap.dataset.k] || []).slice();
      const refresh = function () {
        if (count) count.textContent = wrap._photos.length + ' photo' + (wrap._photos.length === 1 ? '' : 's');
        if (!grid) return;
        grid.innerHTML = wrap._photos.map(function (p, i) {
          return '<div class="multi-item" data-pid="' + U.attr(p.id || i) + '">' +
            '<img src="' + U.attr(p.thumb || p.src) + '" alt="">' +
            '<button type="button" class="rm" data-rm="' + U.attr(p.id || i) + '" title="Remove">' + APP.ico('x') + '</button>' +
            '</div>';
        }).join('');
        grid.querySelectorAll('[data-rm]').forEach(function (b) {
          b.addEventListener('click', function () {
            const pid = b.dataset.rm;
            wrap._photos = wrap._photos.filter(function (p, i) { return String(p.id || i) !== pid; });
            refresh();
          });
        });
      };
      refresh();
      if (inp) inp.addEventListener('change', function () {
        const files = Array.prototype.slice.call(inp.files || []);
        inp.value = '';
        if (!files.length) return;
        let i = 0;
        const step = function () {
          if (i >= files.length) { refresh(); return; }
          const f = files[i++];
          APP.photoFromFile(f).then(function (ph) {
            ph.id = U.uid('ph');
            wrap._photos.push(ph);
            refresh();
          }).catch(function (e) { APP.toast(e.message, 'err'); }).then(step);
        };
        step();
      });
    });

    scope.querySelectorAll('.field[data-type=image]:not(:has(.img-field.multi))').forEach(function (wrap) {
      const inp = wrap.querySelector('[data-imginput]');
      const hidden = wrap.querySelector('input[type=hidden]');
      const prev = wrap.querySelector('[data-preview]');
      if (inp) inp.addEventListener('change', function () {
        const file = inp.files && inp.files[0];
        if (!file) return;
        U.readImage(file, 1400, 0.72).then(function (data) {
          hidden.value = data;
          prev.innerHTML = '<img src="' + data + '" alt="">';
          let clr = wrap.querySelector('[data-clear]');
          if (!clr) {
            clr = document.createElement('button');
            clr.type = 'button'; clr.className = 'btn btn-sm'; clr.setAttribute('data-clear', ''); clr.textContent = 'Remove';
            clr.addEventListener('click', function () {
              hidden.value = ''; prev.innerHTML = 'No photo'; clr.remove();
            });
            inp.closest('.row').appendChild(clr);
          }
        }).catch(function (e) { APP.toast(e.message, 'err'); inp.value = ''; });
      });
      const clr = wrap.querySelector('[data-clear]');
      if (clr) clr.addEventListener('click', function () {
        hidden.value = ''; prev.innerHTML = 'No photo'; clr.remove();
        if (inp) inp.value = '';
      });
    });
    scope.querySelectorAll('.field[data-type=file]').forEach(function (wrap) {
      const inp = wrap.querySelector('[data-fileinput]');
      const label = wrap.querySelector('[data-filename]');
      if (!inp) return;
      inp.addEventListener('change', function () {
        const file = inp.files && inp.files[0];
        if (!file) return;
        U.readFileAsDataURL(file, 5 * 1024 * 1024).then(function (r) {
          wrap._fileValue = r;
          if (label) label.textContent = r.name + ' · ' + Math.round(r.size / 1024) + ' KB';
        }).catch(function (e) { APP.toast(e.message, 'err'); inp.value = ''; });
      });
      const clr = wrap.querySelector('[data-clearfile]');
      if (clr) clr.addEventListener('click', function () {
        wrap._fileValue = null;
        if (label) label.textContent = 'No file attached';
        inp.value = '';
        clr.remove();
      });
    });
    scope.querySelectorAll('.field[data-type=range]').forEach(function (wrap) {
      const r = wrap.querySelector('input[type=range]');
      const o = wrap.querySelector('[data-out]');
      if (r && o) r.addEventListener('input', function () { o.textContent = r.value; });
    });
  };
  const origOpenModal = APP.openModal;
  APP.openModal = function (opts) {
    const m = origOpenModal(opts);
    APP.wireFileFields(m.el);
    return m;
  };

  /* ------------------------------------------------------------- constants */
  APP.ACT_CATS = [
    { v: 'sightseeing', l: 'Sightseeing', e: '🏛' },
    { v: 'attraction', l: 'Tourist attraction', e: '🗼' },
    { v: 'shopping', l: 'Shopping', e: '🛍' },
    { v: 'adventure', l: 'Adventure', e: '🧭' },
    { v: 'entertainment', l: 'Entertainment', e: '🎭' },
    { v: 'religious', l: 'Religious place', e: '🛕' },
    { v: 'museum', l: 'Museum', e: '🏺' },
    { v: 'beach', l: 'Beach', e: '🏖' },
    { v: 'park', l: 'Park / nature', e: '🌳' },
    { v: 'restaurant', l: 'Restaurant', e: '🍽' },
    { v: 'hotel', l: 'Hotel', e: '🏨' },
    { v: 'transport', l: 'Transportation', e: '🚌' },
    { v: 'other', l: 'Other', e: '📍' }
  ];
  APP.CAT_ICONS = {
    sightseeing: 'pin', attraction: 'star', shopping: 'bag', adventure: 'globe', entertainment: 'star',
    religious: 'pin', museum: 'file', beach: 'sun', park: 'globe', restaurant: 'food', hotel: 'bed',
    transport: 'plane', other: 'pin'
  };
  APP.catIcon = function (v) { return APP.ico(APP.CAT_ICONS[v] || 'pin'); };
  APP.kindIcon = function (k) {
    return APP.ico({ activity: 'pin', meal: 'food', stay: 'bed', move: 'plane', day: 'days', note: 'bell', shop: 'bag' }[k] || 'pin');
  };
  APP.catMeta = function (v) {
    return APP.ACT_CATS.find(function (c) { return c.v === v; }) || APP.ACT_CATS[APP.ACT_CATS.length - 1];
  };
  APP.MEALS = [
    { v: 'breakfast', l: 'Breakfast', e: '🍳' },
    { v: 'morning', l: 'Morning snacks', e: '🥐' },
    { v: 'lunch', l: 'Lunch', e: '🍛' },
    { v: 'evening', l: 'Evening snacks', e: '🍵' },
    { v: 'dinner', l: 'Dinner', e: '🍽' },
    { v: 'latenight', l: 'Late-night food', e: '🌙' },
    { v: 'coffee', l: 'Coffee & refreshments', e: '☕' }
  ];
  APP.mealMeta = function (v) {
    return APP.MEALS.find(function (m) { return m.v === v; }) || { v: v, l: v || 'Meal', e: '🍽' };
  };
  APP.EXPENSE_CATS = ['Flights', 'Train tickets', 'Buses', 'Taxis', 'Local transport', 'Fuel', 'Accommodation',
    'Breakfast', 'Lunch', 'Dinner', 'Snacks', 'Shopping', 'Goodies & souvenirs', 'Attractions',
    'Adventure activities', 'Entertainment', 'Insurance', 'Visa & documentation', 'Medical', 'Miscellaneous'];
  APP.TRANSPORT_TYPES = ['Flight', 'Train', 'Bus', 'Rental car', 'Private vehicle', 'Taxi', 'Ferry', 'Cruise', 'Local transport', 'Other'];
  APP.TRAVELLER_TYPES = ['Adult', 'Child', 'Senior'];
  APP.TRIP_CATEGORIES = ['Family holiday', 'Solo travel', 'Friends / group', 'Honeymoon', 'Business trip', 'Road trip',
    'International vacation', 'Weekend getaway', 'Religious / pilgrimage', 'Adventure trip', 'Multi-city travel', 'Other'];
  APP.CURRENCIES = ['INR', 'USD', 'EUR', 'GBP', 'AED', 'SGD', 'THB', 'JPY', 'AUD', 'CAD', 'LKR', 'NPR', 'MYR', 'IDR'];
  APP.DOC_CATS = ['Flight ticket', 'Train / bus ticket', 'Hotel confirmation', 'Insurance', 'Visa', 'Reservation', 'Map', 'Other'];
  APP.PACK_CATS = ['Clothing', 'Footwear', 'Toiletries', 'Electronics', 'Chargers', 'Travel documents', 'Medicines',
    'Personal accessories', 'Baby essentials', 'Adventure equipment', 'Custom'];
  APP.PRIORITIES = ['High', 'Medium', 'Low'];
  APP.STATUSES = [
    { v: 'planning', l: 'Planning' },
    { v: 'upcoming', l: 'Upcoming' },
    { v: 'ongoing', l: 'Ongoing' },
    { v: 'completed', l: 'Completed' },
    { v: 'archived', l: 'Archived' }
  ];

  /* ------------------------------------------------------------ trip helpers */
  APP.emptyTrip = function (data) {
    const t = Object.assign({
      id: U.uid('trip'),
      title: '', country: '', region: '', city: '', destinations: [],
      fromLocation: '', departDate: U.todayISO(), departTime: '09:00',
      returnDate: U.addDays(U.todayISO(), 4), returnTime: '18:00',
      category: 'Family holiday', description: '', cover: '', notes: '',
      currency: 'INR', budget: 0, dailyBudget: 0, emergencyFund: 0,
      status: 'planning', organiserId: null, sample: false,
      travellers: [], days: [], meals: [], expenses: [], shopping: [],
      transport: [], stays: [], documents: [], packing: [], notesList: [],
      gallery: [], createdAt: new Date().toISOString(), updatedAt: new Date().toISOString()
    }, data || {});
    return t;
  };
  APP.trip = function (id) {
    const tid = id || APP.prefs.activeTripId;
    return (APP.trips || []).find(function (t) { return t.id === tid; }) || null;
  };
  APP.activeTrip = function () { return APP.trip(); };
  APP.duration = function (t) {
    if (!t || !t.departDate || !t.returnDate) return 0;
    return Math.max(0, U.diffDays(t.departDate, t.returnDate)) + 1;
  };
  APP.allActivities = function (t) {
    const out = [];
    (t.days || []).forEach(function (d) {
      (d.activities || []).forEach(function (a) { out.push(Object.assign({}, a, { dayId: d.id, dayDate: d.date })); });
    });
    return out.sort(function (a, b) {
      return (a.startDate || '') + (a.startTime || '') < (b.startDate || '') + (b.startTime || '') ? -1 : 1;
    });
  };
  /** Money typed on activities, transport, stays, meals and shopping as the ACTUAL amount. */
  APP.spentItems = function (t) {
    if (!t) return 0;
    let total = 0;
    (t.days || []).forEach(function (d) {
      (d.activities || []).forEach(function (a) { total += U.num(a.actCost); });
    });
    (t.transport || []).forEach(function (x) { total += U.num(x.actFare); });
    (t.stays || []).forEach(function (x) { total += U.num(x.actPrice); });
    (t.meals || []).forEach(function (x) { total += U.num(x.actCost || x.actPrice); });
    (t.shopping || []).forEach(function (x) { total += U.num(x.actPrice); });
    return total;
  };

  /** Everything actually spent: the expense ledger plus the actual amounts on items. */
  APP.spent = function (t) {
    if (!t) return 0;
    const ledger = (t.expenses || []).reduce(function (s, e) {
      return s + U.num(e.actual !== '' && e.actual != null ? e.actual : e.amount);
    }, 0);
    return ledger + APP.spentItems(t);
  };

  /** Where the actual money came from, so a double entry is easy to spot. */
  APP.spentBreakdown = function (t) {
    const out = { expenses: 0, activities: 0, transport: 0, stays: 0, meals: 0, shopping: 0, total: 0 };
    if (!t) return out;
    out.expenses = APP.spentFromExpenses(t);
    (t.days || []).forEach(function (d) {
      (d.activities || []).forEach(function (a) { out.activities += U.num(a.actCost); });
    });
    (t.transport || []).forEach(function (x) { out.transport += U.num(x.actFare); });
    (t.stays || []).forEach(function (x) { out.stays += U.num(x.actPrice); });
    (t.meals || []).forEach(function (x) { out.meals += U.num(x.actCost || x.actPrice); });
    (t.shopping || []).forEach(function (x) { out.shopping += U.num(x.actPrice); });
    out.total = out.expenses + out.activities + out.transport + out.stays + out.meals + out.shopping;
    return out;
  };

  APP.spentFromExpenses = function (t) {
    return (t && t.expenses || []).reduce(function (s, e) {
      return s + U.num(e.actual !== '' && e.actual != null ? e.actual : e.amount);
    }, 0);
  };
  APP.plannedSpend = function (t) {
    return (t.expenses || []).reduce(function (s, e) { return s + U.num(e.planned !== '' && e.planned != null ? e.planned : e.amount); }, 0);
  };
  /** How an activity category lands in the budget. */
  const CAT_TO_BUDGET = {
    restaurant: 'Food & Dining', hotel: 'Accommodation', transport: 'Transport',
    shopping: 'Shopping', beach: 'Attractions & sightseeing', religious: 'Attractions & sightseeing',
    museum: 'Attractions & sightseeing', park: 'Attractions & sightseeing',
    entertainment: 'Entertainment', adventure: 'Adventure activities', attraction: 'Attractions & sightseeing',
    sightseeing: 'Attractions & sightseeing'
  };

  APP.byCategory = function (t) {
    const map = {};
    const add = function (k, v) { if (v) map[k] = (map[k] || 0) + v; };
    (t.expenses || []).forEach(function (e) {
      add(e.category || 'Miscellaneous', U.num(e.actual !== '' && e.actual != null ? e.actual : e.amount));
    });
    // actual amounts typed on items count too, so the chart matches the total
    (t.days || []).forEach(function (d) {
      (d.activities || []).forEach(function (a) {
        add(CAT_TO_BUDGET[a.category] || 'Attractions & sightseeing', U.num(a.actCost));
      });
    });
    (t.transport || []).forEach(function (x) { add('Transport', U.num(x.actFare)); });
    (t.stays || []).forEach(function (x) { add('Accommodation', U.num(x.actPrice)); });
    (t.meals || []).forEach(function (x) { add('Food & Dining', U.num(x.actCost || x.actPrice)); });
    (t.shopping || []).forEach(function (x) { add('Shopping', U.num(x.actPrice)); });
    return map;
  };
  APP.completion = function (t) {
    const acts = APP.allActivities(t);
    if (!acts.length) return 0;
    return Math.round((acts.filter(function (a) { return a.done; }).length / acts.length) * 100);
  };
  APP.statusMeta = function (s) {
    return APP.STATUSES.find(function (x) { return x.v === s; }) || APP.STATUSES[0];
  };
  APP.tripStatus = function (t) {
    if (t.status === 'archived') return 'archived';
    const today = U.todayISO();
    if (t.returnDate && today > t.returnDate) return 'completed';
    if (t.departDate && today >= t.departDate && (!t.returnDate || today <= t.returnDate)) return 'ongoing';
    return t.status === 'completed' ? 'completed' : 'upcoming';
  };
  APP.countdown = function (t) {
    const today = U.todayISO();
    if (!t.departDate) return '';
    const d = U.diffDays(today, t.departDate);
    if (d > 0) return d === 1 ? 'Tomorrow' : 'In ' + d + ' days';
    const r = U.diffDays(today, t.returnDate);
    if (d <= 0 && r >= 0) return 'Happening now';
    return Math.abs(r) === 1 ? 'Ended yesterday' : 'Ended ' + Math.abs(r) + ' days ago';
  };

  /* ------------------------------------------------------------ persistence */
  APP.saveTrip = function (trip, silent) {
    if (!trip) return Promise.resolve(false);
    trip.updatedAt = new Date().toISOString();
    const i = APP.trips.findIndex(function (t) { return t.id === trip.id; });
    if (i >= 0) APP.trips[i] = trip; else APP.trips.push(trip);
    setSaveState('Saving…');
    return Store.put(trip).then(function (ok) {
      setSaveState(ok ? 'Saved ' + new Date().toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' }) : 'Save failed');
      if (!silent) APP.renderTripSwitch();
      return ok;
    });
  };
  APP.removeTrip = function (id) {
    const snapshot = APP.trips.slice();
    const prevActive = APP.prefs.activeTripId;
    APP.trips = APP.trips.filter(function (t) { return t.id !== id; });
    if (APP.prefs.activeTripId === id) {
      APP.prefs.activeTripId = APP.trips[0] ? APP.trips[0].id : null;
      APP.savePrefs();
    }
    return Store.del(id).then(function (ok) {
      if (ok === false) {
        // the delete did not stick: put the trip back so the screen matches the data
        APP.trips = snapshot;
        APP.prefs.activeTripId = prevActive;
        APP.savePrefs();
        APP.toast('That trip could not be deleted — nothing was removed.', 'err', 6000);
        APP.renderView();
        return false;
      }
      APP.renderTripSwitch();
      return true;
    });
  };
  function setSaveState(txt) {
    const el = U.byId('save-state');
    if (!el) return;
    el.textContent = txt;
    el.classList.add('flash');
    clearTimeout(setSaveState._t);
    setSaveState._t = setTimeout(function () { el.classList.remove('flash'); }, 1400);
  }
  APP.setSaveState = setSaveState;

  /* ---------------------------------------------------------------- routing */
  const NAV = (APP.NAV = [
    { id: 'dashboard', label: 'Dashboard', icon: 'home' },
    { id: 'trips', label: 'My Trips', icon: 'suitcase' },
    { id: 'stats', label: 'Travel Stats', icon: 'chart' },
    { sep: true },
    { id: 'itinerary', label: 'Itinerary', icon: 'days', trip: true },
    { id: 'travellers', label: 'Travellers', icon: 'users', trip: true },
    { id: 'destinations', label: 'Destinations', icon: 'pin', trip: true },
    { id: 'transport', label: 'Transport', icon: 'plane', trip: true },
    { id: 'accommodation', label: 'Accommodation', icon: 'bed', trip: true },
    { id: 'food', label: 'Food Planner', icon: 'food', trip: true },
    { id: 'budget', label: 'Budget & Expenses', icon: 'wallet', trip: true },
    { id: 'shopping', label: 'Shopping & Goodies', icon: 'bag', trip: true },
    { id: 'packing', label: 'Packing Checklist', icon: 'checkSquare', trip: true },
    { id: 'documents', label: 'Documents', icon: 'file', trip: true },
    { id: 'calendar', label: 'Travel Calendar', icon: 'days', trip: true },
    { id: 'gallery', label: 'Photo Gallery', icon: 'image', trip: true },
    { id: 'notes', label: 'Notes & Reminders', icon: 'bell', trip: true },
    { sep: true },
    { id: 'assistant', label: 'Assistant', icon: 'globe' },
    { id: 'io', label: 'Import / Export', icon: 'download' },
    { id: 'manual', label: 'User Manual', icon: 'file' },
    { id: 'admin', label: 'Admin Dashboard', icon: 'users', admin: true },
    { sep: true },
    { id: 'settings', label: 'Settings & Themes', icon: 'settings' }
  ]);
  const TITLES = {
    dashboard: ['Dashboard', 'Everything for your journey in one place'],
    trips: ['My Trips', 'Create, duplicate and manage every journey'],
    stats: ['Travel statistics', 'Yearly summaries, favourites and completion'],
    itinerary: ['Itinerary', 'Day-by-day plan with exact times, places and costs'],
    travellers: ['Travellers', 'Who is coming, and who is the organiser'],
    destinations: ['Destinations', 'Places you will visit, on a map'],
    transport: ['Transportation', 'Flights, trains, buses, taxis and ferries'],
    accommodation: ['Accommodation', 'Hotels, homestays and check-in details'],
    food: ['Food Planner', 'Meals, cafés and must-try local dishes'],
    budget: ['Budget & Expenses', 'Planned budget, actual spending and contributions'],
    shopping: ['Shopping & Goodies', 'Souvenirs, gifts and local specialities'],
    packing: ['Packing Checklist', 'Everything to pack, with progress'],
    documents: ['Documents', 'Tickets, bookings and confirmations'],
    calendar: ['Travel Calendar', 'All events by month, week and day'],
    gallery: ['Photo Gallery', 'Trip photographs and memories'],
    notes: ['Notes & Reminders', 'Notebook, reminders and emergency info'],
    assistant: ['Assistant', 'Ask a question, or say what to add'],
    io: ['Import / Export', 'Move trips between devices, build reports, keep backups'],
    manual: ['User manual', 'How to sign in, plan a trip and export it'],
    admin: ['Admin dashboard', 'Accounts, activity and account controls'],
    settings: ['Settings & Themes', 'Appearance, formats, data and backup']
  };
  APP.route = 'dashboard';
  APP.setRoute = function (route, opts) {
    const known = NAV.filter(function (n) { return !n.sep; }).map(function (n) { return n.id; });
    if (known.indexOf(route) === -1) route = 'dashboard';
    APP.route = route;
    APP.prefs.route = route;
    APP.savePrefs();
    renderNav();
    renderTopbar();
    APP.renderView();
    if (!opts || !opts.noScroll) {
      const v = U.byId('view');
      if (v) v.scrollTop = 0;
      window.scrollTo({ top: 0, behavior: 'instant' in window ? 'instant' : 'auto' });
    }
    closeSidebar();
    if (location.hash !== '#/' + route) {
      try { history.replaceState(null, '', '#/' + route); } catch (e) {}
    }
  };

  APP.renderView = function () {
    const view = U.byId('view');
    if (!view) return;
    const fn = APP.views[APP.route] || APP.views.dashboard;
    let html = '';
    try {
      html = fn() || '';
    } catch (e) {
      console.error('View error', APP.route, e);
      html = '<div class="card"><div class="banner danger">' + APP.ico('alert') +
        '<div><strong>Something went wrong showing this section.</strong><br>' + U.esc(e.message) +
        '<br><button class="btn btn-sm" style="margin-top:8px" onclick="APP.setRoute(\'dashboard\')">Back to dashboard</button></div></div></div>';
    }
    view.innerHTML = html;
    if (APP.afterRender) {
      try { APP.afterRender(APP.route); } catch (e) { console.error('afterRender', e); }
    }
  };

  function renderNav() {
    const nav = U.byId('nav');
    if (!nav) return;
    nav.innerHTML = NAV.filter(function (n) {
      return !(n.admin && !(APP.isAdmin && APP.isAdmin()));
    }).map(function (n) {
      if (n.sep) return '<div class="nav-sep"></div>';
      const active = APP.route === n.id ? ' class="active" aria-current="page"' : '';
      return '<a href="#/' + n.id + '" data-route="' + n.id + '"' + active + '>' + APP.ico(n.icon) + '<span>' + n.label + '</span></a>';
    }).join('');
    nav.querySelectorAll('a').forEach(function (a) {
      a.addEventListener('click', function (e) {
        e.preventDefault();
        APP.setRoute(a.dataset.route);
      });
    });
  }
  APP.renderNav = renderNav;

  function renderTopbar() {
    const t = TITLES[APP.route] || TITLES.dashboard;
    const h = U.byId('topbar-title');
    if (h) h.innerHTML = '<h1>' + U.esc(t[0]) + '</h1><span class="muted tiny">' + U.esc(t[1]) + '</span>';
    document.title = t[0] + ' · Travel Itinerary Builder';
  }
  APP.renderTripSwitch = function () {
    const box = U.byId('trip-switch');
    if (!box) return;
    const navItem = NAV.find(function (n) { return n.id === APP.route; });
    if (!navItem || !navItem.trip || !APP.trips.length) { box.innerHTML = ''; return; }
    const opts = APP.trips.map(function (tr) {
      return '<option value="' + U.attr(tr.id) + '"' + (tr.id === APP.prefs.activeTripId ? ' selected' : '') + '>' +
        U.esc(tr.title || 'Untitled trip') + '</option>';
    }).join('');
    box.innerHTML = '<select aria-label="Switch trip">' + opts + '</select>';
    box.querySelector('select').addEventListener('change', function (e) {
      APP.prefs.activeTripId = e.target.value;
      APP.savePrefs();
      APP.renderView();
      APP.renderTripSwitch();
    });
  };

  function closeSidebar() {
    const sb = U.byId('sidebar'), sc = U.byId('scrim'), b = U.byId('btn-menu');
    if (sb) sb.classList.remove('open');
    if (sc) sc.hidden = true;
    if (b) b.setAttribute('aria-expanded', 'false');
  }
  APP.closeSidebar = closeSidebar;

  /* --------------------------------------------------------------- sidebar */
  APP.initShell = function () {
    U.byId('brand-mark').innerHTML = APP.ico('globe');
    U.byId('btn-menu').innerHTML = APP.ico('menu');
    U.byId('fab').innerHTML = APP.ico('plus');
    U.byId('btn-theme').innerHTML = APP.prefs.theme === 'dark' ? APP.ico('sun') : APP.ico('moon');

    U.byId('btn-menu').addEventListener('click', function () {
      const sb = U.byId('sidebar'), sc = U.byId('scrim'), b = this;
      const open = !sb.classList.contains('open');
      sb.classList.toggle('open', open);
      sc.hidden = !open;
      b.setAttribute('aria-expanded', String(open));
    });
    U.byId('scrim').addEventListener('click', closeSidebar);

    U.byId('btn-theme').addEventListener('click', function () {
      APP.prefs.theme = APP.prefs.theme === 'dark' ? 'light' : 'dark';
      APP.savePrefs();
      APP.applyTheme();
      this.innerHTML = APP.prefs.theme === 'dark' ? APP.ico('sun') : APP.ico('moon');
      APP.renderView();
    });

    U.byId('btn-demo').addEventListener('click', function () {
      APP.loadSampleTrip().then(function (t) {
        if (t) {
          APP.prefs.activeTripId = t.id;
          APP.savePrefs();
          APP.setRoute('itinerary');
          APP.toast('Sample trip loaded — edit or delete it any time.', 'ok', 4000);
        }
      });
    });

    U.byId('fab').addEventListener('click', function () { APP.quickAdd(); });

    const search = U.byId('global-search');
    search.addEventListener('input', U.debounce(function () { APP.runSearch(search.value); }, 180));
    search.addEventListener('focus', function () { if (search.value.trim()) APP.runSearch(search.value); });
    search.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') { search.value = ''; APP.runSearch(''); search.blur(); }
      if (e.key === 'Enter') {
        const first = U.byId('search-results').querySelector('button');
        if (first) first.click();
      }
    });
    document.addEventListener('click', function (e) {
      const p = U.byId('search-results');
      if (!p || p.hidden) return;
      if (!p.contains(e.target) && e.target !== search) { p.hidden = true; }
    });
    document.addEventListener('keydown', function (e) {
      if ((e.ctrlKey || e.metaKey) && e.key === 'k') { e.preventDefault(); search.focus(); search.select(); }
    });

    window.addEventListener('hashchange', function () {
      const r = (location.hash || '').replace(/^#\/?/, '') || 'dashboard';
      if (r !== APP.route) APP.setRoute(r, { noScroll: true });
    });
  };

  /* ----------------------------------------------------------- global search */
  APP.runSearch = function (q) {
    const panel = U.byId('search-results');
    q = (q || '').trim().toLowerCase();
    if (q.length < 2) { panel.hidden = true; panel.innerHTML = ''; return; }
    const hits = [];
    APP.trips.forEach(function (t) {
      const tripHit = function (label, meta, route, extra) {
        hits.push({ label: label, meta: meta, tripId: t.id, route: route, extra: extra });
      };
      if ((t.title + ' ' + t.city + ' ' + t.country + ' ' + t.region + ' ' + t.description).toLowerCase().indexOf(q) !== -1)
        tripHit(t.title || 'Untitled trip', 'Trip · ' + (t.city || t.country || ''), 'itinerary');
      (t.days || []).forEach(function (d) {
        if ((d.title + ' ' + d.location + ' ' + d.date + ' ' + (d.notes || '')).toLowerCase().indexOf(q) !== -1)
          tripHit(d.title || ('Day ' + (d.date || '')), 'Day · ' + U.fmtShort(d.date) + ' · ' + (t.title || ''), 'itinerary', { dayId: d.id });
        (d.activities || []).forEach(function (a) {
          if ((a.title + ' ' + a.location + ' ' + a.address + ' ' + (a.description || '') + ' ' + (a.notes || '')).toLowerCase().indexOf(q) !== -1)
            tripHit(a.title || 'Activity', 'Activity · ' + U.fmtShort(a.startDate || d.date) + ' · ' + (t.title || ''), 'itinerary', { dayId: d.id, actId: a.id });
        });
      });
      [['meals', 'Meal', 'food'], ['expenses', 'Expense', 'budget'], ['shopping', 'Shopping item', 'shopping'],
       ['transport', 'Transport', 'transport'], ['stays', 'Stay', 'accommodation'], ['travellers', 'Traveller', 'travellers'],
       ['notesList', 'Note', 'notes'], ['documents', 'Document', 'documents'], ['packing', 'Packing item', 'packing']]
        .forEach(function (pair) {
          (t[pair[0]] || []).forEach(function (it) {
            const blob = Object.values(it).filter(function (v) { return typeof v === 'string'; }).join(' ');
            if (blob.toLowerCase().indexOf(q) !== -1) {
              const name = it.title || it.name || it.place || it.from || 'Item';
              tripHit(name, pair[1] + ' · ' + (t.title || ''), pair[2]);
            }
          });
        });
    });
    const seen = {};
    const uniq = hits.filter(function (h) {
      const k = h.tripId + h.route + h.label;
      if (seen[k]) return false;
      seen[k] = 1; return true;
    }).slice(0, 40);
    if (!uniq.length) {
      panel.innerHTML = '<div class="sr-group">No matches</div><div class="small muted" style="padding:6px 10px 10px">Nothing found for “' + U.esc(q) + '”. Try another word.</div>';
      panel.hidden = false;
      return;
    }
    const groups = {};
    uniq.forEach(function (h) { (groups[h.meta.split(' · ')[0]] = groups[h.meta.split(' · ')[0]] || []).push(h); });
    panel.innerHTML = Object.keys(groups).map(function (g) {
      return '<div class="sr-group">' + U.esc(g) + 's</div>' + groups[g].map(function (h, i) {
        return '<button type="button" data-i="' + uniq.indexOf(h) + '"><span>' + APP.ico('search', 'tiny-ico') +
          '</span><span style="min-width:0"><strong style="font-weight:600">' + U.esc(h.label) + '</strong>' +
          '<span class="smeta" style="display:block">' + U.esc(h.meta) + '</span></span></button>';
      }).join('');
    }).join('');
    panel.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        const h = uniq[+b.dataset.i];
        panel.hidden = true;
        APP.prefs.activeTripId = h.tripId;
        APP.savePrefs();
        if (h.extra && h.extra.dayId) APP.itinDay = h.extra.dayId;
        APP.setRoute(h.route);
        APP.renderTripSwitch();
      });
    });
    panel.hidden = false;
  };

  /* ------------------------------------------------------------------ boot */
  APP.boot = function () {
    APP.loadPrefs();
    APP.applyTheme();
    APP.initShell();
    APP.views = APP.views || {};
    return Store.open().then(function () { return Store.all(); }).then(function (trips) {
      APP.trips = (trips || []).sort(function (a, b) {
        return (a.departDate || '') < (b.departDate || '') ? 1 : -1;
      });
      if (!APP.prefs.activeTripId || !APP.trips.some(function (t) { return t.id === APP.prefs.activeTripId; })) {
        APP.prefs.activeTripId = APP.trips[0] ? APP.trips[0].id : null;
        APP.savePrefs();
      }
      const r = (location.hash || '').replace(/^#\/?/, '');
      APP.route = (r && TITLES[r]) ? r : 'dashboard';
      renderNav();
      renderTopbar();
      APP.renderTripSwitch();
      APP.renderView();
      const st = U.byId('stamp-text');
      if (st) st.textContent = 'Travel Itinerary Builder v' + APP.version + ' · ' + APP.built;
      if (Store.mode === 'local') {
        console.warn('IndexedDB unavailable — using localStorage fallback.');
      }
      window.addEventListener('beforeunload', function () {
        if (APP.dirtyTrip) { try { Store.put(APP.dirtyTrip); } catch (e) {} }
      });
    }).catch(function (e) {
      console.error(e);
      APP.trips = [];
      APP.renderView();
      APP.toast('Could not open local storage — changes may not persist.', 'err', 6000);
    });
  };
})();


