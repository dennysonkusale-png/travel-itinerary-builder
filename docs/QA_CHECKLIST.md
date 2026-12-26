# QA — v3.0 (accounts edition)

## Automated checks run for this build

### Local accounts (app opened from `file://`, headless Chromium)
| # | Check | Result |
|---|---|---|
| 1 | Boot shows the sign-in screen, mode badge reads “Local accounts on this device” | Pass |
| 2 | First account created becomes administrator; password stored as a PBKDF2 hash (no plaintext) | Pass |
| 3 | Trip created while signed in is tagged with the owner | Pass |
| 4 | Second account (no password) sees none of the first account's trips | Pass |
| 5 | “Accounts here” list signs a passwordless profile in directly | Pass |
| 6 | Wrong password rejected with a clear message; the typed email is kept | Pass |
| 7 | Correct password signs in and restores that user's trips | Pass |
| 8 | Admin dashboard lists both accounts with trip/activity counts | Pass |
| 9 | Disabling a member blocks sign-in (“This account has been disabled”); re-enabling restores it | Pass |
| 10 | Pre-existing (ownerless) trips trigger a claim prompt on admin sign-in and are adopted | Pass |
| 11 | Export Centre preselects the account's saved default format (XLSX) | Pass |
| 12 | Without a server, “email me a copy” downloads the file and opens a mail draft (no silent failure) | Pass |
| 13 | Manual renders all 13 sections incl. the admin section | Pass |
| 14 | 390 px viewport: no horizontal overflow on the manual or sign-in screen | Pass |

### Server accounts (real Node server + app served from it)
| # | Check | Result |
|---|---|---|
| 15 | `GET /api/health` identifies the app; the client auto-switches to “server accounts” | Pass |
| 16 | Register via the UI creates an admin; the badge shows the host | Pass |
| 17 | Trip created in the UI is pushed to the server (`GET /api/trips` returns it) | Pass |
| 18 | Second registration is a member, sees no trips, has no Admin nav item, and `/admin` refuses | Pass |
| 19 | Signing back in as the admin restores the trip; admin table lists both accounts | Pass |
| 20 | `PATCH /api/auth/me` saves default format + email-on-export; Export Centre preselects it | Pass |
| 21 | “Email me a copy” reaches `POST /api/email` and writes a valid `.eml` to `data/outbox/` | Pass |
| 22 | Wrong password → 401; invalid/forged token → 401; member calling admin API → 403 | Pass |
| 23 | Rate limiting and body-size limits active on auth and write routes | Pass (code path) |
| 24 | Static hosting of `app/` + SPA fallback; unknown API route → 404 | Pass |
| 25 | Manual renders in server mode with 13 sections | Pass |

### Regression of the v2 feature set
| # | Check | Result |
|---|---|---|
| 26 | All 11 export formats still generate (PDF, HTML, DOCX, PPTX, XLSX, CSV, JSON, XML, YAML, ICS, ZIP) | Pass |
| 27 | JSON/XML/CSV/XLSX/ICS/ZIP imports still rebuild trips (19 activities for the sample) | Pass |
| 28 | Encrypted ZIP backup: refused without password, rejected when wrong, restored when correct | Pass |
| 29 | Tampered package refused on checksum mismatch | Pass |
| 30 | Service worker registers, app reloads offline with data intact | Pass |
| 31 | No console errors on any of the 18 routes | Pass |

### Isolation and privacy (v3.2.0)
| # | Check | Result |
|---|---|---|
| 32 | Local: a member sees none of the administrator's trips | Pass |
| 33 | Local: sign-in screen lists no accounts and no emails | Pass |
| 34 | Local: unknown email and wrong password return the same message | Pass |
| 35 | Local: a later account cannot be created as admin, even via the console API | Pass |
| 36 | Local: a member opening `#/admin` gets “Administrators only” and the user list is never fetched | Pass |
| 37 | Local: sign-out clears trips, import previews, active trip, last export, session and sync queue | Pass |
| 38 | Server: member gets 403 from `/api/admin/users` and `/api/admin/export` | Pass |
| 39 | Server: member cannot promote themselves, disable or delete the admin, or set a role via `/api/auth/me` | Pass |
| 40 | Server: member cannot overwrite the admin's trip by reusing its id (writes to their own folder) | Pass |
| 41 | Server: login messages identical for unknown email and wrong password | Pass |
| 42 | Server: `/api/health` no longer reports the number of accounts | Pass |
| 43 | Server: the administrator can still list, promote and disable accounts | Pass |

### Admin oversight and hosting (v3.3.0)
| # | Check | Result |
|---|---|---|
| 44 | Local: admin dashboard lists accounts with a “last trip update” column | Pass |
| 45 | Local: every create / update / delete appears in the itinerary-updates feed with who, what and when | Pass |
| 46 | Local: a member still gets “Administrators only” and never loads the feed | Pass |
| 47 | Server: `PUT`/`DELETE /api/trips/:id` append to `data/activity.jsonl`, repeats within 2 min collapse | Pass |
| 48 | Server: `GET /api/admin/activity` returns the feed to admins, 403 to members | Pass |
| 49 | Server: `/api/admin/users` includes `lastTripUpdate`; bulk export includes the activity log | Pass |
| 50 | Server: with `REGISTRATION_CODE` set, registration returns 403 without/with a wrong code and 201 with the right one | Pass |
| 51 | Server: `/api/health` advertises `features.registrationCode` so the form asks for it | Pass |

### Collaboration (v3.4.0)
| # | Check | Result |
|---|---|---|
| 52 | Local: owner shares a trip; the friend sees it with role “editor” | Pass |
| 53 | Local: editor saves a change and the owner sees it | Pass |
| 54 | Local: owner demotes to viewer; the friend's app turns read-only and hides edit buttons | Pass |
| 55 | Local: a viewer's save is refused by the guard (`saveTrip` returns false) | Pass |
| 56 | Local: a non-member sees no shared trips; a pending invite applies when that email signs up | Pass |
| 57 | Server: `POST /share` grants editor access; duplicate invites return 409 | Pass |
| 58 | Server: editor saves; the change lands in the owner's copy and `ownerId` is unchanged | Pass |
| 59 | Server: viewer save → 403; editor cannot invite (403) or delete (403); non-member sees nothing | Pass |
| 60 | Server: pending invite by email applies at registration | Pass |
| 61 | Server: removing access makes the trip disappear for that member | Pass |

### Locations (v3.4.0)
| # | Check | Result |
|---|---|---|
| 62 | Activity and destination forms show the place picker with “my location” and “pick on map” | Pass |
| 63 | Dropdown lists places from the trip first, then the built-in destinations | Pass |
| 64 | Choosing a suggestion fills the name and its coordinates | Pass |
| 65 | Saved activity keeps `lat`/`lng` | Pass |
| 66 | Map picker opens with tiles and a draggable pin | Pass |
| 67 | “My location” fills coordinates from the geolocation API | Pass |
| 68 | Android host requests the location permission and grants the WebView origin | Pass (code path) |

### Packing templates (v3.4.0)
| # | Check | Result |
|---|---|---|
| 69 | 14 templates in 4 groups, including family, temple/pilgrimage, winter, wedding, monsoon, road trip, international, seniors | Pass |
| 70 | Adding a template fills the checklist and templates stack | Pass |

### Assistant and voice (v3.5.0)
| # | Check | Result |
|---|---|---|
| 71 | Parser: add activity with date, time, cost, category and place | Pass |
| 72 | Parser: expense, packing item, day query, money query, FAQ, navigation, help | Pass |
| 73 | Chat adds the activity to the right day and shows the reply | Pass |
| 74 | Undo in the chat removes the created item | Pass |
| 75 | Packing and expense commands land in the trip; money question answers with the total | Pass |
| 76 | “open budget” navigates; FAQ list renders 17 entries | Pass |
| 77 | Web speech transcript is executed as a command | Pass |
| 78 | Native voice bridge is used when the Android host is present | Pass |

### Plans (v3.6.0)
| # | Check | Result |
|---|---|---|
| 79 | New account starts Free with a 3-itinerary limit | Pass |
| 80 | Three trips created; the fourth is refused and opens the upgrade dialog | Pass |
| 81 | Duplicating at the limit is blocked; import beyond the limit is refused with a clear message | Pass |
| 82 | My Trips shows “3 of 3 free trips” and disables New trip | Pass |
| 83 | Admin grant lifts the limit immediately | Pass |
| 84 | Upgrade dialog shows both plans and the key field | Pass |
| 85 | Server: 4th trip → 402 `LIMIT_REACHED`; editing an existing trip still works | Pass |
| 86 | Server: admin issues a key, the account redeems it, Pro removes the limit | Pass |
| 87 | Server: a used key is refused for another account (409); fake keys 404 | Pass |
| 88 | Server: checkout returns 501 with a clear message when payments are unconfigured | Pass |
| 89 | Server: members cannot issue keys (403); admin list shows each plan | Pass |

### Import ownership and read-only rendering (v3.6.1)
| # | Check | Result |
|---|---|---|
| 90 | A backup exported by one account, imported by another, is owned by the importer | Pass |
| 91 | Imported activities render with their titles, times and edit controls | Pass |
| 92 | A viewer of a shared trip sees the activity cards (previously only the timeline dots) | Pass |
| 93 | A viewer gets no edit buttons, quick-add panel or sorting controls | Pass |
| 94 | Import reports per-trip failures instead of a single generic error | Pass |

### Social sign-in (v3.7.0)
| # | Check | Result |
|---|---|---|
| 95 | `/api/auth/providers` lists only the providers with a client id and secret | Pass |
| 96 | The sign-in screen shows a button per configured provider plus the email form | Pass |
| 97 | Unknown or unconfigured provider returns 404 instead of a broken redirect | Pass |
| 98 | Forged or expired `state` is refused with a clear message | Pass |
| 99 | Full browser round-trip: Google button → provider → back → signed in, token stripped from the URL | Pass |
| 100 | PKCE verified by the provider (a wrong verifier fails the exchange) | Pass |
| 101 | The provider is recorded on the account; signing in again reuses it instead of duplicating | Pass |

### Photos (v3.8.0)
| # | Check | Result |
|---|---|---|
| 102 | Gallery offers multi-select, camera capture and a drop zone | Pass |
| 103 | Eight photos upload in one action; each gets a thumbnail | Pass |
| 104 | Photos are resized (well under 400 KB each) | Pass |
| 105 | The grid renders every photo from its thumbnail | Pass |
| 106 | Lightbox opens with next/previous and a download link | Pass |
| 107 | Bulk select-all and delete work | Pass |
| 108 | An activity holds three photos and the first becomes the cover | Pass |
| 109 | Activity photos also appear in the gallery | Pass |
| 110 | Storage usage is reported in the header | Pass |

### Credit and photo-free backups (v3.9.0)
| # | Check | Result |
|---|---|---|
| 111 | “Designed by” appears in the sidebar, the footer and Settings | Pass |
| 112 | Editing label/name/link updates it everywhere; it can be hidden | Pass |
| 113 | Exported HTML/PDF reports carry the credit line | Pass |
| 114 | A JSON backup contains no `data:image` payloads | Pass |
| 115 | A ZIP backup contains no photo files | Pass |
| 116 | A popup before every backup explains photos are excluded, with the size saved | Pass |
| 117 | The popup can download all photos as their own ZIP | Pass |
| 118 | Cancelling the popup stops the backup | Pass |

### Photo reminders and the full archive (v3.10.0)
| # | Check | Result |
|---|---|---|
| 119 | The 30-day reminder is due when photos were never downloaded | Pass |
| 120 | It shows on the Dashboard and in the Gallery | Pass |
| 121 | “Remind me in 7 days” hides it; it returns after 30 days | Pass |
| 122 | The full archive holds trips.json, photos/ and photos/index.json | Pass |
| 123 | Building the archive counts as a photo download (resets the reminder) | Pass |
| 124 | Restoring the archive puts gallery and activity photos back | Pass |

### Daily expense totals (v3.11.0)
| # | Check | Result |
|---|---|---|
| 125 | A day total sums only that day's expenses (₹800 on day 1, ₹3,300 on day 2) | Pass |
| 126 | Day totals group newest first | Pass |
| 127 | The Daily summary shows “Spent this day” with the count | Pass |
| 128 | “Left for this day” appears when a daily budget is set | Pass |
| 129 | “Log an expense for this day” opens the form pre-dated | Pass |
| 130 | Budget → Day by day lists planned, spent and under/over per date | Pass |
| 131 | The table's total row matches the actual spending (₹4,700) | Pass |

### Running total (v3.12.0)
| # | Check | Result |
|---|---|---|
| 132 | A budget/spent/left strip shows under the trip header | Pass |
| 133 | The strip follows through the trip pages (food, gallery) and links to Budget | Pass |
| 134 | Saving an expense updates the strip immediately | Pass |
| 135 | The toast reports the new total and what is left | Pass |
| 136 | The Dashboard stat is labelled “Actual spending · all trips” with the budget share | Pass |
| 137 | The Daily summary chip and “Spent this day” row agree | Pass |

### Importing a photo backup (v3.13.0)
| # | Check | Result |
|---|---|---|
| 138 | A downloaded photo ZIP can be imported back | Pass |
| 139 | Photos are matched to the trip by its name | Pass |
| 140 | A full archive with photos restores them into the right trip | Pass |
| 141 | Loose image files import like a normal upload | Pass |
| 142 | The Gallery and Import / Export both offer the import | Pass |

### Map provider choice (v3.14.0)
| # | Check | Result |
|---|---|---|
| 143 | Settings offers OpenStreetMap, Mappls and Google Maps | Pass |
| 144 | OpenStreetMap is the default and draws with markers | Pass |
| 145 | Choosing Google without a key falls back to OSM and explains why | Pass |
| 146 | A configured key selects Google; Mappls needs its token | Pass |
| 147 | “Open in …” links follow the chosen provider (mappls.com, google.com/maps, openstreetmap.org) | Pass |
| 148 | Activities carry an “Open in <provider>” button | Pass |

### Actual spending and photo import (v3.15.0)
| # | Check | Result |
|---|---|---|
| 149 | A trip whose costs are only on activities/transport shows a real total, not ₹0 | Pass |
| 150 | The strip names the sources (activities · transport) | Pass |
| 151 | Budget → Where the money went totals each source | Pass |
| 152 | The category chart adds up to the headline total | Pass |
| 153 | A downloaded photo backup imports into the matching trip | Pass |
| 154 | The imported photos appear in the gallery | Pass |
| 155 | Smoke test: every feature module is present in the bundle | Pass |

### Android updates (v3.17.0)
| # | Check | Result |
|---|---|---|
| 156 | The workflow builds a signed release APK, not a debug one | Pass |
| 157 | The signing key is stable across builds (committed, or from secrets) | Pass |
| 158 | The APK's certificate is CN=Travel Itinerary Builder, not the debug cert | Pass |
| 159 | versionCode increases with each release so updates are accepted | Pass |

### Sync and remembered login (v3.18.0)
| # | Check | Result |
|---|---|---|
| 160 | A page served by the server detects it and uses server mode | Pass |
| 161 | A second device signing in with the same account sees the same trip | Pass |
| 162 | The amounts match on both devices | Pass |
| 163 | A change on one device reaches the other (manual sync) | Pass |
| 164 | The bundled app can be pointed at a server from the sign-in screen | Pass |
| 165 | The app switches to that server and signs in | Pass |
| 166 | “Keep me signed in” is offered and ticked by default | Pass |
| 167 | A reload does not ask to sign in again; trips are still there | Pass |
| 168 | A network failure keeps the session | Pass |
| 169 | Unticked “keep” stores the session only for the app's lifetime | Pass |
| 170 | A remembered server token lasts 365 days, a normal one 7 | Pass |

### Currency conversion (v3.19.0)
| # | Check | Result |
|---|---|---|
| 171 | A failing provider falls through to the next one | Pass |
| 172 | INR → USD converts (the ECB list alone has no rupee) | Pass |
| 173 | The converter shows the amount, rate, date and source | Pass |
| 174 | Offline, the last saved rate is used and labelled as not fresh | Pass |
| 175 | With no rate and no cache the message is honest, no invented figure | Pass |

### Security and storage review (v3.20.0)
| # | Check | Result |
|---|---|---|
| 176 | No signing key or password anywhere in the repository or its history | Pass |
| 177 | The build signs only from environment secrets; otherwise debug + warning | Pass |
| 178 | A failed database write switches to browser storage and keeps the record | Pass |
| 179 | After that fallback a reload still shows the record | Pass |
| 180 | A delete that cannot be persisted reports failure instead of success | Pass |
| 181 | The service worker deletes only `tib-` caches, never other apps' | Pass |
| 182 | Chart.js, Leaflet and jsPDF are precached with the shell | Pass |
| 183 | App, footer, service-worker cache and APK share one version (VERSION file) | Pass |

### Trial (v3.21.0)
| # | Check | Result |
|---|---|---|
| 184 | A new account gets a 30-day trial alongside the 3-trip allowance | Pass |
| 185 | The chip shows trips used and days left | Pass |
| 186 | The 3-trip cap still stops the fourth trip during the trial | Pass |
| 187 | After 30 days creation is blocked by time, not by the cap | Pass |
| 188 | The paywall explains the trial ended and offers buy + licence key | Pass |
| 189 | Existing trips still open and export after expiry | Pass |
| 190 | A banner appears in the last week | Pass |
| 191 | Server: 402 `TRIAL_ENDED`, editing allowed, Pro removes it | Pass |
| 192 | Admin can change or backdate the trial | Pass |

### Payments (v3.22.0)
| # | Check | Result |
|---|---|---|
| 193 | The paywall's Get Pro loads the provider checkout and opens it | Pass |
| 194 | A completed payment upgrades the account and says so | Pass |
| 195 | The server records the payment and the account is Pro afterwards | Pass |
| 196 | A used payment id cannot unlock a second account (409) | Pass |
| 197 | A signed webhook upgrades the account without the browser | Pass |
| 198 | An unsigned webhook is refused (400) | Pass |
| 199 | Buttons inside dialogs now dispatch (share Add, paywall, plan keys) | Pass |
| 200 | A dialog that binds its own buttons still fires exactly once | Pass |

### Sidebar sign-out (v3.23.0)
| # | Check | Result |
|---|---|---|
| 201 | No sign-out button while signed out | Pass |
| 202 | The button appears at the bottom of the left panel, under the name and email | Pass |
| 203 | It asks for confirmation, then signs out and disappears | Pass |
| 204 | Signing back in brings it back; the name opens the account menu | Pass |

### Amounts after a restore (v3.24.0)
| # | Check | Result |
|---|---|---|
| 205 | A backup round trip keeps every activity cost (ZIP, IndexedDB) | Pass |
| 206 | The same on the JSON import path | Pass |
| 207 | Formatted amounts ("₹5,844.95", "Rs. 50") are read as numbers | Pass |
| 208 | Older field names (cost, amount, actualCost) are picked up on restore | Pass |
| 209 | Budget warns about activities marked Paid with no amount, and opens one | Pass |

### Paying by UPI (v3.25.0)
| # | Check | Result |
|---|---|---|
| 210 | With no payment method the dialog explains how to add one | Pass |
| 211 | The owner can save a UPI id and payee name in Settings | Pass |
| 212 | The UPI link carries id, name and amount (upi://pay?…) | Pass |
| 213 | The paywall shows the id, a pay link, a copy button and a reference box | Pass |
| 214 | “I have paid” records a payment request | Pass |
| 215 | The Admin dashboard lists it and Approve switches the account to Pro | Pass |
| 216 | Server: claim → admin list → approve, double handling refused (409) | Pass |
| 217 | A too-short reference is refused (400) | Pass |

### Paywall without a payment gateway (v3.26.0)
| # | Check | Result |
|---|---|---|
| 218 | Local mode no longer shows a Get Pro button that cannot work | Pass |
| 219 | It offers “Set up UPI in Settings”, which opens the UPI field | Pass |
| 220 | With a UPI id saved the button becomes “Pay ₹499 by UPI” | Pass |
| 221 | Pressing it focuses the reference box (no dead end) | Pass |
| 222 | The owner can unlock Pro directly on the device | Pass |

### Several payment accounts (v3.27.0)
| # | Check | Result |
|---|---|---|
| 223 | Settings shows the payments card with an add-account form | Pass |
| 224 | A UPI account is saved with its label | Pass |
| 225 | A bank account is saved with IFSC and holder | Pass |
| 226 | A malformed UPI id is refused | Pass |
| 227 | The paywall lists every account with its details | Pass |
| 228 | A buyer can choose which account they paid | Pass |
| 229 | The payment request records the chosen account | Pass |
| 230 | An account can be removed | Pass |
| 231 | Server: config `payments.methods` reaches the plans endpoint | Pass |

### Trip planner in the chat (v3.28.0)
| # | Check | Result |
|---|---|---|
| 232 | “plan 3 days in Goa” / “weekend in Manali” / “itinerary for Jaipur” parse | Pass |
| 233 | A start date in the sentence is used (12 Jan 2027) | Pass |
| 234 | A full trip is built: dated days, timed activities, costs, coordinates | Pass |
| 235 | A packing list and a budget come with it, and the itinerary opens | Pass |
| 236 | Undo removes the generated trip | Pass |
| 237 | “plan like my last trip” reuses a past visit, keeping personal edits | Pass |
| 238 | An unknown place gets a helpful answer, not a fake itinerary | Pass |
| 239 | Ordinary commands (add sunset …) are not mistaken for planning | Pass |

## Check by hand (cannot be verified from a Linux container)

1. **Two browsers, one server** — sign in as two different people and confirm neither sees the other's trips, including after a refresh.
2. **SMTP** — configure a real mailbox, export with “email me a copy”, and confirm the attachment arrives (check spam).
3. **Phone install** — Android Chrome and iOS Safari: install the PWA from the server URL, sign in, create a trip, export, and use the share sheet to mail it.
4. **Office** — open exported `.docx`, `.xlsx`, `.pptx` in Microsoft Office and LibreOffice.
5. **Calendar** — import the `.ics` into Google Calendar and check the times land on the right days.
6. **Password reset** — as admin, reset a local password, then sign in with it.
7. **Large trips** — a trip with a 5 MB photo and a 4 MB PDF: save, sync to the server, restore from a backup.
8. **Screen reader** — VoiceOver/NVDA through sign-in → dashboard → itinerary → export dialog.
9. **Rate limits** — ten wrong passwords in a row, then confirm the “too many attempts” message appears.

## Known gaps (documented, not defects)

- Native mobile/desktop builds are not part of this package.
- No self-service “forgot password” by email; an administrator resets local passwords, and server passwords can be set from the Admin dashboard.
- Sync is per-trip last-write-wins; there is no field-level merge or live collaboration.
- Local accounts are not a security boundary against someone with access to the browser profile.
- Reminders only fire while a tab is open.
