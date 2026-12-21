/* =====================================================================
   Map provider choice — OpenStreetMap, Google Maps or Apple Maps
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  const PROVIDERS = {
    osm: {
      id: 'osm', name: 'OpenStreetMap',
      note: 'Free, no account needed. Works out of the box.',
      embed: true
    },
    google: {
      id: 'google', name: 'Google Maps',
      note: 'Shows Google maps inside the app. Needs a Google Maps API key (Maps JavaScript API) — without one the app uses OpenStreetMap.',
      embed: true, needs: 'key'
    },
    mappls: {
      id: 'mappls', name: 'Mappls (MapmyIndia)',
      note: 'Indian maps with detailed local roads and landmarks. Needs a Mappls access token (free tier available) — without one the app uses OpenStreetMap.',
      embed: true, needs: 'token'
    }
  };

  APP.MAP_PROVIDERS = PROVIDERS;

  APP.mapProvider = function () {
    const p = (APP.prefs && APP.prefs.mapProvider) || 'osm';
    return PROVIDERS[p] ? p : 'osm';
  };

  APP.mapKey = function () {
    const p = APP.prefs || {};
    return { google: p.mapGoogleKey || '', mappls: p.mapMapplsToken || '' };
  };

  /** The provider that will actually be drawn right now. */
  APP.effectiveMapProvider = function () {
    const want = APP.mapProvider();
    const keys = APP.mapKey();
    if (want === 'google' && !keys.google) return 'osm';
    if (want === 'mappls' && !keys.mappls) return 'osm';
    return want;
  };

  /** Deep link to the chosen provider (always works, no key needed). */
  APP.mapLink = function (lat, lng, label) {
    const prov = APP.mapProvider();
    const hasCoords = lat != null && lng != null && lat !== '' && lng !== '';
    const q = hasCoords ? (Number(lat).toFixed(6) + ',' + Number(lng).toFixed(6)) : String(label || '');
    if (prov === 'google') {
      return 'https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(q) +
        (hasCoords && label ? '&query_place_id=' : '');
    }
    if (prov === 'mappls') {
      return 'https://maps.mappls.com/?q=' + encodeURIComponent(hasCoords ? q : (label || q));
    }
    return 'https://www.openstreetmap.org/' + (hasCoords ? '?mlat=' + Number(lat) + '&mlon=' + Number(lng) + '#map=14/' + lat + '/' + lng : 'search?query=' + encodeURIComponent(q));
  };

  APP.mapProviderName = function () {
    return PROVIDERS[APP.mapProvider()].name;
  };

  /* ------------------------------------------------------- script loading */
  const loaded = {};
  function loadScript(src, id) {
    if (loaded[id]) return loaded[id];
    loaded[id] = new Promise(function (resolve, reject) {
      const s = document.createElement('script');
      s.src = src;
      s.async = true;
      s.onload = function () { resolve(true); };
      s.onerror = function () { reject(new Error('Could not load ' + id)); };
      document.head.appendChild(s);
    });
    return loaded[id];
  }

  /**
   * Draw the map into a container, using the chosen provider.
   * points: [{ lat, lng, label, kind, date }]
   */
  APP.drawMap = async function (container, points, opts) {
    opts = opts || {};
    const prov = APP.effectiveMapProvider();
    const pts = (points || []).filter(function (p) { return p.lat != null && p.lng != null && p.lat !== '' && p.lng !== ''; });
    const box = typeof container === 'string' ? document.getElementById(container) : container;
    if (!box) return;
    if (!pts.length) {
      box.innerHTML = '<div class="map-fallback"><div>' + APP.ico('pin') +
        '<p class="small" style="margin-top:8px">No coordinates yet. Add latitude and longitude to a destination or activity — ' +
        'or press “Find coordinates” on a destination and the map fills in.</p></div></div>';
      return;
    }
    const center = opts.center || { lat: pts[0].lat, lng: pts[0].lng };

    if (prov === 'google') {
      try {
        if (!window.google || !window.google.maps) {
          await loadScript('https://maps.googleapis.com/maps/api/js?key=' + encodeURIComponent(APP.mapKey().google) + '&libraries=marker&loading=async', 'gmaps');
        }
        const map = new google.maps.Map(box, {
          center: { lat: Number(center.lat), lng: Number(center.lng) },
          zoom: pts.length > 1 ? 6 : 13, mapTypeControl: false, streetViewControl: false, fullscreenControl: false
        });
        const bounds = new google.maps.LatLngBounds();
        const path = [];
        pts.forEach(function (p) {
          const mk = new google.maps.Marker({
            position: { lat: Number(p.lat), lng: Number(p.lng) }, map: map, title: p.label || ''
          });
          const info = new google.maps.InfoWindow({
            content: '<strong>' + U.esc(p.label || '') + '</strong>' + (p.date ? '<br>' + U.esc(U.fmtDate(p.date)) : '')
          });
          mk.addListener('click', function () { info.open({ map: map, anchor: mk }); });
          bounds.extend(mk.getPosition());
          path.push({ lat: Number(p.lat), lng: Number(p.lng) });
        });
        if (path.length > 1) {
          new google.maps.Polyline({ path: path, map: map, strokeOpacity: 0.6, strokeWeight: 3, strokeColor: (APP.prefs.accent || '#0f6fb8') });
          map.fitBounds(bounds, 40);
        }
        APP.mapInstance = { remove: function () { box.innerHTML = ''; } };
        return prov;
      } catch (e) {
        APP.toast('Google Maps could not load (' + e.message + ') — showing OpenStreetMap instead.', '', 6000);
      }
    }

    if (prov === 'mappls') {
      try {
        if (!window.mappls && !window.Mappls) {
          await loadScript('https://sdk.mappls.com/map/sdk/web?v=3.0&access_token=' + encodeURIComponent(APP.mapKey().mappls), 'mappls');
        }
        const MK = window.mappls || window.Mappls;
        if (!MK) throw new Error('the Mappls SDK did not load');
        box.innerHTML = '';
        if (!box.id) box.id = 'mappls-' + Math.random().toString(36).slice(2, 8);
        const center = { lat: Number(center.lat), lng: Number(center.lng) };
        const map = new MK.Map(box.id, { center: center, zoom: pts.length > 1 ? 6 : 13, zoomControl: true });
        APP.mapInstance = map;
        pts.forEach(function (p) {
          try {
            new MK.Marker({
              map: map,
              position: { lat: Number(p.lat), lng: Number(p.lng) },
              title: p.label || '',
              popupHtml: '<strong>' + U.esc(p.label || '') + '</strong>' + (p.date ? '<br>' + U.esc(U.fmtDate(p.date)) : '')
            });
          } catch (e) { /* a single marker failing must not break the map */ }
        });
        try {
          if (pts.length > 1 && map.fitBounds) {
            map.fitBounds(pts.map(function (p) { return { lat: Number(p.lat), lng: Number(p.lng) }; }), { padding: 40 });
          }
        } catch (e) {}
        return prov;
      } catch (e) {
        APP.toast('Mappls could not load (' + e.message + ') — showing OpenStreetMap instead.', '', 6000);
      }
    }

    // OpenStreetMap via Leaflet (the default, no key required)
    if (!window.L) {
      box.innerHTML = '<div class="map-fallback"><div>' + APP.ico('globe') +
        '<p class="small" style="margin-top:8px">The map library could not load (it needs an internet connection).<br>' +
        'Your destinations and their coordinates are listed in this section.</p></div></div>';
      return 'none';
    }
    if (APP.mapInstance && APP.mapInstance.remove) { try { APP.mapInstance.remove(); } catch (e) {} }
    const map = L.map(box, { scrollWheelZoom: false }).setView([Number(center.lat), Number(center.lng)], pts.length > 1 ? 6 : 13);
    APP.mapInstance = map;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19, attribution: '&copy; OpenStreetMap contributors'
    }).addTo(map);
    const latlngs = [];
    pts.forEach(function (p) {
      const icon = L.divIcon({
        className: '', html: '<div style="width:26px;height:26px;border-radius:50%;background:' + (APP.prefs.accent || '#0f6fb8') +
          ';border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,.35);display:grid;place-items:center;color:#fff;font-size:11px">' +
          (p.kind === 'destination' ? '★' : '•') + '</div>', iconSize: [26, 26], iconAnchor: [13, 13]
      });
      L.marker([Number(p.lat), Number(p.lng)], { icon: icon, title: p.label }).addTo(map)
        .bindPopup('<strong>' + U.esc(p.label || '') + '</strong>' + (p.date ? '<br>' + U.esc(U.fmtDate(p.date)) : ''));
      latlngs.push([Number(p.lat), Number(p.lng)]);
    });
    if (latlngs.length > 1) L.polyline(latlngs, { color: APP.prefs.accent || '#0f6fb8', weight: 3, opacity: .6, dashArray: '6 6' }).addTo(map);
    try { map.fitBounds(L.latLngBounds(latlngs), { padding: [30, 30] }); } catch (e) {}
    setTimeout(function () { try { map.invalidateSize(); } catch (e) {} }, 200);
    return 'osm';
  };

  /* ------------------------------------------------------------- settings */
  APP.mapSettingsCard = function () {
    const cur = APP.mapProvider();
    const keys = APP.mapKey();
    const eff = APP.effectiveMapProvider();
    const option = function (id) {
      const p = PROVIDERS[id];
      return '<label class="map-opt' + (cur === id ? ' picked' : '') + '">' +
        '<input type="radio" name="map-provider" value="' + id + '"' + (cur === id ? ' checked' : '') + '>' +
        '<span><strong>' + U.esc(p.name) + '</strong><span class="tiny muted">' + U.esc(p.note) + '</span></span></label>';
    };
    return '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Maps</h2>' +
      '<span class="spacer"></span><span class="chip">' + U.esc(PROVIDERS[eff].name) + ' in use</span></div>' +
      '<div class="map-opts">' + option('osm') + option('mappls') + option('google') + '</div>' +
      '<div class="form-grid" style="margin-top:10px">' +
        '<div class="field span2"><label for="map-google-key">Google Maps API key (optional)</label>' +
          '<input type="text" id="map-google-key" value="' + U.attr(keys.google) + '" placeholder="AIza…" autocomplete="off">' +
          '<span class="hint">Maps JavaScript API key. It is stored on this device only.</span></div>' +
        '<div class="field span2"><label for="map-mappls-token">Mappls access token (optional)</label>' +
          '<input type="text" id="map-mappls-token" value="' + U.attr(keys.mappls) + '" placeholder="Your Mappls static key" autocomplete="off">' +
          '<span class="hint">From auth.mappls.com — the free tier is enough for a personal trip planner. Stored on this device only.</span></div>' +
      '</div>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn btn-primary" data-act="map-save">Save map settings</button>' +
        '<a class="btn" href="' + U.attr(APP.mapLink(APP.activeTrip() && APP.activeTrip().destinations && APP.activeTrip().destinations[0] ? APP.activeTrip().destinations[0].lat : null, null, 'Travel')) + '" target="_blank" rel="noopener">' +
          APP.ico('globe') + ' Test in ' + U.esc(APP.mapProviderName()) + '</a>' +
      '</div>' +
      (cur !== 'osm' && eff === 'osm'
        ? '<p class="tiny muted" style="margin:8px 0 0">Add the ' + (cur === 'google' ? 'API key' : 'token') + ' above and save — until then OpenStreetMap is used so maps keep working.</p>'
        : '') +
      '</div>';
  };

  APP.actions['map-save'] = function () {
    const picked = document.querySelector('input[name="map-provider"]:checked');
    const gk = U.byId('map-google-key');
    const at = U.byId('map-mappls-token');
    APP.prefs.mapProvider = picked ? picked.value : 'osm';
    APP.prefs.mapGoogleKey = gk ? gk.value.trim() : '';
    APP.prefs.mapMapplsToken = at ? at.value.trim() : '';
    APP.savePrefs();
    APP.renderView();
    APP.toast('Maps now use ' + PROVIDERS[APP.effectiveMapProvider()].name + '.', 'ok', 4000);
  };

  /* ------------------------------- put the card in Settings and draw maps */
  const baseSettings = APP.views.settings;
  if (baseSettings) {
    APP.views.settings = function () {
      let html = baseSettings();
      const i = html.indexOf('<div class="split">');
      const card = APP.mapSettingsCard();
      html = i >= 0 ? html.slice(0, i) + card + html.slice(i) : html + card;
      return html;
    };
  }

  /* -------------------------- "open in maps" links on activities & stays */
  APP.mapLinkButton = function (lat, lng, label, cls) {
    if (lat == null || lng == null || lat === '' || lng === '') return '';
    return '<a class="btn btn-sm ' + (cls || '') + '" target="_blank" rel="noopener" href="' + U.attr(APP.mapLink(lat, lng, label)) + '" title="Open in ' +
      U.attr(APP.mapProviderName()) + '">' + APP.ico('globe') + ' ' + U.esc(APP.mapProviderName()) + '</a>';
  };
})();
