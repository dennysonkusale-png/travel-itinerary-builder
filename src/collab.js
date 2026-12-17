/* =====================================================================
   Collaboration — share a trip with friends as editor or viewer
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, AUTH = APP.AUTH;
  APP.actions = APP.actions || {};

  /* ------------------------------------------------------------- permissions */
  APP.roleOf = function (trip) {
    if (!trip) return null;
    if (AUTH.user && trip.ownerId === AUTH.user.id) return 'owner';
    if (trip._role) return trip._role;                     // server mode
    const m = (trip.members || []).find(function (x) { return AUTH.user && x.userId === AUTH.user.id; });
    return m ? m.role : null;
  };
  APP.canEdit = function (trip) {
    const r = APP.roleOf(trip);
    if (r === 'owner' || r === 'editor') return true;
    // a restored trip whose owner is not an account here still belongs to the
    // person holding it: never lock someone out of their own data
    if (!r && trip && AUTH.user && !trip.ownerId) return true;
    return false;
  };
  APP.isViewer = function (trip) { return APP.roleOf(trip) === 'viewer'; };
  APP.isSharedWithMe = function (trip) {
    return !!trip && APP.roleOf(trip) !== 'owner' && !!APP.roleOf(trip);
  };

  // a single choke point: nothing is written for a trip you may only view
  const baseSave = APP.saveTrip;
  APP.saveTrip = function (trip, silent) {
    if (trip && APP.roleOf(trip) === 'viewer') {
      APP.toast('This trip is shared with you as a viewer — ask the owner for edit access.', 'err', 6000);
      return Promise.resolve(false);
    }
    return baseSave(trip, silent);
  };
  const baseRemove = APP.removeTrip;
  APP.removeTrip = function (id) {
    const trip = (APP.trips || []).find(function (t) { return t.id === id; });
    if (trip && APP.roleOf(trip) !== 'owner') {
      APP.toast('Only the owner can delete this trip.', 'err', 5000);
      return Promise.resolve(false);
    }
    return baseRemove(id);
  };

  /* --------------------------------------------------------- local invitations */
  /** In local mode an invitation is a member row with no userId; it is claimed
   *  when an account with that email signs in on this device. */
  APP.claimLocalInvites = async function () {
    if (AUTH.mode !== 'local' || !AUTH.user) return 0;
    const all = await APP.Store.all();
    let claimed = 0;
    for (const trip of all) {
      let changed = false;
      (trip.members || []).forEach(function (m) {
        if (!m.userId && (m.email || '').toLowerCase() === (AUTH.user.email || '').toLowerCase()) {
          m.userId = AUTH.user.id;
          m.name = AUTH.user.name;
          changed = true;
          claimed++;
        }
      });
      if (changed) await APP.Store.put(Object.assign({}, trip, { updatedAt: new Date().toISOString() }));
    }
    return claimed;
  };

  /* ------------------------------------------------------------- share dialog */
  APP.shareModal = async function (trip) {
    if (!trip) return;
    if (APP.roleOf(trip) !== 'owner') {
      return APP.toast('Only the owner can manage sharing for this trip.', 'err', 5000);
    }
    let members = [];
    let pendingCount = 0;
    try {
      if (AUTH.mode === 'server') {
        const res = await APP.API.call('/api/trips/' + encodeURIComponent(trip.id) + '/share');
        members = res.members || [];
      } else {
        members = (trip.members || []).slice();
      }
    } catch (e) {
      return APP.toast(e.message, 'err', 5000);
    }

    const roleLabel = function (r) { return r === 'viewer' ? 'Can view' : 'Can edit'; };
    const list = members.length
      ? members.map(function (m) {
          return '<div class="item" style="padding:10px 12px">' +
            '<div class="ico">' + APP.ico('users') + '</div>' +
            '<div class="body"><strong>' + U.esc(m.name || m.email) + '</strong>' +
              '<div class="tiny muted">' + U.esc(m.email) + (m.userId ? '' : ' · invitation pending') + '</div></div>' +
            '<div class="end row" style="gap:6px">' +
              '<select class="btn btn-sm" data-act="share-role" data-id="' + U.attr(m.userId || m.email) + '" style="padding:6px 8px">' +
                '<option value="editor"' + (m.role !== 'viewer' ? ' selected' : '') + '>Can edit</option>' +
                '<option value="viewer"' + (m.role === 'viewer' ? ' selected' : '') + '>Can view</option>' +
              '</select>' +
              '<button class="icon-btn" data-act="share-remove" data-id="' + U.attr(m.userId || m.email) + '" title="Remove access">' + APP.ico('trash') + '</button>' +
            '</div></div>';
        }).join('')
      : '<p class="small muted">Nobody else has access yet.</p>';

    APP.openModal({
      title: 'Share “' + (trip.title || 'this trip') + '”',
      size: 'wide',
      body:
        '<p class="small muted" style="margin-top:-4px">People with <strong>can edit</strong> add and change days, activities, budget and packing. ' +
        '<strong>Can view</strong> opens everything read-only. The owner is always you and cannot be removed.</p>' +
        '<div class="field" style="margin-top:12px"><label>Add someone by email</label>' +
          '<div class="row" style="gap:8px">' +
            '<input type="email" id="share-email" placeholder="friend@example.com" style="flex:1 1 220px">' +
            '<select id="share-role" style="flex:0 0 130px"><option value="editor">Can edit</option><option value="viewer">Can view</option></select>' +
            '<button class="btn btn-primary" data-act="share-add">' + APP.ico('plus') + ' Add</button>' +
          '</div>' +
          '<span class="hint">' + (AUTH.mode === 'server'
            ? 'If they do not have an account yet, the invitation applies the moment they sign up with that address.'
            : 'Local accounts live in this browser only — this works for another account on this device. To collaborate across devices, use a server.') + '</span>' +
        '</div>' +
        '<div class="card" style="margin-top:14px;background:var(--panel-2)"><div class="card-head"><h3 style="font-size:.9rem">People with access</h3>' +
        '<span class="spacer"></span><span class="chip">' + members.length + '</span></div>' + list + '</div>',
      footer: '<button class="btn" data-close>Done</button>'
    });
  };

  async function refreshShare(trip) {
    await APP.shareModal(trip);
  }

  APP.actions['share-trip'] = function (el) {
    const trip = APP.trip(el.dataset.id);
    APP.shareModal(trip);
  };

  APP.actions['share-add'] = async function () {
    const trip = APP.activeTrip();
    if (!trip) return;
    const email = ((U.byId('share-email') || {}).value || '').trim().toLowerCase();
    const role = (U.byId('share-role') || {}).value || 'editor';
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return APP.toast('Enter a valid email address.', 'err');

    try {
      if (AUTH.mode === 'server') {
        const res = await APP.API.call('/api/trips/' + encodeURIComponent(trip.id) + '/share', {
          method: 'POST', body: { email: email, role: role }
        });
        APP.toast(res.message || 'Access granted.', 'ok', 5000);
      } else {
        const users = await APP.localUsers();
        const target = users.find(function (u) { return u.email === email; });
        if (target && target.id === AUTH.user.id) return APP.toast('That is your own address.', 'err');
        if ((trip.members || []).some(function (m) { return m.email === email; })) {
          return APP.toast('That person already has access.', 'err');
        }
        trip.members = trip.members || [];
        trip.members.push({
          userId: target ? target.id : null,
          name: target ? target.name : '',
          email: email,
          role: role,
          addedAt: new Date().toISOString()
        });
        await APP.saveTrip(trip);
        APP.toast(target ? 'Access granted.' : 'Invitation saved — it applies when that email signs in here.', 'ok', 5500);
      }
      await refreshShare(trip);
    } catch (e) {
      APP.toast(e.message, 'err', 5000);
    }
  };

  APP.actions['share-role'] = async function (el) {
    const trip = APP.activeTrip();
    if (!trip) return;
    const role = el.value;
    try {
      if (AUTH.mode === 'server') {
        await APP.API.call('/api/trips/' + encodeURIComponent(trip.id) + '/share/' + encodeURIComponent(el.dataset.id), {
          method: 'PATCH', body: { role: role }
        });
      } else {
        const m = (trip.members || []).find(function (x) { return (x.userId || x.email) === el.dataset.id; });
        if (m) m.role = role;
        await APP.saveTrip(trip);
      }
      APP.toast('Access updated.', 'ok');
      await refreshShare(trip);
    } catch (e) {
      APP.toast(e.message, 'err', 5000);
    }
  };

  APP.actions['share-remove'] = async function (el) {
    const trip = APP.activeTrip();
    if (!trip) return;
    const ok = await APP.confirm({
      title: 'Remove access?',
      message: 'They will no longer see this trip. Their own trips are untouched.',
      confirmLabel: 'Remove access',
      danger: true
    });
    if (!ok) return;
    try {
      if (AUTH.mode === 'server') {
        await APP.API.call('/api/trips/' + encodeURIComponent(trip.id) + '/share/' + encodeURIComponent(el.dataset.id), { method: 'DELETE' });
      } else {
        trip.members = (trip.members || []).filter(function (m) { return (m.userId || m.email) !== el.dataset.id; });
        await APP.saveTrip(trip);
      }
      APP.toast('Access removed.', 'ok');
      await refreshShare(trip);
    } catch (e) {
      APP.toast(e.message, 'err', 5000);
    }
  };

  /* ------------------------------------------------------------ read-only UI */
  APP.applyReadOnly = function () {
    const trip = APP.activeTrip();
    const readonly = !!trip && !APP.canEdit(trip);
    document.body.classList.toggle('readonly', readonly);
    return readonly;
  };

  /* ------------------------------------------------- live updates (polling) */
  let pollTimer = null;
  APP.startCollabPolling = function () {
    if (pollTimer) clearInterval(pollTimer);
    if (AUTH.mode !== 'server' || !AUTH.user) return;
    pollTimer = setInterval(async function () {
      if (document.hidden) return;
      try {
        const res = await APP.API.call('/api/trips');
        const incoming = res.trips || [];
        let changed = 0;
        let activeChanged = false;
        incoming.forEach(function (remote) {
          const local = (APP.allStoredTrips || []).find(function (t) { return t.id === remote.id; });
          if (!local || (remote.updatedAt || '') > (local.updatedAt || '')) {
            changed++;
            if (APP.prefs.activeTripId === remote.id) activeChanged = true;
            APP.Store.put(APP.migrateTrip(remote));
          }
        });
        if (changed) {
          await APP.loadUserTrips();
          if (activeChanged) APP.renderView();
          APP.toast(changed + ' trip(s) updated by someone else.', 'ok', 4000);
        }
      } catch (e) { /* stay quiet while offline */ }
    }, 25000);
  };
})();
