/* =====================================================================
   Plans — three free itineraries, Pro for unlimited
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, AUTH = APP.AUTH;
  APP.actions = APP.actions || {};

  APP.FREE_TRIP_LIMIT = 3;
  APP.planState = APP.planState || { info: null, loading: false };

  /* --------------------------------------------------------------- plan info */
  APP.plan = function () {
    const user = AUTH.user || {};
    const p = user.plan || {};
    const limit = p.tier === 'pro' ? null : APP.FREE_TRIP_LIMIT;
    return {
      tier: p.tier === 'pro' ? 'pro' : 'free',
      limit: limit,
      since: p.since || null,
      source: p.source || null
    };
  };
  APP.isPro = function () { return APP.plan().tier === 'pro'; };
  APP.tripCount = function () {
    return (APP.trips || []).filter(function (t) { return APP.roleOf ? APP.roleOf(t) === 'owner' : true; }).length;
  };
  APP.planRemaining = function () {
    const plan = APP.plan();
    if (plan.tier === 'pro') return Infinity;
    return Math.max(0, plan.limit - APP.tripCount());
  };
  APP.canCreateTrip = function () { return APP.planRemaining() > 0; };

  APP.planChip = function () {
    const plan = APP.plan();
    if (plan.tier === 'pro') return '<span class="chip ok">' + APP.ico('star') + ' Pro</span>';
    const used = APP.tripCount();
    return '<span class="chip' + (used >= plan.limit ? ' warn' : '') + '">' + used + ' of ' + plan.limit + ' free trips</span>';
  };

  /* ------------------------------------------------------------- the paywall */
  APP.upgradeModal = function (reason) {
    const plan = APP.plan();
    const used = APP.tripCount();
    const serverMode = AUTH.mode === 'server';
    const payments = (AUTH.serverInfo && AUTH.serverInfo.features && AUTH.serverInfo.features.payments) || false;

    APP.openModal({
      title: plan.tier === 'pro' ? 'Your plan' : 'Free plan limit reached',
      size: 'wide',
      body:
        (reason ? '<div class="banner" style="margin-bottom:12px">' + APP.ico('info') + '<div>' + U.esc(reason) + '</div></div>' : '') +
        '<div class="plan-grid">' +
          '<div class="plan-card' + (plan.tier === 'free' ? ' current' : '') + '">' +
            '<h3>Free</h3><div class="plan-price">₹0</div>' +
            '<ul class="plan-list"><li>' + APP.FREE_TRIP_LIMIT + ' itineraries</li><li>Every planning tool</li>' +
            '<li>Every export format</li><li>Backups and sharing</li></ul>' +
            (plan.tier === 'free' ? '<span class="chip">Your plan · ' + used + ' of ' + APP.FREE_TRIP_LIMIT + ' used</span>' : '') +
          '</div>' +
          '<div class="plan-card pro' + (plan.tier === 'pro' ? ' current' : '') + '">' +
            '<h3>Pro</h3><div class="plan-price">₹499 <span class="muted small">once</span></div>' +
            '<ul class="plan-list"><li><strong>Unlimited</strong> itineraries</li><li>Every planning tool</li>' +
            '<li>Every export format</li><li>Backups and sharing</li><li>Assistant and voice</li></ul>' +
            (plan.tier === 'pro' ? '<span class="chip ok">Active</span>' : '<button class="btn btn-primary btn-block" data-act="plan-buy">' + APP.ico('wallet') + ' Get Pro</button>') +
          '</div>' +
        '</div>' +
        '<div class="card" style="margin-top:14px;background:var(--panel-2)">' +
          '<div class="card-head"><h3 style="font-size:.9rem">Already have a licence key?</h3></div>' +
          '<div class="row" style="gap:8px"><input type="text" id="plan-key" placeholder="TIB-PRO-XXXX-XXXX-XXXX" style="flex:1 1 220px;text-transform:uppercase">' +
          '<button class="btn" data-act="plan-redeem">Redeem</button></div>' +
          '<p class="tiny muted" style="margin:8px 0 0">' +
            (serverMode
              ? (payments ? 'Payment is enabled on this server.' : 'Online payment is not configured on this server — an administrator can issue a key, or grant Pro from the Admin dashboard.')
              : 'Local accounts run on this device only, so Pro is unlocked by the device administrator from the Admin dashboard (or with a key from your server).') +
          '</p>' +
        '</div>',
      footer: '<button class="btn" data-close>Close</button>'
    });
  };

  APP.actions['plan-open'] = function () { APP.upgradeModal(); };

  APP.actions['plan-redeem'] = async function () {
    const input = U.byId('plan-key');
    const key = input ? input.value.trim() : '';
    if (!key) return APP.toast('Type the key you were given.', 'err');
    if (AUTH.mode !== 'server') {
      return APP.toast('Keys are checked by a server. On this device an administrator can grant Pro from the Admin dashboard.', '', 6000);
    }
    try {
      const res = await APP.API.call('/api/billing/redeem', { method: 'POST', body: { key: key } });
      AUTH.user = res.user;
      const session = APP.sessionGet ? APP.sessionGet() : null;
      if (session) { session.user = res.user; APP.sessionSet && APP.sessionSet(session); }
      APP.closeModal && APP.closeModal();
      APP.renderUserChip && APP.renderUserChip();
      APP.renderView();
      APP.toast('Pro unlocked — unlimited itineraries.', 'ok', 5000);
    } catch (e) {
      APP.toast(e.message, 'err', 6000);
    }
  };

  APP.actions['plan-buy'] = async function () {
    if (AUTH.mode !== 'server') {
      return APP.toast('Buying needs the online version. Open the site hosted on your server, or ask the administrator for a key.', '', 7000);
    }
    try {
      const order = await APP.API.call('/api/billing/checkout', { method: 'POST' });
      if (!window.Razorpay) {
        return APP.toast('Could not load the payment window — check the connection and try again.', 'err', 6000);
      }
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Travel Itinerary Builder',
        description: 'Pro — unlimited itineraries',
        order_id: order.orderId,
        prefill: { name: (AUTH.user && AUTH.user.name) || '', email: (AUTH.user && AUTH.user.email) || '' },
        handler: async function (response) {
          try {
            const res = await APP.API.call('/api/billing/payment', {
              method: 'POST',
              body: {
                orderId: response.razorpay_order_id,
                paymentId: response.razorpay_payment_id,
                signature: response.razorpay_signature
              }
            });
            AUTH.user = res.user;
            APP.renderUserChip && APP.renderUserChip();
            APP.renderView();
            APP.toast('Payment received — Pro is active.', 'ok', 6000);
          } catch (e) {
            APP.toast('Payment went through but could not be confirmed: ' + e.message, 'err', 8000);
          }
        },
        theme: { color: '#0f6fb8' }
      });
      rzp.open();
    } catch (e) {
      if (/not set up|not configured/i.test(e.message)) {
        APP.toast(e.message, '', 7000);
      } else {
        APP.toast(e.message, 'err', 6000);
      }
    }
  };

  /* ------------------------------------------------ admin: grant Pro locally */
  APP.actions['plan-grant'] = async function (el) {
    const id = el.dataset.id;
    const tier = el.dataset.tier === 'pro' ? 'pro' : 'free';
    if (AUTH.mode === 'server') {
      try {
        await APP.API.call('/api/admin/users/' + encodeURIComponent(id), { method: 'PATCH', body: { plan: tier } });
        APP.adminState.users = null;
        APP.renderView();
        APP.toast(tier === 'pro' ? 'Pro granted.' : 'Moved back to Free.', 'ok');
      } catch (e) { APP.toast(e.message, 'err', 5000); }
      return;
    }
    // local device: the administrator is the device owner
    const user = await APP.AuthDB.get(id);
    if (!user) return APP.toast('Account not found.', 'err');
    user.plan = { tier: tier, since: new Date().toISOString(), source: 'admin' };
    await APP.AuthDB.put(user);
    APP.adminState.users = null;
    APP.renderView();
    APP.toast(tier === 'pro' ? 'Pro granted on this device.' : 'Moved back to Free.', 'ok');
  };

  APP.actions['plan-issue-key'] = async function () {
    if (AUTH.mode !== 'server') {
      return APP.toast('Keys are issued by a server. On this device use “Grant Pro”.', '', 6000);
    }
    try {
      const res = await APP.API.call('/api/admin/licence', { method: 'POST', body: { plan: 'pro' } });
      const key = res.licence.key;
      APP.openModal({
        title: 'Licence key created',
        body: '<p class="small muted">Send this to the person. It works once and unlocks Pro on their account.</p>' +
          '<div class="card" style="background:var(--panel-2);text-align:center"><code style="font-size:1.05rem;letter-spacing:.06em">' + U.esc(key) + '</code></div>' +
          '<p class="tiny muted" style="margin-top:8px">They redeem it in <strong>Plan → Already have a licence key</strong>.</p>',
        footer: '<button class="btn btn-primary" data-close>Done</button>'
      });
    } catch (e) { APP.toast(e.message, 'err', 5000); }
  };

  /* ------------------------------------------------------------- enforcement */
  // one gate for every path that creates a trip: form, duplicate, import, sample
  const baseSave = APP.saveTrip;
  APP.saveTrip = function (trip, silent) {
    const known = !!(trip && (APP.trips || []).some(function (t) { return t.id === trip.id; }));
    const shared = trip && APP.roleOf && APP.roleOf(trip) !== 'owner' && !!APP.roleOf(trip);
    if (!known && !shared && !APP.canCreateTrip()) {
      APP.upgradeModal('Your free plan includes ' + APP.FREE_TRIP_LIMIT + ' itineraries. Upgrade to Pro to add more.');
      return Promise.resolve(false);
    }
    return baseSave(trip, silent);
  };

  const baseNewTrip = APP.actions['new-trip'];
  APP.actions['new-trip'] = function (el) {
    if (!APP.canCreateTrip()) {
      return APP.upgradeModal('You have used all ' + APP.FREE_TRIP_LIMIT + ' itineraries on the free plan.');
    }
    return baseNewTrip ? baseNewTrip(el) : null;
  };

  const baseDupTrip = APP.actions['dup-trip'];
  if (baseDupTrip) {
    APP.actions['dup-trip'] = function (el) {
      if (!APP.canCreateTrip()) {
        return APP.upgradeModal('Duplicating creates another itinerary — the free plan allows ' + APP.FREE_TRIP_LIMIT + '.');
      }
      return baseDupTrip(el);
    };
  }

  /* ------------------------------------------------------------ plan in menu */
  const baseUserMenu = APP.actions['user-menu'];
  if (baseUserMenu) {
    APP.actions['user-menu'] = function (el) { return baseUserMenu(el); };
  }

  /** Called after login and after any plan change. */
  APP.refreshPlan = async function () {
    if (AUTH.mode === 'server' && AUTH.user) {
      try {
        const res = await APP.API.call('/api/auth/me');
        if (res && res.user) { AUTH.user = res.user; }
      } catch (e) { /* offline: keep what we have */ }
    }
    if (APP.renderUserChip) APP.renderUserChip();
  };
})();
