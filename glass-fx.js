/* Sofia Motion — Liquid Glass Plus behaviours.
   Pure progressive enhancement: if this file fails, the CSS still renders a complete UI.
   - pointer-lit specular highlight on glass surfaces
   - drifting aurora layers inside the large panes
   - one sliding glass lens behind the active mode filter
   - count-up animation for the live statistics
   - staggered list entrance on first load and when the filter changes */
(function () {
  'use strict';

  var doc = document;
  var body = doc.body;
  var reduceMotion = window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : { matches: false };
  var canAnimate = function () { return !reduceMotion.matches && !body.classList.contains('power-save'); };

  /* ───────────── 1 · Pointer-lit highlights ───────────── */
  var LIT = [
    '.side-panel', '.vehicle-card', '.about-dialog', '.topbar', '.tabbar',
    '.map-action', '.layer-switch', '.zoom-stack', '.icon-btn', '.live-state', '.map-legend',
    '.metric', '.search-box', '.focus-vehicle'
  ].join(',');

  var litNow = [];      // elements currently lit
  var pending = null;   // last pointer event waiting for rAF
  var rafId = 0;
  var releaseTimer = 0;

  function chain(target) {
    var out = [];
    var el = target && target.closest ? target.closest(LIT) : null;
    while (el) {
      out.push(el);
      el = el.parentElement ? el.parentElement.closest(LIT) : null;
    }
    return out;
  }

  function setLit(next) {
    litNow.forEach(function (el) { if (next.indexOf(el) === -1) el.classList.remove('is-lit'); });
    next.forEach(function (el) { el.classList.add('is-lit'); });
    litNow = next;
  }

  function paint() {
    rafId = 0;
    var e = pending;
    if (!e) return;
    var list = chain(e.target);
    setLit(list);
    for (var i = 0; i < list.length; i++) {
      var r = list[i].getBoundingClientRect();
      list[i].style.setProperty('--mx', (e.clientX - r.left).toFixed(1) + 'px');
      list[i].style.setProperty('--my', (e.clientY - r.top).toFixed(1) + 'px');
    }
  }

  function onPointer(e) {
    clearTimeout(releaseTimer);
    pending = e;
    if (!rafId) rafId = requestAnimationFrame(paint);
  }

  function release(delay) {
    clearTimeout(releaseTimer);
    releaseTimer = setTimeout(function () { pending = null; setLit([]); }, delay);
  }

  doc.addEventListener('pointermove', function (e) { if (e.pointerType !== 'touch') onPointer(e); }, { passive: true });
  doc.addEventListener('pointerdown', onPointer, { passive: true });
  doc.addEventListener('pointerup', function (e) { if (e.pointerType === 'touch' || e.pointerType === 'pen') release(380); }, { passive: true });
  doc.addEventListener('pointercancel', function () { release(0); }, { passive: true });
  doc.documentElement.addEventListener('pointerleave', function () { release(0); });
  window.addEventListener('blur', function () { release(0); });

  /* ───────────── 2 · Aurora layers ───────────── */
  function addAurora(host) {
    if (!host || host.querySelector(':scope > .lgp-aurora')) return;
    var wrap = doc.createElement('span');
    wrap.className = 'lgp-aurora';
    wrap.setAttribute('aria-hidden', 'true');
    wrap.innerHTML = '<i></i><i></i><i></i>';
    host.insertBefore(wrap, host.firstChild);
  }
  doc.querySelectorAll('.side-panel, .vehicle-card, .about-dialog').forEach(addAurora);

  /* ───────────── 3 · Sliding glass lens behind the active filter ───────────── */
  var filterRow = doc.querySelector('.filter-row');
  var lens = null;
  var movedTimer = 0;
  var lastLeft = null;

  function placeLens(instant) {
    if (!lens || !filterRow) return;
    var active = filterRow.querySelector('.filter.active, .filter[aria-pressed="true"]');
    if (!active || !active.offsetWidth) { lens.style.opacity = '0'; return; }
    var left = active.offsetLeft;
    if (instant) lens.classList.add('is-instant');
    lens.style.width = active.offsetWidth + 'px';
    lens.style.height = active.offsetHeight + 'px';
    lens.style.transform = 'translate3d(' + left + 'px,' + active.offsetTop + 'px,0)';
    lens.style.opacity = '1';
    if (!instant && lastLeft !== null && lastLeft !== left && canAnimate()) {
      lens.classList.add('is-moving');
      clearTimeout(movedTimer);
      movedTimer = setTimeout(function () { lens.classList.remove('is-moving'); }, 280);
    }
    lastLeft = left;
    if (instant) {
      void lens.offsetWidth; // flush so the next change animates
      lens.classList.remove('is-instant');
    }
  }

  if (filterRow) {
    lens = doc.createElement('span');
    lens.className = 'lgp-lens';
    lens.setAttribute('aria-hidden', 'true');
    filterRow.insertBefore(lens, filterRow.firstChild);
    filterRow.classList.add('has-lens');
    placeLens(true);
    new MutationObserver(function () { placeLens(false); })
      .observe(filterRow, { attributes: true, attributeFilter: ['class', 'aria-pressed'], subtree: true });
    if (window.ResizeObserver) {
      var ro = new ResizeObserver(function () { placeLens(true); });
      ro.observe(filterRow);
      filterRow.querySelectorAll('.filter').forEach(function (b) { ro.observe(b); });
    }
    window.addEventListener('resize', function () { placeLens(true); });
    if (doc.fonts && doc.fonts.ready) doc.fonts.ready.then(function () { placeLens(true); });
  }

  /* ───────────── 4 · Staggered list entrance ───────────── */
  var list = doc.getElementById('vehicleList');
  var stagTimer = 0;
  var seenRows = false;

  function playRows() {
    if (!list || !canAnimate()) return;
    list.classList.remove('lgp-stagger');
    void list.offsetWidth;
    list.classList.add('lgp-stagger');
    clearTimeout(stagTimer);
    stagTimer = setTimeout(function () { list.classList.remove('lgp-stagger'); }, 920);
  }

  if (list) {
    new MutationObserver(function () {
      if (!seenRows && list.querySelector('.vehicle-row')) {
        seenRows = true;
        playRows();
      }
    }).observe(list, { childList: true });
    if (list.querySelector('.vehicle-row')) { seenRows = true; }
  }
  if (filterRow) {
    filterRow.addEventListener('click', function (e) {
      if (e.target.closest && e.target.closest('.filter')) setTimeout(playRows, 0);
    });
  }

  /* Search renders immediately; replay the short list entrance after typing settles. */
  var searchInput = doc.getElementById('searchInput');
  var searchTimer = 0;
  if (searchInput) {
    searchInput.addEventListener('input', function () {
      clearTimeout(searchTimer);
      if (canAnimate()) searchTimer = setTimeout(playRows, 170);
    });
  }

  /* ───────────── 5 · Count-up for live statistics ───────────── */
  var COUNTERS = ['totalVehicles', 'busCount', 'tramCount', 'trolleyCount', 'metroCount', 'allCount'];

  function parseCount(text) {
    var t = String(text).trim();
    if (!/^[\d\s.,\u00a0\u202f]+$/.test(t)) return null;
    var n = parseInt(t.replace(/[^\d]/g, ''), 10);
    return isFinite(n) ? n : null;
  }

  function bindCounter(el) {
    var shown = null;       // number currently displayed
    var lastWritten = null; // last text this script wrote
    var raf = 0;

    function write(v) {
      lastWritten = Math.round(v).toLocaleString();
      el.textContent = lastWritten;
    }

    function tween(from, to) {
      cancelAnimationFrame(raf);
      var dur = Math.min(900, 380 + Math.abs(to - from) * 6);
      var t0 = performance.now();
      (function step(now) {
        var p = Math.min(1, (now - t0) / dur);
        var eased = p === 1 ? 1 : 1 - Math.pow(2, -10 * p); // easeOutExpo
        shown = from + (to - from) * eased;
        write(shown);
        if (p < 1) raf = requestAnimationFrame(step);
        else { shown = to; }
      })(t0);
    }

    new MutationObserver(function () {
      var text = el.textContent;
      if (text === lastWritten) return; // our own frame
      var target = parseCount(text);
      if (target === null) { shown = null; lastWritten = null; return; } // "—", loading text, etc.
      var from = shown === null ? 0 : shown;
      if (!canAnimate() || Math.round(from) === target) { shown = target; lastWritten = text; return; }
      var metric = el.closest('.metric');
      if (metric) {
        metric.classList.add('lgp-tick');
        setTimeout(function () { metric.classList.remove('lgp-tick'); }, 750);
      }
      tween(from, target);
    }).observe(el, { childList: true, characterData: true, subtree: true });
  }

  COUNTERS.forEach(function (id) {
    var el = doc.getElementById(id);
    if (el) bindCounter(el);
  });
})();

/* Swipe the grab handle down to close a sheet (phones only; the handle is hidden elsewhere). */
(function () {
  'use strict';
  function addHandle(sheet, close) {
    if (!sheet) return;
    var grab = document.createElement('div');
    grab.className = 'sheet-grab';
    grab.setAttribute('aria-hidden', 'true');
    grab.appendChild(document.createElement('i'));
    sheet.insertBefore(grab, sheet.firstChild);
    var start = null;
    var startTime = 0;
    function end(e) {
      if (start === null) return;
      var dy = e.clientY - start;
      var speed = dy / Math.max(1, e.timeStamp - startTime);
      start = null;
      var dismiss = e.type === 'pointerup' && (dy > 90 || (dy > 24 && speed > 0.6));
      sheet.style.transition = 'translate .35s cubic-bezier(.2,1.1,.3,1)';
      sheet.style.translate = dismiss ? '0 110%' : '0 0';
      setTimeout(function () {
        if (dismiss) close();
        sheet.style.transition = '';
        sheet.style.translate = '';
      }, dismiss ? 220 : 360);
    }
    grab.addEventListener('pointerdown', function (e) {
      start = e.clientY;
      startTime = e.timeStamp;
      sheet.style.transition = 'none';
      grab.setPointerCapture(e.pointerId);
    });
    grab.addEventListener('pointermove', function (e) {
      if (start === null) return;
      var dy = e.clientY - start;
      // Pulling upwards meets rubber-band resistance.
      sheet.style.translate = '0 ' + (dy > 0 ? dy : -Math.sqrt(-dy) * 2) + 'px';
    });
    grab.addEventListener('pointerup', end);
    grab.addEventListener('pointercancel', end);
  }
  document.querySelectorAll('dialog.about-dialog').forEach(function (dialog) {
    addHandle(dialog, function () { dialog.close(); });
  });
  var card = document.getElementById('vehicleCard');
  addHandle(card, function () { document.getElementById('closeCard').click(); });
})();

/* Edge refraction for glass surfaces. Needs SVG backdrop filters (the .lg-refract class). */
(function () {
  'use strict';
  var root = document.documentElement;
  if (!root.classList.contains('lg-refract') || !window.ResizeObserver) return;
  if (window.matchMedia('(prefers-reduced-transparency: reduce)').matches) return;
  var NS = 'http://www.w3.org/2000/svg';
  var svg = document.createElementNS(NS, 'svg');
  svg.setAttribute('aria-hidden', 'true');
  svg.style.cssText = 'position:absolute;width:0;height:0';
  document.body.appendChild(svg);

  function lensMap(w, h, r, bezel, q) {
    var c = document.createElement('canvas');
    c.width = Math.round(w * q); c.height = Math.round(h * q);
    var ctx = c.getContext('2d');
    var img = ctx.createImageData(c.width, c.height);
    for (var y = 0; y < c.height; y++) {
      for (var x = 0; x < c.width; x++) {
        var px = (x + 0.5) / q, py = (y + 0.5) / q;
        var dx = px - Math.max(r, Math.min(w - r, px));
        var dy = py - Math.max(r, Math.min(h - r, py));
        var len = Math.sqrt(dx * dx + dy * dy);
        var inset = len ? r - len : Math.min(px, w - px, py, h - py);
        var t = Math.max(0, Math.min(1, 1 - inset / bezel));
        var bend = t * t * (3 - 2 * t);
        var nx = len ? dx / len : 0, ny = len ? dy / len : 0;
        var i = (y * c.width + x) * 4;
        img.data[i] = 128 - nx * bend * 127;
        img.data[i + 1] = 128 - ny * bend * 127;
        img.data[i + 2] = 128;
        img.data[i + 3] = 255;
      }
    }
    ctx.putImageData(img, 0, 0);
    return c.toDataURL();
  }

  var count = 0;
  function attach(el, opts) {
    var id = 'edge-lens-' + (++count);
    var filter = document.createElementNS(NS, 'filter');
    svg.appendChild(filter);
    var key = '';
    new ResizeObserver(function () {
      var w = el.offsetWidth, h = el.offsetHeight;
      if (!w || !h || key === w + 'x' + h) return;
      key = w + 'x' + h;
      var r = Math.min(parseFloat(getComputedStyle(el).borderTopLeftRadius) || 0, w / 2, h / 2);
      var bezel = Math.min(opts.bezel, w / 2, h / 2);
      var url = lensMap(w, h, r, bezel, w * h < 40000 ? 3 : 1);
      function bend(scale) {
        return '<feDisplacementMap in="SourceGraphic" in2="map" scale="' + scale + '" xChannelSelector="R" yChannelSelector="G"/>';
      }
      var body = bend(opts.scale);
      if (opts.colour) {
        // Red, green and blue bend by slightly different amounts.
        body = [['r', 1.18, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0'], ['g', 1, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0'], ['b', 0.82, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0']].map(function (p) {
          return bend(opts.scale * p[1]) + '<feColorMatrix values="' + p[2] + ' 0 0 0 1 0" result="' + p[0] + '"/>';
        }).join('') + '<feBlend in="r" in2="g" mode="screen"/><feBlend in2="b" mode="screen"/>';
      }
      filter.id = id;
      ['x', 'y'].forEach(function (a) { filter.setAttribute(a, '0'); });
      filter.setAttribute('width', w); filter.setAttribute('height', h);
      filter.setAttribute('filterUnits', 'userSpaceOnUse');
      filter.setAttribute('color-interpolation-filters', 'sRGB');
      filter.innerHTML = '<feImage href="' + url + '" x="0" y="0" width="' + w + '" height="' + h + '" preserveAspectRatio="none" result="map"/>' + body;
      var value = 'url(#' + id + ') blur(' + opts.blur + 'px) saturate(170%)';
      el.style.setProperty('backdrop-filter', value, 'important');
    }).observe(el);
  }

  function all(selector, opts) { document.querySelectorAll(selector).forEach(function (el) { attach(el, opts); }); }
  // Small controls: strong, colourful bend. Text panes: gentler and frostier so they stay readable.
  all('.map-action, .zoom-stack, .layer-switch, .map-legend, .map-credit', { bezel: 14, scale: 22, blur: 3, colour: true });
  all('.topbar, .toast', { bezel: 18, scale: 28, blur: 8, colour: true });
  all('.side-panel, .vehicle-card, .about-dialog', { bezel: 24, scale: 36, blur: 14, colour: false });
})();

/* Close buttons and dialogs. */
(function () {
  'use strict';
  document.querySelectorAll('dialog.about-dialog').forEach(function (dialog) {
    // Focus the sheet itself on open, so the close button doesn't start with a focus ring.
    dialog.setAttribute('autofocus', '');
    dialog.setAttribute('tabindex', '-1');
    var x = dialog.querySelector('.dialog-x');
    if (x) x.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>';
    // A tap that both starts and ends on the dimmed backdrop closes the dialog.
    var startedOutside = false;
    function outside(e) {
      var r = dialog.getBoundingClientRect();
      return e.target === dialog && (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom);
    }
    dialog.addEventListener('pointerdown', function (e) { startedOutside = outside(e); });
    dialog.addEventListener('click', function (e) { if (startedOutside && outside(e)) dialog.close(); });
  });
})();
