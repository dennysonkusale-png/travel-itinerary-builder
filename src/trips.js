/* =====================================================================
   Trips, dashboard and trip creation
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.views = APP.views || {};
  APP.actions = APP.actions || {};

  const STATUS_CLASS = { upcoming: 'accent', ongoing: 'ok', completed: '', archived: '', planning: 'warn' };

  APP.tripCard = function (t, opts) {
    opts = opts || {};
    const st = APP.tripStatus(t);
    const meta = APP.statusMeta(st);
    const sharedWithMe = APP.isSharedWithMe && APP.isSharedWithMe(t);
    const dur = APP.duration(t);
    const n = (t.travellers || []).length;
    const cover = t.cover
      ? '<img src="' + U.attr(t.cover) + '" alt="">'
      : '<div class="ph">' + APP.ico('globe') + '</div>';
    return '<article class="trip-card" data-act="open-trip" data-id="' + U.attr(t.id) + '" tabindex="0" role="button" aria-label="Open ' + U.attr(t.title || 'trip') + '">' +
      '<div class="trip-cover">' + cover +
        '<span class="status"><span class="chip ' + (STATUS_CLASS[st] || '') + '">' + U.esc(meta.l) + '</span>' +
          (sharedWithMe ? '<span class="chip" style="margin-left:6px">' + APP.ico('users') + ' ' + (APP.roleOf(t) === 'viewer' ? 'View only' : 'Can edit') + '</span>' : '') +
        '</span>' +
        '<span class="count">' + APP.ico('users') + ' ' + n + '</span>' +
      '</div>' +
      '<div class="trip-body">' +
        '<div class="row" style="gap:6px">' +
          '<h3 style="flex:1;min-width:0">' + U.esc(t.title || 'Untitled trip') + '</h3>' +
          (t.favourite ? '<span class="chip accent" title="Favourite">' + APP.ico('heart') + '</span>' : '') +
          (t.sample ? '<span class="badge sample">Sample</span>' : '') +
        '</div>' +
        '<div class="trip-meta">' +
          '<span>' + APP.ico('pin') + U.esc([t.city, t.country].filter(Boolean).join(', ') || 'No destination yet') + '</span>' +
        '</div>' +
        '<div class="trip-meta">' +
          '<span>' + APP.ico('days') + U.esc(U.rangeLabel(t.departDate, t.returnDate)) + '</span>' +
        '</div>' +
        '<div class="trip-foot">' +
          '<span class="mini">' + U.esc(APP.countdown(t)) + '</span>' +
          (dur ? '<span class="mini">· ' + dur + ' day' + (dur > 1 ? 's' : '') + '</span>' : '') +
          '<span class="acts">' +
            '<button class="icon-btn" data-act="edit-trip" data-id="' + U.attr(t.id) + '" title="Edit trip" aria-label="Edit trip">' + APP.ico('edit') + '</button>' +
            '<button class="icon-btn" data-act="dup-trip" data-id="' + U.attr(t.id) + '" title="Duplicate trip" aria-label="Duplicate trip">' + APP.ico('copy') + '</button>' +
            '<button class="icon-btn" data-act="trip-menu" data-id="' + U.attr(t.id) + '" title="More actions" aria-label="More actions">' + APP.ico('grip') + '</button>' +
          '</span>' +
        '</div>' +
      '</div></article>';
  };

  /* ------------------------------------------------------------ trip form */
  APP.tripForm = function (trip) {
    const isNew = !trip;
    const t = trip || APP.emptyTrip({ currency: APP.prefs.currency || 'INR' });
    APP.openForm({
      title: isNew ? 'Create a new trip' : 'Edit trip details',
      size: 'wide',
      submitLabel: isNew ? 'Create trip' : 'Save changes',
      fields: [
        { type: 'section', label: 'Trip basics' },
        { k: 'title', label: 'Trip title', required: true, placeholder: 'e.g. Greece Adventure', span: 2 },
        { k: 'category', label: 'Trip category', type: 'select', options: APP.TRIP_CATEGORIES.map(function (c) { return { v: c, l: c }; }) },
        { k: 'status', label: 'Status', type: 'select', options: APP.STATUSES.map(function (s) { return { v: s.v, l: s.l }; }) },
        { k: 'description', label: 'Short description', type: 'textarea', span: 2, placeholder: 'What is this trip about?' },
        { type: 'section', label: 'Where' },
        { k: 'country', label: 'Country', placeholder: 'Greece' },
        { k: 'region', label: 'State / region', placeholder: 'Attica' },
        { k: 'city', label: 'Main city', placeholder: 'Athens' },
        { k: 'fromLocation', label: 'Departure from', placeholder: 'Mumbai' },
        { k: 'timezone', label: 'Trip time zone', placeholder: 'Asia/Kolkata', help: 'IANA name, used for display and calendar exports.' },
        { type: 'section', label: 'When' },
        { k: 'departDate', label: 'Departure date', type: 'date', required: true },
        { k: 'departTime', label: 'Departure time', type: 'time' },
        { k: 'returnDate', label: 'Return date', type: 'date', required: true },
        { k: 'returnTime', label: 'Return time', type: 'time' },
        { type: 'section', label: 'Money' },
        { k: 'currency', label: 'Currency', type: 'select', options: APP.CURRENCIES.map(function (c) { return { v: c, l: c }; }) },
        { k: 'budget', label: 'Total budget', type: 'number', min: 0, step: '1000', help: 'Leave 0 if you have not decided yet.' },
        { k: 'dailyBudget', label: 'Daily budget (optional)', type: 'number', min: 0 },
        { k: 'emergencyFund', label: 'Emergency fund (optional)', type: 'number', min: 0 },
        { type: 'section', label: 'Cover & notes' },
        { k: 'cover', label: 'Cover photograph', type: 'image', span: 2, help: 'Stored only in this browser.' },
        { k: 'notes', label: 'Personal notes', type: 'textarea', span: 2, rows: 3 },
        { k: 'favourite', label: 'Favourite trip', type: 'checkbox', checkLabel: 'Pin this trip as a favourite' }
      ],
      values: {
        title: t.title, category: t.category, status: t.status, description: t.description,
        country: t.country, region: t.region, city: t.city, fromLocation: t.fromLocation,
        departDate: t.departDate, departTime: t.departTime, returnDate: t.returnDate, returnTime: t.returnTime,
        currency: t.currency, budget: t.budget, dailyBudget: t.dailyBudget, emergencyFund: t.emergencyFund,
        cover: t.cover, notes: t.notes, timezone: t.timezone || '', favourite: !!t.favourite
      },
      validate: function (v) {
        const e = {};
        if (v.departDate && v.returnDate && v.returnDate < v.departDate) e.returnDate = 'Return date must be on or after the departure date.';
        if (v.departDate === v.returnDate && v.departTime && v.returnTime && v.returnTime < v.departTime)
          e.returnTime = 'Same-day return must be after departure time.';
        return e;
      },
      onSubmit: function (v) {
        const isNewTrip = !trip;
        const target = trip || t;
        Object.keys(v).forEach(function (k) { target[k] = v[k]; });
        target.budget = U.num(target.budget);
        target.dailyBudget = U.num(target.dailyBudget);
        target.emergencyFund = U.num(target.emergencyFund);
        if (isNewTrip) {
          target.createdAt = new Date().toISOString();
          if (!target.travellers.length) {
            target.travellers.push({ id: U.uid('tr'), name: 'Me', type: 'Adult', role: 'Organiser', notes: '', contribution: 0 });
            target.organiserId = target.travellers[0].id;
          }
        }
        APP.syncDays(target);
        return APP.saveTrip(target).then(function () {
          if (isNewTrip) {
            APP.prefs.activeTripId = target.id;
            APP.savePrefs();
          }
          APP.renderTripSwitch();
          APP.renderView();
          APP.toast(isNewTrip ? 'Trip created. Add activities to your days.' : 'Trip updated.', 'ok');
          if (isNewTrip) APP.setRoute('itinerary');
        });
      }
    });
  };

  // create a day for every date between departure and return, keeping existing days
  APP.syncDays = function (t) {
    if (!t.departDate || !t.returnDate) return;
    const start = t.departDate, end = t.returnDate;
    const n = U.diffDays(start, end) + 1;
    if (n <= 0 || n > 400) return;
    const existing = {};
    (t.days || []).forEach(function (d) { existing[d.date] = d; });
    const days = [];
    for (let i = 0; i < n; i++) {
      const date = U.addDays(start, i);
      const d = existing[date] || {
        id: U.uid('day'), date: date, title: '', location: i === 0 ? (t.city || '') : '',
        photo: '', notes: '', weather: null, activities: []
      };
      if (!d.activities) d.activities = [];
      days.push(d);
    }
    t.days = days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
  };

  APP.reid = function (trip) {
    const t = U.clone(trip);
    t.id = U.uid('trip');
    t.createdAt = new Date().toISOString();
    t.updatedAt = t.createdAt;
    t.sample = false;
    const travMap = {};
    t.travellers = (t.travellers || []).map(function (x) { const o = Object.assign({}, x, { id: U.uid('tr') }); travMap[x.id] = o.id; return o; });
    if (t.organiserId && travMap[t.organiserId]) t.organiserId = travMap[t.organiserId];
    t.days = (t.days || []).map(function (d) {
      return Object.assign({}, d, {
        id: U.uid('day'),
        activities: (d.activities || []).map(function (a) { return Object.assign({}, a, { id: U.uid('act') }); })
      });
    });
    ['meals', 'expenses', 'shopping', 'transport', 'stays', 'documents', 'packing', 'notesList', 'gallery', 'destinations'].forEach(function (key) {
      t[key] = (t[key] || []).map(function (x) { return Object.assign({}, x, { id: U.uid(key.slice(0, 4)) }); });
    });
    t.expenses = (t.expenses || []).map(function (e) {
      if (e.paidBy && travMap[e.paidBy]) e.paidBy = travMap[e.paidBy];
      if (Array.isArray(e.sharedWith)) e.sharedWith = e.sharedWith.map(function (id) { return travMap[id] || id; });
      return e;
    });
    return t;
  };

  /* ---------------------------------------------------------------- actions */
  APP.actions['new-trip'] = function () { APP.tripForm(null); };
  APP.actions['open-trip'] = function (el) {
    APP.prefs.activeTripId = el.dataset.id;
    APP.savePrefs();
    APP.setRoute('itinerary');
  };
  APP.actions['edit-trip'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.trip(el.dataset.id);
    if (t) APP.tripForm(t);
  };
  APP.actions['dup-trip'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.trip(el.dataset.id);
    if (!t) return;
    const copy = APP.reid(t);
    copy.title = t.title + ' (copy)';
    APP.saveTrip(copy).then(function () {
      APP.renderView();
      APP.toast('Trip duplicated.', 'ok');
    });
  };
  APP.actions['del-trip'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.trip(el.dataset.id);
    if (!t) return;
    APP.confirm({
      title: 'Delete this trip?',
      message: '“' + U.esc(t.title || 'Untitled trip') + '” and everything in it will be removed from this browser.',
      detail: 'This cannot be undone once you leave this page. Consider exporting a JSON backup first.',
      confirmLabel: 'Delete trip', danger: true
    }).then(function (ok) {
      if (!ok) return;
      const snapshot = U.clone(t);
      APP.removeTrip(t.id).then(function () {
        APP.renderView();
        APP.toastUndo('Trip deleted.', function () {
          APP.trips.push(snapshot);
          APP.saveTrip(snapshot).then(function () { APP.renderView(); });
        });
      });
    });
  };
  APP.actions['archive-trip'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.trip(el.dataset.id);
    if (!t) return;
    t.status = t.status === 'archived' ? 'planning' : 'archived';
    APP.saveTrip(t).then(function () {
      APP.renderView();
      APP.toast(t.status === 'archived' ? 'Trip archived.' : 'Trip restored.', 'ok');
    });
  };
  APP.actions['trip-menu'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.trip(el.dataset.id);
    if (!t) return;
    APP.openModal({
      title: t.title || 'Trip',
      size: 'narrow',
      body: '<div class="stack">' +
        '<button class="btn btn-block" data-act="edit-trip" data-id="' + U.attr(t.id) + '">' + APP.ico('edit') + ' Edit details</button>' +
        '<button class="btn btn-block" data-act="open-trip" data-id="' + U.attr(t.id) + '">' + APP.ico('days') + ' Open itinerary</button>' +
        '<button class="btn btn-block" data-act="dup-trip" data-id="' + U.attr(t.id) + '">' + APP.ico('copy') + ' Duplicate trip</button>' +
        '<button class="btn btn-block" data-act="export-trip" data-id="' + U.attr(t.id) + '">' + APP.ico('download') + ' Export this trip</button>' +
        '<button class="btn btn-block" data-act="save-template" data-id="' + U.attr(t.id) + '">' + APP.ico('copy') + ' Save as template</button>' +
        '<button class="btn btn-block" data-act="fav-trip" data-id="' + U.attr(t.id) + '">' + APP.ico('heart') + ' ' + (t.favourite ? 'Remove favourite' : 'Mark as favourite') + '</button>' +
        '<button class="btn btn-block" data-act="archive-trip" data-id="' + U.attr(t.id) + '">' + APP.ico('archive') + ' ' + (t.status === 'archived' ? 'Restore from archive' : 'Archive trip') + '</button>' +
        '<button class="btn btn-block btn-danger" data-act="del-trip" data-id="' + U.attr(t.id) + '">' + APP.ico('trash') + ' Delete trip</button>' +
        '</div>',
      footer: '<button class="btn" data-close type="button">Close</button>',
      onMount: function (modal, close) {
        modal.querySelectorAll('[data-act]').forEach(function (b) {
          b.dataset.own = '1';                  // this modal closes itself first
          b.addEventListener('click', function () {
            close();
            setTimeout(function () { APP.actions[b.dataset.act](b, null); }, 30);
          });
        });
      }
    });
  };

  /* -------------------------------------------------------------- dashboard */
  APP.views.dashboard = function () {
    const trips = APP.trips.filter(function (t) { return t.status !== 'archived'; });
    const totalDays = trips.reduce(function (s, t) { return s + APP.duration(t); }, 0);
    const totalBudget = trips.reduce(function (s, t) { return s + U.num(t.budget); }, 0);
    const totalSpent = trips.reduce(function (s, t) { return s + APP.spent(t); }, 0);
    const upcoming = trips.filter(function (t) { const s = APP.tripStatus(t); return s === 'upcoming' || s === 'planning'; })
      .sort(function (a, b) { return (a.departDate || '') < (b.departDate || '') ? -1 : 1; });
    const ongoing = trips.filter(function (t) { return APP.tripStatus(t) === 'ongoing'; });
    const recent = trips.slice().sort(function (a, b) { return (b.updatedAt || '') < (a.updatedAt || '') ? -1 : 1; }).slice(0, 3);
    const next = ongoing[0] || upcoming[0];
    const today = U.todayISO();

    let html = '';
    // hero
    if (next) {
      const pct = APP.completion(next);
      html += '<section class="hero" style="margin-bottom:16px">' +
        (next.cover ? '<img src="' + U.attr(next.cover) + '" alt="">' : '') +
        '<div style="width:100%;display:flex;gap:14px;align-items:flex-end;flex-wrap:wrap">' +
          '<div style="flex:1;min-width:220px">' +
            '<span class="chip" style="background:rgba(255,255,255,.2);border-color:transparent;color:#fff">' +
              (APP.tripStatus(next) === 'ongoing' ? 'Happening now' : 'Next trip') + '</span>' +
            '<h2 style="margin-top:6px">' + U.esc(next.title) + '</h2>' +
            '<div class="muted small">' + U.esc(U.rangeLabel(next.departDate, next.returnDate)) + ' · ' +
              U.esc([next.city, next.country].filter(Boolean).join(', ')) + ' · ' + (next.travellers || []).length + ' traveller(s)</div>' +
            '<div style="max-width:320px;margin-top:10px"><div class="progress" style="background:rgba(255,255,255,.25)"><i style="width:' + pct + '%"></i></div>' +
              '<div class="tiny" style="color:#dce9f5;margin-top:4px">' + pct + '% of activities planned</div></div>' +
          '</div>' +
          '<div class="row" style="gap:8px">' +
            '<button class="btn" data-act="new-trip" style="background:#fff;color:#0e2233;border-color:#fff">' + APP.ico('plus') + ' Create New Trip</button>' +
            '<button class="btn btn-primary" data-act="open-trip" data-id="' + U.attr(next.id) + '">' + APP.ico('days') + ' Open itinerary</button>' +
          '</div>' +
        '</div></section>';
    } else {
      html += '<section class="hero" style="margin-bottom:16px">' +
        '<div style="width:100%">' +
          '<h2>Dream it. Plan it. Travel it.</h2>' +
          '<div class="muted small" style="margin-bottom:12px">Your first itinerary takes about two minutes. Everything is saved in this browser.</div>' +
          '<div class="row">' +
            '<button class="btn" data-act="new-trip" style="background:#fff;color:#0e2233;border-color:#fff">' + APP.ico('plus') + ' Create New Trip</button>' +
            '<button class="btn btn-ghost" data-act="load-sample" style="color:#fff;border-color:rgba(255,255,255,.5)">Load sample trip</button>' +
          '</div>' +
        '</div></section>';
    }

    // stats
    html += '<div class="grid g4" style="margin-bottom:16px">' +
      stat('suitcase', 'Total trips', String(trips.length), '') +
      stat('days', 'Planned travel days', String(totalDays), '') +
      stat('wallet', 'Estimated budget', U.money(totalBudget, trips[0] ? trips[0].currency : 'INR'), '') +
      '<div class="stat ' + (totalBudget && totalSpent > totalBudget ? 'danger' : 'ok') + '" data-act="goto" data-route="budget" role="button" tabindex="0" title="See every expense">' +
        '<span class="ico">' + APP.ico('chart') + '</span>' +
        '<div style="min-width:0"><div class="val">' + U.money(totalSpent, trips[0] ? trips[0].currency : 'INR') + '</div>' +
        '<div class="lbl">Actual spending · all trips</div>' +
        '<div class="tiny muted" style="margin-top:2px">' + (totalSpent
          ? (totalBudget ? Math.round(totalSpent / totalBudget * 100) + '% of the planned budget' : 'logged in expenses')
          : 'nothing logged yet — add an expense inside a day') + '</div></div></div>' +
      '</div>';

    // upcoming + calendar
    html += '<div class="split" style="margin-bottom:16px">';
    html += '<div class="stack">';
    html += '<div class="card"><div class="card-head"><h2>Upcoming trips</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="goto" data-route="trips">View all</button></div>';
    if (upcoming.length || ongoing.length) {
      html += '<div class="trip-grid">' + (ongoing.concat(upcoming)).slice(0, 4).map(function (t) { return APP.tripCard(t); }).join('') + '</div>';
    } else {
      html += APP.emptyState('suitcase', 'No upcoming trips', 'Create a trip and your countdown starts here.', 'new-trip', 'Create a trip');
    }
    html += '</div>';

    html += '<div class="card"><div class="card-head"><h2>Recently edited</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="goto" data-route="trips">All trips</button></div>';
    if (recent.length) {
      html += '<div class="item-list">' + recent.map(function (t) {
        return '<div class="item" data-act="open-trip" data-id="' + U.attr(t.id) + '" role="button" tabindex="0">' +
          '<span class="ico">' + (t.cover ? '<img class="thumb" src="' + U.attr(t.cover) + '" alt="">' : APP.ico('suitcase')) + '</span>' +
          '<span class="body"><strong>' + U.esc(t.title || 'Untitled trip') + '</strong>' +
            '<span class="meta"><span>' + U.esc(U.rangeLabel(t.departDate, t.returnDate)) + '</span><span>' + U.esc(APP.statusMeta(APP.tripStatus(t)).l) + '</span></span></span>' +
          '<span class="end"><button class="icon-btn" data-act="edit-trip" data-id="' + U.attr(t.id) + '" title="Edit">' + APP.ico('edit') + '</button></span></div>';
      }).join('') + '</div>';
    } else {
      html += '<p class="small muted">Nothing edited yet. Trips you change appear here.</p>';
    }
    html += '</div></div>';

    // calendar column
    html += '<div class="stack">';
    html += '<div class="card"><div class="card-head"><h2>Travel calendar</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="goto" data-route="calendar">Open</button></div>';
    const evts = APP.calendarEvents(trips, today, U.addDays(today, 45)).slice(0, 7);
    if (evts.length) {
      html += '<div class="item-list">' + evts.map(function (e) {
        return '<div class="item tight"><span class="ico" style="width:30px;height:30px">' + APP.kindIcon(e.kind) + '</span>' +
          '<span class="body"><strong style="font-size:.82rem">' + U.esc(e.title) + '</strong>' +
          '<span class="meta"><span>' + U.esc(U.fmtShort(e.date)) + (e.time ? ' · ' + U.esc(U.fmtTime(e.time)) : '') + '</span></span></span></div>';
      }).join('') + '</div>';
    } else {
      html += '<p class="small muted">No events in the next six weeks.</p>';
    }
    html += '</div>';
    html += '<div class="card"><div class="card-head"><h2>Quick actions</h2></div><div class="stack" style="gap:8px">' +
      '<button class="btn btn-block" data-act="new-trip">' + APP.ico('plus') + ' New trip</button>' +
      '<button class="btn btn-block" data-act="goto" data-route="packing">' + APP.ico('checkSquare') + ' Packing checklist</button>' +
      '<button class="btn btn-block" data-act="goto" data-route="budget">' + APP.ico('wallet') + ' Add an expense</button>' +
      '<button class="btn btn-block" data-act="goto" data-route="settings">' + APP.ico('settings') + ' Themes & backup</button>' +
      '</div></div>';
    html += '</div></div>';
    if (APP.dashboardExtras) html += APP.dashboardExtras();
    return html;
  };

  function stat(icon, label, value, cls) {
    return '<div class="stat ' + (cls || '') + '"><span class="ico">' + APP.ico(icon) + '</span>' +
      '<div style="min-width:0"><div class="val">' + U.esc(value) + '</div><div class="lbl">' + U.esc(label) + '</div></div></div>';
  }
  APP.statCard = stat;

  APP.emptyState = function (iconName, title, text, act, label, extra) {
    return '<div class="empty"><span class="empty-ico">' + APP.ico(iconName || 'info') + '</span><h3>' + U.esc(title) + '</h3><p>' + U.esc(text) + '</p>' +
      (act ? '<button class="btn btn-primary" data-act="' + act + '"' + (extra ? ' ' + extra : '') + '>' + U.esc(label || 'Add') + '</button>' : '') +
      '</div>';
  };

  /* ------------------------------------------------------------------ trips */
  APP.views.trips = function () {
    const f = APP.tripsFilter || (APP.tripsFilter = { status: 'all', q: '', sort: 'date' });
    let list = APP.trips.slice();
    if (f.status !== 'all') list = list.filter(function (t) { return APP.tripStatus(t) === f.status; });
    if (f.q) {
      const q = f.q.toLowerCase();
      list = list.filter(function (t) {
        return (t.title + ' ' + t.city + ' ' + t.country + ' ' + t.region + ' ' + t.category).toLowerCase().indexOf(q) !== -1;
      });
    }
    list.sort(function (a, b) {
      if (f.sort === 'budget') return U.num(b.budget) - U.num(a.budget);
      if (f.sort === 'updated') return (b.updatedAt || '') < (a.updatedAt || '') ? -1 : 1;
      return (a.departDate || '') < (b.departDate || '') ? -1 : 1;
    });

    const counts = { all: APP.trips.length };
    APP.STATUSES.forEach(function (s) { counts[s.v] = 0; });
    APP.trips.forEach(function (t) { const s = APP.tripStatus(t); counts[s] = (counts[s] || 0) + 1; });

    let html = '<div class="card" style="margin-bottom:16px"><div class="row" style="gap:10px">' +
      '<div class="tabs" role="tablist">' +
        ['all'].concat(APP.STATUSES.map(function (s) { return s.v; })).map(function (s) {
          const label = s === 'all' ? 'All trips' : APP.statusMeta(s).l;
          return '<button type="button" data-act="trip-filter" data-status="' + s + '" class="' + (f.status === s ? 'active' : '') + '">' +
            label + ' <span class="muted">' + (counts[s] || 0) + '</span></button>';
        }).join('') +
      '</div>' +
      '<span class="spacer" style="margin-left:auto"></span>' +
      '<input type="search" id="trip-search" placeholder="Search trips…" value="' + U.attr(f.q) + '" style="padding:8px 12px;border-radius:10px;border:1px solid var(--line);background:var(--panel-2);font-size:.85rem;width:190px">' +
      '<select id="trip-sort" style="padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--panel-2);font-size:.85rem">' +
        [['date', 'Sort: travel date'], ['updated', 'Sort: recently edited'], ['budget', 'Sort: budget']].map(function (o) {
          return '<option value="' + o[0] + '"' + (f.sort === o[0] ? ' selected' : '') + '>' + o[1] + '</option>';
        }).join('') +
      '</select>' +
      APP.planChip() +
      '<button class="btn btn-primary" data-act="new-trip"' + (APP.canCreateTrip() ? '' : ' disabled title="Free plan limit reached"') + '>' + APP.ico('plus') + ' New trip</button>' +
      '</div></div>';

    if (!list.length) {
      html += APP.trips.length
        ? APP.emptyState('search', 'No trips match this view', 'Try another status tab or clear the search.', null)
        : APP.emptyState('suitcase', 'No trips yet', 'Create your first trip to start building a day-by-day itinerary, budget and packing list.', 'new-trip', 'Create your first trip');
    } else {
      html += '<div class="trip-grid">' + list.map(function (t) { return APP.tripCard(t); }).join('') + '</div>';
    }
    return html;
  };

  APP.actions['trip-filter'] = function (el) {
    APP.tripsFilter.status = el.dataset.status;
    APP.renderView();
  };
  APP.actions['goto'] = function (el) {
    APP.setRoute(el.dataset.route);
  };
  APP.actions['load-sample'] = function () {
    APP.loadSampleTrip().then(function (t) {
      if (!t) return;
      APP.prefs.activeTripId = t.id;
      APP.savePrefs();
      APP.setRoute('itinerary');
      APP.toast('Sample trip loaded — labelled “Sample”, safe to edit or delete.', 'ok', 4000);
    });
  };

  APP.bindTripFilters = function () {
    const q = U.byId('trip-search');
    if (q) q.addEventListener('input', U.debounce(function () {
      APP.tripsFilter.q = q.value;
      const v = U.byId('view');
      APP.renderView();
      const nq = U.byId('trip-search');
      if (nq) { nq.focus(); nq.setSelectionRange(nq.value.length, nq.value.length); }
      void v;
    }, 260));
    const s = U.byId('trip-sort');
    if (s) s.addEventListener('change', function () { APP.tripsFilter.sort = s.value; APP.renderView(); });
  };
})();


