/* =====================================================================
   Wiring: delegated actions, per-view bindings, boot
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;

  const TRIP_ROUTES = ['itinerary', 'travellers', 'destinations', 'transport', 'accommodation',
    'food', 'budget', 'shopping', 'packing', 'documents', 'calendar', 'gallery', 'notes'];

  APP.afterRender = function (route) {
    if (APP.applyReadOnly) {
      const trip = APP.activeTrip && APP.activeTrip();
      const readOnly = !!trip && APP.canEdit && !APP.canEdit(trip) && TRIP_ROUTES.indexOf(route) !== -1;
      document.body.classList.toggle('readonly', readOnly);
    }
    if (route !== 'budget') APP.destroyCharts();
    switch (route) {
      case 'itinerary': APP.bindTimelineDnD(); break;
      case 'trips': APP.bindTripFilters(); break;
      case 'assistant': APP.bindAssistant(); break;
      case 'budget': APP.drawBudgetCharts(); break;
      case 'destinations': APP.initMap(); break;
      case 'settings': APP.bindSettings(); break;
      case 'gallery': APP.bindGallery(); break;
      case 'calendar': APP.bindCalendar(); break;
      case 'io': APP.bindIO && APP.bindIO(); break;
      case 'admin':
        if (APP.isAdmin && APP.isAdmin() && APP.loadAdminUsers && !APP.adminState.users) {
          APP.loadAdminUsers().then(function () { if (APP.route === 'admin') APP.renderView(); });
        }
        break;
      default: break;
    }
  };

  function fire(el, e) {
    if (!el) return;
    // a modal may bind its own buttons; those are marked so they do not fire twice
    if (el.closest('.modal') && el.dataset.own === '1') return;
    const name = el.dataset.act;
    const fn = APP.actions[name];
    if (!fn) { console.warn('No action:', name); return; }
    if (e) e.preventDefault();
    try {
      fn(el, e);
    } catch (err) {
      console.error('Action failed:', name, err);
      APP.toast('Something went wrong: ' + err.message, 'err', 5000);
    }
  }

  document.addEventListener('click', function (e) {
    const el = e.target.closest ? e.target.closest('[data-act]') : null;
    if (el) fire(el, e);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    const el = e.target.closest ? e.target.closest('[data-act][role="button"], .trip-card[data-act]') : null;
    if (el && !el.closest('.modal')) { e.preventDefault(); fire(el, e); }
  });

  // global safety net: never leave a silent failure in the console
  window.addEventListener('error', function (ev) {
    if (ev && ev.message && /ResizeObserver/.test(ev.message)) return;
    console.error('Unhandled error:', ev.message);
  });
  window.addEventListener('unhandledrejection', function (ev) {
    console.error('Unhandled promise rejection:', ev.reason);
  });

  APP.ready = APP.boot();
  window.addEventListener('DOMContentLoaded', function () {});
  APP.ready.then(function () {
    if (APP.AUTH && APP.AUTH.user && !APP.trips.length) {
      APP.toast('Welcome, ' + (APP.AUTH.user.name || '').split(' ')[0] + ' — create a trip or load the sample one from the sidebar.', 'ok', 5000);
    }
  });
})();

