# HTTP API (server mode)

Base URL: your server, e.g. `https://trips.example.com`. All API routes live under `/api` and speak JSON.

- Authentication: `Authorization: Bearer <token>`. Tokens are `base64url(payload).HMAC-SHA256`, signed with `data/secret.key`, valid for `tokenDays` (default 7).
- Errors: `{ "error": "message" }` with `400` (bad input), `401` (no/invalid token, wrong password), `403` (disabled account, not an admin), `404`, `409` (duplicate email), `413` (body too large), `429` (rate limited), `500`.
- Bodies are JSON. Maximum size `maxBodyMB` (default 40 MB) so trips with photos fit.

## Public

### `GET /api/health`
```json
{ "app": "travel-itinerary-builder", "version": "3.0.0", "schema": 2,
  "host": "trips.example.com", "users": 3,
  "features": { "email": false, "outbox": true, "sync": true },
  "time": "2026-12-13T05:40:00.000Z" }
```
The app calls this to decide whether to use server accounts. `features.email` is `true` only when SMTP is configured.

### `POST /api/auth/register`
```json
{ "name": "Denny", "email": "denny@example.com", "password": "at least 8 chars" }
```
→ `201 { "user": {…}, "token": "…" }`. The **first** account is an administrator; `adminEmail` in the config forces that address to be admin too. Rate limit: 10 per 10 minutes per IP.

### `POST /api/auth/login`
```json
{ "email": "denny@example.com", "password": "…" }
```
→ `200 { "user": {…}, "token": "…" }`. Rate limit: 25 per 10 minutes per IP.

## Signed in

### `GET /api/auth/me` → `{ "user": {…} }`

### `PATCH /api/auth/me`
```json
{ "name": "…", "email": "…", "defaultFormat": "pdf", "emailOnExport": true, "password": "optional new password" }
```
→ `{ "user": {…} }`. Changing the email is rejected if another account uses it.

### `GET /api/trips` → `{ "trips": [ … ] }` — only the caller's trips.

### `PUT /api/trips/:id`
```json
{ "trip": { "id": "trip_abc", "title": "…", "days": [ … ] } }
```
Upserts. `ownerId` is always set to the caller; the id in the body must match the URL. → `{ "ok": true, "id": "…", "updatedAt": "…" }`

### `DELETE /api/trips/:id` → `{ "ok": true }`

### Social sign-in

| Endpoint | Purpose |
|---|---|
| `GET /api/auth/providers` | `{ providers: [{ id, name, configured }], email: true }` — only configured providers are listed |
| `GET /api/auth/oauth/:provider/start` | 302 to the provider with PKCE + signed state (404 if that provider is not configured) |
| `GET/POST /api/auth/oauth/:provider/callback` | Exchanges the code, links or creates the account, then redirects to `#oauth=<token>` (or `#oauth_error=<message>`) |

Supported ids: `google`, `apple`, `facebook`, `linkedin`, `twitter`, `zoho`. Details and console setup: [`SOCIAL-LOGIN.md`](SOCIAL-LOGIN.md).

### Plans and billing

Every account has a plan: `{ tier: "free" | "pro", limit: 3 | null, since, source }`, returned on `user` everywhere.

| Endpoint | Who | Purpose |
|---|---|---|
| `GET /api/billing/plans` | anyone | Free limit, plan prices, whether payments are configured |
| `POST /api/billing/redeem` `{ key }` | signed in | Redeems a one-time licence key → Pro |
| `POST /api/billing/checkout` | signed in | Creates a Razorpay order (501 with a clear message when unconfigured) |
| `POST /api/billing/payment` `{ orderId, paymentId, signature }` | signed in | Verifies the HMAC signature, then upgrades the account |
| `POST /api/admin/licence` `{ plan }` | admin | Issues a licence key |
| `GET /api/admin/licences` | admin | Lists issued keys and whether they were used |
| `PATCH /api/admin/users/:id` `{ plan: "pro" \| "free" }` | admin | Grants or removes Pro |

Creating a trip beyond the free limit returns **`402`** with `{ "code": "LIMIT_REACHED", "limit": 3 }`. Editing an existing trip, or writing to a trip shared with you, is never limited.

### Sharing

`GET /api/trips/:id/share` · `POST /api/trips/:id/share` · `PATCH|DELETE /api/trips/:id/share/:userId` — **owner only** (403 for editors and viewers).

```json
{ "email": "friend@example.com", "role": "editor" }   // role: editor | viewer
```
→ `201 { "members": [ … ], "pending": false, "message": "Access granted." }`. `pending: true` means that email has no account yet; the invitation is claimed automatically at registration.

Trips now come back with `_role` (`owner` / `editor` / `viewer`) on `GET /api/trips`, and a shared trip is written back to its owner's folder — `PUT` never changes `ownerId`. Only the owner can `DELETE` a trip.

### `POST /api/email`
```json
{ "to": "denny@example.com", "subject": "Your itinerary", "text": "…",
  "filename": "trip.pdf", "contentType": "application/pdf", "base64": "JVBERi0…" }
```
→ `{ "sent": true, "via": "smtp" }` or `{ "queued": true, "via": "outbox", "outbox": "outbox/mail-….eml" }`.
The recipient defaults to the caller's own address.

## Administrator

### `GET /api/admin/users`
```json
{ "users": [ { "id": "usr_…", "name": "…", "email": "…", "role": "admin",
  "createdAt": "…", "lastLoginAt": "…", "disabled": false,
  "tripCount": 4, "activityCount": 37, "bytes": 91234 } ] }
```

### `PATCH /api/admin/users/:id`
`{ "role": "admin" | "member", "disabled": true, "password": "optional reset" }` → `{ "user": {…} }`

### `DELETE /api/admin/users/:id`
Deletes the account **and its trips**. An administrator cannot delete themselves here.

### `GET /api/admin/export`
```json
{ "app": "Travel Itinerary Builder", "app_version": "3.0.0", "schema_version": 2,
  "exported_at": "…", "accounts": [ { "id": "…", "trips": [ … ] } ] }
```

## Storage layout

```
data/
  users.json                 [{ id, name, email, role, hash, salt, hasPassword, defaultFormat, emailOnExport, createdAt, lastLoginAt, disabled }]
  trips/<userId>/<tripId>.json   one file per trip (the canonical trip record)
  secret.key                 HMAC key for session tokens (mode 600)
  outbox/mail-*.eml          queued emails when SMTP is not configured
```
Writes are serialised and atomic (write to a temp file, then rename), so an interrupted request cannot corrupt a record.

## Access rules

| Endpoint group | Who can call it |
|---|---|
| `/api/health`, `/api/auth/register`, `/api/auth/login` | anyone |
| `/api/auth/me`, `/api/trips*`, `/api/email` | the signed-in account, for its own records only |
| `/api/admin/*` | administrators only (403 for members) |

- Trip ownership comes from the token. `PUT /api/trips/:id` writes into the caller's own folder, so a member cannot overwrite another account's trip even by guessing its id.
- `role` cannot be set through `PATCH /api/auth/me`; only an administrator can change a role through `/api/admin/users/:id`.
- Login answers with one message for an unknown email and a wrong password, so the endpoint cannot be used to enumerate accounts.

## Security notes

- Passwords: scrypt N=16384, r=8, p=1, 64-byte hash, 16-byte random salt, compared with `crypto.timingSafeEqual`.
- No password, hash or salt is ever returned by the API (`publicUser` filters the record).
- Path traversal is blocked: trip ids are sanitised and static files must stay inside `appDir`.
- Rate limiting is in-memory per IP; behind a proxy, set `X-Forwarded-For` correctly or the limit sees the proxy address.
- Serve over HTTPS. The server itself speaks plain HTTP — terminate TLS at nginx/Caddy/Cloudflare.
