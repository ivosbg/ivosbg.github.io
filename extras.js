/* Line filter, favourite stops at a glance and alerts for your lines. */
(function () {
  'use strict';
  var box = document.createElement('div');
  box.className = 'extra-stack';
  box.innerHTML = '<div class="extra-bar"><select aria-label="Line"></select><button type="button">★</button></div><div class="extra-alerts"></div><div class="extra-favs" hidden></div>';
  document.body.appendChild(box);
  var select = box.querySelector('select'), star = box.querySelector('button');
  var alertsEl = box.querySelector('.extra-alerts'), favs = box.querySelector('.extra-favs');
  var stops = [], alerts = [], dismissed = {};
  var open = null;
  var names = { bus: ['Bus', 'Автобус'], tram: ['Tram', 'Трамвай'], trolley: ['Trolley', 'Тролей'], metro: ['Metro', 'Метро'] };
  function bg() { return /[А-Яа-я]/.test(document.getElementById('featuresTitle').textContent); }
  function say(en, b) { return bg() ? b : en; }
  function read(key) { try { return JSON.parse(localStorage.getItem(key)) || []; } catch (_) { return []; } }
  function el(tag, text, cls) { var e = document.createElement(tag); e.textContent = text; if (cls) e.className = cls; return e; }
  function load(name, then) {
    fetch('./data/' + name + '.json', { cache: 'no-store' }).then(function (r) { return r.json(); }).then(then).catch(function () {});
  }
  function lines() {
    var api = window.SofiaMotion, seen = {};
    api.getVehicles().forEach(function (v) {
      var line = String(api.lineOf(v));
      if (/\d|^M/i.test(line)) seen[v.mode + '|' + line] = true;
    });
    if (window.SofiaMotionLine) seen[window.SofiaMotionLine] = true;
    var keys = Object.keys(seen).sort(function (a, b) { return a.localeCompare(b, undefined, { numeric: true }); });
    var sig = (bg() ? 'bg' : 'en') + keys.join();
    // Do not rebuild while the person has the picker open.
    if (select.dataset.sig === sig || document.activeElement === select) return;
    select.dataset.sig = sig;
    select.replaceChildren(new Option(say('All lines', 'Всички линии'), ''));
    keys.forEach(function (k) {
      var p = k.split('|');
      select.add(new Option((names[p[0]] ? names[p[0]][bg() ? 1 : 0] : p[0]) + ' ' + p[1], k));
    });
    select.value = window.SofiaMotionLine || '';
  }
  function favourites() {
    var ids = read('sofia-motion-favorite-stops-v1').map(String);
    var mine = stops.filter(function (s) { return ids.indexOf(String(s[0])) >= 0; });
    // Closed by default on phones; on wide screens it shows when something is saved.
    var show = open === null ? mine.length > 0 && window.innerWidth > 600 : open;
    favs.hidden = !show;
    star.setAttribute('aria-expanded', String(show));
    if (!show) return;
    var arrivals = window.SofiaMotion.getArrivalsByStop();
    favs.replaceChildren.apply(favs, mine.length ? mine.map(function (s) {
      var row = el('button', '');
      row.type = 'button';
      var next = (arrivals.get(String(s[0])) || []).slice(0, 3).map(function (a) { return a.routeNumber + ': ' + a.minutes + say(' min', ' мин'); }).join('  ');
      row.append(el('strong', s[2]), el('small', next || say('No arrival times', 'Няма часове')));
      row.addEventListener('click', function () { open = false; favourites(); window.SofiaMotion.focusStop(s[0]); });
      return row;
    }) : [el('p', say('Tap a stop, then the star to save it.', 'Натисни спирка и после звездата, за да я запазиш.'))]);
  }
  function warnings() {
    var api = window.SofiaMotion, now = Date.now() / 1000;
    var ids = read('sofia-motion-favorite-stops-v1').map(String);
    var mine = {};
    read('sofia-motion-my-lines').forEach(function (l) { mine[l] = true; });
    stops.forEach(function (s) {
      if (ids.indexOf(String(s[0])) >= 0) [5, 6, 7, 8].forEach(function (i) { (s[i] || []).forEach(function (l) { mine[String(l)] = true; }); });
    });
    var routes = {};
    api.getVehicles().forEach(function (v) { if (mine[String(api.lineOf(v))]) routes[v.routeId] = true; });
    var shown = alerts.filter(function (a) {
      var active = !a.activePeriods || !a.activePeriods.length || a.activePeriods.some(function (p) {
        return (!p.start || p.start <= now) && (!p.end || p.end >= now);
      });
      return active && !dismissed[a.id] && (a.informed || []).some(function (i) { return routes[i.routeId] || ids.indexOf(i.stopId) >= 0; });
    }).slice(0, 2);
    alertsEl.replaceChildren.apply(alertsEl, shown.map(function (a) {
      var item = el('details', '');
      var close = el('button', say('Dismiss', 'Скрий'));
      close.type = 'button';
      close.addEventListener('click', function () { dismissed[a.id] = true; warnings(); });
      item.append(el('summary', '⚠︎ ' + a.header), el('p', a.description || ''), close);
      return item;
    }));
  }
  function refresh() { if (window.SofiaMotion) { lines(); favourites(); } }
  select.addEventListener('change', function () {
    window.SofiaMotionLine = select.value;
    select.blur();
    window.SofiaMotion.renderAll();
  });
  star.addEventListener('click', function () { open = favs.hidden; favourites(); });
  function fetchAll() {
    load('alerts', function (d) { alerts = d.alerts || []; if (window.SofiaMotion) warnings(); });
  }
  load('stops', function (d) { stops = d.stops || []; refresh(); if (window.SofiaMotion) warnings(); });
  fetchAll();
  setInterval(function () { refresh(); }, 5000);
  setInterval(fetchAll, 120000);
  setTimeout(function () { refresh(); if (window.SofiaMotion) warnings(); }, 3000);
})();

/* "Get off here" alert, and follow mode that shows only the followed line. */
(function () {
  'use strict';
  var watch = null, lock = null, audio = null;
  var banner = document.createElement('button');
  banner.type = 'button';
  banner.className = 'alight-banner';
  banner.hidden = true;
  document.body.appendChild(banner);
  function stop() {
    if (watch !== null) navigator.geolocation.clearWatch(watch);
    watch = null;
    if (lock) lock.release().catch(function () {});
    lock = null;
    banner.hidden = true;
    banner.classList.remove('arrived');
  }
  banner.addEventListener('click', stop);
  function beep() {
    if (navigator.vibrate) navigator.vibrate([400, 150, 400]);
    if (!audio) return;
    [0, 0.35, 0.7].forEach(function (at) {
      var o = audio.createOscillator();
      o.frequency.value = 880;
      o.connect(audio.destination);
      o.start(audio.currentTime + at);
      o.stop(audio.currentTime + at + 0.2);
    });
  }
  // Capture phase, because Leaflet popups stop clicks from reaching the document.
  document.addEventListener('click', function (event) {
    var button = event.target instanceof Element && event.target.closest('[data-alight]');
    if (!button || !navigator.geolocation) return;
    var target = window.SofiaMotion.getStops().find(function (s) { return String(s[0]) === button.dataset.alight; });
    if (!target) return;
    var bg = /[А-Яа-я]/.test(button.textContent);
    stop();
    var Ctx = window.AudioContext || window.webkitAudioContext;
    if (Ctx && !audio) audio = new Ctx(); // must be created during a tap on iPhone
    if (audio) audio.resume();
    if (navigator.wakeLock) navigator.wakeLock.request('screen').then(function (l) { lock = l; }).catch(function () {});
    banner.hidden = false;
    banner.textContent = bg ? 'Търся местоположението… (натисни за отказ)' : 'Finding you… (tap to cancel)';
    watch = navigator.geolocation.watchPosition(function (p) {
      var k = Math.cos(p.coords.latitude * Math.PI / 180);
      var m = Math.round(Math.hypot(target[3] - p.coords.latitude, (target[4] - p.coords.longitude) * k) * 111320);
      if (m <= 300) {
        navigator.geolocation.clearWatch(watch);
        watch = null;
        banner.classList.add('arrived');
        banner.textContent = (bg ? 'Слизай тук: ' : 'Get off here: ') + target[2];
        beep();
      } else {
        banner.textContent = target[2] + ' · ' + m + (bg ? ' м (натисни за отказ)' : ' m (tap to cancel)');
      }
    }, function () {
      banner.textContent = bg ? 'Няма достъп до местоположението.' : 'Could not get your location.';
    }, { enableHighAccuracy: true, maximumAge: 5000 });
  }, true);

  var follow = document.getElementById('followVehicle');
  var narrowed = false;
  if (follow) new MutationObserver(function () {
    var api = window.SofiaMotion, on = follow.getAttribute('aria-pressed') === 'true';
    var v = api && api.getSelectedVehicle();
    if (on && v) window.SofiaMotionLine = v.mode + '|' + api.lineOf(v);
    else if (!on && narrowed) window.SofiaMotionLine = document.querySelector('.extra-bar select').value;
    else return;
    narrowed = on;
    api.renderAll();
  }).observe(follow, { attributes: true, attributeFilter: ['aria-pressed'] });
})();

/* Report a wrong stop: prepares a message the rider can send to the site owner. */
document.addEventListener('click', function (event) {
  var button = event.target instanceof Element && event.target.closest('[data-report]');
  if (!button) return;
  var text = 'Sofia Motion: грешна спирка / wrong stop: ' + button.dataset.report;
  var done = function () { window.SofiaMotion.showToast(/[А-Яа-я]/.test(button.textContent) ? 'Текстът е копиран.' : 'Message copied.'); };
  if (navigator.share) navigator.share({ text: text }).catch(function () {});
  else if (navigator.clipboard) navigator.clipboard.writeText(text).then(done).catch(function () {});
}, true);
