/* =====================================================================
   Assistant — chat commands, voice input and FAQs
   Rule-based on purpose: it runs offline, needs no API key and never sends
   your trips anywhere. Anything it cannot parse gets an honest answer.
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  /* ------------------------------------------------------------------ FAQ */
  const FAQ = (APP.FAQ = [
    { q: 'How do I export my itinerary?', tags: 'export pdf word excel csv download report',
      a: 'Open <strong>Import / Export</strong>, pick the trip (or all trips), choose the format and press Export. PDF and HTML are for printing and sharing; Word, PowerPoint and Excel are for editing; JSON, XML and ZIP are lossless and keep everything including photos.' },
    { q: 'Which format should I choose?', tags: 'format best which pdf json zip',
      a: 'PDF to send to someone, Excel to work on the budget, ICS to put the plan in a calendar, and <strong>ZIP backup</strong> whenever you want a copy you can restore later — it is the only one that keeps photos and documents together.' },
    { q: 'How do I back up everything?', tags: 'backup restore zip copy safe',
      a: 'Import / Export → <strong>Backups</strong> → create a ZIP. It contains a manifest with checksums, all trips and an attachments folder. You can protect it with a password (AES-256). Restore validates the package before changing anything.' },
    { q: 'How do I move my trips to the app or another device?', tags: 'move device android apk transfer import json',
      a: 'Export a JSON or ZIP backup, then in the other place open <strong>Import / Export → Choose file</strong> (or tap the file in Files and pick Travel Planner). The import preview shows what will be added, with merge/replace/skip options.' },
    { q: 'How do I share a trip with a friend?', tags: 'share collaborate friend edit view invite',
      a: 'Open the trip → <strong>Share</strong> → add their email and choose <em>Can edit</em> or <em>Can view</em>. Viewers get a read-only app. If they have no account yet, the invitation applies when they sign up with that email. Cross-device sharing needs the server; local accounts share within one browser.' },
    { q: 'Does it work offline?', tags: 'offline internet connection no network',
      a: 'Yes. The app is installed as a PWA and everything is stored on the device. Only four things need internet: map tiles, weather, currency rates and place search. Exports and backups are generated locally.' },
    { q: 'How do I install it on my phone?', tags: 'install pwa apk android home screen',
      a: 'Two ways: install the APK from the releases page, or open the live site in Chrome and choose <em>Add to Home screen</em>. The APK adds native file saving into Downloads and hands-free voice input.' },
    { q: 'Where are my trips stored?', tags: 'privacy storage data where local server',
      a: 'In this browser (IndexedDB) — nothing is uploaded. With server accounts they are stored on your server, one folder per account. Password hashes only, never plain text. Local browser storage is not encrypted, so use a password-protected ZIP for passport scans.' },
    { q: 'Who can see my trips?', tags: 'privacy admin see other users visible',
      a: 'Only you, plus anyone you share a trip with. Other members cannot see your trips or the account list; the administrator sees the account list and an activity feed of itinerary changes, but never your passwords.' },
    { q: 'Can I change the colours or make it dark?', tags: 'theme dark light colour color font background',
      a: 'Settings &amp; Themes → pick a palette, or set your own colours, font and background photo. Light, dark or follow the system. You can also give a single trip its own palette.' },
    { q: 'How do reminders work?', tags: 'reminder notification alert alarm',
      a: 'Notes &amp; Reminders, and each activity, can carry a reminder. While the app is open you get a browser notification (allow notifications in Settings). They do not fire when the app is closed — use your calendar for those, via the ICS export.' },
    { q: 'Can I print the itinerary?', tags: 'print paper paper copy',
      a: 'Yes — Export → PDF, or the Print button in the manual. Inside the Android app printing is not available; export a PDF instead and print that.' },
    { q: 'Why is the map empty or the weather missing?', tags: 'map weather tiles blank offline rates',
      a: 'Those need internet. If tiles stay grey, check the connection; the rest of the app keeps working. Weather is only forecast for dates within about 16 days.' },
    { q: 'How do I delete a trip?', tags: 'delete remove undo restore',
      a: 'My Trips → the trip menu → Delete, then Undo in the toast if it was a mistake. Deleting a trip removes its photos and documents too — export a backup first if unsure.' },
    { q: 'Can two people edit at the same time?', tags: 'collaborate simultaneous conflict sync',
      a: 'Both can edit; the last save wins for that trip. In server mode the app checks for updates every 25 seconds and tells you when someone else changed something. It is not live co-editing.' },
    { q: 'How do I make someone an administrator?', tags: 'admin role promote user manage',
      a: 'Admin Dashboard → the account row → <em>Make admin</em>. Administrators can see accounts and the activity feed, disable or delete accounts, and export everything. On a new server the first account, or the one matching <code>ADMIN_EMAIL</code>, becomes administrator.' },
    { q: 'What can I say to the assistant?', tags: 'help commands voice what can you do assistant',
      a: 'Try <em>add sunrise at Marina Beach tomorrow 6am</em>, <em>add 500 rupees for lunch</em>, <em>pack a power bank</em>, <em>what is planned on day 2</em>, <em>how much have I spent</em>, or <em>open budget</em>. Tap the microphone to speak instead of typing.' }
  ]);

  /* --------------------------------------------------------------- helpers */
  const MONTHS = ['jan', 'feb', 'mar', 'apr', 'may', 'jun', 'jul', 'aug', 'sep', 'oct', 'nov', 'dec'];
  const DAY_NAMES = ['sunday', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'saturday'];

  const CATEGORY_WORDS = [
    [/temple|darshan|pooja|mandir|church|mosque|gurudwara|shrine/i, 'religious'],
    [/beach|sea|coast|island/i, 'beach'],
    [/museum|gallery|exhibition/i, 'museum'],
    [/breakfast|lunch|dinner|brunch|eat|food|restaurant|cafe|coffee|street food|thali/i, 'restaurant'],
    [/hotel|check.?in|resort|homestay|hostel/i, 'hotel'],
    [/flight|train|bus|taxi|cab|ferry|drive|metro|airport|station/i, 'transport'],
    [/trek|hike|raft|paraglid|scuba|snorkel|safari|adventure|zip.?line/i, 'adventure'],
    [/shop|market|bazaar|souvenir|mall/i, 'shopping'],
    [/park|garden|zoo|aquarium/i, 'park'],
    [/show|concert|theatre|movie|performance|festival/i, 'entertainment'],
    [/fort|palace|monument|heritage|ruins|temple town/i, 'attraction'],
    [/spa|massage|yoga|wellness/i, 'other']
  ];

  function addDays(iso, n) {
    const d = U.parseISO(iso) || new Date();
    d.setDate(d.getDate() + n);
    return U.iso(d);
  }

  function clean(s) {
    return String(s || '').replace(/\s+/g, ' ').trim();
  }

  function titleCase(s) {
    return s.replace(/\b[a-z]/g, function (c) { return c.toUpperCase(); });
  }

  /* --------------------------------------------------------- date and time */
  function parseWhen(text, trip) {
    const t = ' ' + text.toLowerCase() + ' ';
    let date = null;
    let matched = [];

    if (/\btoday\b/.test(t)) { date = U.todayISO(); matched.push('today'); }
    else if (/\btomorrow\b/.test(t)) { date = addDays(U.todayISO(), 1); matched.push('tomorrow'); }
    else if (/\bday\s*(\d+)\b/.test(t)) {
      const n = Number(/\bday\s*(\d+)\b/.exec(t)[1]);
      if (trip && trip.days && trip.days[n - 1]) date = trip.days[n - 1].date;
      matched.push('day ' + n);
    } else if (new RegExp('\\b(' + DAY_NAMES.join('|') + ')\\b').test(t)) {
      const name = new RegExp('\\b(' + DAY_NAMES.join('|') + ')\\b').exec(t)[1];
      const target = DAY_NAMES.indexOf(name);
      const base = U.parseISO(U.todayISO());
      const diff = (target - base.getDay() + 7) % 7 || 7;
      date = addDays(U.todayISO(), diff);
      matched.push(name);
    } else {
      const dm = /\b(\d{1,2})(?:st|nd|rd|th)?\s*(jan|feb|mar|apr|may|jun|jul|aug|sep|oct|nov|dec)[a-z]*\b/.exec(t);
      if (dm) {
        const day = Number(dm[1]);
        const month = MONTHS.indexOf(dm[2]);
        const ym = new RegExp('\\b' + dm[1] + '(?:st|nd|rd|th)?\\s*' + dm[2] + '[a-z]*\\s+(\\d{4})\\b').exec(t);
        const year = ym ? Number(ym[1]) : (trip && trip.departDate ? Number(trip.departDate.slice(0, 4)) : new Date().getFullYear());
        const d = new Date(year, month, day);
        if (d.getMonth() !== month) d.setDate(0);
        date = U.iso(d);
        matched.push(dm[0].trim());
      } else {
        const iso = /\b(\d{4}-\d{2}-\d{2})\b/.exec(t);
        if (iso) { date = iso[1]; matched.push(iso[1]); }
        else {
          const dm2 = /\b(\d{1,2})[\/.](\d{1,2})(?:[\/.](\d{2,4}))?\b/.exec(t);
          if (dm2) {
            const day = Number(dm2[1]);
            const month = Number(dm2[2]) - 1;
            const year = dm2[3] ? Number(dm2[3].length === 2 ? '20' + dm2[3] : dm2[3]) : new Date().getFullYear();
            date = U.iso(new Date(year, month, day));
            matched.push(dm2[0]);
          }
        }
      }
    }

    let time = null;
    const tm = /\b(?:at\s+)?(\d{1,2})(?::(\d{2}))?\s*(am|pm)\b/.exec(t);
    const tm24 = /\b(?:at\s+)?([01]?\d|2[0-3]):([0-5]\d)\b/.exec(t);
    if (tm) {
      let h = Number(tm[1]) % 12;
      if (tm[3] === 'pm') h += 12;
      time = String(h).padStart(2, '0') + ':' + (tm[2] || '00');
      matched.push(tm[0].trim());
    } else if (tm24) {
      time = String(tm24[1]).padStart(2, '0') + ':' + tm24[2];
      matched.push(tm24[0].trim());
    } else {
      const words = { morning: '09:00', afternoon: '14:00', evening: '18:00', night: '21:00', noon: '12:00' };
      const key = Object.keys(words).find(function (w) { return new RegExp('\\b' + w + '\\b').test(t); });
      if (key) { time = words[key]; matched.push(key); }
    }
    return { date: date, time: time, matched: matched };
  }

  function parseMoney(text) {
    const m = /(?:₹|rs\.?|inr)?\s*([\d,]{2,9})\s*(?:rupees|rs\.?|inr|₹)?/.exec(text);
    if (!m) return { value: null, matched: '' };
    const value = Number(m[1].replace(/,/g, ''));
    if (!value || value < 1) return { value: null, matched: '' };
    return { value: value, matched: m[0].trim() };
  }

  /* -------------------------------------------------------------- the parser */
  APP.assistantParse = function (raw, trip) {
    const text = clean(raw);
    const lower = ' ' + text.toLowerCase() + ' ';
    if (!text) return { intent: 'empty' };

    // a whole trip first: "plan 3 days in Goa", "weekend in Manali", "plan like my last trip"
    const planHit = parsePlanTrip(text, lower);
    if (planHit) return planHit;

    // navigation
    const nav = /\b(?:open|show|go to|take me to)\s+(?:the\s+)?([a-z \/]+)$/.exec(lower.trim());
    if (nav) {
      const map = {
        dashboard: 'dashboard', home: 'dashboard', trips: 'trips', 'my trips': 'trips', itinerary: 'itinerary',
        travellers: 'travellers', travelers: 'travellers', destinations: 'destinations', transport: 'transport',
        accommodation: 'accommodation', hotels: 'accommodation', food: 'food', meals: 'food', budget: 'budget',
        expenses: 'budget', shopping: 'shopping', packing: 'packing', documents: 'documents', calendar: 'calendar',
        gallery: 'gallery', photos: 'gallery', notes: 'notes', settings: 'settings', themes: 'settings',
        manual: 'manual', help: 'manual', import: 'io', export: 'io', admin: 'admin', assistant: 'assistant'
      };
      const key = nav[1].trim();
      if (map[key]) return { intent: 'navigate', route: map[key], reply: 'Opening ' + key + '.' };
    }

    // queries
    if (/\b(what|whats|what's)\b.*\b(planned|plan|happening|scheduled)\b/.test(lower) || /\bshow me day\b/.test(lower)) {
      return { intent: 'query_day', when: parseWhen(text, trip) };
    }
    if (/\bhow much\b.*\b(spent|spend|budget|left|remaining)\b/.test(lower)) return { intent: 'query_money' };
    if (/\b(what|whats|what's)\b.*\b(pack|packed|packing)\b/.test(lower)) return { intent: 'query_packing' };
    if (/\b(what|whats|what's)\b.*\b(left|remaining)\b.*\b(pack|packing)\b/.test(lower)) return { intent: 'query_packing' };

    // creating things
    if (/^\s*(add|plan|schedule|put|create)\b/.test(lower) && /\btrip\b/.test(lower)) {
      const dest = /\btrip\s+to\s+([a-z\s,'-]+?)(?:\s+(?:from|on|in)\b|$)/.exec(text);
      return { intent: 'new_trip', place: dest ? titleCase(clean(dest[1])) : '', when: parseWhen(text, null) };
    }
    if (/\b(pack|packing list)\b/.test(lower) && /^\s*(add|put|include|pack)\b/.test(lower)) {
      const item = text.replace(/^\s*(add|put|include|pack)\s+/i, '').replace(/\b(to|in)\s+(the\s+)?(packing|packing list|list)\b/i, '').trim();
      return { intent: 'add_packing', item: item };
    }
    // “add 500 rupees for lunch” is an expense, not an activity
    const looksLikeMoneyCommand = /^\s*(add|log|record|spent|paid|i spent|i paid)\b/.test(lower) &&
      !/\b\d{1,2}\s*(?::\d{2})?\s*(am|pm)\b/.test(lower) && !/\b\d{1,2}:\d{2}\b/.test(lower) &&
      !/\b(at|in|near)\s+[a-z]/i.test(text.replace(/\b\d+\s*(rupees|rs)/gi, ''));
    if (looksLikeMoneyCommand && parseMoney(text.replace(/\d{1,2}:\d{2}/g, '')).value) {
      const money = parseMoney(text.replace(/\d{1,2}:\d{2}/g, ''));
      const what = text.replace(/^\s*(add|log|record|spent|paid|i spent|i paid)\s+/i, '')
        .replace(/\b(spent|paid|expense)\b/i, '')
        .replace(/₹?\s*[\d,]+\s*(rupees|rs\.?|inr|₹)?/i, '')
        .replace(/^\s*(for|on)\s+/i, '').trim();
      return { intent: 'add_expense', amount: money.value, title: clean(what) || 'Expense' };
    }
    if (/^\s*(add|plan|schedule|put|book|visit|see|go)\b/.test(lower)) {
      let work = text.replace(/^\s*(add|plan|schedule|put|book|visit|see|go to|go)\s+/i, '');
      const when = parseWhen(work, trip);
      when.matched.forEach(function (m) { work = work.replace(new RegExp(m.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'), ' '); });
      const money = parseMoney(work.replace(/\b\d{1,2}:\d{2}\b/g, ''));
      if (money.value) work = work.replace(money.matched, ' ');
      let location = '';
      const locMatch = /\b(?:at|in|near)\s+([a-z][a-z\s'’.,&-]{2,40})/i.exec(work);
      if (locMatch) {
        location = titleCase(clean(locMatch[1]));
        work = work.replace(locMatch[0], ' ');
      }
      work = work.replace(/\b(costing|cost|for|budget|rs|rupees|inr)\b/gi, ' ').replace(/\s+/g, ' ').trim();
      let title = clean(work).replace(/\b(on|at|in|for|to|the)\s*$/i, '').replace(/^\s*(on|at|in|for|to|the)\b/i, '').trim();
      title = titleCase(clean(title)) || (location ? 'Visit ' + location : '');
      return {
        intent: 'add_activity',
        title: title, location: location, date: when.date, time: when.time,
        cost: money.value, category: CATEGORY_WORDS.reduce(function (acc, pair) {
          return acc || (pair[0].test(text) ? pair[1] : null);
        }, null) || 'sightseeing'
      };
    }

    // faq / help
    if (/^\s*(help|what can you do|commands)\b/.test(lower)) return { intent: 'help' };
    const STOP = ['how', 'what', 'whats', 'the', 'and', 'for', 'you', 'can', 'does', 'with', 'from', 'this', 'that',
      'are', 'not', 'when', 'why', 'who', 'use', 'get', 'make', 'into', 'have', 'there', 'about', 'would', 'should', 'any'];
    const words = lower.replace(/[^a-z ]/g, ' ').split(/\s+/)
      .filter(function (w) { return w.length >= 3 && STOP.indexOf(w) === -1; });
    const faq = FAQ.map(function (f, i) {
      const hay = (f.q + ' ' + f.tags).toLowerCase();
      const score = words.reduce(function (acc, w) { return acc + (hay.indexOf(w) !== -1 ? 1 : 0); }, 0);
      return { i: i, score: score };
    }).sort(function (a, b) { return b.score - a.score; })[0];
    if (faq && faq.score >= 2) return { intent: 'faq', faq: FAQ[faq.i] };

    return { intent: 'unknown' };
  };

  /** "plan 3 days in Goa from 12 Jan", "weekend in Manali", "itinerary for Jaipur" */
  function parsePlanTrip(text, lower) {
    const likeLast = /\b(like last time|same as last|like my last|last trip|again like)\b/.test(lower);
    const asksPlan = likeLast || /\b(plan|create|make|build|generate|prepare|suggest|design|arrange)\b/.test(lower) ||
      /\b(itinerary|holiday|vacation|tour)\b/.test(lower) ||
      /\b(\d+\s*(day|days|nights?)|weekend)\b/.test(lower);
    if (!asksPlan) return null;
    if (/\b(trip|itinerary|holiday|vacation)\b/.test(lower) === false && /\bplan\b/.test(lower) === false) return null;

    // days
    let days = null;
    const dm = /(\d{1,2})\s*(day|days|nights?)/.exec(lower);
    if (dm) days = Math.max(1, Math.min(14, parseInt(dm[1], 10)));
    if (/\bweekend\b/.test(lower) && !days) days = /long weekend/.test(lower) ? 3 : 2;

    // place: "in <place>", "to <place>", "for <place>", "of <place>"
    let place = '';
    const pm = /\b(?:in|to|for|of|at)\s+([a-z][a-z .'-]{2,30}?)(?=\s+(?:from|starting|on|for|with|by|like|same|again|itinerary|trip|holiday|vacation|in|to)\b|\s*$|[,.!?])/.exec(lower);
    if (pm) place = titleCase(pm[1].trim());
    if (!place) {
      // "goa itinerary", "manali trip"
      const tm = /^\s*([a-z][a-z .'-]{2,30}?)\s+(itinerary|trip|holiday|vacation|tour)\b/.exec(lower);
      if (tm) place = titleCase(tm[1].trim());
    }
    if (likeLast && /^(plan|like|my|last|same|again|the|trip|itinerary)\b/i.test(place || '')) place = '';
    if (!place && !likeLast) return null;
    if (/^(a|an|the|my|our|new|some|this|next)$/i.test(place)) return null;

    const when = parseWhen(text, null);
    return {
      intent: 'plan_trip',
      place: place,
      days: days || 0,
      startDate: (when && when.date) || '',
      usePast: likeLast
    };
  }

  /* ------------------------------------------------------------- execution */
  APP.assistantRun = async function (parsed) {
    const trip = APP.activeTrip();

    if (parsed.intent === 'add_activity') {
      if (!trip) return { reply: 'Open or create a trip first, then tell me what to add.' };
      let day = null;
      if (parsed.date) day = (trip.days || []).find(function (d) { return d.date === parsed.date; });
      if (!day && parsed.date) {
        const within = parsed.date >= (trip.departDate || '') && parsed.date <= (trip.returnDate || '');
        if (within) {
          day = { id: U.uid('day'), date: parsed.date, title: '', location: trip.city || '', photo: '', notes: '', activities: [] };
          trip.days.push(day);
          trip.days.sort(function (a, b) { return a.date < b.date ? -1 : 1; });
        }
      }
      if (!day) day = APP.currentDay(trip) || (trip.days || [])[0];
      if (!day) return { reply: 'This trip has no days yet — add dates to the trip first.' };

      const act = {
        id: U.uid('act'), title: parsed.title || 'Untitled activity', category: parsed.category,
        description: '', duration: '', location: parsed.location || '', address: '',
        lat: null, lng: null, mapLink: '', startDate: day.date, startTime: parsed.time || '',
        endDate: day.date, endTime: '', estCost: parsed.cost || '', actCost: '',
        booking: '', contact: '', photo: '', notes: '', done: false, fav: false
      };
      const place = (parsed.location && APP.placeList(trip).find(function (p) {
        return p.name.toLowerCase().indexOf(parsed.location.toLowerCase()) === 0 ||
               parsed.location.toLowerCase().indexOf(p.name.toLowerCase()) === 0;
      }));
      if (place && place.lat != null) { act.lat = place.lat; act.lng = place.lng; act.location = place.name; }

      day.activities = day.activities || [];
      day.activities.push(act);
      if (APP.sortDay) APP.sortDay(day, false);
      APP.itinDay = day.id;
      await APP.saveTrip(trip);
      APP.renderView();
      return {
        reply: 'Added <strong>' + U.esc(act.title) + '</strong> to ' + U.fmtDate(day.date) +
          (act.startTime ? ' at ' + U.fmtTime(act.startTime) : '') +
          (act.location ? ' · ' + U.esc(act.location) : '') +
          (act.estCost ? ' · ' + U.money(act.estCost, trip.currency) : '') + '.',
        undo: function () {
          day.activities = day.activities.filter(function (x) { return x.id !== act.id; });
          return APP.saveTrip(trip).then(function () { APP.renderView(); });
        }
      };
    }

    if (parsed.intent === 'add_packing') {
      if (!trip) return { reply: 'Open a trip first.' };
      if (!parsed.item) return { reply: 'What should I add to the packing list?' };
      trip.packing = trip.packing || [];
      const item = { id: U.uid('pack'), name: titleCase(parsed.item), category: 'Clothing', qty: 1, packed: false, notes: '' };
      trip.packing.push(item);
      await APP.saveTrip(trip);
      APP.renderView();
      return { reply: 'Added <strong>' + U.esc(item.name) + '</strong> to the packing list (' + trip.packing.length + ' items).',
        undo: function () {
          trip.packing = trip.packing.filter(function (x) { return x.id !== item.id; });
          return APP.saveTrip(trip).then(function () { APP.renderView(); });
        } };
    }

    if (parsed.intent === 'add_expense') {
      if (!trip) return { reply: 'Open a trip first.' };
      if (!parsed.amount) return { reply: 'How much was it? Try “add 500 rupees for lunch”.' };
      trip.expenses = trip.expenses || [];
      const exp = {
        id: U.uid('exp'), title: titleCase(parsed.title || 'Expense'), category: 'Miscellaneous',
        date: U.todayISO(), time: '', amount: parsed.amount, currency: trip.currency || 'INR',
        method: 'Cash', paidBy: (APP.AUTH.user && APP.AUTH.user.name) || '', sharedWith: [],
        planned: '', receipt: '', notes: 'Added by the assistant'
      };
      trip.expenses.push(exp);
      await APP.saveTrip(trip);
      APP.renderView();
      return { reply: 'Logged <strong>' + U.money(exp.amount, exp.currency) + '</strong> for ' + U.esc(exp.title) + '.',
        undo: function () {
          trip.expenses = trip.expenses.filter(function (x) { return x.id !== exp.id; });
          return APP.saveTrip(trip).then(function () { APP.renderView(); });
        } };
    }

    if (parsed.intent === 'query_day') {
      if (!trip) return { reply: 'Open a trip first.' };
      let day = null;
      if (parsed.when && parsed.when.date) day = (trip.days || []).find(function (d) { return d.date === parsed.when.date; });
      if (!day) day = APP.currentDay(trip);
      if (!day) return { reply: 'No days planned yet.' };
      const list = (day.activities || []);
      if (!list.length) return { reply: 'Nothing planned for ' + U.fmtDate(day.date) + ' yet.' };
      return {
        reply: '<strong>' + U.fmtDate(day.date) + '</strong> — ' + list.length + ' item(s):' +
          '<ul style="margin:6px 0 0 18px">' + list.map(function (a) {
            return '<li>' + (a.startTime ? U.fmtTime(a.startTime) + ' · ' : '') + U.esc(a.title) +
              (a.location ? ' <span class="muted">(' + U.esc(a.location) + ')</span>' : '') + '</li>';
          }).join('') + '</ul>'
      };
    }

    if (parsed.intent === 'query_money') {
      if (!trip) return { reply: 'Open a trip first.' };
      const spent = (trip.expenses || []).reduce(function (s, e) { return s + U.num(e.amount); }, 0);
      const budget = U.num(trip.budget);
      return { reply: 'Spent <strong>' + U.money(spent, trip.currency) + '</strong>' +
        (budget ? ' of ' + U.money(budget, trip.currency) + ' — ' + U.money(Math.max(0, budget - spent), trip.currency) + ' left.' : '. No budget set yet.') };
    }

    if (parsed.intent === 'query_packing') {
      if (!trip) return { reply: 'Open a trip first.' };
      const list = trip.packing || [];
      const left = list.filter(function (x) { return !x.packed; });
      if (!list.length) return { reply: 'The packing list is empty — say “pack a power bank” to start it.' };
      return { reply: left.length
        ? left.length + ' of ' + list.length + ' still to pack: ' + left.slice(0, 8).map(function (x) { return U.esc(x.name); }).join(', ') + (left.length > 8 ? '…' : '')
        : 'Everything on the packing list is packed.' };
    }

    if (parsed.intent === 'navigate') {
      APP.setRoute(parsed.route);
      return { reply: parsed.reply };
    }

    if (parsed.intent === 'faq') {
      return { reply: '<strong>' + parsed.faq.q + '</strong><br>' + parsed.faq.a,
        link: { label: 'Open the manual', route: 'manual' } };
    }

    if (parsed.intent === 'help') {
      return { reply: 'I can add activities, expenses and packing items, answer questions about the app, and open any section.<br>' +
        'Try: <em>add sunset at the beach tomorrow 6pm</em> · <em>add 500 rupees for lunch</em> · <em>pack a power bank</em> · ' +
        '<em>what is planned on day 2</em> · <em>how much have I spent</em> · <em>open budget</em>.<br>' +
        'Or plan a whole trip: <em>plan 3 days in Goa</em> · <em>weekend in Manali</em> · <em>plan like my last trip</em>. Tap the microphone to speak.' };
    }

    if (parsed.intent === 'plan_trip') {
      const dest = APP.findDestination(parsed.place);
      let past = APP.pastVisitFor(parsed.place);
      if (!past && parsed.usePast && !parsed.place) {
        const withDays = (APP.trips || []).filter(function (t) { return t && (t.days || []).length; });
        withDays.sort(function (a, b) { return (a.updatedAt || '') < (b.updatedAt || '') ? 1 : -1; });
        past = withDays[0] || null;
      }
      if (!dest && !past) {
        return { reply: 'I do not know <strong>' + U.esc(parsed.place || 'that place') + '</strong> yet. ' +
          'Try one of: ' + APP.plannerPlaces().join(' · ') + '.<br>Or say <em>plan like my last trip</em> and I will reuse a trip you already have.' };
      }
      try {
        let trip;
        let how;
        if (past && (parsed.usePast || !dest)) {
          trip = await APP.buildFromPastVisit({ source: past, days: parsed.days || 0, startDate: parsed.startDate || '' });
          how = 'from your earlier trip “' + U.esc(past.title || 'trip') + '”';
        } else {
          trip = await APP.buildItinerary({ dest: dest, days: parsed.days || 0, startDate: parsed.startDate || '' });
          how = 'from my ' + U.esc(dest.name) + ' plan';
        }
        APP.prefs.activeTripId = trip.id;
        APP.savePrefs();
        APP.itinDay = (trip.days[0] || {}).id || null;
        APP.setRoute('itinerary');
        APP.renderTripSwitch && APP.renderTripSwitch();
        APP.renderView();
        const acts = APP.allActivities(trip).length;
        const est = acts ? (trip.days || []).reduce(function (s, d) { return s + (d.activities || []).reduce(function (x, a) { return x + U.num(a.estCost); }, 0); }, 0) : 0;
        return {
          reply: 'Built <strong>' + U.esc(trip.title) + '</strong> — ' + trip.days.length + ' day' + (trip.days.length === 1 ? '' : 's') +
            ', ' + acts + ' activities, estimated ' + U.money(est, trip.currency) + ' (budget ' + U.money(U.num(trip.budget), trip.currency) + '), ' +
            how + '. Packing list is started too. Open the Itinerary tab to adjust anything.',
          undo: async function () {
            await APP.removeTrip(trip.id);
            APP.renderView();
          }
        };
      } catch (e) {
        return { reply: 'I could not build that trip: ' + U.esc(e.message) };
      }
    }

    if (parsed.intent === 'new_trip') {
      return { reply: 'Creating a trip is a few fields — I would rather open the form than guess dates. Opening it now, with ' +
        (parsed.place ? '<strong>' + U.esc(parsed.place) + '</strong> filled in.' : 'the details blank.'),
        link: { label: 'New trip', action: 'new-trip' } };
    }

    return { reply: 'I did not catch that. I can add activities, expenses and packing items, answer app questions, or open a section — ' +
      'for example <em>add temple visit on day 2 at 7am</em>.' };
  };

  /* ---------------------------------------------------------------- chat UI */
  const chat = (APP.assistantChat = { messages: [], busy: false });

  function bubble(m) {
    if (m.role === 'user') {
      return '<div class="chat-row me"><div class="chat-bubble">' + U.esc(m.text) + '</div></div>';
    }
    return '<div class="chat-row bot"><div class="chat-avatar">' + APP.ico('globe') + '</div>' +
      '<div class="chat-bubble">' + m.html + (m.undo ? ' <button class="btn btn-sm" data-act="assist-undo" data-i="' + m.i + '">Undo</button>' : '') +
      (m.link ? ' <button class="btn btn-sm" data-act="assist-link" data-route="' + U.attr(m.link.route || '') + '" data-action="' + U.attr(m.link.action || '') + '">' + U.esc(m.link.label) + '</button>' : '') +
      '</div></div>';
  }

  APP.assistantSay = function (html, extra) {
    chat.messages.push(Object.assign({ role: 'bot', html: html, i: chat.messages.length }, extra || {}));
  };

  APP.assistantAsk = async function (text) {
    const value = clean(text);
    if (!value) return;
    chat.messages.push({ role: 'user', text: value, i: chat.messages.length });
    APP.renderChat();
    const parsed = APP.assistantParse(value, APP.activeTrip());
    let res;
    try { res = await APP.assistantRun(parsed); } catch (e) { res = { reply: 'Something went wrong: ' + U.esc(e.message) }; }
    APP.assistantSay(res.reply, { undo: res.undo, link: res.link });
    APP.renderChat();
    if (APP.prefs.assistantSpeak && window.speechSynthesis) {
      try {
        const plain = res.reply.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
        speechSynthesis.speak(new SpeechSynthesisUtterance(plain.slice(0, 300)));
      } catch (e) { /* speech is optional */ }
    }
  };

  APP.renderChat = function () {
    const box = document.getElementById('chat-log');
    if (!box) return;
    if (!chat.messages.length) {
      box.innerHTML = '<div class="chat-row bot"><div class="chat-avatar">' + APP.ico('globe') + '</div>' +
        '<div class="chat-bubble">Hi! I can add activities, expenses and packing items, answer questions about the app, and open any section. ' +
        'Try <em>add sunrise at Marina Beach tomorrow 6am</em> or tap the microphone.</div></div>';
    } else {
      box.innerHTML = chat.messages.map(bubble).join('');
    }
    box.scrollTop = box.scrollHeight;
  };

  /* ------------------------------------------------------------------- view */
  APP.views.assistant = function () {
    const t = APP.activeTrip();
    const examples = [
      'add sunrise at Marina Beach tomorrow 6am',
      'add temple visit on day 2 at 7am',
      'add 500 rupees for lunch',
      'pack a power bank',
      'what is planned on day 2',
      'how much have I spent',
      'how do I export to PDF',
      'open budget'
    ];
    let html = '<div class="card" style="margin-bottom:16px"><div class="row" style="gap:12px">' +
      '<div style="flex:1 1 240px;min-width:0"><h2>Assistant</h2>' +
      '<p class="muted small">Type or speak — it adds things to your itinerary and answers questions. It runs on this device: no account, no key, nothing sent anywhere.</p></div>' +
      '<label class="checkline" style="flex:none"><input type="checkbox" id="assist-speak"' + (APP.prefs.assistantSpeak ? ' checked' : '') + '> Read replies aloud</label>' +
      '</div></div>';

    html += '<div class="split"><div class="card" style="padding:0;overflow:hidden">' +
      '<div class="chat-log" id="chat-log"></div>' +
      '<div class="chat-input"><input type="text" id="chat-text" placeholder="' + (t ? 'Add something to ' + U.attr(t.title) + '…' : 'Ask me anything about the app…') + '" autocomplete="off">' +
        '<button class="icon-btn" data-act="assist-mic" id="assist-mic" title="Speak your command">' + APP.ico('mic') + '</button>' +
        '<button class="btn btn-primary" data-act="assist-send">' + APP.ico('arrow-right') + '</button></div>' +
      '</div>';

    html += '<div class="stack">' +
      '<div class="card"><div class="card-head"><h3 style="font-size:.95rem">Try saying</h3></div>' +
        '<div class="stack" style="gap:6px">' + examples.map(function (e) {
          return '<button class="btn btn-sm" style="justify-content:flex-start;text-align:left" data-act="assist-example" data-text="' + U.attr(e) + '">' + U.esc(e) + '</button>';
        }).join('') + '</div></div>' +
      '<div class="card"><div class="card-head"><h3 style="font-size:.95rem">Voice</h3></div>' +
        '<p class="small muted" style="margin:0">The microphone uses your device speech recognition. It works in Chrome and in the Android app; Safari and Firefox do not offer it, so type there.</p></div>' +
      '</div></div>';

    html += '<div class="card" style="margin-top:16px"><div class="card-head"><h2>Common questions</h2>' +
      '<span class="spacer"></span><span class="chip">' + FAQ.length + '</span></div>' +
      '<div class="faq-list">' + FAQ.map(function (f, i) {
        return '<details class="faq-item"><summary>' + U.esc(f.q) + '</summary><div class="small">' + f.a + '</div></details>';
      }).join('') + '</div></div>';
    return html;
  };

  /* ---------------------------------------------------------------- actions */
  APP.actions['assist-send'] = function () {
    const input = U.byId('chat-text');
    const text = input ? input.value : '';
    if (input) input.value = '';
    APP.assistantAsk(text);
  };
  APP.actions['assist-example'] = function (el) {
    APP.assistantAsk(el.dataset.text);
  };
  APP.actions['assist-undo'] = async function (el) {
    const msg = chat.messages[Number(el.dataset.i)];
    if (msg && msg.undo) {
      await msg.undo();
      msg.undo = null;
      APP.toast('Undone.', 'ok');
      APP.renderChat();
    }
  };
  APP.actions['assist-link'] = function (el) {
    if (el.dataset.route) APP.setRoute(el.dataset.route);
    else if (el.dataset.action && APP.actions[el.dataset.action]) APP.actions[el.dataset.action]();
  };
  APP.actions['assist-mic'] = function () {
    APP.assistantListen();
  };

  APP.bindAssistant = function () {
    const input = U.byId('chat-text');
    if (input && !input._bound) {
      input._bound = true;
      input.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { e.preventDefault(); APP.actions['assist-send'](); }
      });
    }
    const speak = U.byId('assist-speak');
    if (speak && !speak._bound) {
      speak._bound = true;
      speak.addEventListener('change', function () {
        APP.prefs.assistantSpeak = speak.checked;
        APP.savePrefs();
      });
    }
    APP.renderChat();
  };

  /* ----------------------------------------------------------------- voice */
  APP.assistantListen = function () {
    const micBtn = U.byId('assist-mic');
    const setState = function (on) {
      if (micBtn) micBtn.classList.toggle('recording', !!on);
    };

    // Android host: native speech recogniser (WebView has no Web Speech API)
    if (window.TIBNativeVoice && window.TIBNativeVoice.start) {
      setState(true);
      try { window.TIBNativeVoice.start(); } catch (e) { setState(false); APP.toast('Voice is not available: ' + e.message, 'err'); }
      return;
    }

    const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SR) {
      return APP.toast('This browser has no speech recognition — type instead, or use the Android app.', '', 6000);
    }
    const rec = new SR();
    rec.lang = navigator.language || 'en-IN';
    rec.interimResults = false;
    rec.maxAlternatives = 1;
    setState(true);
    rec.onresult = function (e) {
      const text = e.results[0][0].transcript;
      setState(false);
      APP.assistantAsk(text);
    };
    rec.onerror = function (e) {
      setState(false);
      APP.toast(e.error === 'not-allowed' ? 'Microphone permission was denied.' : 'Could not hear that — try again.', 'err', 5000);
    };
    rec.onend = function () { setState(false); };
    try { rec.start(); } catch (e) { setState(false); }
  };

  // called from the Android host when recognition finishes
  window.TIBVoiceResult = function (text) {
    const micBtn = U.byId('assist-mic');
    if (micBtn) micBtn.classList.remove('recording');
    if (text) APP.assistantAsk(text);
  };
  window.TIBVoiceError = function (message) {
    const micBtn = U.byId('assist-mic');
    if (micBtn) micBtn.classList.remove('recording');
    APP.toast(message || 'Could not hear that.', 'err', 5000);
  };
})();
