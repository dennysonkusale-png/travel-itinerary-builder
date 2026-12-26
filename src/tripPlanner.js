/* =====================================================================
   Trip planner — turn "3 days in Goa" into a ready itinerary.
   Uses the traveller's own past visits first, then a built-in library of
   Indian destinations. No network, no API key: it works offline.
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;

  /* Rough costs are per person, in rupees; they are estimates and are labelled as such. */
  const LIB = {
    goa: { name: 'Goa', city: 'Panaji', state: 'Goa', country: 'India', lat: 15.4989, lng: 73.8278, budget: 18000, perDay: 3500, spots: [
      ['Basilica of Bom Jesus', 'attraction', 0, '1.5 h', 'Old Goa — baroque church, a UNESCO site. Dress modestly.', 15.5009, 73.9116],
      ['Fort Aguada', 'attraction', 50, '1.5 h', 'Portuguese fort over the Arabian Sea; go for sunset.', 15.4926, 73.7733],
      ['Baga Beach', 'beach', 0, '2 h', 'Water sports and shacks; busiest after 4 pm.', 15.5553, 73.7517],
      ['Anjuna flea market', 'shopping', 0, '2 h', 'Wednesday market — boho clothes, jewellery, snacks.', 15.5736, 73.7400],
      ['Dudhsagar Falls', 'adventure', 400, 'Half day', 'Jeep from Kulem; book the jeep seat early in the morning.', 15.3144, 74.3144],
      ['Spice plantation tour', 'attraction', 500, '2 h', 'Guided walk plus a traditional lunch.', 15.4412, 74.0600],
      ['Calangute Beach', 'beach', 0, '2 h', 'Long beach, plenty of cafés and sunbeds.', 15.5439, 73.7553],
      ['Chapora Fort', 'attraction', 0, '1 h', 'Sunset viewpoint over Vagator.', 15.6061, 73.7361]
    ]},
    jaipur: { name: 'Jaipur', city: 'Jaipur', state: 'Rajasthan', country: 'India', lat: 26.9124, lng: 75.7873, budget: 20000, perDay: 4000, spots: [
      ['Amber Fort', 'attraction', 500, '3 h', 'Go at opening — the mirror palace and Sheesh Mahal get crowded by 10 am.', 26.9855, 75.8513],
      ['Hawa Mahal', 'attraction', 200, '1 h', 'Photograph from the café opposite for the full façade.', 26.9239, 75.8267],
      ['City Palace', 'attraction', 700, '2 h', 'Royal apartments, courtyards and a textile gallery.', 26.9258, 75.8237],
      ['Jantar Mantar', 'attraction', 200, '1 h', '18th-century astronomy instruments, next to City Palace.', 26.9247, 75.8246],
      ['Nahargarh Fort', 'attraction', 200, '2 h', 'The terrace for sunset over the whole city.', 26.9373, 75.8150],
      ['Jal Mahal', 'attraction', 0, '30 min', 'Palace in the lake — a photo stop on the way to Amber.', 26.9538, 75.8466],
      ['Albert Hall Museum', 'museum', 150, '1.5 h', 'Evening lighting on the building is lovely.', 26.9116, 75.8195],
      ['Bapu Bazaar', 'shopping', 0, '1.5 h', 'Block prints, juttis and lac bangles; bargain politely.', 26.9161, 75.8158]
    ]},
    agra: { name: 'Agra', city: 'Agra', state: 'Uttar Pradesh', country: 'India', lat: 27.1767, lng: 78.0081, budget: 15000, perDay: 3000, spots: [
      ['Taj Mahal', 'attraction', 1100, '3 h', 'Sunrise entry from the east gate; closed on Fridays.', 27.1751, 78.0421],
      ['Agra Fort', 'attraction', 650, '2 h', 'Mughal fort with a view back to the Taj.', 27.1795, 78.0211],
      ['Mehtab Bagh', 'park', 300, '1 h', 'Garden across the river for a sunset view of the Taj.', 27.1797, 78.0373],
      ['Itmad-ud-Daulah', 'attraction', 310, '1 h', 'The "baby Taj" — quieter and beautifully carved.', 27.1930, 78.0300],
      ['Fatehpur Sikri', 'attraction', 610, 'Half day', '40 km away; a Mughal capital in red sandstone.', 27.0945, 77.6679],
      ['Kinari Bazaar', 'shopping', 0, '1.5 h', 'Old market near the fort for marble and leather.', 27.1787, 78.0183]
    ]},
    delhi: { name: 'Delhi', city: 'New Delhi', state: 'Delhi', country: 'India', lat: 28.6139, lng: 77.2090, budget: 16000, perDay: 3200, spots: [
      ['India Gate', 'attraction', 0, '1 h', 'Evening walk along Kartavya Path.', 28.6129, 77.2295],
      ['Qutub Minar', 'attraction', 300, '1.5 h', '73 m tower and the iron pillar; best in morning light.', 28.5245, 77.1855],
      ['Humayun\u2019s Tomb', 'attraction', 550, '1.5 h', 'The garden tomb that inspired the Taj.', 28.5933, 77.2507],
      ['Red Fort', 'attraction', 650, '2 h', 'Lahori Gate, Diwan-i-Aam and the museum.', 28.6562, 77.2410],
      ['Lotus Temple', 'attraction', 0, '1 h', 'Silent prayer hall; closed on Mondays.', 28.5535, 77.2588],
      ['Chandni Chowk', 'shopping', 0, '2 h', 'Paranthe Wali Gali, spice lanes and the Spice Market.', 28.6506, 77.2303],
      ['Connaught Place', 'shopping', 0, '1.5 h', 'Colonial circle for cafés and shopping.', 28.6315, 77.2167]
    ]},
    mumbai: { name: 'Mumbai', city: 'Mumbai', state: 'Maharashtra', country: 'India', lat: 19.0760, lng: 72.8777, budget: 22000, perDay: 4500, spots: [
      ['Gateway of India', 'attraction', 0, '1 h', 'Start here and walk to Colaba Causeway.', 18.9220, 72.8347],
      ['Marine Drive', 'beach', 0, '1.5 h', 'The Queen\u2019s Necklace at sunset.', 18.9432, 72.8235],
      ['Elephanta Caves', 'attraction', 600, 'Half day', 'Ferry from Gateway of India; the boats stop by early afternoon.', 18.9633, 72.9315],
      ['Siddhivinayak Temple', 'religious', 0, '1 h', 'Tuesdays are busiest; mornings are calmer.', 19.0169, 72.8304],
      ['Juhu Beach', 'beach', 0, '1.5 h', 'Pav bhaji stalls and sunset.', 19.0989, 72.8264],
      ['Chhatrapati Shivaji Terminus', 'attraction', 0, '45 min', 'Victorian Gothic railway station, a UNESCO site.', 18.9402, 72.8355],
      ['Colaba Causeway', 'shopping', 0, '1.5 h', 'Street shopping for clothes, jewellery and souvenirs.', 18.9217, 72.8317]
    ]},
    udaipur: { name: 'Udaipur', city: 'Udaipur', state: 'Rajasthan', country: 'India', lat: 24.5854, lng: 73.7125, budget: 20000, perDay: 4200, spots: [
      ['City Palace', 'attraction', 400, '2.5 h', 'Palace complex over the lake; the view from the top is the highlight.', 24.5764, 73.6836],
      ['Lake Pichola boat ride', 'adventure', 700, '1 h', 'Sunset boat to Jag Mandir island.', 24.5716, 73.6800],
      ['Jag Mandir', 'attraction', 0, '1 h', 'Island palace reached by boat.', 24.5672, 73.6767],
      ['Saheliyon ki Bari', 'park', 100, '1 h', 'Garden with fountains built for royal companions.', 24.6000, 73.6860],
      ['Fateh Sagar Lake', 'beach', 0, '1 h', 'Evening promenade and street food.', 24.6000, 73.6900],
      ['Bagore ki Haveli', 'entertainment', 250, '1.5 h', 'Evening folk dance and puppet show.', 24.5796, 73.6819],
      ['Jagdish Temple', 'religious', 0, '45 min', 'Indo-Aryan temple in the old city.', 24.5776, 73.6830]
    ]},
    varanasi: { name: 'Varanasi', city: 'Varanasi', state: 'Uttar Pradesh', country: 'India', lat: 25.3176, lng: 82.9739, budget: 14000, perDay: 2800, spots: [
      ['Kashi Vishwanath Temple', 'religious', 0, '1.5 h', 'Go early; phones are not allowed inside.', 25.3109, 83.0107],
      ['Dashashwamedh Ghat', 'religious', 0, '1 h', 'The main ghat — arrive before sunset for a front seat.', 25.3076, 83.0104],
      ['Ganga Aarti', 'religious', 0, '1 h', 'Evening fire ceremony at the ghats.', 25.3076, 83.0104],
      ['Sunrise boat ride', 'adventure', 300, '1 h', 'Wooden boat along the ghats at dawn.', 25.3060, 83.0100],
      ['Sarnath', 'religious', 200, '2 h', 'Where Buddha first taught; the stupa and museum.', 25.3750, 83.0250],
      ['Banaras Hindu University', 'attraction', 0, '1.5 h', 'Green campus and the Bharat Kala Bhavan museum.', 25.2674, 82.9913],
      ['Ramnagar Fort', 'attraction', 100, '1.5 h', 'Fort across the river with a museum of vintage cars.', 25.2884, 83.0270]
    ]},
    manali: { name: 'Manali', city: 'Manali', state: 'Himachal Pradesh', country: 'India', lat: 32.2432, lng: 77.1892, budget: 18000, perDay: 3800, spots: [
      ['Hadimba Temple', 'religious', 0, '1 h', 'Cedar forest temple; quiet in the morning.', 32.2426, 77.1813],
      ['Solang Valley', 'adventure', 1500, 'Half day', 'Paragliding and ropeway; book locally, check the weather.', 32.3140, 77.1560],
      ['Old Manali', 'restaurant', 0, '2 h', 'Cafés by the Manalsu river.', 32.2590, 77.1830],
      ['Vashisht hot springs', 'attraction', 0, '1 h', 'Natural hot water baths and a small temple.', 32.2640, 77.1890],
      ['Jogini Falls', 'adventure', 0, '3 h', 'Trek from Vashisht village.', 32.2700, 77.2000],
      ['Mall Road', 'shopping', 0, '1.5 h', 'Shawls, woollens and cafés.', 32.2396, 77.1887],
      ['Rohtang Pass', 'adventure', 500, 'Half day', 'Permit needed and it is closed in winter — check before going.', 32.3716, 77.1096]
    ]},
    shimla: { name: 'Shimla', city: 'Shimla', state: 'Himachal Pradesh', country: 'India', lat: 31.1048, lng: 77.1734, budget: 16000, perDay: 3400, spots: [
      ['Mall Road', 'shopping', 0, '2 h', 'The promenade — shops, cafés, toy train station.', 31.1040, 77.1730],
      ['The Ridge', 'attraction', 0, '1 h', 'Open square with mountain views.', 31.1053, 77.1723],
      ['Jakhoo Temple', 'religious', 0, '1.5 h', 'Hilltop temple with the giant Hanuman statue.', 31.1048, 77.1830],
      ['Kufri', 'adventure', 0, 'Half day', '30 min away; horse rides and the Himalayan park.', 31.0980, 77.2680],
      ['Christ Church', 'attraction', 0, '30 min', 'Neo-Gothic church on the Ridge.', 31.1046, 77.1730],
      ['Kalka–Shimla toy train', 'transport', 300, '2 h', 'Book a seat — the toy train is a UNESCO heritage line.', 31.1040, 77.1734],
      ['Viceregal Lodge', 'attraction', 100, '1.5 h', 'Colonial estate with guided tours.', 31.1030, 77.1500]
    ]},
    rishikesh: { name: 'Rishikesh', city: 'Rishikesh', state: 'Uttarakhand', country: 'India', lat: 30.0869, lng: 78.2676, budget: 14000, perDay: 2800, spots: [
      ['Laxman Jhula', 'attraction', 0, '1 h', 'Suspension bridge over the Ganga.', 30.1260, 78.3290],
      ['Ram Jhula', 'attraction', 0, '1 h', 'The quieter bridge, with ashrams around it.', 30.1180, 78.3090],
      ['Triveni Ghat', 'religious', 0, '1 h', 'Evening aarti at the river.', 30.1000, 78.2960],
      ['White-water rafting', 'adventure', 900, '3 h', 'Shivpuri to Rishikesh stretch; 16 km.', 30.1500, 78.3500],
      ['Beatles Ashram', 'attraction', 150, '1.5 h', 'Graffiti-covered meditation domes in the forest.', 30.1100, 78.3130],
      ['Parmarth Niketan', 'religious', 0, '1 h', 'Ashram with a serene evening aarti.', 30.1160, 78.3060]
    ]},
    munnar: { name: 'Munnar', city: 'Munnar', state: 'Kerala', country: 'India', lat: 10.0889, lng: 77.0595, budget: 18000, perDay: 3600, spots: [
      ['Eravikulam National Park', 'park', 400, 'Half day', 'Nilgiri tahr and tea slopes; book the slot online.', 10.1500, 77.0800],
      ['Tea gardens viewpoint', 'attraction', 0, '1 h', 'Endless green slopes — best light at 8–9 am.', 10.0889, 77.0595],
      ['Mattupetty Dam', 'attraction', 100, '1.5 h', 'Boat rides on the reservoir.', 10.1100, 77.1300],
      ['Top Station', 'attraction', 0, 'Half day', 'The highest viewpoint over the tea valleys.', 10.1200, 77.2400],
      ['Rose Garden', 'park', 100, '1 h', 'Colourful garden near the town.', 10.0800, 77.0500],
      ['Kochi Fort', 'attraction', 0, '2 h', 'Chinese fishing nets and the old Dutch quarter.', 9.9650, 76.2420]
    ]},
    ooty: { name: 'Ooty', city: 'Ooty', state: 'Tamil Nadu', country: 'India', lat: 11.4102, lng: 76.6950, budget: 15000, perDay: 3200, spots: [
      ['Ooty Botanical Gardens', 'park', 200, '1.5 h', 'Roses, orchids and a 20-million-year-old fossil tree.', 11.4130, 76.7060],
      ['Ooty Lake', 'beach', 100, '1.5 h', 'Boating in the afternoon.', 11.4064, 76.6932],
      ['Doddabetta', 'attraction', 0, '1.5 h', 'The highest peak in the Nilgiris.', 11.4010, 76.7370],
      ['Rose Garden', 'park', 100, '1 h', 'A steep, colourful terraced garden.', 11.4100, 76.7100],
      ['Nilgiri Mountain Railway', 'transport', 300, '2 h', 'Toy train to Coonoor — book early.', 11.4102, 76.6950],
      ['Tea factory tour', 'attraction', 100, '1 h', 'See tea processing and taste the local leaf.', 11.4300, 76.7300]
    ]},
    darjeeling: { name: 'Darjeeling', city: 'Darjeeling', state: 'West Bengal', country: 'India', lat: 27.0410, lng: 88.2663, budget: 17000, perDay: 3400, spots: [
      ['Tiger Hill', 'attraction', 200, 'Half day', 'Leave at 4 am for the sunrise over Kanchenjunga.', 27.0150, 88.2550],
      ['Batasia Loop', 'attraction', 100, '1 h', 'Spiral railway garden.', 27.0300, 88.2500],
      ['Peace Pagoda', 'religious', 0, '1 h', 'Japanese pagoda with mountain views.', 27.0400, 88.2600],
      ['Happy Valley Tea Estate', 'attraction', 100, '1.5 h', 'Guided walk through the tea bushes.', 27.0500, 88.2600],
      ['Mall Road', 'shopping', 0, '1.5 h', 'Tea shops, bakeries and woollens.', 27.0410, 88.2663],
      ['Darjeeling Himalayan Railway', 'transport', 800, '2 h', 'Steam joy ride to Ghum.', 27.0410, 88.2663]
    ]},
    leh: { name: 'Leh (Ladakh)', city: 'Leh', state: 'Ladakh', country: 'India', lat: 34.1526, lng: 77.5771, budget: 28000, perDay: 5500, spots: [
      ['Shanti Stupa', 'religious', 0, '1 h', 'Sunset over Leh from the stupa.', 34.1640, 77.5800],
      ['Leh Palace', 'attraction', 100, '1.5 h', 'Old royal palace above the town.', 34.1600, 77.5770],
      ['Khardung La', 'adventure', 0, 'Half day', 'One of the highest motorable passes — acclimatise first.', 34.2530, 77.4730],
      ['Pangong Lake', 'attraction', 0, 'Full day', 'Long drive from Leh — leave before dawn.', 33.8000, 78.4000],
      ['Nubra Valley', 'adventure', 0, 'Full day', 'Sand dunes and double-humped camels.', 34.6000, 77.5000],
      ['Magnetic Hill', 'attraction', 0, '1 h', 'Optical illusion on the Leh–Kargil road.', 34.1300, 77.5000]
    ]},
    nagpur: { name: 'Nagpur', city: 'Nagpur', state: 'Maharashtra', country: 'India', lat: 21.1458, lng: 79.0882, budget: 15000, perDay: 3000, spots: [
      ['Deekshabhoomi', 'religious', 0, '1.5 h', 'The great stupa — an important Ambedkarite pilgrimage site.', 21.1260, 79.0700],
      ['Futala Lake', 'park', 0, '1.5 h', 'Evening lakefront and street food.', 21.1470, 79.0370],
      ['Ambazari Lake', 'park', 0, '1 h', 'Garden and boating.', 21.1300, 79.0300],
      ['Sitabuldi Fort', 'attraction', 0, '1 h', 'Fort on a hill in the middle of the city.', 21.1450, 79.0820],
      ['Ramtek', 'religious', 0, 'Half day', '45 km — hilltop temple and a fort.', 21.3960, 79.3280],
      ['Pench Tiger Reserve', 'park', 1500, 'Full day', 'Safari at 6 am; book the gypsy and permit ahead.', 21.7000, 79.3500]
    ]},
    andaman: { name: 'Andaman', city: 'Port Blair', state: 'Andaman', country: 'India', lat: 11.6234, lng: 92.7265, budget: 32000, perDay: 6500, spots: [
      ['Cellular Jail', 'attraction', 300, '2 h', 'The national memorial — take the evening light-and-sound show.', 11.6690, 92.7400],
      ['Radhanagar Beach', 'beach', 0, 'Half day', 'Havelock island — one of Asia\u2019s finest beaches.', 12.0000, 92.9800],
      ['Elephant Beach', 'beach', 0, 'Half day', 'Snorkelling and a short boat ride.', 12.0200, 92.9900],
      ['Ross Island', 'attraction', 400, 'Half day', 'Ruins of the British settlement and deer.', 11.6800, 92.7600],
      ['Neil Island', 'beach', 0, 'Half day', 'Natural coral bridge and quiet beaches.', 11.8300, 93.0500],
      ['Scuba diving session', 'adventure', 3500, '3 h', 'Try a beginner dive at Havelock.', 12.0000, 92.9800]
    ]}
  };

  /* Aliases so a place people type lands on the right entry. */
  const ALIAS = {
    'new delhi': 'delhi', 'panaji': 'goa', 'north goa': 'goa', 'south goa': 'goa', 'calangute': 'goa', 'baga': 'goa',
    'kochi': 'munnar', 'cochin': 'munnar', 'alleppey': 'munnar', 'ooty': 'ooty', 'udaipur': 'udaipur', 'jodhpur': 'jaipur',
    'port blair': 'andaman', 'havelock': 'andaman', 'leh': 'leh', 'ladakh': 'leh', 'shimla': 'shimla', 'kullu': 'manali',
    'banaras': 'varanasi', 'benares': 'varanasi', 'kashi': 'varanasi'
  };

  APP.DEST_LIB = LIB;

  /** Find a library entry for what the person typed. */
  APP.findDestination = function (text) {
    const q = String(text || '').toLowerCase().replace(/[^a-z\s]/g, ' ').replace(/\s+/g, ' ').trim();
    if (!q) return null;
    if (ALIAS[q] && LIB[ALIAS[q]]) return Object.assign({ key: ALIAS[q] }, LIB[ALIAS[q]]);
    for (const key of Object.keys(LIB)) {
      if (q === key || q.indexOf(key) !== -1 || key.indexOf(q) !== -1) return Object.assign({ key: key }, LIB[key]);
    }
    for (const a of Object.keys(ALIAS)) {
      if (q.indexOf(a) !== -1 && LIB[ALIAS[a]]) return Object.assign({ key: ALIAS[a] }, LIB[ALIAS[a]]);
    }
    return null;
  };

  /** A trip the person already took to this place, as a template. */
  APP.pastVisitFor = function (placeText) {
    const dest = APP.findDestination(placeText);
    const needle = String(placeText || '').toLowerCase().trim();
    const trips = (APP.trips || []).filter(function (t) {
      if (!t || !(t.days || []).length) return false;
      const hay = [t.title, t.city, t.region, t.country, t.description].filter(Boolean).join(' ').toLowerCase();
      if (dest && (hay.indexOf(dest.key) !== -1 || hay.indexOf(dest.name.toLowerCase()) !== -1)) return true;
      return needle.length > 2 && hay.indexOf(needle) !== -1;
    });
    if (!trips.length) return null;
    trips.sort(function (a, b) { return (b.departDate || '') < (a.departDate || '') ? -1 : 1; });
    return trips[0];
  };

  function isoAdd(iso, days) {
    const d = new Date(iso + 'T00:00:00');
    d.setDate(d.getDate() + days);
    return d.toISOString().slice(0, 10);
  }

  const SLOTS = ['09:30', '13:00', '17:30'];

  /** Build (and save) a trip from the library. */
  APP.buildItinerary = async function (opts) {
    opts = opts || {};
    const dest = opts.dest || APP.findDestination(opts.place);
    if (!dest) throw new Error('I do not know that destination yet — try a state capital or a city like Goa, Jaipur, Manali, Udaipur, Varanasi, Rishikesh, Mumbai, Delhi, Agra, Ooty, Darjeeling, Leh, Andaman, Nagpur.');
    const days = Math.max(1, Math.min(14, Number(opts.days) || 3));
    const start = opts.startDate || U.todayISO();
    const t = APP.emptyTrip({
      title: dest.name + ' Trip',
      city: dest.city, region: dest.state, country: dest.country,
      departDate: start, returnDate: isoAdd(start, days - 1),
      currency: APP.prefs.currency || 'INR'
    });
    t.budget = Math.round((dest.budget || 15000) * Math.max(1, days / 3));
    t.dailyBudget = dest.perDay || Math.round(t.budget / days);
    t.destinations = [{ id: U.uid('dst'), name: dest.name, country: dest.country, region: dest.state, lat: dest.lat, lng: dest.lng, notes: 'Added by the trip planner.' }];
    APP.syncDays(t);

    const spots = dest.spots.slice();
    let cursor = 0;
    for (let i = 0; i < t.days.length; i++) {
      const day = t.days[i];
      const last = i === t.days.length - 1;
      const count = days === 1 ? Math.min(3, spots.length) : (i === 0 ? 2 : (last ? 1 : 3));
      day.title = i === 0 ? 'Arrive in ' + dest.name : (last ? 'Last day' : 'Day ' + (i + 1) + ' in ' + dest.name);
      day.location = dest.name;
      day.activities = [];
      if (i === 0) {
        day.activities.push({
          id: U.uid('act'), title: 'Arrive in ' + dest.name + ' and check in', category: 'transport',
          description: 'Travel and settle in — keep the first morning light.', duration: '2 h', location: dest.name,
          lat: dest.lat, lng: dest.lng, startDate: day.date, startTime: '11:00', endDate: day.date,
          estCost: 0, actCost: '', paymentStatus: 'Unpaid', done: false, fav: false, notes: ''
        });
      }
      for (let k = 0; k < count && cursor < spots.length; k++, cursor++) {
        const sp = spots[cursor];
        day.activities.push({
          id: U.uid('act'), title: sp[0], category: sp[1], description: sp[4], duration: sp[3],
          location: dest.name, lat: sp[5], lng: sp[6], startDate: day.date,
          startTime: SLOTS[Math.min(k + (i === 0 ? 1 : 0), 2)], endDate: day.date,
          estCost: sp[2] || '', actCost: '', paymentStatus: 'Unpaid', done: false, fav: false, notes: ''
        });
      }
      if (last) {
        day.activities.push({
          id: U.uid('act'), title: 'Check out and travel home', category: 'transport',
          description: 'Keep a buffer for the journey.', duration: '2 h', location: dest.name,
          startDate: day.date, startTime: '16:00', endDate: day.date, estCost: 0, actCost: '',
          paymentStatus: 'Unpaid', done: false, fav: false, notes: ''
        });
      }
      if (APP.sortDay) APP.sortDay(day, false);
    }
    if (APP.suggestPacking) APP.suggestPacking(t, dest);
    await APP.saveTrip(t);
    return t;
  };

  /** Reuse an earlier trip to the same place, shifted to the new dates. */
  APP.buildFromPastVisit = async function (opts) {
    opts = opts || {};
    const src = opts.source || APP.pastVisitFor(opts.place);
    if (!src) throw new Error('I could not find an earlier trip to use as a template.');
    const days = Math.max(1, Math.min(14, Number(opts.days) || (src.days || []).length || 3));
    const start = opts.startDate || U.todayISO();
    const t = APP.emptyTrip({
      title: (src.title || 'Trip') + ' (again)',
      city: src.city, region: src.region, country: src.country,
      departDate: start, returnDate: isoAdd(start, days - 1), currency: src.currency || 'INR'
    });
    t.budget = src.budget; t.dailyBudget = src.dailyBudget;
    t.destinations = U.clone(src.destinations || []);
    const srcDays = (src.days || []).slice(0, days);
    t.days = srcDays.map(function (d, i) {
      return {
        id: U.uid('day'), date: isoAdd(start, i), title: d.title || '', location: d.location || src.city || '',
        photo: '', notes: d.notes || '',
        activities: (d.activities || []).map(function (a) {
          const c = Object.assign({}, a, { id: U.uid('act'), startDate: isoAdd(start, i), endDate: isoAdd(start, i),
            done: false, actCost: '', photo: '', photos: [], attachments: [] });
          delete c.reminder;
          return c;
        })
      };
    });
    while (t.days.length < days) {
      const i = t.days.length;
      t.days.push({ id: U.uid('day'), date: isoAdd(start, i), title: '', location: src.city || '', photo: '', notes: '', activities: [] });
    }
    t.packing = U.clone(src.packing || []).map(function (p) { return Object.assign({}, p, { id: U.uid('pack'), packed: false }); });
    await APP.saveTrip(t);
    return t;
  };

  /** A few packing items that suit the destination. */
  APP.suggestPacking = function (trip, dest) {
    const key = (dest && dest.key) || '';
    const base = [
      ['Clothing', 'T-shirts', 3], ['Clothing', 'Underwear', 3], ['Footwear', 'Walking shoes', 1],
      ['Toiletries', 'Toothbrush & paste', 1], ['Electronics', 'Phone charger', 1], ['Travel documents', 'ID / passport', 1],
      ['Medicines', 'Basic first-aid', 1]
    ];
    const extra = {
      manali: [['Clothing', 'Woollen jacket', 1], ['Clothing', 'Thermals', 1], ['Personal accessories', 'Beanie & gloves', 1]],
      shimla: [['Clothing', 'Woollen jacket', 1], ['Clothing', 'Thermals', 1], ['Personal accessories', 'Beanie & gloves', 1]],
      leh: [['Clothing', 'Heavy jacket', 1], ['Clothing', 'Thermals', 2], ['Medicines', 'Altitude sickness tablets', 1]],
      goa: [['Clothing', 'Swimwear', 2], ['Toiletries', 'Sunscreen SPF 50', 1], ['Personal accessories', 'Sun hat', 1]],
      andaman: [['Clothing', 'Swimwear', 2], ['Toiletries', 'Sunscreen SPF 50', 1], ['Personal accessories', 'Dry bag for the ferry', 1]],
      ooty: [['Clothing', 'Light sweater', 1], ['Personal accessories', 'Umbrella', 1]],
      munnar: [['Clothing', 'Light sweater', 1], ['Personal accessories', 'Umbrella', 1], ['Toiletries', 'Mosquito repellent', 1]],
      darjeeling: [['Clothing', 'Warm jacket', 1], ['Personal accessories', 'Umbrella', 1]],
      rishikesh: [['Clothing', 'Quick-dry clothes', 2], ['Personal accessories', 'Dry bag', 1]],
      varanasi: [['Clothing', 'Traditional wear', 1], ['Footwear', 'Slip-on shoes (temples)', 1]],
      jaipur: [['Clothing', 'Light cotton clothes', 3], ['Personal accessories', 'Sun hat', 1], ['Toiletries', 'Sunscreen', 1]],
      udaipur: [['Clothing', 'Light cotton clothes', 3], ['Personal accessories', 'Sun hat', 1]]
    }[key] || [];
    const items = base.concat(extra);
    trip.packing = (trip.packing || []).concat(items.map(function (x) {
      return { id: U.uid('pack'), category: x[0], name: x[1], qty: x[2], packed: false, notes: '' };
    }));
    return trip.packing;
  };

  APP.plannerPlaces = function () { return Object.keys(LIB).map(function (k) { return LIB[k].name; }); };
})();
