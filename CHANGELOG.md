# Changelog

All notable changes to this project. The app's footer shows the running version.

## 3.0.0 — December 2026

Accounts edition.

- **Sign-in**: create account, sign in, passwordless local profiles, per-user sessions.
- **Per-user data**: every trip carries `ownerId`; users see only their own trips. Trips from before accounts existed can be claimed by the administrator.
- **Admin dashboard**: accounts, roles, last sign-in, trips/activities per account, promote/demote, disable/enable, reset local password, delete account with its trips, export every account.
- **User manual**: 13-chapter in-app guide, printable, with an admin-only chapter.
- **Default export format per account**, preselected in the Export Centre.
- **Email an export**: SMTP through the server, outbox queue when SMTP is absent, share sheet or download + draft in a local copy.
- **Server** (`server/server.js`): zero-dependency Node 18+ API for auth, trips, admin and email, plus static hosting of the PWA. scrypt passwords, signed tokens, rate limiting, body limits, atomic file writes.
- **PWA**: service worker registration guarded so it only runs where `sw.js` is served as JavaScript.
- Documentation set: data model, import/export reference, API, deployment, QA checklist.

## 2.0.0 — December 2026

Import / Export Centre and cross-platform brief.

- **Import / Export Centre** with scope (all trips, selected trips, current trip, selected days) and module selection.
- **Export formats**: PDF, HTML, DOCX, PPTX, XLSX, CSV, JSON, XML, YAML, ICS, ZIP backup — all generated in the browser, no libraries.
- **Report options**: cover page and photo, A4/Letter, orientation, page numbers, header/footer, compact/detailed, section toggles.
- **Import** with preview, duplicate detection and merge / replace / skip / keep-both policies.
- **ZIP backup engine**: manifest with SHA-256 checksums, attachments as real files, optional AES-256-GCM + PBKDF2 encryption; damaged packages refused.
- **Themes v2**: custom colours, saved themes, per-trip palette, light/dark/system, text size.
- Travel statistics, favourite destinations, trip templates, currency converter with rate date, route distance, reminders, configurable formats.
- Accessibility: skip link, focus-visible styles, reduced motion, labelled controls.

## 1.0.0 — December 2026

First release.

- Dashboard, trips CRUD with undo, day-by-day itinerary with drag-and-drop timeline.
- Travellers, destinations with map, transport, accommodation, food, budget with charts, shopping, packing, documents, calendar, gallery, notes.
- Themes, background photo, IndexedDB storage, PDF/CSV/JSON export, sample trip.
