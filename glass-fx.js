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
