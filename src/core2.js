/* =====================================================================
   Core v2 — schema, migrations, preferences, theme engine, formatters
   Extends core.js without rewriting it.
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;

  APP.version = '2.0.0';
  APP.built = '12 Dec 2026';
  APP.SCHEMA = 2;
  APP.schemaVersion = 2;

  /* ------------------------------------------------------------ currencies */
  APP.CURRENCY_INFO = {
    INR: { symbol: '₹', name: 'Indian rupee', locale: 'en-IN' },
    USD: { symbol: '$', name: 'US dollar', locale: 'en-US' },
    EUR: { symbol: '€', name: 'Euro', locale: 'de-DE' },
    GBP: { symbol: '£', name: 'Pound sterling', locale: 'en-GB' },
    AED: { symbol: 'AED', name: 'UAE dirham', locale: 'en-AE' },
    SGD: { symbol: 'S$', name: 'Singapore dollar', locale: 'en-SG' },
    THB: { symbol: '฿', name: 'Thai baht', locale: 'th-TH' },
    JPY: { symbol: '¥', name: 'Japanese yen', locale: 'ja-JP' },
    AUD: { symbol: 'A$', name: 'Australian dollar', locale: 'en-AU' },
    CAD: { symbol: 'C$', name: 'Canadian dollar', locale: 'en-CA' },
    LKR: { symbol: 'Rs', name: 'Sri Lankan rupee', locale: 'en-LK' },
    NPR: { symbol: 'Rs', name: 'Nepalese rupee', locale: 'ne-NP' },
    MYR: { symbol: 'RM', name: 'Malaysian ringgit', locale: 'ms-MY' },
    IDR: { symbol: 'Rp', name: 'Indonesian rupiah', locale: 'id-ID' },
    CHF: { symbol: 'CHF', name: 'Swiss franc', locale: 'de-CH' },
    CNY: { symbol: '¥', name: 'Chinese yuan', locale: 'zh-CN' },
    KRW: { symbol: '₩', name: 'South Korean won', locale: 'ko-KR' },
    ZAR: { symbol: 'R', name: 'South African rand', locale: 'en-ZA' },
    BRL: { symbol: 'R$', name: 'Brazilian real', locale: 'pt-BR' },
    TRY: { symbol: '₺', name: 'Turkish lira', locale: 'tr-TR' },
    VND: { symbol: '₫', name: 'Vietnamese dong', locale: 'vi-VN' },
    NZD: { symbol: 'NZ$', name: 'New Zealand dollar', locale: 'en-NZ' },
    SEK: { symbol: 'kr', name: 'Swedish krona', locale: 'sv-SE' },
    MXN: { symbol: 'MX$', name: 'Mexican peso', locale: 'es-MX' }
  };
  APP.CURRENCIES = Object.keys(APP.CURRENCY_INFO);

  /* ----------------------------------------------------------- preferences */
  const PREFS_KEY = 'tib.prefs.v2';
  const PREFS_V1 = 'tib.prefs.v1';
  const DEFAULT_PREFS = {
    theme: 'light',                 // light | dark | system
    accent: '#0f6fb8',
    accent2: '#0f9e93',
    surface: '',                    // blank = follow preset
    textColour: '',
    bgColour: '',
    preset: 'ocean',
    font: 'sans',
    cardStyle: 'default',
    bgImage: '',
    bgOpacity: 0.35,
    bgBlur: 0,
    bgPos: 'center',
    textSize: 'md',                 // sm | md | lg
    activeTripId: null,
    route: 'dashboard',
    currency: 'INR',
    savedThemes: [],                // [{id,name,colours:{...}}]
    formats: { clock: '24', dateOrder: 'dmy', weekStart: 1, numberLocale: 'en-IN' },
    notifyReminders: false,
    lastExport: null,
    reduceMotion: false
  };
  APP.DEFAULT_PREFS = DEFAULT_PREFS;
  APP.prefs = Object.assign({}, DEFAULT_PREFS);

  APP.loadPrefs = function () {
    let stored = null;
    try {
      stored = JSON.parse(localStorage.getItem(PREFS_KEY) || 'null');
      if (!stored) stored = JSON.parse(localStorage.getItem(PREFS_V1) || 'null'); // migrate v1 prefs
    } catch (e) { stored = null; }
    const p = Object.assign({}, DEFAULT_PREFS, stored || {});
    p.formats = Object.assign({}, DEFAULT_PREFS.formats, (stored && stored.formats) || {});
    p.savedThemes = Array.isArray(p.savedThemes) ? p.savedThemes : [];
    if (p.theme === 'system' && !stored) p.theme = 'light';
    APP.prefs = p;
    APP.savePrefs();
  };
  APP.savePrefs = function () {
    try { localStorage.setItem(PREFS_KEY, JSON.stringify(APP.prefs)); } catch (e) {
      APP.toast('Could not save preferences — browser storage is full or blocked.', 'err', 5000);
    }
  };

  /* ------------------------------------------------------------- formatters */
  function clock24() { return (APP.prefs.formats && APP.prefs.formats.clock) === '24'; }
  function dateOrder() { return (APP.prefs.formats && APP.prefs.formats.dateOrder) || 'dmy'; }

  U.fmtTime = function (t) {
    if (!t) return '';
    const m = /^(\d{1,2}):(\d{2})/.exec(t);
    if (!m) return t;
    let h = +m[1];
    const mm = m[2];
    if (clock24()) return String(h).padStart(2, '0') + ':' + mm;
    const ap = h >= 12 ? 'PM' : 'AM';
    h = h % 12 || 12;
    return h + ':' + mm + ' ' + ap;
  };
  U.fmtDate = function (isoStr, opts) {
    const d = U.parseISO(isoStr);
    if (!d) return isoStr || '—';
    const o = opts || {};
    const dow = o.dow === false ? '' : U.DOW[d.getDay()] + ', ';
    const yr = o.year === false ? '' : ' ' + d.getFullYear();
    if (dateOrder() === 'mdy') return dow + U.MON[d.getMonth()] + ' ' + d.getDate() + yr;
    return dow + d.getDate() + ' ' + U.MON[d.getMonth()] + yr;
  };
  U.fmtDateISO = function (isoStr) { return isoStr || ''; };
  U.fmtDateTime = function (iso, time) {
    return U.fmtDate(iso) + (time ? ' · ' + U.fmtTime(time) : '');
  };
  U.currencySymbol = function (code) {
    return (APP.CURRENCY_INFO[code] || {}).symbol || code || '';
  };
  U.money = function (n, cur) {
    const v = U.num(n);
    const c = cur || APP.prefs.currency || 'INR';
    const info = APP.CURRENCY_INFO[c];
    try {
      return new Intl.NumberFormat((APP.prefs.formats && APP.prefs.formats.numberLocale) || (info && info.locale) || 'en-IN', {
        style: 'currency', currency: c, maximumFractionDigits: 0
      }).format(v);
    } catch (e) {
      return c + ' ' + Math.round(v).toLocaleString('en-IN');
    }
  };
  U.weekStart = function () {
    const w = APP.prefs.formats && APP.prefs.formats.weekStart;
    return w === 0 ? 0 : 1;
  };

  /* ------------------------------------------------------------------ theme */
  const THEMES = (APP.THEMES = Object.assign({}, APP.THEMES, {
    desert: { name: 'Desert Sand', accent: '#b06a3b', accent2: '#d9a441', bg: '#fbf6ef', nav: ['#2a1d12', '#4a3423'], mode: 'light' },
    lavender: { name: 'Lavender Fields', accent: '#6b5bd2', accent2: '#b47ad4', bg: '#f7f4fd', nav: ['#1e1a33', '#3a3159'], mode: 'light' },
    slate: { name: 'Slate Professional', accent: '#3f6a8f', accent2: '#5f8f7a', bg: '#f5f7f9', nav: ['#141c24', '#243441'], mode: 'light' }
  }));

  function resolveMode() {
    const p = APP.prefs;
    if (p.theme === 'system') {
      try {
        return window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light';
      } catch (e) { return 'light'; }
    }
    return p.theme === 'dark' ? 'dark' : 'light';
  }
  APP.resolvedMode = resolveMode;

  APP.applyTheme = function () {
    const p = APP.prefs, root = document.documentElement;
    const mode = resolveMode();
    root.setAttribute('data-theme', mode);
    root.setAttribute('data-font', p.font || 'sans');
    root.setAttribute('data-cardstyle', p.cardStyle || 'default');
    root.setAttribute('data-textsize', p.textSize || 'md');
    root.style.fontSize = p.textSize === 'sm' ? '14px' : p.textSize === 'lg' ? '17px' : '15px';
    const th = THEMES[p.preset] || THEMES.ocean;
    const s = root.style;
    const accent = p.accent || th.accent;
    const accent2 = p.accent2 || th.accent2;
    s.setProperty('--accent', accent);
    s.setProperty('--accent-2', accent2);
    s.setProperty('--accent-soft', hexA(accent, mode === 'dark' ? 0.2 : 0.12));
    const navFrom = mode === 'dark' ? '#06121e' : th.nav[0];
    const navTo = mode === 'dark' ? '#0d2a44' : th.nav[1];
    s.setProperty('--nav-from', navFrom);
    s.setProperty('--nav-to', navTo);
    const bg = p.bgColour || (mode === 'dark' ? '#0a141f' : th.bg);
    s.setProperty('--bg', bg);
    s.setProperty('--bg-2', mode === 'dark' ? '#0d1a27' : shade(bg || '#f2f6fb', -4));
    if (p.surface) {
      s.setProperty('--panel', p.surface);
      s.setProperty('--panel-2', shade(p.surface, mode === 'dark' ? 6 : -2));
    } else {
      s.removeProperty('--panel');
      s.removeProperty('--panel-2');
    }
    if (p.textColour) s.setProperty('--text', p.textColour); else s.removeProperty('--text');
    s.setProperty('--bg-image', p.bgImage ? 'url("' + p.bgImage + '")' : 'none');
    s.setProperty('--bg-opacity', String(p.bgOpacity));
    s.setProperty('--bg-blur', p.bgBlur + 'px');
    s.setProperty('--bg-pos', p.bgPos || 'center');
    document.body && document.body.classList.toggle('reduce-motion', !!p.reduceMotion);
  };
  APP.applyTripTheme = function (trip) {
    // per-trip theme overrides the global accent colours while that trip is open
    const root = document.documentElement.style;
    const th = trip && trip.theme;
    if (th && (th.accent || th.preset)) {
      const preset = THEMES[th.preset] || null;
      const accent = th.accent || (preset && preset.accent) || APP.prefs.accent;
      const accent2 = th.accent2 || (preset && preset.accent2) || APP.prefs.accent2;
      root.setProperty('--accent', accent);
      root.setProperty('--accent-2', accent2);
      root.setProperty('--accent-soft', hexA(accent, resolveMode() === 'dark' ? 0.2 : 0.12));
    }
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
  APP.shade = shade;
  APP.hexA = hexA;

  // react to OS light/dark changes when theme = system
  try {
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    const onMq = function () { if (APP.prefs.theme === 'system') { APP.applyTheme(); APP.renderView && APP.renderView(); } };
    if (mq.addEventListener) mq.addEventListener('change', onMq);
    else if (mq.addListener) mq.addListener(onMq);
  } catch (e) {}

  /* -------------------------------------------------------- saved themes */
  APP.saveThemeAs = function (name) {
    const p = APP.prefs;
    const theme = {
      id: U.uid('theme'),
      name: name || 'My theme',
      colours: {
        preset: p.preset, accent: p.accent, accent2: p.accent2, surface: p.surface,
        textColour: p.textColour, bgColour: p.bgColour, font: p.font, cardStyle: p.cardStyle,
        mode: p.theme
      },
      createdAt: new Date().toISOString()
    };
    p.savedThemes = (p.savedThemes || []).concat([theme]);
    APP.savePrefs();
    return theme;
  };
  APP.applySavedTheme = function (id) {
    const th = (APP.prefs.savedThemes || []).find(function (x) { return x.id === id; });
    if (!th) return false;
    Object.assign(APP.prefs, th.colours);
    APP.savePrefs();
    APP.applyTheme();
    return true;
  };
  APP.deleteSavedTheme = function (id) {
    APP.prefs.savedThemes = (APP.prefs.savedThemes || []).filter(function (x) { return x.id !== id; });
    APP.savePrefs();
  };

  /* ------------------------------------------------------------- schema v2 */
  function str(v, d) { return v == null ? (d || '') : v; }
  function arr(v) { return Array.isArray(v) ? v : []; }
  function num(v, d) { const n = parseFloat(v); return isFinite(n) ? n : (d || 0); }

  /** Amount from whichever key an older file or another app used for it. */
  function costOf(obj, keys) {
    for (let i = 0; i < keys.length; i++) {
      const v = obj[keys[i]];
      if (v === '' || v == null) continue;
      const n = U.num(v);
      if (n || String(v).replace(/[^0-9]/g, '') !== '') return n;
    }
    return '';
  }

  APP.migrateTrip = function (raw) {
    if (!raw || typeof raw !== 'object') return null;
    const t = raw;
    t.schemaVersion = APP.SCHEMA;
    t.id = t.id || U.uid('trip');
    t.title = str(t.title, 'Untitled trip');
    t.description = str(t.description);
    t.category = str(t.category, 'Other');
    t.status = str(t.status, 'planning');
    t.country = str(t.country); t.region = str(t.region); t.city = str(t.city);
    t.fromLocation = str(t.fromLocation);
    t.departDate = t.departDate || t.startDate || U.todayISO();
    t.returnDate = t.returnDate || t.endDate || t.departDate;
    t.departTime = str(t.departTime, '09:00');
    t.returnTime = str(t.returnTime, '18:00');
    t.timezone = str(t.timezone);
    t.currency = APP.CURRENCY_INFO[t.currency] ? t.currency : 'INR';
    t.budget = num(t.budget); t.dailyBudget = num(t.dailyBudget); t.emergencyFund = num(t.emergencyFund);
    t.cover = str(t.cover); t.notes = str(t.notes);
    t.favourite = !!t.favourite;
    t.sample = !!t.sample;
    t.theme = t.theme && typeof t.theme === 'object' ? t.theme : null;
    t.createdAt = t.createdAt || new Date().toISOString();
    t.updatedAt = t.updatedAt || t.createdAt;
    t.version = num(t.version, 1);

    t.travellers = arr(t.travellers).map(function (p) {
      return Object.assign({}, p, {
        id: p.id || U.uid('tr'), name: str(p.name, 'Traveller'), type: str(p.type, 'Adult'),
        role: str(p.role, 'Member'), contribution: p.contribution === '' ? '' : num(p.contribution)
      });
    });
    t.destinations = arr(t.destinations).map(function (d) {
      return Object.assign({}, d, { id: d.id || U.uid('dst'), name: str(d.name, 'Destination'), favourite: !!d.favourite });
    });
    t.days = arr(t.days).map(function (d) {
      const day = Object.assign({}, d, {
        id: d.id || U.uid('day'), date: d.date || t.departDate, title: str(d.title),
        location: str(d.location), photo: str(d.photo), notes: str(d.notes)
      });
      day.activities = arr(d.activities).map(function (a) {
        return Object.assign({}, a, {
          id: a.id || U.uid('act'),
          title: str(a.title, 'Activity'),
          category: str(a.category, 'other'),
          description: str(a.description), duration: str(a.duration),
          location: str(a.location), address: str(a.address), lat: str(a.lat), lng: str(a.lng),
          mapLink: str(a.mapLink), website: str(a.website), timezone: str(a.timezone),
          startDate: a.startDate || day.date, startTime: str(a.startTime),
          endDate: a.endDate || a.startDate || day.date, endTime: str(a.endTime),
          estCost: costOf(a, ['estCost', 'estimatedCost', 'estimate', 'cost', 'amount', 'price', 'total']),
          actCost: costOf(a, ['actCost', 'actualCost', 'actual', 'spent', 'paidAmount', 'paid']),
          currency: APP.CURRENCY_INFO[a.currency] ? a.currency : t.currency,
          paymentStatus: str(a.paymentStatus, 'Unpaid'),
          priority: str(a.priority, 'Medium'),
          assigned: arr(a.assigned),
          reminder: a.reminder && typeof a.reminder === 'object' ? a.reminder : null,
          attachments: arr(a.attachments),
          booking: str(a.booking), contact: str(a.contact), photo: str(a.photo), notes: str(a.notes),
          done: !!a.done, fav: !!a.fav
        });
      });
      return day;
    });
    ['meals', 'expenses', 'shopping', 'transport', 'stays', 'documents', 'packing', 'notesList', 'gallery', 'dishes'].forEach(function (key) {
      t[key] = arr(t[key]).map(function (x) { return Object.assign({}, x, { id: x.id || U.uid(key.slice(0, 4)) }); });
    });
    t.dietary = t.dietary && typeof t.dietary === 'object' ? t.dietary : {};
    if (!t.organiserId) {
      const org = t.travellers.find(function (p) { return p.role === 'Organiser'; }) || t.travellers[0];
      t.organiserId = org ? org.id : null;
    }
    return t;
  };

  APP.migrateAll = function () {
    let changed = 0;
    APP.trips = (APP.trips || []).map(function (raw) {
      const before = raw.schemaVersion || 0;
      const t = APP.migrateTrip(raw);
      if (before !== APP.SCHEMA) changed++;
      return t;
    });
    return changed;
  };

  const origEmptyTrip = APP.emptyTrip;
  APP.emptyTrip = function (data) {
    return APP.migrateTrip(origEmptyTrip(data));
  };

  /* ------------------------------------------------------- boot extension */
  const origBoot = APP.boot;
  APP.boot = function () {
    return origBoot().then(function () {
      const migrated = APP.migrateAll();
      if (migrated) {
        APP.trips.forEach(function (t) { APP.Store.put(t); });
        console.info('Migrated ' + migrated + ' trip(s) to schema v' + APP.SCHEMA);
      }
      APP.applyTheme();
      APP.applyTripTheme(APP.activeTrip && APP.activeTrip());
      APP.renderView();
      APP.setupServiceWorker && APP.setupServiceWorker();
    });
  };

  /* ------------------------------------------------------------ ISO helpers */
  U.isoNow = function () { return new Date().toISOString(); };
  U.isoDateTime = function (date, time) {
    if (!date) return '';
    return date + (time ? 'T' + time + ':00' : '');
  };
  U.parseISODateTime = function (s) {
    if (!s) return { date: '', time: '' };
    const m = /^(\d{4}-\d{2}-\d{2})(?:[T ](\d{2}:\d{2}))?/.exec(String(s));
    return m ? { date: m[1], time: m[2] || '' } : { date: '', time: '' };
  };
  U.escapeICS = function (s) {
    return String(s || '').replace(/\\/g, '\\\\').replace(/;/g, '\\;').replace(/,/g, '\\,').replace(/\r?\n/g, '\\n');
  };
  U.safeFile = function (s) { return String(s || 'trip').replace(/[^a-z0-9\-_ ]/gi, '').trim().replace(/\s+/g, '-').toLowerCase() || 'trip'; };
})();
