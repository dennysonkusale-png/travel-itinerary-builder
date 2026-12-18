/* =====================================================================
   Photos — many at a time, in the gallery and on activities
   ===================================================================== */
(function () {
  'use strict';
  const APP = window.APP, U = APP.U;
  APP.actions = APP.actions || {};

  const MAX_INPUT_MB = 25;        // per file, before resizing
  const MAX_DIM = 1600;           // stored size
  const THUMB_DIM = 420;          // grid size
  const QUALITY = 0.74;

  /* ------------------------------------------------------------- processing */
  function loadBitmap(file) {
    return new Promise(function (resolve, reject) {
      if (!file) return reject(new Error('No file'));
      const okTypes = ['image/jpeg', 'image/png', 'image/webp', 'image/gif', 'image/bmp', 'image/heic', 'image/heif'];
      if (file.type && okTypes.indexOf(file.type) === -1 && !/\.(jpe?g|png|webp|gif|bmp|heic|heif)$/i.test(file.name || '')) {
        return reject(new Error('Not a photo: ' + (file.name || file.type)));
      }
      if (file.size > MAX_INPUT_MB * 1024 * 1024) {
        return reject(new Error((file.name || 'That photo') + ' is larger than ' + MAX_INPUT_MB + ' MB.'));
      }
      const url = URL.createObjectURL(file);
      const img = new Image();
      img.onload = function () {
        URL.revokeObjectURL(url);
        resolve(img);
      };
      img.onerror = function () {
        URL.revokeObjectURL(url);
        reject(new Error('Could not read ' + (file.name || 'that photo') + ' (HEIC needs a phone that converts it first).'));
      };
      img.src = url;
    });
  }

  function drawScaled(img, maxDim, quality) {
    const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
    const w = Math.max(1, Math.round(img.width * scale));
    const h = Math.max(1, Math.round(img.height * scale));
    const cv = document.createElement('canvas');
    cv.width = w; cv.height = h;
    const ctx = cv.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, w, h);
    ctx.drawImage(img, 0, 0, w, h);
    return { data: cv.toDataURL('image/jpeg', quality), width: w, height: h };
  }

  /** One file → { src, thumb, width, height, bytes }. */
  APP.photoFromFile = async function (file) {
    const img = await loadBitmap(file);
    const big = drawScaled(img, MAX_DIM, QUALITY);
    const small = drawScaled(img, THUMB_DIM, 0.7);
    return {
      src: big.data,
      thumb: small.data,
      width: img.width,
      height: img.height,
      bytes: Math.round(big.data.length * 0.75),
      name: (file.name || '').slice(0, 80)
    };
  };

  APP.storageUsage = async function () {
    try {
      if (navigator.storage && navigator.storage.estimate) {
        const est = await navigator.storage.estimate();
        return { used: est.usage || 0, quota: est.quota || 0 };
      }
    } catch (e) { /* not supported */ }
    return null;
  };

  function fmtMB(bytes) {
    const mb = bytes / (1024 * 1024);
    return mb >= 1 ? mb.toFixed(1) + ' MB' : Math.max(1, Math.round(bytes / 1024)) + ' KB';
  }
  APP.fmtBytes = function (b) { return fmtMB(b || 0); };

  /**
   * Add many photos at once. Files are processed one by one so the page stays
   * responsive, progress is shown, and a storage failure stops cleanly with
   * everything that already succeeded kept.
   */
  APP.addPhotos = async function (files, opts) {
    opts = opts || {};
    const list = Array.prototype.slice.call(files || []);
    if (!list.length) return { added: [], failed: [] };
    const trip = opts.trip || APP.activeTrip();
    if (!trip) { APP.toast('Open a trip first.', 'err'); return { added: [], failed: [] }; }

    const bar = APP.photoProgress(list.length);
    const added = [];
    const failed = [];
    for (let i = 0; i < list.length; i++) {
      bar.update(i, list.length, list[i].name);
      try {
        const photo = await APP.photoFromFile(list[i]);
        const entry = Object.assign({
          id: U.uid('ph'),
          caption: '',
          date: U.todayISO(),
          dayId: opts.dayId || '',
          addedAt: new Date().toISOString()
        }, photo);
        if (opts.target === 'activity' && opts.holder) {
          opts.holder.photos = opts.holder.photos || [];
          opts.holder.photos.push(entry);
          if (!opts.holder.photo) opts.holder.photo = entry.src;      // first becomes the cover
        } else if (opts.target === 'day' && opts.holder) {
          opts.holder.photos = opts.holder.photos || [];
          opts.holder.photos.push(entry);
          if (!opts.holder.photo) opts.holder.photo = entry.src;
        } else {
          trip.gallery = trip.gallery || [];
          trip.gallery.push(entry);
        }
        added.push(entry);
      } catch (e) {
        failed.push({ name: list[i].name || 'photo', message: e.message });
      }
      bar.update(i + 1, list.length, list[i].name);
    }

    try {
      const ok = await APP.saveTrip(trip);
      if (ok === false) throw new Error('the trip could not be saved');
    } catch (e) {
      bar.done();
      APP.toast('Out of storage: ' + added.length + ' of ' + list.length + ' photos were kept. ' +
        'Export a ZIP backup, then delete older photos to free space.', 'err', 9000);
      APP.renderView();
      return { added: added, failed: failed, storageError: true };
    }
    bar.done();
    if (APP.renderView) APP.renderView();

    const parts = [];
    if (added.length) parts.push(added.length + ' photo' + (added.length === 1 ? '' : 's') + ' added');
    if (failed.length) parts.push(failed.length + ' skipped');
    if (parts.length) {
      APP.toast(parts.join(' · ') + (failed.length ? ' — ' + failed[0].message : ''), failed.length ? '' : 'ok', failed.length ? 7000 : 3000);
    }
    return { added: added, failed: failed };
  };

  /** Small progress panel that follows the upload. */
  APP.photoProgress = function (total) {
    let el = document.getElementById('photo-progress');
    if (!el) {
      el = document.createElement('div');
      el.id = 'photo-progress';
      el.className = 'photo-progress';
      el.innerHTML = '<div class="pp-bar"><span></span></div><div class="pp-text"></div>';
      document.body.appendChild(el);
    }
    el.hidden = false;
    const bar = el.querySelector('.pp-bar span');
    const text = el.querySelector('.pp-text');
    return {
      update: function (done, all, name) {
        const pct = all ? Math.round((done / all) * 100) : 0;
        bar.style.width = pct + '%';
        text.textContent = 'Adding photos ' + done + ' of ' + all + (name ? ' · ' + name.slice(0, 28) : '');
      },
      done: function () {
        setTimeout(function () { if (el && el.parentNode) el.parentNode.removeChild(el); }, 700);
      }
    };
  };

  /* ------------------------------------------------------------- the gallery */
  let selected = new Set();
  let filterDay = '';
  let lightboxIndex = 0;
  let lightboxList = [];

  function photoThumb(p) {
    return p.thumb || p.src;
  }

  function dayLabel(t, id) {
    const d = (t.days || []).find(function (x) { return x.id === id; });
    return d ? U.fmtDate(d.date) : '';
  }

  APP.views.gallery = function () {
    const t = APP.activeTrip();
    if (!t) return APP.needTrip();
    const all = (t.gallery || []);
    const list = filterDay ? all.filter(function (g) { return g.dayId === filterDay; }) : all;
    const totalBytes = all.reduce(function (s, g) { return s + (g.bytes || 0); }, 0);
    const actPhotos = APP.allActivities(t).filter(function (a) { return a.photo; });
    const dayPhotos = (t.days || []).filter(function (d) { return (d.photos || []).length; });

    let html = APP.tripHeader(t);
    html += APP.sectionHead('Photos & memories',
      all.length + ' photo' + (all.length === 1 ? '' : 's') + (totalBytes ? ' · ' + fmtMB(totalBytes) : ''),
      '<span class="btn filebtn">' + APP.ico('upload') + ' Add photos' +
        '<input type="file" accept="image/*" multiple id="gallery-input"></span>' +
      '<span class="btn filebtn" title="Use the camera">' + APP.ico('camera') + ' Take a photo' +
        '<input type="file" accept="image/*" capture="environment" id="gallery-camera"></span>' +
      '<span class="chip" id="storage-chip">—</span>');

    html += '<div class="card" style="margin-bottom:16px"><div class="dropzone" id="photo-drop">' +
      APP.ico('image') + '<strong>Drop photos here</strong>' +
      '<span class="small muted">or use the buttons above — you can pick as many as you like at once. Photos are resized to ' +
      MAX_DIM + 'px and kept on this device.</span></div></div>';

    if (all.length) {
      html += '<div class="row" style="gap:8px;margin-bottom:10px">' +
        '<select id="photo-filter" style="max-width:220px"><option value="">All days</option>' +
          (t.days || []).map(function (d) {
            return '<option value="' + U.attr(d.id) + '"' + (filterDay === d.id ? ' selected' : '') + '>' + U.esc(U.fmtDate(d.date)) + '</option>';
          }).join('') +
        '</select>' +
        '<span class="spacer"></span>' +
        (selected.size ? '<button class="btn btn-sm" data-act="photo-select-all">Select all</button>' +
          '<button class="btn btn-sm btn-danger" data-act="photo-delete-selected">Delete ' + selected.size + '</button>' : '') +
        '<button class="btn btn-sm" data-act="photo-toggle-select">' + (selected.size ? 'Cancel selection' : 'Select') + '</button>' +
        '</div>';
    }

    if (!all.length && !actPhotos.length && !dayPhotos.length) {
      return html + APP.emptyState('image', 'No photos yet',
        'Add as many as you like — a whole trip at once. They are resized and stored on this device.', null);
    }

    if (list.length) {
      html += '<div class="gallery-grid">' + list.map(function (g, i) {
        return '<div class="gal-item' + (selected.has(g.id) ? ' picked' : '') + '" data-photo="' + U.attr(g.id) + '">' +
          '<img src="' + U.attr(photoThumb(g)) + '" alt="' + U.attr(g.caption || 'Trip photo') + '" loading="lazy" data-act="view-photo" data-id="' + U.attr(g.id) + '">' +
          '<button class="pick" data-act="photo-pick" data-id="' + U.attr(g.id) + '" title="Select">' + APP.ico('check') + '</button>' +
          (g.dayId ? '<span class="cap">' + U.esc(dayLabel(t, g.dayId)) + '</span>' : (g.caption ? '<span class="cap">' + U.esc(g.caption) + '</span>' : '')) +
          '<button class="del" data-act="del-photo" data-id="' + U.attr(g.id) + '" title="Delete photo">' + APP.ico('x') + '</button>' +
          '</div>';
      }).join('') + '</div>';
    }

    if (dayPhotos.length) {
      html += '<div class="card" style="margin-top:16px"><div class="card-head"><h2>Photos by day</h2><span class="chip">' + dayPhotos.length + ' day(s)</span></div>' +
        '<div class="gallery-grid">' + dayPhotos.map(function (d) {
          return (d.photos || []).map(function (p) {
            return '<div class="gal-item"><img src="' + U.attr(photoThumb(p)) + '" alt="" loading="lazy">' +
              '<span class="cap">' + U.esc(U.fmtDate(d.date)) + '</span></div>';
          }).join('');
        }).join('') + '</div></div>';
    }

    if (actPhotos.length) {
      html += '<div class="card" style="margin-top:16px"><div class="card-head"><h2>Photos on activities</h2><span class="chip">' + actPhotos.length + '</span></div>' +
        '<div class="gallery-grid">' + actPhotos.map(function (a) {
          return '<div class="gal-item"><img src="' + U.attr(a.photo) + '" alt="" loading="lazy">' +
            '<span class="cap">' + U.esc(a.title || '') + '</span></div>';
        }).join('') + '</div></div>';
    }
    return html;
  };

  APP.bindGallery = function () {
    const t = APP.activeTrip();
    if (!t) return;

    APP.storageUsage().then(function (est) {
      const chip = U.byId('storage-chip');
      if (!chip || !est) return;
      const pct = est.quota ? Math.round((est.used / est.quota) * 100) : 0;
      chip.textContent = 'Storage ' + fmtMB(est.used) + (est.quota ? ' of ' + fmtMB(est.quota) : '');
      if (pct >= 80) chip.classList.add('warn');
    });

    const wire = function (input) {
      if (!input || input._wired) return;
      input._wired = true;
      input.addEventListener('change', function () {
        const files = Array.prototype.slice.call(input.files || []);
        input.value = '';
        if (files.length) APP.addPhotos(files, { trip: t });
      });
    };
    wire(U.byId('gallery-input'));
    wire(U.byId('gallery-camera'));

    const filter = U.byId('photo-filter');
    if (filter && !filter._wired) {
      filter._wired = true;
      filter.addEventListener('change', function () {
        filterDay = filter.value;
        APP.renderView();
      });
    }

    const drop = U.byId('photo-drop');
    if (drop && !drop._wired) {
      drop._wired = true;
      const over = function (on) { drop.classList.toggle('over', on); };
      ['dragenter', 'dragover'].forEach(function (ev) {
        drop.addEventListener(ev, function (e) { e.preventDefault(); over(true); });
      });
      ['dragleave', 'dragend'].forEach(function (ev) {
        drop.addEventListener(ev, function () { over(false); });
      });
      drop.addEventListener('drop', function (e) {
        e.preventDefault();
        over(false);
        const files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || [])
          .filter(function (f) { return /^image\//.test(f.type); });
        if (files.length) APP.addPhotos(files, { trip: t });
        else APP.toast('Those files are not photos.', 'err');
      });
      drop.addEventListener('click', function () {
        const inp = U.byId('gallery-input');
        if (inp) inp.click();
      });
    }
  };

  /* ---------------------------------------------------------------- actions */
  APP.actions['photo-pick'] = function (el) {
    const id = el.dataset.id;
    if (selected.has(id)) selected.delete(id); else selected.add(id);
    APP.renderView();
  };
  APP.actions['photo-toggle-select'] = function () {
    selected.clear();
    APP.renderView();
  };
  APP.actions['photo-select-all'] = function () {
    const t = APP.activeTrip();
    (t.gallery || []).forEach(function (g) { selected.add(g.id); });
    APP.renderView();
  };
  APP.actions['photo-delete-selected'] = function () {
    const t = APP.activeTrip();
    const n = selected.size;
    if (!n) return;
    APP.confirm({ title: 'Delete ' + n + ' photo' + (n === 1 ? '' : 's') + '?',
      message: 'They are removed from this device. Export a backup first if you may want them later.',
      confirmLabel: 'Delete', danger: true }).then(function (yes) {
      if (!yes) return;
      t.gallery = (t.gallery || []).filter(function (g) { return !selected.has(g.id); });
      selected.clear();
      return APP.saveTrip(t).then(function () {
        APP.renderView();
        APP.toast(n + ' photo' + (n === 1 ? '' : 's') + ' deleted.', 'ok');
      });
    });
  };

  APP.actions['del-photo'] = function (el) {
    const t = APP.activeTrip();
    const g = (t.gallery || []).find(function (x) { return x.id === el.dataset.id; });
    if (!g) return;
    APP.confirm({ title: 'Delete this photo?', message: 'It is removed from this device.',
      confirmLabel: 'Delete', danger: true }).then(function (yes) {
      if (!yes) return;
      t.gallery = (t.gallery || []).filter(function (x) { return x.id !== g.id; });
      return APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Photo deleted.', 'ok'); });
    });
  };

  /* ---------------------------------------------------------------- lightbox */
  APP.actions['view-photo'] = function (el) {
    const t = APP.activeTrip();
    const list = (t.gallery || []);
    lightboxList = list;
    lightboxIndex = Math.max(0, list.findIndex(function (g) { return g.id === el.dataset.id; }));
    openLightbox();
  };

  function openLightbox() {
    const t = APP.activeTrip();
    const g = lightboxList[lightboxIndex];
    if (!g) return;
    const many = lightboxList.length > 1;
    APP.openModal({
      title: g.caption || 'Photo ' + (lightboxIndex + 1) + ' of ' + lightboxList.length,
      size: 'wide',
      body: '<div class="lightbox">' +
        (many ? '<button class="lb-nav prev" data-lb="prev" title="Previous">‹</button>' : '') +
        '<img src="' + U.attr(g.src) + '" alt="">' +
        (many ? '<button class="lb-nav next" data-lb="next" title="Next">›</button>' : '') +
        '</div>' +
        '<div class="row" style="gap:8px;margin-top:10px">' +
          '<input type="text" id="cap-inp" placeholder="Caption" value="' + U.attr(g.caption || '') + '" style="flex:1 1 220px">' +
          '<button class="btn" data-savecap type="button">Save caption</button>' +
          '<a class="btn" download="' + U.attr((g.name || 'trip-photo') + '.jpg') + '" href="' + U.attr(g.src) + '">' + APP.ico('download') + ' Download</a>' +
        '</div>' +
        '<p class="tiny muted" style="margin-top:8px">' + (g.date ? U.fmtDate(g.date) : '') +
          (g.bytes ? ' · ' + fmtMB(g.bytes) : '') + (g.width ? ' · ' + g.width + '×' + g.height : '') + '</p>',
      footer: '<button class="btn" data-close type="button">Close</button>',
      onMount: function (modal, close) {
        modal.querySelector('[data-savecap]').addEventListener('click', function () {
          g.caption = modal.querySelector('#cap-inp').value.trim();
          close();
          APP.saveTrip(t).then(function () { APP.renderView(); APP.toast('Caption saved.', 'ok'); });
        });
        modal.querySelectorAll('[data-lb]').forEach(function (b) {
          b.addEventListener('click', function () {
            close();
            const dir = b.dataset.lb === 'next' ? 1 : -1;
            lightboxIndex = (lightboxIndex + dir + lightboxList.length) % lightboxList.length;
            setTimeout(openLightbox, 60);
          });
        });
        const onKey = function (e) {
          if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
            e.preventDefault();
            close();
            lightboxIndex = (lightboxIndex + (e.key === 'ArrowRight' ? 1 : -1) + lightboxList.length) % lightboxList.length;
            setTimeout(openLightbox, 60);
          }
        };
        document.addEventListener('keydown', onKey);
        const obs = new MutationObserver(function () {
          if (!document.body.contains(modal)) { document.removeEventListener('keydown', onKey); obs.disconnect(); }
        });
        obs.observe(document.body, { childList: true, subtree: true });
      }
    });
  }
})();
