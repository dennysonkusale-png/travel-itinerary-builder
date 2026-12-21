/* =====================================================================
   Advanced features — currency conversion, travel stats, templates,
   favourites, route estimates, PWA install / service worker.
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  /* ------------------------------------------------------- currency rates */
  const RATE_KEY = 'tib.rates.v1';
  APP.ratesCache = (function () {
    try { return JSON.parse(localStorage.getItem(RATE_KEY) || '{}'); } catch (e) { return {}; }
  })();
  function saveRates() {
    try { localStorage.setItem(RATE_KEY, JSON.stringify(APP.ratesCache)); } catch (e) {}
  }
  const RATE_PROVIDERS = [
    {
      name: 'Frankfurter',
      label: 'ECB · Frankfurter',
      url: function (from) { return 'https://api.frankfurter.dev/v1/latest?base=' + encodeURIComponent(from); },
      parse: function (data, to) {
        const rates = data && data.rates;
        if (!rates) return null;
        return { rate: rates[to], date: data.date };
      }
    },
    {
      name: 'Open ER API',
      label: 'open.er-api.com',
      url: function (from) { return 'https://open.er-api.com/v6/latest/' + encodeURIComponent(from); },
      parse: function (data, to) {
        const rates = data && data.rates;
        if (!rates) return null;
        const date = data.time_last_update_utc ? new Date(data.time_last_update_utc).toISOString().slice(0, 10) : U.todayISO();
        return { rate: rates[to], date: date };
      }
    },
    {
      name: 'Frankfurter legacy',
      label: 'ECB · Frankfurter',
      url: function (from, to) { return 'https://api.frankfurter.app/latest?from=' + encodeURIComponent(from) + '&to=' + encodeURIComponent(to); },
      parse: function (data, to) {
        const rates = data && data.rates;
        if (!rates) return null;
        return { rate: rates[to], date: data.date };
      }
    }
  ];

  function fetchJSON(url, ms) {
    const ctrl = typeof AbortController !== 'undefined' ? new AbortController() : null;
    const timer = ctrl ? setTimeout(function () { ctrl.abort(); }, ms || 8000) : null;
    return fetch(url, { signal: ctrl ? ctrl.signal : undefined, cache: 'no-store' })
      .then(function (r) {
        if (timer) clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .catch(function (e) {
        if (timer) clearTimeout(timer);
        throw e;
      });
  }

  /**
   * Live rate with fallbacks: two providers, a cross-rate through USD when the
   * pair is not published directly, and the last cached rate when nothing can
   * be reached (clearly marked as not fresh).
   */
  APP.getRate = async function (from, to, opts) {
    opts = opts || {};
    if (from === to) return { rate: 1, date: U.todayISO(), source: 'same currency', fresh: true };
    const key = from + '_' + to;
    const cached = APP.ratesCache[key];
    if (!opts.force && cached && U.diffDays(cached.date, U.todayISO()) === 0) {
      return Object.assign({ fresh: true }, cached);
    }

    const errors = [];
    for (const prov of RATE_PROVIDERS) {
      try {
        const data = await fetchJSON(prov.url(from, to));
        let hit = prov.parse(data, to);
        // a cross-rate keeps working for pairs the provider does not publish
        if (!hit || !hit.rate) {
          const rates = data && data.rates;
          if (rates && rates.USD && to !== 'USD') {
            const usd = await fetchJSON('https://open.er-api.com/v6/latest/USD');
            if (usd && usd.rates && usd.rates[to]) {
              hit = { rate: rates.USD * usd.rates[to], date: hit && hit.date ? hit.date : U.todayISO() };
            }
          }
        }
        if (hit && hit.rate) {
          const out = {
            rate: Number(hit.rate),
            date: hit.date || U.todayISO(),
            source: prov.label,
            fresh: true
          };
          APP.ratesCache[key] = out;
          saveRates();
          return out;
        }
        errors.push(prov.name + ': no ' + to + ' rate published');
      } catch (e) {
        errors.push(prov.name + ': ' + (e.name === 'AbortError' ? 'timed out' : e.message));
      }
    }

    if (cached) {
      return Object.assign({}, cached, {
        fresh: false,
        note: 'Showing the last rate saved on this device (' + cached.date + '). Live rates could not be reached.'
      });
    }
    const err = new Error('No rate could be fetched for ' + from + ' → ' + to + ' (' + errors.join('; ') + ')');
    err.rateErrors = errors;
    throw err;
  };
  APP.actions['convert-currency'] = async function () {
    const amount = U.num((U.byId('conv-amount') || {}).value);
    const from = (U.byId('conv-from') || {}).value || 'INR';
    const to = (U.byId('conv-to') || {}).value || 'USD';
    const out = U.byId('conv-out');
    if (out) out.innerHTML = '<span class="chip">Fetching rate…</span>';
    try {
      const r = await APP.getRate(from, to, { force: true });
      const value = amount * r.rate;
      if (out) {
        out.innerHTML = '<div class="banner' + (r.fresh ? '' : ' warn') + '">' + APP.ico('info') +
          '<div><strong>' + U.esc(U.money(amount, from)) + ' ≈ ' + U.esc(U.money(value, to)) + '</strong><br>' +
          '<span class="tiny">1 ' + U.esc(from) + ' = ' + r.rate.toFixed(4) + ' ' + U.esc(to) +
          ' · rate date ' + U.esc(r.date) + ' · ' + U.esc(r.source) + '</span>' +
          (r.note ? '<br><span class="tiny">' + U.esc(r.note) + '</span>' : '') + '</div></div>';
      }
    } catch (e) {
      if (out) {
        out.innerHTML = '<div class="banner warn">' + APP.ico('alert') + '<div>Could not fetch a rate for ' +
          U.esc(from) + ' → ' + U.esc(to) + '.<br><span class="tiny">' + U.esc(e.message) +
          '<br>No rate is guessed — try again when the connection is back.</span></div></div>';
      }
    }
  };

  /* ---------------------------------------------------------- travel stats */
  APP.travelStats = function () {
    const byYear = {};
    const countries = {};
    let days = 0, spend = 0, activities = 0, done = 0;
    (APP.trips || []).forEach(function (t) {
      const year = (t.departDate || '').slice(0, 4) || '—';
      const d = APP.duration(t);
      days += d;
      spend += APP.spent(t);
      const acts = APP.allActivities(t);
      activities += acts.length;
      done += acts.filter(function (a) { return a.done; }).length;
      if (t.country) countries[t.country] = (countries[t.country] || 0) + 1;
      if (!byYear[year]) byYear[year] = { trips: 0, days: 0, spend: 0, countries: {} };
      byYear[year].trips++;
      byYear[year].days += d;
      byYear[year].spend += APP.spent(t);
      if (t.country) byYear[year].countries[t.country] = 1;
    });
    return {
      trips: (APP.trips || []).length,
      days: days,
      spend: spend,
      activities: activities,
      done: done,
      countries: Object.keys(countries).length,
      byYear: byYear
    };
  };

  APP.views.stats = function () {
    const s = APP.travelStats();
    const years = Object.keys(s.byYear).sort().reverse();
    let html = '<div class="card" style="margin-bottom:16px"><div class="row" style="gap:12px">' +
      '<div style="flex:1"><h2>Travel statistics</h2><div class="small muted">Calculated from the trips stored in this browser.</div></div>' +
      '<button class="btn" data-act="goto" data-route="dashboard">Back to dashboard</button></div></div>';
    html += '<div class="grid g4" style="margin-bottom:16px">' +
      APP.statCard('suitcase', 'Trips', String(s.trips), '') +
      APP.statCard('days', 'Travel days', String(s.days), '') +
      APP.statCard('globe', 'Countries', String(s.countries), '') +
      APP.statCard('chart', 'Recorded spending', U.money(s.spend, APP.prefs.currency), '') + '</div>';
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Year by year</h2>' +
      '<span class="chip">' + s.done + '/' + s.activities + ' activities completed</span></div>';
    if (!years.length) html += '<p class="small muted">No trips yet.</p>';
    else html += '<div class="table-wrap"><table class="data"><thead><tr><th>Year</th><th class="num">Trips</th><th class="num">Days</th><th class="num">Countries</th><th class="num">Spending</th></tr></thead><tbody>' +
      years.map(function (y) {
        const r = s.byYear[y];
        return '<tr><td><strong>' + U.esc(y) + '</strong></td><td class="num">' + r.trips + '</td><td class="num">' + r.days +
          '</td><td class="num">' + Object.keys(r.countries).length + '</td><td class="num">' + U.money(r.spend, APP.prefs.currency) + '</td></tr>';
      }).join('') + '</tbody></table></div>';
    html += '</div>';
    const favs = [];
    (APP.trips || []).forEach(function (t) {
      (t.destinations || []).forEach(function (d) { if (d.favourite) favs.push({ name: d.name, country: d.country, trip: t.title, id: d.id, tripId: t.id }); });
    });
    html += '<div class="card"><div class="card-head"><h2>Favourite destinations</h2><span class="spacer"></span><span class="chip">' + favs.length + '</span></div>';
    if (!favs.length) html += '<p class="small muted">Mark a destination as a favourite in the Destinations section to collect them here.</p>';
    else html += '<div class="item-list">' + favs.map(function (f) {
      return '<div class="item"><span class="ico">' + APP.ico('heart') + '</span><span class="body"><strong>' + U.esc(f.name) + '</strong>' +
        '<span class="meta"><span>' + U.esc(f.country || '') + '</span><span>' + U.esc(f.trip) + '</span></span></span>' +
        '<span class="end"><button class="btn btn-sm" data-act="open-trip" data-id="' + U.attr(f.tripId) + '">Open</button></span></div>';
    }).join('') + '</div>';
    html += '</div>';
    return html;
  };

  /* ------------------------------------------------------------- templates */
  const TPL_KEY = 'tib.templates.v1';
  APP.templates = function () {
    try { return JSON.parse(localStorage.getItem(TPL_KEY) || '[]'); } catch (e) { return []; }
  };
  function saveTemplates(list) {
    try { localStorage.setItem(TPL_KEY, JSON.stringify(list)); return true; } catch (e) {
      APP.toast('Could not save the template — storage is full.', 'err');
      return false;
    }
  }
  APP.actions['save-template'] = function () {
    const t = APP.activeTrip();
    if (!t) return APP.toast('Open a trip first.', 'err');
    APP.openForm({
      title: 'Save trip as a reusable template',
      size: 'narrow',
      fields: [
        { k: 'name', label: 'Template name', required: true, span: 2, placeholder: 'Weekend city break' },
        { k: 'keepDays', label: 'Include itinerary days', type: 'checkbox', checkLabel: 'Copy day titles, activities and notes (no dates or photos)' }
      ],
      values: { name: t.title + ' template', keepDays: true },
      onSubmit: function (v) {
        const base = U.clone(t);
        delete base.id;
        base.cover = '';
        base.sample = false;
        base.gallery = [];
        base.documents = [];
        base.expenses = [];
        base.days = (v.keepDays ? (base.days || []) : []).map(function (d, i) {
          return {
            title: d.title, location: d.location, notes: '', photo: '', dayIndex: i,
            activities: (d.activities || []).map(function (a) {
              return {
                title: a.title, category: a.category, description: a.description, duration: a.duration,
                location: a.location, estCost: a.estCost, startTime: a.startTime, endTime: a.endTime
              };
            })
          };
        });
        (base.travellers || []).forEach(function (p) { p.photo = ''; });
        const list = APP.templates();
        list.push({ id: U.uid('tpl'), name: v.name, createdAt: new Date().toISOString(), template: base });
        if (saveTemplates(list)) APP.toast('Template “' + v.name + '” saved.', 'ok');
        APP.renderView();
      }
    });
  };
  APP.actions['use-template'] = function (el) {
    const list = APP.templates();
    const tpl = list.find(function (x) { return x.id === el.dataset.id; });
    if (!tpl) return;
    const base = U.clone(tpl.template);
    const start = U.addDays(U.todayISO(), 14);
    const dayCount = Math.max(1, (base.days || []).length || 3);
    const trip = APP.emptyTrip(Object.assign({}, base, {
      id: U.uid('trip'),
      title: (base.title || 'New trip').replace(/\s*\(sample\)$/i, ''),
      departDate: start,
      returnDate: U.addDays(start, dayCount - 1),
      createdAt: new Date().toISOString()
    }));
    trip.days = (base.days || []).map(function (d, i) {
      return {
        id: U.uid('day'), date: U.addDays(start, i), title: d.title || '', location: d.location || '',
        photo: '', notes: '', weather: null,
        activities: (d.activities || []).map(function (a) {
          return Object.assign({
            id: U.uid('act'), startDate: U.addDays(start, i), endDate: U.addDays(start, i),
            actCost: '', booking: '', contact: '', photo: '', notes: '', done: false, fav: false,
            paymentStatus: 'Unpaid', priority: 'Medium', assigned: [], attachments: []
          }, a);
        })
      };
    });
    if (!trip.days.length) APP.syncDays(trip);
    APP.saveTrip(trip).then(function () {
      APP.prefs.activeTripId = trip.id;
      APP.savePrefs();
      APP.setRoute('itinerary');
      APP.toast('Trip created from “' + tpl.name + '”. Adjust the dates and details.', 'ok', 5000);
    });
  };
  APP.actions['del-template'] = function (el) {
    const list = APP.templates().filter(function (x) { return x.id !== el.dataset.id; });
    saveTemplates(list);
    APP.renderView();
  };

  /* ----------------------------------------------------------- favourites */
  APP.actions['fav-destination'] = function (el) {
    const t = APP.activeTrip();
    const d = (t.destinations || []).find(function (x) { return x.id === el.dataset.id; });
    if (!d) return;
    d.favourite = !d.favourite;
    APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(d.favourite ? 'Added to favourites.' : 'Removed from favourites.', 'ok', 1800); });
  };
  APP.actions['fav-trip'] = function (el) {
    const t = APP.trip(el.dataset.id) || APP.activeTrip();
    if (!t) return;
    t.favourite = !t.favourite;
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };

  /* --------------------------------------------------------- route estimate */
  APP.actions['estimate-route'] = function (el) {
    const t = APP.activeTrip();
    const day = APP.day(t, el.dataset.id);
    if (!day) return;
    const pts = (day.activities || []).filter(function (a) { return a.lat && a.lng; });
    if (pts.length < 2) return APP.toast('Add coordinates to at least two activities on this day first.', 'err', 5000);
    const coords = pts.map(function (a) { return a.lng + ',' + a.lat; }).join(';');
    const out = U.byId('route-out');
    if (out) out.innerHTML = '<span class="chip">Estimating…</span>';
    fetch('https://router.project-osrm.org/route/v1/driving/' + coords + '?overview=false')
      .then(function (r) { if (!r.ok) throw new Error('Routing service returned ' + r.status); return r.json(); })
      .then(function (data) {
        if (!data.routes || !data.routes.length) throw new Error('No route found');
        const route = data.routes[0];
        const km = route.distance / 1000;
        const mins = route.duration / 60;
        const txt = km.toFixed(1) + ' km · about ' + Math.round(mins) + ' min by road';
        if (out) out.innerHTML = '<div class="banner">' + APP.ico('plane') + '<div><strong>' + U.esc(txt) + '</strong><br><span class="tiny">OSRM public demo server · driving estimate, not a booking</span></div></div>';
        APP.toast('Route: ' + txt, 'ok', 5000);
      })
      .catch(function (e) {
        if (out) out.innerHTML = '<div class="banner warn">' + APP.ico('alert') + '<div>Route estimate unavailable: ' + U.esc(e.message) + '. <span class="tiny">Needs an internet connection.</span></div></div>';
        APP.toast('Route estimate failed (needs internet).', 'err', 4000);
      });
  };

  /* ------------------------------------------------------------------ PWA */
  APP.setupServiceWorker = function () {
    if (!('serviceWorker' in navigator)) return;
    if (location.protocol === 'file:') {
      console.info('Service worker skipped: file:// origin.');
      return;
    }
    // Only register when sw.js is actually served as JavaScript. Without this check a host
    // that serves index.html for every path makes the browser log a MIME-type error.
    fetch('sw.js', { method: 'HEAD' }).then(function (res) {
      const type = (res.headers.get('content-type') || '').toLowerCase();
      if (!res.ok || !/javascript|ecmascript/.test(type)) {
        console.info('Service worker not registered: sw.js is not served as JavaScript here.');
        return null;
      }
      return navigator.serviceWorker.register('sw.js').then(function (reg) {
        console.info('Service worker registered', reg.scope);
      });
    }).catch(function (e) {
      console.warn('Service worker registration failed:', e.message);
    });
  };
  window.addEventListener('beforeinstallprompt', function (e) {
    e.preventDefault();
    APP.installPrompt = e;
    const st = document.getElementById('install-state');
    if (st) st.textContent = 'This app can be installed on this device.';
  });
  window.addEventListener('appinstalled', function () {
    APP.toast('App installed.', 'ok');
  });

  /* ------------------------------------------- dashboard extra sections */
  APP.dashboardExtras = function () {
    const s = APP.travelStats();
    const tpls = APP.templates();
    const favs = [];
    (APP.trips || []).forEach(function (t) {
      (t.destinations || []).forEach(function (d) {
        if (d.favourite) favs.push({ name: d.name, country: d.country, trip: t.title, tripId: t.id });
      });
    });
    const due = APP.dueReminders ? APP.dueReminders() : [];
    let html = '';

    if (due.length) {
      html += '<div class="banner warn" style="margin-bottom:16px">' + APP.ico('bell') +
        '<div><strong>' + due.length + ' reminder(s) in the next 24 hours.</strong> ' +
        U.esc(due.slice(0, 2).map(function (r) { return r.title + ' (' + r.when + ')'; }).join(' · ')) +
        ' <button class="btn btn-sm" style="margin-left:6px" data-act="goto" data-route="notes">Open notes</button></div></div>';
    }

    html += '<div class="split" style="margin-bottom:16px">';
    html += '<div class="card"><div class="card-head"><h2>Travel statistics</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="goto" data-route="stats">Details</button></div>' +
      '<div class="grid g3" style="gap:10px">' +
        APP.statCard('globe', 'Countries', String(s.countries), '') +
        APP.statCard('days', 'Days planned', String(s.days), '') +
        APP.statCard('checkSquare', 'Activities done', s.done + '/' + s.activities, 'ok') +
      '</div>' +
      '<div class="cat-bars" style="margin-top:14px">' + Object.keys(s.byYear).sort().reverse().slice(0, 4).map(function (y) {
        const r = s.byYear[y];
        const max = Math.max.apply(null, Object.keys(s.byYear).map(function (k) { return s.byYear[k].days; }).concat([1]));
        return '<div class="cb"><span>' + U.esc(y) + '</span><span class="bar"><i style="width:' + Math.round(r.days / max * 100) + '%"></i></span><b>' + r.days + ' days</b></div>';
      }).join('') + '</div></div>';

    html += '<div class="stack">';
    html += '<div class="card"><div class="card-head"><h2>Templates</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="save-template">' + APP.ico('plus') + ' Save current trip</button></div>';
    if (!tpls.length) html += '<p class="small muted">Save a trip as a template to reuse its structure for the next journey.</p>';
    else html += '<div class="item-list">' + tpls.slice(-4).reverse().map(function (x) {
      return '<div class="item"><span class="ico">' + APP.ico('copy') + '</span><span class="body"><strong>' + U.esc(x.name) + '</strong>' +
        '<span class="meta"><span>' + ((x.template.days || []).length) + ' days</span><span>' + U.esc(new Date(x.createdAt).toLocaleDateString('en-IN')) + '</span></span></span>' +
        '<span class="end"><button class="btn btn-sm" data-act="use-template" data-id="' + U.attr(x.id) + '">Use</button>' +
        '<button class="icon-btn" data-act="del-template" data-id="' + U.attr(x.id) + '" title="Delete template">' + APP.ico('trash') + '</button></span></div>';
    }).join('') + '</div>';
    html += '</div>';

    html += '<div class="card"><div class="card-head"><h2>Favourite destinations</h2><span class="spacer"></span>' +
      '<span class="chip">' + favs.length + '</span></div>';
    if (!favs.length) html += '<p class="small muted">Tap the heart on a destination to pin it here.</p>';
    else html += '<div class="item-list">' + favs.slice(0, 4).map(function (f) {
      return '<div class="item"><span class="ico">' + APP.ico('heart') + '</span><span class="body"><strong>' + U.esc(f.name) + '</strong>' +
        '<span class="meta"><span>' + U.esc(f.country || '') + '</span></span></span></div>';
    }).join('') + '</div>';
    html += '</div></div></div>';
    return html;
  };
})();
