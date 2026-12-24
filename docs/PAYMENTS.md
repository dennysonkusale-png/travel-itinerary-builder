# Taking payments for Pro (Razorpay)

The **Get Pro** button on the paywall opens the provider's checkout, and the server confirms the payment
before the account is upgraded. Nothing is trusted from the browser: the signature is verified with your
secret, and each payment id can unlock one account once.

## 1. Get your keys

1. Create a Razorpay account at <https://dashboard.razorpay.com/signup>.
2. **Test mode** is on by default — use it until the flow is confirmed end to end.
3. Dashboard → **Account & Settings → API Keys → Generate Key**. You get a **Key Id** (`rzp_test_…`) and a
   **Key Secret** (shown once — copy it immediately).
4. Dashboard → **Account & Settings → Webhooks → Add New Webhook**:
   - URL: `https://your-domain.example/api/billing/webhook`
   - Secret: any long random string you choose
   - Events: `payment.captured` (and optionally `order.paid`)

## 2. Configure the server

`server/config.json`:

```json
{
  "planPrice": 499,
  "planCurrency": "INR",
  "payments": {
    "provider": "razorpay",
    "keyId": "rzp_test_…",
    "keySecret": "…",
    "webhookSecret": "the string you typed in the webhook form"
  }
}
```

Or the environment variables `PAYMENTS_PROVIDER`, `PAYMENTS_KEY_ID`, `PAYMENTS_KEY_SECRET`,
`PAYMENTS_WEBHOOK_SECRET`, `PLAN_PRICE`, `PLAN_CURRENCY`. Restart the server.

`GET /api/billing/plans` then reports `payments.configured: true`, and the paywall shows **Get Pro**.

## 3. Test it

- Open the site on your server, sign in, let the trial end (or use an account with the 3 trips used).
- Press **Get Pro** → Razorpay test checkout opens → pay with a test card
  (`4111 1111 1111 1111`, any future expiry, any CVV) or test UPI.
- The app should say *"Payment received — Pro is active"* and the plan chip should read **Pro**.
- In the dashboard, **Payments** shows the captured payment; `data/payments.json` records it.

If the browser closes before confirming, the **webhook** still upgrades the account — that is why the
webhook secret matters.

## 4. Going live

1. Complete Razorpay's KYC and activate the account.
2. Generate **live** keys (`rzp_live_…`) and swap them into the config.
3. Point the webhook at the same URL and keep the same events.
4. Test one small real payment yourself before announcing it.

## How it is protected

| Risk | Handling |
|---|---|
| Forged "payment succeeded" call | Server recomputes the HMAC of `orderId|paymentId` with your key secret and refuses a mismatch |
| Replaying someone's payment id | Payment ids are stored; a used id returns `409` for any other account |
| Browser closes mid-payment | Webhook (`payment.captured`) upgrades the account after verifying `X-Razorpay-Signature` |
| Price tampering | The amount comes from the server config, not from the page |
| Webhook spoofing | Signature over the raw body with the webhook secret; unsigned requests get `400` |

## Several payment accounts (UPI or bank)

The owner can list as many accounts as needed — a personal UPI id, a business UPI id, a bank account for
NEFT/IMPS, anything.

**Browser/app (local accounts):** Settings → **Payments** → add an account: type (UPI or Bank transfer),
a label such as *Personal GPay* or *HDFC savings*, then the UPI id / payee name, or the account holder,
account number, IFSC and bank. Add as many as you like; each can be edited or removed.

**Server:** put them in the config:

```json
"payments": {
  "methods": [
    { "type": "upi",  "label": "Personal GPay", "upiId": "name@okhdfcbank", "name": "Denny Sonkusale" },
    { "type": "upi",  "label": "Business",      "upiId": "business@okhdfcbank", "name": "Sonkusale Travels" },
    { "type": "bank", "label": "HDFC savings", "holder": "Denny Sonkusale",
      "account": "50100012345678", "ifsc": "HDFC0001234", "bank": "HDFC Bank" }
  ]
}
```

A single `upiId` still works if you prefer one account.

**What the buyer sees:** the paywall lists every account with its details — UPI ids get *Open UPI app* and
*Copy UPI id*, bank accounts get *Copy details*. With more than one, a **“Which account did you pay?”**
selector sits above the reference box, and the payment request records the chosen account so the Admin
dashboard shows it next to the reference.

## Paying by UPI (no gateway needed)

Works with no Razorpay account, including the phone app and the GitHub Pages demo:

1. **Settings → Payments** (local mode) or `payments.upiId` / `payments.upiName` in the server config:
   enter the UPI id that should receive the money.
2. The paywall then shows **Pay ₹499 by UPI** — the id, a *Copy UPI id* button, an **Open UPI app** button
   that launches GPay / PhonePe / Paytm with the amount filled in, and a box for the reference.
3. The buyer pays, types the UTR/reference and presses **I have paid**. That creates a payment request.
4. **Admin dashboard → Payment requests** lists it. Approve → that account becomes Pro (source `upi`);
   Reject → the request closes.

In server mode the requests live on the server (`data/claims.json`, `/api/billing/claim`,
`/api/admin/claims`); in local mode they are kept on the device. Nothing is trusted automatically — the
owner checks the reference in their UPI app before approving.

## Alternatives to paying

Both remain available and need no provider: **licence keys** (Admin dashboard → *Licence key*) and a
direct **admin grant**. They are what to use if you would rather not run a payment provider at all.
