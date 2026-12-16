# Deploying the server

Requirements: **Node 18 or newer**. No build step, no required npm packages.

## 1. Configure

```bash
cd server
cp config.example.json config.json
```

| Key | Meaning |
|---|---|
| `port`, `host` | Where to listen. Use `127.0.0.1` behind a reverse proxy. |
| `appDir` | Folder with `index.html`. Default `../app` for this package. |
| `dataDir` | Where users, trips, outbox and the token secret live. Back this up. |
| `adminEmail` | Optional: that address becomes an administrator on registration. |
| `tokenDays` | Session lifetime (default 7). |
| `maxBodyMB` | Largest request body (default 40 MB — trips with photos). |
| `allowedOrigins` | Extra CORS origins if the app is hosted elsewhere. Empty = same origin only. |
| `smtp.*` | Optional. Without `smtp.host` emails are written to `data/outbox/`. |

Precedence: command line (`--port`, `--host`, `--config`) → `config.json` → environment (`PORT`, `HOST`, `DATA_DIR`, `APP_DIR`, `ADMIN_EMAIL`) → defaults.

## 2. Run

```bash
node server.js
# or
node server.js --config /etc/tib/config.json
```

### systemd
```ini
[Unit]
Description=Travel Itinerary Builder
After=network.target

[Service]
Type=simple
User=trips
WorkingDirectory=/opt/tib/server
ExecStart=/usr/bin/node server.js --config /opt/tib/server/config.json
Restart=on-failure
NoNewPrivileges=true
PrivateTmp=true

[Install]
WantedBy=multi-user.target
```

## 3. HTTPS with nginx
```nginx
server {
  listen 443 ssl http2;
  server_name trips.example.com;

  ssl_certificate     /etc/letsencrypt/live/trips.example.com/fullchain.pem;
  ssl_certificate_key /etc/letsencrypt/live/trips.example.com/privkey.pem;

  client_max_body_size 50m;      # trips with photos

  location / {
    proxy_pass http://127.0.0.1:8080;
    proxy_set_header Host $host;
    proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
    proxy_set_header X-Forwarded-Proto $scheme;
  }
}
```
Caddy equivalent: `trips.example.com { reverse_proxy 127.0.0.1:8080 }`.

## 4. Email (optional)
Add to `config.json`:
```json
"smtp": { "host": "smtp.example.com", "port": 587, "secure": false,
          "user": "apikey", "pass": "…", "from": "Travel Planner <trips@example.com>" }
```
and install the optional client: `npm install nodemailer --omit=dev`.
Without it, every requested email is written to `data/outbox/*.eml` (open them in any mail client, or forward them).

## 5. Backups
```bash
tar czf tib-backup-$(date +%F).tgz -C /opt/tib server/data
```
`data/secret.key` matters: keep it, or every existing session is signed out (users simply sign in again).
Restore: stop the service, unpack `data/`, start again.

## 6. PWA / offline
The server serves `sw.js` with `Service-Worker-Allowed: /`, so the app installs and opens offline after the first visit. Cache version is `tib-v3.0.0` in `app/sw.js` — bump it whenever you replace `index.html`.

## 7. Upgrading
1. Back up `data/`.
2. Replace `app/` (and `server/server.js` if it changed).
3. Bump the cache name in `app/sw.js`.
4. Restart. Schema migrations run in the browser when a trip is opened; server files are plain JSON and need no migration.
