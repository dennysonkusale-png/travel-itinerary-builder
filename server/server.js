#!/usr/bin/env node
/**
 * Travel Itinerary Builder — accounts & sync server
 * Zero dependencies. Node 18+ (uses node:crypto, node:fs/promises, fetch-free).
 *
 *   node server.js                 # http://localhost:8080
 *   PORT=9000 node server.js
 *   node server.js --config config.json
 *
 * Serves the app from ./app (or config.appDir) and the API under /api.
 * Data lives in ./data: users.json, trips/<userId>/<tripId>.json, outbox/
 */
'use strict';

const http = require('node:http');
const https = require('node:https');
const fs = require('node:fs');
const fsp = require('node:fs/promises');
const path = require('node:path');
const crypto = require('node:crypto');
const { URL } = require('node:url');

/* ------------------------------------------------------------------ config */
const ROOT = __dirname;

/* One version for the app, the server and the API. The VERSION file is the
   source of truth — the build reads the same file — and the constant is only a
   fallback for a deployment that forgot to copy it. */
const APP_VERSION = (() => {
  for (const candidate of [path.join(ROOT, '..', 'VERSION'), path.join(ROOT, 'VERSION')]) {
    try {
      const v = fs.readFileSync(candidate, 'utf8').trim().split('\n')[0].trim();
      if (v) return v;
    } catch (e) { /* try the next location */ }
  }
  return '3.20.0';
})();
function loadConfig() {
  const args = process.argv.slice(2);
  const cfgIdx = args.indexOf('--config');
  const file = cfgIdx >= 0 ? args[cfgIdx + 1] : path.join(ROOT, 'config.json');
  let cfg = {};
  try { cfg = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (e) { cfg = {}; }
  const cliPort = args.indexOf('--port') >= 0 ? Number(args[args.indexOf('--port') + 1]) : 0;
  const cliHost = args.indexOf('--host') >= 0 ? args[args.indexOf('--host') + 1] : '';
  return {
    // precedence: command line > config.json > environment > default
    port: cliPort || (cfg.port != null ? Number(cfg.port) : Number(process.env.PORT || 8080)),
    host: cliHost || cfg.host || process.env.HOST || '0.0.0.0',
    dataDir: path.resolve(ROOT, process.env.DATA_DIR || cfg.dataDir || 'data'),
    appDir: path.resolve(ROOT, process.env.APP_DIR || cfg.appDir || 'app'),
    allowedOrigins: cfg.allowedOrigins || [],
    adminEmail: (process.env.ADMIN_EMAIL || cfg.adminEmail || '').toLowerCase(),
    registrationCode: String(cfg.registrationCode || process.env.REGISTRATION_CODE || ''),
    rememberDays: Number(cfg.rememberDays || process.env.REMEMBER_DAYS || 365),
    freeTripLimit: Number(cfg.freeTripLimit || process.env.FREE_TRIP_LIMIT || 3),
    trialDays: Number(cfg.trialDays != null ? cfg.trialDays : (process.env.TRIAL_DAYS || 30)),
    planPrice: Number(cfg.planPrice || process.env.PLAN_PRICE || 499),
    planCurrency: String(cfg.planCurrency || process.env.PLAN_CURRENCY || 'INR'),
    publicUrl: String(cfg.publicUrl || process.env.PUBLIC_URL || ''),
    oauth: (cfg.oauth || {}),
    payments: {
      provider: String((cfg.payments && cfg.payments.provider) || process.env.PAYMENTS_PROVIDER || ''),
      keyId: String((cfg.payments && cfg.payments.keyId) || process.env.PAYMENTS_KEY_ID || ''),
      keySecret: String((cfg.payments && cfg.payments.keySecret) || process.env.PAYMENTS_KEY_SECRET || ''),
      webhookSecret: String((cfg.payments && cfg.payments.webhookSecret) || process.env.PAYMENTS_WEBHOOK_SECRET || ''),
      apiBase: String((cfg.payments && cfg.payments.apiBase) || process.env.PAYMENTS_API_BASE || 'https://api.razorpay.com'),
      checkoutUrl: String((cfg.payments && cfg.payments.checkoutUrl) || process.env.PAYMENTS_CHECKOUT_URL || 'https://checkout.razorpay.com/v1/checkout.js'),
      upiId: String((cfg.payments && cfg.payments.upiId) || process.env.PAYMENTS_UPI_ID || ''),
      upiName: String((cfg.payments && cfg.payments.upiName) || process.env.PAYMENTS_UPI_NAME || 'Travel Itinerary Builder'),
      methods: Array.isArray(cfg.payments && cfg.payments.methods) ? cfg.payments.methods : []
    },
    tokenDays: Number(cfg.tokenDays || process.env.TOKEN_DAYS || 7),
    maxBodyMB: Number(cfg.maxBodyMB || 40),
    smtp: cfg.smtp || null
  };
}
const CONFIG = loadConfig();
const DATA = CONFIG.dataDir;
const USERS_FILE = path.join(DATA, 'users.json');
const TRIPS_DIR = path.join(DATA, 'trips');
const OUTBOX = path.join(DATA, 'outbox');
const SECRET_FILE = path.join(DATA, 'secret.key');
const LICENCES_FILE = path.join(DATA, 'licences.json');
const PAYMENTS_FILE = path.join(DATA, 'payments.json');
const CLAIMS_FILE = path.join(DATA, 'claims.json');

/* ------------------------------------------------------------------ helpers */
const nowISO = () => new Date().toISOString();
const uid = (p) => p + '_' + crypto.randomBytes(9).toString('base64url');
const log = (...a) => console.log(new Date().toISOString(), ...a);

function safeEqual(a, b) {
  const ba = Buffer.from(String(a));
  const bb = Buffer.from(String(b));
  if (ba.length !== bb.length) return false;
  return crypto.timingSafeEqual(ba, bb);
}

/* serialise all writes so two requests cannot clobber a file */
let writeChain = Promise.resolve();
function withLock(fn) {
  const run = writeChain.then(fn, fn);
  writeChain = run.catch(() => {});
  return run;
}

async function ensureDirs() {
  await fsp.mkdir(DATA, { recursive: true });
  await fsp.mkdir(TRIPS_DIR, { recursive: true });
  await fsp.mkdir(OUTBOX, { recursive: true });
  try { await fsp.access(USERS_FILE); } catch (e) { await fsp.writeFile(USERS_FILE, '[]\n'); }
  try { await fsp.access(SECRET_FILE); } catch (e) {
    await fsp.writeFile(SECRET_FILE, crypto.randomBytes(48).toString('hex'), { mode: 0o600 });
    log('generated a new token secret at', SECRET_FILE);
  }
}

async function readJSON(file, fallback) {
  try {
    const raw = await fsp.readFile(file, 'utf8');
    return raw.trim() ? JSON.parse(raw) : fallback;
  } catch (e) {
    if (e.code === 'ENOENT') return fallback;
    throw e;
  }
}

async function writeJSONAtomic(file, value) {
  const tmp = file + '.tmp-' + process.pid + '-' + Date.now();
  await fsp.mkdir(path.dirname(file), { recursive: true });
  await fsp.writeFile(tmp, JSON.stringify(value, null, 1));
  await fsp.rename(tmp, file);
}

/* -------------------------------------------------------------------- users */
async function readUsers() { return readJSON(USERS_FILE, []); }
async function writeUsers(users) { return writeJSONAtomic(USERS_FILE, users); }

function scryptHash(password, saltHex) {
  const salt = saltHex ? Buffer.from(saltHex, 'hex') : crypto.randomBytes(16);
  const hash = crypto.scryptSync(password, salt, 64, { N: 16384, r: 8, p: 1 });
  return { hash: hash.toString('hex'), salt: salt.toString('hex') };
}

/* ------------------------------------------------------------ social sign-in
   Standard OAuth 2.0 authorisation-code flow with PKCE. Each provider is only
   offered when its client id and secret are configured; nothing is shown
   otherwise, so there are no dead buttons. */
const OAUTH_PRESETS = {
  google: {
    name: 'Google',
    authUrl: 'https://accounts.google.com/o/oauth2/v2/auth',
    tokenUrl: 'https://oauth2.googleapis.com/token',
    userUrl: 'https://openidconnect.googleapis.com/v1/userinfo',
    scope: 'openid email profile',
    idField: 'sub', emailField: 'email', nameField: 'name', verifiedField: 'email_verified'
  },
  apple: {
    name: 'Apple',
    authUrl: 'https://appleid.apple.com/auth/authorize',
    tokenUrl: 'https://appleid.apple.com/auth/token',
    scope: 'name email',
    idToken: true,
    formPost: true
  },
  facebook: {
    name: 'Facebook',
    authUrl: 'https://www.facebook.com/v19.0/dialog/oauth',
    tokenUrl: 'https://graph.facebook.com/v19.0/oauth/access_token',
    userUrl: 'https://graph.facebook.com/me?fields=id,name,email',
    scope: 'email public_profile',
    idField: 'id', emailField: 'email', nameField: 'name'
  },
  linkedin: {
    name: 'LinkedIn',
    authUrl: 'https://www.linkedin.com/oauth/v2/authorization',
    tokenUrl: 'https://www.linkedin.com/oauth/v2/accessToken',
    userUrl: 'https://api.linkedin.com/v2/userinfo',
    scope: 'openid profile email',
    idField: 'sub', emailField: 'email', nameField: 'name', verifiedField: 'email_verified'
  },
  twitter: {
    name: 'X (Twitter)',
    authUrl: 'https://twitter.com/i/oauth2/authorize',
    tokenUrl: 'https://api.twitter.com/2/oauth2/token',
    userUrl: 'https://api.twitter.com/2/users/me?user.fields=name,username',
    scope: 'users.read tweet.read',
    idField: 'id', nameField: 'name', wrap: 'data',
    noEmail: true            // X never shares an email address
  },
  zoho: {
    name: 'Zoho',
    authUrl: 'https://accounts.zoho.in/oauth/v2/auth',
    tokenUrl: 'https://accounts.zoho.in/oauth/v2/token',
    userUrl: 'https://accounts.zoho.in/oauth/user/info',
    scope: 'AaaServer.profile.Read',
    idField: 'ZUID', emailField: 'Email', nameField: 'Display_Name'
  }
};

const pendingFlows = new Map();   // state -> { provider, verifier, created, redirect }

function providerConfig(id) {
  const preset = OAUTH_PRESETS[id];
  if (!preset) return null;
  const cfg = (CONFIG.oauth && CONFIG.oauth[id]) || {};
  const clientId = cfg.clientId || '';
  const clientSecret = cfg.clientSecret || '';
  if (!clientId || (!clientSecret && id !== 'apple')) return null;
  if (id === 'apple' && !cfg.privateKey) return null;
  return Object.assign({}, preset, cfg, { id: id, clientId: clientId, clientSecret: clientSecret });
}

function configuredProviders() {
  return Object.keys(OAUTH_PRESETS)
    .map((id) => ({ id: id, name: OAUTH_PRESETS[id].name, configured: !!providerConfig(id) }))
    .filter((p) => p.configured);
}

function baseUrlOf(req) {
  if (CONFIG.publicUrl) return CONFIG.publicUrl.replace(/\/$/, '');
  const proto = (req.headers['x-forwarded-proto'] || 'http').split(',')[0];
  return proto + '://' + (req.headers.host || 'localhost');
}

/* Where a sign-in may send someone afterwards. Only a path on this site is
   allowed: an absolute URL or a protocol-relative one (//host, /\host) would
   carry the session token in the fragment to another origin. */
function safeRedirectPath(value) {
  const raw = String(value == null ? '/' : value).slice(0, 200).trim();
  if (raw.charAt(0) !== '/') return '/';
  if (raw.charAt(1) === '/' || raw.charAt(1) === '\\') return '/';
  if (/[\r\n]/.test(raw)) return '/';
  return raw;
}

function oauthState(payload) {
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return body + '.' + sig;
}

function readOauthState(state) {
  if (!state || typeof state !== 'string' || state.indexOf('.') < 0) return null;
  const [body, sig] = state.split('.');
  const expect = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (!safeEqual(expect, sig)) return null;
  try {
    const parsed = JSON.parse(Buffer.from(body, 'base64url').toString('utf8'));
    if (!parsed.exp || parsed.exp < Date.now()) return null;
    return parsed;
  } catch (e) { return null; }
}

function pkcePair() {
  const verifier = crypto.randomBytes(32).toString('base64url');
  const challenge = crypto.createHash('sha256').update(verifier).digest('base64url');
  return { verifier: verifier, challenge: challenge };
}

function appleClientSecret(cfg) {
  // ES256 JWT signed with the .p8 key from the Apple developer console
  const header = { alg: 'ES256', kid: cfg.keyId, typ: 'JWT' };
  const now = Math.floor(Date.now() / 1000);
  const payload = {
    iss: cfg.teamId, iat: now, exp: now + 60 * 5,
    aud: 'https://appleid.apple.com', sub: cfg.clientId
  };
  const enc = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
  const signingInput = enc(header) + '.' + enc(payload);
  const key = crypto.createPrivateKey(cfg.privateKey);
  const sig = crypto.sign('sha256', Buffer.from(signingInput), { key: key, dsaEncoding: 'ieee-p1363' });
  return signingInput + '.' + sig.toString('base64url');
}

async function httpPostForm(urlStr, form) {
  const body = new URLSearchParams(form).toString();
  const u = new URL(urlStr);
  const client = u.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req2 = client.request({
      hostname: u.hostname, port: u.port || (u.protocol === 'http:' ? 80 : 443),
      path: u.pathname + u.search, method: 'POST',
      headers: {
        'Content-Type': 'application/x-www-form-urlencoded',
        'Content-Length': Buffer.byteLength(body),
        Accept: 'application/json'
      }
    }, (res2) => {
      let raw = '';
      res2.on('data', (d) => { raw += d; });
      res2.on('end', () => {
        try { resolve({ status: res2.statusCode, json: JSON.parse(raw) }); }
        catch (e) { reject(new Error('Provider returned: ' + raw.slice(0, 200))); }
      });
    });
    req2.on('error', reject);
    req2.write(body);
    req2.end();
  });
}

async function httpGetJSON(urlStr, token) {
  const u = new URL(urlStr);
  const client = u.protocol === 'http:' ? http : https;
  return new Promise((resolve, reject) => {
    const req2 = client.request({
      hostname: u.hostname, port: u.port || (u.protocol === 'http:' ? 80 : 443),
      path: u.pathname + u.search, method: 'GET',
      headers: Object.assign({ Accept: 'application/json' },
        token ? { Authorization: 'Bearer ' + token } : {})
    }, (res2) => {
      let raw = '';
      res2.on('data', (d) => { raw += d; });
      res2.on('end', () => {
        try { resolve(JSON.parse(raw)); } catch (e) { reject(new Error('Provider returned: ' + raw.slice(0, 200))); }
      });
    });
    req2.on('error', reject);
    req2.end();
  });
}

/** Find or create the account behind a verified provider identity. */
async function upsertOauthUser(provider, profile) {
  let email = String(profile.email || '').trim().toLowerCase();
  const name = String(profile.name || '').trim() || (email ? email.split('@')[0] : provider + ' user');
  const cfg = OAUTH_PRESETS[provider] || {};
  if (!email) {
    if (!cfg.noEmail) {
      throw Object.assign(new Error('That ' + provider + ' account did not share an email address, so it cannot be used to sign in.'),
        { status: 400 });
    }
    // X never shares an email: give the account a placeholder it can replace in
    // Settings, and keep it unique per provider id
    email = provider + '_' + String(profile.id).replace(/[^a-zA-Z0-9]/g, '') + '@users.local';
  }
  const users = await readUsers();
  let user = users.find((u) => u.email === email);
  if (user) {
    if (user.disabled) throw Object.assign(new Error('This account has been disabled by the administrator.'), { status: 403 });
    user.oauth = Object.assign({}, user.oauth, { [provider]: profile.id });
    user.lastLoginAt = nowISO();
    await withLock(() => writeUsers(users));
    return user;
  }
  const created = {
    id: uid('usr'),
    name: name,
    email: email,
    role: (users.length === 0 || email === CONFIG.adminEmail) ? 'admin' : 'member',
    hash: '', salt: '', hasPassword: false,
    defaultFormat: 'pdf', emailOnExport: false,
    createdAt: nowISO(), lastLoginAt: nowISO(), disabled: false,
    plan: { tier: 'free', since: nowISO(), source: 'default' },
    oauth: { [provider]: profile.id }
  };
  users.push(created);
  await withLock(() => writeUsers(users));
  log('registered via ' + provider, email, created.role);
  return created;
}

/** Every account a buyer may pay into: the list in the config, or the single UPI id. */
function paymentMethods() {
  const out = [];
  (CONFIG.payments.methods || []).forEach(function (m, i) {
    if (!m) return;
    const type = m.type === 'bank' ? 'bank' : 'upi';
    out.push({
      id: String(m.id || ('pm_' + (i + 1))),
      type: type,
      label: String(m.label || m.upiId || m.bank || 'Account'),
      upiId: String(m.upiId || ''),
      name: String(m.name || m.holder || ''),
      holder: String(m.holder || ''),
      account: String(m.account || ''),
      ifsc: String(m.ifsc || ''),
      bank: String(m.bank || '')
    });
  });
  if (!out.length && CONFIG.payments.upiId) {
    out.push({ id: 'pm_upi', type: 'upi', label: 'UPI', upiId: CONFIG.payments.upiId,
      name: CONFIG.payments.upiName, holder: '', account: '', ifsc: '', bank: '' });
  }
  return out;
}

function planOf(u) {
  const p = u && u.plan ? u.plan : {};
  const since = p.since || (u && u.createdAt) || null;
  const days = p.trialDays != null ? Number(p.trialDays) : CONFIG.trialDays;
  let trialEndsAt = null;
  let daysLeft = null;
  if (since && days > 0) {
    trialEndsAt = new Date(new Date(since).getTime() + days * 86400000).toISOString();
    daysLeft = Math.max(0, Math.ceil((new Date(trialEndsAt).getTime() - Date.now()) / 86400000));
  }
  return {
    tier: p.tier === 'pro' ? 'pro' : 'free',
    since: since,
    source: p.source || null,
    limit: p.tier === 'pro' ? null : CONFIG.freeTripLimit,
    trialDays: days,
    trialEndsAt: trialEndsAt,
    daysLeft: daysLeft,
    trialExpired: p.tier === 'pro' ? false : (trialEndsAt ? Date.now() > new Date(trialEndsAt).getTime() : false)
  };
}

function publicUser(u) {
  return {
    id: u.id, name: u.name, email: u.email, role: u.role,
    defaultFormat: u.defaultFormat || 'pdf', emailOnExport: !!u.emailOnExport,
    plan: planOf(u),
    providers: Object.keys(u.oauth || {}),
    createdAt: u.createdAt, lastLoginAt: u.lastLoginAt, disabled: !!u.disabled
  };
}

/* ------------------------------------------------------------ plans & keys
   Free accounts may keep CONFIG.freeTripLimit itineraries. Pro is unlimited and
   is granted three ways: an administrator, a licence key, or a purchase through
   the configured payment provider (optional). */
async function readClaims() { return readJSON(CLAIMS_FILE, []); }
async function writeClaims(list) { return writeJSONAtomic(CLAIMS_FILE, list); }
async function readPayments() { return readJSON(PAYMENTS_FILE, []); }
async function writePayments(list) { return writeJSONAtomic(PAYMENTS_FILE, list); }

/** Mark an account as paid Pro. Returns the public user, or null if unknown. */
async function grantProFromPayment(userId, reference, source) {
  const fresh = await readUsers();
  const idx = fresh.findIndex((x) => x.id === userId);
  if (idx < 0) return null;
  if (fresh[idx].plan && fresh[idx].plan.tier === 'pro' && fresh[idx].plan.reference === reference) {
    return publicUser(fresh[idx]);          // already applied
  }
  fresh[idx].plan = { tier: 'pro', since: nowISO(), source: source || 'purchase', reference: reference };
  await withLock(() => writeUsers(fresh));
  return publicUser(fresh[idx]);
}

async function readLicences() { return readJSON(LICENCES_FILE, []); }
async function writeLicences(list) { return writeJSONAtomic(LICENCES_FILE, list); }

function newLicenceKey() {
  const chunk = () => crypto.randomBytes(3).toString('hex').toUpperCase();
  return 'TIB-PRO-' + chunk() + '-' + chunk() + '-' + chunk();
}

async function tripCountFor(userId) {
  try {
    const files = await fsp.readdir(path.join(TRIPS_DIR, userId));
    return files.filter((f) => f.endsWith('.json')).length;
  } catch (e) {
    return 0;
  }
}

async function enforceTripLimit(user, existing) {
  if (existing) return;                       // editing never counts
  const plan = planOf(user);
  if (plan.tier === 'pro') return;
  if (plan.trialExpired) {
    throw Object.assign(new Error(
      'Your ' + plan.trialDays + '-day free trial has ended. Upgrade to Pro to keep adding trips — your existing trips stay available.'),
      { status: 402, code: 'TRIAL_ENDED', trialEndsAt: plan.trialEndsAt });
  }
  const count = await tripCountFor(user.id);
  if (count >= CONFIG.freeTripLimit) {
    throw Object.assign(new Error(
      'Your free plan includes ' + CONFIG.freeTripLimit + ' itineraries. Upgrade to Pro for unlimited trips.'),
      { status: 402, code: 'LIMIT_REACHED', limit: CONFIG.freeTripLimit });
  }
}

/* -------------------------------------------------------------------- tokens */
let SECRET = '';
async function loadSecret() { SECRET = (await fsp.readFile(SECRET_FILE, 'utf8')).trim(); }

function signToken(user, remember) {
  const days = remember ? Math.max(CONFIG.tokenDays, CONFIG.rememberDays || 365) : CONFIG.tokenDays;
  const payload = {
    uid: user.id, role: user.role,
    iat: Date.now(),
    exp: Date.now() + days * 86400000
  };
  const body = Buffer.from(JSON.stringify(payload)).toString('base64url');
  const sig = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  return body + '.' + sig;
}

function verifyToken(token) {
  if (!token || token.indexOf('.') < 0) return null;
  const [body, sig] = token.split('.');
  const expect = crypto.createHmac('sha256', SECRET).update(body).digest('base64url');
  if (!safeEqual(sig, expect)) return null;
  let payload;
  try { payload = JSON.parse(Buffer.from(body, 'base64url').toString('utf8')); } catch (e) { return null; }
  if (!payload.exp || payload.exp < Date.now()) return null;
  return payload;
}

/* ---------------------------------------------------------------- http utils */
const MIME = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.webmanifest': 'application/manifest+json; charset=utf-8',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon', '.txt': 'text/plain; charset=utf-8', '.md': 'text/markdown; charset=utf-8',
  '.pdf': 'application/pdf', '.zip': 'application/zip', '.woff2': 'font/woff2'
};

function send(res, status, body, headers) {
  const h = Object.assign({
    'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'same-origin',
    'Cache-Control': 'no-store'
  }, headers || {});
  res.writeHead(status, h);
  res.end(body);
}
function sendJSON(res, status, obj, headers) {
  const body = JSON.stringify(obj);
  send(res, status, body, Object.assign({ 'Content-Type': 'application/json; charset=utf-8' }, headers || {}));
}

function readBody(req, limitBytes) {
  return new Promise((resolve, reject) => {
    let size = 0;
    let overflow = false;
    const chunks = [];
    req.on('data', (c) => {
      size += c.length;
      if (size > limitBytes) {
        // keep draining so the client receives a clean 413 instead of a reset socket,
        // but give up entirely if it is wildly over the limit
        overflow = true;
        chunks.length = 0;
        if (size > limitBytes * 3) req.destroy();
        return;
      }
      chunks.push(c);
    });
    req.on('end', () => {
      if (overflow) {
        return reject(Object.assign(new Error('That request is too large. The server limit is ' +
          Math.round(limitBytes / 1e6) + ' MB per request — reduce photo sizes or export a backup instead.'),
          { status: 413 }));
      }
      const raw = Buffer.concat(chunks).toString('utf8');
      if (!raw) return resolve({});
      try { resolve(JSON.parse(raw)); } catch (e) {
        reject(Object.assign(new Error('Body must be valid JSON'), { status: 400 }));
      }
    });
    req.on('error', reject);
  });
}

/* The Android app loads its pages from this WebView origin, so it is allowed by default. */
const APP_ORIGINS = ['https://appassets.androidplatform.net', 'http://appassets.androidplatform.net'];

function cors(req, res) {
  const origin = req.headers.origin;
  if (!origin) return;
  const sameOrigin = origin === 'http://' + req.headers.host || origin === 'https://' + req.headers.host;
  const allowed = CONFIG.allowedOrigins.indexOf('*') !== -1
    ? true                                        // config opted into every origin
    : CONFIG.allowedOrigins.length
      ? CONFIG.allowedOrigins.indexOf(origin) !== -1
      : sameOrigin || APP_ORIGINS.indexOf(origin) !== -1;
  if (allowed) {
    res.setHeader('Access-Control-Allow-Origin', origin);
    res.setHeader('Vary', 'Origin');
    res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
    res.setHeader('Access-Control-Allow-Methods', 'GET, POST, PUT, PATCH, DELETE, OPTIONS');
    res.setHeader('Access-Control-Max-Age', '600');
  }
}

/* rate limiting for auth endpoints */
const attempts = new Map();
function rateLimit(key, max, windowMs) {
  const now = Date.now();
  const rec = attempts.get(key) || { count: 0, reset: now + windowMs };
  if (now > rec.reset) { rec.count = 0; rec.reset = now + windowMs; }
  rec.count++;
  attempts.set(key, rec);
  return rec.count <= max;
}

/* ------------------------------------------------------------------ storage */
/* ------------------------------------------------------------- sharing
   A trip may be shared with other accounts. The owner lives in trip.ownerId;
   members are [{ userId, name, email, role }] with role 'editor' or 'viewer'.
   Pending invites (no account yet) carry userId: null and are claimed when that
   email registers. */
function memberOf(trip, userId) {
  return (trip.members || []).find((m) => m.userId === userId) || null;
}

function roleFor(trip, userId) {
  if (!trip) return null;
  if (trip.ownerId === userId) return 'owner';
  const m = memberOf(trip, userId);
  return m ? m.role : null;
}

function canEditTrip(trip, userId) {
  const role = roleFor(trip, userId);
  return role === 'owner' || role === 'editor';
}

async function readTripAt(ownerId, tripId) {
  try {
    return JSON.parse(await fsp.readFile(tripFile(ownerId, tripId), 'utf8'));
  } catch (e) {
    return null;
  }
}

/** Every trip this account can see: its own, plus anything shared with it. */
async function visibleTrips(user) {
  const out = [];
  let ownerDirs = [];
  try { ownerDirs = await fsp.readdir(TRIPS_DIR); } catch (e) { ownerDirs = []; }
  for (const ownerId of ownerDirs) {
    let files = [];
    try { files = await fsp.readdir(path.join(TRIPS_DIR, ownerId)); } catch (e) { continue; }
    for (const file of files) {
      if (!file.endsWith('.json')) continue;
      try {
        const trip = JSON.parse(await fsp.readFile(path.join(TRIPS_DIR, ownerId, file), 'utf8'));
        const role = roleFor(trip, user.id);
        if (role) out.push({ trip, role });
      } catch (e) { /* skip unreadable file */ }
    }
  }
  return out;
}

function tripFile(userId, tripId) {
  const safe = String(tripId).replace(/[^a-zA-Z0-9_-]/g, '');
  if (!safe) throw Object.assign(new Error('Invalid trip id'), { status: 400 });
  return path.join(TRIPS_DIR, userId, safe + '.json');
}

async function listTrips(userId) {
  const dir = path.join(TRIPS_DIR, userId);
  let names = [];
  try { names = await fsp.readdir(dir); } catch (e) { return []; }
  const out = [];
  for (const n of names) {
    if (!n.endsWith('.json')) continue;
    try { out.push(JSON.parse(await fsp.readFile(path.join(dir, n), 'utf8'))); } catch (e) { /* skip broken file */ }
  }
  return out.sort((a, b) => ((a.departDate || '') < (b.departDate || '') ? 1 : -1));
}

async function tripStats(userId) {
  const trips = await listTrips(userId);
  const activities = trips.reduce((s, t) =>
    s + ((t.days || []).reduce((a, d) => a + ((d.activities || []).length), 0)), 0);
  const lastTripUpdate = trips.reduce((latest, t) => ((t.updatedAt || '') > latest ? t.updatedAt : latest), '');
  return {
    tripCount: trips.length,
    activityCount: activities,
    bytes: JSON.stringify(trips).length,
    lastTripUpdate: lastTripUpdate || null
  };
}

/* ------------------------------------------------------------- activity log
   Append-only JSON lines. Administrators read it through /api/admin/activity;
   nobody else can. Repeated saves of the same trip within two minutes collapse
   into one entry so the feed stays readable. */
const ACTIVITY_FILE = path.join(DATA, 'activity.jsonl');

async function logActivity(user, action, trip) {
  const entry = {
    at: nowISO(),
    action,                                   // created | updated | deleted
    userId: user.id,
    userName: user.name,
    userEmail: user.email,
    tripId: trip && trip.id,
    tripTitle: trip && trip.title,
    days: trip ? (trip.days || []).length : 0,
    activities: trip ? (trip.days || []).reduce((a, d) => a + ((d.activities || []).length), 0) : 0
  };
  await withLock(async () => {
    let previous = null;
    try {
      const raw = await fsp.readFile(ACTIVITY_FILE, 'utf8');
      const lines = raw.trim().split('\n').filter(Boolean);
      if (lines.length) previous = JSON.parse(lines[lines.length - 1]);
    } catch (e) { previous = null; }
    const recent = previous && previous.tripId === entry.tripId && previous.action === action &&
      (Date.now() - new Date(previous.at).getTime()) < 120000;
    if (recent) {
      // rewrite the last line instead of adding a duplicate
      const raw = await fsp.readFile(ACTIVITY_FILE, 'utf8');
      const lines = raw.trim().split('\n').filter(Boolean);
      lines[lines.length - 1] = JSON.stringify(entry);
      await fsp.writeFile(ACTIVITY_FILE, lines.join('\n') + '\n');
    } else {
      await fsp.appendFile(ACTIVITY_FILE, JSON.stringify(entry) + '\n');
    }
  });
}

async function readActivity(limit) {
  try {
    const raw = await fsp.readFile(ACTIVITY_FILE, 'utf8');
    const lines = raw.trim().split('\n').filter(Boolean);
    return lines.slice(-Math.max(1, Math.min(limit || 100, 500)))
      .map((l) => { try { return JSON.parse(l); } catch (e) { return null; } })
      .filter(Boolean)
      .reverse();
  } catch (e) {
    return [];
  }
}

/* -------------------------------------------------------------------- email */
/* A header value may not carry a line break: one would end the header and let
   the rest become new ones (Bcc:, a second body part). Applied at the sink so
   every caller is covered, whatever it passes in. */
function headerValue(value, limit) {
  return String(value == null ? '' : value).replace(/[\r\n]+/g, ' ').trim().slice(0, limit || 200);
}

function buildEml({ to, from, subject, text, filename, contentType, base64 }) {
  const boundary = 'tib-' + crypto.randomBytes(8).toString('hex');
  const safeName = headerValue(filename, 120).replace(/["\\]/g, '_') || 'attachment';
  const lines = [
    'From: ' + headerValue(from),
    'To: ' + headerValue(to),
    'Subject: ' + headerValue(subject, 300),
    'MIME-Version: 1.0',
    'Content-Type: multipart/mixed; boundary="' + boundary + '"',
    'Date: ' + new Date().toUTCString(),
    '',
    '--' + boundary,
    'Content-Type: text/plain; charset=utf-8',
    'Content-Transfer-Encoding: 8bit',
    '',
    text || '',
    '',
    '--' + boundary,
    'Content-Type: ' + (headerValue(contentType, 100) || 'application/octet-stream') + '; name="' + safeName + '"',
    'Content-Disposition: attachment; filename="' + safeName + '"',
    'Content-Transfer-Encoding: base64',
    '',
    (base64.match(/.{1,76}/g) || []).join('\r\n'),
    '',
    '--' + boundary + '--',
    ''
  ];
  return lines.join('\r\n');
}

async function sendMail(msg) {
  const eml = buildEml(msg);
  // 1. real SMTP when configured and nodemailer is installed (optional dependency)
  if (CONFIG.smtp && CONFIG.smtp.host) {
    try {
      const nodemailer = require('nodemailer');
      const transport = nodemailer.createTransport({
        host: CONFIG.smtp.host,
        port: CONFIG.smtp.port || 587,
        secure: !!CONFIG.smtp.secure,
        auth: CONFIG.smtp.user ? { user: CONFIG.smtp.user, pass: CONFIG.smtp.pass } : undefined
      });
      await transport.sendMail({
        from: CONFIG.smtp.from || CONFIG.smtp.user,
        to: msg.to,
        subject: msg.subject,
        text: msg.text,
        attachments: [{ filename: msg.filename, content: Buffer.from(msg.base64, 'base64'), contentType: msg.contentType }]
      });
      return { sent: true, via: 'smtp' };
    } catch (e) {
      log('SMTP send failed:', e.message);
    }
  }
  // 2. outbox file so nothing is lost when SMTP is not configured
  const name = 'mail-' + Date.now() + '-' + crypto.randomBytes(3).toString('hex') + '.eml';
  const file = path.join(OUTBOX, name);
  await fsp.writeFile(file, eml);
  log('email queued in outbox:', name, '→', msg.to);
  return { queued: true, via: 'outbox', outbox: path.relative(DATA, file) };
}

/* ---------------------------------------------------------------------- API */
async function handleApi(req, res, url) {
  const method = req.method.toUpperCase();
  const parts = url.pathname.replace(/^\/api\/?/, '').split('/').filter(Boolean);
  const ip = (req.headers['x-forwarded-for'] || req.socket.remoteAddress || '').split(',')[0].trim();
  const authHeader = req.headers.authorization || '';
  const token = authHeader.startsWith('Bearer ') ? authHeader.slice(7) : '';
  const payload = token ? verifyToken(token) : null;
  const users = await readUsers();
  const current = payload ? users.find((u) => u.id === payload.uid) : null;

  const requireAuth = () => {
    if (!current) throw Object.assign(new Error('Sign in first'), { status: 401 });
    if (current.disabled) throw Object.assign(new Error('This account is disabled'), { status: 403 });
    return current;
  };
  const requireAdmin = () => {
    const u = requireAuth();
    if (u.role !== 'admin') throw Object.assign(new Error('Administrators only'), { status: 403 });
    return u;
  };

  /* health */
  if (parts[0] === 'health' && method === 'GET') {
    return sendJSON(res, 200, {
      app: 'travel-itinerary-builder',
      version: APP_VERSION,
      schema: 2,
      host: req.headers.host,
      features: {
        email: !!(CONFIG.smtp && CONFIG.smtp.host),
        outbox: true,
        sync: true,
        registrationCode: !!CONFIG.registrationCode,
        payments: !!(CONFIG.payments.provider && CONFIG.payments.keyId && CONFIG.payments.keySecret)
      },
      freeTripLimit: CONFIG.freeTripLimit,
      time: nowISO()
    });
  }

  /* register */
  /* social sign-in ------------------------------------------------------- */
  if (parts[0] === 'auth' && parts[1] === 'providers' && method === 'GET') {
    return sendJSON(res, 200, {
      providers: configuredProviders(),
      email: true
    });
  }

  if (parts[0] === 'auth' && parts[1] === 'oauth' && parts[3] === 'start' && method === 'GET') {
    const provider = parts[2];
    const cfg = providerConfig(provider);
    if (!cfg) return sendJSON(res, 404, { error: 'That sign-in provider is not enabled on this server.' });
    const redirectTo = safeRedirectPath(url.searchParams.get('redirect'));
    const state = crypto.randomBytes(16).toString('base64url');
    const pkce = pkcePair();
    pendingFlows.set(state, { provider: provider, verifier: pkce.verifier, created: Date.now(), redirect: redirectTo });
    setTimeout(() => pendingFlows.delete(state), 10 * 60 * 1000);

    const params = new URLSearchParams({
      client_id: cfg.clientId,
      redirect_uri: baseUrlOf(req) + '/api/auth/oauth/' + provider + '/callback',
      response_type: 'code',
      scope: cfg.scope,
      state: state,
      code_challenge: pkce.challenge,
      code_challenge_method: 'S256'
    });
    if (cfg.formPost) params.set('response_mode', 'form_post');
    if (provider === 'google') params.set('access_type', 'online'), params.set('prompt', 'select_account');
    if (provider === 'apple') params.set('response_mode', 'form_post');
    res.writeHead(302, { Location: cfg.authUrl + '?' + params.toString(), 'Cache-Control': 'no-store' });
    return res.end();
  }

  if (parts[0] === 'auth' && parts[1] === 'oauth' && parts[3] === 'callback') {
    const provider = parts[2];
    const cfg = providerConfig(provider);
    if (!cfg) return sendJSON(res, 404, { error: 'That sign-in provider is not enabled on this server.' });

    let params = url.searchParams;
    if (method === 'POST') {
      // Apple posts the result back as a form
      const raw = await new Promise((resolve) => {
        let body = '';
        req.on('data', (d) => { body += d; if (body.length > 1e5) req.destroy(); });
        req.on('end', () => resolve(body));
      });
      params = new URLSearchParams(raw);
    }
    const code = params.get('code');
    const state = params.get('state');
    const flow = state && pendingFlows.get(state);
    if (!code || !flow || flow.provider !== provider) {
      res.writeHead(302, { Location: '/#oauth_error=' + encodeURIComponent('That sign-in attempt expired. Please try again.') });
      return res.end();
    }
    pendingFlows.delete(state);

    try {
      const form = {
        grant_type: 'authorization_code',
        code: code,
        redirect_uri: baseUrlOf(req) + '/api/auth/oauth/' + provider + '/callback',
        client_id: cfg.clientId,
        code_verifier: flow.verifier
      };
      if (provider === 'apple') form.client_secret = appleClientSecret(cfg);
      else form.client_secret = cfg.clientSecret;

      const tokenRes = await httpPostForm(cfg.tokenUrl, form);
      if (tokenRes.status >= 400 || !tokenRes.json.access_token) {
        throw new Error((tokenRes.json && (tokenRes.json.error_description || tokenRes.json.error)) || 'Token exchange failed');
      }
      const accessToken = tokenRes.json.access_token;

      let profile;
      if (cfg.idToken && tokenRes.json.id_token) {
        const claims = JSON.parse(Buffer.from(tokenRes.json.id_token.split('.')[1], 'base64url').toString('utf8'));
        profile = { id: claims.sub, email: claims.email, name: claims.name || claims.email, verified: claims.email_verified };
      } else {
        const raw = await httpGetJSON(cfg.userUrl, accessToken);
        const info = (cfg.wrap && raw[cfg.wrap]) ? raw[cfg.wrap] : raw;
        profile = {
          id: String(info[cfg.idField] || info.sub || info.id || ''),
          email: (cfg.emailField ? info[cfg.emailField] : info.email) || '',
          name: info[cfg.nameField] || info.name || info.username || '',
          verified: cfg.verifiedField ? info[cfg.verifiedField] : undefined
        };
      }
      if (!profile.id) throw new Error('The provider did not return an account id.');
      if (profile.verified === false) throw new Error('That email address is not verified with ' + cfg.name + '.');

      const user = await upsertOauthUser(provider, profile);
      const token = signToken(user);
      // the token travels in the fragment so it is never sent to a server or logged
      res.writeHead(302, { Location: safeRedirectPath(flow.redirect) + '#oauth=' + encodeURIComponent(token), 'Cache-Control': 'no-store' });
      return res.end();
    } catch (e) {
      log('oauth failed', provider, (e && (e.stack || e.message)) || String(e));
      res.writeHead(302, { Location: '/#oauth_error=' + encodeURIComponent(e.message || 'Sign-in failed') });
      return res.end();
    }
  }

  if (parts[0] === 'auth' && parts[1] === 'register' && method === 'POST') {
    if (!rateLimit('reg:' + ip, 10, 10 * 60 * 1000)) {
      return sendJSON(res, 429, { error: 'Too many attempts. Try again in a few minutes.' });
    }
    const body = await readBody(req, 1e6);
    const name = String(body.name || '').trim();
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    if (CONFIG.registrationCode && String(body.code || '') !== CONFIG.registrationCode) {
      return sendJSON(res, 403, { error: 'An invitation code is required to create an account.' });
    }
    if (!name) return sendJSON(res, 400, { error: 'Enter your name.' });
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return sendJSON(res, 400, { error: 'Enter a valid email address.' });
    if (password && password.length < 8) return sendJSON(res, 400, { error: 'Use at least 8 characters for the password.' });
    if (users.some((u) => u.email === email)) return sendJSON(res, 409, { error: 'An account with that email already exists.' });
    const pw = password ? scryptHash(password) : null;
    const user = {
      id: uid('usr'),
      name,
      email,
      role: users.length === 0 || email === CONFIG.adminEmail ? 'admin' : 'member',
      hash: pw ? pw.hash : '', salt: pw ? pw.salt : '',
      hasPassword: !!password,
      defaultFormat: body.defaultFormat || 'pdf',
      emailOnExport: !!body.emailOnExport,
      createdAt: nowISO(),
      lastLoginAt: nowISO(),
      disabled: false,
      plan: { tier: 'free', since: nowISO(), source: 'default' }
    };
    await withLock(async () => {
      const fresh = await readUsers();
      fresh.push(user);
      await writeUsers(fresh);
    });
    log('registered', email, user.role);

    // claim pending invitations addressed to this email
    try {
      const ownerDirs = await fsp.readdir(TRIPS_DIR);
      for (const ownerId of ownerDirs) {
        const files = await fsp.readdir(path.join(TRIPS_DIR, ownerId)).catch(() => []);
        for (const file of files) {
          if (!file.endsWith('.json')) continue;
          const filePath = path.join(TRIPS_DIR, ownerId, file);
          let trip;
          try { trip = JSON.parse(await fsp.readFile(filePath, 'utf8')); } catch (e) { continue; }
          let changed = false;
          (trip.members || []).forEach((m) => {
            if (!m.userId && (m.email || '').toLowerCase() === email) {
              m.userId = user.id;
              m.name = name;
              changed = true;
            }
          });
          if (changed) {
            trip.updatedAt = nowISO();
            await withLock(() => writeJSONAtomic(filePath, trip));
          }
        }
      }
    } catch (e) { /* sharing is best-effort at registration */ }

    return sendJSON(res, 201, { user: publicUser(user), token: signToken(user, !!body.remember), remember: !!body.remember });
  }

  /* login */
  if (parts[0] === 'auth' && parts[1] === 'login' && method === 'POST') {
    if (!rateLimit('login:' + ip, 25, 10 * 60 * 1000)) {
      return sendJSON(res, 429, { error: 'Too many sign-in attempts. Try again in a few minutes.' });
    }
    const body = await readBody(req, 1e6);
    const email = String(body.email || '').trim().toLowerCase();
    const password = String(body.password || '');
    const user = users.find((u) => u.email === email);
    // One message for every failure so the endpoint cannot be used to discover
    // which email addresses have accounts.
    const invalid = 'Email or password is not correct.';
    if (!user) return sendJSON(res, 401, { error: invalid });
    if (user.disabled) return sendJSON(res, 403, { error: 'This account has been disabled by the administrator.' });
    if (user.hasPassword) {
      if (!password) return sendJSON(res, 401, { error: invalid });
      const check = scryptHash(password, user.salt);
      if (!safeEqual(check.hash, user.hash)) return sendJSON(res, 401, { error: invalid });
    }
    user.lastLoginAt = nowISO();
    await withLock(async () => {
      const fresh = await readUsers();
      const i = fresh.findIndex((u) => u.id === user.id);
      if (i >= 0) { fresh[i].lastLoginAt = user.lastLoginAt; await writeUsers(fresh); }
    });
    log('login', email);
    return sendJSON(res, 200, { user: publicUser(user), token: signToken(user, !!body.remember), remember: !!body.remember });
  }

  /* me */
  if (parts[0] === 'auth' && parts[1] === 'me' && method === 'GET') {
    const u = requireAuth();
    return sendJSON(res, 200, { user: publicUser(u) });
  }
  if (parts[0] === 'auth' && parts[1] === 'me' && method === 'PATCH') {
    const u = requireAuth();
    const body = await readBody(req, 1e6);
    const email = body.email ? String(body.email).trim().toLowerCase() : u.email;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return sendJSON(res, 400, { error: 'Enter a valid email address.' });
    if (users.some((x) => x.id !== u.id && x.email === email)) return sendJSON(res, 409, { error: 'That email is already used by another account.' });
    if (body.password && String(body.password).length < 8) return sendJSON(res, 400, { error: 'Use at least 8 characters for the password.' });
    await withLock(async () => {
      const fresh = await readUsers();
      const target = fresh.find((x) => x.id === u.id);
      if (!target) throw Object.assign(new Error('Account not found'), { status: 404 });
      target.name = body.name ? String(body.name).trim() : target.name;
      target.email = email;
      if (body.defaultFormat) target.defaultFormat = String(body.defaultFormat);
      if (body.emailOnExport != null) target.emailOnExport = !!body.emailOnExport;
      if (body.password) {
        const pw = scryptHash(String(body.password));
        target.hash = pw.hash; target.salt = pw.salt; target.hasPassword = true;
      }
      await writeUsers(fresh);
      Object.assign(u, target);
    });
    return sendJSON(res, 200, { user: publicUser(u) });
  }

  /* trips */
  if (parts[0] === 'trips' && parts.length === 1 && method === 'GET') {
    const u = requireAuth();
    const rows = await visibleTrips(u);
    return sendJSON(res, 200, {
      trips: rows.map((r) => Object.assign({}, r.trip, { _role: r.role })),
      serverTime: nowISO()
    });
  }
  // GET/POST /api/trips/:id/share  ·  PATCH/DELETE /api/trips/:id/share/:userId
  if (parts[0] === 'trips' && parts.length >= 3 && parts[2] === 'share') {
    const u = requireAuth();
    const id = parts[1];
    const trip = await readTripAt(u.id, id);
    if (!trip) {
      const rows = await visibleTrips(u);
      const shared = rows.find((r) => r.trip.id === id);
      if (shared) return sendJSON(res, 403, { error: 'Only the owner can manage sharing for this trip.' });
      return sendJSON(res, 404, { error: 'Trip not found.' });
    }
    if (trip.ownerId !== u.id) return sendJSON(res, 403, { error: 'Only the owner can manage sharing for this trip.' });
    trip.members = trip.members || [];

    if (method === 'GET' && parts.length === 3) {
      return sendJSON(res, 200, {
        owner: { id: trip.ownerId, name: trip.ownerName || '', email: u.email },
        members: trip.members
      });
    }

    if (method === 'POST' && parts.length === 3) {
      const body = await readBody(req, 1e6);
      const email = String(body.email || '').trim().toLowerCase();
      const role = body.role === 'viewer' ? 'viewer' : 'editor';
      if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) return sendJSON(res, 400, { error: 'Enter a valid email address.' });
      if (email === u.email) return sendJSON(res, 400, { error: 'That is your own address.' });
      if (trip.members.some((m) => (m.email || '').toLowerCase() === email)) {
        return sendJSON(res, 409, { error: 'That person already has access.' });
      }
      const users = await readUsers();
      const target = users.find((x) => x.email === email);
      trip.members.push({
        userId: target ? target.id : null,
        name: target ? target.name : '',
        email,
        role,
        addedAt: nowISO(),
        invitedBy: u.name
      });
      trip.updatedAt = nowISO();
      await withLock(() => writeJSONAtomic(tripFile(u.id, id), trip));
      await logActivity(u, 'shared', trip);
      return sendJSON(res, 201, {
        members: trip.members,
        pending: !target,
        message: target ? 'Access granted.' : 'Invitation saved — it applies when that email signs up.'
      });
    }

    const targetKey = decodeURIComponent(parts[3] || '');
    const index = trip.members.findIndex((m) => (m.userId && m.userId === targetKey) ||
      (m.email || '').toLowerCase() === targetKey.toLowerCase());
    if (index < 0) return sendJSON(res, 404, { error: 'That person does not have access.' });

    if (method === 'PATCH') {
      const body = await readBody(req, 1e4);
      trip.members[index].role = body.role === 'viewer' ? 'viewer' : 'editor';
      trip.updatedAt = nowISO();
      await withLock(() => writeJSONAtomic(tripFile(u.id, id), trip));
      return sendJSON(res, 200, { members: trip.members });
    }

    if (method === 'DELETE') {
      trip.members.splice(index, 1);
      trip.updatedAt = nowISO();
      await withLock(() => writeJSONAtomic(tripFile(u.id, id), trip));
      return sendJSON(res, 200, { members: trip.members });
    }
  }

  if (parts[0] === 'trips' && parts.length === 2) {
    const u = requireAuth();
    const id = parts[1];
    if (method === 'PUT') {
      const body = await readBody(req, CONFIG.maxBodyMB * 1e6);
      const trip = body.trip;
      if (!trip || typeof trip !== 'object' || !trip.id) return sendJSON(res, 400, { error: 'A trip object with an id is required.' });
      if (String(trip.id) !== String(id)) return sendJSON(res, 400, { error: 'Trip id mismatch.' });

      // find the existing copy wherever it lives, so shared trips are written back
      // to their owner's folder and the owner never changes hands
      const mine = await readTripAt(u.id, id);
      let ownerId = u.id;
      let existed = !!mine;
      let existing = mine;
      if (!existing) {
        const rows = await visibleTrips(u);
        const shared = rows.find((r) => r.trip.id === id);
        if (shared) { existing = shared.trip; ownerId = shared.trip.ownerId; existed = true; }
      }
      if (existing) {
        const role = roleFor(existing, u.id);
        if (role !== 'owner' && role !== 'editor') {
          return sendJSON(res, 403, { error: 'You can view this trip but not change it.' });
        }
        ownerId = existing.ownerId;
        trip.members = existing.members || [];
        trip.ownerName = existing.ownerName;
      } else {
        try {
          await enforceTripLimit(u, false);
        } catch (limitErr) {
          // pass on the reason the check itself decided on (trial ended or trips used)
          return sendJSON(res, 402, {
            error: limitErr.message,
            code: limitErr.code || 'LIMIT_REACHED',
            limit: CONFIG.freeTripLimit,
            trialEndsAt: limitErr.trialEndsAt || null,
            plan: planOf(u)
          });
        }
        trip.members = trip.members || [];
      }
      trip.ownerId = ownerId;
      trip.ownerName = trip.ownerName || u.name;
      trip.updatedAt = nowISO();
      await withLock(() => writeJSONAtomic(tripFile(ownerId, id), trip));
      await logActivity(u, existed ? 'updated' : 'created', trip);
      return sendJSON(res, 200, { ok: true, id: id, updatedAt: trip.updatedAt, ownerId });
    }
    if (method === 'DELETE') {
      const mine = await readTripAt(u.id, id);
      if (!mine) {
        const rows = await visibleTrips(u);
        const shared = rows.find((r) => r.trip.id === id);
        if (shared) {
          return sendJSON(res, 403, { error: 'Only the owner can delete this trip.' });
        }
        return sendJSON(res, 404, { error: 'Trip not found.' });
      }
      try { await fsp.unlink(tripFile(u.id, id)); } catch (e) { /* already gone */ }
      await logActivity(u, 'deleted', mine);
      return sendJSON(res, 200, { ok: true });
    }
  }

  /* billing ------------------------------------------------------------- */
  if (parts[0] === 'billing' && parts[1] === 'webhook' && method === 'POST') {
    const secret = CONFIG.payments.webhookSecret;
    if (!secret) return sendJSON(res, 501, { error: 'No webhook secret is configured.' });
    // the signature covers the raw body, so read it unparsed
    const raw = await new Promise((resolve, reject) => {
      let body = '';
      req.on('data', (d) => { body += d; if (body.length > 2e5) req.destroy(); });
      req.on('end', () => resolve(body));
      req.on('error', reject);
    });
    const expected = crypto.createHmac('sha256', secret).update(raw).digest('hex');
    if (!safeEqual(expected, String(req.headers['x-razorpay-signature'] || ''))) {
      return sendJSON(res, 400, { error: 'Bad signature' });
    }
    let event;
    try { event = JSON.parse(raw); } catch (e) { return sendJSON(res, 400, { error: 'Bad payload' }); }
    const type = event && event.event;
    const payment = event && event.payload && event.payload.payment && event.payload.payment.entity;
    if (!payment) return sendJSON(res, 200, { ok: true, ignored: type });
    if (type !== 'payment.captured' && type !== 'order.paid') {
      return sendJSON(res, 200, { ok: true, ignored: type });
    }
    const userId = (payment.notes && payment.notes.userId) || '';
    if (!userId) return sendJSON(res, 200, { ok: true, ignored: 'no user on the payment' });
    const user = await grantProFromPayment(userId, payment.id, 'purchase');
    if (user) {
      const payments = await readPayments();
      if (!payments.some((x) => x.paymentId === payment.id)) {
        payments.push({ paymentId: payment.id, orderId: payment.order_id || '', userId: userId, email: user.email, at: nowISO(), amount: (payment.amount || 0) / 100, via: 'webhook' });
        await withLock(() => writePayments(payments));
      }
      log('plan purchased (webhook)', user.email, payment.id);
    }
    return sendJSON(res, 200, { ok: true });
  }

  if (parts[0] === 'billing' && parts[1] === 'plans' && method === 'GET') {
    return sendJSON(res, 200, {
      freeTripLimit: CONFIG.freeTripLimit,
      trialDays: CONFIG.trialDays,
      plans: [
        { id: 'free', name: 'Free', price: 0, currency: CONFIG.planCurrency, tripLimit: CONFIG.freeTripLimit },
        { id: 'pro', name: 'Pro', price: CONFIG.planPrice, currency: CONFIG.planCurrency, tripLimit: null }
      ],
      payments: {
        provider: CONFIG.payments.provider || null,
        configured: !!(CONFIG.payments.provider && CONFIG.payments.keyId && CONFIG.payments.keySecret),
        checkoutUrl: CONFIG.payments.checkoutUrl,
        webhook: !!CONFIG.payments.webhookSecret,
        upi: CONFIG.payments.upiId ? { id: CONFIG.payments.upiId, name: CONFIG.payments.upiName } : null,
        methods: paymentMethods()
      }
    });
  }

  /* UPI: the buyer pays by UPI, sends the reference, an administrator confirms */
  if (parts[0] === 'billing' && parts[1] === 'claim' && method === 'POST') {
    const u = requireAuth();
    const body = await readBody(req, 1e4);
    const reference = String(body.reference || '').trim().slice(0, 80);
    if (reference.length < 4) return sendJSON(res, 400, { error: 'Enter the UPI reference (UTR) shown in your payment app.' });
    const claims = await readClaims();
    if (claims.some((c) => c.userId === u.id && c.status === 'pending')) {
      return sendJSON(res, 409, { error: 'You already have a payment waiting to be confirmed.' });
    }
    const method = String(body.method || '').slice(0, 80);
    const methodId = String(body.methodId || '').slice(0, 40);
    const claim = {
      id: 'clm_' + crypto.randomBytes(6).toString('hex'),
      userId: u.id, name: u.name, email: u.email,
      reference: reference, amount: CONFIG.planPrice, currency: CONFIG.planCurrency,
      method: method, methodId: methodId,
      at: nowISO(), status: 'pending'
    };
    claims.push(claim);
    await withLock(() => writeClaims(claims));
    log('payment claim', u.email, reference);
    return sendJSON(res, 201, { claim: claim });
  }

  if (parts[0] === 'billing' && parts[1] === 'claim' && method === 'GET') {
    const u = requireAuth();
    const claims = await readClaims();
    const mine = claims.filter((c) => c.userId === u.id).slice(-5).reverse();
    return sendJSON(res, 200, { claims: mine });
  }

  if (parts[0] === 'admin' && parts[1] === 'claims' && method === 'GET') {
    requireAdmin();
    const claims = await readClaims();
    return sendJSON(res, 200, { claims: claims.slice(-100).reverse() });
  }

  if (parts[0] === 'admin' && parts[1] === 'claims' && parts[2] && method === 'POST') {
    const admin = requireAdmin();
    const body = await readBody(req, 1e4);
    const claims = await readClaims();
    const claim = claims.find((c) => c.id === parts[2]);
    if (!claim) return sendJSON(res, 404, { error: 'That payment request was not found.' });
    if (claim.status !== 'pending') return sendJSON(res, 409, { error: 'That request was already handled.' });
    if (body.approve) {
      const user = await grantProFromPayment(claim.userId, 'upi:' + claim.reference, 'upi');
      if (!user) return sendJSON(res, 404, { error: 'The account no longer exists.' });
      claim.status = 'approved';
      claim.handledBy = admin.email;
      claim.handledAt = nowISO();
      await withLock(() => writeClaims(claims));
      log('claim approved', claim.email, claim.reference);
      return sendJSON(res, 200, { claim: claim, user: user });
    }
    claim.status = 'rejected';
    claim.handledBy = admin.email;
    claim.handledAt = nowISO();
    await withLock(() => writeClaims(claims));
    return sendJSON(res, 200, { claim: claim });
  }

  if (parts[0] === 'billing' && parts[1] === 'redeem' && method === 'POST') {
    const u = requireAuth();
    const body = await readBody(req, 1e4);
    const key = String(body.key || '').trim().toUpperCase();
    if (!key) return sendJSON(res, 400, { error: 'Enter the licence key you were given.' });
    const licences = await readLicences();
    const found = licences.find((l) => l.key === key);
    if (!found) return sendJSON(res, 404, { error: 'That key is not valid.' });
    if (found.usedBy && found.usedBy !== u.id) return sendJSON(res, 409, { error: 'That key has already been used.' });
    const fresh = await readUsers();
    const idx = fresh.findIndex((x) => x.id === u.id);
    if (idx < 0) return sendJSON(res, 404, { error: 'Account not found.' });
    fresh[idx].plan = { tier: found.plan === 'free' ? 'free' : 'pro', since: nowISO(), source: 'key' };
    found.usedBy = u.id;
    found.usedAt = nowISO();
    await withLock(async () => { await writeUsers(fresh); await writeLicences(licences); });
    log('plan redeemed', u.email, fresh[idx].plan.tier);
    return sendJSON(res, 200, { user: publicUser(fresh[idx]), plan: planOf(fresh[idx]) });
  }

  if (parts[0] === 'billing' && parts[1] === 'checkout' && method === 'POST') {
    const u = requireAuth();
    const ready = CONFIG.payments.provider && CONFIG.payments.keyId && CONFIG.payments.keySecret;
    if (!ready) {
      return sendJSON(res, 501, {
        error: 'Online payment is not set up on this server. Ask the administrator for a licence key.',
        code: 'PAYMENTS_NOT_CONFIGURED'
      });
    }
    try {
      const auth = Buffer.from(CONFIG.payments.keyId + ':' + CONFIG.payments.keySecret).toString('base64');
      const order = await new Promise((resolve, reject) => {
        const payload = JSON.stringify({
          amount: Math.round(CONFIG.planPrice * 100),
          currency: CONFIG.planCurrency,
          receipt: 'tib_' + String(u.id).slice(-8) + '_' + Date.now(),
          notes: { userId: u.id, email: u.email, plan: 'pro' }
        });
        const apiUrl = new URL((CONFIG.payments.apiBase || 'https://api.razorpay.com') + '/v1/orders');
        const apiClient = apiUrl.protocol === 'http:' ? http : https;
        const orderReq = apiClient.request({
          hostname: apiUrl.hostname, port: apiUrl.port || (apiUrl.protocol === 'http:' ? 80 : 443),
          path: apiUrl.pathname, method: 'POST',
          headers: {
            Authorization: 'Basic ' + auth,
            'Content-Type': 'application/json',
            'Content-Length': Buffer.byteLength(payload)
          }
        }, (orderRes) => {
          let raw = '';
          orderRes.on('data', (d) => { raw += d; });
          orderRes.on('end', () => {
            try {
              const parsed = JSON.parse(raw);
              if (orderRes.statusCode >= 400) {
                return reject(new Error((parsed.error && parsed.error.description) || 'Payment provider error'));
              }
              resolve(parsed);
            } catch (e) { reject(e); }
          });
        });
        orderReq.on('error', reject);
        orderReq.write(payload);
        orderReq.end();
      });
      return sendJSON(res, 200, {
        provider: 'razorpay', orderId: order.id, keyId: CONFIG.payments.keyId,
        amount: order.amount, currency: order.currency, plan: 'pro',
        checkoutUrl: CONFIG.payments.checkoutUrl,
        description: 'Pro — unlimited itineraries',
        prefill: { name: u.name || '', email: u.email || '' }
      });
    } catch (e) {
      return sendJSON(res, 502, { error: 'Could not start the payment: ' + e.message });
    }
  }

  if (parts[0] === 'billing' && parts[1] === 'payment' && method === 'POST') {
    const u = requireAuth();
    const body = await readBody(req, 1e4);
    const ready = CONFIG.payments.provider && CONFIG.payments.keyId && CONFIG.payments.keySecret;
    if (!ready) return sendJSON(res, 501, { error: 'Online payment is not set up on this server.' });
    const expected = crypto.createHmac('sha256', CONFIG.payments.keySecret)
      .update(String(body.orderId || '') + '|' + String(body.paymentId || '')).digest('hex');
    if (!safeEqual(expected, String(body.signature || ''))) {
      return sendJSON(res, 400, { error: 'That payment could not be verified.' });
    }
    const paymentId = String(body.paymentId || '');
    if (!paymentId) return sendJSON(res, 400, { error: 'That payment could not be verified.' });
    // a payment id unlocks one account once
    const payments = await readPayments();
    const used = payments.find((x) => x.paymentId === paymentId);
    if (used && used.userId !== u.id) {
      return sendJSON(res, 409, { error: 'That payment has already been used.' });
    }
    const user = await grantProFromPayment(u.id, paymentId, 'purchase');
    if (!user) return sendJSON(res, 404, { error: 'Account not found.' });
    if (!used) {
      payments.push({ paymentId: paymentId, orderId: String(body.orderId || ''), userId: u.id, email: u.email, at: nowISO(), amount: Number(body.amount || CONFIG.planPrice) });
      await withLock(() => writePayments(payments));
    }
    log('plan purchased', u.email, paymentId);
    return sendJSON(res, 200, { user: user, plan: planOf({ plan: user.plan, createdAt: user.createdAt }) });
  }

  if (parts[0] === 'admin' && parts[1] === 'licence' && method === 'POST') {
    const admin = requireAdmin();
    const body = await readBody(req, 1e4);
    const licences = await readLicences();
    const entry = {
      key: newLicenceKey(),
      plan: body.plan === 'free' ? 'free' : 'pro',
      createdAt: nowISO(),
      createdBy: admin.email,
      note: String(body.note || '').slice(0, 200),
      usedBy: null,
      usedAt: null
    };
    licences.push(entry);
    await withLock(() => writeLicences(licences));
    return sendJSON(res, 201, { licence: entry });
  }

  if (parts[0] === 'admin' && parts[1] === 'licences' && method === 'GET') {
    requireAdmin();
    const licences = await readLicences();
    return sendJSON(res, 200, { licences: licences.slice(-100).reverse() });
  }

  /* admin */
  if (parts[0] === 'admin' && parts[1] === 'users') {
    requireAdmin();
    if (parts.length === 2 && method === 'GET') {
      const list = [];
      for (const u of users) {
        const stats = await tripStats(u.id);
        const plan = planOf(u);
        list.push(Object.assign(publicUser(u), stats, { plan: plan, planTier: plan.tier }));
      }
      return sendJSON(res, 200, { users: list });
    }
    if (parts.length === 3 && method === 'PATCH') {
      const id = parts[2];
      const body = await readBody(req, 1e6);
      let updated = null;
      await withLock(async () => {
        const fresh = await readUsers();
        const target = fresh.find((x) => x.id === id);
        if (!target) throw Object.assign(new Error('Account not found'), { status: 404 });
        if (body.role === 'admin' || body.role === 'member') target.role = body.role;
        if (body.plan === 'pro' || body.plan === 'free') {
          target.plan = { tier: body.plan, since: nowISO(), source: 'admin', trialDays: body.trialDays != null ? Number(body.trialDays) : undefined };
        } else if (body.trialDays != null || body.trialSince) {
          // adjust the trial without touching the plan tier (trialDays 0 = no time limit)
          const base = Object.assign({ tier: 'free', since: nowISO() }, target.plan || {});
          if (body.trialDays != null) base.trialDays = Number(body.trialDays);
          if (body.trialSince) base.since = new Date(body.trialSince).toISOString();
          target.plan = base;
        }
        if (body.disabled != null) target.disabled = !!body.disabled;
        if (body.password) {
          if (String(body.password).length < 8) throw Object.assign(new Error('Use at least 8 characters for the password.'), { status: 400 });
          const pw = scryptHash(String(body.password));
          target.hash = pw.hash; target.salt = pw.salt; target.hasPassword = true;
        }
        await writeUsers(fresh);
        updated = target;
      });
      return sendJSON(res, 200, { user: publicUser(updated) });
    }
    if (parts.length === 3 && method === 'DELETE') {
      const id = parts[2];
      const admin = requireAdmin();
      if (id === admin.id) return sendJSON(res, 400, { error: 'You cannot delete your own account here.' });
      await withLock(async () => {
        const fresh = (await readUsers()).filter((x) => x.id !== id);
        await writeUsers(fresh);
      });
      await fsp.rm(path.join(TRIPS_DIR, id), { recursive: true, force: true });
      return sendJSON(res, 200, { ok: true });
    }
  }

  if (parts[0] === 'admin' && parts[1] === 'activity' && method === 'GET') {
    requireAdmin();
    const limit = Number(url.searchParams.get('limit') || 100);
    const entries = await readActivity(limit);
    return sendJSON(res, 200, { activity: entries, count: entries.length });
  }

  if (parts[0] === 'admin' && parts[1] === 'export' && method === 'GET') {
    requireAdmin();
    const accounts = [];
    for (const u of users) {
      accounts.push(Object.assign(publicUser(u), { trips: await listTrips(u.id) }));
    }
    return sendJSON(res, 200, {
      app: 'Travel Itinerary Builder', app_version: APP_VERSION, schema_version: 2,
      exported_at: nowISO(), accounts, activity: await readActivity(500)
    });
  }

  /* email */
  if (parts[0] === 'email' && method === 'POST') {
    const u = requireAuth();
    /* One account should not be able to use this server as a mail relay. */
    if (!rateLimit('email:' + u.id, 30, 60 * 60 * 1000)) {
      return sendJSON(res, 429, { error: 'Too many emails from this account. Try again later.' });
    }
    const body = await readBody(req, CONFIG.maxBodyMB * 1e6);
    const to = String(body.to || u.email).trim();
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(to)) return sendJSON(res, 400, { error: 'A valid recipient address is required.' });
    if (!body.base64 || !body.filename) return sendJSON(res, 400, { error: 'An attachment is required.' });
    const res2 = await sendMail({
      to,
      from: (CONFIG.smtp && CONFIG.smtp.from) || 'no-reply@travel-itinerary-builder.local',
      subject: body.subject || 'Your travel itinerary',
      text: body.text || '',
      filename: String(body.filename).replace(/[^\w.\-]+/g, '_'),
      contentType: body.contentType || 'application/octet-stream',
      base64: String(body.base64)
    });
    log('email', to, res2.via);
    return sendJSON(res, 200, res2);
  }

  return sendJSON(res, 404, { error: 'Unknown API route' });
}

/* ------------------------------------------------------------------- static */
async function serveStatic(req, res, url) {
  let rel;
  try { rel = decodeURIComponent(url.pathname); }
  catch (e) { return send(res, 400, 'Bad request'); }
  if (rel === '/' || rel === '') rel = '/index.html';
  const filePath = path.normalize(path.join(CONFIG.appDir, rel));
  /* Containment is checked by relative path, not by prefix: a plain
     startsWith() also accepts a sibling directory whose name merely begins
     with the app dir (APP_DIR=/app/app would serve /app/app-notes/...).
     %2e%2e segments survive the URL parser, so this is reachable. */
  const within = path.relative(CONFIG.appDir, filePath);
  if (within.startsWith('..') || path.isAbsolute(within)) return send(res, 403, 'Forbidden');
  let stat = null;
  try { stat = await fsp.stat(filePath); } catch (e) { stat = null; }
  if (!stat || stat.isDirectory()) {
    // SPA fallback for hash routes / deep links
    const index = path.join(CONFIG.appDir, 'index.html');
    try {
      const body = await fsp.readFile(index);
      return send(res, 200, body, { 'Content-Type': MIME['.html'] });
    } catch (e) {
      return send(res, 404, 'Not found — is the app in ' + CONFIG.appDir + '?');
    }
  }
  const ext = path.extname(filePath).toLowerCase();
  const headers = { 'Content-Type': MIME[ext] || 'application/octet-stream' };
  if (ext === '.html' || ext === '.webmanifest' || ext === 'sw.js') headers['Cache-Control'] = 'no-cache';
  else headers['Cache-Control'] = 'public, max-age=86400';
  if (ext === '.js' && path.basename(filePath) === 'sw.js') headers['Service-Worker-Allowed'] = '/';
  const body = await fsp.readFile(filePath);
  send(res, 200, body, headers);
}

/* --------------------------------------------------------------------- main */
const server = http.createServer(async (req, res) => {
  cors(req, res);
  if (req.method === 'OPTIONS') { res.writeHead(204); return res.end(); }
  const url = new URL(req.url, 'http://' + (req.headers.host || 'localhost'));
  try {
    if (url.pathname === '/api' || url.pathname.startsWith('/api/')) {
      await handleApi(req, res, url);
    } else {
      await serveStatic(req, res, url);
    }
  } catch (e) {
    const status = e.status || 500;
    if (status >= 500) log('ERROR', req.method, url.pathname, e.stack || e.message);
    if (!res.headersSent) sendJSON(res, status, { error: e.message || 'Server error' });
    else res.end();
  }
});

(async () => {
  await ensureDirs();
  await loadSecret();
  server.listen(CONFIG.port, CONFIG.host, () => {
    log('Travel Itinerary Builder server v3.0.0');
    log('  listening on ' + CONFIG.host + ':' + CONFIG.port);
    log('  app:    http://localhost:' + CONFIG.port + '/');
    log('  api:    http://localhost:' + CONFIG.port + '/api/health');
    log('  data:   ' + DATA);
    log('  app dir:' + CONFIG.appDir);
    log('  email:  ' + (CONFIG.smtp && CONFIG.smtp.host ? 'SMTP ' + CONFIG.smtp.host : 'outbox (no SMTP configured)'));
  });
})();

process.on('SIGINT', () => { log('shutting down'); server.close(() => process.exit(0)); });
process.on('SIGTERM', () => { log('shutting down'); server.close(() => process.exit(0)); });
