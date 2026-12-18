/* =====================================================================
   "Designed by" credit — shown in the sidebar, the footer and exports
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;

  const DEFAULTS = {
    creditShow: true,
    creditName: 'Denny Sonkusale',
    creditLink: 'mailto:denny@sonkusale.in',
    creditRole: 'Designed & built by'
  };

  APP.creditDefaults = DEFAULTS;

  APP.credit = function () {
    const p = APP.prefs || {};
    return {
      show: p.creditShow !== false,
      name: (p.creditName || DEFAULTS.creditName).trim(),
      link: (p.creditLink || '').trim(),
      role: (p.creditRole || DEFAULTS.creditRole).trim()
    };
  };

  function mark() {
    return '<span class="credit-mark" aria-hidden="true">' + APP.ico('heart') + '</span>';
  }

  APP.creditLine = function (opts) {
    opts = opts || {};
    const c = APP.credit();
    if (!c.show) return '';
    const label = opts.short ? c.name : c.role + ' ' + c.name;
    const inner = mark() + '<span>' + U.esc(label) + '</span>';
    if (c.link) {
      return '<a class="credit-line' + (opts.cls ? ' ' + opts.cls : '') + '" href="' + U.attr(c.link) +
        '" target="_blank" rel="noopener noreferrer">' + inner + '</a>';
    }
    return '<span class="credit-line' + (opts.cls ? ' ' + opts.cls : '') + '">' + inner + '</span>';
  };

  APP.renderCredit = function () {
    const side = U.byId('sidebar-credit');
    if (side) {
      side.innerHTML = APP.credit().show
        ? APP.creditLine({ cls: 'in-sidebar' }) + '<span class="tiny muted">v' + U.esc(APP.version) + '</span>'
        : '<span class="tiny muted">v' + U.esc(APP.version) + '</span>';
    }
    const foot = U.byId('credit-foot');
    const dot = U.byId('credit-dot');
    const c = APP.credit();
    if (foot) foot.innerHTML = c.show ? APP.creditLine({ cls: 'in-footer' }) : '';
    if (dot) dot.hidden = !c.show;
  };

  /** One line for report/PDF exports, plain text. */
  APP.creditText = function () {
    const c = APP.credit();
    if (!c.show) return '';
    return c.role + ' ' + c.name + (c.link && c.link.indexOf('mailto:') === 0 ? ' · ' + c.link.replace('mailto:', '') : '');
  };

  APP.actions = APP.actions || {};
  APP.actions['credit-save'] = function () {
    const name = U.byId('credit-name');
    const link = U.byId('credit-link');
    const role = U.byId('credit-role');
    const show = U.byId('credit-show');
    APP.prefs.creditName = (name ? name.value : '').trim() || DEFAULTS.creditName;
    APP.prefs.creditLink = (link ? link.value : '').trim();
    APP.prefs.creditRole = (role ? role.value : '').trim() || DEFAULTS.creditRole;
    APP.prefs.creditShow = !!(show && show.checked);
    APP.savePrefs();
    APP.renderCredit();
    APP.toast('Credit updated.', 'ok');
  };

  APP.actions['credit-reset'] = function () {
    APP.prefs.creditName = DEFAULTS.creditName;
    APP.prefs.creditLink = DEFAULTS.creditLink;
    APP.prefs.creditRole = DEFAULTS.creditRole;
    APP.prefs.creditShow = true;
    APP.savePrefs();
    APP.renderCredit();
    APP.renderView();
    APP.toast('Credit reset.', 'ok');
  };
})();
