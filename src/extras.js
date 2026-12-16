/* =====================================================================
   Calendar, map, settings, export / import, sample data
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  /* -------------------------------------------------------------- calendar */
  APP.calendarEvents = function (trips, from, to) {
    const out = [];
    const push = function (e) {
      if (from && e.date < from) return;
      if (to && e.date > to) return;
      out.push(e);
    };
    (trips || []).forEach(function (t) {
      const base = { tripId: t.id, tripTitle: t.title || 'Trip' };
      if (t.departDate) push(Object.assign({}, base, { date: t.departDate, time: t.departTime, title: 'Depart · ' + (t.fromLocation || t.city || 'Trip start'), kind: 'move', emoji: '🛫', route: 'itinerary' }));
      if (t.returnDate) push(Object.assign({}, base, { date: t.returnDate, time: t.returnTime, title: 'Return home', kind: 'move', emoji: '🛬', route: 'itinerary' }));
      (t.days || []).forEach(function (d) {
        if (d.title) push(Object.assign({}, base, { date: d.date, title: 'Day ' + APP.dayNumber(t, d) + ' · ' + d.title, kind: 'day', emoji: '📅', route: 'itinerary', dayId: d.id }));
        (d.activities || []).forEach(function (a) {
          push(Object.assign({}, base, {
            date: a.startDate || d.date, time: a.startTime, title: a.title || 'Activity',
            kind: 'activity', emoji: APP.catMeta(a.category).e, route: 'itinerary', dayId: d.id, id: a.id
          }));
        });
      });
      (t.meals || []).forEach(function (m) {
        if (m.date) push(Object.assign({}, base, { date: m.date, time: m.time, title: (m.place || APP.mealMeta(m.meal).l), kind: 'meal', emoji: APP.mealMeta(m.meal).e, route: 'food' }));
      });
      (t.transport || []).forEach(function (x) {
        if (x.depDate) push(Object.assign({}, base, { date: x.depDate, time: x.depTime, title: (x.type || 'Transport') + ' ' + (x.from || '') + ' → ' + (x.to || ''), kind: 'move', emoji: '✈️', route: 'transport' }));
        if (x.arrDate && x.arrDate !== x.depDate) push(Object.assign({}, base, { date: x.arrDate, time: x.arrTime, title: 'Arrive ' + (x.to || ''), kind: 'move', emoji: '🛬', route: 'transport' }));
      });
      (t.stays || []).forEach(function (s) {
        if (s.inDate) push(Object.assign({}, base, { date: s.inDate, time: s.inTime, title: 'Check-in · ' + (s.name || 'Stay'), kind: 'stay', emoji: '🏨', route: 'accommodation' }));
        if (s.outDate) push(Object.assign({}, base, { date: s.outDate, time: s.outTime, title: 'Check-out · ' + (s.name || 'Stay'), kind: 'stay', emoji: '🧳', route: 'accommodation' }));
      });
      (t.notesList || []).forEach(function (n) {
        if (n.reminder && n.date) push(Object.assign({}, base, { date: n.date, time: n.time, title: 'Reminder · ' + (n.title || ''), kind: 'note', emoji: '🔔', route: 'notes' }));
      });
    });
    return out.sort(function (a, b) {
      const ak = a.date + (a.time || '99:99'), bk = b.date + (b.time || '99:99');
      return ak < bk ? -1 : ak > bk ? 1 : 0;
    });
  };

  APP.calState = APP.calState || { mode: 'month', cursor: U.todayISO(), selected: U.todayISO(), trip: 'all' };

  APP.views.calendar = function () {
    const st = APP.calState;
    const trips = st.trip === 'all' ? APP.trips : APP.trips.filter(function (t) { return t.id === st.trip; });
    const t = APP.activeTrip();
    // if the visible month has nothing, jump to the active trip's month
    const probe = U.parseISO(st.cursor) || new Date();
    const mStart = U.iso(new Date(probe.getFullYear(), probe.getMonth(), 1));
    const mEnd = U.iso(new Date(probe.getFullYear(), probe.getMonth() + 1, 0));
    if (t && t.departDate && t.departDate.slice(0, 7) !== st.cursor.slice(0, 7) && !APP.calendarEvents(trips, mStart, mEnd).some(function (e) { return e.tripId === t.id; })) {
      st.cursor = t.departDate;
      st.selected = t.departDate;
    }
    let html = t ? APP.tripHeader(t) : '';
    const cur = U.parseISO(st.cursor) || new Date();
    const monthLabel = MONTHS(cur.getMonth()) + ' ' + cur.getFullYear();

    html += '<div class="card" style="margin-bottom:16px"><div class="row" style="gap:10px">' +
      '<div class="tabs">' + ['month', 'week', 'day'].map(function (m) {
        return '<button type="button" data-act="cal-mode" data-mode="' + m + '" class="' + (st.mode === m ? 'active' : '') + '">' + m.charAt(0).toUpperCase() + m.slice(1) + '</button>';
      }).join('') + '</div>' +
      '<select id="cal-trip" style="padding:8px 10px;border-radius:10px;border:1px solid var(--line);background:var(--panel-2);font-size:.84rem">' +
        '<option value="all"' + (st.trip === 'all' ? ' selected' : '') + '>All trips</option>' +
        APP.trips.map(function (x) { return '<option value="' + U.attr(x.id) + '"' + (st.trip === x.id ? ' selected' : '') + '>' + U.esc(x.title) + '</option>'; }).join('') +
      '</select>' +
      '<span class="spacer" style="margin-left:auto"></span>' +
      '<button class="icon-btn" data-act="cal-prev" title="Previous">' + APP.ico('left') + '</button>' +
      '<strong style="min-width:140px;text-align:center">' + U.esc(st.mode === 'day' ? U.fmtDate(st.cursor) : monthLabel) + '</strong>' +
      '<button class="icon-btn" data-act="cal-next" title="Next">' + APP.ico('right') + '</button>' +
      (t && t.departDate ? '<button class="btn btn-sm" data-act="cal-trip-dates">Trip dates</button>' : '') +
      '<button class="btn btn-sm" data-act="cal-today">Today</button>' +
      '</div></div>';

    if (st.mode === 'month') {
      const first = new Date(cur.getFullYear(), cur.getMonth(), 1);
      const startDow = first.getDay();
      const daysInMonth = new Date(cur.getFullYear(), cur.getMonth() + 1, 0).getDate();
      const from = U.iso(first), to = U.iso(new Date(cur.getFullYear(), cur.getMonth(), daysInMonth));
      const evts = APP.calendarEvents(trips, from, to);
      const byDate = {};
      evts.forEach(function (e) { (byDate[e.date] = byDate[e.date] || []).push(e); });
      html += '<div class="card"><div class="cal-grid">' +
        ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map(function (d) { return '<div class="cal-dow">' + d + '</div>'; }).join('');
      for (let i = 0; i < startDow; i++) html += '<div class="cal-cell blank"></div>';
      for (let d = 1; d <= daysInMonth; d++) {
        const iso = U.iso(new Date(cur.getFullYear(), cur.getMonth(), d));
        const list = byDate[iso] || [];
        html += '<div class="cal-cell' + (iso === U.todayISO() ? ' today' : '') + '" data-act="cal-day" data-date="' + iso + '">' +
          '<span class="dnum">' + d + '</span>' +
          list.slice(0, 3).map(function (e) {
            return '<span class="cal-ev ' + kindClass(e.kind) + '" title="' + U.attr(e.title) + '">' + U.esc(e.title) + '</span>';
          }).join('') +
          (list.length > 3 ? '<span class="tiny muted">+' + (list.length - 3) + ' more</span>' : '') +
          '</div>';
      }
      html += '</div></div>';
    } else if (st.mode === 'week') {
      const d0 = U.parseISO(st.cursor) || new Date();
      const weekStart = new Date(d0); weekStart.setDate(d0.getDate() - d0.getDay());
      const from = U.iso(weekStart), to = U.addDays(from, 6);
      const evts = APP.calendarEvents(trips, from, to);
      html += '<div class="card"><div class="grid" style="grid-template-columns:repeat(7,minmax(0,1fr));gap:8px">' +
        Array.from({ length: 7 }).map(function (_, i) {
          const iso = U.addDays(from, i);
          const list = evts.filter(function (e) { return e.date === iso; });
          return '<div><div class="cal-dow">' + U.DOW[(new Date(iso)).getDay()] + ' ' + U.fmtShort(iso) + '</div>' +
            '<div class="stack" style="gap:4px">' + (list.length ? list.map(function (e) {
              return '<button class="cal-ev ' + kindClass(e.kind) + '" style="display:block;text-align:left;border:0;cursor:pointer;padding:4px 6px;white-space:normal" data-act="cal-open" data-date="' + e.date + '" data-route="' + e.route + '" data-trip="' + U.attr(e.tripId) + '">' +
                (e.time ? U.esc(U.fmtTime(e.time)) + ' · ' : '') + U.esc(e.title) + '</button>';
            }).join('') : '<span class="tiny muted">—</span>') + '</div></div>';
        }).join('') + '</div></div>';
    } else {
      const evts = APP.calendarEvents(trips, st.cursor, st.cursor);
      html += '<div class="card"><div class="card-head"><h2>' + U.esc(U.fmtDate(st.cursor)) + '</h2><span class="chip">' + evts.length + ' event(s)</span></div>';
      if (!evts.length) html += '<p class="small muted">Nothing scheduled on this date.</p>';
      else html += '<div class="item-list">' + evts.map(function (e) {
        return '<div class="item"><span class="ico">' + APP.kindIcon(e.kind) + '</span><span class="body"><strong>' + U.esc(e.title) + '</strong>' +
          '<span class="meta"><span>' + (e.time ? U.esc(U.fmtTime(e.time)) : 'All day') + '</span><span>' + U.esc(e.tripTitle) + '</span></span></span>' +
          '<span class="end"><button class="btn btn-sm" data-act="cal-open" data-date="' + e.date + '" data-route="' + e.route + '" data-trip="' + U.attr(e.tripId) + '">Open</button></span></div>';
      }).join('') + '</div>';
      html += '</div>';
    }

    // agenda for selected date
    const selEvts = APP.calendarEvents(trips, st.selected, st.selected);
    html += '<div class="card" style="margin-top:16px"><div class="card-head"><h2>' + U.esc(U.fmtDate(st.selected)) + '</h2>' +
      '<span class="chip">' + selEvts.length + ' event(s)</span></div>';
    if (!selEvts.length) html += '<p class="small muted">Nothing planned on this date. Pick another day, or add an activity in the itinerary.</p>';
    else html += '<div class="item-list">' + selEvts.map(function (e) {
      return '<div class="item"><span class="ico">' + APP.kindIcon(e.kind) + '</span><span class="body"><strong>' + U.esc(e.title) + '</strong>' +
        '<span class="meta"><span>' + (e.time ? U.esc(U.fmtTime(e.time)) : 'All day') + '</span><span>' + U.esc(e.tripTitle) + '</span></span></span>' +
        '<span class="end"><button class="btn btn-sm" data-act="cal-open" data-date="' + e.date + '" data-route="' + e.route + '" data-trip="' + U.attr(e.tripId) + '">Open</button></span></div>';
    }).join('') + '</div>';
    html += '</div>';
    return html;
  };

  function MONTHS(m) { return ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'][m]; }
  function kindClass(k) {
    return k === 'meal' ? 'food' : k === 'stay' ? 'stay' : k === 'move' ? 'move' : '';
  }
  APP.actions['cal-mode'] = function (el) { APP.calState.mode = el.dataset.mode; APP.renderView(); };
  APP.actions['cal-prev'] = function () {
    const st = APP.calState, d = U.parseISO(st.cursor) || new Date();
    if (st.mode === 'month') d.setMonth(d.getMonth() - 1);
    else if (st.mode === 'week') d.setDate(d.getDate() - 7);
    else d.setDate(d.getDate() - 1);
    st.cursor = U.iso(d); st.selected = st.cursor; APP.renderView();
  };
  APP.actions['cal-next'] = function () {
    const st = APP.calState, d = U.parseISO(st.cursor) || new Date();
    if (st.mode === 'month') d.setMonth(d.getMonth() + 1);
    else if (st.mode === 'week') d.setDate(d.getDate() + 7);
    else d.setDate(d.getDate() + 1);
    st.cursor = U.iso(d); st.selected = st.cursor; APP.renderView();
  };
  APP.actions['cal-today'] = function () {
    APP.calState.cursor = U.todayISO(); APP.calState.selected = U.todayISO(); APP.renderView();
  };
  APP.actions['cal-trip-dates'] = function () {
    const t = APP.activeTrip();
    if (!t || !t.departDate) return;
    APP.calState.cursor = t.departDate;
    APP.calState.selected = t.departDate;
    APP.renderView();
  };
  APP.actions['cal-day'] = function (el) { APP.calState.selected = el.dataset.date; APP.renderView(); };
  APP.actions['cal-open'] = function (el) {
    APP.prefs.activeTripId = el.dataset.trip;
    APP.savePrefs();
    APP.setRoute(el.dataset.route || 'itinerary');
    APP.renderTripSwitch();
  };
  APP.bindCalendar = function () {
    const sel = U.byId('cal-trip');
    if (sel) sel.addEventListener('change', function () { APP.calState.trip = sel.value; APP.renderView(); });
  };

  /* ------------------------------------------------------------------- map */
  APP.mapInstance = null;
  APP.initMap = function () {
    const box = U.byId('map');
    if (!box) return;
    const t = APP.activeTrip();
    if (!t) return;
    const pts = [];
    (t.destinations || []).forEach(function (d) {
      if (d.lat && d.lng) pts.push({ lat: +d.lat, lng: +d.lng, label: d.name, kind: 'destination' });
    });
    APP.allActivities(t).forEach(function (a) {
      if (a.lat && a.lng) pts.push({ lat: +a.lat, lng: +a.lng, label: a.title, kind: 'activity', date: a.startDate });
    });
    if (!window.L) {
      box.innerHTML = '<div class="map-fallback"><div>' + APP.ico('globe') +
        '<p class="small" style="margin-top:8px">The map library could not load (it needs an internet connection).<br>' +
        'Your destinations and their coordinates are listed in this section.</p></div></div>';
      return;
    }
    if (!pts.length) {
      box.innerHTML = '<div class="map-fallback"><div>' + APP.ico('pin') +
        '<p class="small" style="margin-top:8px">No coordinates yet. Add latitude and longitude to a destination or activity — ' +
        'or press “Find coordinates” on a destination and the map fills in.</p></div></div>';
      return;
    }
    if (APP.mapInstance) { try { APP.mapInstance.remove(); } catch (e) {} APP.mapInstance = null; }
    const map = L.map(box, { scrollWheelZoom: false }).setView([pts[0].lat, pts[0].lng], 6);
    APP.mapInstance = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    const latlngs = [];
    pts.forEach(function (p) {
      const icon = L.divIcon({
        className: '', html: '<div style="width:26px;height:26px;border-radius:50%;background:' + APP.prefs.accent +
          ';border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);display:grid;place-items:center;color:#fff;font-size:11px">' +
          (p.kind === 'destination' ? '★' : '•') + '</div>', iconSize: [26, 26], iconAnchor: [13, 13]
      });
      L.marker([p.lat, p.lng], { icon: icon, title: p.label }).addTo(map)
        .bindPopup('<strong>' + U.esc(p.label || '') + '</strong>' + (p.date ? '<br>' + U.esc(U.fmtDate(p.date)) : ''));
      latlngs.push([p.lat, p.lng]);
    });
    if (latlngs.length > 1) L.polyline(latlngs, { color: APP.prefs.accent, weight: 3, opacity: .6, dashArray: '6 6' }).addTo(map);
    try { map.fitBounds(L.latLngBounds(latlngs), { padding: [30, 30] }); } catch (e) {}
    setTimeout(function () { try { map.invalidateSize(); } catch (e) {} }, 200);
  };

  APP.actions['geocode-destination'] = function (el) {
    const t = APP.activeTrip();
    const d = (t.destinations || []).find(function (x) { return x.id === el.dataset.id; });
    if (!d) return;
    APP.toast('Looking up ' + d.name + '…');
    fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(d.name + (d.country ? ', ' + d.country : '')))
      .then(function (r) { if (!r.ok) throw new Error('Geocoding service returned ' + r.status); return r.json(); })
      .then(function (g) {
        if (!g.results || !g.results.length) throw new Error('No match found for “' + d.name + '”');
        d.lat = g.results[0].latitude;
        d.lng = g.results[0].longitude;
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Coordinates added for ' + d.name + '.', 'ok'); });
      })
      .catch(function (e) { APP.toast('Could not find coordinates: ' + e.message + ' (needs internet).', 'err', 5000); });
  };

  /* --------------------------------------------------------------- settings */
  APP.views.settings = function () {
    const p = APP.prefs;
    let html = '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Appearance</h2><span class="spacer"></span>' +
      '<label class="switch"><input type="checkbox" id="dark-toggle"' + (p.theme === 'dark' ? ' checked' : '') + '> Dark mode</label></div>' +
      '<div class="small muted" style="margin-bottom:10px">Predefined themes</div><div class="theme-grid">' +
      Object.keys(APP.THEMES).map(function (k) {
        const th = APP.THEMES[k];
        return '<button type="button" class="theme-card' + (p.preset === k ? ' active' : '') + '" data-act="set-theme" data-theme="' + k + '">' +
          '<span class="theme-swatch" style="background:linear-gradient(135deg,' + th.nav[1] + ',' + th.bg + ')"><i style="background:' + th.accent + '"></i></span>' +
          '<span>' + U.esc(th.name) + '</span></button>';
      }).join('') + '</div></div>';

    html += '<div class="split" style="margin-bottom:16px">';
    html += '<div class="card"><div class="card-head"><h2>Custom theme</h2></div><div class="form-grid">' +
      '<div class="field"><label for="acc-1">Accent colour</label><input type="color" id="acc-1" value="' + U.attr(p.accent) + '"></div>' +
      '<div class="field"><label for="acc-2">Secondary colour</label><input type="color" id="acc-2" value="' + U.attr(p.accent2) + '"></div>' +
      '<div class="field"><label for="font-sel">Font</label><select id="font-sel">' +
        [['sans', 'Modern sans'], ['serif', 'Serif'], ['rounded', 'Rounded'], ['mono', 'Monospace']].map(function (f) {
          return '<option value="' + f[0] + '"' + (p.font === f[0] ? ' selected' : '') + '>' + f[1] + '</option>';
        }).join('') + '</select></div>' +
      '<div class="field"><label for="card-sel">Card style</label><select id="card-sel">' +
        [['default', 'Soft shadow'], ['soft', 'Flat'], ['outline', 'Outlined']].map(function (f) {
          return '<option value="' + f[0] + '"' + (p.cardStyle === f[0] ? ' selected' : '') + '>' + f[1] + '</option>';
        }).join('') + '</select></div>' +
      '</div><div class="row" style="margin-top:12px"><button class="btn btn-primary btn-sm" data-act="apply-custom">Apply theme</button>' +
      '<button class="btn btn-sm" data-act="reset-theme">Reset to default</button></div></div>';

    html += '<div class="card"><div class="card-head"><h2>Background image</h2></div>' +
      '<p class="small muted">Use your own photo behind the app. Stored in this browser.</p>' +
      '<div class="row" style="gap:8px;margin-bottom:10px">' +
        '<span class="btn btn-sm filebtn">' + APP.ico('upload') + ' Choose image<input type="file" accept="image/*" id="bg-input"></span>' +
        (p.bgImage ? '<button class="btn btn-sm" data-act="clear-bg">Remove</button>' : '') +
      '</div>' +
      '<div class="field" style="margin-bottom:10px"><label for="bg-opacity">Image opacity <span class="muted" id="bg-op-val">' + Math.round(p.bgOpacity * 100) + '%</span></label>' +
        '<input type="range" id="bg-opacity" min="0" max="100" value="' + Math.round(p.bgOpacity * 100) + '"></div>' +
      '<div class="field" style="margin-bottom:10px"><label for="bg-blur">Blur <span class="muted" id="bg-blur-val">' + p.bgBlur + 'px</span></label>' +
        '<input type="range" id="bg-blur" min="0" max="14" value="' + p.bgBlur + '"></div>' +
      '<div class="field"><label for="bg-pos">Position</label><select id="bg-pos">' +
        ['center', 'top', 'bottom', 'left', 'right'].map(function (x) {
          return '<option value="' + x + '"' + (p.bgPos === x ? ' selected' : '') + '>' + x.charAt(0).toUpperCase() + x.slice(1) + '</option>';
        }).join('') + '</select></div></div>';
    html += '</div>';

    const bytes = JSON.stringify(APP.trips).length;
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Data & backup</h2>' +
      '<span class="chip">' + (APP.Store.mode === 'idb' ? 'IndexedDB' : 'localStorage') + '</span></div>' +
      '<p class="small muted">Everything lives in this browser only — no account, no server. About ' + Math.max(1, Math.round(bytes / 1024)) + ' KB of trip data across ' + APP.trips.length + ' trip(s).</p>' +
      '<div class="banner" style="margin-bottom:12px">' + APP.ico('info') +
        '<div>Data is <strong>not encrypted</strong>. Anyone using this browser profile can read it. Export a JSON backup before clearing browser data.</div></div>' +
      '<div class="row" style="gap:8px">' +
        '<button class="btn" data-act="export-all">' + APP.ico('download') + ' Export all trips (JSON)</button>' +
        '<span class="btn filebtn">' + APP.ico('upload') + ' Import backup<input type="file" accept="application/json,.json" id="import-input"></span>' +
        '<button class="btn" data-act="print-app">' + APP.ico('printer') + ' Print current view</button>' +
        '<button class="btn btn-danger" data-act="wipe-all">' + APP.ico('trash') + ' Delete all data</button>' +
      '</div></div>';

    html += '<div class="split"><div class="card"><div class="card-head"><h2>Online features</h2></div>' +
      '<p class="small muted">These need an internet connection. Everything else works offline.</p>' +
      '<div class="item-list">' +
        '<div class="item"><span class="ico">🗺</span><span class="body"><strong>Map tiles</strong><span class="meta"><span>OpenStreetMap via Leaflet</span></span></span></div>' +
        '<div class="item"><span class="ico">🌤</span><span class="body"><strong>Weather forecast</strong><span class="meta"><span>Open-Meteo · ~16 days ahead</span></span></span></div>' +
        '<div class="item"><span class="ico">📍</span><span class="body"><strong>Coordinate lookup</strong><span class="meta"><span>Open-Meteo geocoding</span></span></span></div>' +
      '</div>' +
      '<p class="tiny muted" style="margin-top:10px">No currency conversion is included: exchange rates would need a live source, and a stale rate is worse than none.</p></div>';

    html += '<div class="card"><div class="card-head"><h2>About</h2></div><dl class="kv">' +
      '<dt>Version</dt><dd>v' + APP.version + ' · ' + APP.built + '</dd>' +
      '<dt>Storage</dt><dd>' + (APP.Store.mode === 'idb' ? 'IndexedDB (trips, photos, documents)' : 'localStorage fallback (smaller capacity)') + '</dd>' +
      '<dt>Preferences</dt><dd>localStorage</dd>' +
      '<dt>Charts</dt><dd>' + (window.Chart ? 'Chart.js' : 'Built-in SVG fallback (Chart.js did not load)') + '</dd>' +
      '<dt>PDF</dt><dd>' + (window.jspdf ? 'jsPDF' : 'Print-to-PDF fallback') + '</dd>' +
      '</dl><p class="tiny muted" style="margin-top:10px">Built as a single offline-first HTML file. Works in current Chrome, Edge, Firefox and Safari.</p></div></div>';
    return html;
  };

  APP.actions['set-theme'] = function (el) {
    const k = el.dataset.theme;
    const th = APP.THEMES[k];
    APP.prefs.preset = k;
    APP.prefs.accent = th.accent;
    APP.prefs.accent2 = th.accent2;
    if (k !== 'custom') APP.prefs.theme = th.mode;
    APP.savePrefs();
    APP.applyTheme();
    updateThemeBtn();
    APP.renderView();
  };
  APP.actions['apply-custom'] = function () {
    APP.prefs.preset = 'custom';
    APP.prefs.accent = U.byId('acc-1').value;
    APP.prefs.accent2 = U.byId('acc-2').value;
    APP.prefs.font = U.byId('font-sel').value;
    APP.prefs.cardStyle = U.byId('card-sel').value;
    APP.savePrefs();
    APP.applyTheme();
    APP.renderView();
    APP.toast('Theme applied.', 'ok');
  };
  APP.actions['reset-theme'] = function () {
    APP.prefs.preset = 'ocean';
    APP.prefs.accent = '#0f6fb8';
    APP.prefs.accent2 = '#0f9e93';
    APP.prefs.theme = 'light';
    APP.prefs.font = 'sans';
    APP.prefs.cardStyle = 'default';
    APP.prefs.bgImage = '';
    APP.prefs.bgOpacity = 0.35;
    APP.prefs.bgBlur = 0;
    APP.prefs.bgPos = 'center';
    APP.savePrefs();
    APP.applyTheme();
    updateThemeBtn();
    APP.renderView();
    APP.toast('Theme reset.', 'ok');
  };
  APP.actions['clear-bg'] = function () {
    APP.prefs.bgImage = '';
    APP.savePrefs(); APP.applyTheme(); APP.renderView();
  };
  APP.actions['wipe-all'] = function () {
    APP.confirm({
      title: 'Delete all data?',
      message: 'All ' + APP.trips.length + ' trip(s), photos and documents will be removed from this browser.',
      detail: 'Export a JSON backup first if you want to keep them.',
      confirmLabel: 'Delete everything', danger: true
    }).then(function (ok) {
      if (!ok) return;
      const backup = U.clone(APP.trips);
      APP.Store.clear().then(function () {
        APP.trips = [];
        APP.prefs.activeTripId = null;
        APP.savePrefs();
        APP.setRoute('dashboard');
        APP.renderTripSwitch();
        APP.toastUndo('All trips deleted.', function () {
          backup.forEach(function (t) { APP.trips.push(t); APP.Store.put(t); });
          APP.renderView();
        });
      });
    });
  };
  APP.actions['print-app'] = function () { window.print(); };

  function updateThemeBtn() {
    const b = U.byId('btn-theme');
    if (b) b.innerHTML = APP.prefs.theme === 'dark' ? APP.ico('sun') : APP.ico('moon');
  }
  APP.updateThemeBtn = updateThemeBtn;

  APP.bindSettings = function () {
    const dark = U.byId('dark-toggle');
    if (dark) dark.addEventListener('change', function () {
      APP.prefs.theme = dark.checked ? 'dark' : 'light';
      APP.savePrefs(); APP.applyTheme(); updateThemeBtn(); APP.renderView();
    });
    const bg = U.byId('bg-input');
    if (bg) bg.addEventListener('change', function () {
      const f = bg.files && bg.files[0];
      if (!f) return;
      U.readImage(f, 1600, 0.68).then(function (data) {
        APP.prefs.bgImage = data;
        APP.savePrefs();
        APP.applyTheme();
        APP.renderView();
        APP.toast('Background image set.', 'ok');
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
    const imp = U.byId('import-input');
    if (imp) imp.addEventListener('change', function () {
      const f = imp.files && imp.files[0];
      if (!f) return;
      const fr = new FileReader();
      fr.onload = function () {
        try {
          const data = JSON.parse(fr.result);
          const arr = Array.isArray(data) ? data : (data.trips || []);
          if (!Array.isArray(arr) || !arr.length) throw new Error('No trips found in that file.');
          let added = 0;
          arr.forEach(function (raw) {
            if (!raw || typeof raw !== 'object' || !raw.title) return;
            const t = APP.reid(APP.emptyTrip(raw));
            t.id = U.uid('trip');
            t.title = raw.title + (raw.sample ? '' : '');
            t.createdAt = new Date().toISOString();
            APP.trips.push(t);
            APP.Store.put(t);
            added++;
          });
          APP.savePrefs();
          APP.renderView();
          APP.toast(added + ' trip(s) imported as copies — nothing was overwritten.', 'ok', 5000);
        } catch (e) {
          APP.toast('Import failed: ' + e.message, 'err', 6000);
        }
      };
      fr.readAsText(f);
    });
  };

  /* ---------------------------------------------------------------- export */
  APP.actions['export-trip'] = function (el) {
    const t = APP.trip(el.dataset.id) || APP.activeTrip();
    if (!t) return;
    APP.openModal({
      title: 'Export “' + (t.title || 'Trip') + '”',
      size: 'narrow',
      body: '<div class="stack">' +
        '<button class="btn btn-block" data-x="pdf" type="button">' + APP.ico('file') + ' PDF itinerary</button>' +
        '<button class="btn btn-block" data-x="print" type="button">' + APP.ico('printer') + ' Printable page</button>' +
        '<button class="btn btn-block" data-x="csv" type="button">' + APP.ico('download') + ' Spreadsheets (CSV)</button>' +
        '<button class="btn btn-block" data-x="json" type="button">' + APP.ico('download') + ' JSON backup</button>' +
        '</div><p class="tiny muted" style="margin-top:10px">PDF and print include the cover photo, overview, travellers, day-by-day plan, transport, stays, meals, budget, shopping and notes.</p>',
      footer: '<button class="btn" data-close type="button">Close</button>',
      onMount: function (modal, close) {
        modal.querySelectorAll('[data-x]').forEach(function (b) {
          b.addEventListener('click', function () {
            const k = b.dataset.x;
            close();
            setTimeout(function () {
              if (k === 'pdf') APP.exportPDF(t);
              else if (k === 'print') APP.printTrip(t);
              else if (k === 'csv') APP.exportAllCSV(t);
              else if (k === 'json') APP.exportTripJSON(t);
            }, 40);
          });
        });
      }
    });
  };

  APP.exportTripJSON = function (t) {
    U.download(U.slug(t.title) + '.json', JSON.stringify(t, null, 2), 'application/json');
    APP.toast('JSON backup downloaded.', 'ok');
  };
  APP.actions['export-all'] = function () {
    U.download('travel-itineraries-backup-' + U.todayISO() + '.json',
      JSON.stringify({ app: 'Travel Itinerary Builder', version: APP.version, exportedAt: new Date().toISOString(), trips: APP.trips }, null, 2),
      'application/json');
    APP.toast('All trips exported.', 'ok');
  };

  function moneyPlain(n, cur) {
    const v = U.num(n);
    return (cur || 'INR') + ' ' + Math.round(v).toLocaleString('en-IN');
  }

  APP.exportAllCSV = function (t) {
    const rows = [['Section', 'Title', 'Date', 'Time', 'Category', 'Location', 'Amount', 'Status', 'Notes']];
    APP.allActivities(t).forEach(function (a) {
      rows.push(['Itinerary', a.title, a.startDate || '', a.startTime || '', APP.catMeta(a.category).l, a.location || '', U.num(a.actCost || a.estCost), a.done ? 'Completed' : 'Planned', a.notes || '']);
    });
    (t.meals || []).forEach(function (m) {
      rows.push(['Food', m.place || '', m.date || '', m.time || '', APP.mealMeta(m.meal).l, m.location || '', U.num(m.actCost || m.estCost), m.done ? 'Done' : 'Planned', m.instructions || '']);
    });
    (t.transport || []).forEach(function (x) {
      rows.push(['Transport', (x.from || '') + ' → ' + (x.to || ''), x.depDate || '', x.depTime || '', x.type || '', x.ref || '', U.num(x.actFare || x.estFare), 'Booked', x.notes || '']);
    });
    (t.stays || []).forEach(function (s) {
      rows.push(['Accommodation', s.name || '', s.inDate || '', s.inTime || '', s.roomType || '', s.address || '', U.num(s.actPrice || s.estPrice), s.payStatus || '', s.instructions || '']);
    });
    (t.expenses || []).forEach(function (e) {
      rows.push(['Expense', e.title, e.date || '', e.time || '', e.category || '', APP.travName(t, e.paidBy), U.num(e.amount), e.method || '', e.notes || '']);
    });
    (t.shopping || []).forEach(function (x) {
      rows.push(['Shopping', x.name, x.date || '', '', x.shop || '', '', U.num(x.actPrice || x.estPrice) * (U.num(x.qty) || 1), x.status || '', x.description || '']);
    });
    (t.packing || []).forEach(function (x) {
      rows.push(['Packing', x.name, '', '', x.category || '', '', '', x.packed ? 'Packed' : 'Not packed', x.notes || '']);
    });
    U.download(U.slug(t.title) + '-itinerary.csv', U.csv(rows), 'text/csv;charset=utf-8');
    APP.toast('CSV downloaded — opens in Excel, Numbers or Sheets.', 'ok');
  };

  APP.actions['export-csv'] = function (el) {
    const t = APP.activeTrip();
    if (!t) return;
    const kind = el.dataset.kind;
    let rows = [];
    if (kind === 'expenses') {
      rows = [['Date', 'Title', 'Category', 'Paid by', 'Method', 'Amount', 'Currency', 'Planned', 'Notes']];
      (t.expenses || []).forEach(function (e) {
        rows.push([e.date || '', e.title, e.category || '', APP.travName(t, e.paidBy), e.method || '', U.num(e.amount), e.currency || t.currency, U.num(e.planned), e.notes || '']);
      });
    } else if (kind === 'shopping') {
      rows = [['Item', 'Shop', 'Qty', 'Estimated', 'Actual', 'Status', 'Priority', 'For']];
      (t.shopping || []).forEach(function (x) {
        rows.push([x.name, x.shop || '', U.num(x.qty) || 1, U.num(x.estPrice), U.num(x.actPrice), x.status || '', x.priority || '', x.buyer || '']);
      });
    } else {
      rows = [['Title', 'Date', 'Time', 'Category', 'Cost']];
      APP.allActivities(t).forEach(function (a) { rows.push([a.title, a.startDate || '', a.startTime || '', APP.catMeta(a.category).l, U.num(a.actCost || a.estCost)]); });
    }
    U.download(U.slug(t.title) + '-' + kind + '.csv', U.csv(rows), 'text/csv;charset=utf-8');
    APP.toast('CSV downloaded.', 'ok');
  };

  /* ------------------------------------------------------- printable / PDF */
  function printHTML(t) {
    const esc = U.esc;
    const cur = t.currency;
    const dayHtml = (t.days || []).map(function (d, i) {
      const acts = (d.activities || []);
      const meals = (t.meals || []).filter(function (m) { return m.date === d.date; });
      return '<section class="day"><h3>Day ' + (i + 1) + ' · ' + esc(U.fmtDate(d.date)) + (d.title ? ' — ' + esc(d.title) : '') + '</h3>' +
        (d.location ? '<p class="meta">📍 ' + esc(d.location) + '</p>' : '') +
        (d.notes ? '<p class="notes">' + esc(d.notes) + '</p>' : '') +
        (acts.length ? '<table><thead><tr><th style="width:92px">Time</th><th>Activity</th><th style="width:120px">Location</th><th style="width:90px" class="num">Cost</th></tr></thead><tbody>' +
          acts.map(function (a) {
            return '<tr><td>' + esc(a.startTime ? U.fmtTime(a.startTime) : '—') + (a.endTime ? '<br><small>to ' + esc(U.fmtTime(a.endTime)) + '</small>' : '') + '</td>' +
              '<td><strong>' + esc(a.title) + '</strong><br><small>' + esc(APP.catMeta(a.category).l) + (a.booking ? ' · Booking ' + esc(a.booking) : '') +
              (a.notes ? ' · ' + esc(a.notes) : '') + '</small></td>' +
              '<td>' + esc(a.location || '') + '</td><td class="num">' + (U.num(a.actCost || a.estCost) ? moneyPlain(a.actCost || a.estCost, cur) : '') + '</td></tr>';
          }).join('') + '</tbody></table>' : '<p class="notes">No activities planned.</p>') +
        (meals.length ? '<p class="meta">🍽 Meals: ' + meals.map(function (m) { return esc(APP.mealMeta(m.meal).l) + ' — ' + esc(m.place || '') + (m.time ? ' (' + esc(U.fmtTime(m.time)) + ')' : ''); }).join(' · ') + '</p>' : '') +
        '</section>';
    }).join('');

    const travHtml = (t.travellers || []).map(function (p) {
      return '<li><strong>' + esc(p.name) + '</strong>' + (p.role === 'Organiser' ? ' (organiser)' : '') + ' · ' + esc(p.type || 'Adult') + (p.phone ? ' · ' + esc(p.phone) : '') + '</li>';
    }).join('');
    const byCat = APP.byCategory(t);
    const budgetRows = Object.keys(byCat).map(function (k) { return '<tr><td>' + esc(k) + '</td><td class="num">' + moneyPlain(byCat[k], cur) + '</td></tr>'; }).join('');

    return '<!DOCTYPE html><html><head><meta charset="utf-8"><title>' + esc(t.title) + ' · Itinerary</title><style>' +
      'body{font-family:Georgia,"Times New Roman",serif;color:#14202c;margin:0;padding:26px 30px;line-height:1.45}' +
      'h1{font-size:26px;margin:0 0 4px}h2{font-size:17px;margin:22px 0 8px;border-bottom:2px solid #0f6fb8;padding-bottom:4px;color:#0f4a7a}' +
      'h3{font-size:14px;margin:14px 0 4px;color:#0f4a7a}' +
      '.cover{width:100%;max-height:220px;object-fit:cover;border-radius:8px;margin-bottom:12px}' +
      '.meta{font-size:11px;color:#55677a;margin:2px 0}.notes{font-size:11.5px;color:#44566a;margin:4px 0}' +
      'table{width:100%;border-collapse:collapse;font-size:11.5px;margin:6px 0}th,td{border-bottom:1px solid #dde5ee;padding:5px 6px;text-align:left;vertical-align:top}' +
      'th{background:#f1f6fb;font-size:10px;text-transform:uppercase;letter-spacing:.05em;color:#44566a}.num{text-align:right}' +
      '.day{page-break-inside:avoid;margin-bottom:10px}.pill{display:inline-block;background:#eaf2fa;color:#0f4a7a;border-radius:10px;padding:1px 8px;font-size:10px;margin-right:4px}' +
      'ul{margin:4px 0 4px 18px;padding:0;font-size:11.5px}.foot{margin-top:24px;font-size:9.5px;color:#7b8a99;border-top:1px solid #dde5ee;padding-top:6px}' +
      '@page{margin:14mm}</style></head><body>' +
      (t.cover ? '<img class="cover" src="' + t.cover + '" alt="">' : '') +
      '<h1>' + esc(t.title) + '</h1>' +
      '<p class="meta">' + esc(U.rangeLabel(t.departDate, t.returnDate)) + ' · ' + APP.duration(t) + ' days · ' +
      esc([t.city, t.region, t.country].filter(Boolean).join(', ')) + ' · ' + (t.travellers || []).length + ' traveller(s)</p>' +
      '<p class="meta"><span class="pill">' + esc(t.category || 'Trip') + '</span><span class="pill">' + esc(t.currency) + '</span>' +
      (t.sample ? '<span class="pill">Sample data</span>' : '') + '</p>' +
      (t.description ? '<p class="notes">' + esc(t.description) + '</p>' : '') +
      '<h2>Trip overview</h2><table><tbody>' +
      '<tr><th>Departure</th><td>' + esc(t.fromLocation || '—') + ' · ' + esc(U.fmtDate(t.departDate)) + (t.departTime ? ' at ' + esc(U.fmtTime(t.departTime)) : '') + '</td></tr>' +
      '<tr><th>Return</th><td>' + esc(U.fmtDate(t.returnDate)) + (t.returnTime ? ' at ' + esc(U.fmtTime(t.returnTime)) : '') + '</td></tr>' +
      '<tr><th>Budget</th><td>' + moneyPlain(t.budget, cur) + ' planned · ' + moneyPlain(APP.spent(t), cur) + ' spent</td></tr>' +
      '</tbody></table>' +
      ((t.travellers || []).length ? '<h2>Travellers</h2><ul>' + travHtml + '</ul>' : '') +
      ((t.transport || []).length ? '<h2>Transport</h2><table><thead><tr><th>Date</th><th>Route</th><th>Details</th><th class="num">Fare</th></tr></thead><tbody>' +
        t.transport.map(function (x) {
          return '<tr><td>' + esc(x.depDate ? U.fmtDate(x.depDate) : '') + (x.depTime ? '<br>' + esc(U.fmtTime(x.depTime)) : '') + '</td>' +
            '<td><strong>' + esc(x.type || '') + '</strong><br>' + esc(x.from || '') + ' → ' + esc(x.to || '') + '</td>' +
            '<td>' + esc([x.operator, x.ref ? 'Ref ' + x.ref : '', x.seat ? 'Seat ' + x.seat : '', x.terminal].filter(Boolean).join(' · ')) + '</td>' +
            '<td class="num">' + (U.num(x.actFare || x.estFare) ? moneyPlain(x.actFare || x.estFare, cur) : '') + '</td></tr>';
        }).join('') + '</tbody></table>' : '') +
      ((t.stays || []).length ? '<h2>Accommodation</h2><table><thead><tr><th>Stay</th><th>Check-in / out</th><th>Room</th><th class="num">Price</th></tr></thead><tbody>' +
        t.stays.map(function (s) {
          return '<tr><td><strong>' + esc(s.name) + '</strong><br><small>' + esc(s.address || '') + (s.ref ? ' · ' + esc(s.ref) : '') + '</small></td>' +
            '<td>' + esc(U.fmtDate(s.inDate)) + (s.inTime ? ' ' + esc(U.fmtTime(s.inTime)) : '') + '<br>' + esc(U.fmtDate(s.outDate)) + (s.outTime ? ' ' + esc(U.fmtTime(s.outTime)) : '') + '</td>' +
            '<td>' + esc(s.roomType || '') + (s.rooms ? ' × ' + esc(s.rooms) : '') + '</td>' +
            '<td class="num">' + (U.num(s.actPrice || s.estPrice) ? moneyPlain(s.actPrice || s.estPrice, cur) : '') + '</td></tr>';
        }).join('') + '</tbody></table>' : '') +
      '<h2>Day-by-day itinerary</h2>' + dayHtml +
      '<h2>Budget</h2><table><tbody><tr><th>Planned budget</th><td class="num">' + moneyPlain(t.budget, cur) + '</td></tr>' +
      '<tr><th>Actual spending</th><td class="num">' + moneyPlain(APP.spent(t), cur) + '</td></tr>' +
      '<tr><th>Remaining</th><td class="num">' + moneyPlain(U.num(t.budget) - APP.spent(t), cur) + '</td></tr></tbody></table>' +
      (budgetRows ? '<table><thead><tr><th>Category</th><th class="num">Spent</th></tr></thead><tbody>' + budgetRows + '</tbody></table>' : '') +
      ((t.shopping || []).length ? '<h2>Shopping checklist</h2><table><thead><tr><th>Item</th><th>Shop</th><th>Status</th><th class="num">Price</th></tr></thead><tbody>' +
        t.shopping.map(function (x) {
          return '<tr><td>' + esc(x.name) + '</td><td>' + esc(x.shop || '') + '</td><td>' + esc(x.status || '') + '</td>' +
            '<td class="num">' + (U.num(x.actPrice || x.estPrice) ? moneyPlain(U.num(x.actPrice || x.estPrice) * (U.num(x.qty) || 1), cur) : '') + '</td></tr>';
        }).join('') + '</tbody></table>' : '') +
      ((t.packing || []).length ? '<h2>Packing checklist</h2><p class="notes">' +
        t.packing.map(function (x) { return (x.packed ? '☑ ' : '☐ ') + esc(x.name) + (U.num(x.qty) > 1 ? ' ×' + esc(x.qty) : ''); }).join(' · ') + '</p>' : '') +
      (t.notes ? '<h2>Notes</h2><p class="notes">' + esc(t.notes).replace(/\n/g, '<br>') + '</p>' : '') +
      '<p class="foot">Generated ' + esc(new Date().toLocaleString('en-IN')) + ' · Travel Itinerary Builder v' + APP.version +
      (t.sample ? ' · This itinerary contains sample data' : '') + '</p>' +
      '</body></html>';
  }

  APP.printTrip = function (t) {
    if (window.TIBAndroid) {
      APP.toast('Printing is not available inside the Android app — export a PDF instead.', '', 6000);
      return;
    }
    const w = window.open('', '_blank');
    if (!w) {
      APP.toast('Allow pop-ups to print, or use the PDF export instead.', 'err', 5000);
      return;
    }
    w.document.open();
    w.document.write(printHTML(t));
    w.document.close();
    setTimeout(function () { try { w.focus(); w.print(); } catch (e) {} }, 500);
  };

  APP.exportPDF = function (t) {
    const jsPDFCtor = window.jspdf && window.jspdf.jsPDF;
    if (!jsPDFCtor) {
      APP.toast('PDF library did not load (no internet) — opening the printable page instead.', 'err', 5000);
      return APP.printTrip(t);
    }
    try {
      const doc = new jsPDFCtor({ unit: 'mm', format: 'a4' });
      const W = 210, M = 14, CW = W - M * 2;
      let y = M;
      const addPageIfNeeded = function (h) { if (y + h > 282) { doc.addPage(); y = M; } };
      const line = function (txt, size, bold, color, gap) {
        doc.setFontSize(size || 10);
        doc.setTextColor.apply(doc, color || [30, 40, 52]);
        doc.setFont('helvetica', bold ? 'bold' : 'normal');
        const lines = doc.splitTextToSize(String(txt || ''), CW);
        lines.forEach(function (l) {
          addPageIfNeeded(6);
          doc.text(l, M, y);
          y += (size || 10) * 0.45;
        });
        y += gap == null ? 1.5 : gap;
      };
      const heading = function (txt) {
        addPageIfNeeded(12);
        y += 2;
        doc.setDrawColor(15, 111, 184); doc.setLineWidth(0.4);
        doc.line(M, y, W - M, y);
        y += 5;
        line(txt.toUpperCase(), 11, true, [15, 74, 122], 2);
      };

      if (t.cover) {
        try { doc.addImage(t.cover, 'JPEG', M, y, CW, 52, undefined, 'FAST'); y += 56; } catch (e) { y += 2; }
      }
      line(t.title || 'Trip', 20, true, [15, 45, 75], 1);
      line(U.rangeLabel(t.departDate, t.returnDate) + '  ·  ' + APP.duration(t) + ' days  ·  ' +
        [t.city, t.region, t.country].filter(Boolean).join(', ') + '  ·  ' + (t.travellers || []).length + ' traveller(s)', 9.5, false, [90, 105, 120], 3);
      if (t.description) line(t.description, 9.5, false, [70, 85, 100], 3);

      heading('Trip overview');
      line('Departure: ' + (t.fromLocation || '—') + '  ·  ' + U.fmtDate(t.departDate) + (t.departTime ? ' at ' + U.fmtTime(t.departTime) : ''), 9.5);
      line('Return: ' + U.fmtDate(t.returnDate) + (t.returnTime ? ' at ' + U.fmtTime(t.returnTime) : ''), 9.5);
      line('Budget: ' + moneyPlain(t.budget, t.currency) + '  ·  Spent: ' + moneyPlain(APP.spent(t), t.currency) +
        '  ·  Remaining: ' + moneyPlain(U.num(t.budget) - APP.spent(t), t.currency), 9.5);
      line('Category: ' + (t.category || '—') + '  ·  Status: ' + APP.statusMeta(APP.tripStatus(t)).l, 9.5);

      if ((t.travellers || []).length) {
        heading('Travellers');
        t.travellers.forEach(function (p) {
          line('• ' + p.name + (p.role === 'Organiser' ? ' (organiser)' : '') + ' · ' + (p.type || 'Adult') + (p.phone ? ' · ' + p.phone : ''), 9.5, false, [40, 55, 70], 1);
        });
      }
      if ((t.transport || []).length) {
        heading('Transport');
        t.transport.forEach(function (x) {
          line(U.fmtShort(x.depDate) + (x.depTime ? ' ' + U.fmtTime(x.depTime) : '') + ' — ' + (x.type || '') + ': ' + (x.from || '') + ' → ' + (x.to || '') +
            (x.ref ? '  ·  Ref ' + x.ref : '') + (x.seat ? '  ·  Seat ' + x.seat : '') +
            (U.num(x.actFare || x.estFare) ? '  ·  ' + moneyPlain(x.actFare || x.estFare, t.currency) : ''), 9.5, false, [40, 55, 70], 1);
        });
      }
      if ((t.stays || []).length) {
        heading('Accommodation');
        t.stays.forEach(function (s) {
          line(s.name + '  ·  ' + (s.address || ''), 9.5, true, [40, 55, 70], 0.6);
          line('Check-in ' + U.fmtDate(s.inDate) + (s.inTime ? ' ' + U.fmtTime(s.inTime) : '') + '  ·  Check-out ' + U.fmtDate(s.outDate) +
            (s.outTime ? ' ' + U.fmtTime(s.outTime) : '') + (s.ref ? '  ·  Ref ' + s.ref : '') +
            (U.num(s.actPrice || s.estPrice) ? '  ·  ' + moneyPlain(s.actPrice || s.estPrice, t.currency) : ''), 9, false, [90, 105, 120], 1.5);
        });
      }

      heading('Day-by-day itinerary');
      (t.days || []).forEach(function (d, i) {
        addPageIfNeeded(16);
        line('Day ' + (i + 1) + ' · ' + U.fmtDate(d.date) + (d.title ? ' — ' + d.title : ''), 10.5, true, [15, 74, 122], 0.8);
        if (d.location) line(d.location, 9, false, [110, 125, 140], 0.6);
        const meals = (t.meals || []).filter(function (m) { return m.date === d.date; });
        (d.activities || []).forEach(function (a) {
          line((a.startTime ? U.fmtTime(a.startTime) : '--:--') + '  ' + (a.title || 'Activity') +
            '  ·  ' + APP.catMeta(a.category).l + (a.location ? '  ·  ' + a.location : '') +
            (U.num(a.actCost || a.estCost) ? '  ·  ' + moneyPlain(a.actCost || a.estCost, t.currency) : '') +
            (a.booking ? '  ·  Booking ' + a.booking : ''), 9, false, [45, 60, 75], 0.6);
        });
        if (!(d.activities || []).length) line('No activities planned.', 9, false, [130, 140, 150], 0.6);
        if (meals.length) line('Meals: ' + meals.map(function (m) { return APP.mealMeta(m.meal).l + ' — ' + (m.place || '') + (m.time ? ' (' + U.fmtTime(m.time) + ')' : ''); }).join(' · '), 8.6, false, [110, 125, 140], 1);
        y += 1;
      });

      const byCat = APP.byCategory(t);
      if (Object.keys(byCat).length) {
        heading('Spending by category');
        Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }).forEach(function (k) {
          line(k + ':  ' + moneyPlain(byCat[k], t.currency), 9.5, false, [45, 60, 75], 0.6);
        });
      }
      if ((t.shopping || []).length) {
        heading('Shopping checklist');
        t.shopping.forEach(function (x) {
          line('• ' + x.name + (U.num(x.qty) > 1 ? ' ×' + x.qty : '') + '  ·  ' + (x.shop || '') + '  ·  ' + (x.status || '') +
            (U.num(x.actPrice || x.estPrice) ? '  ·  ' + moneyPlain(U.num(x.actPrice || x.estPrice) * (U.num(x.qty) || 1), t.currency) : ''), 9, false, [45, 60, 75], 0.5);
        });
      }
      if ((t.packing || []).length) {
        heading('Packing checklist');
        line(t.packing.map(function (x) { return (x.packed ? '[x] ' : '[ ] ') + x.name + (U.num(x.qty) > 1 ? ' x' + x.qty : ''); }).join('   '), 8.8, false, [45, 60, 75], 1);
      }
      if (t.notes) {
        heading('Notes');
        line(t.notes, 9, false, [45, 60, 75], 1);
      }
      const pages = doc.internal.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        doc.setFontSize(7.5); doc.setTextColor(130, 145, 160);
        doc.text('Travel Itinerary Builder v' + APP.version + ' · page ' + p + ' of ' + pages + (t.sample ? ' · sample data' : ''), M, 292);
      }
      doc.save(U.slug(t.title) + '-itinerary.pdf');
      APP.toast('PDF downloaded.', 'ok');
    } catch (e) {
      console.error(e);
      APP.toast('PDF export failed (' + e.message + ') — opening the printable page instead.', 'err', 5000);
      APP.printTrip(t);
    }
  };

  /* ------------------------------------------------------------ sample trip */
  APP.loadSampleTrip = function () {
    const start = U.addDays(U.todayISO(), 21);
    const d = function (n) { return U.addDays(start, n); };
    const tid = U.uid('trip');
    const tr1 = U.uid('tr'), tr2 = U.uid('tr'), tr3 = U.uid('tr');
    const dayIds = [0, 1, 2, 3, 4].map(function () { return U.uid('day'); });
    const A = function (dayIdx, title, cat, st, et, loc, cost, extra) {
      return Object.assign({
        id: U.uid('act'), title: title, category: cat, description: '', duration: '',
        location: loc, address: '', lat: '', lng: '', mapLink: '',
        startDate: d(dayIdx), startTime: st, endDate: d(dayIdx), endTime: et,
        estCost: cost, actCost: '', booking: '', contact: '', photo: '', notes: '', done: false, fav: false
      }, extra || {});
    };
    const trip = APP.emptyTrip({
      id: tid, sample: true,
      title: 'Greece Adventure (sample)',
      country: 'Greece', region: 'Attica', city: 'Athens',
      fromLocation: 'Mumbai (BOM)', departDate: start, departTime: '02:15',
      returnDate: d(4), returnTime: '23:40',
      category: 'International vacation',
      description: 'Five days across Athens and Cape Sounion — ancient sites, seaside tavernas and a sunset at the temple. Sample itinerary to explore the app.',
      currency: 'INR', budget: 250000, dailyBudget: 12000, emergencyFund: 25000,
      status: 'upcoming', organiserId: tr1,
      travellers: [
        { id: tr1, name: 'Denny', type: 'Adult', role: 'Organiser', phone: '+91 90000 00001', photo: '', notes: '', contribution: 120000 },
        { id: tr2, name: 'Meera', type: 'Adult', role: 'Member', phone: '+91 90000 00002', photo: '', notes: 'Vegetarian', contribution: 65000 },
        { id: tr3, name: 'Arjun', type: 'Adult', role: 'Member', phone: '+91 90000 00003', photo: '', notes: '', contribution: 65000 }
      ],
      destinations: [
        { id: U.uid('dst'), name: 'Athens', country: 'Greece', region: 'Attica', lat: 37.9838, lng: 23.7275, notes: 'Base for the first three days' },
        { id: U.uid('dst'), name: 'Cape Sounion', country: 'Greece', region: 'Attica', lat: 37.6502, lng: 24.0246, notes: 'Temple of Poseidon at sunset' }
      ],
      days: [
        { id: dayIds[0], date: d(0), title: 'Arrival in Athens', location: 'Athens', photo: '', notes: 'Airport metro line 3 to Syntagma, then a 10-minute walk to the hotel.', weather: null, activities: [
          A(0, 'Land at Athens International Airport', 'transport', '08:30', '09:30', 'Athens Airport (ATH)'),
          A(0, 'Check in at Plaka boutique hotel', 'hotel', '12:00', '13:00', 'Plaka, Athens', 0, { booking: 'HTL-4471' }),
          A(0, 'Evening walk around Plaka', 'sightseeing', '18:00', '20:00', 'Plaka', 0),
          A(0, 'Dinner at a taverna in Anafiotika', 'restaurant', '20:15', '21:45', 'Anafiotika', 2400)
        ] },
        { id: dayIds[1], date: d(1), title: 'Acropolis & the ancient city', location: 'Athens', photo: '', notes: 'Book Acropolis tickets online for the 09:00 slot to skip the queue.', weather: null, activities: [
          A(1, 'Acropolis of Athens', 'attraction', '09:00', '11:30', 'Acropolis Hill', 2400, { lat: 37.9715, lng: 23.7267, booking: 'ACR-2201', fav: true }),
          A(1, 'Acropolis Museum', 'museum', '11:45', '13:15', 'Dionysiou Areopagitou 15', 1200),
          A(1, 'Lunch at a rooftop café', 'restaurant', '13:30', '14:30', 'Makrygianni', 2000),
          A(1, 'Ancient Agora & Temple of Hephaestus', 'attraction', '16:00', '18:00', 'Ancient Agora', 1000)
        ] },
        { id: dayIds[2], date: d(2), title: 'Cape Sounion day trip', location: 'Cape Sounion', photo: '', notes: 'Rent a car or take the KTEL bus from Victoria station.', weather: null, activities: [
          A(2, 'Drive along the Attica coast', 'adventure', '09:30', '11:30', 'Athens → Sounion', 3200),
          A(2, 'Temple of Poseidon', 'religious', '12:00', '13:30', 'Cape Sounion', 800, { lat: 37.6502, lng: 24.0246 }),
          A(2, 'Seafood lunch by the marina', 'restaurant', '14:00', '15:30', 'Sounion marina', 2800),
          A(2, 'Sunset at the temple', 'sightseeing', '18:30', '19:30', 'Cape Sounion', 0)
        ] },
        { id: dayIds[3], date: d(3), title: 'Markets, shopping & Plaka', location: 'Athens', photo: '', notes: 'Monastiraki flea market is best on Sunday mornings.', weather: null, activities: [
          A(3, 'Monastiraki flea market', 'shopping', '10:00', '12:00', 'Monastiraki', 3000),
          A(3, 'Central Market food walk', 'other', '12:30', '14:00', 'Varvakeios Market', 1500),
          A(3, 'National Archaeological Museum', 'museum', '15:30', '17:30', 'Patission 44', 1200),
          A(3, 'Farewell dinner in Psirri', 'restaurant', '20:00', '22:00', 'Psirri', 3600)
        ] },
        { id: dayIds[4], date: d(4), title: 'Last morning & flight home', location: 'Athens', photo: '', notes: 'Leave for the airport 3 hours before an international flight.', weather: null, activities: [
          A(4, 'Breakfast at a koulouri bakery', 'restaurant', '08:30', '09:15', 'Syntagma', 600),
          A(4, 'Syntagma Square & changing of the guard', 'sightseeing', '09:30', '10:15', 'Syntagma Square', 0),
          A(4, 'Airport transfer & departure', 'transport', '19:00', '20:00', 'Athens Airport (ATH)', 1200)
        ] }
      ],
      meals: [
        { id: U.uid('meal'), meal: 'breakfast', place: 'Hotel breakfast buffet', location: 'Plaka', address: '', date: d(1), time: '08:00', cuisine: 'Continental', estCost: 0, actCost: '', people: 3, reservation: '', contact: '', website: '', photo: '', instructions: 'Included in the room rate', done: false, fav: false },
        { id: U.uid('meal'), meal: 'dinner', place: 'Ta Karamanlidika tou Fani', location: 'Psirri', address: 'Sokratous 1, Athens', date: d(0), time: '20:15', cuisine: 'Greek deli', estCost: 2400, actCost: '', people: 3, reservation: 'Table for 3, 8:15pm', contact: '+30 210 325 4184', website: '', photo: '', instructions: 'Try the pastourma', done: false, fav: true },
        { id: U.uid('meal'), meal: 'lunch', place: 'O Thanasis', location: 'Monastiraki', address: 'Mitropoleos 69', date: d(3), time: '13:00', cuisine: 'Souvlaki', estCost: 1500, actCost: '', people: 3, reservation: '', contact: '', website: '', photo: '', instructions: 'Cash only, expect a queue', done: false, fav: false }
      ],
      dishes: [
        { id: U.uid('dish'), name: 'Souvlaki', place: 'O Thanasis, Monastiraki', tried: false },
        { id: U.uid('dish'), name: 'Loukoumades', place: 'Krinos, Aiolou', tried: false },
        { id: U.uid('dish'), name: 'Fava with capers', place: 'Any taverna in Psirri', tried: false }
      ],
      dietary: { preferences: 'One vegetarian traveller', allergies: 'None recorded', notes: 'Ask for no pork in mezze platters.' },
      expenses: [
        { id: U.uid('exp'), title: 'Return flights Mumbai–Athens (3 pax)', category: 'Flights', date: d(-30), time: '', amount: 96000, currency: 'INR', method: 'Card', paidBy: tr1, sharedWith: [], planned: 90000, receipt: '', notes: 'IndiGo + Aegean, one stop' },
        { id: U.uid('exp'), title: 'Hotel — 4 nights, Plaka', category: 'Accommodation', date: d(-20), time: '', amount: 42000, currency: 'INR', method: 'Card', paidBy: tr2, sharedWith: [], planned: 45000, receipt: '', notes: 'Breakfast included' },
        { id: U.uid('exp'), title: 'Acropolis + museum tickets', category: 'Attractions', date: d(1), time: '09:00', amount: 3600, currency: 'INR', method: 'UPI', paidBy: tr1, sharedWith: [], planned: 4000, receipt: '', notes: '' },
        { id: U.uid('exp'), title: 'Dinner in Anafiotika', category: 'Dinner', date: d(0), time: '20:15', amount: 2400, currency: 'INR', method: 'Cash', paidBy: tr3, sharedWith: [], planned: 2500, receipt: '', notes: '' },
        { id: U.uid('exp'), title: 'Cape Sounion car rental', category: 'Local transport', date: d(2), time: '09:00', amount: 3200, currency: 'INR', method: 'Card', paidBy: tr2, sharedWith: [], planned: 3500, receipt: '', notes: '' },
        { id: U.uid('exp'), title: 'Souvenirs at Monastiraki', category: 'Goodies & souvenirs', date: d(3), time: '11:00', amount: 3000, currency: 'INR', method: 'Cash', paidBy: tr1, sharedWith: [], planned: 2500, receipt: '', notes: '' }
      ],
      shopping: [
        { id: U.uid('shop'), name: 'Olive oil soap set', shop: 'Monastiraki flea market', qty: 3, estPrice: 300, actPrice: '', date: '', buyer: 'Gift for family', priority: 'High', status: 'To buy', photo: '', description: '' },
        { id: U.uid('shop'), name: 'Evil eye bracelet', shop: 'Plaka shops', qty: 1, estPrice: 450, actPrice: '', date: '', buyer: 'Meera', priority: 'Medium', status: 'To buy', photo: '', description: '' },
        { id: U.uid('shop'), name: 'Greek honey jar', shop: 'Central Market', qty: 2, estPrice: 600, actPrice: '', date: '', buyer: 'Office', priority: 'Low', status: 'To buy', photo: '', description: '' }
      ],
      transport: [
        { id: U.uid('trn'), type: 'Flight', from: 'Mumbai (BOM)', to: 'Athens (ATH)', depDate: start, depTime: '02:15', arrDate: d(0), arrTime: '08:30', ref: '6E-1042', ticket: '', seat: '14A, 14B, 14C', terminal: 'Terminal 2', operator: 'IndiGo + Aegean', estFare: 96000, actFare: '', website: '', file: null, notes: 'One stop in Istanbul' },
        { id: U.uid('trn'), type: 'Flight', from: 'Athens (ATH)', to: 'Mumbai (BOM)', depDate: d(4), depTime: '20:30', arrDate: d(5), arrTime: '09:10', ref: '6E-1043', ticket: '', seat: '—', terminal: 'Main terminal', operator: 'Aegean + IndiGo', estFare: 0, actFare: '', website: '', file: null, notes: 'Arrives next morning' }
      ],
      stays: [
        { id: U.uid('stay'), name: 'Plaka Boutique Hotel', photo: '', address: 'Adrianou 45, Plaka, Athens 105 56', contact: '+30 210 000 0000', inDate: d(0), inTime: '13:00', outDate: d(4), outTime: '11:00', roomType: 'Deluxe twin + extra bed', rooms: 2, guests: 3, ref: 'HTL-4471', website: '', estPrice: 42000, actPrice: '', payStatus: 'Deposit paid', cancel: 'Free cancellation until 7 days before arrival', instructions: 'Ask for a room away from the street.' }
      ],
      packing: [
        { id: U.uid('pack'), name: 'Passport + visa copies', category: 'Travel documents', qty: 1, packed: false, notes: 'Digital copies in Documents' },
        { id: U.uid('pack'), name: 'T-shirts', category: 'Clothing', qty: 4, packed: false, notes: '' },
        { id: U.uid('pack'), name: 'Light jacket', category: 'Clothing', qty: 1, packed: false, notes: 'Cool at Cape Sounion in the evening' },
        { id: U.uid('pack'), name: 'Walking shoes', category: 'Footwear', qty: 1, packed: false, notes: 'Marble steps are slippery' },
        { id: U.uid('pack'), name: 'Sunscreen SPF 50', category: 'Toiletries', qty: 1, packed: false, notes: '' },
        { id: U.uid('pack'), name: 'Universal adapter', category: 'Chargers', qty: 1, packed: false, notes: 'Type C/F sockets in Greece' },
        { id: U.uid('pack'), name: 'Power bank', category: 'Electronics', qty: 1, packed: false, notes: '' }
      ],
      notesList: [
        { id: U.uid('note'), title: 'Emergency numbers', type: 'Emergency', body: 'European emergency: 112\nTourist police: 1571\nIndian embassy Athens: +30 210 721 6227', date: '', time: '', reminder: false },
        { id: U.uid('note'), title: 'Book Acropolis slot', type: 'Reminder', body: 'Tickets open 30 days ahead — book the 09:00 entry.', date: U.addDays(U.todayISO(), 3), time: '10:00', reminder: true },
        { id: U.uid('note'), title: 'Local customs', type: 'Local customs', body: 'Tipping is 5–10% in restaurants. Cover shoulders and knees at churches. Carry some cash for tavernas.', date: '', time: '', reminder: false }
      ],
      notes: 'Keep the hotel address on the phone for taxi drivers. Metro day pass is cheaper than single tickets if we take more than two rides.'
    });
    return APP.saveTrip(trip).then(function () {
      APP.renderView();
      return trip;
    });
  };
})();


