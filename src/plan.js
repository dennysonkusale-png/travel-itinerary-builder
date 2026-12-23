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
  APP.TRIAL_DAYS = 30;

  APP.plan = function () {
    const user = AUTH.user || {};
    const p = user.plan || {};
    const pro = p.tier === 'pro';
    const limit = pro ? null : APP.FREE_TRIP_LIMIT;
    const since = p.since || user.createdAt || null;
    const days = p.trialDays != null ? Number(p.trialDays) : APP.TRIAL_DAYS;
    let trialEndsAt = null;
    let daysLeft = null;
    if (since && days > 0) {
      trialEndsAt = new Date(new Date(since).getTime() + days * 86400000).toISOString();
      daysLeft = Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / 86400000));
    }
    return {
      tier: pro ? 'pro' : 'free',
      limit: limit,
      since: since,
      source: p.source || null,
      trialDays: days,
      trialEndsAt: trialEndsAt,
      daysLeft: daysLeft,
      trialExpired: pro ? false : (trialEndsAt ? Date.now() > new Date(trialEndsAt).getTime() : false)
    };
  };

  /** Short sentence for chips and banners. */
  APP.trialText = function () {
    const plan = APP.plan();
    if (plan.tier === 'pro') return 'Pro · unlimited trips';
    if (!plan.trialEndsAt) return APP.tripCount() + ' of ' + plan.limit + ' free trips';
    if (plan.trialExpired) return 'Free trial ended';
    const trips = APP.tripCount();
    return trips + ' of ' + plan.limit + ' trips · ' + plan.daysLeft + ' day' + (plan.daysLeft === 1 ? '' : 's') + ' left';
  };
  APP.isPro = function () { return APP.plan().tier === 'pro'; };
  APP.tripCount = function () {
    return (APP.trips || []).filter(function (t) { return APP.roleOf ? APP.roleOf(t) === 'owner' : true; }).length;
  };
  APP.planRemaining = function () {
    const plan = APP.plan();
    if (plan.tier === 'pro') return Infinity;
    if (plan.trialExpired) return 0;
    return Math.max(0, plan.limit - APP.tripCount());
  };
  APP.canCreateTrip = function () { return APP.planRemaining() > 0; };

  /** Why creating a trip is blocked, in plain words ('' when it is not). */
  APP.planBlockReason = function () {
    const plan = APP.plan();
    if (plan.tier === 'pro') return '';
    if (plan.trialExpired) return 'Your ' + plan.trialDays + '-day free trial ended on ' + U.fmtDate(String(plan.trialEndsAt).slice(0, 10)) + '. Your trips stay available — Pro lets you add more.';
    if (APP.tripCount() >= plan.limit) return 'You have used all ' + plan.limit + ' free trips. Pro removes the limit.';
    return '';
  };

  APP.planChip = function () {
    const plan = APP.plan();
    if (plan.tier === 'pro') return '<span class="chip ok">' + APP.ico('star') + ' Pro</span>';
    const warn = APP.tripCount() >= plan.limit || plan.trialExpired || (plan.daysLeft != null && plan.daysLeft <= 7);
    return '<span class="chip' + (warn ? ' warn' : '') + '">' + U.esc(APP.trialText()) + '</span>';
  };

  /* ------------------------------------------------------------- the paywall */
  APP.upgradeModal = function (reason) {
    const planNow = APP.plan();
    if (!reason) reason = APP.planBlockReason();
    const plan = APP.plan();
    const used = APP.tripCount();
    const serverMode = AUTH.mode === 'server';
    const payments = (AUTH.serverInfo && AUTH.serverInfo.features && AUTH.serverInfo.features.payments) || false;

    APP.openModal({
      title: plan.tier === 'pro' ? 'Your plan' : (plan.trialExpired ? 'Your free trial has ended' : 'Free plan limit reached'),
      size: 'wide',
      body:
        (reason ? '<div class="banner" style="margin-bottom:12px">' + APP.ico('info') + '<div>' + U.esc(reason) + '</div></div>' : '') +
        '<div class="plan-grid">' +
          '<div class="plan-card' + (plan.tier === 'free' ? ' current' : '') + '">' +
            '<h3>Free</h3><div class="plan-price">₹0</div>' +
            '<ul class="plan-list"><li>' + APP.FREE_TRIP_LIMIT + ' itineraries</li>' +
            '<li>' + (plan.trialDays || APP.TRIAL_DAYS) + ' days to try everything</li><li>Every planning tool</li>' +
            '<li>Every export format</li><li>Backups and sharing</li></ul>' +
            (plan.tier === 'free' ? '<span class="chip' + (plan.trialExpired ? ' warn' : '') + '">' + U.esc(APP.trialText()) + '</span>' : '') +
          '</div>' +
          '<div class="plan-card pro' + (plan.tier === 'pro' ? ' current' : '') + '">' +
            '<h3>Pro</h3><div class="plan-price">₹499 <span class="muted small">once</span></div>' +
            '<ul class="plan-list"><li><strong>Unlimited</strong> itineraries</li><li>Every planning tool</li>' +
            '<li>Every export format</li><li>Backups and sharing</li><li>Assistant and voice</li></ul>' +
            (plan.tier === 'pro' ? '<span class="chip ok">Active</span>'
              : '<button class="btn btn-primary btn-block" data-act="plan-buy">' + APP.ico('wallet') + ' Get Pro' +
                (serverMode && payments ? '' : '') + '</button>' +
                '<p class="tiny muted" style="margin:6px 0 0;text-align:center">' +
                (plan.trialExpired ? 'Your trips stay readable and exportable.' : 'Keep everything you have built.') + '</p>') +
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

  /** Dashboard banner: only when the trial is ending or has ended. */
  APP.trialBanner = function () {
    const plan = APP.plan();
    if (plan.tier === 'pro') return '';
    if (!plan.trialExpired && (plan.daysLeft == null || plan.daysLeft > 7)) return '';
    return '<div class="card reminder-card" style="margin-bottom:16px"><div class="row" style="gap:10px">' +
      '<span class="ico" style="flex:none">' + APP.ico('star') + '</span>' +
      '<div style="flex:1 1 240px"><strong>' +
        (plan.trialExpired ? 'Your free trial has ended' : plan.daysLeft + ' day' + (plan.daysLeft === 1 ? '' : 's') + ' left in your trial') +
      '</strong><p class="small muted" style="margin:4px 0 0">' +
        (plan.trialExpired
          ? 'Your trips are safe and still open, editable and exportable. Pro lets you add new ones.'
          : 'After that you can still open and export your trips — Pro keeps you adding new ones.') +
      '</p></div></div>' +
      '<div class="row" style="gap:8px;margin-top:10px">' +
        '<button class="btn btn-primary" data-act="plan-open">' + APP.ico('wallet') + ' See Pro</button>' +
      '</div></div>';
  };

  const baseDash = APP.views.dashboard;
  if (baseDash) {
    APP.views.dashboard = function () {
      let html = baseDash();
      const banner = APP.trialBanner();
      if (banner) {
        const i = html.indexOf('<div class="grid g4"');
        html = i >= 0 ? html.slice(0, i) + banner + html.slice(i) : banner + html;
      }
      return html;
    };
  }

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

  /** Load the provider's checkout script on demand (once). */
  const checkoutScripts = {};
  function loadCheckout(url) {
    const src = url || 'https://checkout.razorpay.com/v1/checkout.js';
    if (checkoutScripts[src]) return checkoutScripts[src];
    checkoutScripts[src] = new Promise(function (resolve, reject) {
      const el = document.createElement('script');
      el.src = src;
      el.async = true;
      el.onload = function () { resolve(true); };
      el.onerror = function () { reject(new Error('the payment window could not be loaded')); };
      document.head.appendChild(el);
    });
    return checkoutScripts[src];
  }

  APP.actions['plan-buy'] = async function (btn) {
    if (AUTH.mode !== 'server') {
      return APP.toast('Buying needs the online version. Open the site hosted on your server, or ask the administrator for a key.', '', 7000);
    }
    if (btn) { btn.disabled = true; btn.textContent = 'Opening…'; }
    const restore = function () { if (btn) { btn.disabled = false; btn.innerHTML = APP.ico('wallet') + ' Get Pro'; } };
    try {
      const order = await APP.API.call('/api/billing/checkout', { method: 'POST' });
      await loadCheckout(order.checkoutUrl);
      if (!window.Razorpay) throw new Error('the payment window did not start');
      const rzp = new window.Razorpay({
        key: order.keyId,
        amount: order.amount,
        currency: order.currency,
        name: 'Travel Itinerary Builder',
        description: order.description || 'Pro — unlimited itineraries',
        order_id: order.orderId,
        prefill: order.prefill || { name: (AUTH.user && AUTH.user.name) || '', email: (AUTH.user && AUTH.user.email) || '' },
        notes: { plan: 'pro' },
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
            APP.toast('Payment received — Pro is active. Thank you!', 'ok', 7000);
          } catch (e) {
            APP.toast('Payment went through but could not be confirmed here: ' + e.message +
              '. It will be applied automatically once the provider tells the server.', 'err', 9000);
          }
        },
        modal: {
          ondismiss: function () { restore(); }
        },
        theme: { color: (APP.prefs && APP.prefs.accent) || '#0f6fb8' }
      });
      rzp.on && rzp.on('payment.failed', function (resp) {
        const why = (resp && resp.error && resp.error.description) || 'the payment did not go through';
        APP.toast('Payment failed: ' + why, 'err', 8000);
        restore();
      });
      rzp.open();
      restore();
    } catch (e) {
      restore();
      if (/not set up|not configured|not configured/i.test(e.message)) {
        APP.toast(e.message, '', 7000);
      } else if (/could not be loaded|did not start/i.test(e.message)) {
        APP.toast('Could not open the payment window — check the connection and try again.', 'err', 7000);
      } else {
        APP.toast(e.message, 'err', 7000);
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
