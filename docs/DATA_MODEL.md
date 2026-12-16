# Data model — schema v2

The JSON backup is the canonical interchange format. Every platform (web, and any future native client) reads and writes the same records. Field names are stable; new fields are additive and old backups are migrated on import.

## Conventions

| Rule | Detail |
|---|---|
| Identifiers | Opaque strings, unique per entity: `trip_…`, `day_…`, `act_…`, `tr_…`, `exp_…`, `meal_…`, `trn_…`, `stay_…`, `shop_…`, `pack_…`, `doc_…`, `note_…`, `ph_…`, `dst_…`. Never derive behaviour from a display name. |
| Relationships | By id only. `trip.days[].activities[]` nests activities inside days; `expense.paidBy` and `expense.sharedWith[]` reference `travellers[].id`; `activity.assigned[]` references traveller ids. |
| Dates | `YYYY-MM-DD` (ISO 8601 calendar dates). |
| Times | `HH:MM` in 24-hour form, always stored 24-hour regardless of display preference. |
| Timestamps | ISO 8601 with time zone, e.g. `2026-12-12T06:11:05.638Z`. |
| Time zones | IANA identifiers (`Asia/Kolkata`) in `trip.timezone` and `activity.timezone`. Times are local wall-clock; no UTC conversion is stored. |
| Currency | ISO 4217 codes (`INR`, `USD`, `EUR` …). Amounts are numbers in the trip's currency unless the record carries its own `currency`. |
| Money | Numbers, not strings. Empty means “not set”, which is different from 0. |
| Versioning | `trip.schemaVersion` and the export-level `schema_version`. |

## Entities

### trip
```jsonc
{
  "id": "trip_mxk0nv2cdkjgw",
  "schemaVersion": 2,
  "title": "Greece Adventure",
  "description": "…", "category": "International vacation",
  "status": "planning",              // planning | upcoming | ongoing | completed | archived
  "country": "Greece", "region": "Attica", "city": "Athens",
  "fromLocation": "Mumbai (BOM)",
  "departDate": "2027-01-02", "departTime": "02:15",
  "returnDate": "2027-01-06", "returnTime": "23:40",
  "timezone": "Europe/Athens",
  "currency": "INR", "budget": 250000, "dailyBudget": 12000, "emergencyFund": 25000,
  "cover": "data:image/jpeg;base64,…",   // or {"__file":"attachments/…"} inside a backup
  "notes": "…", "favourite": false, "sample": false,
  "theme": { "preset": "ocean", "accent": "#0f6fb8", "accent2": "#0f9e93" },
  "organiserId": "tr_…",
  "createdAt": "2026-12-12T06:10:00.000Z", "updatedAt": "…", "version": 1,
  "travellers": [], "destinations": [], "days": [], "meals": [], "expenses": [],
  "shopping": [], "transport": [], "stays": [], "documents": [], "packing": [],
  "notesList": [], "gallery": [], "dishes": [],
  "dietary": { "preferences": "", "allergies": "", "notes": "" }
}
```

### day
`{ id, date, title, location, photo, notes, weather, activities[] }`
`weather` is `{ code, tmax, tmin, place, at }` when a forecast was fetched, otherwise `null`.

### activity
```jsonc
{
  "id": "act_…", "title": "Acropolis of Athens", "category": "attraction",
  "description": "…", "duration": "2 hours",
  "location": "Acropolis Hill", "address": "Athens 105 58", "lat": "37.9715", "lng": "23.7267",
  "mapLink": "", "website": "", "timezone": "",
  "startDate": "2027-01-03", "startTime": "09:00",
  "endDate": "2027-01-03", "endTime": "11:30",
  "estCost": 2400, "actCost": "", "currency": "INR", "paymentStatus": "Unpaid",
  "booking": "ACR-2201", "contact": "", "priority": "Medium",
  "assigned": ["tr_…"], "reminder": { "on": true, "date": "2027-01-03", "time": "08:30" },
  "attachments": [{ "name": "ticket.pdf", "type": "application/pdf", "size": 48211, "data": "data:…" }],
  "photo": "", "notes": "", "done": false, "fav": true
}
```
`category` is one of: sightseeing, attraction, shopping, adventure, entertainment, religious, museum, beach, park, restaurant, hotel, transport, other.

### Other records

| Entity | Key fields |
|---|---|
| `travellers[]` | `id, name, type (Adult/Child/Senior), role (Organiser/Member), age, phone, email, emergency, photo, contribution, notes` |
| `destinations[]` | `id, name, country, region, lat, lng, notes, favourite` |
| `transport[]` | `id, type, from, to, depDate, depTime, arrDate, arrTime, ref, ticket, seat, terminal, operator, estFare, actFare, website, file{name,type,size,data}, notes` |
| `stays[]` | `id, name, photo, address, contact, inDate, inTime, outDate, outTime, roomType, rooms, guests, ref, website, estPrice, actPrice, payStatus, cancel, instructions` |
| `meals[]` | `id, meal (breakfast/morning/lunch/evening/dinner/latenight/coffee), place, location, address, date, time, cuisine, estCost, actCost, people, reservation, contact, website, photo, instructions, done, fav` |
| `expenses[]` | `id, title, category, date, time, amount, currency, method, paidBy, sharedWith[], planned, receipt, notes` |
| `shopping[]` | `id, name, photo, description, shop, qty, estPrice, actPrice, date, buyer, priority, status (To buy/Purchased/Gift)` |
| `packing[]` | `id, name, category, qty, packed, notes` |
| `documents[]` | `id, name, category, booking, data, size, type, date, notes` |
| `notesList[]` | `id, title, type, body, date, time, reminder` |
| `gallery[]` | `id, src, caption, date` |
| `dishes[]` | `id, name, place, tried` |

## Attachments in a backup

Inside `trips.json` within a ZIP backup, every embedded data-URL is replaced by a reference:

```json
{ "__file": "attachments/greece-adventure/cover-1.jpg", "mime": "image/jpeg" }
```

The bytes live at that relative path in the ZIP. On restore the app inlines them back to data URLs, so an imported trip is identical to the exported one. A JSON export keeps inline data URLs instead (self-contained, larger).

## Schema versions and migration

| Version | Changes |
|---|---|
| 1 | Original record shape (`trip.days[].activities[]`, arrays for the planners). |
| 2 | Adds `schemaVersion`, `timezone`, `favourite`, per-trip `theme`, activity `paymentStatus`, `priority`, `assigned[]`, `reminder`, `attachments[]`, `website`, `currency`; destination `favourite`; preferences v2 (colours, saved themes, formats, text size). |

Migration runs on load and on import (`APP.migrateTrip`): missing fields are filled with safe defaults, ids are generated when absent, and `organiserId` is derived if missing. A backup whose `schema_version` is **newer** than the app is refused with a clear message rather than half-read.

## Example: minimal valid import

```json
{
  "app": "Travel Itinerary Builder",
  "schema_version": 2,
  "trips": [
    {
      "title": "Weekend in Kochi",
      "departDate": "2027-02-12",
      "returnDate": "2027-02-14",
      "currency": "INR",
      "days": [
        { "date": "2027-02-12", "title": "Arrival",
          "activities": [{ "title": "Fort Kochi walk", "startTime": "17:00" }] }
      ]
    }
  ]
}
```
Ids, categories and every other field are filled in by the migration step.
