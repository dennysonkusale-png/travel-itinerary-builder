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

  /* ------------------------------------------------------------- paying by UPI
     Works with no payment gateway: the buyer pays the owner's UPI id, sends the
     reference, and an administrator confirms it (the device admin in local mode). */
  APP.PRO_PRICE = 499;

  /** The payment accounts the owner has listed. UPI or bank transfer. */
  APP.paymentMethods = function () {
    const price = Number((APP.serverPlans && APP.serverPlans.pro) || APP.PRO_PRICE);
    const out = [];
    if (AUTH.mode === 'server' && AUTH.serverInfo && AUTH.serverInfo.features) {
      const list = AUTH.serverInfo.features.methods || AUTH.serverInfo.features.upi;
      if (Array.isArray(list)) list.forEach(function (m) { out.push(Object.assign({ amount: price, currency: 'INR' }, m)); });
      else if (list && list.id) out.push({ id: 'pm_upi', type: 'upi', label: 'UPI', upiId: list.id, name: list.name, amount: price, currency: 'INR' });
      return out;
    }
    const p = APP.prefs || {};
    const list = Array.isArray(p.paymentMethods) ? p.paymentMethods : [];
    list.forEach(function (m) { if (m && m.id) out.push(Object.assign({ amount: price, currency: 'INR' }, m)); });
    if (!out.length && p.upiId) {
      out.push({ id: 'pm_upi', type: 'upi', label: 'UPI', upiId: p.upiId, name: p.upiName || 'Travel Itinerary Builder', amount: price, currency: 'INR' });
    }
    return out;
  };

  APP.upiInfo = function () {
    const m = APP.paymentMethods().filter(function (x) { return x.type !== 'bank'; })[0];
    return m ? { id: m.upiId, name: m.name || 'Travel Itinerary Builder', amount: m.amount, currency: m.currency } : null;
  };

  APP.upiLink = function (info, note) {
    if (!info) return '';
    const q = [
      'pa=' + encodeURIComponent(info.id),
      'pn=' + encodeURIComponent(info.name),
      'am=' + encodeURIComponent(String(info.amount)),
      'cu=INR',
      'tn=' + encodeURIComponent(note || 'Travel Planner Pro')
    ].join('&');
    return 'upi://pay?' + q;
  };

  APP.pendingClaims = function () {
    try { return JSON.parse(localStorage.getItem('tib.claims.v1') || '[]'); } catch (e) { return []; }
  };
  function saveClaims(list) {
    try { localStorage.setItem('tib.claims.v1', JSON.stringify(list)); } catch (e) {}
  }

  APP.actions['plan-claim'] = async function () {
    const input = U.byId('plan-ref');
    const reference = (input ? input.value : '').trim();
    if (reference.length < 4) return APP.toast('Enter the UPI reference (UTR) shown in your payment app.', 'err', 5000);
    try {
      const sel = U.byId('plan-method');
      const methodId = sel ? sel.value : (APP.paymentMethods()[0] || {}).id;
      const method = APP.paymentMethods().filter(function (m) { return m.id === methodId; })[0] || {};
      const methodLabel = method.label || method.upiId || '';
      if (AUTH.mode === 'server') {
        await APP.API.call('/api/billing/claim', { method: 'POST', body: { reference: reference, method: methodLabel, methodId: methodId } });
      } else {
        const list = APP.pendingClaims();
        if (list.some(function (c) { return c.status === 'pending'; })) {
          return APP.toast('You already have a payment waiting to be confirmed.', '', 5000);
        }
        list.push({ id: 'clm_' + Date.now().toString(36), userId: AUTH.user && AUTH.user.id, email: (AUTH.user || {}).email,
          name: (AUTH.user || {}).name, reference: reference, amount: APP.PRO_PRICE, method: methodLabel, methodId: methodId,
          at: new Date().toISOString(), status: 'pending' });
        saveClaims(list);
      }
      if (APP.closeModal) APP.closeModal();
      APP.toast('Payment reference sent — Pro is unlocked as soon as it is confirmed.', 'ok', 7000);
    } catch (e) {
      APP.toast(e.message, 'err', 6000);
    }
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
              : (serverMode && payments
                  ? '<button class="btn btn-primary btn-block" data-act="plan-buy">' + APP.ico('wallet') + ' Get Pro</button>'
                  : (APP.paymentMethods().length
                      ? '<button class="btn btn-primary btn-block" data-act="plan-pay-upi">' + APP.ico('wallet') + ' Pay ₹' + U.esc(APP.paymentMethods()[0].amount) + ' by UPI</button>'
                      : '<button class="btn btn-primary btn-block" data-act="plan-setup">' + APP.ico('wallet') + ' Set up payment</button>')) +
                '<p class="tiny muted" style="margin:6px 0 0;text-align:center">' +
                (plan.trialExpired ? 'Your trips stay readable and exportable.' : 'Keep everything you have built.') + '</p>') +
          '</div>' +
        '</div>' +
        (function () {
          const methods = APP.paymentMethods();
          const upi = methods.length ? methods[0] : null;
          if (plan.tier === 'pro') return '';
          if (!methods.length) {
            return '<div class="card" style="margin-top:14px"><div class="card-head"><h3 style="font-size:.9rem">How to buy</h3></div>' +
              '<p class="small muted" style="margin:0 0 10px">No payment method is set up yet. ' +
              (serverMode
                ? 'An administrator can issue a licence key or grant Pro from the Admin dashboard.'
                : 'Add your UPI id in <strong>Settings → Payments</strong> and this screen becomes a one-tap payment.') +
              '</p>' +
              (serverMode ? '' :
                '<div class="row" style="gap:8px"><button class="btn btn-primary" data-act="plan-setup">' + APP.ico('wallet') + ' Set up UPI in Settings</button>' +
                (APP.isAdmin && APP.isAdmin() ? '<button class="btn" data-act="plan-grant-self">' + APP.ico('star') + ' Unlock Pro as the owner</button>' : '') +
                '</div>') +
              '</div>';
          }
          return '<div class="card" style="margin-top:14px"><div class="card-head"><h3 style="font-size:.9rem">Pay ₹' + U.esc(methods[0].amount) + ' — ' + (methods.length > 1 ? methods.length + ' payment options' : 'one payment option') + '</h3>' +
            '<span class="spacer"></span><span class="chip">' + U.esc(methods[0].currency) + '</span></div>' +
            '<p class="small muted" style="margin:0 0 10px">Pay to any account below, then enter the reference number your payment app shows. ' +
            'The owner checks it and Pro is switched on.</p>' +
            methods.map(function (m) {
              if (m.type === 'bank') {
                const rows = [['Account name', m.holder], ['Account number', m.account], ['IFSC', m.ifsc], ['Bank', m.bank], ['UPI', m.upiId]]
                  .filter(function (r) { return r[1]; });
                return '<div class="pay-method"><div class="pay-method-head"><strong>' + U.esc(m.label || 'Bank transfer') + '</strong>' +
                  '<span class="chip">bank transfer</span></div>' +
                  rows.map(function (r) {
                    return '<div class="kv-row"><span class="tiny muted">' + U.esc(r[0]) + '</span><span><strong>' + U.esc(r[1]) + '</strong></span></div>';
                  }).join('') +
                  '<button class="btn btn-sm" type="button" data-act="plan-copy-bank" data-id="' + U.attr(m.id) + '">' + APP.ico('copy') + ' Copy details</button>' +
                '</div>';
              }
              return '<div class="pay-method"><div class="pay-method-head"><strong>' + U.esc(m.label || 'UPI') + '</strong>' +
                '<span class="chip">UPI</span></div>' +
                '<div class="kv-row"><span class="tiny muted">UPI id</span><span><strong>' + U.esc(m.upiId) + '</strong></span></div>' +
                (m.name ? '<div class="kv-row"><span class="tiny muted">Payee</span><span>' + U.esc(m.name) + '</span></div>' : '') +
                '<div class="row" style="gap:8px;margin-top:6px">' +
                  '<a class="btn btn-sm btn-primary" href="' + U.attr(APP.upiLink({ id: m.upiId, name: m.name || 'Travel Itinerary Builder', amount: m.amount }, 'Travel Planner Pro')) + '">' + APP.ico('wallet') + ' Open UPI app</a>' +
                  '<button class="btn btn-sm" type="button" data-act="plan-copy-upi" data-id="' + U.attr(m.upiId) + '">' + APP.ico('copy') + ' Copy UPI id</button>' +
                '</div></div>';
            }).join('') +
            (methods.length > 1
              ? '<div class="field" style="margin-top:10px"><label for="plan-method">Which account did you pay?</label><select id="plan-method">' +
                methods.map(function (m) { return '<option value="' + U.attr(m.id) + '">' + U.esc(m.label || m.upiId || 'Account') + '</option>'; }).join('') +
                '</select></div>'
              : '') +
            '<div class="row" style="gap:8px;margin-top:10px">' +
              '<input type="text" id="plan-ref" placeholder="UPI reference / UTR number" style="flex:1 1 220px">' +
              '<button class="btn btn-primary" type="button" data-act="plan-claim">I have paid</button>' +
            '</div>' +
            '<p class="tiny muted" style="margin:8px 0 0">The reference is checked and Pro is switched on — usually within a day.</p>' +
          '</div>';
        })() +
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

  APP.actions['plan-copy-bank'] = function (el) {
    const m = APP.paymentMethods().filter(function (x) { return x.id === (el && el.dataset.id); })[0];
    if (!m) return;
    const text = [m.holder, m.account, m.ifsc, m.bank, m.upiId].filter(Boolean).join(' · ');
    if (navigator.clipboard) navigator.clipboard.writeText(text).then(function () { APP.toast('Bank details copied.', 'ok', 2500); })
      .catch(function () { APP.toast(text, '', 6000); });
    else APP.toast(text, '', 6000);
  };

  APP.actions['plan-copy-upi'] = function (el) {
    const id = (el && el.dataset.id) || '';
    if (navigator.clipboard && id) {
      navigator.clipboard.writeText(id).then(function () { APP.toast('UPI id copied.', 'ok', 2500); })
        .catch(function () { APP.toast('UPI id: ' + id, '', 5000); });
    } else {
      APP.toast('UPI id: ' + id, '', 5000);
    }
  };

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

  APP.actions['plan-setup'] = function () {
    if (APP.closeModal) APP.closeModal();
    APP.setRoute('settings');
    setTimeout(function () {
      const el = U.byId('upi-id');
      if (el) { el.scrollIntoView({ block: 'center' }); el.focus(); }
      APP.toast('Add the UPI id that should receive the payment, then save.', '', 6000);
    }, 400);
  };

  APP.actions['plan-pay-upi'] = function () {
    // the UPI block sits just below the plans — bring it into view and focus the reference box
    const ref = U.byId('plan-ref');
    if (ref) { ref.scrollIntoView({ block: 'center' }); ref.focus(); }
    APP.toast('Pay with the UPI app, then enter the reference number below.', '', 5000);
  };

  APP.actions['plan-grant-self'] = async function () {
    // local accounts: the device owner is the administrator
    const user = AUTH.user;
    if (!user) return;
    const rec = await APP.AuthDB.get(user.id);
    if (!rec) return APP.toast('Account not found.', 'err');
    rec.plan = { tier: 'pro', since: new Date().toISOString(), source: 'owner' };
    await APP.AuthDB.put(rec);
    AUTH.user = rec;
    if (APP.closeModal) APP.closeModal();
    APP.renderUserChip && APP.renderUserChip();
    APP.renderView();
    APP.toast('Pro unlocked on this device.', 'ok', 5000);
  };

  APP.actions['plan-buy'] = async function (btn) {
    if (AUTH.mode !== 'server') {
      if (APP.upiInfo()) return APP.actions['plan-pay-upi']();
      return APP.actions['plan-setup']();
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

/* =====================================================================
   Payment settings (owner) and payment requests in the Admin dashboard
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, AUTH = APP.AUTH;
  APP.actions = APP.actions || {};

  /** Settings → Payments: the accounts buyers can pay into (local mode). */
  const baseSettings = APP.views.settings;
  if (baseSettings) {
    APP.views.settings = function () {
      let html = baseSettings();
      if (AUTH.mode === 'server') return html;         // set in the server config instead
      const list = APP.paymentMethods();
      const rows = list.map(function (m) {
        const detail = m.type === 'bank'
          ? [m.holder, m.account, m.ifsc, m.bank].filter(Boolean).join(' · ')
          : [m.upiId, m.name].filter(Boolean).join(' · ');
        return '<div class="pay-method"><div class="pay-method-head"><strong>' + U.esc(m.label || (m.type === 'bank' ? 'Bank transfer' : 'UPI')) + '</strong>' +
          '<span class="chip">' + (m.type === 'bank' ? 'bank' : 'UPI') + '</span><span class="spacer"></span>' +
          '<button class="btn btn-sm" data-act="pm-edit" data-id="' + U.attr(m.id) + '">Edit</button>' +
          '<button class="btn btn-sm" data-act="pm-del" data-id="' + U.attr(m.id) + '">Remove</button></div>' +
          '<div class="tiny muted" style="margin-top:4px">' + U.esc(detail) + '</div></div>';
      }).join('');
      const editing = APP._pmEdit ? APP.paymentMethods().filter(function (m) { return m.id === APP._pmEdit; })[0] || {} : {};
      const card = '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Payments</h2>' +
        '<span class="spacer"></span><span class="chip' + (list.length ? ' ok' : '') + '">' + (list.length ? list.length + ' account' + (list.length === 1 ? '' : 's') : 'no payment method') + '</span></div>' +
        '<p class="small muted" style="margin:0 0 10px">Add the UPI ids or bank accounts that should receive payments. ' +
        'Buyers see every one of them, pay into whichever they like, and you approve the reference in the Admin dashboard.</p>' +
        (rows || '<p class="tiny muted" style="margin:0 0 10px">No payment account yet.</p>') +
        '<div class="card" style="margin-top:10px;background:var(--panel-2)"><div class="card-head"><h3 style="font-size:.9rem">' +
          (APP._pmEdit ? 'Edit account' : 'Add an account') + '</h3></div>' +
          '<div class="form-grid">' +
            '<div class="field"><label for="pm-type">Type</label><select id="pm-type">' +
              '<option value="upi"' + ((editing.type || 'upi') === 'upi' ? ' selected' : '') + '>UPI</option>' +
              '<option value="bank"' + (editing.type === 'bank' ? ' selected' : '') + '>Bank transfer</option></select></div>' +
            '<div class="field"><label for="pm-label">Label</label><input type="text" id="pm-label" value="' + U.attr(editing.label || '') + '" placeholder="Personal GPay / HDFC savings"></div>' +
            '<div class="field"><label for="upi-id">UPI id</label><input type="text" id="upi-id" value="' + U.attr(editing.upiId || '') + '" placeholder="name@okhdfcbank"></div>' +
            '<div class="field"><label for="upi-name">Payee name</label><input type="text" id="upi-name" value="' + U.attr(editing.name || '') + '" placeholder="Denny Sonkusale"></div>' +
            '<div class="field"><label for="pm-holder">Account holder</label><input type="text" id="pm-holder" value="' + U.attr(editing.holder || '') + '" placeholder="Denny Sonkusale"></div>' +
            '<div class="field"><label for="pm-account">Account number</label><input type="text" id="pm-account" value="' + U.attr(editing.account || '') + '" placeholder="50100012345678"></div>' +
            '<div class="field"><label for="pm-ifsc">IFSC</label><input type="text" id="pm-ifsc" value="' + U.attr(editing.ifsc || '') + '" placeholder="HDFC0001234"></div>' +
            '<div class="field"><label for="pm-bank">Bank</label><input type="text" id="pm-bank" value="' + U.attr(editing.bank || '') + '" placeholder="HDFC Bank"></div>' +
          '</div>' +
          '<p class="tiny muted" style="margin:8px 0 0">Fill the UPI fields, the bank fields, or both.</p>' +
          '<div class="row" style="gap:8px;margin-top:10px"><button class="btn btn-primary" data-act="pm-save">' + (APP._pmEdit ? 'Save changes' : 'Add account') + '</button>' +
          (APP._pmEdit ? '<button class="btn" data-act="pm-cancel">Cancel</button>' : '') +
          '</div></div></div>';
      const i = html.indexOf('<div class="split">');
      return i >= 0 ? html.slice(0, i) + card + html.slice(i) : html + card;
    };
  }

  APP.actions['pm-save'] = function () {
    const val = function (id) { return ((U.byId(id) || {}).value || '').trim(); };
    const type = val('pm-type') === 'bank' ? 'bank' : 'upi';
    const m = {
      id: APP._pmEdit || ('pm_' + Date.now().toString(36)),
      type: type,
      label: val('pm-label'),
      upiId: val('upi-id'),
      name: val('upi-name'),
      holder: val('pm-holder'),
      account: val('pm-account'),
      ifsc: val('pm-ifsc').toUpperCase(),
      bank: val('pm-bank')
    };
    if (m.upiId && !/^[\w.\-]{2,}@[a-zA-Z]{2,}$/.test(m.upiId)) {
      return APP.toast('That does not look like a UPI id (it looks like name@bank).', 'err', 5000);
    }
    if (type === 'upi' && !m.upiId) return APP.toast('A UPI account needs a UPI id.', 'err', 4000);
    if (type === 'bank' && (!m.account || !m.ifsc)) return APP.toast('A bank account needs an account number and an IFSC code.', 'err', 4000);
    if (!m.label) m.label = m.upiId || (m.bank || 'Bank') + ' ····' + String(m.account || '').slice(-4);
    const list = APP.paymentMethods().filter(function (x) { return x.id !== m.id; }).map(function (x) {
      return { id: x.id, type: x.type, label: x.label, upiId: x.upiId, name: x.name, holder: x.holder, account: x.account, ifsc: x.ifsc, bank: x.bank };
    });
    list.push(m);
    APP.prefs.paymentMethods = list;
    APP.savePrefs();
    APP._pmEdit = null;
    APP.renderView();
    APP.toast('Payment account saved.', 'ok');
  };

  APP.actions['pm-edit'] = function (el) {
    APP._pmEdit = el.dataset.id;
    APP.renderView();
    const form = U.byId('pm-label');
    if (form) form.scrollIntoView({ block: 'center' });
  };
  APP.actions['pm-cancel'] = function () { APP._pmEdit = null; APP.renderView(); };
  APP.actions['pm-del'] = function (el) {
    const id = el.dataset.id;
    const list = APP.paymentMethods().filter(function (x) { return x.id !== id; }).map(function (x) {
      return { id: x.id, type: x.type, label: x.label, upiId: x.upiId, name: x.name, holder: x.holder, account: x.account, ifsc: x.ifsc, bank: x.bank };
    });
    APP.prefs.paymentMethods = list;
    if (APP.prefs.upiId) { APP.prefs.upiId = ''; }   // the old single-id field is replaced by the list
    APP.savePrefs();
    APP.renderView();
    APP.toast('Payment account removed.', 'ok');
  };

  /* ------------------------------------------------- payment requests (admin) */
  APP.claimsCache = { local: null, server: null };

  APP.loadClaims = async function () {
    if (AUTH.mode === 'server') {
      try {
        const res = await APP.API.call('/api/admin/claims');
        APP.claimsCache.server = res.claims || [];
      } catch (e) { APP.claimsCache.server = []; }
    } else {
      APP.claimsCache.local = APP.pendingClaims();
    }
    return AUTH.mode === 'server' ? APP.claimsCache.server : APP.claimsCache.local;
  };

  APP.claimsCard = function () {
    const list = (AUTH.mode === 'server' ? APP.claimsCache.server : APP.claimsCache.local) || [];
    const pending = list.filter(function (c) { return c.status === 'pending'; });
    if (!pending.length) return '';
    return '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Payment requests</h2>' +
      '<span class="spacer"></span><span class="chip warn">' + pending.length + ' waiting</span></div>' +
      '<div class="table-wrap"><table class="table"><thead><tr><th>Who</th><th>UPI reference</th><th class="num">Amount</th><th>When</th><th></th></tr></thead><tbody>' +
      pending.map(function (c) {
        return '<tr><td>' + U.esc(c.name || c.email || '') + '<div class="tiny muted">' + U.esc(c.email || '') + '</div></td>' +
          '<td><code>' + U.esc(c.reference || '') + '</code>' + (c.method ? '<div class="tiny muted">' + U.esc(c.method) + '</div>' : '') + '</td>' +
          '<td class="num">' + U.money(c.amount || APP.PRO_PRICE, 'INR') + '</td>' +
          '<td class="tiny">' + U.esc(c.at ? new Date(c.at).toLocaleString('en-IN', { day:'2-digit', month:'short', hour:'2-digit', minute:'2-digit' }) : '') + '</td>' +
          '<td><button class="btn btn-sm btn-primary" data-act="claim-approve" data-id="' + U.attr(c.id) + '">Approve</button> ' +
              '<button class="btn btn-sm" data-act="claim-reject" data-id="' + U.attr(c.id) + '">Reject</button></td></tr>';
      }).join('') +
      '</tbody></table></div>' +
      '<p class="tiny muted" style="margin:8px 0 0">Check the reference in your UPI app before approving. Approving switches that account to Pro.</p></div>';
  };

  APP.actions['claim-approve'] = async function (el) {
    await handleClaim(el.dataset.id, true);
  };
  APP.actions['claim-reject'] = async function (el) {
    await handleClaim(el.dataset.id, false);
  };

  async function handleClaim(id, approve) {
    try {
      if (AUTH.mode === 'server') {
        await APP.API.call('/api/admin/claims/' + encodeURIComponent(id), { method: 'POST', body: { approve: approve } });
        await APP.loadClaims();
      } else {
        const list = APP.pendingClaims();
        const c = list.find(function (x) { return x.id === id; });
        if (!c) return APP.toast('That request is gone.', 'err');
        c.status = approve ? 'approved' : 'rejected';
        c.handledAt = new Date().toISOString();
        try { localStorage.setItem('tib.claims.v1', JSON.stringify(list)); } catch (e) {}
        if (approve && c.userId) {
          const user = await APP.AuthDB.get(c.userId);
          if (user) {
            user.plan = { tier: 'pro', since: new Date().toISOString(), source: 'upi', reference: c.reference };
            await APP.AuthDB.put(user);
            if (AUTH.user && AUTH.user.id === user.id) AUTH.user = user;
          }
        }
        await APP.loadClaims();
      }
      APP.renderView();
      APP.toast(approve ? 'Approved — that account is Pro now.' : 'Request rejected.', 'ok', 4000);
    } catch (e) {
      APP.toast(e.message, 'err', 5000);
    }
  }

})();
