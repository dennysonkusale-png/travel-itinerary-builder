/* The Admin dashboard is built after plan.js, so the payment-requests card is
   attached here, once the view exists. */
(function () {
  'use strict';
  const APP = window.APP;
  if (!APP || !APP.views || !APP.views.admin) return;

  const baseAdmin = APP.views.admin;
  APP.views.admin = function () {
    let html = baseAdmin();
    const card = APP.claimsCard ? APP.claimsCard() : '';
    if (card) {
      const i = html.indexOf('<div class="card"');
      html = i >= 0 ? html.slice(0, i) + card + html.slice(i) : card + html;
    }
    return html;
  };

  const baseRender = APP.renderView;
  if (baseRender) {
    APP.renderView = function () {
      if (APP.route === 'admin' && APP.isAdmin && APP.isAdmin() && APP.loadClaims) {
        APP.loadClaims().then(function () { /* the list is drawn on the next render */ });
      }
      return baseRender.apply(this, arguments);
    };
  }
})();
