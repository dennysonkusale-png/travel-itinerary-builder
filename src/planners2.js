/* =====================================================================
   Planners: food, shopping, packing, documents, notes, gallery, budget
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  const PALETTE = ['#0f6fb8', '#0f9e93', '#f2a33c', '#8e6cc9', '#e2622b', '#4a6fa5',
    '#2f7d4f', '#c94f7c', '#7a8fa6', '#b8892b', '#3a9ee5', '#7a7bd1'];

  /* -------------------------------------------------------------- food */
  APP.views.food = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = (t.meals || []).slice().sort(function (a, b) { return (a.date || '') + (a.time || '') < (b.date || '') + (b.time || '') ? -1 : 1; });
    const spent = list.reduce(function (s, m) { return s + U.num(m.actCost || m.estCost); }, 0);
    let html = APP.tripHeader(t);
    html += APP.sectionHead('Food & dining', list.length + ' meal(s) planned · ' + U.money(spent, t.currency) + ' estimated',
      '<button class="btn" data-act="edit-dietary">Dietary notes</button>' +
      '<button class="btn btn-primary" data-act="new-meal">' + APP.ico('plus') + ' Add meal</button>');

    const diet = t.dietary || {};
    if (diet.preferences || diet.allergies || diet.notes) {
      html += '<div class="banner ' + (diet.allergies ? 'warn' : '') + '" style="margin-bottom:14px">' + APP.ico('info') +
        '<div><strong>Dietary notes</strong><br>' +
        (diet.preferences ? 'Preferences: ' + U.esc(diet.preferences) + '<br>' : '') +
        (diet.allergies ? 'Allergies: ' + U.esc(diet.allergies) + '<br>' : '') +
        (diet.notes ? U.esc(diet.notes) : '') + '</div></div>';
    }

    if (!list.length) {
      html += APP.emptyState('food', 'No meals planned', 'Plan breakfast, lunch, dinner and those must-try local dishes — with times, costs and reservation details.', 'new-meal', 'Add a meal');
    } else {
      const groups = {};
      list.forEach(function (m) { (groups[m.date || 'No date'] = groups[m.date || 'No date'] || []).push(m); });
      html += Object.keys(groups).map(function (date) {
        return '<div class="card" style="margin-bottom:14px"><div class="card-head"><h2>' + U.esc(date === 'No date' ? 'No date set' : U.fmtDate(date)) + '</h2>' +
          '<span class="chip">' + groups[date].length + ' meal(s)</span></div><div class="item-list">' +
          groups[date].map(function (m) {
            const mm = APP.mealMeta(m.meal);
            return '<div class="item' + (m.done ? ' done' : '') + '"><span class="ico">' + APP.ico('food') + '</span>' +
              '<span class="body"><strong>' + (m.fav ? '★ ' : '') + U.esc(m.place || mm.l) + '</strong>' +
              '<span class="meta"><span class="chip" style="font-size:.66rem">' + mm.l + '</span>' +
              (m.time ? '<span>' + U.esc(U.fmtTime(m.time)) + '</span>' : '') +
              (m.cuisine ? '<span>' + U.esc(m.cuisine) + '</span>' : '') +
              (m.location ? '<span>' + U.esc(m.location) + '</span>' : '') +
              (U.num(m.actCost || m.estCost) ? '<span>' + U.money(U.num(m.actCost || m.estCost), t.currency) + '</span>' : '') +
              (m.people ? '<span>' + U.esc(m.people) + ' people</span>' : '') +
              (m.reservation ? '<span>Res: ' + U.esc(m.reservation) + '</span>' : '') +
              (m.done ? '<span class="chip ok">Done</span>' : '') + '</span>' +
              (m.instructions ? '<div class="tiny muted">' + U.esc(m.instructions) + '</div>' : '') + '</span>' +
              APP.itemActions('meal', m.id,
                '<button class="icon-btn' + (m.done ? ' on' : '') + '" data-act="done-meal" data-id="' + U.attr(m.id) + '" title="Mark completed">' + APP.ico('check') + '</button>' +
                '<button class="icon-btn' + (m.fav ? ' on' : '') + '" data-act="fav-meal" data-id="' + U.attr(m.id) + '" title="Favourite">' + APP.ico('star') + '</button>' +
                (m.website ? '<a class="icon-btn" href="' + U.attr(m.website) + '" target="_blank" rel="noopener" title="Menu / website">' + APP.ico('globe') + '</a>' : '')) +
              '</div>';
          }).join('') + '</div></div>';
      }).join('');
    }

    // must-try dishes
    const dishes = t.dishes || [];
    html += '<div class="card"><div class="card-head"><h2>Must-try local dishes</h2><span class="spacer"></span>' +
      '<button class="btn btn-sm" data-act="new-dish">' + APP.ico('plus') + ' Add dish</button></div>';
    if (!dishes.length) html += '<p class="small muted">Nothing on the list yet. Add a dish you want to try and where to find it.</p>';
    else html += '<div class="item-list">' + dishes.map(function (d) {
      return '<div class="item' + (d.tried ? ' done' : '') + '"><span class="ico">' + APP.ico('food') + '</span><span class="body"><strong>' + U.esc(d.name) + '</strong>' +
        '<span class="meta">' + (d.place ? '<span>' + U.esc(d.place) + '</span>' : '') + (d.tried ? '<span class="chip ok">Tried</span>' : '') + '</span></span>' +
        '<span class="end"><button class="icon-btn' + (d.tried ? ' on' : '') + '" data-act="tried-dish" data-id="' + U.attr(d.id) + '" title="Mark tried">' + APP.ico('check') + '</button>' +
        '<button class="icon-btn" data-act="del-dish" data-id="' + U.attr(d.id) + '" title="Delete">' + APP.ico('trash') + '</button></span></div>';
    }).join('') + '</div>';
    html += '</div>';
    return html;
  };

  APP.mealForm = function (id, preset) {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.meals || (t.meals = []);
    const m = id ? list.find(function (x) { return x.id === id; }) : null;
    const v = m || Object.assign({
      id: U.uid('meal'), meal: 'lunch', place: '', location: '', address: '', date: t.departDate || '', time: '',
      cuisine: '', estCost: '', actCost: '', people: (t.travellers || []).length || 2, reservation: '', contact: '',
      website: '', photo: '', instructions: '', done: false, fav: false
    }, preset || {});
    APP.openForm({
      title: m ? 'Edit meal' : 'Add meal',
      size: 'wide',
      submitLabel: m ? 'Save' : 'Add meal',
      fields: [
        { k: 'meal', label: 'Meal category', type: 'select', options: APP.MEALS.map(function (x) { return { v: x.v, l: x.e + ' ' + x.l }; }) },
        { k: 'place', label: 'Restaurant / food outlet', required: true, placeholder: 'Ta Karamanlidika' },
        { k: 'cuisine', label: 'Cuisine type', placeholder: 'Greek, mezze' },
        { k: 'location', label: 'Area / location' },
        { k: 'address', label: 'Address', span: 2 },
        { k: 'date', label: 'Date', type: 'date' },
        { k: 'time', label: 'Time', type: 'time' },
        { k: 'people', label: 'Number of people', type: 'number', min: 1 },
        { k: 'estCost', label: 'Estimated cost', type: 'number', min: 0 },
        { k: 'actCost', label: 'Actual cost', type: 'number', min: 0 },
        { k: 'reservation', label: 'Reservation details', placeholder: 'Table for 4, 8pm' },
        { k: 'contact', label: 'Contact number', type: 'tel' },
        { k: 'website', label: 'Website / menu link', type: 'url' },
        { k: 'photo', label: 'Photograph', type: 'image', span: 2 },
        { k: 'instructions', label: 'Special instructions', type: 'textarea', span: 2, placeholder: 'Jain food, no onion, window seat…' },
        { k: 'done', label: 'Completed', type: 'checkbox', checkLabel: 'This meal is done' },
        { k: 'fav', label: 'Favourite', type: 'checkbox', checkLabel: 'Favourite restaurant' }
      ],
      values: v,
      onSubmit: function (vals) {
        const target = m || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        target.estCost = vals.estCost === '' ? '' : U.num(vals.estCost);
        target.actCost = vals.actCost === '' ? '' : U.num(vals.actCost);
        if (!m) list.push(target);
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(m ? 'Meal updated.' : 'Meal added.', 'ok'); });
      }
    });
  };
  APP.actions['new-meal'] = function () { APP.mealForm(null); };
  APP.actions['edit-meal'] = function (el) { APP.mealForm(el.dataset.id); };
  APP.actions['dup-meal'] = function (el) { APP.dupItem('meals', el.dataset.id, 'Meal'); };
  APP.actions['del-meal'] = function (el) {
    const t = APP.activeTrip();
    const m = (t.meals || []).find(function (x) { return x.id === el.dataset.id; });
    APP.delItem('meals', el.dataset.id, m ? m.place : '', 'meal');
  };
  APP.actions['done-meal'] = function (el) {
    const t = APP.activeTrip();
    const m = (t.meals || []).find(function (x) { return x.id === el.dataset.id; });
    if (!m) return;
    m.done = !m.done;
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };
  APP.actions['fav-meal'] = function (el) {
    const t = APP.activeTrip();
    const m = (t.meals || []).find(function (x) { return x.id === el.dataset.id; });
    if (!m) return;
    m.fav = !m.fav;
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };
  APP.actions['edit-dietary'] = function () {
    const t = APP.activeTrip();
    const d = t.dietary || {};
    APP.openForm({
      title: 'Dietary preferences',
      fields: [
        { k: 'preferences', label: 'Dietary preferences', placeholder: 'Vegetarian, Jain, halal…', span: 2 },
        { k: 'allergies', label: 'Food allergies', placeholder: 'Peanuts, shellfish…', span: 2 },
        { k: 'notes', label: 'Other notes', type: 'textarea', span: 2 }
      ],
      values: { preferences: d.preferences || '', allergies: d.allergies || '', notes: d.notes || '' },
      onSubmit: function (v) {
        t.dietary = v;
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Dietary notes saved.', 'ok'); });
      }
    });
  };
  APP.actions['new-dish'] = function () {
    const t = APP.activeTrip();
    APP.openForm({
      title: 'Add must-try dish',
      fields: [
        { k: 'name', label: 'Dish name', required: true, span: 2 },
        { k: 'place', label: 'Where to try it', span: 2 }
      ],
      values: {},
      onSubmit: function (v) {
        t.dishes = t.dishes || [];
        t.dishes.push({ id: U.uid('dish'), name: v.name, place: v.place, tried: false });
        return APP.saveTrip(t).then(function () { APP.renderView(); });
      }
    });
  };
  APP.actions['tried-dish'] = function (el) {
    const t = APP.activeTrip();
    const d = (t.dishes || []).find(function (x) { return x.id === el.dataset.id; });
    if (!d) return;
    d.tried = !d.tried;
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };
  APP.actions['del-dish'] = function (el) {
    const t = APP.activeTrip();
    t.dishes = (t.dishes || []).filter(function (x) { return x.id !== el.dataset.id; });
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };

  /* -------------------------------------------------------------- shopping */
  APP.views.shopping = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.shopping || [];
    const est = list.reduce(function (s, x) { return s + U.num(x.estPrice) * (U.num(x.qty) || 1); }, 0);
    const spent = list.filter(function (x) { return x.status === 'Purchased'; })
      .reduce(function (s, x) { return s + U.num(x.actPrice || x.estPrice) * (U.num(x.qty) || 1); }, 0);
    const got = list.filter(function (x) { return x.status === 'Purchased'; }).length;
    let html = APP.tripHeader(t);
    html += APP.sectionHead('Shopping & goodies', list.length + ' item(s) · ' + got + ' purchased',
      '<button class="btn" data-act="export-csv" data-kind="shopping">' + APP.ico('download') + ' CSV</button>' +
      '<button class="btn btn-primary" data-act="new-shopping">' + APP.ico('plus') + ' Add item</button>');
    html += '<div class="grid g3" style="margin-bottom:16px">' +
      APP.statCard('bag', 'Shopping budget', U.money(est, t.currency), '') +
      APP.statCard('wallet', 'Amount spent', U.money(spent, t.currency), 'ok') +
      APP.statCard('checkSquare', 'Items remaining', String(list.length - got), '') + '</div>';
    if (!list.length) return html + APP.emptyState('bag', 'No shopping items', 'List souvenirs, gifts and local specialities with prices, so nothing is forgotten.', 'new-shopping', 'Add an item');
    const groups = { 'To buy': [], 'Purchased': [], 'Gift': [] };
    list.forEach(function (x) { (groups[x.status] = groups[x.status] || []).push(x); });
    Object.keys(groups).forEach(function (g) {
      if (!groups[g].length) return;
      html += '<div class="card" style="margin-bottom:14px"><div class="card-head"><h2>' + U.esc(g) + '</h2><span class="chip">' + groups[g].length + '</span></div><div class="item-list">' +
        groups[g].map(function (x) {
          const pr = U.num(x.actPrice || x.estPrice) * (U.num(x.qty) || 1);
          return '<div class="item' + (x.status === 'Purchased' ? ' done' : '') + '">' +
            '<label class="checkline" style="padding:0 2px" title="Mark purchased"><input type="checkbox" data-act="toggle-shopping" data-id="' + U.attr(x.id) + '"' + (x.status === 'Purchased' ? ' checked' : '') + ' aria-label="Purchased"></label>' +
            (x.photo ? '<img class="thumb" src="' + U.attr(x.photo) + '" alt="">' : '<span class="ico">' + APP.ico('bag') + '</span>') +
            '<span class="body"><strong>' + U.esc(x.name) + (U.num(x.qty) > 1 ? ' × ' + U.esc(x.qty) : '') + '</strong>' +
            '<span class="meta">' + (x.shop ? '<span>' + U.esc(x.shop) + '</span>' : '') +
            (pr ? '<span>' + U.money(pr, t.currency) + '</span>' : '') +
            (x.priority ? '<span class="chip ' + (x.priority === 'High' ? 'warn' : '') + '">' + U.esc(x.priority) + '</span>' : '') +
            (x.buyer ? '<span>For ' + U.esc(x.buyer) + '</span>' : '') +
            (x.date ? '<span>' + U.esc(U.fmtShort(x.date)) + '</span>' : '') + '</span>' +
            (x.description ? '<div class="tiny muted">' + U.esc(x.description) + '</div>' : '') + '</span>' +
            APP.itemActions('shopping', x.id) +
            '</div>';
        }).join('') + '</div></div>';
    });
    return html;
  };

  APP.shoppingForm = function (id) {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.shopping || (t.shopping = []);
    const x = id ? list.find(function (i) { return i.id === id; }) : null;
    const v = x || { id: U.uid('shop'), name: '', photo: '', description: '', shop: '', qty: 1, estPrice: '', actPrice: '', date: '', buyer: '', priority: 'Medium', status: 'To buy' };
    APP.openForm({
      title: x ? 'Edit shopping item' : 'Add shopping item',
      submitLabel: x ? 'Save' : 'Add item',
      fields: [
        { k: 'name', label: 'Item name', required: true, span: 2 },
        { k: 'photo', label: 'Photograph', type: 'image', span: 2 },
        { k: 'description', label: 'Description', type: 'textarea', span: 2, rows: 2 },
        { k: 'shop', label: 'Shop / market' },
        { k: 'qty', label: 'Quantity', type: 'number', min: 1 },
        { k: 'estPrice', label: 'Estimated price (each)', type: 'number', min: 0 },
        { k: 'actPrice', label: 'Actual purchase price (each)', type: 'number', min: 0 },
        { k: 'date', label: 'Purchase date', type: 'date' },
        { k: 'buyer', label: 'Purchaser / for whom', placeholder: 'Gift for Meera' },
        { k: 'priority', label: 'Priority', type: 'select', options: APP.PRIORITIES.map(function (p) { return { v: p, l: p }; }) },
        { k: 'status', label: 'Status', type: 'select', options: ['To buy', 'Purchased', 'Gift'].map(function (s) { return { v: s, l: s }; }) }
      ],
      values: v,
      onSubmit: function (vals) {
        const target = x || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        target.estPrice = vals.estPrice === '' ? '' : U.num(vals.estPrice);
        target.actPrice = vals.actPrice === '' ? '' : U.num(vals.actPrice);
        target.qty = U.num(vals.qty) || 1;
        if (!x) list.push(target);
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(x ? 'Item updated.' : 'Item added.', 'ok'); });
      }
    });
  };
  APP.actions['new-shopping'] = function () { APP.shoppingForm(null); };
  APP.actions['edit-shopping'] = function (el) { APP.shoppingForm(el.dataset.id); };
  APP.actions['dup-shopping'] = function (el) { APP.dupItem('shopping', el.dataset.id, 'Item'); };
  APP.actions['del-shopping'] = function (el) {
    const t = APP.activeTrip();
    const x = (t.shopping || []).find(function (i) { return i.id === el.dataset.id; });
    APP.delItem('shopping', el.dataset.id, x ? x.name : '', 'shopping item');
  };
  APP.actions['toggle-shopping'] = function (el) {
    const t = APP.activeTrip();
    const x = (t.shopping || []).find(function (i) { return i.id === el.dataset.id; });
    if (!x) return;
    x.status = x.status === 'Purchased' ? 'To buy' : 'Purchased';
    if (x.status === 'Purchased' && !x.date) x.date = U.todayISO();
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };

  /* --------------------------------------------------------------- packing */
  const PACK_TEMPLATES = {
    'Weekend basics': [
      ['Clothing', 'T-shirts', 3], ['Clothing', 'Underwear', 3], ['Clothing', 'One light jacket', 1],
      ['Footwear', 'Walking shoes', 1], ['Toiletries', 'Toothbrush & paste', 1], ['Toiletries', 'Sunscreen', 1],
      ['Electronics', 'Phone', 1], ['Chargers', 'Phone charger', 1], ['Travel documents', 'ID / passport', 1],
      ['Medicines', 'Basic first-aid', 1]
    ],
    'Business trip': [
      ['Clothing', 'Formal shirt', 3], ['Clothing', 'Blazer', 1], ['Footwear', 'Formal shoes', 1],
      ['Electronics', 'Laptop', 1], ['Chargers', 'Laptop charger', 1], ['Electronics', 'Presentation clicker', 1],
      ['Travel documents', 'ID / passport', 1], ['Travel documents', 'Hotel confirmation', 1], ['Personal accessories', 'Visiting cards', 1]
    ],
    'International trip': [
      ['Travel documents', 'Passport', 1], ['Travel documents', 'Visa printout', 1],
      ['Travel documents', 'Travel insurance copy', 1], ['Travel documents', 'Passport-size photos', 4],
      ['Travel documents', 'Flight & hotel printouts', 1], ['Electronics', 'Universal power adapter', 1],
      ['Electronics', 'eSIM / local SIM', 1], ['Personal accessories', 'Forex card & some cash', 1],
      ['Personal accessories', 'Luggage tags', 2], ['Clothing', 'Layers for the flight', 1],
      ['Medicines', 'Prescription copies', 1], ['Toiletries', 'Small liquids in a clear pouch', 1]
    ],
    'Solo backpacking': [
      ['Clothing', 'Quick-dry clothes', 4], ['Clothing', 'Compact rain shell', 1], ['Footwear', 'Broken-in shoes', 1],
      ['Personal accessories', 'Packing cubes', 3], ['Personal accessories', 'Money belt', 1],
      ['Personal accessories', 'Padlocks', 2], ['Personal accessories', 'Quick-dry towel', 1],
      ['Toiletries', 'Laundry bag', 1], ['Electronics', 'Power bank', 1], ['Travel documents', 'Document copies (cloud + paper)', 1],
      ['Medicines', 'Personal first-aid kit', 1]
    ],
    'Family trip (with kids)': [
      ['Kids', "Children's clothes (2 per day)", 6], ['Kids', 'Diapers / pull-ups', 20], ['Kids', 'Wet wipes', 2],
      ['Kids', 'Favourite snacks', 5], ['Kids', 'Water bottles', 2], ['Kids', 'Small toys / activity books', 3],
      ['Kids', 'Stroller or carrier', 1], ['Kids', 'Spare set of clothes in the day bag', 2],
      ['Medicines', "Children's paracetamol & ORS", 1], ['Medicines', 'Thermometer', 1],
      ['Toiletries', 'Baby sunscreen', 1], ['Travel documents', "Kids' ID / birth certificate copies", 1],
      ['Clothing', 'Adults: comfortable layers', 3], ['Personal accessories', 'Extra cloth bags for spills', 2]
    ],
    'Travelling with parents': [
      ['Medicines', 'Regular medicines (full course + 3 days extra)', 1], ['Medicines', 'Prescription copies', 1],
      ['Medicines', 'BP / sugar monitor if used', 1], ['Medicines', 'Knee or ankle support', 1],
      ['Personal accessories', 'Reading glasses + spare pair', 1], ['Personal accessories', 'Walking stick (foldable)', 1],
      ['Personal accessories', 'Emergency contact card in the wallet', 1], ['Footwear', 'Cushioned walking shoes', 1],
      ['Clothing', 'Light shawl / stole', 2], ['Personal accessories', 'Thermos flask', 1],
      ['Travel documents', 'Insurance and hospital list', 1]
    ],
    'Temple / pilgrimage': [
      ['Devotional items', 'Pooja items pouch (kumkum, camphor, agarbatti)', 1],
      ['Devotional items', 'Prasad / offering box', 1], ['Devotional items', 'Small bell or diya if needed', 1],
      ['Clothing', 'Traditional wear (kurta / saree / dhoti)', 2], ['Clothing', 'Modest full-length clothes', 2],
      ['Clothing', 'Head covering / stole', 1], ['Clothing', 'Socks (for barefoot temples)', 2],
      ['Footwear', 'Slip-on footwear (easy to remove)', 1], ['Personal accessories', 'Cloth bag for shoes', 1],
      ['Personal accessories', 'Cash for offerings & donations', 1], ['Personal accessories', 'Water bottle', 1],
      ['Toiletries', 'Sanitiser & wet wipes', 1], ['Medicines', 'Basic first-aid', 1],
      ['Travel documents', 'ID proof for darshan booking', 1]
    ],
    'Wedding / family function': [
      ['Clothing', 'Outfit for the main function', 1], ['Clothing', 'Outfit for the reception / sangeet', 1],
      ['Clothing', 'Casual change of clothes', 2], ['Personal accessories', 'Jewellery / accessories pouch', 1],
      ['Personal accessories', 'Matching footwear (2 pairs)', 2], ['Personal accessories', 'Gift for the couple', 1],
      ['Personal accessories', 'Safety pins, spare buttons, sewing kit', 1], ['Toiletries', 'Makeup kit & remover', 1],
      ['Electronics', 'Steamer / travel iron', 1], ['Electronics', 'Power bank', 1],
      ['Personal accessories', 'Envelope with cash for shagun', 1]
    ],
    'Hill station / winter': [
      ['Clothing', 'Thermals (top & bottom)', 2], ['Clothing', 'Sweater / fleece', 2], ['Clothing', 'Windproof jacket', 1],
      ['Clothing', 'Woollen socks', 3], ['Personal accessories', 'Beanie & gloves', 1], ['Personal accessories', 'Muffler', 1],
      ['Footwear', 'Waterproof walking shoes', 1], ['Toiletries', 'Cold cream & lip balm', 1],
      ['Medicines', 'Cold & cough tablets', 1], ['Personal accessories', 'Hot water bag', 1],
      ['Electronics', 'Extra camera battery (cold drains it)', 1]
    ],
    'Monsoon / rainy trip': [
      ['Clothing', 'Quick-dry clothes', 3], ['Clothing', 'Light rain jacket / poncho', 1],
      ['Footwear', 'Waterproof sandals', 1], ['Footwear', 'Spare dry footwear', 1],
      ['Personal accessories', 'Compact umbrella', 1], ['Personal accessories', 'Waterproof bag cover', 1],
      ['Personal accessories', 'Dry bag for phone & documents', 1], ['Toiletries', 'Insect repellent', 1],
      ['Medicines', 'Anti-fungal powder & basic first-aid', 1], ['Clothing', 'Extra plastic bags for wet clothes', 3]
    ],
    'Road trip': [
      ['Travel documents', 'Driving licence & RC', 1], ['Travel documents', 'Insurance & PUC copy', 1],
      ['Car kit', 'Spare key', 1], ['Car kit', 'Tyre repair kit & jack', 1], ['Car kit', 'Jumper cables', 1],
      ['Car kit', 'Phone mount & car charger', 1], ['Personal accessories', 'Offline maps downloaded', 1],
      ['Personal accessories', 'Snacks & water for the car', 1], ['Personal accessories', 'Cooler bag', 1],
      ['Medicines', 'Motion sickness tablets', 1], ['Medicines', 'Basic first-aid', 1], ['Electronics', 'Power bank', 1]
    ],
    'Beach holiday': [
      ['Clothing', 'Swimwear', 2], ['Clothing', 'Shorts & vests', 3], ['Footwear', 'Flip-flops', 1],
      ['Toiletries', 'After-sun lotion', 1], ['Toiletries', 'Sunscreen SPF 50', 1], ['Personal accessories', 'Sun hat', 1],
      ['Personal accessories', 'Sunglasses', 1], ['Electronics', 'Waterproof pouch', 1], ['Travel documents', 'ID / passport', 1]
    ],
    'Trekking': [
      ['Adventure equipment', 'Trekking poles', 1], ['Adventure equipment', 'Head torch', 1],
      ['Clothing', 'Thermal layers', 2], ['Clothing', 'Rain jacket', 1], ['Footwear', 'Trekking boots', 1],
      ['Medicines', 'Blister plasters', 1], ['Medicines', 'Water purification tablets', 1], ['Toiletries', 'Wet wipes', 1],
      ['Clothing', 'Socks (wool)', 3], ['Adventure equipment', 'Reusable water bottle', 2],
      ['Medicines', 'ORS sachets', 3]
    ],
    'Camping & safari': [
      ['Adventure equipment', 'Tent & pegs (if not provided)', 1], ['Adventure equipment', 'Sleeping bag / mat', 1],
      ['Adventure equipment', 'Torch & spare batteries', 1], ['Clothing', 'Neutral-coloured clothes', 3],
      ['Clothing', 'Full-sleeve shirt & trousers for the evening', 2], ['Personal accessories', 'Binoculars', 1],
      ['Toiletries', 'Insect repellent', 1], ['Toiletries', 'Wet wipes & sanitiser', 1],
      ['Personal accessories', 'Reusable bottle & dry snacks', 1], ['Medicines', 'Basic first-aid', 1],
      ['Electronics', 'Power bank', 1]
    ]
  };

  // grouped for the picker so a long list stays readable
  const PACK_GROUPS = [
    ['Essentials', ['Weekend basics', 'Business trip', 'International trip', 'Solo backpacking']],
    ['Family & seniors', ['Family trip (with kids)', 'Travelling with parents']],
    ['Faith & culture', ['Temple / pilgrimage', 'Wedding / family function']],
    ['Outdoors & weather', ['Beach holiday', 'Trekking', 'Hill station / winter', 'Monsoon / rainy trip', 'Camping & safari', 'Road trip']]
  ];

  APP.views.packing = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.packing || [];
    const packed = list.filter(function (x) { return x.packed; }).length;
    const pct = list.length ? Math.round(packed / list.length * 100) : 0;
    let html = APP.tripHeader(t);
    html += APP.sectionHead('Packing checklist', packed + ' of ' + list.length + ' packed',
      '<button class="btn" data-act="pack-template">' + APP.ico('copy') + ' Use template</button>' +
      '<button class="btn btn-primary" data-act="new-packing">' + APP.ico('plus') + ' Add item</button>');
    html += '<div class="card" style="margin-bottom:14px"><div class="row" style="gap:10px">' +
      '<div style="flex:1"><div class="progress"><i style="width:' + pct + '%"></i></div></div>' +
      '<strong>' + pct + '%</strong></div>' +
      '<div class="row" style="gap:6px;margin-top:8px">' +
        '<button class="btn btn-sm" data-act="pack-all" data-val="1">Mark all packed</button>' +
        '<button class="btn btn-sm" data-act="pack-all" data-val="0">Unpack all</button>' +
        '<button class="btn btn-sm btn-danger" data-act="clear-packed">Remove packed items</button>' +
      '</div></div>';
    if (!list.length) return html + APP.emptyState('checkSquare', 'Your checklist is empty', 'Start from a template — weekend, beach, business or trekking — then adjust it.', 'pack-template', 'Use a template');
    const cats = {};
    list.forEach(function (x) { (cats[x.category || 'Custom'] = cats[x.category || 'Custom'] || []).push(x); });
    html += Object.keys(cats).map(function (c) {
      const done = cats[c].filter(function (x) { return x.packed; }).length;
      return '<div class="card" style="margin-bottom:12px"><div class="card-head"><h2>' + U.esc(c) + '</h2>' +
        '<span class="chip">' + done + '/' + cats[c].length + '</span></div><div class="item-list">' +
        cats[c].map(function (x) {
          return '<div class="item' + (x.packed ? ' done' : '') + '">' +
            '<label class="checkline" style="padding:0"><input type="checkbox" data-act="toggle-packing" data-id="' + U.attr(x.id) + '"' + (x.packed ? ' checked' : '') + ' aria-label="Packed"></label>' +
            '<span class="body"><strong>' + U.esc(x.name) + '</strong>' +
            '<span class="meta">' + (U.num(x.qty) > 1 ? '<span>Qty ' + U.esc(x.qty) + '</span>' : '') +
            (x.notes ? '<span>' + U.esc(x.notes) + '</span>' : '') + '</span></span>' +
            '<span class="end"><button class="icon-btn" data-act="edit-packing" data-id="' + U.attr(x.id) + '" title="Edit">' + APP.ico('edit') + '</button>' +
            '<button class="icon-btn" data-act="del-packing" data-id="' + U.attr(x.id) + '" title="Delete">' + APP.ico('trash') + '</button></span></div>';
        }).join('') + '</div></div>';
    }).join('');
    return html;
  };

  APP.packingForm = function (id) {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.packing || (t.packing = []);
    const x = id ? list.find(function (i) { return i.id === id; }) : null;
    const v = x || { id: U.uid('pack'), name: '', category: 'Clothing', qty: 1, packed: false, notes: '' };
    APP.openForm({
      title: x ? 'Edit item' : 'Add packing item',
      submitLabel: x ? 'Save' : 'Add item',
      fields: [
        { k: 'name', label: 'Item', required: true, span: 2 },
        { k: 'category', label: 'Category', type: 'select', options: APP.PACK_CATS.map(function (c) { return { v: c, l: c }; }) },
        { k: 'qty', label: 'Quantity', type: 'number', min: 1 },
        { k: 'notes', label: 'Notes', span: 2 },
        { k: 'packed', label: 'Packed', type: 'checkbox', checkLabel: 'Already packed' }
      ],
      values: v,
      onSubmit: function (vals) {
        const target = x || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        target.qty = U.num(vals.qty) || 1;
        if (!x) list.push(target);
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(x ? 'Item updated.' : 'Item added.', 'ok'); });
      }
    });
  };
  APP.actions['new-packing'] = function () { APP.packingForm(null); };
  APP.actions['edit-packing'] = function (el) { APP.packingForm(el.dataset.id); };
  APP.actions['del-packing'] = function (el) {
    const t = APP.activeTrip();
    const x = (t.packing || []).find(function (i) { return i.id === el.dataset.id; });
    APP.delItem('packing', el.dataset.id, x ? x.name : '', 'packing item');
  };
  APP.actions['toggle-packing'] = function (el) {
    const t = APP.activeTrip();
    const x = (t.packing || []).find(function (i) { return i.id === el.dataset.id; });
    if (!x) return;
    x.packed = !x.packed;
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };
  APP.actions['pack-all'] = function (el) {
    const t = APP.activeTrip();
    const val = el.dataset.val === '1';
    (t.packing || []).forEach(function (x) { x.packed = val; });
    APP.saveTrip(t).then(function () { APP.renderView(); });
  };
  APP.actions['clear-packed'] = function () {
    const t = APP.activeTrip();
    const before = (t.packing || []).slice();
    const packedCount = before.filter(function (x) { return x.packed; }).length;
    if (!packedCount) return APP.toast('No packed items to remove.');
    APP.confirm({ title: 'Remove packed items?', message: packedCount + ' packed item(s) will be removed from the checklist.', confirmLabel: 'Remove', danger: true })
      .then(function (ok) {
        if (!ok) return;
        t.packing = before.filter(function (x) { return !x.packed; });
        APP.saveTrip(t).then(function () {
          APP.renderView();
          APP.toastUndo('Packed items removed.', function () { t.packing = before; APP.saveTrip(t).then(function () { APP.renderView(); }); });
        });
      });
  };
  APP.actions['pack-template'] = function () {
    const t = APP.activeTrip();
    APP.openModal({
      title: 'Packing templates',
      size: 'narrow',
      body: '<p class="small muted">Add a ready-made list, then edit or delete any item.</p><div class="stack">' +
        PACK_GROUPS.map(function (g) {
          return '<div class="tpl-group">' +
            '<div class="tpl-group-title">' + U.esc(g[0]) + '</div>' +
            '<div class="tpl-grid">' + g[1].filter(function (k) { return PACK_TEMPLATES[k]; }).map(function (k) {
              return '<button class="btn" data-tpl="' + U.attr(k) + '" type="button" style="justify-content:space-between;text-align:left">' +
                '<span style="min-width:0;overflow:hidden;text-overflow:ellipsis">' + APP.ico('copy') + ' ' + U.esc(k) + '</span>' +
                '<span class="muted small" style="flex:none">' + PACK_TEMPLATES[k].length + '</span></button>';
            }).join('') + '</div></div>';
        }).join('') + '</div>',
      footer: '<button class="btn" data-close type="button">Cancel</button>',
      onMount: function (modal, close) {
        modal.querySelectorAll('[data-tpl]').forEach(function (b) {
          b.addEventListener('click', function () {
            const items = PACK_TEMPLATES[b.dataset.tpl];
            t.packing = t.packing || [];
            items.forEach(function (it) {
              t.packing.push({ id: U.uid('pack'), name: it[1], category: it[0], qty: it[2], packed: false, notes: '' });
            });
            close();
            APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(b.dataset.tpl + ' list added.', 'ok'); });
          });
        });
      }
    });
  };

  /* ------------------------------------------------------------- documents */
  APP.views.documents = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.documents || [];
    let html = APP.tripHeader(t);
    html += APP.sectionHead('Documents & attachments', list.length + ' file(s) stored in this browser',
      '<button class="btn btn-primary" data-act="new-document">' + APP.ico('upload') + ' Add document</button>');
    html += '<div class="banner warn" style="margin-bottom:14px">' + APP.ico('alert') +
      '<div><strong>Keep sensitive documents safe.</strong> Files are stored unencrypted inside this browser profile only — not uploaded anywhere, not shared, not encrypted. Avoid storing passport scans on a shared device, and export a backup you control.</div></div>';
    if (!list.length) return html + APP.emptyState('file', 'No documents attached', 'Add tickets, hotel confirmations, insurance and visa papers so everything is in one place.', 'new-document', 'Add a document');
    const cats = {};
    list.forEach(function (d) { (cats[d.category || 'Other'] = cats[d.category || 'Other'] || []).push(d); });
    html += Object.keys(cats).map(function (c) {
      return '<div class="card" style="margin-bottom:12px"><div class="card-head"><h2>' + U.esc(c) + '</h2><span class="chip">' + cats[c].length + '</span></div><div class="item-list">' +
        cats[c].map(function (d) {
          const isImg = d.data && d.data.indexOf('data:image') === 0;
          return '<div class="item">' + (isImg ? '<img class="thumb" src="' + U.attr(d.data) + '" alt="">' : '<span class="ico">' + APP.ico('file') + '</span>') +
            '<span class="body"><strong>' + U.esc(d.name) + '</strong><span class="meta">' +
            (d.size ? '<span>' + Math.round(d.size / 1024) + ' KB</span>' : '') +
            (d.date ? '<span>Added ' + U.esc(U.fmtShort(d.date)) + '</span>' : '') +
            (d.booking ? '<span>Booking ' + U.esc(d.booking) + '</span>' : '') + '</span></span>' +
            '<span class="end">' +
            (d.data ? '<a class="icon-btn" href="' + U.attr(d.data) + '" download="' + U.attr(d.name) + '" title="Download">' + APP.ico('download') + '</a>' : '') +
            '<button class="icon-btn" data-act="del-document" data-id="' + U.attr(d.id) + '" title="Delete">' + APP.ico('trash') + '</button></span></div>';
        }).join('') + '</div></div>';
    }).join('');
    return html;
  };

  APP.documentForm = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.documents || (t.documents = []);
    APP.openForm({
      title: 'Add document',
      fields: [
        { k: 'name', label: 'Document name', required: true, span: 2, placeholder: 'Indigo 6E-1042 Mumbai → Athens' },
        { k: 'category', label: 'Category', type: 'select', options: APP.DOC_CATS.map(function (c) { return { v: c, l: c }; }) },
        { k: 'booking', label: 'Associated booking / reference' },
        { k: 'file', label: 'File', type: 'file', span: 2, help: 'PDF, JPG, PNG, WEBP or TXT · up to 5 MB.' },
        { k: 'notes', label: 'Notes', type: 'textarea', span: 2 }
      ],
      values: {},
      onSubmit: function (v) {
        if (!v.file) return APP.toast('Choose a file to attach.', 'err'), false;
        list.push({
          id: U.uid('doc'), name: v.name || v.file.name, category: v.category, booking: v.booking,
          data: v.file.data, size: v.file.size, type: v.file.type, date: U.todayISO(), notes: v.notes
        });
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Document added.', 'ok'); });
      }
    });
  };
  APP.actions['new-document'] = function () { APP.documentForm(); };
  APP.actions['del-document'] = function (el) {
    const t = APP.activeTrip();
    const d = (t.documents || []).find(function (x) { return x.id === el.dataset.id; });
    APP.delItem('documents', el.dataset.id, d ? d.name : '', 'document');
  };

  /* ----------------------------------------------------------------- notes */
  APP.views.notes = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = (t.notesList || []).slice().sort(function (a, b) {
      return (b.date || '') + (b.time || '') < (a.date || '') + (a.time || '') ? -1 : 1;
    });
    let html = APP.tripHeader(t);
    html += APP.sectionHead('Notes & reminders', list.length + ' note(s)',
      '<button class="btn btn-primary" data-act="new-note">' + APP.ico('plus') + ' Add note</button>');
    const upcoming = list.filter(function (n) { return n.reminder && n.date && n.date >= U.todayISO(); });
    if (upcoming.length) {
      html += '<div class="card" style="margin-bottom:14px"><div class="card-head"><h2>Coming up</h2></div><div class="item-list">' +
        upcoming.slice(0, 5).map(function (n) {
          return '<div class="item"><span class="ico">' + APP.ico('bell') + '</span><span class="body"><strong>' + U.esc(n.title) + '</strong>' +
            '<span class="meta"><span>' + U.esc(U.fmtDate(n.date)) + (n.time ? ' · ' + U.esc(U.fmtTime(n.time)) : '') + '</span></span></span></div>';
        }).join('') + '</div></div>';
    }
    html += '<div class="card" style="margin-bottom:14px"><div class="card-head"><h2>Trip notebook</h2>' +
      '<span class="spacer"></span><button class="icon-btn" data-act="edit-trip-notes" data-id="' + U.attr(t.id) + '" title="Edit">' + APP.ico('edit') + '</button></div>' +
      '<p class="small" style="white-space:pre-wrap;margin:0">' + (t.notes ? U.esc(t.notes) : '<span class="muted">General trip notes, local customs, emergency numbers…</span>') + '</p></div>';
    if (!list.length) return html + APP.emptyState('bell', 'No notes yet', 'Keep reminders, local customs, emergency numbers and travel tips here.', 'new-note', 'Add a note');
    html += '<div class="grid g2">' + list.map(function (n) {
      return '<div class="card tight"><div class="row" style="gap:6px"><span class="chip accent">' + U.esc(n.type || 'Note') + '</span>' +
        (n.reminder ? '<span class="chip warn">' + APP.ico('bell') + ' ' + U.esc(U.fmtShort(n.date)) + (n.time ? ' ' + U.esc(U.fmtTime(n.time)) : '') + '</span>' : '') +
        '<span class="spacer" style="margin-left:auto"></span>' +
        '<button class="icon-btn" data-act="edit-note" data-id="' + U.attr(n.id) + '" title="Edit">' + APP.ico('edit') + '</button>' +
        '<button class="icon-btn" data-act="del-note" data-id="' + U.attr(n.id) + '" title="Delete">' + APP.ico('trash') + '</button></div>' +
        '<h3 style="margin:4px 0">' + U.esc(n.title || 'Untitled') + '</h3>' +
        '<p class="small" style="white-space:pre-wrap;margin:0">' + U.esc(n.body || '') + '</p></div>';
    }).join('') + '</div>';
    return html;
  };

  APP.noteForm = function (id, preset) {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.notesList || (t.notesList = []);
    const n = id ? list.find(function (x) { return x.id === id; }) : null;
    const v = n || Object.assign({ id: U.uid('note'), title: '', type: 'General', body: '', date: '', time: '', reminder: false }, preset || {});
    APP.openForm({
      title: n ? 'Edit note' : 'Add note',
      submitLabel: n ? 'Save' : 'Add note',
      fields: [
        { k: 'title', label: 'Title', required: true, span: 2 },
        { k: 'type', label: 'Type', type: 'select', options: ['General', 'Reminder', 'Packing note', 'Emergency', 'Travel tip', 'Local customs', 'Phone number', 'Special instruction'].map(function (x) { return { v: x, l: x }; }) },
        { k: 'date', label: 'Date', type: 'date' },
        { k: 'time', label: 'Time', type: 'time' },
        { k: 'reminder', label: 'Reminder', type: 'checkbox', checkLabel: 'Show as a reminder' },
        { k: 'body', label: 'Note', type: 'textarea', span: 2, rows: 5 }
      ],
      values: v,
      onSubmit: function (vals) {
        const target = n || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        if (!n) list.push(target);
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast(n ? 'Note updated.' : 'Note added.', 'ok'); });
      }
    });
  };
  APP.actions['new-note'] = function () { APP.noteForm(null); };
  APP.actions['edit-note'] = function (el) { APP.noteForm(el.dataset.id); };
  APP.actions['del-note'] = function (el) {
    const t = APP.activeTrip();
    const n = (t.notesList || []).find(function (x) { return x.id === el.dataset.id; });
    APP.delItem('notesList', el.dataset.id, n ? n.title : '', 'note');
  };
  APP.actions['edit-trip-notes'] = function () {
    const t = APP.activeTrip();
    APP.openForm({
      title: 'Trip notebook',
      fields: [{ k: 'notes', label: 'Notes', type: 'textarea', span: 2, rows: 8 }],
      values: { notes: t.notes },
      onSubmit: function (v) {
        t.notes = v.notes;
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Notes saved.', 'ok'); });
      }
    });
  };

  /** Money actually spent on a given date (expenses carry a date). */
  APP.spentOn = function (trip, date) {
    if (!trip || !date) return 0;
    let total = (trip.expenses || []).reduce(function (sum, e) {
      return sum + (String(e.date || '') === String(date) ? U.num(e.actual !== '' && e.actual != null ? e.actual : e.amount) : 0);
    }, 0);
    // plus what was typed on that day's activities and bookings
    (trip.days || []).forEach(function (d) {
      if (String(d.date) !== String(date)) return;
      (d.activities || []).forEach(function (a) { total += U.num(a.actCost); });
    });
    (trip.transport || []).forEach(function (x) { if (String(x.depDate || '') === String(date)) total += U.num(x.actFare); });
    (trip.stays || []).forEach(function (x) { if (String(x.checkIn || x.date || '') === String(date)) total += U.num(x.actPrice); });
    (trip.meals || []).forEach(function (x) { if (String(x.date || '') === String(date)) total += U.num(x.actCost || x.actPrice); });
    (trip.shopping || []).forEach(function (x) { if (String(x.date || '') === String(date)) total += U.num(x.actPrice); });
    return total;
  };

  /** Everything spent, grouped by date, newest first. */
  APP.spentByDay = function (trip) {
    const map = {};
    (trip && trip.expenses || []).forEach(function (e) {
      const d = String(e.date || '').slice(0, 10) || 'undated';
      map[d] = (map[d] || 0) + U.num(e.amount);
    });
    return Object.keys(map).sort(function (a, b) { return a < b ? 1 : -1; }).map(function (d) {
      return { date: d, total: map[d] };
    });
  };

  /* the gallery lives in photos.js (multi-photo upload, lightbox, bulk actions) */

  /* ---------------------------------------------------------------- budget */
  APP.views.budget = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const budget = U.num(t.budget);
    const spent = APP.spent(t);
    const planned = APP.plannedSpend(t);
    const remaining = budget - spent;
    const pct = budget ? Math.round(spent / budget * 100) : 0;
    const byCat = APP.byCategory(t);
    const cur = t.currency;
    let html = APP.tripHeader(t);

    const nExp = (t.expenses || []).length;
    const itemSpend = APP.spentItems(t);
    const headLine = nExp
      ? nExp + ' expense(s)' + (itemSpend ? ' + items · ' : ' · ') + cur
      : (itemSpend ? 'no logged expenses · ' + U.money(itemSpend, cur) + ' from items · ' + cur : '0 expense(s) · ' + cur);
    html += APP.sectionHead('Budget & expenses', headLine,
      '<button class="btn" data-act="edit-budget">' + APP.ico('wallet') + ' Edit budget</button>' +
      '<button class="btn" data-act="export-csv" data-kind="expenses">' + APP.ico('download') + ' CSV</button>' +
      '<button class="btn btn-primary" data-act="new-expense">' + APP.ico('plus') + ' Add expense</button>');

    if (budget && spent > budget) {
      html += '<div class="banner danger" style="margin-bottom:14px">' + APP.ico('alert') +
        '<div><strong>Budget exceeded by ' + U.money(spent - budget, cur) + '.</strong> Review the largest categories below.</div></div>';
    } else if (budget && pct >= 80) {
      html += '<div class="banner warn" style="margin-bottom:14px">' + APP.ico('alert') +
        '<div><strong>' + pct + '% of the budget is used.</strong> ' + U.money(Math.max(0, remaining), cur) + ' left of ' + U.money(budget, cur) + '.</div></div>';
    }

    html += '<div class="grid g4" style="margin-bottom:16px">' +
      APP.statCard('wallet', 'Planned budget', U.money(budget, cur), '') +
      APP.statCard('chart', 'Actual spending', U.money(spent, cur), pct >= 80 ? 'warn' : 'ok') +
      APP.statCard('checkSquare', 'Remaining', U.money(remaining, cur), remaining < 0 ? 'danger' : 'ok') +
      APP.statCard('alert', 'Emergency fund', U.money(U.num(t.emergencyFund), cur), '') + '</div>';

    html += '<div class="split" style="margin-bottom:16px">';
    html += '<div class="card"><div class="card-head"><h2>Spending by category</h2><span class="spacer"></span>' +
      '<span class="chip">' + Object.keys(byCat).length + ' categories</span></div><div class="chart-box" id="cat-chart-box"><canvas id="cat-chart"></canvas></div></div>';
    html += '<div class="card"><div class="card-head"><h2>Category breakdown</h2></div><div class="cat-bars">' +
      (Object.keys(byCat).length
        ? Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; }).map(function (k, i) {
            const share = spent ? Math.round(byCat[k] / spent * 100) : 0;
            return '<div class="cb"><span title="' + U.attr(k) + '">' + U.esc(k) + '</span><span class="bar"><i style="width:' + share + '%;background:' + PALETTE[i % PALETTE.length] + '"></i></span><b>' + U.money(byCat[k], cur) + '</b></div>';
          }).join('')
        : '<p class="small muted">No expenses recorded yet.</p>') +
      '</div></div></div>';

    // activities marked as paid that carry no amount — the usual cause of a total that looks too low
    const paidNoCost = APP.allActivities(t).filter(function (a) {
      return /paid/i.test(a.paymentStatus || '') && !U.num(a.actCost) && !U.num(a.estCost);
    });
    if (paidNoCost.length) {
      html += '<div class="card reminder-card" style="margin-bottom:16px"><div class="row" style="gap:10px">' +
        '<span class="ico" style="flex:none">' + APP.ico('alert') + '</span>' +
        '<div style="flex:1 1 240px"><strong>' + paidNoCost.length + ' activity' + (paidNoCost.length === 1 ? ' is' : 's are') + ' marked Paid with no amount</strong>' +
        '<p class="small muted" style="margin:4px 0 0">They count for nothing in the total until an amount is entered. ' +
        paidNoCost.slice(0, 3).map(function (a) { return U.esc(a.title || 'Untitled'); }).join(' · ') +
        (paidNoCost.length > 3 ? ' …' : '') + '</p></div></div>' +
        '<div class="row" style="gap:8px;margin-top:10px">' +
          '<button class="btn btn-sm btn-primary" data-act="fix-paid-cost" data-id="' + U.attr(paidNoCost[0].id) + '">Open the first one</button>' +
        '</div></div>';
    }

    // where the money actually came from
    const bd = APP.spentBreakdown(t);
    const rowsBd = [
      ['Expenses you logged', bd.expenses],
      ['Activities (actual cost)', bd.activities],
      ['Transport (actual fare)', bd.transport],
      ['Stays (actual price)', bd.stays],
      ['Meals (actual cost)', bd.meals],
      ['Shopping (actual price)', bd.shopping]
    ].filter(function (r) { return r[1]; });
    if (rowsBd.length) {
      html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Where the money went</h2>' +
        '<span class="spacer"></span><span class="chip">' + U.money(bd.total, cur) + ' in total</span></div>' +
        '<div class="table-wrap"><table class="table"><tbody>' +
        rowsBd.map(function (r) {
          return '<tr><td>' + U.esc(r[0]) + '</td><td class="num">' + U.money(r[1], cur) + '</td></tr>';
        }).join('') +
        '<tr class="total"><td><strong>Actual spending</strong></td><td class="num"><strong>' + U.money(bd.total, cur) + '</strong></td></tr>' +
        '</tbody></table></div>' +
        '<p class="tiny muted" style="margin:8px 0 0">This adds the actual amounts typed on activities and bookings to the expenses you logged. ' +
        'If the same fare appears in both, remove one — otherwise it is counted twice.</p></div>';
    }

    // day by day: planned against what was actually spent, with a total row
    const byDay = APP.spentByDay(t);
    const plannedByDay = {};
    (t.days || []).forEach(function (d) {
      const acts = (d.activities || []).reduce(function (sum, a) { return sum + U.num(a.actCost || a.estCost); }, 0);
      const meals = (t.meals || []).filter(function (m) { return String(m.date || '') === String(d.date); })
        .reduce(function (sum, m) { return sum + U.num(m.estCost); }, 0);
      plannedByDay[d.date] = acts + meals;
    });
    const dayDates = Array.from(new Set(
      Object.keys(plannedByDay).concat(byDay.map(function (r) { return r.date; }))
    )).filter(function (d) { return d && d !== 'undated'; }).sort();
    if (dayDates.length) {
      const plannedTotal = Object.keys(plannedByDay).reduce(function (s2, k) { return s2 + plannedByDay[k]; }, 0);
      html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Day by day</h2>' +
        '<span class="spacer"></span><span class="chip">' + U.money(spent, cur) + ' spent in total</span></div>' +
        '<div class="table-wrap"><table class="table"><thead><tr>' +
        '<th>Date</th><th class="num">Planned</th><th class="num">Spent</th><th class="num">Under / over</th></tr></thead><tbody>' +
        dayDates.map(function (d) {
          const pl = plannedByDay[d] || 0;
          const row = byDay.find(function (r) { return r.date === d; });
          const sp = Math.max(row ? row.total : 0, APP.spentOn(t, d));
          const diff = pl - sp;
          return '<tr><td>' + U.esc(U.fmtDate(d)) + '</td>' +
            '<td class="num">' + (pl ? U.money(pl, cur) : '—') + '</td>' +
            '<td class="num"><strong>' + (sp ? U.money(sp, cur) : '—') + '</strong></td>' +
            '<td class="num' + (diff < 0 ? ' neg' : '') + '">' + ((pl || sp) ? U.money(diff, cur) : '—') + '</td></tr>';
        }).join('') +
        '<tr class="total"><td><strong>Total</strong></td>' +
          '<td class="num">' + U.money(plannedTotal, cur) + '</td>' +
          '<td class="num"><strong>' + U.money(spent, cur) + '</strong></td>' +
          '<td class="num">' + U.money(plannedTotal - spent, cur) + '</td></tr>' +
        '</tbody></table></div>' +
        '<p class="tiny muted" style="margin:8px 0 0">Spent is what you logged in Expenses; planned is the estimate on that day\'s activities and meals.</p></div>';
    }

    // daily spending
    const daily = {};
    (t.expenses || []).forEach(function (e) { if (e.date) daily[e.date] = (daily[e.date] || 0) + U.num(e.amount); });
    const dates = Object.keys(daily).sort();
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Daily spending</h2>' +
      '<span class="spacer"></span><span class="chip">' + (t.dailyBudget ? 'Daily budget ' + U.money(t.dailyBudget, cur) : 'No daily budget set') + '</span></div>' +
      '<div class="chart-box sm"><canvas id="day-chart"></canvas></div>' +
      (dates.length ? '' : '<p class="small muted">Add expenses with dates to see the daily trend.</p>') + '</div>';

    // contributions
    const trav = t.travellers || [];
    if (trav.length) {
      html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Who paid what</h2><span class="spacer"></span>' +
        '<span class="chip">' + U.money(spent, cur) + ' total</span></div><div class="table-wrap"><table class="data"><thead><tr>' +
        '<th>Traveller</th><th>Contribution</th><th class="num">Paid</th><th class="num">Share of expenses</th></tr></thead><tbody>' +
        trav.map(function (p) {
          const paid = (t.expenses || []).filter(function (e) { return e.paidBy === p.id; }).reduce(function (s, e) { return s + U.num(e.amount); }, 0);
          let share = 0;
          (t.expenses || []).forEach(function (e) {
            const sw = Array.isArray(e.sharedWith) && e.sharedWith.length ? e.sharedWith : trav.map(function (x) { return x.id; });
            if (sw.indexOf(p.id) !== -1) share += U.num(e.amount) / sw.length;
          });
          const bal = paid - share;
          return '<tr><td><strong>' + U.esc(p.name) + '</strong></td><td>' + (U.num(p.contribution) ? U.money(p.contribution, cur) : '—') + '</td>' +
            '<td class="num">' + U.money(paid, cur) + '</td><td class="num">' + U.money(share, cur) +
            ' <span class="chip ' + (bal >= 0 ? 'ok' : 'warn') + '" style="font-size:.65rem">' + (bal >= 0 ? '+' : '') + U.money(bal, cur) + '</span></td></tr>';
        }).join('') + '</tbody></table></div>' +
        '<p class="tiny muted" style="margin-top:8px">“Share of expenses” splits each expense equally across the travellers marked as sharing it.</p></div>';
    }

    // expense list
    const exps = (t.expenses || []).slice().sort(function (a, b) { return (b.date || '') < (a.date || '') ? -1 : 1; });
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Currency converter</h2>' +
      '<span class="spacer"></span><span class="chip">Live rates · Frankfurter / open.er-api</span></div>' +
      '<div class="form-grid" style="gap:10px">' +
        '<div class="field"><label for="conv-amount">Amount</label><input type="number" id="conv-amount" value="' + (U.num(t.budget) || 1000) + '" min="0" step="any"></div>' +
        '<div class="field"><label for="conv-from">From</label><select id="conv-from">' +
          APP.CURRENCIES.map(function (c) { return '<option value="' + c + '"' + (c === t.currency ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field"><label for="conv-to">To</label><select id="conv-to">' +
          APP.CURRENCIES.map(function (c) { return '<option value="' + c + '"' + (c === 'USD' ? ' selected' : '') + '>' + c + '</option>'; }).join('') +
        '</select></div>' +
        '<div class="field" style="justify-content:flex-end"><button class="btn btn-primary" data-act="convert-currency">Convert</button></div>' +
      '</div><div id="conv-out" style="margin-top:10px"><p class="tiny muted" style="margin:0">Rates show their publication date and source. Amounts in your trips are never rewritten.</p></div></div>';

    html += '<div class="card"><div class="card-head"><h2>Expense history</h2><span class="spacer"></span>' +
      '<span class="chip">' + exps.length + ' record(s)</span></div>';
    if (!exps.length) {
      html += APP.emptyState('wallet', 'No expenses yet', 'Record what you actually spend — flights, food, taxis — to compare against the budget.', 'new-expense', 'Add an expense');
    } else {
      html += '<div class="table-wrap"><table class="data"><thead><tr><th>Date</th><th>Expense</th><th>Category</th><th>Paid by</th><th class="num">Amount</th><th></th></tr></thead><tbody>' +
        exps.map(function (e) {
          return '<tr><td class="nowrap">' + U.esc(e.date ? U.fmtShort(e.date) : '—') + (e.time ? '<br><span class="tiny muted">' + U.esc(U.fmtTime(e.time)) + '</span>' : '') + '</td>' +
            '<td><strong>' + U.esc(e.title) + '</strong>' + (e.notes ? '<div class="tiny muted">' + U.esc(e.notes) + '</div>' : '') + '</td>' +
            '<td><span class="chip">' + U.esc(e.category || '—') + '</span></td>' +
            '<td>' + U.esc(APP.travName(t, e.paidBy)) + '<div class="tiny muted">' + U.esc(e.method || '') + '</div></td>' +
            '<td class="num">' + U.money(U.num(e.amount), e.currency || cur) + '</td>' +
            '<td><div class="rowacts"><button class="icon-btn" data-act="edit-expense" data-id="' + U.attr(e.id) + '" title="Edit">' + APP.ico('edit') + '</button>' +
            '<button class="icon-btn" data-act="del-expense" data-id="' + U.attr(e.id) + '" title="Delete">' + APP.ico('trash') + '</button></div></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div>';
    void planned;
    return html;
  };

  APP.expenseForm = function (id, preset) {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const list = t.expenses || (t.expenses = []);
    const e = id ? list.find(function (x) { return x.id === id; }) : null;
    const trav = (t.travellers || []).map(function (p) { return { v: p.id, l: p.name }; });
    const v = e || Object.assign({
      id: U.uid('exp'), title: '', category: 'Miscellaneous', date: U.todayISO(), time: '', amount: '',
      currency: t.currency, method: 'Card', paidBy: t.organiserId || (trav[0] ? trav[0].v : ''), sharedWith: [],
      planned: '', receipt: '', notes: ''
    }, preset || {});
    APP.openForm({
      title: e ? 'Edit expense' : 'Add expense',
      submitLabel: e ? 'Save' : 'Add expense',
      fields: [
        { k: 'title', label: 'Expense title', required: true, span: 2, placeholder: 'Flight tickets, dinner at Plaka…' },
        { k: 'category', label: 'Category', type: 'select', options: APP.EXPENSE_CATS.map(function (c) { return { v: c, l: c }; }) },
        { k: 'date', label: 'Date', type: 'date' },
        { k: 'time', label: 'Time', type: 'time' },
        { k: 'amount', label: 'Amount', type: 'number', min: 0, required: true },
        { k: 'currency', label: 'Currency', type: 'select', options: APP.CURRENCIES.map(function (c) { return { v: c, l: c }; }) },
        { k: 'method', label: 'Payment method', type: 'select', options: ['Cash', 'Card', 'UPI', 'Net banking', 'Wallet', 'Other'].map(function (c) { return { v: c, l: c }; }) },
        { k: 'paidBy', label: 'Paid by', type: 'select', options: trav, placeholder: trav.length ? '' : 'No travellers yet' },
        { k: 'planned', label: 'Planned amount (optional)', type: 'number', min: 0 },
        { k: 'sharedWith', label: 'Shared with', type: 'multiselect', options: trav, span: 2, help: 'Leave empty to split across everyone.' },
        { k: 'receipt', label: 'Receipt photograph', type: 'image', span: 2 },
        { k: 'notes', label: 'Notes', type: 'textarea', span: 2 }
      ],
      values: v,
      onSubmit: function (vals) {
        const target = e || v;
        Object.keys(vals).forEach(function (k) { target[k] = vals[k]; });
        target.amount = U.num(vals.amount);
        target.planned = vals.planned === '' ? '' : U.num(vals.planned);
        if (!e) list.push(target);
        return APP.saveTrip(t).then(function () {
          APP.renderView();
          const total = APP.spent(t);
          const budget = U.num(t.budget);
          const left = budget - total;
          APP.toast((e ? 'Expense updated' : 'Expense added') + ' — ' + U.money(total, t.currency) + ' spent in total' +
            (budget ? ' · ' + U.money(Math.abs(left), t.currency) + (left < 0 ? ' over budget' : ' left') : ''), 'ok', 4500);
        });
      }
    });
  };
  APP.actions['new-expense'] = function () { APP.expenseForm(null); };
  APP.actions['fix-paid-cost'] = function (el) {
    const t = APP.activeTrip();
    if (!t) return;
    const id = el && el.dataset.id;
    for (const d of (t.days || [])) {
      const a = (d.activities || []).find(function (x) { return x.id === id; });
      if (a) {
        APP.itinDay = d.id;
        APP.setRoute('itinerary');
        setTimeout(function () { APP.activityForm(d.id, a.id); }, 350);
        return;
      }
    }
  };
  APP.actions['add-expense-today'] = function (el) {
    APP.expenseForm(null, { date: (el && el.dataset.date) || U.todayISO() });
  };
  APP.actions['edit-expense'] = function (el) { APP.expenseForm(el.dataset.id); };
  APP.actions['del-expense'] = function (el) {
    const t = APP.activeTrip();
    const x = (t.expenses || []).find(function (i) { return i.id === el.dataset.id; });
    APP.delItem('expenses', el.dataset.id, x ? x.title : '', 'expense');
  };
  APP.actions['edit-budget'] = function () {
    const t = APP.activeTrip();
    APP.openForm({
      title: 'Trip budget',
      fields: [
        { k: 'currency', label: 'Currency', type: 'select', options: APP.CURRENCIES.map(function (c) { return { v: c, l: c }; }) },
        { k: 'budget', label: 'Total budget', type: 'number', min: 0 },
        { k: 'dailyBudget', label: 'Daily budget', type: 'number', min: 0 },
        { k: 'emergencyFund', label: 'Emergency fund', type: 'number', min: 0 },
        { k: 'budgetNotes', label: 'Budget notes', type: 'textarea', span: 2 }
      ],
      values: { currency: t.currency, budget: t.budget, dailyBudget: t.dailyBudget, emergencyFund: t.emergencyFund, budgetNotes: t.budgetNotes || '' },
      onSubmit: function (v) {
        t.currency = v.currency;
        t.budget = U.num(v.budget);
        t.dailyBudget = U.num(v.dailyBudget);
        t.emergencyFund = U.num(v.emergencyFund);
        t.budgetNotes = v.budgetNotes;
        return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Budget updated.', 'ok'); });
      }
    });
  };

  /* ---------------------------------------------------------------- charts */
  APP.charts = [];
  APP.destroyCharts = function () {
    APP.charts.forEach(function (c) { try { c.destroy(); } catch (e) {} });
    APP.charts = [];
  };
  APP.drawBudgetCharts = function () {
    const t = APP.activeTrip();
    if (!t) return;
    APP.destroyCharts();
    const cur = t.currency;
    const byCat = APP.byCategory(t);
    const labels = Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; });
    const values = labels.map(function (k) { return byCat[k]; });
    const colors = labels.map(function (_, i) { return PALETTE[i % PALETTE.length]; });

    const catCanvas = U.byId('cat-chart');
    if (catCanvas) {
      if (window.Chart) {
        APP.charts.push(new Chart(catCanvas.getContext('2d'), {
          type: 'doughnut',
          data: { labels: labels, datasets: [{ data: values, backgroundColor: colors, borderWidth: 0, hoverOffset: 6 }] },
          options: {
            responsive: true, maintainAspectRatio: false, cutout: '62%',
            plugins: {
              legend: { position: 'right', labels: { boxWidth: 10, boxHeight: 10, usePointStyle: true, color: getComputedStyle(document.body).color, font: { size: 11 } } },
              tooltip: { callbacks: { label: function (ctx) { return ctx.label + ': ' + U.money(ctx.parsed, cur); } } }
            }
          }
        }));
      } else {
        catCanvas.parentNode.innerHTML = donutFallback(labels, values, colors, cur);
      }
    }

    const dayCanvas = U.byId('day-chart');
    if (dayCanvas) {
      const daily = {};
      (t.expenses || []).forEach(function (e) { if (e.date) daily[e.date] = (daily[e.date] || 0) + U.num(e.amount); });
      const dates = Object.keys(daily).sort();
      if (!dates.length) {
        dayCanvas.parentNode.innerHTML = '<div class="empty" style="padding:20px"><p class="small muted" style="margin:0">No dated expenses yet.</p></div>';
      } else if (window.Chart) {
        APP.charts.push(new Chart(dayCanvas.getContext('2d'), {
          type: 'bar',
          data: {
            labels: dates.map(function (d) { return U.fmtShort(d); }),
            datasets: [{
              label: 'Spent (' + cur + ')',
              data: dates.map(function (d) { return daily[d]; }),
              backgroundColor: APP.prefs.accent, borderRadius: 6, maxBarThickness: 38
            }]
          },
          options: {
            responsive: true, maintainAspectRatio: false,
            plugins: { legend: { display: false }, tooltip: { callbacks: { label: function (ctx) { return U.money(ctx.parsed.y, cur); } } } },
            scales: {
              y: { beginAtZero: true, ticks: { callback: function (v) { return U.compactMoney(v, cur); }, color: getComputedStyle(document.body).color, font: { size: 10 } }, grid: { color: 'rgba(140,160,180,.18)' } },
              x: { ticks: { color: getComputedStyle(document.body).color, font: { size: 10 } }, grid: { display: false } }
            }
          }
        }));
      } else {
        dayCanvas.parentNode.innerHTML = barsFallback(dates, dates.map(function (d) { return daily[d]; }), cur);
      }
    }
  };

  function donutFallback(labels, values, colors, cur) {
    const total = values.reduce(function (a, b) { return a + b; }, 0) || 1;
    let acc = 0;
    const R = 62, C = 2 * Math.PI * R;
    const segs = values.map(function (v, i) {
      const len = v / total * C;
      const seg = '<circle r="' + R + '" cx="80" cy="80" fill="none" stroke="' + colors[i] + '" stroke-width="26" ' +
        'stroke-dasharray="' + len + ' ' + (C - len) + '" stroke-dashoffset="' + (-acc) + '" transform="rotate(-90 80 80)"></circle>';
      acc += len;
      return seg;
    }).join('');
    return '<div style="display:flex;gap:14px;align-items:center;flex-wrap:wrap">' +
      '<svg viewBox="0 0 160 160" width="150" height="150" role="img" aria-label="Spending by category">' + segs +
      '<text x="80" y="78" text-anchor="middle" font-size="13" fill="currentColor">' + U.esc(U.compactMoney(total, cur)) + '</text>' +
      '<text x="80" y="94" text-anchor="middle" font-size="9" fill="currentColor" opacity=".6">total</text></svg>' +
      '<div class="legend" style="flex:1;min-width:140px">' + labels.map(function (l, i) {
        return '<div><i style="background:' + colors[i] + '"></i><span>' + U.esc(l) + '</span><b>' + U.money(values[i], cur) + '</b></div>';
      }).join('') + '</div></div>';
  }
  function barsFallback(labels, values, cur) {
    const max = Math.max.apply(null, values.concat([1]));
    return '<div style="display:flex;align-items:flex-end;gap:8px;height:150px;padding-top:10px">' + labels.map(function (l, i) {
      return '<div style="flex:1;display:flex;flex-direction:column;justify-content:flex-end;align-items:center;gap:4px;height:100%">' +
        '<span class="tiny muted">' + U.esc(U.compactMoney(values[i], cur)) + '</span>' +
        '<i style="width:100%;max-width:34px;height:' + Math.max(3, values[i] / max * 100) + '%;background:var(--accent);border-radius:6px 6px 0 0;display:block"></i>' +
        '<span class="tiny muted">' + U.esc(l) + '</span></div>';
    }).join('') + '</div>';
  }
})();


