/* =====================================================================
   IO engine — ZIP read/write, checksums, AES-GCM encryption,
   JSON / XML / YAML / CSV / ICS serializers, report model, HTML & PDF.
   No external libraries: CompressionStream + WebCrypto only.
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  const IO = (APP.IO = {});
  const enc = new TextEncoder();
  const dec = new TextDecoder('utf-8');
  const B = function (x) {
    if (x instanceof Uint8Array) return x;
    if (x instanceof ArrayBuffer) return new Uint8Array(x);
    return enc.encode(String(x == null ? '' : x));
  };
  IO.bytes = B;
  IO.text = function (u8) { return dec.decode(u8); };

  /* --------------------------------------------------------------- CRC-32 */
  const CRC = (function () {
    const t = new Uint32Array(256);
    for (let n = 0; n < 256; n++) {
      let c = n;
      for (let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1;
      t[n] = c >>> 0;
    }
    return t;
  })();
  function crc32(u8) {
    let c = 0xFFFFFFFF;
    for (let i = 0; i < u8.length; i++) c = CRC[(c ^ u8[i]) & 0xFF] ^ (c >>> 8);
    return (c ^ 0xFFFFFFFF) >>> 0;
  }
  IO.crc32 = crc32;

  /* ----------------------------------------------------------- compression */
  async function deflateRaw(u8) {
    if (typeof CompressionStream === 'undefined') return null;
    try {
      const cs = new CompressionStream('deflate-raw');
      const buf = await new Response(new Blob([u8]).stream().pipeThrough(cs)).arrayBuffer();
      return new Uint8Array(buf);
    } catch (e) { return null; }
  }
  async function inflateRaw(u8) {
    const ds = new DecompressionStream('deflate-raw');
    const buf = await new Response(new Blob([u8]).stream().pipeThrough(ds)).arrayBuffer();
    return new Uint8Array(buf);
  }

  /* ------------------------------------------------------------ ZIP writer */
  function dosTime(d) {
    return ((d.getHours() << 11) | (d.getMinutes() << 5) | (Math.floor(d.getSeconds() / 2))) & 0xFFFF;
  }
  function dosDate(d) {
    return (((d.getFullYear() - 1980) << 9) | ((d.getMonth() + 1) << 5) | d.getDate()) & 0xFFFF;
  }
  function concat(parts) {
    let len = 0;
    parts.forEach(function (p) { len += p.length; });
    const out = new Uint8Array(len);
    let off = 0;
    parts.forEach(function (p) { out.set(p, off); off += p.length; });
    return out;
  }
  IO.concat = concat;

  /**
   * files: [{name, data (string|Uint8Array), store?:bool}]
   * returns Uint8Array of a valid .zip
   */
  IO.zipWrite = async function (files) {
    const now = new Date();
    const t = dosTime(now), d = dosDate(now);
    const locals = [], centrals = [];
    let offset = 0;
    for (const f of files) {
      const nameBytes = enc.encode(f.name);
      const raw = B(f.data);
      let method = 0, payload = raw;
      if (!f.store) {
        const comp = await deflateRaw(raw);
        if (comp && comp.length < raw.length) { method = 8; payload = comp; }
      }
      const crc = crc32(raw);
      const lh = new Uint8Array(30 + nameBytes.length);
      const lv = new DataView(lh.buffer);
      lv.setUint32(0, 0x04034b50, true);
      lv.setUint16(4, 20, true);
      lv.setUint16(6, 0x0800, true);          // UTF-8 names
      lv.setUint16(8, method, true);
      lv.setUint16(10, t, true);
      lv.setUint16(12, d, true);
      lv.setUint32(14, crc, true);
      lv.setUint32(18, payload.length, true);
      lv.setUint32(22, raw.length, true);
      lv.setUint16(26, nameBytes.length, true);
      lv.setUint16(28, 0, true);
      lh.set(nameBytes, 30);
      locals.push(lh, payload);

      const ch = new Uint8Array(46 + nameBytes.length);
      const cv = new DataView(ch.buffer);
      cv.setUint32(0, 0x02014b50, true);
      cv.setUint16(4, 20, true);
      cv.setUint16(6, 20, true);
      cv.setUint16(8, 0x0800, true);
      cv.setUint16(10, method, true);
      cv.setUint16(12, t, true);
      cv.setUint16(14, d, true);
      cv.setUint32(16, crc, true);
      cv.setUint32(20, payload.length, true);
      cv.setUint32(24, raw.length, true);
      cv.setUint16(28, nameBytes.length, true);
      cv.setUint16(30, 0, true);
      cv.setUint16(32, 0, true);
      cv.setUint16(34, 0, true);
      cv.setUint16(36, 0, true);
      cv.setUint32(38, 0, true);
      cv.setUint32(42, offset, true);
      ch.set(nameBytes, 46);
      centrals.push(ch);
      offset += lh.length + payload.length;
    }
    const central = concat(centrals);
    const eocd = new Uint8Array(22);
    const ev = new DataView(eocd.buffer);
    ev.setUint32(0, 0x06054b50, true);
    ev.setUint16(8, files.length, true);
    ev.setUint16(10, files.length, true);
    ev.setUint32(12, central.length, true);
    ev.setUint32(16, offset, true);
    return concat(locals.concat([central, eocd]));
  };

  /* ------------------------------------------------------------ ZIP reader */
  IO.zipRead = async function (input) {
    const u8 = B(input);
    const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
    // find end-of-central-directory
    let eocd = -1;
    for (let i = u8.length - 22; i >= Math.max(0, u8.length - 66000); i--) {
      if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    }
    if (eocd < 0) throw new Error('This file is not a valid ZIP archive.');
    const count = dv.getUint16(eocd + 10, true);
    const cdOffset = dv.getUint32(eocd + 16, true);
    const out = [];
    let p = cdOffset;
    for (let i = 0; i < count; i++) {
      if (dv.getUint32(p, true) !== 0x02014b50) break;
      const method = dv.getUint16(p + 10, true);
      const compSize = dv.getUint32(p + 20, true);
      const nameLen = dv.getUint16(p + 28, true);
      const extraLen = dv.getUint16(p + 30, true);
      const commentLen = dv.getUint16(p + 32, true);
      const localOffset = dv.getUint32(p + 42, true);
      const name = dec.decode(u8.subarray(p + 46, p + 46 + nameLen));
      const lNameLen = dv.getUint16(localOffset + 26, true);
      const lExtraLen = dv.getUint16(localOffset + 28, true);
      const dataStart = localOffset + 30 + lNameLen + lExtraLen;
      const raw = u8.subarray(dataStart, dataStart + compSize);
      let data;
      if (method === 0) data = raw.slice();
      else if (method === 8) data = await inflateRaw(raw);
      else throw new Error('Unsupported ZIP compression method ' + method + ' in ' + name);
      if (!name.endsWith('/')) out.push({ name: name, data: data });
      p += 46 + nameLen + extraLen + commentLen;
    }
    return out;
  };

  /* --------------------------------------------------------------- crypto */
  function hex(buf) {
    return Array.prototype.map.call(new Uint8Array(buf), function (b) { return b.toString(16).padStart(2, '0'); }).join('');
  }
  IO.sha256 = async function (data) {
    if (!window.crypto || !crypto.subtle) return 'unavailable';
    const digest = await crypto.subtle.digest('SHA-256', B(data));
    return hex(digest);
  };
  const KDF_ITERATIONS = 210000;
  async function deriveKey(password, salt, iterations) {
    const base = await crypto.subtle.importKey('raw', enc.encode(password), 'PBKDF2', false, ['deriveKey']);
    return crypto.subtle.deriveKey(
      { name: 'PBKDF2', salt: salt, iterations: iterations, hash: 'SHA-256' },
      base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']
    );
  }
  IO.encrypt = async function (data, password) {
    if (!crypto.subtle) throw new Error('This browser cannot encrypt files (Web Crypto unavailable).');
    const salt = crypto.getRandomValues(new Uint8Array(16));
    const iv = crypto.getRandomValues(new Uint8Array(12));
    const key = await deriveKey(password, salt, KDF_ITERATIONS);
    const cipher = await crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv }, key, B(data));
    return {
      data: new Uint8Array(cipher),
      meta: { algo: 'AES-256-GCM', kdf: 'PBKDF2-HMAC-SHA256', iterations: KDF_ITERATIONS, salt: hex(salt), iv: hex(iv) }
    };
  };
  IO.decrypt = async function (cipherBytes, password, meta) {
    if (!crypto.subtle) throw new Error('This browser cannot decrypt files (Web Crypto unavailable).');
    const salt = new Uint8Array(meta.salt.match(/.{2}/g).map(function (h) { return parseInt(h, 16); }));
    const iv = new Uint8Array(meta.iv.match(/.{2}/g).map(function (h) { return parseInt(h, 16); }));
    const key = await deriveKey(password, salt, meta.iterations || KDF_ITERATIONS);
    const plain = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: iv }, key, B(cipherBytes));
    return new Uint8Array(plain);
  };

  /* ------------------------------------------------------------ JSON / XML */
  IO.toJSON = function (sel, opts) {
    opts = opts || {};
    const payload = {
      app: 'Travel Itinerary Builder',
      app_version: APP.version,
      schema_version: APP.SCHEMA,
      format: 'tib-json',
      exported_at: new Date().toISOString(),
      scope: opts.scope || 'selection',
      modules: sel.modules,
      counts: IO.counts(sel),
      trips: sel.trips
    };
    return JSON.stringify(payload, null, 2);
  };
  IO.counts = function (sel) {
    const c = { trips: sel.trips.length, days: 0, activities: 0, travellers: 0, expenses: 0, shopping: 0, packing: 0, transport: 0, stays: 0, meals: 0, documents: 0, notes: 0, photos: 0 };
    sel.trips.forEach(function (t) {
      c.days += (t.days || []).length;
      (t.days || []).forEach(function (d) { c.activities += (d.activities || []).length; });
      c.travellers += (t.travellers || []).length;
      c.expenses += (t.expenses || []).length;
      c.shopping += (t.shopping || []).length;
      c.packing += (t.packing || []).length;
      c.transport += (t.transport || []).length;
      c.stays += (t.stays || []).length;
      c.meals += (t.meals || []).length;
      c.documents += (t.documents || []).length;
      c.notes += (t.notesList || []).length;
      c.photos += (t.gallery || []).length;
    });
    return c;
  };

  function xmlEsc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;' }[c];
    });
  }
  // collection element -> singular item element, so the XML is unambiguous
  const XML_COLLECTIONS = {
    trips: 'trip', days: 'day', activities: 'activity', travellers: 'traveller', destinations: 'destination',
    meals: 'meal', expenses: 'expense', shopping: 'shoppingItem', transport: 'transportLeg', stays: 'stay',
    documents: 'document', packing: 'packingItem', notesList: 'note', gallery: 'photo', dishes: 'dish',
    attachments: 'attachment', assigned: 'travellerId', sharedWith: 'travellerId', modules: 'module'
  };
  function xmlNode(name, value, indent) {
    const pad = new Array(indent + 1).join('  ');
    if (value == null) return pad + '<' + name + '/>\n';
    if (Array.isArray(value)) {
      if (!value.length) return pad + '<' + name + '/>\n';
      const singular = XML_COLLECTIONS[name];
      if (singular) {
        return pad + '<' + name + '>\n' +
          value.map(function (v) { return xmlNode(singular, v, indent + 1); }).join('') +
          pad + '</' + name + '>\n';
      }
      return value.map(function (v) { return xmlNode(name, v, indent); }).join('');
    }
    if (typeof value === 'object') {
      const inner = Object.keys(value).map(function (k) { return xmlNode(k, value[k], indent + 1); }).join('');
      return pad + '<' + name + '>\n' + inner + pad + '</' + name + '>\n';
    }
    if (typeof value === 'boolean' || typeof value === 'number') {
      return pad + '<' + name + '>' + String(value) + '</' + name + '>\n';
    }
    return pad + '<' + name + '>' + xmlEsc(value) + '</' + name + '>\n';
  }
  IO.toXML = function (sel, opts) {
    const root = {
      '@schema_version': String(APP.SCHEMA),
      '@app_version': APP.version,
      exported_at: new Date().toISOString(),
      modules: sel.modules,
      trips: { trip: sel.trips }
    };
    const body = Object.keys(root).filter(function (k) { return k.charAt(0) !== '@'; })
      .map(function (k) { return xmlNode(k, root[k], 1); }).join('');
    return '<?xml version="1.0" encoding="UTF-8"?>\n' +
      '<travelItinerary schema_version="' + APP.SCHEMA + '" app_version="' + APP.version + '">\n' + body + '</travelItinerary>\n';
  };

  /* ------------------------------------------------------------------ YAML */
  function yamlScalar(v) {
    if (v == null) return 'null';
    if (typeof v === 'number' || typeof v === 'boolean') return String(v);
    const s = String(v);
    if (s === '') return '""';
    if (/^[A-Za-z0-9_][A-Za-z0-9 _.,:/-]*$/.test(s) && !/^(true|false|null|yes|no|on|off)$/i.test(s) && !/^\d/.test(s)) return s;
    return JSON.stringify(s);
  }
  function yamlBlock(value, indent) {
    const pad = new Array(indent + 1).join('  ');
    if (Array.isArray(value)) {
      if (!value.length) return pad + '[]\n';
      return value.map(function (v) {
        if (v && typeof v === 'object') {
          const inner = yamlBlock(v, indent + 1);
          return pad + '- ' + inner.replace(new RegExp('^' + pad.replace(/ /g, '\\s') + '  '), '');
        }
        return pad + '- ' + yamlScalar(v) + '\n';
      }).join('');
    }
    if (value && typeof value === 'object') {
      const keys = Object.keys(value);
      if (!keys.length) return pad + '{}\n';
      return keys.map(function (k) {
        const v = value[k];
        if (v && typeof v === 'object') {
          const empty = Array.isArray(v) ? !v.length : !Object.keys(v).length;
          return pad + k + ':' + (empty ? (Array.isArray(v) ? ' []' : ' {}') + '\n' : '\n' + yamlBlock(v, indent + 1));
        }
        return pad + k + ': ' + yamlScalar(v) + '\n';
      }).join('');
    }
    return pad + yamlScalar(value) + '\n';
  }
  IO.toYAML = function (sel) {
    const payload = {
      app: 'Travel Itinerary Builder',
      app_version: APP.version,
      schema_version: APP.SCHEMA,
      format: 'tib-yaml',
      exported_at: new Date().toISOString(),
      modules: sel.modules,
      counts: IO.counts(sel),
      trips: sel.trips
    };
    return '# Travel Itinerary Builder export\n' + yamlBlock(payload, 0);
  };

  /* ------------------------------------------------------------------- CSV */
  function csvCell(c) {
    const s = c == null ? '' : String(c);
    return /[",\n\r]/.test(s) ? '"' + s.replace(/"/g, '""') + '"' : s;
  }
  IO.csv = function (rows) {
    return rows.map(function (r) { return r.map(csvCell).join(','); }).join('\r\n');
  };

  IO.csvRows = function (sel) {
    const rows = [['Section', 'Trip', 'Date', 'Time', 'Title', 'Category', 'Location', 'Amount', 'Currency', 'Status', 'Notes']];
    sel.trips.forEach(function (t) {
      const cur = t.currency;
      (t.days || []).forEach(function (d) {
        (d.activities || []).forEach(function (a) {
          rows.push(['Itinerary', t.title, a.startDate || d.date, a.startTime || '', a.title,
            APP.catMeta(a.category).l, a.location || '', U.num(a.actCost || a.estCost), a.currency || cur,
            a.done ? 'Completed' : (a.paymentStatus || 'Planned'), a.notes || a.description || '']);
        });
      });
      (t.travellers || []).forEach(function (p) {
        rows.push(['Travellers', t.title, '', '', p.name, p.type || '', p.phone || '', U.num(p.contribution), cur, p.role || '', p.notes || '']);
      });
      (t.expenses || []).forEach(function (e) {
        rows.push(['Expenses', t.title, e.date || '', e.time || '', e.title, e.category || '',
          APP.travName(t, e.paidBy), U.num(e.amount), e.currency || cur, e.method || '', e.notes || '']);
      });
      (t.transport || []).forEach(function (x) {
        rows.push(['Transport', t.title, x.depDate || '', x.depTime || '', (x.from || '') + ' → ' + (x.to || ''),
          x.type || '', x.ref || '', U.num(x.actFare || x.estFare), cur, x.seat || '', x.notes || '']);
      });
      (t.stays || []).forEach(function (s) {
        rows.push(['Accommodation', t.title, s.inDate || '', s.inTime || '', s.name, s.roomType || '',
          s.address || '', U.num(s.actPrice || s.estPrice), cur, s.payStatus || '', s.instructions || '']);
      });
      (t.meals || []).forEach(function (m) {
        rows.push(['Food', t.title, m.date || '', m.time || '', m.place || '', APP.mealMeta(m.meal).l,
          m.location || '', U.num(m.actCost || m.estCost), cur, m.done ? 'Done' : (m.reservation || 'Planned'), m.instructions || '']);
      });
      (t.shopping || []).forEach(function (x) {
        rows.push(['Shopping', t.title, x.date || '', '', x.name, x.shop || '', x.buyer || '',
          U.num(x.actPrice || x.estPrice) * (U.num(x.qty) || 1), cur, x.status || '', x.description || '']);
      });
      (t.packing || []).forEach(function (x) {
        rows.push(['Packing', t.title, '', '', x.name, x.category || '', '', U.num(x.qty) || 1, '', x.packed ? 'Packed' : 'Not packed', x.notes || '']);
      });
      (t.notesList || []).forEach(function (n) {
        rows.push(['Notes', t.title, n.date || '', n.time || '', n.title, n.type || '', '', '', '', n.reminder ? 'Reminder' : '', n.body || '']);
      });
      (t.documents || []).forEach(function (d) {
        rows.push(['Documents', t.title, d.date || '', '', d.name, d.category || '', d.booking || '', '', '', Math.round((d.size || 0) / 1024) + ' KB', d.notes || '']);
      });
    });
    return rows;
  };
  IO.toCSV = function (sel) { return IO.csv(IO.csvRows(sel)); };

  /* ------------------------------------------------------------------- ICS */
  function icsDateTime(date, time) {
    const d = (date || U.todayISO()).replace(/-/g, '');
    const t = (time || '09:00').replace(':', '') + '00';
    return d + 'T' + t;
  }
  IO.toICS = function (sel) {
    const stamp = new Date().toISOString().replace(/[-:]/g, '').replace(/\.\d{3}/, '');
    const lines = [
      'BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Travel Itinerary Builder//EN',
      'CALSCALE:GREGORIAN', 'METHOD:PUBLISH'
    ];
    function event(e) {
      const uid = (e.uid || U.uid('evt')) + '@travel-itinerary-builder';
      lines.push('BEGIN:VEVENT');
      lines.push('UID:' + uid);
      lines.push('DTSTAMP:' + stamp);
      if (e.allDay) {
        lines.push('DTSTART;VALUE=DATE:' + (e.date || '').replace(/-/g, ''));
        lines.push('DTEND;VALUE=DATE:' + U.addDays(e.date, 1).replace(/-/g, ''));
      } else {
        lines.push('DTSTART:' + icsDateTime(e.date, e.time));
        lines.push('DTEND:' + icsDateTime(e.endDate || e.date, e.endTime || addHour(e.time)));
      }
      lines.push('SUMMARY:' + U.escapeICS(e.title));
      if (e.location) lines.push('LOCATION:' + U.escapeICS(e.location));
      if (e.description) lines.push('DESCRIPTION:' + U.escapeICS(e.description));
      lines.push('END:VEVENT');
    }
    function addHour(t) {
      const m = /^(\d{1,2}):(\d{2})/.exec(t || '09:00');
      if (!m) return '10:00';
      return String(Math.min(23, +m[1] + 1)).padStart(2, '0') + ':' + m[2];
    }
    sel.trips.forEach(function (t) {
      const tag = ' [' + t.title + ']';
      (t.days || []).forEach(function (d) {
        (d.activities || []).forEach(function (a) {
          event({
            uid: a.id, date: a.startDate || d.date, time: a.startTime || '09:00',
            endDate: a.endDate || a.startDate || d.date, endTime: a.endTime || addHour(a.startTime),
            title: a.title + tag, location: [a.location, a.address].filter(Boolean).join(', '),
            description: [a.description, a.booking ? 'Booking: ' + a.booking : '', a.notes].filter(Boolean).join('\n')
          });
        });
      });
      (t.transport || []).forEach(function (x) {
        event({
          uid: x.id, date: x.depDate, time: x.depTime || '09:00', endDate: x.arrDate || x.depDate,
          endTime: x.arrTime || addHour(x.depTime), title: (x.type || 'Transport') + ': ' + (x.from || '') + ' → ' + (x.to || '') + tag,
          location: x.from, description: [x.ref ? 'Ref ' + x.ref : '', x.seat ? 'Seat ' + x.seat : '', x.notes].filter(Boolean).join('\n')
        });
      });
      (t.stays || []).forEach(function (s) {
        event({ uid: s.id + '-in', date: s.inDate, time: s.inTime || '14:00', title: 'Check-in: ' + s.name + tag, location: s.address, description: s.ref ? 'Ref ' + s.ref : '' });
        event({ uid: s.id + '-out', date: s.outDate, time: s.outTime || '11:00', title: 'Check-out: ' + s.name + tag, location: s.address });
      });
      (t.meals || []).forEach(function (m) {
        event({ uid: m.id, date: m.date, time: m.time || '13:00', title: APP.mealMeta(m.meal).l + ': ' + (m.place || '') + tag, location: m.address || m.location, description: m.reservation });
      });
      (t.notesList || []).forEach(function (n) {
        if (n.reminder && n.date) event({ uid: n.id, date: n.date, time: n.time || '09:00', title: 'Reminder: ' + n.title + tag, description: n.body });
      });
      event({ uid: t.id + '-start', date: t.departDate, time: t.departTime || '09:00', title: 'Trip starts' + tag, location: t.fromLocation, description: U.rangeLabel(t.departDate, t.returnDate) });
      event({ uid: t.id + '-end', date: t.returnDate, time: t.returnTime || '18:00', title: 'Trip ends' + tag });
    });
    lines.push('END:VCALENDAR');
    // RFC 5545 folding at 75 octets
    return lines.map(function (l) {
      if (l.length <= 75) return l;
      const out = [];
      let rest = l;
      while (rest.length > 75) {
        out.push(rest.slice(0, 75));
        rest = ' ' + rest.slice(75);
      }
      out.push(rest);
      return out.join('\r\n');
    }).join('\r\n') + '\r\n';
  };

  /* ---------------------------------------------------------- report model */
  function money(n, cur) { return U.money(n, cur); }
  IO.reportModel = function (sel, opts) {
    opts = opts || {};
    const inc = opts.include || {};
    const detail = opts.layout === 'detailed' ? 'detailed' : 'compact';
    const trips = sel.trips;
    const single = trips.length === 1 ? trips[0] : null;
    const model = {
      title: single ? single.title : 'Travel itineraries',
      subtitle: single
        ? U.rangeLabel(single.departDate, single.returnDate) + ' · ' + APP.duration(single) + ' days · ' +
          [single.city, single.region, single.country].filter(Boolean).join(', ')
        : trips.length + ' trips · generated ' + new Date().toLocaleDateString('en-IN'),
      cover: opts.cover && single ? single.cover : '',
      meta: [],
      sections: [],
      footer: 'Travel Itinerary Builder v' + APP.version,
      generatedAt: new Date()
    };
    if (opts.headerText) model.header = opts.headerText;
    if (opts.footerText) model.footer = opts.footerText;

    trips.forEach(function (t) {
      if (!single) {
        model.sections.push({
          heading: t.title,
          paragraphs: [U.rangeLabel(t.departDate, t.returnDate) + ' · ' + APP.duration(t) + ' days · ' +
            [t.city, t.region, t.country].filter(Boolean).join(', ') + ' · ' + t.currency],
          tables: []
        });
      }
      if (opts.cover && !single) {
        // multiple trips: no cover image per section in compact mode
      }
      model.sections.push({
        heading: (single ? 'Trip overview' : 'Overview'),
        paragraphs: [t.description].filter(Boolean),
        kv: [
          ['Departure', (t.fromLocation || '—') + ' · ' + U.fmtDate(t.departDate) + (t.departTime ? ' ' + U.fmtTime(t.departTime) : '')],
          ['Return', U.fmtDate(t.returnDate) + (t.returnTime ? ' ' + U.fmtTime(t.returnTime) : '')],
          ['Category', t.category || '—'],
          ['Status', APP.statusMeta(APP.tripStatus(t)).l],
          ['Currency', t.currency],
          ['Budget', money(t.budget, t.currency)],
          ['Actual spending', money(APP.spent(t), t.currency)],
          ['Remaining', money(U.num(t.budget) - APP.spent(t), t.currency)]
        ]
      });
      if (inc.travellers !== false && (t.travellers || []).length) {
        model.sections.push({
          heading: 'Travellers',
          tables: [{
            head: ['Name', 'Type', 'Role', 'Contact', 'Contribution'],
            rows: t.travellers.map(function (p) {
              return [p.name, p.type || '', p.role || '', p.phone || p.email || '', U.num(p.contribution) ? money(p.contribution, t.currency) : '—'];
            })
          }]
        });
      }
      if (inc.transport !== false && (t.transport || []).length) {
        model.sections.push({
          heading: 'Transport',
          tables: [{
            head: ['Date', 'Type', 'Route', 'Reference', 'Fare'],
            rows: t.transport.map(function (x) {
              return [U.fmtShort(x.depDate) + (x.depTime ? ' ' + U.fmtTime(x.depTime) : ''), x.type || '',
                (x.from || '') + ' → ' + (x.to || ''), [x.ref, x.seat].filter(Boolean).join(' · '),
                U.num(x.actFare || x.estFare) ? money(x.actFare || x.estFare, t.currency) : '—'];
            })
          }]
        });
      }
      if (inc.stays !== false && (t.stays || []).length) {
        model.sections.push({
          heading: 'Accommodation',
          tables: [{
            head: ['Stay', 'Check-in', 'Check-out', 'Room', 'Price'],
            rows: t.stays.map(function (s) {
              return [s.name + (s.address ? ' — ' + s.address : ''),
                U.fmtShort(s.inDate) + (s.inTime ? ' ' + U.fmtTime(s.inTime) : ''),
                U.fmtShort(s.outDate) + (s.outTime ? ' ' + U.fmtTime(s.outTime) : ''),
                (s.roomType || '') + (s.rooms ? ' × ' + s.rooms : ''),
                U.num(s.actPrice || s.estPrice) ? money(s.actPrice || s.estPrice, t.currency) : '—'];
            })
          }]
        });
      }
      if (inc.itinerary !== false) {
        (t.days || []).forEach(function (d, i) {
          const acts = (d.activities || []);
          const meals = (t.meals || []).filter(function (m) { return m.date === d.date; });
          const sec = {
            heading: 'Day ' + (i + 1) + ' · ' + U.fmtDate(d.date) + (d.title ? ' — ' + d.title : ''),
            paragraphs: [d.location ? 'Location: ' + d.location : '', d.notes || ''].filter(Boolean),
            tables: []
          };
          if (acts.length) {
            sec.tables.push({
              head: ['Time', 'Activity', 'Category', 'Location', 'Cost'],
              rows: acts.map(function (a) {
                const time = (a.startTime ? U.fmtTime(a.startTime) : '—') + (a.endTime ? '–' + U.fmtTime(a.endTime) : '');
                return [time, a.title + (detail !== 'compact' && a.booking ? ' (Booking ' + a.booking + ')' : ''),
                  APP.catMeta(a.category).l, a.location || '',
                  U.num(a.actCost || a.estCost) ? money(a.actCost || a.estCost, a.currency || t.currency) : ''];
              })
            });
          }
          if (meals.length && inc.meals !== false) {
            sec.paragraphs.push('Meals: ' + meals.map(function (m) {
              return APP.mealMeta(m.meal).l + ' — ' + (m.place || '') + (m.time ? ' (' + U.fmtTime(m.time) + ')' : '');
            }).join(' · '));
          }
          model.sections.push(sec);
        });
      }
      if (inc.expenses !== false && (t.expenses || []).length) {
        const byCat = APP.byCategory(t);
        model.sections.push({
          heading: 'Expenses',
          tables: [
            {
              head: ['Date', 'Expense', 'Category', 'Paid by', 'Amount'],
              rows: t.expenses.map(function (e) {
                return [e.date ? U.fmtShort(e.date) : '', e.title, e.category || '', APP.travName(t, e.paidBy), money(e.amount, e.currency || t.currency)];
              })
            },
            {
              head: ['Category', 'Spent'],
              rows: Object.keys(byCat).sort(function (a, b) { return byCat[b] - byCat[a]; })
                .map(function (k) { return [k, money(byCat[k], t.currency)]; })
            }
          ]
        });
      }
      if (inc.shopping !== false && (t.shopping || []).length) {
        model.sections.push({
          heading: 'Shopping checklist',
          tables: [{
            head: ['Item', 'Shop', 'Status', 'Price'],
            rows: t.shopping.map(function (x) {
              return [x.name + (U.num(x.qty) > 1 ? ' ×' + x.qty : ''), x.shop || '', x.status || '',
                U.num(x.actPrice || x.estPrice) ? money(U.num(x.actPrice || x.estPrice) * (U.num(x.qty) || 1), t.currency) : ''];
            })
          }]
        });
      }
      if (inc.packing !== false && (t.packing || []).length) {
        model.sections.push({
          heading: 'Packing checklist',
          paragraphs: [t.packing.map(function (x) { return (x.packed ? '☑ ' : '☐ ') + x.name + (U.num(x.qty) > 1 ? ' ×' + x.qty : ''); }).join('   ')]
        });
      }
      if (inc.notes !== false && (t.notesList || []).length) {
        model.sections.push({
          heading: 'Notes & reminders',
          paragraphs: t.notesList.map(function (n) {
            return (n.title || '') + (n.date ? ' (' + U.fmtDate(n.date) + (n.time ? ' ' + U.fmtTime(n.time) : '') + ')' : '') + ': ' + (n.body || '');
          })
        });
      }
      if (t.notes) {
        model.sections.push({ heading: 'Trip notes', paragraphs: [t.notes] });
      }
    });
    return model;
  };

  /* --------------------------------------------------------- HTML report */
  IO.reportHTML = function (model, opts) {
    opts = opts || {};
    const size = opts.pageSize === 'Letter' ? 'Letter' : 'A4';
    const landscape = opts.orientation === 'landscape';
    const esc = U.esc;
    const body = model.sections.map(function (s) {
      let html = '<section><h2>' + esc(s.heading) + '</h2>';
      (s.paragraphs || []).forEach(function (p) { if (p) html += '<p>' + esc(p) + '</p>'; });
      if (s.kv) {
        html += '<table class="kv"><tbody>' + s.kv.map(function (r) {
          return '<tr><th>' + esc(r[0]) + '</th><td>' + esc(r[1]) + '</td></tr>';
        }).join('') + '</tbody></table>';
      }
      (s.tables || []).forEach(function (tb) {
        html += '<table class="data"><thead><tr>' + tb.head.map(function (h) { return '<th>' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' +
          tb.rows.map(function (r) {
            return '<tr>' + r.map(function (c, i) {
              return '<td' + (i === r.length - 1 && /^[₹$€£]|^\w{3} /.test(String(c)) ? ' class="num"' : '') + '>' + esc(c) + '</td>';
            }).join('') + '</tr>';
          }).join('') + '</tbody></table>';
      });
      return html + '</section>';
    }).join('');
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + esc(model.title) + '</title><style>' +
      '@page{size:' + size + (landscape ? ' landscape' : '') + ';margin:14mm}' +
      'body{font-family:Georgia,"Times New Roman",serif;color:#152232;margin:0;padding:24px 28px;line-height:1.45;font-size:11.5pt}' +
      'h1{font-size:24pt;margin:0 0 4px;color:#0f4a7a}h2{font-size:13pt;margin:20px 0 6px;color:#0f4a7a;border-bottom:1.5px solid #0f6fb8;padding-bottom:3px}' +
      '.sub{color:#5a6c7e;font-size:10.5pt;margin-bottom:10px}.cover{width:100%;max-height:200px;object-fit:cover;border-radius:6px;margin-bottom:12px}' +
      'table{width:100%;border-collapse:collapse;margin:6px 0 10px;font-size:10pt}th,td{border-bottom:1px solid #dbe4ee;padding:4px 6px;text-align:left;vertical-align:top}' +
      'thead th{background:#f0f6fb;font-size:8.6pt;text-transform:uppercase;letter-spacing:.05em;color:#4a5c6e}' +
      'table.kv th{width:26%;font-weight:600;color:#4a5c6e}table.kv td{font-weight:500}.num{text-align:right;white-space:nowrap}' +
      'section{break-inside:avoid;page-break-inside:avoid}h1,h2{break-after:avoid}' +
      '.foot{margin-top:20px;border-top:1px solid #dbe4ee;padding-top:6px;font-size:8.6pt;color:#7b8a99}' +
      '@media print{body{padding:0}}' +
      '.credit{opacity:.75;font-size:11px}' +
      '</style></head><body>' +
      (model.header ? '<div class="foot" style="border:0;margin:0 0 8px">' + esc(model.header) + '</div>' : '') +
      (model.cover ? '<img class="cover" src="' + model.cover + '" alt="">' : '') +
      '<h1>' + esc(model.title) + '</h1><div class="sub">' + esc(model.subtitle) + '</div>' + body +
      '<div class="foot">' + esc(model.footer) + ' · generated ' + esc(model.generatedAt.toLocaleString('en-IN')) +
        (APP.creditText && APP.creditText() ? '<br><span class="credit">' + esc(APP.creditText()) + '</span>' : '') + '</div>' +
      '</body></html>';
  };

  /* ------------------------------------------------------------- PDF report */
  IO.reportPDF = function (model, opts) {
    opts = opts || {};
    const Ctor = window.jspdf && window.jspdf.jsPDF;
    if (!Ctor) throw new Error('PDF library not loaded (needs internet for the jsPDF CDN).');
    const size = opts.pageSize === 'Letter' ? 'letter' : 'a4';
    const orientation = opts.orientation === 'landscape' ? 'landscape' : 'portrait';
    const doc = new Ctor({ unit: 'mm', format: size, orientation: orientation });
    const pw = doc.internal.pageSize.getWidth();
    const ph = doc.internal.pageSize.getHeight();
    const M = 14;
    const CW = pw - M * 2;
    let y = M;
    let pageNo = 1;

    function newPage() { doc.addPage(); y = M; pageNo++; }
    function ensure(h) { if (y + h > ph - 16) newPage(); }
    function text(txt, size, bold, colour, gap, indent) {
      doc.setFontSize(size || 10);
      doc.setTextColor.apply(doc, colour || [25, 38, 52]);
      doc.setFont('helvetica', bold ? 'bold' : 'normal');
      const lines = doc.splitTextToSize(String(txt == null ? '' : txt), CW - (indent || 0));
      lines.forEach(function (l) {
        ensure(6);
        doc.text(l, M + (indent || 0), y);
        y += (size || 10) * 0.42;
      });
      y += gap == null ? 1.6 : gap;
    }
    function heading(txt) {
      ensure(14);
      y += 2;
      doc.setDrawColor(15, 111, 184); doc.setLineWidth(0.4);
      doc.line(M, y, pw - M, y);
      y += 5;
      text(txt.toUpperCase(), 10.5, true, [15, 74, 122], 2);
    }
    function table(tb) {
      const cols = tb.head.length;
      const widths = colWidths(tb, CW);
      ensure(10);
      // header
      doc.setFillColor(240, 246, 251);
      doc.rect(M, y - 4, CW, 7, 'F');
      doc.setFontSize(7.6); doc.setFont('helvetica', 'bold'); doc.setTextColor(74, 92, 110);
      let x = M;
      tb.head.forEach(function (h, i) {
        doc.text(String(h).toUpperCase(), x + 1.5, y);
        x += widths[i];
      });
      y += 5.5;
      doc.setFont('helvetica', 'normal'); doc.setTextColor(35, 48, 62);
      tb.rows.forEach(function (r) {
        const cellLines = r.map(function (c, i) {
          return doc.splitTextToSize(String(c == null ? '' : c), widths[i] - 3);
        });
        const h = Math.max.apply(null, cellLines.map(function (l) { return l.length; })) * 3.6 + 2.2;
        ensure(h + 2);
        let xx = M;
        cellLines.forEach(function (lines, i) {
          doc.setFontSize(8);
          lines.forEach(function (ln, li) { doc.text(ln, xx + 1.5, y + li * 3.6); });
          xx += widths[i];
        });
        y += h;
        doc.setDrawColor(226, 234, 243); doc.setLineWidth(0.2);
        doc.line(M, y - 1.2, pw - M, y - 1.2);
      });
      y += 3;
    }
    function colWidths(tb, total) {
      // first column narrower for time, last column narrow for money
      const n = tb.head.length;
      const weights = tb.head.map(function (h, i) {
        const l = String(h).toLowerCase();
        if (i === 0 && (l === 'time' || l === 'date')) return 1.1;
        if (l === 'cost' || l === 'amount' || l === 'price' || l === 'fare' || l === 'spent') return 1.1;
        if (l === 'category') return 1.2;
        if (l === 'status') return 1;
        return 1.8;
      });
      const sum = weights.reduce(function (a, b) { return a + b; }, 0);
      return weights.map(function (w) { return (w / sum) * total; });
    }

    // cover page
    if (opts.cover && model.cover) {
      try {
        doc.addImage(model.cover, 'JPEG', M, y, CW, 70, undefined, 'FAST');
        y += 76;
      } catch (e) {}
    }
    text(model.title, 20, true, [15, 45, 75], 1.2);
    text(model.subtitle, 9.5, false, [90, 105, 120], 3);

    model.sections.forEach(function (s) {
      heading(s.heading);
      (s.paragraphs || []).forEach(function (p) { if (p) text(p, 9.5, false, [45, 60, 75], 1.2); });
      if (s.kv) {
        s.kv.forEach(function (r) {
          ensure(5);
          doc.setFontSize(9); doc.setFont('helvetica', 'bold'); doc.setTextColor(74, 92, 110);
          doc.text(String(r[0]), M, y);
          doc.setFont('helvetica', 'normal'); doc.setTextColor(35, 48, 62);
          const lines = doc.splitTextToSize(String(r[1]), CW - 46);
          lines.forEach(function (ln, i) { doc.text(ln, M + 46, y + i * 3.8); });
          y += Math.max(5, lines.length * 3.8 + 1);
        });
        y += 1;
      }
      (s.tables || []).forEach(function (tb) { if (tb.rows.length) table(tb); });
    });

    if (opts.pageNumbers !== false) {
      const pages = doc.internal.getNumberOfPages();
      for (let p = 1; p <= pages; p++) {
        doc.setPage(p);
        doc.setFontSize(7.4); doc.setTextColor(130, 145, 160);
        doc.text((opts.footerText || model.footer) + ' · page ' + p + ' of ' + pages, M, ph - 8);
        if (opts.headerText) {
          doc.setTextColor(150, 162, 174);
          doc.text(String(opts.headerText), pw - M, 8, { align: 'right' });
        }
      }
    }
    return doc;
  };

  /* --------------------------------------------------------------- helpers */
  IO.download = function (data, filename, mime) {
    let blob;
    if (data instanceof Blob) blob = data;
    else if (data instanceof Uint8Array) blob = new Blob([data], { type: mime || 'application/octet-stream' });
    else blob = new Blob([String(data)], { type: mime || 'text/plain;charset=utf-8' });
    APP.prefs.lastExport = { name: filename, at: new Date().toISOString(), bytes: blob.size };
    APP.savePrefs();
    // Android app (WebView): blob: downloads are ignored there, so pass the bytes to the native layer
    if (window.TIBAndroid && window.TIBAndroid.saveFile) {
      const fr = new FileReader();
      fr.onload = function () {
        const b64 = String(fr.result || '').split(',')[1] || '';
        let res = 'failed';
        try { res = window.TIBAndroid.saveFile(filename, mime || 'application/octet-stream', b64); } catch (e) { res = e.message || 'failed'; }
        if (res === 'ok') APP.toast('Saved to Downloads: ' + filename, 'ok', 4500);
        else APP.toast('Could not save the file: ' + res, 'err', 6000);
      };
      fr.onerror = function () { APP.toast('Could not read the file for saving.', 'err'); };
      fr.readAsDataURL(blob);
      return;
    }
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = filename;
    document.body.appendChild(a); a.click();
    setTimeout(function () { URL.revokeObjectURL(url); a.remove(); }, 800);
    APP.prefs.lastExport = { name: filename, at: new Date().toISOString(), bytes: blob.size };
    APP.savePrefs();
  };
})();
