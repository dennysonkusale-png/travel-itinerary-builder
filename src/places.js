/* =====================================================================
   Places — location suggestions, current location, map picker
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;

  /* A short curated list so the dropdown is useful on a fresh trip.
     Coordinates let the map and the route estimate work straight away. */
  const PLACES = [
    // India
    ['Goa, India', 15.2993, 74.1240], ['Mumbai, India', 19.0760, 72.8777], ['Delhi, India', 28.6139, 77.2090],
    ['Jaipur, India', 26.9124, 75.7873], ['Udaipur, India', 24.5854, 73.7125], ['Jodhpur, India', 26.2389, 73.0243],
    ['Agra, India', 27.1767, 78.0081], ['Varanasi, India', 25.3176, 82.9739], ['Rishikesh, India', 30.0869, 78.2676],
    ['Haridwar, India', 29.9457, 78.1642], ['Amritsar, India', 31.6340, 74.8723], ['Shimla, India', 31.1048, 77.1734],
    ['Manali, India', 32.2396, 77.1887], ['Dharamshala, India', 32.2190, 76.3234], ['Leh, India', 34.1526, 77.5771],
    ['Srinagar, India', 34.0837, 74.7973], ['Kolkata, India', 22.5726, 88.3639], ['Darjeeling, India', 27.0360, 88.2627],
    ['Gangtok, India', 27.3389, 88.6065], ['Puri, India', 19.8135, 85.8312], ['Bhubaneswar, India', 20.2961, 85.8245],
    ['Chennai, India', 13.0827, 80.2707], ['Madurai, India', 9.9252, 78.1198], ['Rameswaram, India', 9.2876, 79.3129],
    ['Tirupati, India', 13.6288, 79.4192], ['Pondicherry, India', 11.9416, 79.8083], ['Ooty, India', 11.4064, 76.6932],
    ['Munnar, India', 10.0889, 77.0595], ['Kochi, India', 9.9312, 76.2673], ['Alleppey, India', 9.4981, 76.3388],
    ['Bengaluru, India', 12.9716, 77.5946], ['Mysuru, India', 12.2958, 76.6394], ['Hampi, India', 15.3350, 76.4600],
    ['Hyderabad, India', 17.3850, 78.4867], ['Ahmedabad, India', 23.0225, 72.5714], ['Rann of Kutch, India', 23.7337, 69.8597],
    ['Pune, India', 18.5204, 73.8567], ['Lonavala, India', 18.7546, 73.4062], ['Mahabaleshwar, India', 17.9307, 73.6477],
    ['Shirdi, India', 19.7645, 74.4762], ['Ajanta & Ellora, India', 20.0269, 75.1799], ['Khajuraho, India', 24.8318, 79.9199],
    ['Bodh Gaya, India', 24.7914, 84.9994], ['Dwarka, India', 22.2394, 68.9678], ['Somnath, India', 20.8880, 70.4010],
    ['Tiruvannamalai, India', 12.2253, 79.0747], ['Coorg, India', 12.3375, 75.8069], ['Andaman Islands, India', 11.7401, 92.6586],
    ['Lakshadweep, India', 10.5667, 72.6417], ['Gokarna, India', 14.5479, 74.3188], ['Nainital, India', 29.3803, 79.4636],
    ['Mussoorie, India', 30.4599, 78.0644], ['Kaziranga, India', 26.5775, 93.1711], ['Tawang, India', 27.5861, 91.8594],
    ['Spiti Valley, India', 32.2464, 78.0175], ['Kedarnath, India', 30.7346, 79.0669], ['Badrinath, India', 30.7433, 79.4938],
    ['Vaishno Devi, India', 33.0306, 74.9490], ['Tirumala, India', 13.6833, 79.3474], ['Sabarimala, India', 9.4357, 77.0810],
    // Nearby / Asia
    ['Kathmandu, Nepal', 27.7172, 85.3240], ['Pokhara, Nepal', 28.2096, 83.9856], ['Colombo, Sri Lanka', 6.9271, 79.8612],
    ['Kandy, Sri Lanka', 7.2906, 80.6337], ['Male, Maldives', 4.1755, 73.5093], ['Bangkok, Thailand', 13.7563, 100.5018],
    ['Phuket, Thailand', 7.8804, 98.3923], ['Singapore', 1.3521, 103.8198], ['Kuala Lumpur, Malaysia', 3.1390, 101.6869],
    ['Bali, Indonesia', -8.4095, 115.1889], ['Dubai, UAE', 25.2048, 55.2708], ['Abu Dhabi, UAE', 24.4539, 54.3773],
    ['Doha, Qatar', 25.2854, 51.5310], ['Muscat, Oman', 23.5880, 58.3829], ['Istanbul, Turkey', 41.0082, 28.9784],
    ['Tokyo, Japan', 35.6762, 139.6503], ['Kyoto, Japan', 35.0116, 135.7681], ['Seoul, South Korea', 37.5665, 126.9780],
    ['Hong Kong', 22.3193, 114.1694], ['Shanghai, China', 31.2304, 121.4737],
    // Europe / rest of world
    ['London, UK', 51.5074, -0.1278], ['Paris, France', 48.8566, 2.3522], ['Rome, Italy', 41.9028, 12.4964],
    ['Venice, Italy', 45.4408, 12.3155], ['Barcelona, Spain', 41.3874, 2.1686], ['Athens, Greece', 37.9838, 23.7275],
    ['Santorini, Greece', 36.3932, 25.4615], ['Amsterdam, Netherlands', 52.3676, 4.9041], ['Berlin, Germany', 52.5200, 13.4050],
    ['Zurich, Switzerland', 47.3769, 8.5417], ['Interlaken, Switzerland', 46.6863, 7.8632], ['Vienna, Austria', 48.2082, 16.3738],
    ['Prague, Czechia', 50.0755, 14.4378], ['Budapest, Hungary', 47.4979, 19.0402], ['Lisbon, Portugal', 38.7223, -9.1393],
    ['Reykjavik, Iceland', 64.1466, -21.9426], ['New York, USA', 40.7128, -74.0060], ['San Francisco, USA', 37.7749, -122.4194],
    ['Toronto, Canada', 43.6532, -79.3832], ['Sydney, Australia', -33.8688, 151.2093], ['Melbourne, Australia', -37.8136, 144.9631],
    ['Auckland, New Zealand', -36.8485, 174.7633], ['Cape Town, South Africa', -33.9249, 18.4241], ['Cairo, Egypt', 30.0444, 31.2357],
    ['Mauritius', -20.3484, 57.5522], ['Seychelles', -4.6796, 55.4920], ['Tbilisi, Georgia', 41.7151, 44.8271],
    ['Almaty, Kazakhstan', 43.2220, 76.8512], ['Tashkent, Uzbekistan', 41.2995, 69.2401], ['Baku, Azerbaijan', 40.4093, 49.8671]
  ].map(function (p) { return { name: p[0], lat: p[1], lng: p[2] }; });

  APP.PLACES = PLACES;

  /** Everything worth suggesting for this trip: its own places first. */
  APP.placeList = function (trip) {
    const seen = {};
    const out = [];
    const add = function (name, lat, lng) {
      if (!name) return;
      const key = String(name).toLowerCase().trim();
      if (!key || seen[key]) return;
      seen[key] = 1;
      out.push({ name: String(name), lat: lat == null ? null : Number(lat), lng: lng == null ? null : Number(lng) });
    };
    if (trip) {
      add(trip.city ? trip.city + (trip.country ? ', ' + trip.country : '') : '', null, null);
      (trip.destinations || []).forEach(function (d) { add(d.name, d.lat, d.lng); });
      (trip.stays || []).forEach(function (s) { add(s.name, s.lat, s.lng); });
      (trip.meals || []).forEach(function (m) { add(m.location || m.place, m.lat, m.lng); });
      (trip.days || []).forEach(function (d) {
        if (d.location) add(d.location, d.lat, d.lng);
        (d.activities || []).forEach(function (a) { add(a.location, a.lat, a.lng); });
      });
    }
    PLACES.forEach(function (p) { add(p.name, p.lat, p.lng); });
    return out;
  };

  APP.currentPosition = function () {
    return new Promise(function (resolve, reject) {
      if (!navigator.geolocation) return reject(new Error('This device cannot report its location.'));
      navigator.geolocation.getCurrentPosition(
        function (pos) { resolve({ lat: pos.coords.latitude, lng: pos.coords.longitude, accuracy: pos.coords.accuracy }); },
        function (err) {
          const map = {
            1: 'Location permission was denied. Allow it in the browser or app settings, or pick the place on the map.',
            2: 'Your location is not available right now. Pick the place on the map instead.',
            3: 'Getting your location took too long. Try again, or pick the place on the map.'
          };
          reject(new Error(map[err && err.code] || 'Could not get your location.'));
        },
        { enableHighAccuracy: true, timeout: 12000, maximumAge: 60000 }
      );
    });
  };

  /** Small searchable dropdown attached to a place field. */
  function suggestionPanel(wrap, list, onPick) {
    const panel = wrap.querySelector('.place-suggest');
    if (!panel) return;
    const render = function (q) {
      const needle = (q || '').toLowerCase().trim();
      const hits = list.filter(function (p) { return !needle || p.name.toLowerCase().indexOf(needle) !== -1; }).slice(0, 8);
      if (!hits.length) {
        panel.innerHTML = '<div class="place-empty">No match — you can type any place name, or use the map.</div>';
      } else {
        panel.innerHTML = hits.map(function (p, i) {
          return '<button type="button" class="place-opt" data-i="' + i + '">' +
            '<span>' + U.esc(p.name) + '</span>' +
            '<span class="tiny muted">' + (p.lat != null ? '📍 ' + p.lat.toFixed(3) + ', ' + p.lng.toFixed(3) : 'no coordinates') + '</span>' +
            '</button>';
        }).join('');
      }
      panel.hidden = false;
      panel.querySelectorAll('.place-opt').forEach(function (b) {
        b.addEventListener('mousedown', function (e) {
          e.preventDefault();
          const p = hits[Number(b.dataset.i)];
          onPick(p);
          panel.hidden = true;
        });
      });
    };
    return render;
  }

  APP.bindPlaceFields = function (root) {
    const trip = APP.activeTrip();
    const list = APP.placeList(trip);
    root.querySelectorAll('[data-place]').forEach(function (wrap) {
      const input = wrap.querySelector('[data-placename]');
      const latEl = wrap.querySelector('[data-placelat]');
      const lngEl = wrap.querySelector('[data-placelng]');
      const label = wrap.querySelector('[data-placecoords]');
      const setCoords = function (lat, lng) {
        latEl.value = lat == null ? '' : String(lat);
        lngEl.value = lng == null ? '' : String(lng);
        if (label) {
          label.textContent = (lat == null || lng == null)
            ? 'No coordinates yet — use the map or your location.'
            : '📍 ' + Number(lat).toFixed(5) + ', ' + Number(lng).toFixed(5);
        }
      };
      setCoords(latEl.value === '' ? null : Number(latEl.value), lngEl.value === '' ? null : Number(lngEl.value));

      const render = suggestionPanel(wrap, list, function (p) {
        input.value = p.name;
        if (p.lat != null && p.lng != null) setCoords(p.lat, p.lng);
      });
      input.addEventListener('focus', function () { render(input.value); });
      input.addEventListener('input', function () { render(input.value); });
      input.addEventListener('blur', function () { setTimeout(function () { wrap.querySelector('.place-suggest').hidden = true; }, 150); });

      wrap.querySelector('[data-loc]').addEventListener('click', async function () {
        const btn = this;
        btn.disabled = true;
        try {
          const pos = await APP.currentPosition();
          setCoords(pos.lat, pos.lng);
          if (!input.value.trim()) input.value = 'My location (' + pos.lat.toFixed(3) + ', ' + pos.lng.toFixed(3) + ')';
          APP.toast('Location set to where you are now.', 'ok');
        } catch (e) {
          APP.toast(e.message, 'err', 6000);
        }
        btn.disabled = false;
      });

      wrap.querySelector('[data-map]').addEventListener('click', function () {
        APP.openMapPicker({
          name: input.value.trim(),
          lat: latEl.value === '' ? null : Number(latEl.value),
          lng: lngEl.value === '' ? null : Number(lngEl.value)
        }, function (res) {
          if (!res) return;
          if (res.name) input.value = res.name;
          setCoords(res.lat, res.lng);
        });
      });
    });
  };

  /** Map picker: tap the map, search a place, or use the current location. */
  APP.openMapPicker = function (initial, onDone) {
    initial = initial || {};
    if (!window.L) {
      APP.openForm({
        title: 'Set coordinates',
        submitLabel: 'Use these',
        fields: [
          { k: 'name', label: 'Place name', type: 'text', span: 2 },
          { k: 'lat', label: 'Latitude', type: 'number', step: 'any' },
          { k: 'lng', label: 'Longitude', type: 'number', step: 'any' }
        ],
        values: { name: initial.name || '', lat: initial.lat || '', lng: initial.lng || '' },
        onSubmit: function (v) {
          if (v.lat === '' || v.lng === '') return false;
          onDone({ name: v.name, lat: Number(v.lat), lng: Number(v.lng) });
        }
      });
      APP.toast('Map library unavailable (offline?) — enter coordinates manually.', '', 5000);
      return;
    }
    const start = (initial.lat != null && initial.lng != null) ? [initial.lat, initial.lng] : [20.5937, 78.9629];
    let chosen = { lat: start[0], lng: start[1], name: initial.name || '' };

    APP.openModal({
      title: 'Pick a location on the map',
      size: 'wide',
      body:
        '<div class="row" style="gap:8px;margin-bottom:10px">' +
          '<input type="text" id="pick-search" placeholder="Search a place, e.g. Meenakshi Temple" style="flex:1 1 220px">' +
          '<button class="btn" type="button" data-pick-search>' + APP.ico('search') + ' Search</button>' +
          '<button class="btn" type="button" data-pick-loc>' + APP.ico('pin') + ' My location</button>' +
        '</div>' +
        '<div id="pick-map" style="height:380px;border-radius:12px;overflow:hidden"></div>' +
        '<p class="small muted" style="margin-top:8px" data-pick-note>Tap the map to drop a pin, or search above.</p>',
      footer: '<button class="btn" data-close type="button">Cancel</button>' +
              '<button class="btn btn-primary" type="button" data-pick-use>Use this location</button>',
      onMount: function (modal, close) {
        const note = modal.querySelector('[data-pick-note]');
        const map = L.map(modal.querySelector('#pick-map'), { zoomControl: true }).setView(start, initial.lat != null ? 14 : 4);
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
          maxZoom: 19, attribution: '© OpenStreetMap'
        }).addTo(map);
        const marker = L.marker(start, { draggable: true }).addTo(map);

        const describe = function () {
          note.textContent = chosen.name
            ? chosen.name + ' · ' + chosen.lat.toFixed(5) + ', ' + chosen.lng.toFixed(5)
            : 'Dropped pin · ' + chosen.lat.toFixed(5) + ', ' + chosen.lng.toFixed(5);
        };
        describe();

        const setPoint = function (lat, lng, name) {
          chosen = { lat: lat, lng: lng, name: name || '' };
          marker.setLatLng([lat, lng]);
          map.setView([lat, lng], Math.max(map.getZoom(), 13));
          describe();
        };
        map.on('click', function (e) { setPoint(e.latlng.lat, e.latlng.lng, ''); });
        marker.on('dragend', function () { const p = marker.getLatLng(); setPoint(p.lat, p.lng, chosen.name); });

        const search = async function () {
          const q = (modal.querySelector('#pick-search').value || '').trim();
          if (!q) return;
          note.textContent = 'Searching…';
          try {
            const res = await fetch('https://geocoding-api.open-meteo.com/v1/search?count=1&language=en&format=json&name=' + encodeURIComponent(q));
            const data = await res.json();
            const hit = (data.results || [])[0];
            if (!hit) { note.textContent = 'No match for “' + q + '”. Drop the pin yourself.'; return; }
            setPoint(hit.latitude, hit.longitude, [hit.name, hit.admin1, hit.country].filter(Boolean).join(', '));
          } catch (e) {
            note.textContent = 'Search needs an internet connection — drop the pin manually.';
          }
        };
        modal.querySelector('[data-pick-search]').addEventListener('click', search);
        modal.querySelector('#pick-search').addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); search(); } });
        modal.querySelector('[data-pick-loc]').addEventListener('click', async function () {
          const btn = this; btn.disabled = true;
          try {
            const pos = await APP.currentPosition();
            setPoint(pos.lat, pos.lng, '');
            note.textContent = 'Your location · ' + pos.lat.toFixed(5) + ', ' + pos.lng.toFixed(5);
          } catch (e) { note.textContent = e.message; }
          btn.disabled = false;
        });
        modal.querySelector('[data-pick-use]').addEventListener('click', function () {
          close();
          onDone(chosen);
        });
        setTimeout(function () { map.invalidateSize(); }, 120);
      }
    });
  };

  /* ---------------------------------------------------- form field type: place */
  APP.placeFieldHTML = function (id, value, lat, lng, placeholder) {
    const has = lat !== '' && lat != null && lng !== '' && lng != null;
    return '<div class="place-field" data-place>' +
      '<div class="row" style="gap:6px">' +
        '<input type="text" id="' + id + '" value="' + U.attr(value || '') + '" placeholder="' +
          U.attr(placeholder || 'Search a place, or use the map') + '" autocomplete="off" data-placename style="flex:1 1 160px">' +
        '<button class="btn btn-sm" type="button" data-loc title="Use my current location">' + APP.ico('pin') + '</button>' +
        '<button class="btn btn-sm" type="button" data-map title="Pick on a map">' + APP.ico('globe') + '</button>' +
      '</div>' +
      '<input type="hidden" data-placelat value="' + U.attr(lat == null ? '' : lat) + '">' +
      '<input type="hidden" data-placelng value="' + U.attr(lng == null ? '' : lng) + '">' +
      '<span class="tiny muted" data-placecoords>' + (has
        ? '📍 ' + Number(lat).toFixed(5) + ', ' + Number(lng).toFixed(5)
        : 'No coordinates yet — use the map or your location.') + '</span>' +
      '<div class="place-suggest" hidden></div>' +
    '</div>';
  };
})();
