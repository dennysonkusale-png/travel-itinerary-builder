/* =====================================================================
   Admin dashboard — users, activity, account controls, data export
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U, AUTH = APP.AUTH;
  APP.actions = APP.actions || {};

  APP.adminState = APP.adminState || { users: null, loading: false, error: '' };

  async function loadUsers() {
    APP.adminState.loading = true;
    APP.adminState.error = '';
    try {
      if (AUTH.mode === 'server') {
        const res = await APP.API.call('/api/admin/users');
        APP.adminState.users = (res.users || []).map(function (u) {
          return Object.assign({}, u, { mode: 'server' });
        });
        const act = await APP.API.call('/api/admin/activity?limit=100');
        APP.adminState.activity = act.activity || [];
      } else {
        const users = await APP.AuthDB.all();
        const all = await APP.Store.all();
        APP.adminState.users = users.map(function (u) {
          const mine = all.filter(function (t) { return t.ownerId === u.id; });
          const lastUpdate = mine.reduce(function (latest, t) {
            return (t.updatedAt || '') > latest ? t.updatedAt : latest;
          }, '');
          return Object.assign({}, u, {
            tripCount: mine.length,
            activityCount: mine.reduce(function (s, t) {
              return s + (t.days || []).reduce(function (a, d) { return a + (d.activities || []).length; }, 0);
            }, 0),
            bytes: JSON.stringify(mine).length,
            lastTripUpdate: lastUpdate || null,
            mode: 'local'
          });
        }).sort(function (a, b) { return (a.createdAt || '') < (b.createdAt || '') ? -1 : 1; });
        const log = await APP.AuthDB.activityAll();
        APP.adminState.activity = log.sort(function (a, b) { return (a.at || '') < (b.at || '') ? 1 : -1; }).slice(0, 100);
      }
    } catch (e) {
      APP.adminState.error = e.message;
      APP.adminState.users = [];
      APP.adminState.activity = [];
    }
    APP.adminState.loading = false;
  }
  APP.loadAdminUsers = loadUsers;

  APP.views.admin = function () {
    if (!APP.isAdmin()) {
      return '<div class="card" style="max-width:560px;margin:40px auto;text-align:center">' +
        '<span class="empty-ico" style="margin:0 auto 10px">' + APP.ico('alert') + '</span>' +
        '<h2>Administrators only</h2><p class="small muted">This account is a member. Ask an administrator for access.</p>' +
        '<button class="btn btn-primary" data-act="goto" data-route="dashboard">Back to dashboard</button></div>';
    }
    const st = APP.adminState;
    if (!st.users && !st.loading) {
      loadUsers().then(function () { if (APP.route === 'admin') APP.renderView(); });
    }
    const users = st.users || [];
    const totalTrips = users.reduce(function (s, u) { return s + (u.tripCount || 0); }, 0);
    const totalBytes = users.reduce(function (s, u) { return s + (u.bytes || 0); }, 0);
    const active = users.filter(function (u) { return !u.disabled; }).length;

    let html = '<div class="card" style="margin-bottom:16px"><div class="row" style="gap:12px">' +
      '<div style="flex:1 1 260px;min-width:0"><h2>Admin dashboard</h2>' +
        '<div class="small muted">' + (AUTH.mode === 'server'
          ? 'Accounts and trips on your server. You see who exists and how much they have — not their passwords.'
          : 'Accounts on this device. Passwords are stored as PBKDF2-SHA256 hashes, never as text.') + '</div></div>' +
      '<div class="row" style="gap:6px">' +
        '<button class="btn" data-act="admin-refresh">' + APP.ico('refresh') + ' Refresh</button>' +
        '<button class="btn" data-act="admin-export">' + APP.ico('download') + ' Export all data</button>' +
      '</div></div>' +
      '<div class="row" style="gap:8px;margin-top:12px">' +
        '<span class="chip accent">' + APP.ico('users') + ' ' + users.length + ' account(s)</span>' +
        '<span class="chip">' + active + ' active</span>' +
        '<span class="chip">' + totalTrips + ' trip(s)</span>' +
        (totalBytes ? '<span class="chip">' + Math.max(1, Math.round(totalBytes / 1024)) + ' KB of trip data</span>' : '') +
        '<span class="chip">' + (AUTH.mode === 'server' ? 'server mode' : 'local mode') + '</span>' +
      '</div></div>';

    if (st.error) {
      html += '<div class="banner danger" style="margin-bottom:16px">' + APP.ico('alert') + '<div><strong>Could not load users.</strong><br>' + U.esc(st.error) + '</div></div>';
    }

    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Accounts</h2>' +
      '<span class="spacer"></span><span class="chip">' + users.length + '</span></div>';
    if (!users.length) {
      html += '<p class="small muted">' + (st.loading ? 'Loading…' : 'No accounts yet.') + '</p>';
    } else {
      html += '<div class="table-wrap"><table class="data"><thead><tr>' +
        '<th>Account</th><th>Role</th><th class="num">Trips</th><th class="num">Activities</th>' +
        '<th>Plan</th><th>Created</th><th>Last sign-in</th><th>Last trip update</th><th>Status</th><th></th></tr></thead><tbody>' +
        users.map(function (u) {
          const self = u.id === AUTH.user.id;
          return '<tr><td><strong>' + U.esc(u.name) + '</strong>' + (self ? ' <span class="chip" style="font-size:.6rem">you</span>' : '') +
            '<div class="tiny muted">' + U.esc(u.email) + '</div></td>' +
            '<td>' + (u.role === 'admin' ? '<span class="chip accent">Admin</span>' : '<span class="chip">Member</span>') + '</td>' +
            '<td class="num">' + (u.tripCount == null ? '—' : u.tripCount) + '</td>' +
            '<td class="num">' + (u.activityCount == null ? '—' : u.activityCount) + '</td>' +
            '<td>' + ((u.planTier === 'pro' || (u.plan && u.plan.tier === 'pro'))
              ? '<span class="chip ok">Pro</span>' : '<span class="chip">Free</span>') + '</td>' +
            '<td class="nowrap tiny">' + U.esc(u.createdAt ? new Date(u.createdAt).toLocaleDateString('en-IN') : '—') + '</td>' +
            '<td class="nowrap tiny">' + U.esc(u.lastLoginAt ? new Date(u.lastLoginAt).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—') + '</td>' +
            '<td class="nowrap tiny">' + U.esc(u.lastTripUpdate ? new Date(u.lastTripUpdate).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' }) : '—') + '</td>' +
            '<td>' + (u.disabled ? '<span class="chip danger">Disabled</span>' : '<span class="chip ok">Active</span>') + '</td>' +
            '<td><div class="rowacts">' +
              '<button class="icon-btn" data-act="admin-role" data-id="' + U.attr(u.id) + '" title="' + (u.role === 'admin' ? 'Make member' : 'Make admin') + '"' + (self ? ' disabled' : '') + '>' + APP.ico('star') + '</button>' +
              '<button class="icon-btn" data-act="admin-disable" data-id="' + U.attr(u.id) + '" title="' + (u.disabled ? 'Enable' : 'Disable') + '"' + (self ? ' disabled' : '') + '>' + APP.ico(u.disabled ? 'check' : 'x') + '</button>' +
              (AUTH.mode === 'local' ? '<button class="icon-btn" data-act="admin-reset" data-id="' + U.attr(u.id) + '" title="Reset password">' + APP.ico('refresh') + '</button>' : '') +
              ((u.planTier === 'pro' || (u.plan && u.plan.tier === 'pro'))
                ? '<button class="btn btn-sm" data-act="plan-grant" data-id="' + U.attr(u.id) + '" data-tier="free" title="Move back to Free">Free</button>'
                : '<button class="btn btn-sm" data-act="plan-grant" data-id="' + U.attr(u.id) + '" data-tier="pro" title="Grant Pro">Give Pro</button>') +
              '<button class="icon-btn" data-act="admin-delete" data-id="' + U.attr(u.id) + '" title="Delete account"' + (self ? ' disabled' : '') + '>' + APP.ico('trash') + '</button>' +
            '</div></td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div>';

    // ---- itinerary updates ----
    const feed = APP.adminState.activity || [];
    html += '<div class="card" style="margin-bottom:16px"><div class="card-head"><h2>Itinerary updates</h2>' +
      '<span class="spacer"></span><span class="chip">' + feed.length + ' recent</span>' +
      '<button class="btn btn-sm" data-act="plan-issue-key" title="Create a one-time Pro key">' + APP.ico('star') + ' Licence key</button>' +
      '<button class="btn btn-sm" data-act="admin-refresh">' + APP.ico('refresh') + ' Refresh</button></div>' +
      '<p class="small muted" style="margin-top:-4px">Every save, delete and import across all accounts, newest first. ' +
      (AUTH.mode === 'server' ? 'Recorded by the server in <code>data/activity.jsonl</code>.' : 'Recorded in this browser; it is not uploaded anywhere.') + '</p>';
    if (!feed.length) {
      html += '<p class="small muted">No itinerary changes recorded yet. Updates appear here as soon as someone saves a trip.</p>';
    } else {
      html += '<div class="table-wrap" style="max-height:420px;overflow-y:auto"><table class="data"><thead><tr>' +
        '<th>When</th><th>Who</th><th>Trip</th><th>Change</th><th class="num">Days</th><th class="num">Activities</th></tr></thead><tbody>' +
        feed.map(function (e) {
          const action = e.action === 'created' ? 'Created' : e.action === 'deleted' ? 'Deleted' : e.action === 'imported' ? 'Imported' : 'Updated';
          const cls = e.action === 'created' ? 'ok' : e.action === 'deleted' ? 'danger' : e.action === 'imported' ? 'accent' : '';
          return '<tr><td class="nowrap tiny">' + U.esc(new Date(e.at).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' })) + '</td>' +
            '<td><strong>' + U.esc(e.userName || '—') + '</strong><div class="tiny muted">' + U.esc(e.userEmail || '') + '</div></td>' +
            '<td>' + U.esc(e.tripTitle || '—') + '</td>' +
            '<td><span class="chip ' + cls + '">' + action + '</span></td>' +
            '<td class="num">' + (e.days == null ? '—' : e.days) + '</td>' +
            '<td class="num">' + (e.activities == null ? '—' : e.activities) + '</td></tr>';
        }).join('') + '</tbody></table></div>';
    }
    html += '</div>';

    html += '<div class="split"><div class="card"><div class="card-head"><h2>What an administrator can do</h2></div>' +
      '<div class="stack" style="gap:8px">' +
        '<div class="item"><span class="ico">' + APP.ico('users') + '</span><span class="body"><strong>See accounts and volume</strong><span class="meta"><span>Who signed up, when they last opened the app, how many trips they keep.</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('alert') + '</span><span class="body"><strong>Disable instead of delete</strong><span class="meta"><span>A disabled account keeps its trips but cannot sign in.</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('file') + '</span><span class="body"><strong>Never sees passwords</strong><span class="meta"><span>' +
          (AUTH.mode === 'server' ? 'Passwords are hashed with scrypt on the server.' : 'Passwords are PBKDF2-SHA256 hashes in this browser.') +
          ' Resetting a local password is possible because you control the device.</span></span></span></div>' +
        '<div class="item"><span class="ico">' + APP.ico('download') + '</span><span class="body"><strong>Export everything</strong><span class="meta"><span>One JSON file with every account’s trips, for migration or archival.</span></span></span></div>' +
      '</div></div>';

    html += '<div class="card"><div class="card-head"><h2>Housekeeping</h2></div>' +
      '<p class="small muted">Keep a backup before bulk changes. Deleting an account also deletes that account’s trips.</p>' +
      '<div class="stack" style="gap:8px">' +
        '<button class="btn btn-block" data-act="admin-export">' + APP.ico('download') + ' Export all accounts (JSON)</button>' +
        '<button class="btn btn-block" data-act="goto" data-route="io">' + APP.ico('archive') + ' Open Import / Export Centre</button>' +
        '<button class="btn btn-block" data-act="goto" data-route="manual">' + APP.ico('file') + ' Read the user manual</button>' +
      '</div></div></div>';
    return html;
  };

  /* ---------------------------------------------------------------- actions */
  APP.actions['admin-refresh'] = function () {
    APP.adminState.users = null;
    APP.adminState.activity = null;
    APP.renderView();
  };

  function findUser(id) {
    return (APP.adminState.users || []).find(function (u) { return u.id === id; });
  }

  APP.actions['admin-role'] = async function (el) {
    const u = findUser(el.dataset.id);
    if (!u || u.id === AUTH.user.id) return;
    const next = u.role === 'admin' ? 'member' : 'admin';
    const ok = await APP.confirm({
      title: (next === 'admin' ? 'Make ' + u.name + ' an administrator?' : 'Remove admin rights from ' + u.name + '?'),
      message: next === 'admin' ? 'Administrators can see the user list and manage accounts.' : 'They keep their trips and become a normal member.',
      confirmLabel: next === 'admin' ? 'Make admin' : 'Make member'
    });
    if (!ok) return;
    try {
      if (AUTH.mode === 'server') await APP.API.call('/api/admin/users/' + encodeURIComponent(u.id), { method: 'PATCH', body: { role: next } });
      else {
        const local = await APP.AuthDB.get(u.id);
        local.role = next;
        await APP.AuthDB.put(local);
      }
      await loadUsers();
      APP.renderView();
      APP.toast('Role updated.', 'ok');
    } catch (e) { APP.toast(e.message, 'err', 5000); }
  };

  APP.actions['admin-disable'] = async function (el) {
    const u = findUser(el.dataset.id);
    if (!u || u.id === AUTH.user.id) return;
    try {
      if (AUTH.mode === 'server') {
        await APP.API.call('/api/admin/users/' + encodeURIComponent(u.id), { method: 'PATCH', body: { disabled: !u.disabled } });
      } else {
        const local = await APP.AuthDB.get(u.id);
        local.disabled = !local.disabled;
        await APP.AuthDB.put(local);
      }
      await loadUsers();
      APP.renderView();
      APP.toast(u.disabled ? 'Account enabled.' : 'Account disabled — it keeps its trips.', 'ok');
    } catch (e) { APP.toast(e.message, 'err', 5000); }
  };

  APP.actions['admin-reset'] = function (el) {
    const u = findUser(el.dataset.id);
    if (!u || AUTH.mode !== 'local') return;
    APP.openForm({
      title: 'Reset password for ' + u.name,
      size: 'narrow',
      fields: [{ k: 'password', label: 'New password', type: 'password', span: 2, help: 'Leave empty to remove the password (anyone on this device could then open the account).' }],
      values: {},
      onSubmit: async function (v) {
        try {
          const local = await APP.AuthDB.get(u.id);
          await APP.changeLocalPassword(local, v.password || '');
          await loadUsers();
          APP.renderView();
          APP.toast('Password updated for ' + u.name + '.', 'ok');
        } catch (e) { APP.toast(e.message, 'err', 5000); return false; }
      }
    });
  };

  APP.actions['admin-delete'] = async function (el) {
    const u = findUser(el.dataset.id);
    if (!u || u.id === AUTH.user.id) return;
    const ok = await APP.confirm({
      title: 'Delete ' + u.name + '’s account?',
      message: 'The account and its ' + (u.tripCount == null ? '' : u.tripCount + ' ') + 'trip(s) will be removed.',
      detail: 'This cannot be undone. Export their data first if you may need it.',
      confirmLabel: 'Delete account', danger: true
    });
    if (!ok) return;
    try {
      if (AUTH.mode === 'server') {
        await APP.API.call('/api/admin/users/' + encodeURIComponent(u.id), { method: 'DELETE' });
      } else {
        const all = await APP.Store.all();
        for (const t of all.filter(function (x) { return x.ownerId === u.id; })) await APP.Store.del(t.id);
        await APP.AuthDB.del(u.id);
      }
      await loadUsers();
      APP.renderView();
      APP.toast('Account deleted.', 'ok');
    } catch (e) { APP.toast(e.message, 'err', 5000); }
  };

  APP.actions['admin-export'] = async function () {
    try {
      let payload;
      if (AUTH.mode === 'server') {
        payload = await APP.API.call('/api/admin/export');
      } else {
        const users = await APP.AuthDB.all();
        const all = await APP.Store.all();
        payload = {
          app: 'Travel Itinerary Builder',
          app_version: APP.version,
          schema_version: APP.SCHEMA,
          exported_at: new Date().toISOString(),
          accounts: users.map(function (u) {
            return {
              id: u.id, name: u.name, email: u.email, role: u.role,
              createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, disabled: !!u.disabled,
              trips: all.filter(function (t) { return t.ownerId === u.id; })
            };
          })
        };
      }
      const name = 'tib-all-accounts-' + U.todayISO() + '.json';
      APP.IO.download(JSON.stringify(payload, null, 2), name, 'application/json');
      APP.toast('Exported ' + name + '.', 'ok');
    } catch (e) { APP.toast('Export failed: ' + e.message, 'err', 5000); }
  };
})();
