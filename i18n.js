/* One press of the language button translates the whole page, including text added later.
   app.js handles its own labels; this covers everything else. Keys are the English text. */
(function () {
  'use strict';
  var BG = {
    'Preparing live map':'Картата се подготвя', 'CONNECTING TO LIVE FEED':'СВЪРЗВАНЕ С ДАННИТЕ НА ЖИВО', 'LIVE FEED RETRYING · SHOWING SAVED DATA':'НОВ ОПИТ · ПОКАЗАНИ СА ЗАПАЗЕНИ ДАННИ',
    'LIVE UPDATE FAILED':'НЕУСПЕШНО ОБНОВЯВАНЕ', 'VEHICLE FLEET':'ПРЕВОЗНИ СРЕДСТВА', 'SOFIA · BG':'СОФИЯ · BG', 'SOFIA · BULGARIA':'СОФИЯ · БЪЛГАРИЯ',
    'live vehicles':'на живо', 'moving':'в движение', 'Waiting for positions':'Изчакване на позиции', 'Connecting to Sofia Traffic':'Свързване със Софийския транспорт',
    'Waiting for the first live vehicle update…':'Изчакване на първите данни…', 'LAST FEED UPDATE':'ПОСЛЕДНО ОБНОВЯВАНЕ', 'Waiting…':'Изчакване…', 'Not connected':'Няма връзка', 'Data:':'Данни:',
    'Bus':'Автобус', 'Tram':'Трамвай', 'Trolleybus':'Тролейбус', 'Trolley':'Тролей', 'Metro':'Метро', 'NUMBER = ROUTE LINE':'НОМЕР = ЛИНИЯ', 'LIVE VEHICLE':'НА ЖИВО',
    'Position supplied by Sofia Traffic GTFS-Realtime.':'Позицията е от Sofia Traffic GTFS-Realtime.', 'Show observed movement':'Покажи изминатия път',
    'SOFIA MOTION · JOURNEY PLANNER':'SOFIA MOTION · ПЛАНИРАНЕ НА ПЪТУВАНЕ', 'Favorites & settings':'Любими и настройки',
    'Save stops, receive arrival alerts and reduce refresh activity when needed.':'Запазвайте спирки, получавайте известия и пестете батерия.',
    'Arrival notifications':'Известия за пристигане', 'Alerts for arrivals within 3 minutes at your favorite stops.':'Известия за пристигане до 3 минути на любимите спирки.',
    'Enable':'Включи', 'Enabled':'Включени', 'Battery saver':'Пестене на батерия', 'Refresh less often and stop vehicle animations.':'По-рядко обновяване и без анимации.',
    'On':'Вкл.', 'Off':'Изкл.', 'Appearance':'Външен вид', 'Choose dark or light colors for the map and controls.':'Тъмни или светли цветове за картата и бутоните.', 'Dark':'Тъмен', 'Light':'Светъл',
    'Favorite stops':'Любими спирки', 'No favorite stops yet. Open a stop and tap “Add favorite”.':'Още няма любими спирки. Отворете спирка и натиснете „Добави в любими“.',
    'Favorites and movement history are stored only in this browser. Notifications require the site to be open; iPhone notifications require adding the site to the Home Screen.':'Любимите и историята се пазят само в този браузър. За известия сайтът трябва да е отворен; на iPhone добавете сайта към началния екран.',
    'Vehicle positions':'Позиции на превозните средства', 'Open official feed':'Отвори официалните данни', 'Built cycling network':'Изградена веломрежа',
    'SofiaPlan GIS · data last current to 01 Feb 2021':'SofiaPlan GIS · данни към 01.02.2021', 'Open dataset':'Отвори данните',
    'Public-transport attribution: ЦГМ / Столична община · CC BY 4.0. Map tiles © OpenStreetMap contributors.':'Данни за транспорта: ЦГМ / Столична община · CC BY 4.0. Карта © сътрудниците на OpenStreetMap.',
    'No live positions received':'Няма позиции на живо', 'No matches':'Няма съвпадения', 'Try another route number or vehicle ID.':'Опитайте друг номер.',
    'Map library did not load':'Картата не се зареди', 'Check your internet connection and reload this page.':'Проверете интернет връзката и презаредете.',
    'Could not load live locations':'Позициите не се заредиха', 'Could not load published snapshot':'Данните не се заредиха',
    'Location is not supported by this browser.':'Браузърът не поддържа местоположение.', 'Finding your location… Allow location access if your browser asks.':'Търсим местоположението ви… Разрешете достъпа, ако бъдете попитани.',
    'Your browser returned an invalid location. Please try again.':'Невалидно местоположение. Опитайте отново.', 'Stops hidden':'Спирките са скрити', 'Cycling layer hidden':'Велоалеите са скрити',
    'Cycling infrastructure layer enabled · source data through 01 Feb 2021':'Велоалеите са показани · данни към 01.02.2021',
    'Vehicle positions loaded, but official route numbers could not be matched.':'Позициите са заредени, но номерата на линиите липсват.'
  };
  // Messages that carry a number or an error text.
  var PATTERNS = [
    [/^Vehicle positions are decoded in your browser .*$/, 'Позициите идват от Sofia Traffic GTFS-Realtime и се разчитат в браузъра ви. Картата се обновява автоматично.'],
    [/^([\d—]+) vehicles$/, '$1 превозни средства'], [/^(\d+) stops on the map$/, '$1 спирки на картата'],
    [/^Updated from Sofia Traffic: (\d+) live vehicles\.$/, 'Обновено: $1 превозни средства на живо.'],
    [/^Could not load cycling data: (.*)$/, 'Велоалеите не се заредиха: $1'], [/^Could not load stops: (.*)$/, 'Спирките не се заредиха: $1'],
    [/^Snapshot refresh failed: (.*)$/, 'Неуспешно обновяване: $1']
  ];
  var ATTRS = ['title', 'aria-label', 'placeholder'];
  var done = new WeakMap(); // node -> {key: [english, bulgarian]}

  function translate(value) {
    var text = value.replace(/\s+/g, ' ').trim();
    if (!text) return null;
    if (Object.prototype.hasOwnProperty.call(BG, text)) return value.replace(value.trim(), BG[text]);
    for (var i = 0; i < PATTERNS.length; i++) if (PATTERNS[i][0].test(text)) return text.replace(PATTERNS[i][0], PATTERNS[i][1]);
    return null;
  }
  function swap(node, key, value, write, toBg) {
    var saved = done.get(node) || {};
    if (toBg) {
      var next = translate(value);
      if (next === null || next === value) return;
      saved[key] = [value, next]; done.set(node, saved); write(next);
    } else if (saved[key] && saved[key][1] === value) write(saved[key][0]);
  }
  function walk(root) {
    var toBg = document.documentElement.lang === 'bg';
    function visit(node) {
      if (node.nodeType === 3) { swap(node, 'text', node.nodeValue, function (v) { node.nodeValue = v; }, toBg); return; }
      if (node.nodeType !== 1 || /^(SCRIPT|STYLE|svg)$/.test(node.tagName) || node.id === 'languageToggle' || node.classList.contains('leaflet-tile-pane')) return;
      ATTRS.forEach(function (a) { var v = node.getAttribute(a); if (v) swap(node, a, v, function (n) { node.setAttribute(a, n); }, toBg); });
      for (var c = node.firstChild; c; c = c.nextSibling) visit(c);
    }
    visit(root);
  }
  var observer = new MutationObserver(function (changes) {
    if (document.documentElement.lang !== 'bg') return;
    changes.forEach(function (m) {
      if (m.type === 'childList') m.addedNodes.forEach(walk); else walk(m.target);
    });
  });
  observer.observe(document.body, { subtree: true, childList: true, characterData: true, attributes: true, attributeFilter: ATTRS });
  document.addEventListener('sofia-motion:language', function () { setTimeout(function () { walk(document.body); }, 0); });
  // A language saved from an earlier visit applies on load.
  try { if (localStorage.getItem('sofia-motion-language') === 'bg') document.documentElement.lang = 'bg'; } catch (_) {}
  walk(document.body);
})();
