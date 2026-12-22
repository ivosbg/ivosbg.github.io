(() => {
  'use strict';

  const FAVORITES_KEY = 'sofia-motion-favorite-stops-v1';
  const HISTORY_KEY = 'sofia-motion-observed-history-v1';
  const NOTIFICATIONS_KEY = 'sofia-motion-notifications-enabled-v1';
  const POWER_KEY = 'sofia-motion-battery-saver-v1';
  const THEME_KEY = 'sofia-motion-theme-v1';
  const NOTIFIED_KEY = 'sofia-motion-notified-arrivals-v1';
  const HISTORY_WINDOW_MS = 2 * 60 * 60 * 1000;
  const HISTORY_SAMPLE_MS = 60 * 1000;
  const HISTORY_MAX_POINTS = 120;

  const $ = (id) => document.getElementById(id);
  const dialog = $('featuresDialog');
  const list = $('favoriteStopsList');
  const historySummary = $('vehicleHistorySummary');
  const historyButton = $('historyVehicle');
  const notificationsButton = $('notificationsToggle');
  const batteryButton = $('batterySaverToggle');
  const themeButton = $('themeToggle');
  const api = () => window.SofiaMotion;
  const isBg = () => document.documentElement.lang === 'bg';
  const t = (en, bg) => isBg() ? bg : en;
  const toast = (en, bg) => api()?.showToast(t(en, bg));
  let theme = (() => {
    try { return localStorage.getItem(THEME_KEY) === 'light' ? 'light' : 'dark'; }
    catch (_) { return 'dark'; }
  })();

  function applyTheme(nextTheme, persist = true) {
    theme = nextTheme === 'light' ? 'light' : 'dark';
    document.documentElement.dataset.theme = theme;
    const themeMeta = document.querySelector('meta[name="theme-color"]');
    if (themeMeta) themeMeta.content = theme === 'dark' ? '#081214' : '#f7f7f7';
    const schemeMeta = document.querySelector('meta[name="color-scheme"]');
    if (schemeMeta) schemeMeta.content = theme;
    const appleMeta = document.querySelector('meta[name="apple-mobile-web-app-status-bar-style"]');
    if (appleMeta) appleMeta.content = theme === 'dark' ? 'black' : 'default';
    if (persist) {
      try { localStorage.setItem(THEME_KEY, theme); }
      catch (_) { toast('Could not save your appearance preference.', 'Настройката за външен вид не може да бъде запазена.'); }
    }
  }

  function toggleTheme() {
    applyTheme(theme === 'dark' ? 'light' : 'dark');
    updateFeatureText();
    toast(
      theme === 'dark' ? 'Dark appearance enabled.' : 'Light appearance enabled.',
      theme === 'dark' ? 'Тъмният изглед е включен.' : 'Светлият изглед е включен.'
    );
  }

  function readJSON(key, fallback) {
    try {
      const value = JSON.parse(localStorage.getItem(key) || 'null');
      return value == null ? fallback : value;
    } catch (_) { return fallback; }
  }
  function saveJSON(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); return true; }
    catch (_) { return false; }
  }
  function escapeHtml(value) {
    return String(value == null ? '' : value).replace(/[&<>"']/g, (c) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[c]);
  }

  let favoriteStops = new Set((readJSON(FAVORITES_KEY, []) || []).map(String));
  let historyByVehicle = readJSON(HISTORY_KEY, {});
  if (!historyByVehicle || typeof historyByVehicle !== 'object' || Array.isArray(historyByVehicle)) historyByVehicle = {};
  let notificationsEnabled = readJSON(NOTIFICATIONS_KEY, false) === true;
  let batterySaverEnabled = readJSON(POWER_KEY, false) === true;
  let notificationRegistration = null;
  let saveHistoryTimer = null;
  let notifiedArrivals = readJSON(NOTIFIED_KEY, {});
  if (!notifiedArrivals || typeof notifiedArrivals !== 'object' || Array.isArray(notifiedArrivals)) notifiedArrivals = {};
  let historyVisibleFor = null;

  function persistFavorites() {
    saveJSON(FAVORITES_KEY, Array.from(favoriteStops));
  }
  function isFavoriteStop(stopId) {
    return favoriteStops.has(String(stopId));
  }
  function toggleFavoriteStop(stopId) {
    const id = String(stopId);
    if (favoriteStops.has(id)) favoriteStops.delete(id);
    else favoriteStops.add(id);
    persistFavorites();
    renderFavorites();
    return favoriteStops.has(id);
  }

  function renderFavorites() {
    if (!list) return;
    const stops = api()?.getStops() || [];
    const selected = Array.from(favoriteStops)
      .map((id) => stops.find((stop) => String(stop[0]) === id))
      .filter(Boolean)
      .sort((a, b) => String(a[2]).localeCompare(String(b[2]), isBg() ? 'bg' : 'en'));
    $('favoritesCount').textContent = String(favoriteStops.size);
    if (!favoriteStops.size) {
      list.innerHTML = '<div class="favorites-empty">' + t('No favorite stops yet. Open a stop and tap “Add favorite”.', 'Все още няма любими спирки. Отвори спирка и натисни „Добави в любими“.') + '</div>';
      return;
    }
    if (!selected.length) {
      list.innerHTML = '<div class="favorites-empty">' + t('Favorite stops are saved. Turn on the Stops layer to load their names.', 'Любимите спирки са запазени. Включи слоя „Спирки“, за да се заредят имената им.') + '</div>';
      return;
    }
    list.innerHTML = selected.map((stop) => {
      const lines = [].concat(stop[5] || [], stop[6] || [], stop[7] || [], stop[8] || []);
      return '<div class="favorite-stop-row">' +
        '<div class="favorite-stop-main"><strong>' + escapeHtml(stop[2]) + '</strong><small>' +
        t('Lines: ', 'Линии: ') + escapeHtml(lines.join(', ') || '—') + '</small></div>' +
        '<button type="button" class="favorite-open" data-focus-stop="' + escapeHtml(stop[0]) + '">' + t('Show', 'Покажи') + '</button>' +
        '<button type="button" class="favorite-remove" data-remove-favorite="' + escapeHtml(stop[0]) + '" aria-label="' + t('Remove favorite', 'Премахни от любими') + '">×</button>' +
        '</div>';
    }).join('');
  }

  function updateFeatureText() {
    if (!dialog) return;
    $('featuresTitle').textContent = t('Favorites & settings', 'Любими и настройки');
    $('featuresIntro').textContent = t('Save stops, receive arrival alerts and reduce refresh activity when needed.', 'Запазвай спирки, получавай известия и намалявай обновяванията при нужда.');
    $('notificationsTitle').textContent = t('Arrival notifications', 'Известия за пристигане');
    $('notificationsDescription').textContent = t('Alerts for arrivals within 3 minutes at your favorite stops.', 'Известия за превозни средства до 3 минути от любимите спирки.');
    $('batteryTitle').textContent = t('Battery saver', 'Пестене на батерия');
    $('batteryDescription').textContent = t('Refresh less often and stop vehicle animations.', 'По-рядко обновяване и без анимации на превозните средства.');
    $('appearanceTitle').textContent = t('Appearance', 'Външен вид');
    $('appearanceDescription').textContent = t('Choose dark or light colors for the map and controls.', 'Избери тъмни или светли цветове за картата и контролите.');
    themeButton.textContent = theme === 'dark' ? t('Dark', 'Тъмна') : t('Light', 'Светла');
    themeButton.classList.toggle('is-active', theme === 'dark');
    themeButton.setAttribute('aria-pressed', String(theme === 'dark'));
    $('favoritesHeading').textContent = t('Favorite stops', 'Любими спирки');
    $('featuresFootnote').textContent = t(
      'Favorites and movement history are stored only in this browser. Observed distance is an estimate from sampled GPS points, not lifetime mileage. Alerts are checked while the site is open in the foreground. iPhone requires Home Screen installation; full background alerts need a push server.',
      'Любимите спирки и историята се пазят само в този браузър. Наблюдаваните километри са оценка от GPS точки, а не общ пробег на превозното средство. Известията се проверяват, докато сайтът е отворен на екрана. На iPhone е нужно добавяне към началния екран; за известия при затворен сайт е нужен push сървър.'
    );
    notificationsButton.textContent = notificationsEnabled ? t('Enabled', 'Включени') : t('Enable', 'Включи');
    notificationsButton.classList.toggle('is-active', notificationsEnabled);
    batteryButton.textContent = batterySaverEnabled ? t('On', 'Включен') : t('Off', 'Изключен');
    batteryButton.classList.toggle('is-active', batterySaverEnabled);
    renderFavorites();
  }

  function saveHistorySoon() {
    clearTimeout(saveHistoryTimer);
    saveHistoryTimer = setTimeout(() => saveJSON(HISTORY_KEY, historyByVehicle), 1200);
  }
  function pruneHistory(now) {
    const cutoff = now - HISTORY_WINDOW_MS;
    Object.keys(historyByVehicle).forEach((id) => {
      const record = historyByVehicle[id];
      if (!record || !Array.isArray(record.points)) {
        delete historyByVehicle[id];
        return;
      }
      record.points = record.points.filter((point) => Array.isArray(point) && point.length === 3 &&
        Number.isFinite(point[0]) && Number.isFinite(point[1]) && Number.isFinite(point[2]) && point[0] >= cutoff);
      if (!record.points.length && now - (record.lastSeen || 0) > HISTORY_WINDOW_MS) delete historyByVehicle[id];
      if (record.points.length > HISTORY_MAX_POINTS) record.points = record.points.slice(-HISTORY_MAX_POINTS);
    });
    const ids = Object.keys(historyByVehicle);
    if (ids.length > 450) {
      ids.sort((a, b) => (historyByVehicle[a].lastSeen || 0) - (historyByVehicle[b].lastSeen || 0));
      ids.slice(0, ids.length - 450).forEach((id) => delete historyByVehicle[id]);
    }
  }
  function recordVehicleHistory(vehicles, source, feedTimestamp) {
    if (source === 'cached') return; // A restored old snapshot is not a new observation.
    const now = Date.now();
    const feedAge = Number(feedTimestamp) > 0 ? now - Number(feedTimestamp) * 1000 : null;
    if (source === 'snapshot' && (feedAge == null || feedAge > 8 * 60 * 1000 || feedAge < -60 * 1000)) return;
    if (source === 'live' && feedAge != null && (feedAge > 8 * 60 * 1000 || feedAge < -60 * 1000)) return;
    (vehicles || []).forEach((vehicle) => {
      if (!vehicle || vehicle.id == null || !Number.isFinite(Number(vehicle.latitude)) || !Number.isFinite(Number(vehicle.longitude))) return;
      const id = String(vehicle.id);
      const record = historyByVehicle[id] || (historyByVehicle[id] = { points: [], lastSeen: now });
      record.lastSeen = now;
      const last = record.points[record.points.length - 1];
      if (!last || now - last[0] >= HISTORY_SAMPLE_MS) {
        record.points.push([now, Number(vehicle.latitude), Number(vehicle.longitude)]);
        if (record.points.length > HISTORY_MAX_POINTS) record.points.splice(0, record.points.length - HISTORY_MAX_POINTS);
      }
    });
    pruneHistory(now);
    saveHistorySoon();
    updateHistoryUI(api()?.getSelectedVehicle());
  }
  function calculateObservedDistanceMeters(points) {
    const earthRadius = 6371000;
    let total = 0;
    for (let index = 1; index < points.length; index += 1) {
      const a = points[index - 1];
      const b = points[index];
      const seconds = (b[0] - a[0]) / 1000;
      if (seconds <= 0 || seconds > 600) continue; // Do not bridge long gaps while the page was closed.
      const lat1 = a[1] * Math.PI / 180;
      const lat2 = b[1] * Math.PI / 180;
      const dLat = (b[1] - a[1]) * Math.PI / 180;
      const dLon = (b[2] - a[2]) * Math.PI / 180;
      const h = Math.sin(dLat / 2) ** 2 + Math.cos(lat1) * Math.cos(lat2) * Math.sin(dLon / 2) ** 2;
      const distance = 2 * earthRadius * Math.asin(Math.min(1, Math.sqrt(h)));
      if (distance < 8 || distance / seconds > 28) continue; // Filter GPS jitter and implausible jumps.
      total += distance;
    }
    return total;
  }

  function formatObservedTime(timestamp) {
    if (!timestamp) return '—';
    return new Date(timestamp).toLocaleTimeString(isBg() ? 'bg-BG' : 'en-GB', { hour: '2-digit', minute: '2-digit' });
  }
  function updateHistoryUI(vehicle) {
    if (!historySummary || !historyButton) return;
    if (!vehicle) {
      historySummary.hidden = true;
      historyButton.disabled = true;
      historyButton.textContent = t('Show observed movement', 'Покажи наблюдаваното движение');
      api()?.clearHistory();
      historyVisibleFor = null;
      return;
    }
    const vehicleId = String(vehicle.id);
    if (historyVisibleFor && historyVisibleFor !== vehicleId) {
      api()?.clearHistory();
      historyVisibleFor = null;
    }
    const record = historyByVehicle[vehicleId];
    const points = record?.points || [];
    historySummary.hidden = false;
    if (points.length < 2) {
      historySummary.textContent = t(
        'Collecting movement history on this device. Leave the site open for a little while.',
        'Събираме история на това устройство. Остави сайта отворен за малко.'
      );
      historyButton.disabled = true;
      historyButton.textContent = t('History is collecting', 'Историята се събира');
      api()?.clearHistory();
      historyVisibleFor = null;
      return;
    }
    const observedKm = (calculateObservedDistanceMeters(points) / 1000).toLocaleString(isBg() ? 'bg-BG' : 'en-US', { maximumFractionDigits: 1 });
    historySummary.textContent = t(
      points.length + ' observed positions · about ' + observedKm + ' km observed · last seen ' + formatObservedTime(record.lastSeen) + ' · this device only',
      points.length + ' наблюдавани позиции · около ' + observedKm + ' км наблюдавани · последно засечен ' + formatObservedTime(record.lastSeen) + ' · само на това устройство'
    );
    historyButton.disabled = false;
    if (historyVisibleFor === vehicleId) api()?.showHistory(points.map((point) => [point[1], point[2]]));
    historyButton.textContent = historyVisibleFor === vehicleId
      ? t('Hide observed movement', 'Скрий историята')
      : t('Show observed movement', 'Покажи наблюдаваното движение');
  }
  function toggleVehicleHistory() {
    const vehicle = api()?.getSelectedVehicle();
    if (!vehicle) return;
    const id = String(vehicle.id);
    const points = historyByVehicle[id]?.points || [];
    if (points.length < 2) return;
    if (historyVisibleFor === id) {
      api()?.clearHistory();
      historyVisibleFor = null;
    } else {
      api()?.showHistory(points.map((point) => [point[1], point[2]]));
      historyVisibleFor = id;
    }
    updateHistoryUI(vehicle);
  }

  function saveNotifiedArrivals() {
    const now = Date.now();
    Object.keys(notifiedArrivals).forEach((key) => {
      if (now - notifiedArrivals[key] > 24 * 60 * 60 * 1000) delete notifiedArrivals[key];
    });
    const keys = Object.keys(notifiedArrivals);
    if (keys.length > 300) {
      keys.sort((a, b) => notifiedArrivals[a] - notifiedArrivals[b]);
      keys.slice(0, keys.length - 300).forEach((key) => delete notifiedArrivals[key]);
    }
    saveJSON(NOTIFIED_KEY, notifiedArrivals);
  }
  async function showArrivalNotification(stopId, arrival) {
    if (!notificationRegistration) {
      try { notificationRegistration = await navigator.serviceWorker.ready; }
      catch (_) { return; }
    }
    const stop = (api()?.getStops() || []).find((item) => String(item[0]) === String(stopId));
    const stopName = stop?.[2] || t('Favorite stop', 'Любима спирка');
    const line = arrival.routeNumber || arrival.routeId || '—';
    const modeNames = { Bus: 'Автобус', Tram: 'Трамвай', Trolleybus: 'Тролейбус', Metro: 'Метро' };
    const mode = isBg() ? (modeNames[arrival.modeLabel] || 'Градски транспорт') : (arrival.modeLabel || 'Public transport');
    const body = t(
      mode + ' ' + line + ' is due at ' + stopName + ' in about ' + Math.max(0, arrival.minutes) + ' min.',
      mode + ' ' + line + ' пристига на ' + stopName + ' след около ' + Math.max(0, arrival.minutes) + ' мин.'
    );
    try {
      await notificationRegistration.showNotification(t('Sofia Motion · approaching vehicle', 'Sofia Motion · наближаващ транспорт'), {
        body,
        icon: './icons/icon-192.png',
        badge: './icons/icon-192.png',
        tag: 'sofia-motion-' + stopId + '-' + (arrival.routeId || line) + '-' + arrival.arrivalTime,
        renotify: false,
        data: { url: './' },
      });
    } catch (error) {
      console.info('Could not show transit notification:', error);
    }
  }
  function checkFavoriteArrivals(arrivalsByStop) {
    if (!notificationsEnabled || !('Notification' in window) || Notification.permission !== 'granted') return;
    const nowSeconds = Date.now() / 1000;
    favoriteStops.forEach((stopId) => {
      const arrivals = arrivalsByStop.get(String(stopId)) || [];
      arrivals.forEach((arrival) => {
        const arrivalTime = Number(arrival.arrivalTime);
        const seconds = arrivalTime - nowSeconds;
        if (!Number.isFinite(arrivalTime) || seconds < -30 || seconds > 180) return;
        const key = [stopId, arrival.routeId || arrival.routeNumber || '', arrival.tripId || '', arrivalTime].join('|');
        if (notifiedArrivals[key]) return;
        notifiedArrivals[key] = Date.now();
        saveNotifiedArrivals();
        showArrivalNotification(stopId, arrival);
      });
    });
  }
  async function toggleNotifications() {
    if (notificationsEnabled) {
      notificationsEnabled = false;
      saveJSON(NOTIFICATIONS_KEY, false);
      updateFeatureText();
      toast('Arrival notifications disabled.', 'Известията са изключени.');
      return;
    }
    if (!('Notification' in window) || !('serviceWorker' in navigator)) {
      toast('This browser does not support web notifications.', 'Този браузър не поддържа уеб известия.');
      return;
    }
    const isIOS = /iPad|iPhone|iPod/.test(navigator.userAgent);
    const isStandalone = window.navigator.standalone === true || window.matchMedia('(display-mode: standalone)').matches;
    if (isIOS && !isStandalone) {
      toast('On iPhone, first use Share → Add to Home Screen, then open the installed app.', 'На iPhone избери Споделяне → Добавяне към началния екран и отвори приложението оттам.');
      return;
    }
    if (Notification.permission === 'denied') {
      toast('Notifications are blocked in browser settings.', 'Известията са забранени от настройките на браузъра.');
      return;
    }
    let permission = Notification.permission;
    if (permission === 'default') permission = await Notification.requestPermission();
    if (permission !== 'granted') {
      toast('Notification permission was not granted.', 'Не е дадено разрешение за известия.');
      return;
    }
    try {
      notificationRegistration = await navigator.serviceWorker.ready;
      await notificationRegistration.showNotification(t('Sofia Motion notifications enabled', 'Известията на Sofia Motion са включени'), {
        body: t('You will be alerted when a vehicle is close to a favorite stop.', 'Ще получаваш известие, когато превозно средство наближи любима спирка.'),
        icon: './icons/icon-192.png',
        tag: 'sofia-motion-notifications-enabled',
      });
      notificationsEnabled = true;
      saveJSON(NOTIFICATIONS_KEY, true);
      updateFeatureText();
      toast('Arrival alerts are on for favorite stops.', 'Известията за любимите спирки са включени.');
    } catch (_) {
      toast('Could not start notifications. Check browser permissions.', 'Известията не могат да се стартират. Провери разрешенията на браузъра.');
    }
  }
  function toggleBatterySaver() {
    batterySaverEnabled = !batterySaverEnabled;
    saveJSON(POWER_KEY, batterySaverEnabled);
    api()?.setBatterySaver(batterySaverEnabled);
    document.body.classList.toggle('power-save', batterySaverEnabled);
    updateFeatureText();
    toast(
      batterySaverEnabled ? 'Battery saver enabled · updates every 60 seconds.' : 'Battery saver disabled · normal updates restored.',
      batterySaverEnabled ? 'Режимът за пестене е включен · обновяване на 60 секунди.' : 'Режимът за пестене е изключен · нормалното обновяване е възстановено.'
    );
  }
  function initializeServiceWorker() {
    if (!('serviceWorker' in navigator) || !window.isSecureContext) return;
    navigator.serviceWorker.register('./sw.js', { scope: './' })
      .then((registration) => { notificationRegistration = registration; })
      .catch((error) => console.info('Service worker registration unavailable:', error));
  }

  if ($('featuresBtn') && dialog) {
    $('featuresBtn').addEventListener('click', () => {
      updateFeatureText();
      dialog.showModal();
    });
  }
  if (notificationsButton) notificationsButton.addEventListener('click', toggleNotifications);
  if (batteryButton) batteryButton.addEventListener('click', toggleBatterySaver);
  if (themeButton) themeButton.addEventListener('click', toggleTheme);
  if (historyButton) historyButton.addEventListener('click', toggleVehicleHistory);

  // Capture phase: Leaflet popups stop clicks from bubbling up to the document.
  document.addEventListener('click', (event) => {
    const button = event.target instanceof Element ? event.target.closest('[data-favorite-stop]') : null;
    if (!button) return;
    event.preventDefault();
    const saved = toggleFavoriteStop(button.dataset.favoriteStop);
    const bg = /[А-Яа-я]/.test(button.textContent);
    button.setAttribute('aria-pressed', String(saved));
    button.querySelector('.fav-star').textContent = saved ? '★' : '☆';
    button.querySelector('.fav-text').textContent = saved
      ? (bg ? 'Премахни от любими' : 'Remove favorite')
      : (bg ? 'Добави в любими' : 'Add favorite');
    button.classList.remove('fav-pop');
    void button.offsetWidth; // restart the animation on repeated taps
    if (saved) button.classList.add('fav-pop');
    toast(saved ? 'Stop added to favorites.' : 'Stop removed from favorites.', saved ? 'Спирката е добавена в любими.' : 'Спирката е премахната от любими.');
  }, true);

  document.addEventListener('click', (event) => {
    const target = event.target instanceof Element ? event.target : null;
    if (!target) return;
    const focusButton = target.closest('[data-focus-stop]');
    if (focusButton) {
      event.preventDefault();
      const stopId = focusButton.dataset.focusStop;
      dialog?.close();
      api()?.focusStop(stopId);
      return;
    }
    const removeButton = target.closest('[data-remove-favorite]');
    if (removeButton) {
      event.preventDefault();
      toggleFavoriteStop(removeButton.dataset.removeFavorite);
      api()?.renderStops();
      return;
    }
  });

  document.addEventListener('sofia-motion:vehicles', (event) => recordVehicleHistory(event.detail?.vehicles || [], event.detail?.source, event.detail?.feedTimestamp));
  document.addEventListener('sofia-motion:stops', renderFavorites);
  document.addEventListener('sofia-motion:arrivals', (event) => checkFavoriteArrivals(event.detail?.arrivalsByStop || new Map()));
  document.addEventListener('sofia-motion:vehicle-selected', (event) => updateHistoryUI(event.detail?.vehicle || null));
  document.addEventListener('sofia-motion:vehicle-cleared', () => updateHistoryUI(null));
  document.addEventListener('sofia-motion:language', updateFeatureText);

  applyTheme(theme, false);
  document.body.classList.toggle('power-save', batterySaverEnabled);
  api()?.setBatterySaver(batterySaverEnabled);
  initializeServiceWorker();
  updateFeatureText();

  window.SofiaMotionFeatures = { isFavoriteStop, toggleFavoriteStop };
})();
