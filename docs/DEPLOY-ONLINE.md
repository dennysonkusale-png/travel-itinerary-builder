# Put the app online (HTTPS, real accounts)

The app and its accounts server ship in one image: the server serves `app/` and the API from the same address, and the app detects `/api/health` and switches to server accounts by itself. You need a host that runs Docker (or Node 18+).

> **Why you are doing this step:** hosting needs an account on a provider, and those accounts are tied to you (billing, domain, ownership). Everything else — image, config, health checks, docs — is already in this repository.

## Before you start

Decide two things, both set as environment variables:

| Variable | Why |
|---|---|
| `ADMIN_EMAIL` | Your address. Only this account becomes administrator — without it, whoever registers first does, and on a public URL that could be a stranger. |
| `REGISTRATION_CODE` | Optional but recommended: a shared word people must type to create an account. Leave it empty for an open demo. |

Optional, to sell Pro: `PAYMENTS_PROVIDER=razorpay`, `PAYMENTS_KEY_ID`, `PAYMENTS_KEY_SECRET`, and `PLAN_PRICE=499` / `PLAN_CURRENCY=INR`. Without these the *Get Pro* button says payment is not set up, and you can still grant Pro from the Admin dashboard or hand out licence keys. `FREE_TRIP_LIMIT` changes the free allowance (default 3).

Optional, for “email me a copy”: `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM`. Without SMTP, emails are written to `data/outbox/*.eml`.

## Option A — Render (easiest, ~5 minutes)

1. Create a free account at <https://render.com> and connect GitHub.
2. **New → Blueprint**, pick this repository. Render reads `render.yaml` and shows one web service.
3. Fill the two secrets it asks for: `ADMIN_EMAIL`, `REGISTRATION_CODE`.
4. **Apply.** The first build takes ~2 minutes; the health check is `/api/health`.
5. Open the `https://<name>.onrender.com` URL, create your account with the admin email and the invitation code.

Notes
- `render.yaml` asks for the **Starter** plan because persistent disks are not available on the free tier. On free, the app works but `data/` is wiped on every redeploy (trips live in the browser, but accounts would reset). If you stay on free, redeploy only when you accept that.
- Every push to `main` redeploys automatically (`autoDeploy: true`).

## Option B — Fly.io (free allowance, ~10 minutes)

```bash
fly auth login
fly launch --no-deploy --copy-config --name travel-itinerary-builder
fly volumes create tib_data --size 1 --region bom
fly secrets set ADMIN_EMAIL=you@example.com REGISTRATION_CODE=pick-a-word
fly deploy
```
`fly.toml` already sets `DATA_DIR=/data`, the volume mount, HTTPS redirect and a health check. `https://travel-itinerary-builder.fly.dev`.

## Option C — your own VPS with Docker

```bash
git clone https://github.com/dennysonkusale-png/travel-itinerary-builder.git
cd travel-itinerary-builder
docker build -t tib .
docker run -d --name tib -p 127.0.0.1:8080:8080 \
  -v /srv/tib-data:/app/server/data \
  -e ADMIN_EMAIL=you@example.com \
  -e REGISTRATION_CODE=pick-a-word \
  tib
```
Then put nginx/Caddy in front for TLS — see [`DEPLOY.md`](DEPLOY.md) for the server block, systemd alternative and backup commands.

## After it is live

1. Visit the URL → **Create account** with your admin email and the invitation code.
2. Open **Admin Dashboard** → you should see your account and the itinerary updates feed.
3. Send the URL and the invitation code to the other people; they register their own accounts.
4. Set **Settings → Server URL** to the same address if you ever open the app from a file instead of the site.
5. Back up `data/` (accounts, trips, activity log, outbox). `data/secret.key` signs sessions — keep it or everyone simply signs in again.

## What the server does with the data

```
data/users.json              accounts (scrypt hashes only)
data/trips/<userId>/*.json   one file per trip, per account
data/activity.jsonl          itinerary updates shown on the admin dashboard
data/outbox/*.eml            queued emails when SMTP is not configured
data/secret.key              session token signing key
```

Members can only read their own trips; the admin-only endpoints (`/api/admin/*`) return 403 for them. See [`AUTH_API.md`](AUTH_API.md).

## Health and monitoring

`GET /api/health` returns the app name, version, schema and enabled features — use it as the platform health check (already configured in `render.yaml` and `fly.toml`). It deliberately exposes no account data.
