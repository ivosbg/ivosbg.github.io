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
    '.side-panel', '.vehicle-card', '.about-dialog', '.topbar', '.mobile-nav',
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
