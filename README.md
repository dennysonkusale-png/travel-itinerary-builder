# Travel Itinerary Builder

[![CI](https://github.com/dennysonkusale-png/travel-itinerary-builder/actions/workflows/ci.yml/badge.svg)](https://github.com/dennysonkusale-png/travel-itinerary-builder/actions/workflows/ci.yml)
![version](https://img.shields.io/badge/version-3.4.0-0f6fb8)
![node](https://img.shields.io/badge/node-%3E%3D18-339933)
![PWA](https://img.shields.io/badge/PWA-installable-5a0fc8)

**Plan Smart. Travel Better.** — a travel planner where people sign in, build a day-by-day itinerary, track the budget, and export the trip in the format they need (PDF, Word, PowerPoint, Excel, CSV, JSON, XML, YAML, calendar, or an encrypted ZIP backup).

Runs offline-first in the browser as an installable PWA, with an optional zero-dependency Node server for real accounts, cross-device sync and emailing exports.

![Dashboard](docs/screenshots/dashboard.jpg)

## Live demo

**https://dennysonkusale-png.github.io/travel-itinerary-builder/**

The demo is the same `app/` folder served by GitHub Pages, running in **local-account mode**: create any account and your trips stay in your own browser — nothing is shared, and there is no backend to abuse. Map tiles, weather, currency rates and route estimates need internet; everything else works offline once the page has loaded.

*How it is published:* GitHub Pages serves this repository from the **root of `main`**. The root `index.html` is a one-line redirect to `app/index.html`, so the app works without changing any Pages setting. (If you prefer a clean root URL, set **Settings → Pages → folder `/app`** instead; the redirect then simply stops being used.)

To run the demo with real server accounts and sync instead, use the Node server — see [Run it](#run-it).

---

## Contents

- [What it does](#what-it-does)
- [Run it](#run-it)
- [Accounts and roles](#accounts-and-roles)
- [Export formats](#export-formats)
- [Repository layout](#repository-layout)
- [Build from source](#build-from-source)
- [Tests and CI](#tests-and-ci)
- [Privacy and security](#privacy-and-security)
- [Limitations](#limitations)
- [Documentation](#documentation)

---

## What it does

| Area | Highlights |
|---|---|
| **Itinerary** | One dated timeline per day, exact start/end times, drag to reorder, move between days, done/favourite flags, route distance, weather |
| **Trips** | Create, edit, duplicate, archive, favourite, save as template; auto-generated days for the date range; per-trip palette |
| **Planners** | Travellers and contributions · transport (flights, trains, buses, ferries) · accommodation · food with reservations and dietary notes · shopping · packing with templates · documents · photo gallery · notes and reminders |
| **Money** | Budget vs actual, emergency fund, category doughnut and daily bars, who-paid-what splitting, currency converter with the rate date |
| **Views** | Dashboard with stats and countdowns, month/week/day calendar, map with route line, yearly travel statistics |
| **Import / Export Centre** | Choose scope (all trips / selected trips / one trip / selected days) and modules, then export as a report or as data; imports with preview and duplicate handling |
| **Accounts** | Sign-in, per-user trips, administrator dashboard with the account list and an itinerary-updates feed, in-app user manual, per-user default export format, email-an-export |
| **Collaboration** | Share a trip with friends by email as **can edit** or **can view**; viewers get a read-only app; pending invitations apply when that email signs up; changes sync (server mode polls every 25 s) |
| **Locations** | Every location field is a picker: type and pick from a dropdown of your trip's places plus 100 built-in destinations, use **my current location**, or drop a pin on the map — coordinates are saved for the map and route estimate |
| **Photos** | Multi-photo upload (picker, camera, drag-and-drop), thumbnails, lightbox, captions, bulk delete, several photos per activity and per day |
| **Sign-in** | Email and password, or Google, Apple, Facebook, LinkedIn, X and Zoho through the server |
| **Plans** | 3 free itineraries, Pro unlimited — enforced in the app and on the server; unlock by admin grant, licence key or online payment |
| **Assistant** | Chat and voice: *“add sunrise at Marina Beach tomorrow 6am”*, *“add 500 rupees for lunch”*, *“pack a power bank”*, *“what is planned on day 2”*, *“open budget”*, plus 17 built-in FAQs. Rule-based and on-device — no API key, nothing sent anywhere |
| **Look and feel** | Light/dark/system, 13 palettes plus custom colours, saved themes, fonts, background photo, text size |

<p align="center">
  <img src="docs/screenshots/signin.jpg" width="32%" alt="Sign in">
  <img src="docs/screenshots/admin.jpg" width="32%" alt="Admin dashboard">
  <img src="docs/screenshots/manual.jpg" width="32%" alt="User manual">
</p>

---

## Run it

### 1. Just open the app (local accounts, no server)

Open `app/index.html` in a browser — it is a complete single file, so you can also copy just that one file anywhere. Create an account; the first one becomes the administrator. Accounts and trips live in that browser only.

### 2. Run the server (real accounts, sync, email)

```bash
cd server
cp config.example.json config.json     # set port, appDir, optional SMTP
node server.js                          # → http://localhost:8080
```

Node 18+. **No `npm install` required** — `nodemailer` is optional and only used when SMTP is configured.

Open `http://localhost:8080`; the app detects `/api/health` and switches to server accounts automatically.

### 3. Host it

Any Node host works — VPS, Fly.io, Render, Railway, a Raspberry Pi. Put HTTPS in front (nginx/Caddy/Cloudflare) and back up `server/data/`. Full walkthrough: [`docs/DEPLOY.md`](docs/DEPLOY.md).

---

## Android app

**[Download the APK](https://github.com/dennysonkusale-png/travel-itinerary-builder/releases/download/v3.0.0-android/Travel-Itinerary-Builder-v3.0.0-android.apk)** (712 KB, Android 7+)

The APK is a thin WebView host around the same web build — no separate codebase. `app/` is bundled into the APK at build time, served on a secure local origin so IndexedDB, localStorage and the service worker behave exactly as in a browser. Exports (PDF, Excel, ZIP, …) are written to the phone's **Downloads** folder.

Install: copy the file to the phone, allow “install unknown apps” for your browser or file manager when prompted, open it. Android will warn that the app is from an unknown developer — expected for a debug-signed build.

- Built by [`.github/workflows/android.yml`](.github/workflows/android.yml) on every change; pushing a `v*` tag publishes a release with the APK attached.
- Source and build notes: [`android/README.md`](android/README.md).
- **Bring your trips across:** in the app, *Import / Export → Choose file* and pick a `.json` or `.zip` backup from Downloads — or tap the backup in your Files app and choose **Travel Planner**. It opens the usual preview, so nothing changes until you confirm.
- Debug-signed by default, so it is for testing and sharing, **not** the Play Store. The release
  workflow does sign a proper release build when you add the `ANDROID_KEYSTORE_BASE64`,
  `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS` and `ANDROID_KEY_PASSWORD` repository secrets —
  see `.github/workflows/android.yml`.
- Printing is not available inside the app (WebView cannot print) — use **Export → PDF**; the app tells you this when you tap Print.
- Prefer no APK? The PWA installs from Chrome: open the [live demo](#live-demo) → menu → *Add to Home screen*.

## Assistant and voice

The **Assistant** section (and the microphone next to the chat box) takes plain sentences:

| Say or type | What happens |
|---|---|
| *add sunrise at Marina Beach tomorrow 6am* | Adds the activity to the right day, with time, place and coordinates if the place is known |
| *add temple visit on day 2 at 7am* | Uses day 2's date and tags it as a religious visit |
| *add 500 rupees for lunch* | Logs an expense |
| *pack a power bank* | Adds a packing item |
| *what is planned on day 2* / *how much have I spent* | Answers from the trip |
| *open budget*, *show calendar* | Navigates |
| *how do I export to PDF* | Answers from the 17 built-in FAQs |

Replies can be read aloud (toggle in the Assistant), and every created item has an **Undo** button in the chat.

Voice input uses the browser's speech recognition in Chrome, and the phone's own recogniser in the Android app (the app asks for the microphone permission the first time). Safari and Firefox have no speech API — typing works everywhere.

This is a rule-based assistant, not a cloud language model: it understands the patterns above and says so plainly when it does not understand, rather than inventing an answer.

## Picking a location

Anywhere the app asks for a place (activities, days, destinations) you get three ways to fill it:

1. **Type and pick** — the dropdown suggests places already in this trip first, then a built-in list of ~100 destinations (India and abroad) with coordinates.
2. **My location** — uses the device position; needs permission, and a secure page (https or the app).
3. **Pick on map** — a map opens with a search box; tap anywhere to drop a pin, drag it to adjust, then *Use this location*. Offline, it falls back to entering latitude/longitude by hand.

The coordinates are stored on the record, so the trip map and the route estimate work without retyping anything. In the Android app the location permission is requested the first time you tap *My location*.

## Sharing a trip

Open a trip → **Share** (owner only) → add someone by email and pick **Can edit** or **Can view**.

- **Can edit** — they can change days, activities, budget, packing and everything else, exactly like the owner. Their saves go to the owner's copy; ownership never changes hands.
- **Can view** — everything opens read-only: edit buttons, quick-add and the floating button are hidden, drag-and-drop is off, and the save path itself refuses with a clear message (so it cannot be bypassed from the console).
- Only the owner can invite, change a role, remove someone or delete the trip. Editors cannot invite others.
- No account yet? The invitation is stored and applies the moment that email signs up.
- Server mode: changes appear for everyone within 25 seconds (the app polls), and the share list lives with the trip.
- Local mode: sharing works between accounts in the same browser; for friends on other devices, use the server.

## Designed by

A small credit sits at the bottom of the menu and in the app footer, and it is printed at the end of
exported HTML/PDF reports. Change the label, name and link — or hide it — in **Settings → Designed by**.
The default is *Designed & built by Denny Sonkusale*.

## Maps: OpenStreetMap, Google Maps or Apple Maps

**Settings → Maps** lets each person choose:

| Choice | What it needs | What happens |
|---|---|---|
| **OpenStreetMap** (default) | nothing | Maps draw straight away, free |
| **Google Maps** | a Google Maps API key (Maps JavaScript API) | Maps draw with Google tiles; without a key the app says so and keeps using OpenStreetMap |
| **Mappls (MapmyIndia)** | a Mappls access token from auth.mappls.com (free tier) | Indian maps with detailed local roads and landmarks; without a token it falls back the same way |

The choice also changes every **“Open in …”** button on activities, so tapping it opens that place in the
map app you actually use (Mappls, Google Maps or openstreetmap.org). Keys are stored on the device only.

## What counts as "actual spending"

The total is **the expenses you logged plus the actual amounts you typed on items** — activity *actual
cost*, transport *actual fare*, stay *actual price*, meal cost and shopping price. So a fare entered on
an activity or a booking still shows up in the total instead of reading ₹0.

- The strip under the trip header names the sources: *activities ₹18,870 · transport ₹11,690*.
- Budget → **Where the money went** lists each source with a total, and says plainly that the same amount
  entered twice (say a fare on both the activity and the transport booking) is counted twice — so a
  duplicate is easy to spot and delete.
- The category chart uses the same definition, so it always adds up to the headline total.

## The running total follows you

A strip sits under every trip's header — on the itinerary, budget, food, gallery, every trip page:

```
BUDGET ₹25,000     SPENT SO FAR ₹4,900 (3 entries)     LEFT ₹20,100
```

- It updates the moment an expense is saved, and turns red with **Over budget** when you pass it.
- Saving an expense also confirms the new total: *Expense added — ₹4,900 spent in total · ₹20,100 left*.
- Tap the strip to open Budget & Expenses.
- The Dashboard's **Actual spending · all trips** adds every trip together and shows how much of the
  planned budget that is.

## Daily spending totals

- The **Daily summary** on the itinerary shows *Spent this day* — the total of every expense logged with
  that date, with the count, how much is left of the day budget, and a **Log an expense for this day**
  button that opens the form already dated.
- **Budget → Day by day** lists each date with *Planned* (estimates on that day's activities and meals),
  *Spent* (what you logged) and *Under / over*, ending in a **Total** row — planned, spent and the
  difference for the whole trip.
- The header chip on each day also shows the day's spend, so you see it without opening Budget.

## The assistant plans whole trips

Ask in the chat (or by voice):

- **“plan 3 days in Goa”**, **“weekend in Manali”**, **“itinerary for Jaipur”**, **“plan 4 days in Udaipur from 12 Jan 2027”**
- **“plan like my last trip”** — reuses an earlier trip as the template

It builds a complete, editable itinerary in one go: dated days, timed activities with estimated costs and
map coordinates, a destination on the map, a budget and a packing list — then opens it. **Undo** removes it
again if you don't like it.

Two sources, in this order:

1. **Your own past visits.** If you have travelled to that place before (matched on city, region or trip
   title) the new trip is built from that one — your café stop, your timings, your notes — shifted to the
   new dates. Say *“plan like my last trip”* to reuse the most recent trip to any place.
2. **The built-in library** of Indian destinations: Goa, Jaipur, Agra, Delhi, Mumbai, Udaipur, Varanasi,
   Manali, Shimla, Rishikesh, Munnar, Ooty, Darjeeling, Leh, Andaman and Nagpur — each with 6–8 real
   sights, rough costs, durations and coordinates.

A place it does not know gets a clear answer listing what it can plan, rather than an invented itinerary.
It is rule-based on purpose: no API key, no network, nothing leaves the device.

## Photos and memories

- **Add many at once** — pick a whole trip in one go, drag a folder of files onto the page, or use *Take a photo* on the phone.
- Each photo is resized to 1600 px and a 420 px thumbnail is generated for the grid, so a hundred photos stay manageable; the header shows how much space they use.
- **Lightbox** with next/previous and arrow keys, captions, download, and per-photo size.
- **Bulk actions** — select all, delete selected, filter by day.
- Activities and days hold **several photos each** (the first is the cover), and they all appear in the gallery under *Photos on activities* / *Photos by day*.
- If the device runs out of space the upload stops cleanly: the photos already added are kept and the app says how many, suggesting a ZIP backup.

### Importing a photo backup

**Import / Export → Import photos** (also a button in the Gallery) takes the ZIP you downloaded earlier and
puts the photos back:

- `tib-photos-….zip` — one folder per trip; each folder is matched to the trip **by its name**, anything
  else goes into the trip you have open.
- a **full copy with photos** archive — matched exactly by trip and activity, because it carries
  `photos/index.json`.
- loose image files — imported like a normal upload (resized, thumbnails generated).

It tells you what happened: *3 photos imported (3 → Goa 2027)*.

### Reminders and a full copy when you want one

- If photos have not been downloaded for **30 days** (or ever), a card appears on the Dashboard and in
  the Gallery: *Keep your photos safe* — with **Download photos**, **Remind me in 7 days** and
  **Do not remind me**. The switch and the last-download date live in Settings → Photo reminders.
- **Full copy with photos** (Import / Export) builds one larger ZIP with the backup plus every photo as
  a normal JPEG in `photos/<trip>/`, and a `photos/index.json` saying which photo belongs to which trip
  and activity. Restoring that archive puts the photos back where they were.

### Photos stay out of backups

Backups (ZIP and JSON) deliberately **do not contain photos** — they hold everything you typed: trips,
days, activities, travellers, expenses, notes and documents. Photos stay on the device, and the app says
so in a popup before every backup, showing the saving (for example *1 KB instead of 19 KB*). From that
popup you can **download the photos as their own ZIP** to keep on your phone or upload to cloud storage
(Google Photos, Drive, iCloud, OneDrive), then continue with the backup.

## One account on the web and on the phone

By default the app keeps everything in the browser or app it is opened in. Connect it to **your own
server** and both places share one account:

1. Deploy the server once — see [`docs/DEPLOY-ONLINE.md`](docs/DEPLOY-ONLINE.md) (Docker, Render or Fly, or `node server/server.js` anywhere).
2. In the web page: **Settings → Data & sync → Connect to a server**, paste the address, press *Test connection*, then *Use this server*.
3. In the Android app: same screen (or the *Connect to it* link under the sign-in form) — the app can point at any server.
4. Sign in with the same account on both.

After that, every change is written to the server, pulled when the app comes back into view, and refreshed
every 25 seconds. **Sync now** forces a pull. Nothing is exported or imported by hand, and both sides show
the same trips, expenses and photos.

## Currency rates

The converter uses two free providers in turn — **Frankfurter** (ECB) and **open.er-api.com** — because the
ECB list has no rupee: INR pairs only work through the second one. If a provider fails it moves to the next,
and pairs that are not published directly are computed through USD. When nothing can be reached the app
falls back to the last rate saved on the device and says so (*“Showing the last rate saved on this device
(2026-12-01)”*). It never invents a number.

## Staying signed in

Both the sign-in and the create-account form carry **“Keep me signed in on this device”**, ticked by default:

- Ticked — the session is stored on the device and lasts a year on a server account (or until you sign out, on a local account). Reopening the app or reloading the page goes straight to your dashboard.
- Unticked — the login lasts only until the app or browser is closed.
- A network failure never signs you out: if the server cannot be reached, the app keeps the stored session and shows your saved data until it can sync.

## Signing and security

The Android APKs are signed with a key that is **not** in the repository. It lives in four GitHub Actions
secrets (`ANDROID_KEYSTORE_BASE64`, `ANDROID_KEYSTORE_PASSWORD`, `ANDROID_KEY_ALIAS`,
`ANDROID_KEY_PASSWORD`); the workflow signs only when they exist and otherwise builds a debug APK with a
warning that it will not install over an existing app.

The key that was briefly committed in v3.17.0–v3.19.0 is treated as **compromised**, was deleted and purged
from the repository history, and is replaced by a new one. Because the key changed, moving to v3.20.0 or
later needs one uninstall — export a backup and download your photos first.

## Updating the Android app

Every APK is signed with the **same key** (`android/keystore/tib-release.p12`), so a new version installs
straight over the old one — no uninstalling, and your trips, photos and settings stay in place.

Earlier builds (v3.16.0 and before) were signed with a throw-away debug key that changed on every build,
which is why Android answered *"App not installed as package conflicts with an existing package"*.
**One last uninstall is needed when moving to v3.17.0 or later**; after that updates are normal.

The browser version needs nothing at all: it updates itself on the next reload.

## Sign in with Google, Apple, Facebook, LinkedIn, X or Zoho

On the server version the sign-in screen offers the providers you have configured, plus email:

- Standard OAuth 2.0 authorisation-code flow with **PKCE**, a signed single-use `state`, and the session token returned in the URL fragment (then stripped).
- Accounts are matched by **verified email**, so signing in with Google on an address that already exists links the provider to that account instead of creating a duplicate — your trips are all there.
- New accounts land on the Free plan; disabled accounts are refused; unverified emails are refused.
- X never shares an email, so that account is created with a placeholder address the person can replace in Settings.
- Buttons appear only for providers you have configured — no dead buttons. In local mode (no server) you sign in with an email.

Setup for each provider — consoles, scopes, redirect URIs, Apple's key file — is in [`docs/SOCIAL-LOGIN.md`](docs/SOCIAL-LOGIN.md).

## Taking money for Pro

Two ways to take money: **UPI** (no gateway — the buyer pays your UPI id, sends the reference, you approve
it in the Admin dashboard) or **Razorpay** (card/UPI checkout with server-side verification). Set either one
and the paywall uses it; with neither it tells you how to add one.

The paywall's **Get Pro** button opens Razorpay Checkout and the server verifies the payment before the
account is upgraded — signature checked with your key secret, each payment id usable once, and a webhook so
a payment still lands if the browser closes. Set `payments.keyId`, `keySecret` and `webhookSecret` on the
server and it turns on; without them the button says payment is not configured. Full steps, test cards and
the live checklist: [`docs/PAYMENTS.md`](docs/PAYMENTS.md).

## Plans: 3 itineraries or 30 days free, then Pro

A new account gets **both** a 3-itinerary allowance and a **30-day trial** — whichever ends first is the
limit:

- The chip in My Trips shows the state: *“2 of 3 trips · 18 days left”*, *“Free trial ended”*.
- In the last week a banner appears on the dashboard; the paywall appears when someone tries to create a
  trip after the trial ends or after the third trip.
- **Everything already built stays usable**: opening, editing, exporting, backups and sharing keep working
  after the trial. Only creating a *new* trip needs Pro.
- The trial length is one setting: `TRIAL_DAYS` on the server (default 30, `0` = no time limit), or per
  account from the Admin dashboard (`trialDays`, and `trialSince` to backdate for support cases).



| | Free | Pro |
|---|---|---|
| Itineraries | **3** | Unlimited |
| Planning tools, exports, backups, sharing, assistant | yes | yes |
| Price | ₹0 | ₹499 once |

The limit is enforced on every path that creates an itinerary — the new-trip form, duplicate, import and the sample trip — and again on the server, so it cannot be bypassed by calling the API directly. Viewers of a shared trip never consume their own allowance, and editing an existing trip is never blocked.

Ways to unlock Pro:

1. **Administrator** — Admin dashboard → the account row → *Give Pro* (works in both local and server mode).
2. **Licence key** — Admin dashboard → *Licence key* creates a one-time `TIB-PRO-…` key; the person redeems it under **Plan → Already have a licence key**. Keys are single-use and stored in `data/licences.json`.
3. **Online payment** — if `payments.provider`, `payments.keyId` and `payments.keySecret` (Razorpay) are set on the server, the *Get Pro* button opens a real checkout, and the server verifies the payment signature before upgrading the account. Without those keys the button explains that payment is not configured.

The plan lives on the account (`user.plan`), so it applies to every device that signs in — including any future native app built on the same API.

## Put it online

The app and its accounts server ship as one Docker image; the app switches to server accounts automatically when it is served by the API.

- **Render (blueprint):** New → Blueprint → pick this repo → set `ADMIN_EMAIL` and `REGISTRATION_CODE` → Apply. `render.yaml` is included.
- **Fly.io:** `fly launch --no-deploy`, create a volume, `fly secrets set ADMIN_EMAIL=… REGISTRATION_CODE=…`, `fly deploy`. `fly.toml` is included.
- **Any VPS:** `docker build -t tib .` and run with a volume for `data/`; nginx/Caddy for TLS.

Full walkthrough, including what each environment variable does and how to back up the server: [`docs/DEPLOY-ONLINE.md`](docs/DEPLOY-ONLINE.md).

`ADMIN_EMAIL` decides who is administrator — set it before the first sign-up, or the first person to register becomes admin. `REGISTRATION_CODE` keeps a public URL closed to strangers; the sign-up form asks for it automatically.

## Accounts and roles

| Role | Can do |
|---|---|
| **Administrator** (first account, or promoted) | Everything a member can, plus the Admin dashboard: accounts, activity, promote/demote, disable/enable, reset local passwords, delete accounts, export all data |
| **Member** | Sign in, plan their own trips, export and back up their own data |

- **Local mode** — accounts in IndexedDB, passwords hashed with PBKDF2-HMAC-SHA256 (210,000 iterations). A password is optional for a personal device; the sign-in screen marks those accounts.
- **Server mode** — passwords hashed with scrypt (N=16384, r=8, p=1), sessions as HMAC-SHA256 signed tokens (7 days by default), trips synced per user.
- Every trip carries an `ownerId`; users only ever see their own. Trips from before accounts existed can be claimed by the administrator.

---

## Export formats

| Format | Use it for | Lossless |
|---|---|---|
| PDF, HTML | Printing, sending to family | — |
| DOCX, PPTX | Editing in Word / presenting | — |
| XLSX, CSV | Spreadsheets, budgets, lists | tabular only |
| JSON, XML, YAML | Moving data between systems | **yes** |
| ZIP backup | Full backup incl. photos and documents, optional AES-256-GCM password | **yes** |
| ICS | Google Calendar, Apple Calendar, Outlook | events only |

Reports take options: cover page and photo, A4/Letter, portrait/landscape, page numbers, header/footer, compact or detailed, and per-section include toggles.

---

## Repository layout

```
app/                  the built PWA (index.html + manifest + service worker + icons)
android/              WebView app; bundles app/ into the APK
src/                  modular sources; src/build.py assembles app/index.html
server/               zero-dependency Node API: auth, trips, admin, email, static hosting
docs/                 data model, import/export reference, API, deployment, QA checklist
.github/workflows/    CI: syntax check, reproducible build, live API round-trip
```

Architecture in one line: **the browser owns the data** (IndexedDB, offline-first); the server is an optional sync + accounts + mail layer; every export is generated client-side.

---

## Build from source

The app is plain HTML, CSS and JavaScript — no bundler, no framework.

```bash
python3 src/build.py app/index.html
```

`build.py` inlines `src/styles.css` and the JS modules (in dependency order) into `src/index.html`, producing the single-file app. The build is deterministic: running it twice produces identical bytes, which CI checks against the committed `app/index.html`.

---

## Tests and CI

`.github/workflows/ci.yml` runs on every push:

1. `node --check server/server.js`
2. rebuild from `src/` and `cmp` against `app/index.html` (fails if the committed build is stale)
3. start the server, check `/api/health`
4. register → create a trip → read it back through the API

Manual and automated checks that were run for the current release — including browser automation for accounts, isolation, admin, exports, backups, encryption and offline mode — are listed in [`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md).

---

## Privacy and security

- No analytics, no third-party trackers, no uploads. The only network calls are optional features: map tiles (OpenStreetMap), weather and geocoding (Open-Meteo), currency rates (Frankfurter/ECB), route distance (OSRM).
- Emails always go to the signed-in account's own address, so an export cannot be sent to a third party by mistake.

**Who can see what**

| | Member | Administrator |
|---|---|---|
| Their own trips, exports, backups | yes | yes |
| Another member's trips | **no** | no — the API and the app only ever load your own records |
| The account list (names, emails, activity) | **no** — the Admin dashboard shows “Administrators only” and never requests the list | yes |
| Passwords | never, in any form | never — only a hash exists |

How it is enforced:

- **Per-user records.** Every trip carries `ownerId`. The app loads only records where `ownerId` matches the signed-in account; the server keeps one folder per account (`data/trips/<userId>/`) and derives the owner from the token, never from the request body.
- **Admin-only endpoints.** `/api/admin/*` returns 403 for members. Role is not writable through `/api/auth/me`; only an administrator can change a role, and the first account is the only automatic administrator.
- **No account list on the sign-in screen.** Each person types their own email. Previously the app offered a “choose an account” list, which showed everyone's name and email — that is gone.
- **No account enumeration.** A wrong password and an unknown email return the same message, so the form cannot be used to discover who has an account.
- **Clean sign-out.** Signing out clears trips, import previews, the active trip, last-export details, the sync queue and the session — nothing of the previous user is left in the next session.

**How the session is carried.** In server mode the token issued at sign-in is kept in browser storage — `localStorage` when "remember me" is on, `sessionStorage` when it is off — and sent as a bearer token on each request. Any script running on the page could read it, which is why this app loads no third-party code beyond its pinned libraries, escapes everything it renders, and serves its own fonts. A deployment that needs the token hidden from scripts altogether should terminate the API behind HttpOnly cookies.

**The one caveat, stated plainly:** in *local mode* the data lives in the browser, so anyone who can open developer tools on that device can read the browser's own storage (including password *hashes*, never plaintext). Local accounts keep honest users apart; they are not a defence against someone with access to the device. Use **server mode** when that matters — there, records are separated on the server and a member's token can only reach their own data.

---

## Limitations

- No native Android/iOS/Windows/macOS builds — this is the web/PWA implementation. `docs/DATA_MODEL.md` defines the record format a native client would share.
- Sync is per-trip last-write-wins (no field-level merge, no live collaboration).
- No self-service password reset by email; an administrator resets local passwords and can set a new server password.
- PDF import is unsupported; DOCX/PPTX/ODT/HTML import is a reviewed text workflow.
- Reminders fire only while a tab is open. Interface language is English; date/time/number formats are configurable.

---

## Documentation

| File | Contents |
|---|---|
| [`docs/DATA_MODEL.md`](docs/DATA_MODEL.md) | Schema v2, entities, relationships, migrations, JSON examples |
| [`docs/IMPORT_EXPORT.md`](docs/IMPORT_EXPORT.md) | Every format, what it preserves, the backup package layout |
| [`docs/AUTH_API.md`](docs/AUTH_API.md) | HTTP API: auth, trips, admin, email, storage layout |
| [`docs/DEPLOY.md`](docs/DEPLOY.md) | Hosting, HTTPS, SMTP, systemd, backups, upgrades |
| [`docs/QA_CHECKLIST.md`](docs/QA_CHECKLIST.md) | What was tested and what to check by hand |
| [`CHANGELOG.md`](CHANGELOG.md) | Version history |

**Licence:** none has been chosen yet. Until one is added, the default copyright applies — add a `LICENSE` file (MIT and Apache-2.0 are common for projects like this) before distributing.

Version 3.4.0 · schema 2 · December 2026
