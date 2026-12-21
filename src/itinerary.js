/* =====================================================================
   Daily itinerary — the centre of the app
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  APP.day = function (t, dayId) {
    if (!t) return null;
    return (t.days || []).find(function (d) { return d.id === dayId; }) || null;
  };
  APP.currentDay = function (t) {
    if (!t || !t.days || !t.days.length) return null;
    const days = t.days || [];
    let d = days.find(function (x) { return x.id === APP.itinDay; });
    if (!d) {
      const today = U.todayISO();
      d = days.find(function (x) { return x.date === today; }) || days[0];
      APP.itinDay = d.id;
    }
    return d;
  };
  APP.dayNumber = function (t, day) {
    return (t.days || []).findIndex(function (d) { return d.id === day.id; }) + 1;
  };

  /* ------------------------------------------------------------ trip header */
  /** Budget · spent · left — always visible inside a trip. */
  APP.moneyStrip = function (t) {
    if (!t) return '';
    const spent = APP.spent(t);
    const bd = APP.spentBreakdown(t);
    const budget = U.num(t.budget);
    const left = budget - spent;
    const pct = budget ? Math.min(100, Math.round(spent / budget * 100)) : 0;
    const over = budget && spent > budget;
    const parts = [];
    if (bd.activities) parts.push('activities ' + U.money(bd.activities, t.currency));
    if (bd.transport) parts.push('transport ' + U.money(bd.transport, t.currency));
    if (bd.stays) parts.push('stays ' + U.money(bd.stays, t.currency));
    if (bd.meals) parts.push('meals ' + U.money(bd.meals, t.currency));
    if (bd.shopping) parts.push('shopping ' + U.money(bd.shopping, t.currency));
    if (bd.expenses) parts.push('expenses ' + U.money(bd.expenses, t.currency));
    const source = parts.length ? parts.join(' · ') : 'nothing logged yet';
    return '<div class="money-strip' + (over ? ' over' : '') + '" data-act="goto" data-route="budget" role="button" tabindex="0" title="Open Budget & expenses">' +
      '<div class="ms-item"><span class="ms-lbl">Budget</span><strong>' + U.money(budget, t.currency) + '</strong></div>' +
      '<div class="ms-item"><span class="ms-lbl">Spent so far</span><strong>' + U.money(spent, t.currency) + '</strong>' +
        '<span class="tiny muted">' + U.esc(source) + '</span></div>' +
      '<div class="ms-item"><span class="ms-lbl">' + (over ? 'Over budget' : 'Left') + '</span>' +
        '<strong class="' + (over ? 'neg' : 'pos') + '">' + U.money(Math.abs(left), t.currency) + '</strong></div>' +
      (budget ? '<div class="ms-bar"><i style="width:' + pct + '%"></i></div>' : '') +
      '<span class="ms-go">' + APP.ico('arrow-right') + '</span>' +
      '</div>';
  };

  APP.tripHeader = function (t, opts) {
    opts = opts || {};
    const st = APP.tripStatus(t);
    const pct = APP.completion(t);
    return '<section class="card" style="padding:0;overflow:hidden;margin-bottom:16px">' +
      '<div class="hero" style="border-radius:0;min-height:170px">' +
        (t.cover ? '<img src="' + U.attr(t.cover) + '" alt="">' : '') +
        '<div style="width:100%;display:flex;gap:12px;align-items:flex-end;flex-wrap:wrap">' +
          '<div style="flex:1;min-width:200px">' +
            '<div class="row" style="gap:6px;margin-bottom:4px">' +
              '<span class="chip" style="background:rgba(255,255,255,.22);border-color:transparent;color:#fff">' + U.esc(APP.statusMeta(st).l) + '</span>' +
              (t.sample ? '<span class="chip" style="background:rgba(255,209,102,.9);border-color:transparent;color:#4a3400">Sample data</span>' : '') +
              (t.category ? '<span class="chip" style="background:rgba(255,255,255,.14);border-color:transparent;color:#fff">' + U.esc(t.category) + '</span>' : '') +
              (APP.isSharedWithMe && APP.isSharedWithMe(t)
                ? '<span class="chip" style="background:rgba(255,255,255,.92);border-color:transparent;color:#0e2233">' + APP.ico('users') + ' Shared with you · ' + (APP.roleOf(t) === 'viewer' ? 'can view' : 'can edit') + '</span>'
                : '') +
            '</div>' +
            '<h2>' + U.esc(t.title || 'Untitled trip') + '</h2>' +
            '<div class="muted small">' + U.esc(U.rangeLabel(t.departDate, t.returnDate)) +
              (t.city || t.country ? ' · ' + U.esc([t.city, t.country].filter(Boolean).join(', ')) : '') +
              ' · ' + (t.travellers || []).length + ' traveller(s) · ' + U.esc(APP.countdown(t)) + '</div>' +
          '</div>' +
          '<div class="row" style="gap:8px">' +
            (APP.roleOf && APP.roleOf(t) === 'owner'
              ? '<button class="btn" data-act="share-trip" data-id="' + U.attr(t.id) + '" style="background:rgba(255,255,255,.18);color:#fff;border-color:rgba(255,255,255,.5)">' + APP.ico('users') + ' Share</button>' +
                '<button class="btn" data-act="edit-trip" data-id="' + U.attr(t.id) + '" style="background:rgba(255,255,255,.92);color:#0e2233;border-color:transparent">' + APP.ico('edit') + ' Edit trip</button>'
              : '') +
            '<button class="btn" data-act="export-trip" data-id="' + U.attr(t.id) + '" style="background:rgba(255,255,255,.18);color:#fff;border-color:rgba(255,255,255,.5)">' + APP.ico('download') + ' Export</button>' +
          '</div>' +
        '</div>' +
      '</div>' +
      (opts.hideTabs ? '' : '<div style="padding:12px 14px 14px">' + APP.moneyStrip(t) + APP.tripTabs() + '</div>') +
      '</section>';
  };

  APP.tripTabs = function () {
    const tabs = [
      ['itinerary', 'Itinerary'], ['travellers', 'Travellers'], ['budget', 'Budget'],
      ['food', 'Food'], ['accommodation', 'Stays'], ['transport', 'Transport'],
      ['destinations', 'Map'], ['gallery', 'Gallery'], ['packing', 'Packing'], ['notes', 'Notes']
    ];
    return '<div class="tabs scroll">' + tabs.map(function (tb) {
      return '<button type="button" data-act="goto" data-route="' + tb[0] + '" class="' + (APP.route === tb[0] ? 'active' : '') + '">' + tb[1] + '</button>';
    }).join('') + '</div>';
  };

  /* ---------------------------------------------------------------- view */
  APP.views.itinerary = function () {
    const t = APP.activeTrip();
    if (!t) return noTrip('Build a day-by-day itinerary with exact times, places and costs.');
    if (!t.days || !t.days.length) APP.syncDays(t);
    if (!t.days) t.days = [];
    const day = APP.currentDay(t);
    const dn = day ? APP.dayNumber(t, day) : 0;
    const acts = day ? (day.activities || []) : [];
    const dayCost = acts.reduce(function (s, a) { return s + U.num(a.actCost || a.estCost); }, 0);
    const mealsToday = (t.meals || []).filter(function (m) { return m.date === (day ? day.date : ''); });
    const mealCost = mealsToday.reduce(function (s, m) { return s + U.num(m.actCost || m.estCost); }, 0);
    const doneCount = acts.filter(function (a) { return a.done; }).length;

    let html = APP.tripHeader(t);

    // day strip
    html += '<div class="card tight" style="margin-bottom:16px"><div class="row" style="gap:8px;margin-bottom:8px">' +
      '<h2 style="font-size:.95rem">Daily plan</h2>' +
      '<span class="chip">' + (t.days || []).length + ' day' + ((t.days || []).length > 1 ? 's' : '') + '</span>' +
      '<span class="spacer" style="margin-left:auto"></span>' +
      '<button class="btn btn-sm" data-act="add-day">' + APP.ico('plus') + ' Add day</button>' +
      '</div><div class="day-strip">' +
      (t.days || []).map(function (d, i) {
        const active = day && d.id === day.id ? ' active' : '';
        const count = (d.activities || []).length;
        return '<button type="button" class="day-pill' + active + '" data-act="pick-day" data-id="' + U.attr(d.id) + '">' +
          '<span class="d1">Day ' + (i + 1) + '</span>' +
          '<span class="d2">' + U.esc(U.fmtShort(d.date)) + '</span>' +
          '<span class="d3">' + count + ' item' + (count === 1 ? '' : 's') + '</span></button>';
      }).join('') + '</div></div>';

    if (!day) return html + APP.emptyState('days', 'No days yet', 'Set the trip dates, or add a day to begin.', 'add-day', 'Add a day');

    // day header + timeline + side panel
    html += '<div class="split">';
    html += '<div class="stack">';
    html += '<div class="card">' +
      '<div class="row" style="gap:10px;align-items:flex-start">' +
        '<div style="flex:1 1 200px;min-width:0">' +
          '<div class="row" style="gap:6px"><span class="chip accent">Day ' + dn + '</span>' +
            '<span class="chip">' + U.esc(U.fmtDate(day.date)) + '</span>' +
            (day.weather ? '<span class="chip ok">' + U.esc(weatherText(day.weather)) + '</span>' : '') +
          '</div>' +
          '<h2 style="margin-top:6px">' + U.esc(day.title || 'Day ' + dn + ' · ' + U.fmtShort(day.date)) + '</h2>' +
          (day.location ? '<div class="small muted">' + APP.ico('pin', 'tiny-ico') + ' ' + U.esc(day.location) + '</div>' : '') +
        '</div>' +
        '<div class="row" style="gap:4px">' +
          '<button class="icon-btn" data-act="edit-day" data-id="' + U.attr(day.id) + '" title="Edit day details">' + APP.ico('edit') + '</button>' +
          '<button class="icon-btn" data-act="del-day" data-id="' + U.attr(day.id) + '" title="Delete this day">' + APP.ico('trash') + '</button>' +
        '</div>' +
      '</div>' +
      (day.photo ? '<img src="' + U.attr(day.photo) + '" alt="" style="border-radius:12px;margin-top:12px;max-height:200px;width:100%;object-fit:cover">' : '') +
      (day.notes ? '<p class="small" style="margin-top:10px;white-space:pre-wrap">' + U.esc(day.notes) + '</p>' : '') +
      '<div class="row" style="gap:8px;margin-top:12px">' +
        '<span class="chip">' + APP.ico('clock') + ' ' + acts.length + ' activit' + (acts.length === 1 ? 'y' : 'ies') + '</span>' +
        '<span class="chip">' + U.money(dayCost + mealCost, t.currency) + ' estimated</span>' +
        '<span class="chip ok">' + doneCount + '/' + acts.length + ' done</span>' +
        '<span class="spacer" style="margin-left:auto"></span>' +
        '<button class="btn btn-sm" data-act="sort-day" data-id="' + U.attr(day.id) + '" title="Sort activities by start time">' + APP.ico('refresh') + ' Sort by time</button>' +
        '<button class="btn btn-sm" data-act="estimate-route" data-id="' + U.attr(day.id) + '" title="Estimate the driving distance for this day">' + APP.ico('plane') + ' Route</button>' +
      '</div>' +
    '</div>';

    html += '<div id="route-out" style="margin-bottom:10px"></div>';
    html += '<div class="card"><div class="card-head"><h2>Timeline</h2>' +
      '<span class="chip">' + U.esc(U.fmtDate(day.date)) + '</span><span class="spacer"></span>' +
      '<button class="btn btn-sm btn-primary" data-act="new-activity" data-day="' + U.attr(day.id) + '">' + APP.ico('plus') + ' Add activity</button>' +
      '</div>';
    if (!acts.length) {
      html += '<div class="empty" style="border-style:dashed"><span class="empty-ico">' + APP.ico('pin') + '</span><h3>Nothing planned yet</h3>' +
        '<p>Add sightseeing, a meal, a hotel check-in or a train — they all live in this one timeline.</p>' +
        '<button class="btn btn-primary" data-act="new-activity" data-day="' + U.attr(day.id) + '">Add first activity</button></div>';
    } else {
      html += '<div class="timeline" id="timeline">' + acts.map(function (a, i) { return tlItem(a, day, i); }).join('') + '</div>' +
        '<div id="tl-end" class="tiny muted" style="padding:10px 4px;text-align:center;border:1px dashed var(--line);border-radius:10px;margin-top:6px">Drop an activity here to move it to the end of this day</div>';
    }
    html += '</div>';

    // meals of this day (linked)
    if (mealsToday.length) {
      html += '<div class="card"><div class="card-head"><h2>Meals & reservations today</h2><span class="spacer"></span>' +
        '<button class="btn btn-sm" data-act="goto" data-route="food">Open food planner</button></div><div class="item-list">' +
        mealsToday.map(function (m) {
          const mm = APP.mealMeta(m.meal);
          return '<div class="item"><span class="ico">' + APP.ico('food') + '</span><span class="body"><strong>' + U.esc(m.place || mm.l) + '</strong>' +
            '<span class="meta"><span>' + mm.l + (m.time ? ' · ' + U.fmtTime(m.time) : '') + '</span>' +
            (m.estCost ? '<span>' + U.money(m.estCost, t.currency) + '</span>' : '') +
            (m.reservation ? '<span>' + U.esc(m.reservation) + '</span>' : '') + '</span></span>' +
            '<span class="end"><button class="icon-btn" data-act="edit-meal" data-id="' + U.attr(m.id) + '">' + APP.ico('edit') + '</button></span></div>';
        }).join('') + '</div></div>';
    }
    html += '</div>';

    // right column
    html += '<div class="stack">';
    html += '<div class="card"><div class="card-head"><h2>Add to Day ' + dn + '</h2></div><div class="quick-add">' +
      '<div class="qa-grid">' +
        qaBtn('pin', 'Sightseeing', 'sightseeing') +
        qaBtn('food', 'Meal', 'meal') +
        qaBtn('bed', 'Hotel', 'hotel') +
        qaBtn('plane', 'Transport', 'transport') +
        qaBtn('bag', 'Shopping', 'shopping') +
        qaBtn('plus', 'Other', 'other') +
      '</div>' +
      '<button class="btn btn-sm btn-block" data-act="new-activity" data-day="' + U.attr(day.id) + '">' + APP.ico('plus') + ' Full activity form</button>' +
      '</div></div>';

    const expensesToday = (t.expenses || []).filter(function (e) { return String(e.date || '') === String(day.date); });
    const spentToday = APP.spentOn(t, day.date);
    html += '<div class="card"><div class="card-head"><h2>Daily summary</h2>' +
      '<span class="spacer"></span><span class="chip">' + U.money(spentToday, t.currency) + ' spent</span></div>' +
      '<dl class="kv" style="gap:6px 12px">' +
        '<dt>Activities</dt><dd>' + acts.length + '</dd>' +
        '<dt>Completed</dt><dd>' + doneCount + ' of ' + acts.length + '</dd>' +
        '<dt>Estimated cost</dt><dd>' + U.money(dayCost + mealCost, t.currency) + '</dd>' +
        '<dt>Spent this day</dt><dd>' + (spentToday
          ? '<strong>' + U.money(spentToday, t.currency) + '</strong>' +
            (expensesToday.length ? ' <span class="tiny muted">(' + expensesToday.length + ' expense' + (expensesToday.length === 1 ? '' : 's') + ')</span>' : '')
          : '<span class="muted">Nothing logged yet</span>') + '</dd>' +
        '<dt>Meals planned</dt><dd>' + mealsToday.length + '</dd>' +
        '<dt>Day budget</dt><dd>' + (U.num(t.dailyBudget) ? U.money(t.dailyBudget, t.currency) : '—') + '</dd>' +
        (U.num(t.dailyBudget)
          ? '<dt>Left for this day</dt><dd>' + U.money(U.num(t.dailyBudget) - spentToday, t.currency) + '</dd>'
          : '') +
      '</dl>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn btn-sm" data-act="add-expense-today" data-date="' + U.attr(day.date) + '">' +
          APP.ico('wallet') + ' Log an expense for this day</button>' +
        (expensesToday.length ? '<button class="btn btn-sm" data-act="goto" data-route="budget">See the day in Budget</button>' : '') +
      '</div>' +
      '<div class="progress" style="margin-top:12px"><i style="width:' + (acts.length ? Math.round(doneCount / acts.length * 100) : 0) + '%"></i></div>' +
      '<div class="tiny muted" style="margin-top:5px">' + (acts.length ? Math.round(doneCount / acts.length * 100) : 0) + '% of today complete</div>' +
      '</div>';

    html += '<div class="card"><div class="card-head"><h2>Weather</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="weather" data-id="' + U.attr(day.id) + '">' + APP.ico('refresh') + ' Check</button></div>' +
      (day.weather
        ? '<div class="row" style="gap:10px"><span style="font-size:1.9rem">' + weatherEmoji(day.weather.code) + '</span><div>' +
            '<strong>' + U.esc(weatherText(day.weather)) + '</strong><div class="tiny muted">Forecast for ' + U.esc(U.fmtShort(day.date)) + ' · Open-Meteo</div></div></div>'
        : '<p class="small muted" style="margin:0">Weather needs an internet connection. Forecasts cover roughly 16 days ahead; nothing is invented when data is unavailable.</p>') +
      '</div>';

    html += '<div class="card"><div class="card-head"><h2>Day notes</h2><span class="spacer"></span>' +
      '<button class="icon-btn" data-act="edit-day" data-id="' + U.attr(day.id) + '" title="Edit">' + APP.ico('edit') + '</button></div>' +
      '<p class="small" style="white-space:pre-wrap;margin:0">' + (day.notes ? U.esc(day.notes) : '<span class="muted">No notes for this day. Add booking numbers, meeting points or reminders.</span>') + '</p>' +
      '</div>';
    html += '</div></div>';

    return html;
  };

  function qaBtn(iconName, label, kind) {
    return '<button type="button" class="qa-btn" data-act="quick-cat" data-kind="' + kind + '"><span class="e">' + APP.ico(iconName) + '</span>' + label + '</button>';
  }

  function noTrip(text) {
    return '<div class="card" style="max-width:640px;margin:40px auto;text-align:center">' +
      '<span class="empty-ico" style="margin:0 auto 10px">' + APP.ico('globe') + '</span>' +
      '<h2>No trip selected</h2>' +
      '<p class="small muted">' + U.esc(text || 'Create a trip to get started.') + '</p>' +
      '<div class="row" style="justify-content:center;margin-top:12px">' +
        '<button class="btn btn-primary" data-act="new-trip">' + APP.ico('plus') + ' Create a trip</button>' +
        '<button class="btn" data-act="load-sample">Load sample trip</button>' +
      '</div></div>';
  }
  APP.noTrip = noTrip;

  /* ------------------------------------------------------------ timeline item */
  function tlItem(a, day, i) {
    const cat = APP.catMeta(a.category);
    const time = a.startTime ? U.fmtTime(a.startTime) : '—';
    const end = a.endTime ? U.fmtTime(a.endTime) : '';
    const cost = U.num(a.actCost || a.estCost);
    const sub = [];
    if (a.location) sub.push(U.esc(a.location));
    if (a.duration) sub.push(U.esc(a.duration));
    if (cost) sub.push(U.money(cost, APP.activeTrip().currency));
    if (a.booking) sub.push('#' + U.esc(a.booking));
    return '<div class="tl-item' + (a.done ? ' done' : '') + '" data-day="' + U.attr(day.id) + '" data-actid="' + U.attr(a.id) + '" data-idx="' + i + '">' +
      '<div class="tl-time">' + U.esc(time) + (end ? '<small>to ' + U.esc(end) + '</small>' : '') + '</div>' +
      '<div class="tl-rail"><span class="tl-dot">' + APP.ico(a.done ? 'check' : 'clock') + '</span></div>' +
      '<div class="tl-card" draggable="true" data-act="edit-activity" data-day="' + U.attr(day.id) + '" data-id="' + U.attr(a.id) + '" tabindex="0" role="button" aria-label="Edit ' + U.attr(a.title || 'activity') + '">' +
        (a.photo ? '<img class="tl-thumb" src="' + U.attr(a.photo) + '" alt="">' : '<span class="tl-thumb ph">' + APP.catIcon(a.category) + '</span>') +
        '<div class="tl-main">' +
          '<h4>' + (a.fav ? '★ ' : '') + U.esc(a.title || 'Untitled activity') + '</h4>' +
          '<div class="tl-sub"><span class="chip" style="font-size:.66rem">' + APP.catIcon(a.category) + ' ' + U.esc(cat.l) + '</span>' +
            sub.map(function (s) { return '<span class="dot">·</span><span>' + s + '</span>'; }).join('') +
          '</div>' +
          (a.description ? '<div class="tl-notes">' + U.esc(a.description) + '</div>' : '') +
        '</div>' +
      '</div>' +
      '<div class="tl-actions">' +
        (APP.mapLinkButton ? APP.mapLinkButton(a.lat, a.lng, a.title || a.location) : '') +
        '<button class="icon-btn' + (a.done ? ' on' : '') + '" data-act="toggle-activity-done" data-day="' + U.attr(day.id) + '" data-id="' + U.attr(a.id) + '" title="Mark completed" aria-label="Mark completed">' + APP.ico('check') + '</button>' +
        '<button class="icon-btn' + (a.fav ? ' on' : '') + '" data-act="toggle-activity-fav" data-day="' + U.attr(day.id) + '" data-id="' + U.attr(a.id) + '" title="Favourite" aria-label="Favourite">' + APP.ico('star') + '</button>' +
        '<button class="icon-btn" data-act="edit-activity" data-day="' + U.attr(day.id) + '" data-id="' + U.attr(a.id) + '" title="Edit" aria-label="Edit">' + APP.ico('edit') + '</button>' +
        '<button class="icon-btn" data-act="dup-activity" data-day="' + U.attr(day.id) + '" data-id="' + U.attr(a.id) + '" title="Duplicate" aria-label="Duplicate">' + APP.ico('copy') + '</button>' +
        '<button class="icon-btn" data-act="del-activity" data-day="' + U.attr(day.id) + '" data-id="' + U.attr(a.id) + '" title="Delete" aria-label="Delete">' + APP.ico('trash') + '</button>' +
      '</div>' +
    '</div>';
  }

  /* ------------------------------------------------------------ activity form */
  APP.activityForm = function (dayId, actId, preset) {
    const t = APP.activeTrip();
    if (!t) return;
    const day = APP.day(t, dayId) || APP.currentDay(t);
    if (!day) return APP.toast('Add a day first.', 'err');
    const existing = actId ? (day.activities || []).find(function (a) { return a.id === actId; }) : null;
    preset = preset || {};
    const a = existing || {
      id: U.uid('act'), title: '', category: preset.category || 'sightseeing', description: '', duration: '',
      location: day.location || '', address: '', lat: '', lng: '', mapLink: '',
      startDate: day.date, startTime: '', endDate: day.date, endTime: '',
      estCost: '', actCost: '', booking: '', contact: '', photo: '', notes: '', done: false, fav: false
    };
    if (!existing && preset.title) a.title = preset.title;
    if (!existing && preset.time) a.startTime = preset.time;

    const fieldList = [
        { type: 'section', label: 'What' },
        { k: 'title', label: 'Activity title', required: true, span: 2, placeholder: 'Acropolis of Athens' },
        { k: 'category', label: 'Category', type: 'select', options: APP.ACT_CATS.map(function (c) { return { v: c.v, l: c.e + ' ' + c.l }; }) },
        { k: 'duration', label: 'Estimated duration', placeholder: '2 hours' },
        { k: 'description', label: 'Description', type: 'textarea', span: 2, rows: 2 },
        { type: 'section', label: 'Where' },
        { k: 'location', label: 'Location', type: 'place', lat: a.lat, lng: a.lng, placeholder: 'Search a place, or use the map' },
        { k: 'address', label: 'Full address', placeholder: 'Athens 105 58, Greece' },
        { k: 'lng', label: 'Longitude (optional)', placeholder: '23.7267' },
        { k: 'mapLink', label: 'Map link (optional)', type: 'url', span: 2, placeholder: 'https://maps.google.com/?q=…' },
        { type: 'section', label: 'When' },
        { k: 'startDate', label: 'Start date', type: 'date' },
        { k: 'startTime', label: 'Start time', type: 'time' },
        { k: 'endDate', label: 'End date', type: 'date' },
        { k: 'endTime', label: 'End time', type: 'time' },
        (existing && (t.days || []).length > 1 ? {
          k: 'moveToDay', label: 'Belongs to day', type: 'select', span: 2,
          help: 'Choose another day to move this activity there.',
          options: t.days.map(function (d, i) { return { v: d.id, l: 'Day ' + (i + 1) + ' · ' + U.fmtDate(d.date) }; })
        } : null),
        { type: 'section', label: 'Cost & booking' },
        { k: 'estCost', label: 'Estimated cost', type: 'number', min: 0 },
        { k: 'actCost', label: 'Actual cost', type: 'number', min: 0 },
        { k: 'booking', label: 'Booking / confirmation no.', placeholder: 'ABC123' },
        { k: 'contact', label: 'Contact information', placeholder: 'Phone, email or website' },
        { k: 'paymentStatus', label: 'Payment status', type: 'select', options: ['Unpaid', 'Deposit paid', 'Paid'].map(function (x) { return { v: x, l: x }; }) },
        { k: 'priority', label: 'Priority', type: 'select', options: ['High', 'Medium', 'Low'].map(function (x) { return { v: x, l: x }; }) },
        { k: 'assigned', label: 'Assigned travellers', type: 'multiselect', span: 2,
          options: (t.travellers || []).map(function (p) { return { v: p.id, l: p.name }; }) },
        { k: 'reminder', label: 'Reminder', type: 'checkbox', checkLabel: 'Remind me about this activity' },
        { k: 'reminderDate', label: 'Reminder date', type: 'date' },
        { k: 'reminderTime', label: 'Reminder time', type: 'time' },
        { type: 'section', label: 'Extras' },
        { k: 'photo', label: 'Photos', type: 'image', multi: true, photos: a.photos || [], span: 2 },
        { k: 'notes', label: 'Personal notes', type: 'textarea', span: 2, rows: 2 },
        { k: 'done', label: 'Completed', type: 'checkbox', checkLabel: 'I have done this activity' },
        { k: 'fav', label: 'Favourite', type: 'checkbox', checkLabel: 'Mark as a favourite' },
        { k: 'website', label: 'Website', type: 'url', span: 2, placeholder: 'https://' }
    ].filter(Boolean);
    APP.openForm({
      title: existing ? 'Edit activity' : 'Add activity · Day ' + APP.dayNumber(t, day),
      size: 'wide',
      submitLabel: existing ? 'Save activity' : 'Add to day',
      fields: fieldList,
      values: Object.assign({
        moveToDay: day.id,
        reminderDate: (a.reminder && a.reminder.date) || '',
        reminderTime: (a.reminder && a.reminder.time) || '',
        reminder: !!(a.reminder && a.reminder.on)
      }, a),
      validate: function (v) {
        const e = {};
        if (v.startDate && v.endDate && v.endDate < v.startDate) e.endDate = 'End date cannot be before the start date.';
        if (v.startDate === v.endDate && v.startTime && v.endTime && v.endTime < v.startTime)
          e.endTime = 'End time is before the start time. If this runs past midnight, set the end date to the next day.';
        return e;
      },
      onSubmit: function (v) {
        const target = existing || a;
        Object.keys(v).forEach(function (k) {
          if (k === 'moveToDay' || k === 'reminderDate' || k === 'reminderTime') return;
          if (k === 'locationLat' || k === 'locationLng') return;
          target[k] = v[k];
        });
        if (v.photoPhotos) target.photos = v.photoPhotos;
        target.lat = v.locationLat == null ? (target.lat || null) : v.locationLat;
        target.lng = v.locationLng == null ? (target.lng || null) : v.locationLng;
        target.reminder = v.reminder ? { on: true, date: v.reminderDate || target.startDate, time: v.reminderTime || target.startTime || '' } : null;
        if (!Array.isArray(target.assigned)) target.assigned = [];
        target.estCost = v.estCost === '' ? '' : U.num(v.estCost);
        target.actCost = v.actCost === '' ? '' : U.num(v.actCost);
        if (existing && v.moveToDay && v.moveToDay !== day.id) {
          const dest = APP.day(t, v.moveToDay);
          if (dest) {
            day.activities = (day.activities || []).filter(function (x) { return x.id !== target.id; });
            dest.activities = dest.activities || [];
            dest.activities.push(target);
            target.startDate = dest.date;
            if (!target.endDate || target.endDate === day.date) target.endDate = dest.date;
            APP.itinDay = dest.id;
            return APP.saveTrip(t).then(function () {
              APP.renderView();
              APP.toast('Moved to Day ' + APP.dayNumber(t, dest) + '.', 'ok');
            });
          }
        }
        if (!existing) {
          day.activities = day.activities || [];
          day.activities.push(target);
          if (!day.activities._sorted) sortDay(day, false);
        }
        if (target.startDate && target.startDate !== day.date && !existing) {
          // move to the matching day when the date was changed
          const other = (t.days || []).find(function (d) { return d.date === target.startDate; });
          if (other && other.id !== day.id) {
            day.activities = day.activities.filter(function (x) { return x.id !== target.id; });
            other.activities = other.activities || [];
            other.activities.push(target);
            APP.itinDay = other.id;
          }
        }
        return APP.saveTrip(t).then(function () {
          APP.renderView();
          APP.toast(existing ? 'Activity updated.' : 'Activity added.', 'ok');
        });
      },
      extraFooter: existing ? '<button class="btn btn-danger left" data-delete-activity type="button">' + APP.ico('trash') + ' Delete</button>' : '',
      onMount: function (modal, close) {
        const del = modal.querySelector('[data-delete-activity]');
        if (del) del.addEventListener('click', function () {
          close();
          setTimeout(function () { APP.actions['del-activity']({ dataset: { day: day.id, id: actId } }, null); }, 40);
        });
      }
    });
  };

  /* -------------------------------------------------------------- day forms */
  APP.dayForm = function (dayId) {
    const t = APP.activeTrip();
    const day = APP.day(t, dayId);
    if (!day) return;
    APP.openForm({
      title: 'Day ' + APP.dayNumber(t, day) + ' details',
      submitLabel: 'Save day',
      fields: [
        { k: 'date', label: 'Date', type: 'date', required: true },
        { k: 'title', label: 'Day title', placeholder: 'Arrival in Athens' },
        { k: 'location', label: 'Location', type: 'place', lat: day.lat, lng: day.lng, placeholder: 'Athens, Greece' },
        { k: 'photo', label: 'Photos for this day', type: 'image', multi: true, photos: day.photos || [], span: 2 },
        { k: 'notes', label: 'Notes for the day', type: 'textarea', span: 2, rows: 3 }
      ],
      values: { date: day.date, title: day.title, location: day.location, photo: day.photo, notes: day.notes },
      validate: function (v) {
        const e = {};
        const clash = (t.days || []).find(function (d) { return d.date === v.date && d.id !== day.id; });
        if (clash) e.date = 'Another day already uses this date. Edit that day instead.';
        return e;
      },
      onSubmit: function (v) {
        Object.keys(v).forEach(function (k) {
          if (k === 'locationLat' || k === 'locationLng') return;
          day[k] = v[k];
        });
        if (v.photoPhotos) day.photos = v.photoPhotos;
        day.lat = v.locationLat == null ? (day.lat || null) : v.locationLat;
        day.lng = v.locationLng == null ? (day.lng || null) : v.locationLng;
        t.days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
        (day.activities || []).forEach(function (a) {
          if (!a.startDate || a.startDate === day.date) a.startDate = v.date;
        });
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Day updated.', 'ok'); });
      }
    });
  };

  function sortDay(day, save) {
    const acts = day.activities || [];
    acts.sort(function (a, b) {
      const ak = (a.startTime || '99:99') + (a.title || '');
      const bk = (b.startTime || '99:99') + (b.title || '');
      return ak < bk ? -1 : ak > bk ? 1 : 0;
    });
    if (save) {
      const t = APP.activeTrip();
      APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Sorted by start time.', 'ok'); });
    }
  }

  /* ---------------------------------------------------------------- actions */
  APP.actions['pick-day'] = function (el) {
    APP.itinDay = el.dataset.id;
    APP.renderView();
  };
  APP.actions['add-day'] = function () {
    const t = APP.activeTrip();
    if (!t) return APP.tripForm(null);
    const last = t.days[t.days.length - 1];
    const date = last ? U.addDays(last.date, 1) : (t.departDate || U.todayISO());
    const d = { id: U.uid('day'), date: date, title: '', location: last ? last.location : (t.city || ''), photo: '', notes: '', weather: null, activities: [] };
    t.days.push(d);
    if (!t.returnDate || t.returnDate < date) t.returnDate = date;
    APP.itinDay = d.id;
    APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Day added.', 'ok'); });
  };
  APP.actions['edit-day'] = function (el) { APP.dayForm(el.dataset.id); };
  APP.actions['del-day'] = function (el) {
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.id);
    if (!day) return;
    const n = (day.activities || []).length;
    APP.confirm({
      title: 'Delete ' + U.fmtDate(day.date) + '?',
      message: n ? 'This day has ' + n + ' activit' + (n === 1 ? 'y' : 'ies') + '. They will be removed with the day.' : 'This empty day will be removed from the itinerary.',
      confirmLabel: 'Delete day', danger: true
    }).then(function (ok) {
      if (!ok) return;
      const idx = t.days.indexOf(day);
      t.days.splice(idx, 1);
      APP.itinDay = t.days[Math.max(0, idx - 1)] ? t.days[Math.max(0, idx - 1)].id : null;
      APP.saveTrip(t).then(function () {
        APP.renderView();
        APP.toastUndo('Day deleted.', function () {
          t.days.splice(idx, 0, day);
          t.days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
          APP.saveTrip(t).then(function () { APP.renderView(); });
        });
      });
    });
  };
  APP.actions['sort-day'] = function (el) {
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.id);
    if (day) sortDay(day, true);
  };
  APP.actions['new-activity'] = function (el) {
    const t = APP.activeTrip();
    if (!t) return APP.tripForm(null);
    const day = el.dataset.day || (APP.currentDay(t) || {}).id;
    APP.activityForm(day);
  };
  APP.actions['edit-activity'] = function (el, e) {
    if (APP.canEdit && !APP.canEdit(APP.activeTrip())) {
      return APP.toast('This trip is shared with you as a viewer — ask the owner for edit access.', '', 5000);
    }
    if (e) e.stopPropagation();
    APP.activityForm(el.dataset.day, el.dataset.id);
  };
  APP.actions['dup-activity'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.day);
    if (!day) return;
    const a = (day.activities || []).find(function (x) { return x.id === el.dataset.id; });
    if (!a) return;
    const copy = Object.assign({}, a, { id: U.uid('act'), title: a.title + ' (copy)', done: false });
    const i = day.activities.indexOf(a);
    day.activities.splice(i + 1, 0, copy);
    APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Activity duplicated.', 'ok'); });
  };
  APP.actions['del-activity'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.day);
    if (!day) return;
    const idx = (day.activities || []).findIndex(function (x) { return x.id === el.dataset.id; });
    if (idx < 0) return;
    const a = day.activities[idx];
    APP.confirm({
      title: 'Delete activity?',
      message: '“' + U.esc(a.title || 'Untitled activity') + '” will be removed from ' + U.fmtDate(day.date) + '.',
      confirmLabel: 'Delete', danger: true
    }).then(function (ok) {
      if (!ok) return;
      day.activities.splice(idx, 1);
      APP.saveTrip(t).then(function () {
        APP.renderView();
        APP.toastUndo('Activity deleted.', function () {
          day.activities.splice(idx, 0, a);
          APP.saveTrip(t).then(function () { APP.renderView(); });
        });
      });
    });
  };
  APP.actions['toggle-activity-done'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.day);
    const a = day && (day.activities || []).find(function (x) { return x.id === el.dataset.id; });
    if (!a) return;
    a.done = !a.done;
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };
  APP.actions['toggle-activity-fav'] = function (el, e) {
    if (e) e.stopPropagation();
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.day);
    const a = day && (day.activities || []).find(function (x) { return x.id === el.dataset.id; });
    if (!a) return;
    a.fav = !a.fav;
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };
  APP.actions['quick-cat'] = function (el) {
    const t = APP.activeTrip();
    if (!t) return APP.tripForm(null);
    const day = APP.currentDay(t);
    const kind = el.dataset.kind;
    if (kind === 'meal') return APP.mealForm(null, { date: day.date });
    if (kind === 'transport') return APP.transportForm(null, { depDate: day.date });
    if (kind === 'hotel') return APP.stayForm(null, { inDate: day.date });
    if (kind === 'shopping') return APP.shoppingForm(null);
    const preset = kind === 'shopping' ? { category: 'shopping' } : kind === 'other' ? { category: 'other' } : { category: 'sightseeing' };
    APP.activityForm(day.id, null, preset);
  };
  APP.quickAdd = function () {
    const t = APP.activeTrip();
    if (!t) return APP.tripForm(null);
    const day = APP.currentDay(t);
    APP.openModal({
      title: 'Quick add',
      size: 'narrow',
      body: '<div class="stack">' +
        '<button class="btn btn-block" data-q="act">' + APP.ico('pin') + ' Activity on Day ' + (day ? APP.dayNumber(t, day) : '—') + '</button>' +
        '<button class="btn btn-block" data-q="meal">' + APP.ico('food') + ' Meal / restaurant</button>' +
        '<button class="btn btn-block" data-q="expense">' + APP.ico('wallet') + ' Expense</button>' +
        '<button class="btn btn-block" data-q="shop">' + APP.ico('bag') + ' Shopping item</button>' +
        '<button class="btn btn-block" data-q="transport">' + APP.ico('plane') + ' Transport booking</button>' +
        '<button class="btn btn-block" data-q="stay">' + APP.ico('bed') + ' Accommodation</button>' +
        '<button class="btn btn-block" data-q="note">' + APP.ico('bell') + ' Note or reminder</button>' +
        '</div>',
      footer: '<button class="btn" data-close type="button">Close</button>',
      onMount: function (modal, close) {
        modal.querySelectorAll('[data-q]').forEach(function (b) {
          b.addEventListener('click', function () {
            const k = b.dataset.q;
            close();
            setTimeout(function () {
              if (k === 'act') APP.activityForm(day ? day.id : null);
              else if (k === 'meal') APP.mealForm(null, { date: day ? day.date : '' });
              else if (k === 'expense') APP.expenseForm(null, { date: day ? day.date : '' });
              else if (k === 'shop') APP.shoppingForm(null);
              else if (k === 'transport') APP.transportForm(null, { depDate: day ? day.date : '' });
              else if (k === 'stay') APP.stayForm(null, { inDate: day ? day.date : '' });
              else if (k === 'note') APP.noteForm(null, { date: day ? day.date : '' });
            }, 40);
          });
        });
      }
    });
  };

  /* ------------------------------------------------------------- drag & drop */
  let dragSrc = null;
  APP.bindTimelineDnD = function () {
    if (APP.canEdit && !APP.canEdit(APP.activeTrip())) return;   // viewers cannot reorder
    const tl = U.byId('timeline');
    if (!tl) return;
    tl.querySelectorAll('.tl-card').forEach(function (card) {
      card.addEventListener('dragstart', function (e) {
        const item = card.closest('.tl-item');
        dragSrc = { dayId: item.dataset.day, actId: item.dataset.actid };
        item.classList.add('dragging');
        try {
          e.dataTransfer.setData('text/plain', item.dataset.actid);
          e.dataTransfer.effectAllowed = 'move';
        } catch (err) {}
      });
      card.addEventListener('dragend', function () {
        const item = card.closest('.tl-item');
        item.classList.remove('dragging');
        tl.querySelectorAll('.drop-target').forEach(function (x) { x.classList.remove('drop-target'); });
      });
      card.addEventListener('click', function (e) {
        if (e.target.closest('button')) return;
        APP.activityForm(card.dataset.day, card.dataset.id);
      });
      card.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          APP.activityForm(card.dataset.day, card.dataset.id);
        }
      });
    });
    tl.querySelectorAll('.tl-item').forEach(function (item) {
      item.addEventListener('dragover', function (e) {
        if (!dragSrc) return;
        e.preventDefault();
        item.classList.add('drop-target');
      });
      item.addEventListener('dragleave', function () { item.classList.remove('drop-target'); });
      item.addEventListener('drop', function (e) {
        e.preventDefault();
        item.classList.remove('drop-target');
        if (!dragSrc) return;
        moveActivity(dragSrc.dayId, dragSrc.actId, item.dataset.day, item.dataset.actid);
        dragSrc = null;
      });
    });
    const end = U.byId('tl-end');
    if (end) {
      end.addEventListener('dragover', function (e) { if (dragSrc) { e.preventDefault(); end.style.borderColor = 'var(--accent)'; } });
      end.addEventListener('dragleave', function () { end.style.borderColor = 'var(--line)'; });
      end.addEventListener('drop', function (e) {
        e.preventDefault();
        end.style.borderColor = 'var(--line)';
        if (!dragSrc) return;
        moveActivity(dragSrc.dayId, dragSrc.actId, dragSrc.dayId, null);
        dragSrc = null;
      });
    }
  };

  function moveActivity(fromDayId, actId, toDayId, beforeActId) {
    const t = APP.activeTrip();
    const from = APP.day(t, fromDayId), to = APP.day(t, toDayId);
    if (!from || !to) return;
    const idx = (from.activities || []).findIndex(function (a) { return a.id === actId; });
    if (idx < 0) return;
    const act = from.activities.splice(idx, 1)[0];
    if (from.id !== to.id) {
      act.startDate = to.date;
      if (act.endDate && act.endDate === from.date) act.endDate = to.date;
    }
    let ins = to.activities.length;
    if (beforeActId) {
      const j = to.activities.findIndex(function (a) { return a.id === beforeActId; });
      if (j >= 0) ins = j;
    }
    to.activities.splice(ins, 0, act);
    APP.saveTrip(t).then(function () {
      APP.renderView();
      APP.toast(from.id !== to.id ? 'Moved to ' + U.fmtShort(to.date) + '.' : 'Order updated.', 'ok', 1600);
    });
  }

  /* ---------------------------------------------------------------- weather */
  const WMO = {
    0: ['Clear sky', '☀️'], 1: ['Mainly clear', '🌤'], 2: ['Partly cloudy', '⛅'], 3: ['Overcast', '☁️'],
    45: ['Fog', '🌫'], 48: ['Freezing fog', '🌫'], 51: ['Light drizzle', '🌦'], 53: ['Drizzle', '🌦'],
    55: ['Heavy drizzle', '🌧'], 61: ['Light rain', '🌦'], 63: ['Rain', '🌧'], 65: ['Heavy rain', '🌧'],
    66: ['Freezing rain', '🌧'], 67: ['Freezing rain', '🌧'], 71: ['Light snow', '🌨'], 73: ['Snow', '🌨'],
    75: ['Heavy snow', '❄️'], 77: ['Snow grains', '🌨'], 80: ['Rain showers', '🌦'], 81: ['Rain showers', '🌧'],
    82: ['Violent showers', '⛈'], 85: ['Snow showers', '🌨'], 86: ['Snow showers', '❄️'],
    95: ['Thunderstorm', '⛈'], 96: ['Thunderstorm with hail', '⛈'], 99: ['Thunderstorm with hail', '⛈']
  };
  function weatherEmoji(code) { return (WMO[code] || ['—', '🌡'])[1]; }
  function weatherText(w) {
    if (!w) return '';
    const m = WMO[w.code] || ['Forecast', '🌡'];
    return m[0] + ' · ' + Math.round(w.tmax) + '° / ' + Math.round(w.tmin) + '°C';
  }
  APP.actions['weather'] = function (el) {
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.id);
    if (!day) return;
    const place = day.location || t.city || t.country;
    if (!place) return APP.toast('Add a location to this day first.', 'err');
    const today = U.todayISO();
    const diff = U.diffDays(today, day.date);
    if (diff < -1 || diff > 15) {
      return APP.openModal({
        title: 'Forecast not available yet',
        size: 'narrow',
        body: '<p class="small">Forecasts are reliable about 16 days ahead. ' + U.esc(U.fmtDate(day.date)) +
          ' is ' + (diff > 0 ? diff + ' days away' : 'in the past') + ', so no forecast is shown rather than an invented one.</p>',
        footer: '<button class="btn btn-primary" data-close type="button">OK</button>'
      });
    }
    APP.toast('Fetching forecast for ' + place + '…');
    fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(place))
      .then(function (r) { if (!r.ok) throw new Error('Geocoding failed (' + r.status + ')'); return r.json(); })
      .then(function (g) {
        if (!g.results || !g.results.length) throw new Error('Could not find “' + place + '” on the map service.');
        const loc = g.results[0];
        return fetch('https://api.open-meteo.com/v1/forecast?latitude=' + loc.latitude + '&longitude=' + loc.longitude +
          '&daily=weather_code,temperature_2m_max,temperature_2m_min&timezone=auto&start_date=' + day.date + '&end_date=' + day.date)
          .then(function (r) { if (!r.ok) throw new Error('Weather service returned ' + r.status); return r.json(); });
      })
      .then(function (w) {
        if (!w.daily || !w.daily.time || !w.daily.time.length) throw new Error('No forecast for that date.');
        day.weather = {
          tmax: w.daily.temperature_2m_max[0], tmin: w.daily.temperature_2m_min[0],
          code: w.daily.weather_code[0], place: place, at: new Date().toISOString()
        };
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Forecast added for ' + U.fmtShort(day.date) + '.', 'ok'); });
      })
      .catch(function (e) {
        APP.toast('Weather unavailable: ' + e.message + ' (needs internet).', 'err', 6000);
      });
  };
  APP.weatherText = weatherText;
  APP.weatherEmoji = weatherEmoji;
})();


