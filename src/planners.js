/* =====================================================================
   Planners: travellers, destinations, transport, accommodation
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  /* --------------------------------------------------------------- helpers */
  APP.sectionHead = function (title, desc, actions) {
    const t = APP.activeTrip();
    return '<div class="card" style="margin-bottom:16px"><div class="row" style="gap:12px">' +
      '<div style="flex:1 1 240px;min-width:0">' +
        '<h2>' + U.esc(title) + '</h2>' +
        '<div class="small muted">' + U.esc(desc) + '</div>' +
      '</div>' +
      (t ? '<span class="chip accent" style="align-self:flex-start">' + APP.ico('suitcase') + ' ' + U.esc(t.title) + '</span>' : '') +
      '<div class="row" style="gap:6px">' + (actions || '') + '</div>' +
    '</div></div>';
  };

  APP.needTrip = function (what) {
    return APP.noTrip(what || 'Open or create a trip to use this section.');
  };

  APP.delItem = function (key, id, name, label) {
    const t = APP.activeTrip();
    if (!t) return;
    const list = t[key] || [];
    const idx = list.findIndex(function (x) { return x.id === id; });
    if (idx < 0) return;
    const item = list[idx];
    APP.confirm({
      title: 'Delete ' + (label || 'item') + '?',
      message: '“' + U.esc(name || 'This item') + '” will be removed from this trip.',
      confirmLabel: 'Delete', danger: true
    }).then(function (ok) {
      if (!ok) return;
      list.splice(idx, 1);
      APP.saveTrip(t).then(function () {
        APP.renderView();
        APP.toastUndo('Deleted.', function () {
          list.splice(idx, 0, item);
          APP.saveTrip(t).then(function () { APP.renderView(); });
        });
      });
    });
  };

  APP.dupItem = function (key, id, label) {
    const t = APP.activeTrip();
    const list = t[key] || [];
    const idx = list.findIndex(function (x) { return x.id === id; });
    if (idx < 0) return;
    const copy = Object.assign({}, list[idx], { id: U.uid(key.slice(0, 4)) });
    if (copy.name) copy.name = copy.name + ' (copy)';
    if (copy.title) copy.title = copy.title + ' (copy)';
    list.splice(idx + 1, 0, copy);
    APP.saveTrip(t).then(function () { APP.renderView(); APP.toast((label || 'Item') + ' duplicated.', 'ok'); });
  };

  APP.travName = function (t, id) {
    const tr = (t.travellers || []).find(function (x) { return x.id === id; });
    return tr ? tr.name : '—';
  };

  function itemActions(key, id, extra) {
    return '<span class="end">' + (extra || '') +
      '<button class="icon-btn" data-act="edit-' + key + '" data-id="' + U.attr(id) + '" title="Edit" aria-label="Edit">' + APP.ico('edit') + '</button>' +
      '<button class="icon-btn" data-act="dup-' + key + '" data-id="' + U.attr(id) + '" title="Duplicate" aria-label="Duplicate">' + APP.ico('copy') + '</button>' +
      '<button class="icon-btn" data-act="del-' + key + '" data-id="' + U.attr(id) + '" title="Delete" aria-label="Delete">' + APP.ico('trash') + '</button></span>';
  }
  APP.itemActions = itemActions;

  /* ------------------------------------------------------------- travellers */
  APP.views.travellers = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const trav = t.travellers || [];
    let html = APP.tripHeader(t);
    html += APP.sectionHead('Travellers', trav.length + ' traveller(s) · the organiser is marked', '<button class="btn btn-primary" data-act="new-traveller">' + APP.ico('plus') + ' Add traveller</button>');
    if (!trav.length) {
      return html + APP.emptyState('users', 'No travellers yet', 'Add everyone coming along, with a photo and contact number.', 'new-traveller', 'Add a traveller');
    }
    html += '<div class="trip-grid" style="grid-template-columns:repeat(auto-fill,minmax(230px,1fr))">' + trav.map(function (p) {
      const paid = (t.expenses || []).filter(function (e) { return e.paidBy === p.id; })
        .reduce(function (s, e) { return s + U.num(e.amount); }, 0);
      return '<div class="card tight" style="display:flex;flex-direction:column;gap:8px">' +
        '<div class="row" style="gap:10px">' +
          (p.photo ? '<img src="' + U.attr(p.photo) + '" alt="" style="width:52px;height:52px;border-radius:50%;object-fit:cover">'
            : '<span style="width:52px;height:52px;border-radius:50%;background:var(--accent-soft);color:var(--accent);display:grid;place-items:center;font-weight:800">' + U.esc((p.name || '?').slice(0, 2).toUpperCase()) + '</span>') +
          '<div style="min-width:0;flex:1"><strong style="display:block">' + U.esc(p.name || 'Unnamed') + '</strong>' +
            '<span class="tiny muted">' + U.esc(p.type || 'Adult') + (p.age ? ' · ' + U.esc(p.age) + ' yrs' : '') + '</span></div>' +
        '</div>' +
        '<div class="row" style="gap:4px">' +
          (p.role === 'Organiser' ? '<span class="chip accent">Organiser</span>' : '<span class="chip">Member</span>') +
          (paid ? '<span class="chip">' + U.money(paid, t.currency) + ' paid</span>' : '') +
        '</div>' +
        (p.phone || p.email ? '<div class="tiny muted">' + U.esc([p.phone, p.email].filter(Boolean).join(' · ')) + '</div>' : '') +
        (p.emergency ? '<div class="tiny muted">' + APP.ico('phone', 'tiny-ico') + ' Emergency: ' + U.esc(p.emergency) + '</div>' : '') +
        '<div class="row" style="gap:2px;margin-top:auto">' +
          (p.role !== 'Organiser' ? '<button class="btn btn-sm" data-act="set-organiser" data-id="' + U.attr(p.id) + '">Make organiser</button>' : '') +
          '<span class="spacer" style="margin-left:auto"></span>' + itemActions('traveller', p.id) + '</div>' +
        '</div>';
    }).join('') + '</div>';
    html += '<div class="card" style="margin-top:16px"><div class="card-head"><h2>Contributions</h2></div>' +
      '<p class="small muted">Recorded from expenses marked “paid by”. Split-share detail lives on each expense.</p>' +
      '<div class="cat-bars">' + trav.map(function (p) {
        const paid = (t.expenses || []).filter(function (e) { return e.paidBy === p.id; }).reduce(function (s, e) { return s + U.num(e.amount); }, 0);
        const total = (t.expenses || []).reduce(function (s, e) { return s + U.num(e.amount); }, 0) || 1;
        return '<div class="cb"><span>' + U.esc(p.name) + '</span><span class="bar"><i style="width:' + Math.round(paid / total * 100) + '%"></i></span>' +
          '<b>' + U.money(paid, t.currency) + '</b></div>';
      }).join('') + '</div></div>';
    return html;
  };

  APP.travellerForm = function (id) {
    const t = APP.activeTrip();
    const list = t.travellers || (t.travellers = []);
    const p = id ? list.find(function (x) { return x.id === id; }) : null;
    const v = p || { id: U.uid('tr'), name: '', type: 'Adult', role: list.length ? 'Member' : 'Organiser', age: '', phone: '', email: '', emergency: '', notes: '', photo: '', contribution: '' };
    APP.openForm({
      title: p ? 'Edit traveller' : 'Add traveller',
      submitLabel: p ? 'Save traveller' : 'Add traveller',
      fields: [
        { k: 'name', label: 'Name', required: true, span: 2 },
        { k: 'photo', label: 'Profile photo', type: 'image', span: 2 },
        { k: 'type', label: 'Traveller type', type: 'select', options: APP.TRAVELLER_TYPES.map(function (x) { return { v: x, l: x }; }) },
        { k: 'role', label: 'Role', type: 'select', options: [{ v: 'Organiser', l: 'Organiser' }, { v: 'Member', l: 'Member' }] },
        { k: 'age', label: 'Age (optional)', type: 'number', min: 0, max: 120 },
        { k: 'contribution', label: 'Contribution to the budget (optional)', type: 'number', min: 0 },
        { k: 'phone', label: 'Phone (optional)', type: 'tel' },
        { k: 'email', label: 'Email (optional)', type: 'email' },
        { k: 'emergency', label: 'Emergency contact (optional)', span: 2, placeholder: 'Name and number' },
        { k: 'notes', label: 'Notes (optional)', type: 'textarea', span: 2, help: 'Only what you need for the trip — no identity numbers.' }
      ],
      values: v,
      onSubmit: function (vals) {
        const target = p || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        target.contribution = vals.contribution === '' ? '' : U.num(vals.contribution);
        if (!p) list.push(target);
        if (target.role === 'Organiser') {
          list.forEach(function (x) { if (x.id !== target.id) x.role = 'Member'; });
          t.organiserId = target.id;
        }
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(p ? 'Traveller updated.' : 'Traveller added.', 'ok'); });
      }
    });
  };

  APP.actions['new-traveller'] = function () { APP.travellerForm(null); };
  APP.actions['edit-traveller'] = function (el) { APP.travellerForm(el.dataset.id); };
  APP.actions['dup-traveller'] = function (el) { APP.dupItem('travellers', el.dataset.id, 'Traveller'); };
  APP.actions['del-traveller'] = function (el) {
    const t = APP.activeTrip();
    const p = (t.travellers || []).find(function (x) { return x.id === el.dataset.id; });
    APP.delItem('travellers', el.dataset.id, p ? p.name : '', 'traveller');
  };
  APP.actions['set-organiser'] = function (el) {
    const t = APP.activeTrip();
    (t.travellers || []).forEach(function (x) { x.role = x.id === el.dataset.id ? 'Organiser' : 'Member'; });
    t.organiserId = el.dataset.id;
    APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Organiser updated.', 'ok'); });
  };

  /* ------------------------------------------------------------ destinations */
  APP.views.destinations = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.destinations || [];
    let html = APP.tripHeader(t);
    html += APP.sectionHead('Destinations', list.length + ' place(s) on this trip · used by the map and route',
      '<button class="btn" data-act="goto" data-route="itinerary">Back to itinerary</button>' +
      '<button class="btn btn-primary" data-act="new-destination">' + APP.ico('plus') + ' Add destination</button>');
    html += '<div class="split"><div class="stack">';
    if (!list.length) {
      html += APP.emptyState('pin', 'No destinations yet', 'Add each city or place you will visit. Coordinates are optional — the map works from city names.', 'new-destination', 'Add a destination');
    } else {
      html += '<div class="card"><div class="item-list">' + list.map(function (d, i) {
        return '<div class="item"><span class="ico">' + APP.ico('pin') + '</span>' +
          '<span class="body"><strong>' + (d.favourite ? '★ ' : '') + U.esc(d.name) + '</strong><span class="meta">' +
            (d.region || d.country ? '<span>' + U.esc([d.region, d.country].filter(Boolean).join(', ')) + '</span>' : '') +
            (d.lat && d.lng ? '<span>' + U.esc(d.lat) + ', ' + U.esc(d.lng) + '</span>' : '<span>No coordinates</span>') +
            (d.notes ? '<span>' + U.esc(d.notes) + '</span>' : '') +
          '</span></span>' +
          '<span class="end"><button class="icon-btn' + (d.favourite ? ' on' : '') + '" data-act="fav-destination" data-id="' + U.attr(d.id) + '" title="Favourite">' + APP.ico('heart') + '</button>' +
          '<button class="icon-btn" data-act="geocode-destination" data-id="' + U.attr(d.id) + '" title="Find coordinates">' + APP.ico('pin') + '</button>' +
          itemActions('destination', d.id) + '</span></div>';
      }).join('') + '</div></div>';
    }
    html += '<div class="card"><div class="card-head"><h2>Map</h2><span class="spacer"></span>' +
      '<span class="chip">OpenStreetMap</span></div><div id="map" style="height:380px"></div>' +
      '<p class="tiny muted" style="margin-top:8px">Map tiles need an internet connection. Pins come from destination coordinates, day locations and activities.</p></div>';
    html += '</div>';
    html += '<div class="card"><div class="card-head"><h2>Trip overview</h2></div><dl class="kv">' +
      '<dt>From</dt><dd>' + U.esc(t.fromLocation || '—') + '</dd>' +
      '<dt>Departs</dt><dd>' + U.esc(U.fmtDate(t.departDate)) + (t.departTime ? ' · ' + U.esc(U.fmtTime(t.departTime)) : '') + '</dd>' +
      '<dt>Returns</dt><dd>' + U.esc(U.fmtDate(t.returnDate)) + (t.returnTime ? ' · ' + U.esc(U.fmtTime(t.returnTime)) : '') + '</dd>' +
      '<dt>Duration</dt><dd>' + APP.duration(t) + ' day(s)</dd>' +
      '<dt>Travellers</dt><dd>' + (t.travellers || []).length + '</dd>' +
      '<dt>Category</dt><dd>' + U.esc(t.category || '—') + '</dd>' +
      '<dt>Time zone</dt><dd>' + U.esc(t.timezone || 'Not set') + '</dd>' +
      '</dl><button class="btn btn-sm btn-block" style="margin-top:12px" data-act="edit-trip" data-id="' + U.attr(t.id) + '">Edit trip details</button></div>';
    html += '</div>';
    return html;
  };

  APP.destinationForm = function (id) {
    const t = APP.activeTrip();
    const list = t.destinations || (t.destinations = []);
    const d = id ? list.find(function (x) { return x.id === id; }) : null;
    const v = d || { id: U.uid('dst'), name: '', country: t.country || '', region: t.region || '', lat: '', lng: '', notes: '' };
    APP.openForm({
      title: d ? 'Edit destination' : 'Add destination',
      submitLabel: d ? 'Save' : 'Add destination',
      fields: [
        { k: 'name', label: 'Place', required: true, type: 'place', lat: v.lat, lng: v.lng, placeholder: 'Santorini, or use the map', span: 2 },
        { k: 'country', label: 'Country' },
        { k: 'region', label: 'State / region' },
        { k: 'notes', label: 'Notes', type: 'textarea', span: 2 }
      ],
      values: Object.assign({}, v, { nameLat: v.lat, nameLng: v.lng }),
      onSubmit: function (vals) {
        const target = d || v;
        Object.keys(vals).forEach(function (k) {
          if (k === 'nameLat' || k === 'nameLng') return;
          target[k] = vals[k];
        });
        target.lat = vals.nameLat == null ? (target.lat || '') : vals.nameLat;
        target.lng = vals.nameLng == null ? (target.lng || '') : vals.nameLng;
        if (!d) list.push(target);
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(d ? 'Destination updated.' : 'Destination added.', 'ok'); });
      }
    });
  };
  APP.actions['new-destination'] = function () { APP.destinationForm(null); };
  APP.actions['edit-destination'] = function (el) { APP.destinationForm(el.dataset.id); };
  APP.actions['dup-destination'] = function (el) { APP.dupItem('destinations', el.dataset.id, 'Destination'); };
  APP.actions['del-destination'] = function (el) {
    const t = APP.activeTrip();
    const d = (t.destinations || []).find(function (x) { return x.id === el.dataset.id; });
    APP.delItem('destinations', el.dataset.id, d ? d.name : '', 'destination');
  };

  /* --------------------------------------------------------------- transport */
  APP.views.transport = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = (t.transport || []).slice().sort(function (a, b) { return (a.depDate || '') + (a.depTime || '') < (b.depDate || '') + (b.depTime || '') ? -1 : 1; });
    let html = APP.tripHeader(t);
    const total = list.reduce(function (s, x) { return s + U.num(x.actFare || x.estFare); }, 0);
    html += APP.sectionHead('Transportation', list.length + ' booking(s) · ' + U.money(total, t.currency) + ' estimated',
      '<button class="btn btn-primary" data-act="new-transport">' + APP.ico('plus') + ' Add transport</button>');
    if (!list.length) return html + APP.emptyState('plane', 'No transport booked yet', 'Add flights, trains, buses, taxis or ferries with times and booking references.', 'new-transport', 'Add transport');
    const groups = {};
    list.forEach(function (x) { (groups[x.depDate || 'No date'] = groups[x.depDate || 'No date'] || []).push(x); });
    html += Object.keys(groups).map(function (date) {
      return '<div class="card" style="margin-bottom:14px"><div class="card-head"><h2>' + U.esc(date === 'No date' ? 'No date set' : U.fmtDate(date)) + '</h2></div>' +
        '<div class="item-list">' + groups[date].map(function (x) {
          return '<div class="item"><span class="ico">' + (x.type === 'Flight' ? '✈️' : x.type === 'Train' ? '🚆' : x.type === 'Bus' ? '🚌' : x.type === 'Ferry' || x.type === 'Cruise' ? '⛴' : '🚕') + '</span>' +
            '<span class="body"><strong>' + U.esc(x.from || '—') + ' → ' + U.esc(x.to || '—') + '</strong>' +
            '<span class="meta"><span>' + U.esc(x.type || 'Transport') + '</span>' +
            (x.depTime ? '<span>' + U.esc(U.fmtTime(x.depTime)) + (x.arrTime ? ' – ' + U.esc(U.fmtTime(x.arrTime)) : '') + '</span>' : '') +
            (x.operator ? '<span>' + U.esc(x.operator) + '</span>' : '') +
            (x.ref ? '<span>Ref ' + U.esc(x.ref) + '</span>' : '') +
            (x.seat ? '<span>Seat ' + U.esc(x.seat) + '</span>' : '') +
            (x.terminal ? '<span>' + U.esc(x.terminal) + '</span>' : '') +
            (U.num(x.actFare || x.estFare) ? '<span>' + U.money(U.num(x.actFare || x.estFare), t.currency) + '</span>' : '') +
            '</span>' + (x.notes ? '<div class="tiny muted">' + U.esc(x.notes) + '</div>' : '') + '</span>' +
            itemActions('transport', x.id,
              x.file ? '<a class="icon-btn" href="' + U.attr(x.file.data) + '" download="' + U.attr(x.file.name) + '" title="Download ticket">' + APP.ico('download') + '</a>' : '') +
            '</div>';
        }).join('') + '</div></div>';
    }).join('');
    return html;
  };

  APP.transportForm = function (id, preset) {
    const t = APP.activeTrip();
    const list = t.transport || (t.transport = []);
    const x = id ? list.find(function (i) { return i.id === id; }) : null;
    const v = x || Object.assign({
      id: U.uid('trn'), type: 'Flight', from: '', to: '', depDate: t.departDate || '', depTime: '', arrDate: '', arrTime: '',
      ref: '', ticket: '', seat: '', terminal: '', operator: '', estFare: '', actFare: '', website: '', file: null, notes: ''
    }, preset || {});
    APP.openForm({
      title: x ? 'Edit transport' : 'Add transport',
      size: 'wide',
      submitLabel: x ? 'Save' : 'Add transport',
      fields: [
        { k: 'type', label: 'Transport type', type: 'select', options: APP.TRANSPORT_TYPES.map(function (c) { return { v: c, l: c }; }) },
        { k: 'operator', label: 'Operator / airline', placeholder: 'IndiGo, IRCTC, …' },
        { k: 'from', label: 'Departure location', required: true, placeholder: 'Mumbai (BOM)' },
        { k: 'to', label: 'Arrival location', required: true, placeholder: 'Athens (ATH)' },
        { k: 'depDate', label: 'Departure date', type: 'date' },
        { k: 'depTime', label: 'Departure time', type: 'time' },
        { k: 'arrDate', label: 'Arrival date', type: 'date', help: 'Set a later date for overnight travel.' },
        { k: 'arrTime', label: 'Arrival time', type: 'time' },
        { k: 'ref', label: 'Booking reference' },
        { k: 'ticket', label: 'Ticket number' },
        { k: 'seat', label: 'Seat / coach' },
        { k: 'terminal', label: 'Platform / terminal' },
        { k: 'estFare', label: 'Estimated fare', type: 'number', min: 0 },
        { k: 'actFare', label: 'Actual fare', type: 'number', min: 0 },
        { k: 'website', label: 'Booking website', type: 'url', span: 2 },
        { k: 'file', label: 'Ticket attachment', type: 'file', span: 2, help: 'PDF or image, up to 5 MB. Stored in this browser only.' },
        { k: 'notes', label: 'Notes', type: 'textarea', span: 2 }
      ],
      values: v,
      validate: function (vals) {
        const e = {};
        if (vals.arrDate && vals.depDate && vals.arrDate < vals.depDate) e.arrDate = 'Arrival cannot be before departure.';
        return e;
      },
      onSubmit: function (vals) {
        const target = x || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        if (!vals.file) target.file = x ? x.file : null;
        target.estFare = vals.estFare === '' ? '' : U.num(vals.estFare);
        target.actFare = vals.actFare === '' ? '' : U.num(vals.actFare);
        if (!x) list.push(target);
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(x ? 'Transport updated.' : 'Transport added.', 'ok'); });
      }
    });
  };
  APP.actions['new-transport'] = function () { APP.transportForm(null); };
  APP.actions['edit-transport'] = function (el) { APP.transportForm(el.dataset.id); };
  APP.actions['dup-transport'] = function (el) { APP.dupItem('transport', el.dataset.id, 'Transport'); };
  APP.actions['del-transport'] = function (el) {
    const t = APP.activeTrip();
    const x = (t.transport || []).find(function (i) { return i.id === el.dataset.id; });
    APP.delItem('transport', el.dataset.id, x ? (x.from + ' → ' + x.to) : '', 'transport booking');
  };

  /* ----------------------------------------------------------- accommodation */
  APP.views.accommodation = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = (t.stays || []).slice().sort(function (a, b) { return (a.inDate || '') < (b.inDate || '') ? -1 : 1; });
    let html = APP.tripHeader(t);
    const total = list.reduce(function (s, x) { return s + U.num(x.actPrice || x.estPrice); }, 0);
    html += APP.sectionHead('Accommodation', list.length + ' stay(s) · ' + U.money(total, t.currency) + ' estimated',
      '<button class="btn btn-primary" data-act="new-stay">' + APP.ico('plus') + ' Add stay</button>');
    if (!list.length) return html + APP.emptyState('bed', 'No stays yet', 'Add hotels, homestays or hostels with check-in times and booking references.', 'new-stay', 'Add accommodation');
    html += '<div class="grid g2">' + list.map(function (x) {
      const nights = x.inDate && x.outDate ? Math.max(0, U.diffDays(x.inDate, x.outDate)) : 0;
      return '<div class="card" style="padding:0;overflow:hidden">' +
        (x.photo ? '<img src="' + U.attr(x.photo) + '" alt="" style="height:140px;width:100%;object-fit:cover">' : '') +
        '<div style="padding:14px">' +
        '<div class="row" style="gap:6px"><h3 style="flex:1;min-width:0">' + U.esc(x.name || 'Stay') + '</h3>' +
          '<span class="chip ' + (x.payStatus === 'Paid' ? 'ok' : x.payStatus === 'Deposit paid' ? 'warn' : '') + '">' + U.esc(x.payStatus || 'Unpaid') + '</span></div>' +
        '<div class="tiny muted">' + APP.ico('pin', 'tiny-ico') + ' ' + U.esc(x.address || 'No address') + '</div>' +
        '<dl class="kv" style="margin-top:8px">' +
          '<dt>Check-in</dt><dd>' + U.esc(U.fmtDate(x.inDate)) + (x.inTime ? ' · ' + U.esc(U.fmtTime(x.inTime)) : '') + '</dd>' +
          '<dt>Check-out</dt><dd>' + U.esc(U.fmtDate(x.outDate)) + (x.outTime ? ' · ' + U.esc(U.fmtTime(x.outTime)) : '') + '</dd>' +
          '<dt>Room</dt><dd>' + U.esc(x.roomType || '—') + ' · ' + U.esc(x.rooms || 1) + ' room(s) · ' + U.esc(x.guests || '—') + ' guest(s)</dd>' +
          '<dt>Nights</dt><dd>' + nights + '</dd>' +
          '<dt>Price</dt><dd>' + U.money(U.num(x.actPrice || x.estPrice), t.currency) + '</dd>' +
          (x.ref ? '<dt>Booking</dt><dd>' + U.esc(x.ref) + '</dd>' : '') +
          (x.contact ? '<dt>Contact</dt><dd>' + U.esc(x.contact) + '</dd>' : '') +
          (x.cancel ? '<dt>Cancellation</dt><dd>' + U.esc(x.cancel) + '</dd>' : '') +
        '</dl>' +
        (x.instructions ? '<div class="banner" style="margin-top:10px">' + APP.ico('info') + '<div>' + U.esc(x.instructions) + '</div></div>' : '') +
        '<div class="row" style="margin-top:10px;gap:2px">' +
          (x.website ? '<a class="btn btn-sm" href="' + U.attr(x.website) + '" target="_blank" rel="noopener">Website</a>' : '') +
          '<span class="spacer" style="margin-left:auto"></span>' + itemActions('stay', x.id) + '</div>' +
        '</div></div>';
    }).join('') + '</div>';
    return html;
  };

  APP.stayForm = function (id, preset) {
    const t = APP.activeTrip();
    const list = t.stays || (t.stays = []);
    const x = id ? list.find(function (i) { return i.id === id; }) : null;
    const v = x || Object.assign({
      id: U.uid('stay'), name: '', photo: '', address: '', contact: '', inDate: t.departDate || '', inTime: '14:00',
      outDate: t.returnDate || '', outTime: '11:00', roomType: '', rooms: 1, guests: (t.travellers || []).length || 1,
      ref: '', website: '', estPrice: '', actPrice: '', payStatus: 'Unpaid', cancel: '', instructions: ''
    }, preset || {});
    APP.openForm({
      title: x ? 'Edit accommodation' : 'Add accommodation',
      size: 'wide',
      submitLabel: x ? 'Save' : 'Add stay',
      fields: [
        { k: 'name', label: 'Hotel / stay name', required: true, span: 2 },
        { k: 'photo', label: 'Photograph', type: 'image', span: 2 },
        { k: 'address', label: 'Address', span: 2 },
        { k: 'contact', label: 'Contact information' },
        { k: 'website', label: 'Website', type: 'url' },
        { k: 'inDate', label: 'Check-in date', type: 'date' },
        { k: 'inTime', label: 'Check-in time', type: 'time' },
        { k: 'outDate', label: 'Check-out date', type: 'date' },
        { k: 'outTime', label: 'Check-out time', type: 'time' },
        { k: 'roomType', label: 'Room type', placeholder: 'Deluxe twin' },
        { k: 'rooms', label: 'Number of rooms', type: 'number', min: 1 },
        { k: 'guests', label: 'Number of guests', type: 'number', min: 1 },
        { k: 'ref', label: 'Booking reference' },
        { k: 'estPrice', label: 'Estimated price', type: 'number', min: 0 },
        { k: 'actPrice', label: 'Actual price', type: 'number', min: 0 },
        { k: 'payStatus', label: 'Payment status', type: 'select', options: ['Unpaid', 'Deposit paid', 'Paid'].map(function (s) { return { v: s, l: s }; }) },
        { k: 'cancel', label: 'Cancellation policy' },
        { k: 'instructions', label: 'Special instructions', type: 'textarea', span: 2 }
      ],
      values: v,
      validate: function (vals) {
        const e = {};
        if (vals.outDate && vals.inDate && vals.outDate < vals.inDate) e.outDate = 'Check-out cannot be before check-in.';
        return e;
      },
      onSubmit: function (vals) {
        const target = x || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        target.estPrice = vals.estPrice === '' ? '' : U.num(vals.estPrice);
        target.actPrice = vals.actPrice === '' ? '' : U.num(vals.actPrice);
        target.rooms = U.num(vals.rooms) || 1;
        target.guests = U.num(vals.guests) || 1;
        if (!x) list.push(target);
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(x ? 'Stay updated.' : 'Accommodation added.', 'ok'); });
      }
    });
  };
  APP.actions['new-stay'] = function () { APP.stayForm(null); };
  APP.actions['edit-stay'] = function (el) { APP.stayForm(el.dataset.id); };
  APP.actions['dup-stay'] = function (el) { APP.dupItem('stays', el.dataset.id, 'Stay'); };
  APP.actions['del-stay'] = function (el) {
    const t = APP.activeTrip();
    const x = (t.stays || []).find(function (i) { return i.id === el.dataset.id; });
    APP.delItem('stays', el.dataset.id, x ? x.name : '', 'accommodation');
  };
})();


