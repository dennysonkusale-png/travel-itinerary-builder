/* =====================================================================
   User manual — in-app guide, printable
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, AUTH = APP.AUTH;

  const SECTIONS = [
    { id: 'start', title: 'Getting started' },
    { id: 'accounts', title: 'Accounts & signing in' },
    { id: 'trips', title: 'Creating a trip' },
    { id: 'itinerary', title: 'Building the itinerary' },
    { id: 'planners', title: 'Travellers, food, stays, transport' },
    { id: 'budget', title: 'Budget & expenses' },
    { id: 'extras', title: 'Shopping, packing, documents, notes' },
    { id: 'export', title: 'Exporting your itinerary' },
    { id: 'email', title: 'Emailing an export' },
    { id: 'backup', title: 'Backups & moving devices' },
    { id: 'offline', title: 'Offline use & installing' },
    { id: 'admin', title: 'For administrators', adminOnly: true },
    { id: 'help', title: 'Troubleshooting' }
  ];

  function sec(id, title, body) {
    return '<section class="manual-sec" id="m-' + id + '"><h2>' + U.esc(title) + '</h2>' + body + '</section>';
  }
  function steps(items) {
    return '<ol class="manual-steps">' + items.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ol>';
  }
  function note(txt, kind) {
    return '<div class="banner ' + (kind || '') + '" style="margin:10px 0">' + APP.ico(kind === 'warn' ? 'alert' : 'info') + '<div>' + txt + '</div></div>';
  }

  APP.views.manual = function () {
    const admin = APP.isAdmin();
    const sections = SECTIONS.filter(function (s) { return !s.adminOnly || admin; });
    let html = '<div class="card manual-head" style="margin-bottom:16px"><div class="row" style="gap:12px">' +
      '<div style="flex:1 1 260px;min-width:0"><h2>User manual</h2>' +
      '<div class="small muted">Everything a traveller needs: accounts, trips, the daily plan, exports and backups. About 8 minutes to read.</div></div>' +
      '<div class="row" style="gap:6px">' +
        '<button class="btn" data-act="manual-print">' + APP.ico('printer') + ' Print</button>' +
        '<button class="btn btn-primary" data-act="manual-start">' + APP.ico('plus') + ' Create a trip</button>' +
      '</div></div></div>';

    html += '<div class="manual-layout">';
    html += '<nav class="card manual-toc" aria-label="Manual contents"><div class="small muted" style="margin-bottom:6px">Contents</div>' +
      sections.map(function (s) { return '<a href="#m-' + s.id + '">' + U.esc(s.title) + '</a>'; }).join('') + '</nav>';

    html += '<div class="stack">';

    html += sec('start', 'Getting started', '<p>The app has four moving parts:</p>' +
      '<ul class="manual-list">' +
      '<li><strong>My Trips</strong> — every journey you plan, with its dates, budget and status.</li>' +
      '<li><strong>Itinerary</strong> — the heart of the app: one timeline per day with exact times, places and costs.</li>' +
      '<li><strong>Planners</strong> — travellers, food, stays, transport, budget, shopping, packing, documents, notes.</li>' +
      '<li><strong>Import / Export</strong> — reports (PDF, Word, PowerPoint), data files and backups.</li>' +
      '</ul>' +
      note('Your trips are saved automatically as you type or press Save. The badge in the top bar shows “Saved …” with the time.') +
      '<p class="small muted">Tip: the <strong>Load sample trip</strong> button at the bottom of the sidebar creates a labelled 5-day example you can edit or delete.</p>');

    html += sec('accounts', 'Accounts & signing in',
      '<p>' + (AUTH.mode === 'server'
        ? 'This copy of the app is connected to your server, so an account works on any device you sign in from.'
        : 'This copy runs entirely in your browser. Accounts live on this device only — nothing is uploaded.') + '</p>' +
      steps([
        'Press <strong>Create account</strong>, enter your name and email, and choose a password (8 characters or more).',
        'The <strong>first account</strong> on a fresh install becomes the administrator. Later accounts are members.',
        'Sign in with your email and password. If an account was created without a password, you can open it straight from the account list.',
        'Use the account button at the top right to change your name, email, default export format or password, or to sign out.'
      ]) +
      note('A password protects your trips from other people using the same browser. ' +
        (AUTH.mode === 'server' ? 'On the server, passwords are hashed with scrypt and never stored as text.' : 'Locally, passwords are stored as PBKDF2-SHA256 hashes — still, anyone with access to this browser profile can read the trip data itself, so keep sensitive documents in an encrypted backup.'), 'warn'));

    html += sec('trips', 'Creating a trip',
      steps([
        'Press <strong>Create New Trip</strong> on the dashboard (or <strong>My Trips → New trip</strong>).',
        'Give it a title, pick a category, and set the destination: country, region, city.',
        'Set the departure and return dates and times. The app creates one day per date automatically.',
        'Add a budget and currency if you want the spending tracker to compare against a plan.',
        'Upload a cover photo (optional) and press <strong>Create trip</strong>.'
      ]) +
      '<p class="small muted">Every field stays editable: open <strong>Edit trip</strong> any time. Changing dates adds or removes days but never deletes a day that already has activities.</p>' +
      '<p class="small muted">From the trip menu (⋮ on a trip card) you can duplicate a trip, save it as a reusable template, favourite it, archive it, export it or delete it.</p>');

    html += sec('itinerary', 'Building the itinerary',
      steps([
        'Open a trip → <strong>Itinerary</strong>. The day strip at the top switches between days.',
        'Press <strong>Add activity</strong>, or use a quick-add button on the right (Sightseeing, Meal, Hotel, Transport, Shopping, Other).',
        'Fill the title, category, times, location and costs. Times are exact — the timeline sorts by them.',
        'Drag a card up or down to reorder the day, or open an activity and change <strong>Belongs to day</strong> to move it to another date.',
        'Tick the check mark to mark it done, the star to favourite it.'
      ]) +
      '<p class="small muted">Each day header shows the number of activities, the estimated cost and how many are done. <strong>Sort by time</strong> restores chronological order after manual dragging. <strong>Route</strong> estimates driving distance between that day’s pinned activities.</p>' +
      note('Set latitude/longitude on activities (or use <strong>Find coordinates</strong> in Destinations) to place them on the map and enable route estimates.'));

    html += sec('planners', 'Travellers, food, stays, transport',
      '<ul class="manual-list">' +
      '<li><strong>Travellers</strong> — add each person with type (adult/child/senior), contact and emergency contact. One person is the organiser; the app uses them as the default payer.</li>' +
      '<li><strong>Food Planner</strong> — breakfast through late-night, with reservation details, costs, favourites, dietary notes and a must-try dish list.</li>' +
      '<li><strong>Accommodation</strong> — check-in/out times, rooms, guests, booking reference, payment status and cancellation policy.</li>' +
      '<li><strong>Transport</strong> — flights, trains, buses, taxis, ferries and cruises, with references, seats, terminals and ticket attachments.</li>' +
      '<li><strong>Destinations</strong> — the places you visit; they feed the map, the route line and your favourites.</li>' +
      '</ul>' +
      '<p class="small muted">Anything you add here also appears in the Travel Calendar and in the exported report.</p>');

    html += sec('budget', 'Budget & expenses',
      steps([
        'Open <strong>Budget & Expenses</strong> and press <strong>Edit budget</strong> to set the total, a daily budget and an emergency fund.',
        'Record each expense with date, category, amount, payment method and who paid.',
        'Mark who shared it — the app splits that expense equally and shows each traveller’s balance.',
        'Watch the doughnut (by category) and the daily bars; a warning appears at 80% of the budget and when it is exceeded.'
      ]) +
      '<p class="small muted">The converter shows live ECB reference rates with the rate date. Amounts you stored are never rewritten.</p>');

    html += sec('extras', 'Shopping, packing, documents, notes',
      '<ul class="manual-list">' +
      '<li><strong>Shopping & Goodies</strong> — souvenirs with quantity, estimated and actual price, priority and a purchased checkbox.</li>' +
      '<li><strong>Packing Checklist</strong> — start from a template (weekend, beach, business, trekking), tick items off and watch the percentage.</li>' +
      '<li><strong>Documents</strong> — attach tickets, hotel confirmations, insurance and visa papers. They stay in this browser and are included in backups.</li>' +
      '<li><strong>Notes & Reminders</strong> — notebook entries, emergency numbers, local customs and dated reminders (browser notifications if you allow them).</li>' +
      '<li><strong>Photo Gallery</strong> — trip photos with captions; activity photos appear automatically.</li>' +
      '</ul>' +
      note('Documents are stored unencrypted in this browser. Do not keep passport scans on a shared device, and use an encrypted backup when you move them.', 'warn'));

    html += sec('export', 'Exporting your itinerary',
      '<p>Open <strong>Import / Export</strong>. Choose what to include, pick a format, then press Export. The file downloads to your device.</p>' +
      '<div class="table-wrap"><table class="data"><thead><tr><th>Format</th><th>Use it for</th><th>Keeps everything?</th></tr></thead><tbody>' +
      '<tr><td><strong>PDF</strong></td><td>Sending to family, printing, offline reading</td><td>No — a readable report</td></tr>' +
      '<tr><td><strong>Word (DOCX)</strong></td><td>Editing text in Word</td><td>No — text and tables</td></tr>' +
      '<tr><td><strong>PowerPoint (PPTX)</strong></td><td>Presenting a trip to a group</td><td>No — slides</td></tr>' +
      '<tr><td><strong>HTML</strong></td><td>A single printable page</td><td>No — report</td></tr>' +
      '<tr><td><strong>Excel (XLSX)</strong></td><td>Budgets and lists in a spreadsheet</td><td>Tabular only</td></tr>' +
      '<tr><td><strong>CSV</strong></td><td>Importing rows into another tool</td><td>Tabular only</td></tr>' +
      '<tr><td><strong>JSON</strong></td><td>Moving data to another device or app</td><td><strong>Yes</strong></td></tr>' +
      '<tr><td><strong>ZIP backup</strong></td><td>Full backup with photos and documents</td><td><strong>Yes</strong>, with checksums</td></tr>' +
      '<tr><td><strong>Calendar (ICS)</strong></td><td>Google Calendar, Apple Calendar, Outlook</td><td>Events only</td></tr>' +
      '<tr><td><strong>XML / YAML</strong></td><td>Feeding another system</td><td><strong>Yes</strong></td></tr>' +
      '</tbody></table></div>' +
      '<p class="small muted">Your default format is remembered for this account, so the Export Centre opens on the one you use most. Change it under the account button → <em>Account &amp; export settings</em>.</p>' +
      '<p class="small muted">Report options let you add a cover page, choose A4 or Letter, portrait or landscape, page numbers, header and footer text, and include or exclude sections.</p>');

    html += sec('email', 'Emailing an export',
      '<p>Tick <strong>Email me a copy</strong> in the Export Centre before exporting, or press the mail button on the finished export.</p>' +
      (AUTH.mode === 'server'
        ? '<p>The server sends the file as an email attachment to the address on your account. If the server has no mail settings yet, the message is queued in <code>data/outbox/</code> and the app tells you so.</p>'
        : '<p>Without a server, the browser cannot send attachments by itself. The app will either open your phone’s share sheet with the file attached, or download the file and open a draft addressed to you — you then attach the downloaded file and send. Nothing is sent automatically.</p>') +
      note('Emails always go to the address on your own account, so an export cannot be sent to a stranger by mistake.'));

    html += sec('backup', 'Backups & moving devices',
      steps([
        'Import / Export → <strong>Backups</strong> → <strong>Back up everything</strong> (or just the current trip).',
        'Optionally set a password: the package is then encrypted with AES-256-GCM, and the password is never stored.',
        'Keep the ZIP somewhere safe — cloud storage, a pen drive, your email drafts.',
        'To restore: <strong>Restore backup</strong> → choose the ZIP → the package is validated (checksums, schema version) before anything changes.',
        'Choose how duplicates are handled: merge, replace, skip or keep both.'
      ]) +
      note('A damaged or tampered package is refused rather than half-restored. If you lose an encrypted backup’s password, the file cannot be opened.', 'warn'));

    html += sec('offline', 'Offline use & installing',
      '<p>Everything except maps, weather, currency rates and route estimates works with no connection. Trips are stored locally first, so you can keep planning on a flight.</p>' +
      '<p>To install the app: open it from a web address (not a file), then use the browser’s <strong>Install</strong> icon, or the menu → <em>Add to Home screen</em> on a phone. It then opens full-screen and works offline.</p>');

    if (admin) {
      html += sec('admin', 'For administrators',
        '<p>As an administrator you have an extra <strong>Admin dashboard</strong> in the sidebar and in your account menu.</p>' +
        '<ul class="manual-list">' +
        '<li>See every account, when it was created, when it last signed in, and how many trips and activities it holds.</li>' +
        '<li>Promote a member to administrator, or remove admin rights.</li>' +
        '<li>Disable an account: it keeps its trips but cannot sign in. Enable it again at any time.</li>' +
        '<li>Reset a password (local accounts only) or delete an account together with its trips.</li>' +
        '<li>Export all accounts into a single JSON file for archival or migration.</li>' +
        '</ul>' +
        note('You never see another person’s password. Deleting an account is permanent — export first if the data might be needed.'));
    }

    html += sec('help', 'Troubleshooting',
      '<div class="stack" style="gap:8px">' +
      '<div class="item"><span class="ico">' + APP.ico('alert') + '</span><span class="body"><strong>“Could not save” or data disappears after closing</strong>' +
        '<span class="meta"><span>Private/incognito windows block storage. Use a normal window, and check Settings → About shows IndexedDB.</span></span></span></div>' +
      '<div class="item"><span class="ico">' + APP.ico('globe') + '</span><span class="body"><strong>Map is grey, weather or rates fail</strong>' +
        '<span class="meta"><span>Those features need internet. Everything else keeps working.</span></span></span></div>' +
      '<div class="item"><span class="ico">' + APP.ico('file') + '</span><span class="body"><strong>PDF button opens a print page</strong>' +
        '<span class="meta"><span>The PDF library could not load offline; use the print dialog’s “Save as PDF”.</span></span></span></div>' +
      '<div class="item"><span class="ico">' + APP.ico('upload') + '</span><span class="body"><strong>Import says “not valid”</strong>' +
        '<span class="meta"><span>Check the file is a JSON or ZIP backup from this app, and that it is not encrypted without its password.</span></span></span></div>' +
      '<div class="item"><span class="ico">' + APP.ico('users') + '</span><span class="body"><strong>Someone cannot sign in</strong>' +
        '<span class="meta"><span>An administrator can check the account status in the Admin dashboard and reset a local password.</span></span></span></div>' +
      '</div>' +
      '<p class="small muted" style="margin-top:12px">Version ' + APP.version + ' · ' + APP.built + ' · ' + (AUTH.mode === 'server' ? 'server accounts' : 'local accounts') + '</p>');
    html += '</div></div>';
    return html;
  };

  APP.actions['manual-print'] = function () {
    if (window.TIBAndroid) return APP.toast('Printing is not available inside the Android app.', '', 5000);
    window.print();
  };
  APP.actions['manual-start'] = function () { APP.tripForm ? APP.tripForm(null) : APP.setRoute('trips'); };
})();
