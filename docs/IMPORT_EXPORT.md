# Import / Export reference

The Import / Export Centre (sidebar → *Import / Export*) is the single place for reports, data files and backups. Nothing is written or overwritten until you confirm.

## 1. Choosing what to export

- **Scope**: entire application · selected trips · current trip · selected days (with their activities).
- **Modules**: itinerary, travellers, expenses, transport, accommodation, food plans, shopping, packing, notes, documents, photographs. Unchecked modules are stripped from the export, including the related attachments.
- A live count of what will be included is shown before you export.

## 2. Formats

| Format | Type | Preserves | Notes |
|---|---|---|---|
| **JSON** | Data | Everything, losslessly | Canonical interchange format. Data URLs inline. |
| **ZIP backup** | Data | Everything + real attachment files + checksums | Optional AES-256-GCM password. See §4. |
| **XLSX** | Data | Tabular data across 8 sheets | Sheets: Itinerary, Travellers, Expenses, Bookings, Shopping, Meals, Packing, Notes. Nested relationships flatten to columns. |
| **CSV** | Data | One row per record, `Section` column marks the type | Round-trips through the app's own CSV import; foreign CSV is mapped by header names. |
| **XML** | Data | Everything | Collections use a container + singular item (`<days><day>…`), so the structure is unambiguous and re-importable. |
| **YAML** | Data | Everything | Same logical data as JSON, human-readable. |
| **ICS** | Calendar | Events: trip start/end, activities, transport, check-in/out, meals, reminders | `DTSTART`/`DTEND` as local wall-clock times; lines folded at 75 octets per RFC 5545. Import into Google Calendar, Apple Calendar or Outlook. |
| **PDF report** | Presentation | Readable report, not editable data | Cover photo, overview, travellers, transport, stays, day-by-day tables, budget, shopping, packing, notes. Page size, orientation, page numbers, header/footer. |
| **HTML report** | Presentation | Same content as PDF, print-ready | Self-contained single file; use the browser's *Print → Save as PDF* if jsPDF is unavailable. |
| **DOCX** | Presentation | Headings, paragraphs, tables | Text and tables only (no photos). |
| **PPTX** | Presentation | Title slide with cover photo + bullet slides per section/day | Built from the report model. |

**Report options** apply to PDF/HTML/DOCX/PPTX: cover page, cover photo, page size (A4/Letter), orientation, compact/detailed layout, page numbers, header and footer text, and per-section include toggles (travellers, expenses, photos, maps, notes, attachments, shopping, packing, transport, stays, meals).

## 3. Import

### Workflow
1. Choose a file. The format is detected from the extension and parsed.
2. A **preview** shows each trip found (dates, days, activities) and whether it already exists (same id, or same title + departure date).
3. Choose the duplicate policy: **merge** (add new records, keep existing), **replace**, **skip**, or **keep both** (import as a copy).
4. Confirm. A summary reports added / merged / replaced / copied / skipped.

### Supported sources

| Source | Behaviour |
|---|---|
| `.json` | Canonical import. Accepts a full export, `{trips:[…]}` or a single trip object. |
| `.zip` | Backup package, plain or encrypted. Validated before restore. |
| `.xml` | The app's XML shape (container + singular item). |
| `.csv` | The app's sectioned CSV, or a foreign table (each row becomes an activity, mapped by header names). |
| `.xlsx` | Sheets are matched by name (Itinerary, Travellers, Expenses, Bookings, Shopping, Meals, Packing, Notes) and rebuilt into trips. |
| `.ics` | Events grouped into trips by the `[Trip title]` suffix the exporter writes; other calendars import as one trip named after the calendar. |
| `.docx` `.pptx` `.odt` `.html` | Text extraction for **review**. Lines that start with a clock time, or Word table cells where a time is followed by a title, are proposed as activities. Nothing is created until you pick a trip, a date and confirm. |
| `.pdf` | **Not supported.** Reliable PDF text extraction needs a PDF engine the app does not bundle. |

### Safety
- Invalid or malformed files produce a specific error (what failed and why) and change nothing.
- A backup with a checksum mismatch or a missing file is **refused**, not partially restored.
- A backup from a newer schema version is refused with an upgrade message.
- Imports never delete your existing trips; “replace” only replaces the matched trip.

## 4. Backup package

```
manifest.json     app version, schema_version, backup date, scope, counts,
                  encryption parameters, per-file SHA-256 checksums
trips.json        canonical trip data (attachments as {"__file": …} references)
attachments/      photographs, receipts, tickets, documents as real files
README.txt        restore instructions
```

Encrypted variant:
```
manifest.json     … "encrypted": true, "encryption": {algo, kdf, iterations, salt, iv},
                  checksum of the encrypted payload
payload.enc       AES-256-GCM ciphertext of an inner ZIP (trips.json + attachments/)
README.txt
```

- Key derivation: PBKDF2-HMAC-SHA256, 210,000 iterations, 16-byte random salt.
- Cipher: AES-256-GCM, 12-byte random IV per backup.
- The password is never written to disk, to the manifest or to the app's storage.
- Minimum password length in the UI: 8 characters (the format itself allows any).

## 5. What is *not* a backup

PDF, DOCX and PPTX are presentation formats. They look right but cannot reproduce every field, relationship, attachment or editable activity, and they are not accepted as import sources for trip data (DOCX/PPTX only offer text review). Use JSON or the ZIP package for anything you intend to restore.
