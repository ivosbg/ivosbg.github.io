(() => {
  'use strict';

  const SOFIA = [42.6977, 23.3219];
  const STATIC_PAGES = true;
  const REFRESH_MS = 20_000;
  const DIRECT_FEED_URL = 'https://gtfs.sofiatraffic.bg/api/v1/vehicle-positions';
  const SNAPSHOT_STORAGE_KEY = 'sofia-motion-last-vehicles-v1';

  function apiUrl(endpoint) {
    return `/data/${endpoint}.json?cache=${Date.now()}`;
  }
  const $ = (id) => document.getElementById(id);

  const els = {
    liveState: $('liveState'), liveLabel: $('liveLabel'), total: $('totalVehicles'),
    sidePanel: document.querySelector('.side-panel'), mobilePanelToggle: $('mobilePanelToggle'),
    mobileFleetCount: $('mobileFleetCount'),
    buses: $('busCount'), trams: $('tramCount'), trolleys: $('trolleyCount'), metros: $('metroCount'), languageToggle: $('languageToggle'), mobileNav: $('mobileNav'),
    search: $('searchInput'), refresh: $('refreshBtn'), list: $('vehicleList'),
    listCount: $('listCount'), allCount: $('allCount'), fresh: $('freshBadge'),
    updated: $('updatedAt'), card: $('vehicleCard'), detailMode: $('detailMode'),
    detailRoute: $('detailRoute'), detailType: $('detailType'), detailId: $('detailId'),
    detailTime: $('detailTime'), detailExtra: $('detailExtra'),
    closeCard: $('closeCard'), focusVehicle: $('focusVehicle'),
    cityFocus: $('cityFocus'), zoomIn: $('zoomIn'), zoomOut: $('zoomOut'),
    cyclingToggle: $('cyclingToggle'), stopsToggle: $('stopsToggle'), aboutBtn: $('aboutBtn'), aboutDialog: $('aboutDialog'),
    toast: $('toast'),
  };

  let map;
  let vehicleData = [];
  let markerById = new Map();
  let selectedVehicle = null;
  let modeFilter = 'all';
  let searchTerm = '';
  let firstFitDone = false;
  let cyclingLayer = null;
  let cyclingLoaded = false;
  let stopsData = null;
  let stopsGroup = null;
  let stopsOn = false;
  let toastTimer = null;
  let refreshTimer = null;
  let lastFeedTimestamp = null;
  let routeInfoById = new Map();
  let routeShapesByTrip = {};
  let selectedRouteLayer = null;
  let selectedRouteCasing = null;
  let selectedRouteArrow = null;
  let directFetchInFlight = false;
  let myLocationMarker = null;
  let myLocationAccuracy = null;
  let userCenteredMap = false;
  let arrivalsByStop = new Map();
  let batterySaverMode = false;
  let lastArrivalsRefreshAt = 0;
  const stopMarkersById = new Map();
  let vehicleHistoryLayer = null;
  let language = (() => { try { return localStorage.getItem('sofia-motion-language') || 'en'; } catch (_) { return 'en'; } })();

  // Bind this control immediately, independently of map initialization.
  // This guarantees language switching even if an optional map feature fails.
  if (els.languageToggle && !els.languageToggle.dataset.languageBound) {
    els.languageToggle.dataset.languageBound = 'true';
    els.languageToggle.addEventListener('click', (event) => {
      event.preventDefault();
      applyLanguage(language === 'en' ? 'bg' : 'en');
    });
  }

  const MODE = {
    bus: { label: 'Bus', color: '#67d5bd', glyph: 'B' },
    tram: { label: 'Tram', color: '#f0b66f', glyph: 'T' },
    trolley: { label: 'Trolleybus', color: '#9eafff', glyph: 'TB' },
    metro: { label: 'Metro', color: '#c19cff', glyph: 'M' },
    other: { label: 'Public transport', color: '#b7c1bd', glyph: '•' },
  };

  // GTFS route_type is the authoritative way to determine vehicle family.
  // This avoids guessing from private/internal route_id prefixes.
  function modeFromRoute(routeId, routeType) {
    const type = Number(routeType);
    if (type === 0 || type === 5) return 'tram';
    if (type === 1 || type === 12) return 'metro';
    if (type === 11) return 'trolley';
    if (type === 3) return 'bus';
    const route = String(routeId || '').toUpperCase().replace(/^SOFIA:/, '');
    if (route.startsWith('TM')) return 'tram';
    if (route.startsWith('TB')) return 'trolley';
    if (route.startsWith('M')) return 'metro';
    if (route.startsWith('A')) return 'bus';
    return 'other';
  }

  function normalizedRouteId(value) {
    return String(value || '').trim().replace(/^SOFIA:/i, '').toUpperCase();
  }

  function rememberRouteLookup(vehicles) {
    for (const vehicle of vehicles || []) {
      const key = normalizedRouteId(vehicle.routeId);
      if (!key) continue;
      if (vehicle.routeNumber || vehicle.routeType != null || vehicle.routeName) {
        const previous = routeInfoById.get(key) || {};
        routeInfoById.set(key, {
          routeNumber: vehicle.routeNumber ? String(vehicle.routeNumber) : previous.routeNumber || null,
          routeType: vehicle.routeType != null ? vehicle.routeType : previous.routeType ?? null,
          routeName: vehicle.routeName || previous.routeName || '',
        });
      }
    }
  }

  function routeLabel(vehicle) {
    // routeNumber is supplied by the scheduled static build after joining
    // GTFS-RT trip.route_id with static GTFS routes.txt route_short_name.
    return vehicle.routeNumber ? String(vehicle.routeNumber) : '—';
  }

  function escapeHtml(value) {
    return String(value ?? '').replace(/[&<>"']/g, (char) => ({
      '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;',
    })[char]);
  }

  function showToast(message) {
    els.toast.textContent = message;
    els.toast.classList.add('visible');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => els.toast.classList.remove('visible'), 3000);
  }

  function setConnection(state, label) {
    els.liveState.className = `live-state ${state}`;
    els.liveLabel.textContent = language === 'bg' ? ({'CONNECTING TO LIVE FEED':'СВЪРЗВАНЕ С ДАННИТЕ','LIVE FEED CONNECTED':'ВРЪЗКАТА Е АКТИВНА','LIVE FEED UNAVAILABLE':'НЯМА ВРЪЗКА С ДАННИТЕ','PUBLISHED DATA SNAPSHOT':'ПУБЛИКУВАНИ ДАННИ','LIVE DATA CONNECTED':'ВРЪЗКАТА Е АКТИВНА','SAVED SNAPSHOT · RECONNECTING':'ЗАПАЗЕНИ ДАННИ · ПОВТОРЕН ОПИТ'}[label] || label) : label;
  }

  function formatTime(epoch) {
    if (!epoch) return '—';
    const date = new Date(Number(epoch) * 1000);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function timeAgo(epoch) {
    if (!epoch) return language === 'bg' ? 'няма данни за времето' : 'time not supplied';
    const diff = Math.max(0, Math.round(Date.now() - Number(epoch) * 1000));
    if (diff < 60_000) {
      const n = Math.max(1, Math.round(diff / 1000));
      return language === 'bg' ? `${n} сек. преди` : `${n} sec ago`;
    }
    if (diff < 3_600_000) {
      const n = Math.round(diff / 60_000);
      return language === 'bg' ? `${n} мин. преди` : `${n} min ago`;
    }
    const n = Math.round(diff / 3_600_000);
    return language === 'bg' ? `${n} ч. преди` : `${n} hr ago`;
  }

  function vehicleSpeed(vehicle) {
    if (!Number.isFinite(vehicle.speedMps) || vehicle.speedMps < 0) return '';
    const speedKmh = vehicle.speedMps * 3.6;
    // GTFS-RT can occasionally contain GPS spikes; discard implausible city-vehicle speeds.
    if (!Number.isFinite(speedKmh) || speedKmh > 100) return '';
    return `${Math.round(speedKmh)} km/h`;
  }

  function createIcon(vehicle) {
    const mode = MODE[vehicle.mode] || MODE.other;
    const label = routeLabel(vehicle) === '—' ? mode.glyph : routeLabel(vehicle);
    const isMetro = vehicle.mode === 'metro';
    const width = isMetro ? 68 : Math.max(34, Math.min(58, 16 + label.length * 8));
    const height = isMetro ? 68 : 28;
    const html = `<span class="vehicle-pin ${vehicle.mode}" aria-label="${escapeHtml(mode.label)} ${escapeHtml(label)}"><i>${escapeHtml(label)}</i></span>`;
    return L.divIcon({ className: 'vehicle-icon-wrap', html, iconSize: [width, height], iconAnchor: [width / 2, height / 2] });
  }

  function initMap() {
    map = L.map('map', { zoomControl: false, preferCanvas: true, zoomSnap: 0.5 }).setView(SOFIA, 13);
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
    }).addTo(map);
    L.control.scale({ imperial: false, position: 'bottomright', maxWidth: 100 }).addTo(map);
    setTimeout(() => map.invalidateSize(), 100);
    window.addEventListener('resize', () => map.invalidateSize());
  }

  function isVisible(vehicle) {
    const modeMatch = modeFilter === 'all' || vehicle.mode === modeFilter;
    if (!modeMatch) return false;
    if (!searchTerm) return true;
    const haystack = `${routeLabel(vehicle)} ${vehicle.routeId} ${vehicle.id} ${vehicle.label} ${vehicle.tripId}`.toLowerCase();
    return haystack.includes(searchTerm);
  }

  function visibleVehicles() {
    return vehicleData.filter(isVisible);
  }

  function renderStats() {
    const counts = vehicleData.reduce((acc, vehicle) => {
      acc[vehicle.mode] = (acc[vehicle.mode] || 0) + 1;
      return acc;
    }, {});
    els.total.textContent = vehicleData.length.toLocaleString();
    els.buses.textContent = (counts.bus || 0).toLocaleString();
    els.trams.textContent = (counts.tram || 0).toLocaleString();
    els.trolleys.textContent = (counts.trolley || 0).toLocaleString();
    if (els.metros) els.metros.textContent = (counts.metro || 0).toLocaleString();
    els.allCount.textContent = vehicleData.length.toLocaleString();
    if (els.mobileFleetCount) els.mobileFleetCount.textContent = `${vehicleData.length.toLocaleString()} vehicles`;
  }

  function createVehicleRow(vehicle) {
    const mode = MODE[vehicle.mode] || MODE.other;
    const route = routeLabel(vehicle);
    const speed = vehicleSpeed(vehicle);
    const selected = selectedVehicle?.id === vehicle.id ? ' selected' : '';
    const row = document.createElement('button');
    row.className = `vehicle-row${selected}`;
    row.type = 'button';
    row.dataset.vehicleId = vehicle.id;
    row.innerHTML = `
      <span class="row-mode ${vehicle.mode}">${mode.glyph}</span>
      <span class="row-main"><strong>${escapeHtml(route)}</strong><small>${escapeHtml(mode.label)} · ${escapeHtml(vehicle.label || vehicle.id)}</small></span>
      <span class="row-right"><strong>${speed || 'LIVE'}</strong><small>${escapeHtml(timeAgo(vehicle.timestamp))}</small></span>
    `;
    row.addEventListener('click', () => selectVehicle(vehicle.id, true));
    return row;
  }

  function renderList() {
    // The fleet panel is hidden on phones; skip creating its invisible vehicle rows.
    if (window.matchMedia('(max-width: 600px)').matches) return;
    const filtered = visibleVehicles().sort((a, b) => {
      const aRoute = routeLabel(a);
      const bRoute = routeLabel(b);
      return aRoute.localeCompare(bRoute, undefined, { numeric: true }) || a.label.localeCompare(b.label);
    });
    els.list.replaceChildren();
    els.listCount.textContent = `${filtered.length.toLocaleString()} shown`;
    if (!vehicleData.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state';
      empty.innerHTML = '<strong>No live positions received</strong><span>When the official feed responds, real buses, trams and trolleybuses will appear here. No sample vehicles are added.</span>';
      els.list.append(empty);
      return;
    }
    if (!filtered.length) {
      const empty = document.createElement('div');
      empty.className = 'empty-state compact-empty';
      empty.innerHTML = '<strong>No matches</strong><span>Try another route number or vehicle ID.</span>';
      els.list.append(empty);
      return;
    }
    const fragment = document.createDocumentFragment();
    filtered.forEach((vehicle) => fragment.append(createVehicleRow(vehicle)));
    els.list.append(fragment);
  }

  // One shared animation loop avoids one requestAnimationFrame loop per vehicle.
  const markerAnimations = new Map();
  let markerAnimationFrame = null;

  function runMarkerAnimations(timestamp) {
    markerAnimationFrame = null;
    for (const [marker, animation] of markerAnimations) {
      if (!marker._map) { markerAnimations.delete(marker); continue; }
      if (animation.startedAt === null) animation.startedAt = timestamp;
      const progress = Math.min(1, (timestamp - animation.startedAt) / animation.duration);
      const eased = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      marker.setLatLng([
        animation.start.lat + (animation.target.lat - animation.start.lat) * eased,
        animation.start.lng + (animation.target.lng - animation.start.lng) * eased,
      ]);
      if (progress >= 1) markerAnimations.delete(marker);
    }
    if (markerAnimations.size) markerAnimationFrame = requestAnimationFrame(runMarkerAnimations);
  }

  function animateMarkerTo(marker, latitude, longitude) {
    const target = L.latLng(latitude, longitude);
    const current = marker.getLatLng();
    const distance = current.distanceTo(target);
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    const onScreen = map.getBounds().pad(0.2).contains(target);
    if (batterySaverMode || reduceMotion || document.hidden || !onScreen || distance < 3) {
      markerAnimations.delete(marker);
      marker.setLatLng(target);
      return;
    }
    markerAnimations.set(marker, {
      start: current, target,
      duration: Math.min(1200, Math.max(450, distance * 10)),
      startedAt: null,
    });
    if (markerAnimationFrame === null) markerAnimationFrame = requestAnimationFrame(runMarkerAnimations);
  }

  function renderMarkers() {
    const visibleIds = new Set();
    for (const vehicle of visibleVehicles()) {
      visibleIds.add(vehicle.id);
      let marker = markerById.get(vehicle.id);
      const iconKey = `${vehicle.mode}:${routeLabel(vehicle)}`;
      const tooltipKey = `${routeLabel(vehicle)} · ${vehicle.label}`;
      if (!marker) {
        marker = L.marker([vehicle.latitude, vehicle.longitude], { icon: createIcon(vehicle), keyboard: true, title: `${MODE[vehicle.mode]?.label || 'Vehicle'} ${routeLabel(vehicle)} · ${vehicle.label}` });
        marker._motionIconKey = iconKey;
        marker._motionTooltipKey = tooltipKey;
        marker.bindTooltip(`<strong>${escapeHtml(routeLabel(vehicle))}</strong> · ${escapeHtml(vehicle.label)}`, { direction: 'top', offset: [0, -13], opacity: 0.96, className: 'route-tooltip' });
        marker.on('click', () => selectVehicle(vehicle.id, false));
        marker.addTo(map);
        markerById.set(vehicle.id, marker);
      } else {
        animateMarkerTo(marker, vehicle.latitude, vehicle.longitude);
        if (marker._motionIconKey !== iconKey) {
          marker.setIcon(createIcon(vehicle));
          marker._motionIconKey = iconKey;
        }
        if (marker._motionTooltipKey !== tooltipKey) {
          marker.setTooltipContent(`<strong>${escapeHtml(routeLabel(vehicle))}</strong> · ${escapeHtml(vehicle.label)}`);
          marker._motionTooltipKey = tooltipKey;
        }
      }
      const isSelected = selectedVehicle?.id === vehicle.id;
      if (marker._motionSelected !== isSelected) {
        marker.setZIndexOffset(isSelected ? 1000 : 0);
        marker.getElement()?.classList.toggle('vehicle-marker-selected', isSelected);
        marker._motionSelected = isSelected;
      }
    }
    for (const [id, marker] of markerById) {
      if (!visibleIds.has(id)) {
        markerAnimations.delete(marker);
        map.removeLayer(marker);
        markerById.delete(id);
      }
    }
    if (!markerAnimations.size && markerAnimationFrame !== null) {
      cancelAnimationFrame(markerAnimationFrame);
      markerAnimationFrame = null;
    }
  }

  function renderAll() {
    renderStats();
    renderList();
    renderMarkers();
  }

  // On phones the fleet panel is a fixed, collapsed header bar (map only): it cannot be opened.
  function setMobilePanelCollapsed(collapsed) {
    if (!els.mobilePanelToggle || !els.sidePanel) return;
    els.sidePanel.classList.toggle('is-collapsed', collapsed);
    window.setTimeout(() => map.invalidateSize(), 190);
  }


  function showMyLocation() {
    if (!navigator.geolocation) {
      showToast('Location is not supported by this browser.');
      return;
    }
    if (els.cityFocus.dataset.locating === 'true') return;

    els.cityFocus.dataset.locating = 'true';
    els.cityFocus.classList.add('is-locating');
    els.cityFocus.setAttribute('aria-busy', 'true');
    const finishLocationRequest = () => {
      delete els.cityFocus.dataset.locating;
      els.cityFocus.classList.remove('is-locating');
      els.cityFocus.removeAttribute('aria-busy');
    };
    showToast('Finding your location… Allow location access if your browser asks.');

    navigator.geolocation.getCurrentPosition((position) => {
      finishLocationRequest();
      const latitude = Number(position.coords.latitude);
      const longitude = Number(position.coords.longitude);
      const accuracy = Number(position.coords.accuracy);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        showToast('Your browser returned an invalid location. Please try again.');
        return;
      }

      const point = [latitude, longitude];
      const accuracyRadius = Number.isFinite(accuracy) && accuracy > 0
        ? Math.max(8, Math.min(accuracy, 5000))
        : 40;

      if (!myLocationAccuracy) {
        myLocationAccuracy = L.circle(point, {
          radius: accuracyRadius,
          color: '#3188f5',
          weight: 1.5,
          opacity: 0.72,
          fillColor: '#3188f5',
          fillOpacity: 0.12,
          interactive: false,
        }).addTo(map);
      } else {
        myLocationAccuracy.setLatLng(point);
        myLocationAccuracy.setRadius(accuracyRadius);
      }

      if (!myLocationMarker) {
        myLocationMarker = L.marker(point, {
          icon: L.divIcon({
            className: 'my-location-icon-wrap',
            html: '<span class="my-location-pulse"><i></i></span>',
            iconSize: [32, 32],
            iconAnchor: [16, 16],
          }),
          keyboard: false,
          interactive: false,
          zIndexOffset: 2500,
          title: 'Your location',
        }).addTo(map);
      } else {
        myLocationMarker.setLatLng(point);
      }

      userCenteredMap = true;
      firstFitDone = true;
      const targetZoom = Math.min(18, Math.max(map.getZoom(), 16));
      map.flyTo(point, targetZoom, { duration: 0.85 });
      els.cityFocus.classList.add('is-active');
      const accuracyText = Number.isFinite(accuracy) && accuracy > 0
        ? ' (accuracy about ' + Math.round(accuracy) + ' m)'
        : '';
      showToast('Your location is shown on the map' + accuracyText + '. It is not saved by this site.');
    }, (error) => {
      finishLocationRequest();
      let message = 'Could not get your location. Please try again.';
      if (error.code === error.PERMISSION_DENIED) {
        message = 'Location permission was denied. Allow location access in your browser settings, then try again.';
      } else if (error.code === error.POSITION_UNAVAILABLE) {
        message = 'Your location is temporarily unavailable. Check your device location settings.';
      } else if (error.code === error.TIMEOUT) {
        message = 'Finding your location took too long. Please try again.';
      }
      showToast(message);
    }, {
      enableHighAccuracy: true,
      timeout: 15000,
      maximumAge: 10000,
    });
  }

  function vehicleModeName(mode) {
    const names = { bus: ['Bus', 'Автобус'], tram: ['Tram', 'Трамвай'], trolley: ['Trolleybus', 'Тролейбус'], metro: ['Metro', 'Метро'], other: ['Vehicle', 'Превозно средство'] };
    return (names[mode] || names.other)[language === 'bg' ? 1 : 0];
  }


  function clearSelectedRoute() {
    if (selectedRouteLayer) map.removeLayer(selectedRouteLayer);
    if (selectedRouteCasing) map.removeLayer(selectedRouteCasing);
    if (selectedRouteArrow) map.removeLayer(selectedRouteArrow);
    selectedRouteLayer = selectedRouteCasing = selectedRouteArrow = null;
  }

  function drawSelectedRoute(vehicle) {
    clearSelectedRoute();
    const shapeId = routeShapesByTrip?.tripToShape?.[vehicle.tripId];
    const points = shapeId ? routeShapesByTrip?.shapes?.[shapeId] : null;
    if (!Array.isArray(points) || points.length < 2) {
      showToast(language === 'bg' ? 'Няма налично GPS трасе за този курс.' : 'No official route geometry is available for this trip.');
      return;
    }
    const modeColor = (MODE[vehicle.mode] || MODE.other).color;
    const rawColor = String(vehicle.routeColor || '').replace(/^#/, '');
    const color = /^[0-9a-f]{6}$/i.test(rawColor) ? '#' + rawColor : modeColor;
    const latLngs = points.filter(point => Array.isArray(point) && point.length >= 2
      && Number.isFinite(Number(point[0])) && Number.isFinite(Number(point[1])));
    if (latLngs.length < 2) return;
    selectedRouteCasing = L.polyline(latLngs, {
      color: '#ffffff', weight: 10, opacity: 0.9, lineCap: 'round', lineJoin: 'round',
      interactive: false,
    }).addTo(map);
    selectedRouteLayer = L.polyline(latLngs, {
      color, weight: 6, opacity: 0.98, lineCap: 'round', lineJoin: 'round',
      interactive: false,
    }).addTo(map);
    const a = latLngs[latLngs.length - 2], b = latLngs[latLngs.length - 1];
    const rad = value => value * Math.PI / 180;
    const y = Math.sin(rad(b[1] - a[1])) * Math.cos(rad(b[0]));
    const x = Math.cos(rad(a[0])) * Math.sin(rad(b[0])) -
      Math.sin(rad(a[0])) * Math.cos(rad(b[0])) * Math.cos(rad(b[1] - a[1]));
    const bearing = (Math.atan2(y, x) * 180 / Math.PI + 360) % 360;
    selectedRouteArrow = L.marker(b, {
      interactive: false, keyboard: false, zIndexOffset: 1800,
      icon: L.divIcon({
        className: 'route-direction-icon',
        html: '<span style="display:block;color:' + color + ';font-size:25px;line-height:25px;font-weight:900;text-shadow:-2px -2px 0 #fff,2px -2px 0 #fff,-2px 2px 0 #fff,2px 2px 0 #fff;transform:rotate(' + bearing.toFixed(1) + 'deg)">➤</span>',
        iconSize: [28, 28], iconAnchor: [14, 14],
      }),
    }).addTo(map);
    const destination = vehicle.tripEndStop || (language === 'bg' ? 'Крайна спирка' : 'Final stop');
    selectedRouteArrow.bindTooltip((language === 'bg' ? 'Посока: ' : 'Towards: ') + escapeHtml(destination), {
      direction: 'top', offset: [0, -12],
    });
  }

  function selectVehicle(id, pan) {
    const vehicle = vehicleData.find(item => item.id === id);
    if (!vehicle) return;
    selectedVehicle = vehicle;
    drawSelectedRoute(vehicle);
    if (window.matchMedia('(max-width: 600px)').matches) setMobilePanelCollapsed(true);
    const mode = MODE[vehicle.mode] || MODE.other;
    els.detailMode.textContent = language === 'bg' ? `НА ЖИВО · ${vehicleModeName(vehicle.mode).toLocaleUpperCase('bg')}` : `LIVE ${mode.label.toUpperCase()}`;
    els.detailRoute.textContent = routeLabel(vehicle);
    els.detailType.textContent = vehicleModeName(vehicle.mode);
    els.detailId.textContent = vehicle.label || vehicle.id;
    els.detailTime.textContent = timeAgo(vehicle.timestamp);
    const speed = vehicleSpeed(vehicle);
    const bearing = Number.isFinite(vehicle.bearing) ? `${Math.round(vehicle.bearing)}° bearing` : '';
    const odometer = Number.isFinite(vehicle.odometerMeters) && vehicle.odometerMeters > 0
      ? `${language === 'bg' ? 'Одометър в GTFS' : 'GTFS odometer'}: ${(vehicle.odometerMeters / 1000).toLocaleString(language === 'bg' ? 'bg-BG' : 'en-US', { maximumFractionDigits: 1 })} km`
      : '';
    const direction = (vehicle.tripStartStop || vehicle.tripEndStop)
      ? (language === 'bg'
        ? 'Маршрут: ' + (vehicle.tripStartStop || '—') + ' → ' + (vehicle.tripEndStop || '—')
        : 'Route: ' + (vehicle.tripStartStop || '—') + ' → ' + (vehicle.tripEndStop || '—'))
      : '';
    els.detailExtra.textContent = [direction, speed, bearing ? (language === 'bg' ? `${Math.round(vehicle.bearing)}° посока` : bearing) : '', odometer, `${language === 'bg' ? 'Курс' : 'Trip'} ${vehicle.tripId || (language === 'bg' ? 'няма данни' : 'not supplied')}`].filter(Boolean).join(' · ');
    els.card.classList.remove('hidden');
    renderList();
    renderMarkers();
    document.dispatchEvent(new CustomEvent('sofia-motion:vehicle-selected', { detail: { vehicle } }));
    if (pan) map.flyTo([vehicle.latitude, vehicle.longitude], Math.max(map.getZoom(), 15), { duration: 0.7 });
  }

  function restoreCachedSnapshot() {
    try {
      const cached = JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY) || 'null');
      if (!cached || !Array.isArray(cached.vehicles) || cached.vehicles.length === 0) return false;
      rememberRouteLookup(cached.vehicles);
      routeShapesByTrip = cached.shapes && typeof cached.shapes === 'object' ? cached.shapes : {};
      vehicleData = cached.vehicles.map((vehicle) => ({
        ...vehicle,
        mode: modeFromRoute(vehicle.routeId, vehicle.routeType),
        routeNumber: vehicle.routeNumber ? String(vehicle.routeNumber) : null,
      }));
      lastFeedTimestamp = cached.feedTimestamp || null;
      renderAll();
      document.dispatchEvent(new CustomEvent('sofia-motion:vehicles', { detail: { vehicles: vehicleData, source: 'cached', feedTimestamp: lastFeedTimestamp } }));
      if (!firstFitDone) {
        const bounds = L.latLngBounds(vehicleData.map(v => [v.latitude, v.longitude]));
        if (bounds.isValid()) map.fitBounds(bounds.pad(0.08), { maxZoom: 14, animate: false });
        firstFitDone = true;
      }
      setConnection('stale', 'SAVED SNAPSHOT · RECONNECTING');
      els.fresh.textContent = 'SAVED SNAPSHOT';
      els.updated.textContent = formatTime(lastFeedTimestamp);
      return true;
    } catch (error) {
      // Local storage may be unavailable in private or restricted browsing modes.
      return false;
    }
  }

  async function loadSnapshot({ manual = false } = {}) {
    if (manual) els.refresh.classList.add('spinning');
    try {
      const url = apiUrl('vehicles');
      const response = await fetch(url, { cache: 'no-store' });
      const contentType = response.headers.get('content-type') || '';
      if (!response.ok) throw new Error(`HTTP ${response.status} while loading ${url}`);
      if (!contentType.toLowerCase().includes('application/json')) {
        throw new Error(`Expected JSON from ${url}, received ${contentType || 'unknown content type'}`);
      }
      const data = await response.json();
      if (data.error) throw new Error(data.error);
      if (!Array.isArray(data.vehicles)) throw new Error('The published snapshot is missing its vehicles array.');
      const incoming = data.vehicles;
      routeShapesByTrip = data.shapes && typeof data.shapes === 'object' ? data.shapes : {};
      rememberRouteLookup(incoming);
      if (incoming.length === 0 && vehicleData.length > 0) {
        throw new Error('The new snapshot has no vehicles; keeping the last non-empty snapshot.');
      }
      vehicleData = incoming.map((vehicle) => ({
        ...vehicle,
        mode: modeFromRoute(vehicle.routeId, vehicle.routeType),
        routeNumber: vehicle.routeNumber ? String(vehicle.routeNumber) : null,
      }));
      lastFeedTimestamp = data.feedTimestamp || null;
      if (vehicleData.length > 0) {
        try {
          localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify({
            feedTimestamp: lastFeedTimestamp,
            vehicles: incoming,
            shapes: routeShapesByTrip,
          }));
        } catch (storageError) {
          // The live map still works when local storage is unavailable or full.
        }
      }
      renderAll();
      document.dispatchEvent(new CustomEvent('sofia-motion:vehicles', { detail: { vehicles: vehicleData, source: 'snapshot', feedTimestamp: lastFeedTimestamp } }));
      const freshness = lastFeedTimestamp ? Date.now() - lastFeedTimestamp * 1000 : null;
      const staleAfter = STATIC_PAGES ? 8 * 60_000 : 180_000;
      if (freshness != null && freshness > staleAfter) {
        setConnection('stale', STATIC_PAGES ? 'PUBLISHED DATA IS AGING' : 'FEED MAY BE STALE');
      } else {
        const liveLabel = data.routeLookupAvailable ? 'LIVE DATA CONNECTED' : 'LIVE · LINE NUMBERS UNAVAILABLE';
        setConnection('connected', STATIC_PAGES ? 'PUBLISHED DATA SNAPSHOT' : liveLabel);
      }
      els.fresh.textContent = freshness != null && freshness >= 0
        ? (STATIC_PAGES ? `${Math.round(freshness / 60_000)}M SNAPSHOT` : (freshness < 60_000 ? 'FRESH' : `${Math.round(freshness / 60_000)}M OLD`))
        : (STATIC_PAGES ? 'SNAPSHOT' : 'LIVE');
      els.updated.textContent = formatTime(lastFeedTimestamp);
      if (!data.routeLookupAvailable && manual) {
        showToast('Vehicle positions loaded, but official route numbers could not be matched.');
      }
      if (!firstFitDone && !userCenteredMap && vehicleData.length) {
        const bounds = L.latLngBounds(vehicleData.map(v => [v.latitude, v.longitude]));
        if (bounds.isValid()) map.fitBounds(bounds.pad(0.08), { maxZoom: 14, animate: false });
        firstFitDone = true;
      }
      if (selectedVehicle) {
        const newerSelected = vehicleData.find(item => item.id === selectedVehicle.id);
        if (newerSelected) selectVehicle(newerSelected.id, false);
        else { selectedVehicle = null; els.card.classList.add('hidden'); document.dispatchEvent(new CustomEvent('sofia-motion:vehicle-cleared')); }
      }
      if (manual) showToast(STATIC_PAGES
        ? `Loaded the latest published snapshot: ${vehicleData.length} vehicles. New source data is published about every 5 minutes.`
        : `${vehicleData.length} live vehicles received from Sofia Traffic`);
    } catch (error) {
      if (vehicleData.length) {
        setConnection('stale', STATIC_PAGES ? 'SHOWING LAST SAVED SNAPSHOT' : 'SHOWING LAST VEHICLE DATA');
        els.fresh.textContent = 'UPDATE FAILED';
        els.updated.textContent = formatTime(lastFeedTimestamp);
      } else {
        setConnection('error', STATIC_PAGES ? 'PUBLISHED SNAPSHOT UNAVAILABLE' : 'LIVE FEED UNAVAILABLE');
        els.fresh.textContent = 'OFFLINE';
        els.updated.textContent = 'Not connected';
        els.list.innerHTML = `<div class="empty-state error-empty"><strong>${STATIC_PAGES ? 'Could not load published snapshot' : 'Could not load live locations'}</strong><span>${escapeHtml(error.message)}<br/>Check your internet connection and refresh.</span></div>`;
      }
      if (manual) showToast(`Snapshot refresh failed: ${error.message}`);
    } finally {
      els.refresh.classList.remove('spinning');
    }
  }


  // Minimal GTFS-Realtime protobuf reader for the fields used by this map.
  // Wire types 0, 1, 2 and 5 are supported; unknown fields are safely skipped.
  function readProtoFields(input) {
    const bytes = input instanceof Uint8Array ? input : new Uint8Array(input);
    const fields = new Map();
    let offset = 0;

    function readVarint() {
      let value = 0n;
      let shift = 0n;
      for (let index = 0; index < 10; index += 1) {
        if (offset >= bytes.length) throw new Error('Truncated GTFS-Realtime protobuf varint.');
        const byte = bytes[offset++];
        value |= BigInt(byte & 0x7f) << shift;
        if ((byte & 0x80) === 0) return Number(value);
        shift += 7n;
      }
      throw new Error('Invalid GTFS-Realtime protobuf varint.');
    }

    while (offset < bytes.length) {
      const key = readVarint();
      const fieldNumber = Math.floor(key / 8);
      const wireType = key % 8;
      if (!fieldNumber) throw new Error('Invalid GTFS-Realtime protobuf field.');

      let value;
      if (wireType === 0) {
        value = readVarint();
      } else if (wireType === 1) {
        if (offset + 8 > bytes.length) throw new Error('Truncated GTFS-Realtime protobuf field.');
        value = new DataView(bytes.buffer, bytes.byteOffset + offset, 8).getFloat64(0, true);
        offset += 8;
      } else if (wireType === 2) {
        const length = readVarint();
        if (!Number.isSafeInteger(length) || length < 0 || offset + length > bytes.length) {
          throw new Error('Invalid GTFS-Realtime protobuf message length.');
        }
        value = bytes.subarray(offset, offset + length);
        offset += length;
      } else if (wireType === 5) {
        if (offset + 4 > bytes.length) throw new Error('Truncated GTFS-Realtime protobuf float.');
        value = new DataView(bytes.buffer, bytes.byteOffset + offset, 4).getFloat32(0, true);
        offset += 4;
      } else {
        throw new Error('Unsupported GTFS-Realtime protobuf wire type: ' + wireType);
      }

      if (!fields.has(fieldNumber)) fields.set(fieldNumber, []);
      fields.get(fieldNumber).push({ wireType, value });
    }
    return fields;
  }

  function protoBytes(fields, fieldNumber) {
    const item = (fields.get(fieldNumber) || []).find((entry) => entry.wireType === 2);
    return item ? item.value : null;
  }

  function protoRepeatedBytes(fields, fieldNumber) {
    return (fields.get(fieldNumber) || [])
      .filter((entry) => entry.wireType === 2)
      .map((entry) => entry.value);
  }

  function protoNumber(fields, fieldNumber) {
    const item = (fields.get(fieldNumber) || []).find((entry) => entry.wireType === 0);
    return item ? item.value : null;
  }

  function protoFloat(fields, fieldNumber) {
    const item = (fields.get(fieldNumber) || []).find((entry) => entry.wireType === 5);
    return item ? item.value : null;
  }

  function protoDouble(fields, fieldNumber) {
    const item = (fields.get(fieldNumber) || []).find((entry) => entry.wireType === 1);
    return item ? item.value : null;
  }

  function protoString(fields, fieldNumber) {
    const bytes = protoBytes(fields, fieldNumber);
    return bytes ? new TextDecoder().decode(bytes) : '';
  }

  function decodeVehicleFeed(buffer) {
    const feed = readProtoFields(buffer);
    const headerBytes = protoBytes(feed, 1);
    const header = headerBytes ? readProtoFields(headerBytes) : new Map();
    const feedTimestamp = protoNumber(header, 3);
    const vehicles = [];

    for (const entityBytes of protoRepeatedBytes(feed, 2)) {
      const entity = readProtoFields(entityBytes);
      const entityId = protoString(entity, 1);
      const vehicleBytes = protoBytes(entity, 4);
      if (!vehicleBytes) continue;

      const vehicle = readProtoFields(vehicleBytes);
      const positionBytes = protoBytes(vehicle, 2);
      if (!positionBytes) continue;
      const position = readProtoFields(positionBytes);
      const latitude = protoFloat(position, 1);
      const longitude = protoFloat(position, 2);
      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) continue;
      if (latitude < 41.5 || latitude > 43.8 || longitude < 22.0 || longitude > 24.7) continue;

      const tripBytes = protoBytes(vehicle, 1);
      const trip = tripBytes ? readProtoFields(tripBytes) : new Map();
      const vehicleDescriptorBytes = protoBytes(vehicle, 8);
      const vehicleDescriptor = vehicleDescriptorBytes ? readProtoFields(vehicleDescriptorBytes) : new Map();

      const routeIdRaw = protoString(trip, 5);
      const routeId = routeIdRaw.replace(/^SOFIA:/i, '');
      const routeInfo = routeInfoById.get(normalizedRouteId(routeId)) || {};
      const descriptorId = protoString(vehicleDescriptor, 1);
      const descriptorLabel = protoString(vehicleDescriptor, 2);
      const id = descriptorId || descriptorLabel || entityId || ('vehicle-' + (vehicles.length + 1));
      const timestamp = protoNumber(vehicle, 5);

      vehicles.push({
        id: String(id),
        label: descriptorLabel || String(id),
        routeId,
        routeNumber: routeInfo.routeNumber || null,
        routeName: routeInfo.routeName || '',
        routeType: routeInfo.routeType ?? null,
        tripId: protoString(trip, 1),
        latitude,
        longitude,
        bearing: protoFloat(position, 3),
        odometerMeters: protoDouble(position, 4),
        speedMps: protoFloat(position, 5),
        timestamp: timestamp || feedTimestamp || null,
        currentStopSequence: protoNumber(vehicle, 3),
        stopId: protoString(vehicle, 7),
        vehicleStatus: protoNumber(vehicle, 4),
      });
    }

    return { feedTimestamp, vehicles };
  }

  async function loadVehicles({ manual = false } = {}) {
    if (directFetchInFlight) return;
    directFetchInFlight = true;
    els.refresh.setAttribute('aria-busy', 'true');
    if (manual) els.refresh.classList.add('spinning');

    try {
      const response = await fetch(DIRECT_FEED_URL, {
        cache: 'no-store',
        mode: 'cors',
        credentials: 'omit',
      });
      if (!response.ok) throw new Error('HTTP ' + response.status + ' from Sofia Traffic live feed');
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength < 8) throw new Error('Sofia Traffic returned an empty or incomplete live feed.');

      const decoded = decodeVehicleFeed(buffer);
      const incoming = decoded.vehicles;
      if (incoming.length === 0 && vehicleData.length > 0) {
        throw new Error('The live feed contained no vehicle positions; keeping the last good data.');
      }

      rememberRouteLookup(incoming);
      vehicleData = incoming.map((vehicle) => ({
        ...vehicle,
        mode: modeFromRoute(vehicle.routeId, vehicle.routeType),
        routeNumber: vehicle.routeNumber ? String(vehicle.routeNumber) : null,
      }));
      lastFeedTimestamp = decoded.feedTimestamp || incoming.reduce((latest, vehicle) => {
        return Math.max(latest, Number(vehicle.timestamp) || 0);
      }, 0) || lastFeedTimestamp;

      if (vehicleData.length > 0) {
        try {
          localStorage.setItem(SNAPSHOT_STORAGE_KEY, JSON.stringify({
            feedTimestamp: lastFeedTimestamp,
            vehicles: incoming,
          }));
        } catch (storageError) {
          // The live map still works when local storage is unavailable or full.
        }
      }

      renderAll();
      document.dispatchEvent(new CustomEvent('sofia-motion:vehicles', { detail: { vehicles: vehicleData, source: 'live', feedTimestamp: lastFeedTimestamp } }));
      setConnection('connected', 'LIVE FEED CONNECTED');
      const freshness = lastFeedTimestamp ? Date.now() - lastFeedTimestamp * 1000 : null;
      els.fresh.textContent = freshness != null && freshness >= 0 && freshness < 60_000
        ? 'LIVE'
        : (freshness != null && freshness >= 0 ? Math.round(freshness / 1000) + 'S OLD' : 'LIVE');
      els.updated.textContent = formatTime(lastFeedTimestamp);

      if (!firstFitDone && !userCenteredMap && vehicleData.length) {
        const bounds = L.latLngBounds(vehicleData.map((vehicle) => [vehicle.latitude, vehicle.longitude]));
        if (bounds.isValid()) map.fitBounds(bounds.pad(0.08), { maxZoom: 14, animate: false });
        firstFitDone = true;
      }
      if (selectedVehicle) {
        const newerSelected = vehicleData.find((item) => item.id === selectedVehicle.id);
        if (newerSelected) selectVehicle(newerSelected.id, false);
        else { selectedVehicle = null; els.card.classList.add('hidden'); }
      }
      if (manual) showToast('Updated from Sofia Traffic: ' + vehicleData.length + ' live vehicles.');
    } catch (error) {
      if (vehicleData.length) {
        setConnection('stale', 'LIVE FEED RETRYING · SHOWING SAVED DATA');
        els.fresh.textContent = 'LIVE UPDATE FAILED';
        els.updated.textContent = formatTime(lastFeedTimestamp);
      } else {
        setConnection('error', 'LIVE FEED UNAVAILABLE');
        els.fresh.textContent = 'OFFLINE';
        els.updated.textContent = 'Not connected';
        els.list.innerHTML = '<div class="empty-state error-empty"><strong>Could not load live locations</strong><span>' +
          escapeHtml(error.message) + '<br/>Check your internet connection and refresh.</span></div>';
      }
      if (manual) showToast('Live feed refresh failed; keeping the last saved positions. ' + error.message);
    } finally {
      directFetchInFlight = false;
      els.refresh.classList.remove('spinning');
      els.refresh.removeAttribute('aria-busy');
    }
  }

  async function toggleCyclingLayer({ silent = false } = {}) {
    const active = els.cyclingToggle.getAttribute('aria-pressed') === 'true';
    if (active) {
      if (cyclingLayer) map.removeLayer(cyclingLayer);
      els.cyclingToggle.setAttribute('aria-pressed', 'false');
      if (!silent) showToast('Cycling layer hidden');
      return;
    }
    els.cyclingToggle.classList.add('loading');
    try {
      if (!cyclingLoaded) {
        const response = await fetch(apiUrl('cycling'), { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || data.error) throw new Error(data.error || `HTTP ${response.status}`);
        cyclingLayer = L.geoJSON(data.geojson, {
          style: () => ({ color: '#a6e3a1', weight: 4, opacity: 0.86, dashArray: '7 5' }),
          onEachFeature: (feature, layer) => {
            const properties = feature.properties || {};
            const type = properties.type || 'Built cycling path';
            const direction = properties.posoka ? ` · ${properties.posoka}` : '';
            layer.bindPopup(`<strong>${escapeHtml(type)}</strong><br/>${escapeHtml(direction)}<br/><small>SofiaPlan · source data through 01 Feb 2021</small>`);
          },
        });
        cyclingLoaded = true;
      }
      cyclingLayer.addTo(map);
      els.cyclingToggle.setAttribute('aria-pressed', 'true');
      if (!silent) showToast('Cycling infrastructure layer enabled · source data through 01 Feb 2021');
    } catch (error) {
      showToast(`Could not load cycling data: ${error.message}`);
    } finally {
      els.cyclingToggle.classList.remove('loading');
    }
  }

  // ---- Bus, tram and trolleybus stops (static GTFS snapshot) ----
  // Stop record: [id, code, name, lat, lon, buses[], trams[], trolleys[]]
  const STOPS_MIN_ZOOM = 14;
  const STOP_COLORS = { bus: '#16915f', tram: '#e4571b', trolley: '#2467e8', metro: '#8b5cf6', mixed: '#16202e', none: '#7b8798' };

  function stopColor(stop) {
    const kinds = [stop[5].length && 'bus', stop[6].length && 'tram', stop[7].length && 'trolley', (stop[8] || []).length && 'metro'].filter(Boolean);
    if ((stop[8] || []).length) return STOP_COLORS.metro;
    return STOP_COLORS[kinds.length === 1 ? kinds[0] : kinds.length ? 'mixed' : 'none'];
  }

  function stopPopup(stop) {
    const labels = language === 'bg'
      ? { Bus: 'Автобус', Tram: 'Трамвай', Trolleybus: 'Тролейбус', Metro: 'Метро' }
      : { Bus: 'Bus', Tram: 'Tram', Trolleybus: 'Trolleybus', Metro: 'Metro' };
    const groups = [['Bus', stop[5]], ['Tram', stop[6]], ['Trolleybus', stop[7]], ['Metro', stop[8] || []]]
      .filter(([, lines]) => lines.length)
      .map(([label, lines]) => `<div><strong>${labels[label]}</strong> ${lines.map(escapeHtml).join(', ')}</div>`)
      .join('');
    const code = stop[1] ? `<small>${language === 'bg' ? 'Спирка' : 'Stop'} ${escapeHtml(stop[1])}</small><br/>` : '';
    const arrivals = (arrivalsByStop.get(String(stop[0])) || []).slice(0, 4);
    const hasScheduledMetro = arrivals.some(item => item.scheduled);
    const etaTitle = language === 'bg'
      ? (hasScheduledMetro ? 'Следващи влакове · по разписание' : 'Следващи пристигания')
      : (hasScheduledMetro ? 'Next trains · scheduled' : 'Next arrivals');
    const etaEmpty = language === 'bg' ? 'Няма налично време за пристигане' : 'No arrival time available';
    const eta = arrivals.length ? '<div class="stop-arrivals"><strong>' + etaTitle + '</strong>' + arrivals.map(item => '<div><b>' + escapeHtml(item.routeNumber || '—') + '</b> · ' + escapeHtml(language === 'bg' ? ({Metro:'Метро',Bus:'Автобус',Tram:'Трамвай',Trolleybus:'Тролейбус'}[item.modeLabel] || item.modeLabel) : item.modeLabel) + (item.fromStopName && item.toStopName ? '<small class="scheduled-direction">' + escapeHtml(item.fromStopName) + ' → ' + escapeHtml(item.toStopName) + '</small>' : '') + (item.scheduled ? '<small class="scheduled-tag">' + (language === 'bg' ? 'по разписание' : 'scheduled') + '</small>' : '') + '<span>' + escapeHtml(item.minutes) + (language === 'bg' ? ' мин.' : ' min') + '</span></div>').join('') + '</div>' : '<div class="stop-arrivals-empty">' + etaEmpty + '</div>';
    const isFavorite = Boolean(window.SofiaMotionFeatures?.isFavoriteStop(stop[0]));
    const favoriteLabel = language === 'bg'
      ? (isFavorite ? '★ Премахни от любими' : '☆ Добави в любими')
      : (isFavorite ? '★ Remove favorite' : '☆ Add favorite');
    const favoriteButton = `<button type="button" class="stop-favorite-toggle" data-favorite-stop="${escapeHtml(stop[0])}" aria-pressed="${isFavorite}">${favoriteLabel}</button>`;
    return `<strong>${escapeHtml(stop[2] || 'Stop')}</strong><br/>${code}${groups}${eta}${favoriteButton}`;
  }

  function renderStops() {
    if (!stopsGroup) return;
    stopsGroup.clearLayers();
    stopMarkersById.clear();
    if (!stopsOn || !stopsData || map.getZoom() < STOPS_MIN_ZOOM) return;
    const bounds = map.getBounds().pad(0.25);
    for (const stop of stopsData) {
      if (!bounds.contains([stop[3], stop[4]])) continue;
      const isMetroStop = (stop[8] || []).length > 0;
      const radius = isMetroStop ? (map.getZoom() >= 16 ? 15 : 11) : (map.getZoom() >= 16 ? 7 : 5);
      const marker = L.circleMarker([stop[3], stop[4]], { radius, weight: isMetroStop ? 3 : 2, color: '#fff', fillColor: stopColor(stop), fillOpacity: 1 })
        .bindPopup(() => stopPopup(stop))
        .addTo(stopsGroup);
      stopMarkersById.set(String(stop[0]), marker);
    }
  }

  async function loadArrivals() {
    try {
      const response = await fetch(apiUrl('arrivals'), { cache: 'no-store' });
      const data = await response.json();
      if (!response.ok || data.error || !Array.isArray(data.arrivals)) throw new Error(data.error || 'Arrival feed unavailable');
      arrivalsByStop = new Map();
      const now = Math.floor(Date.now() / 1000);
      for (const item of data.arrivals) {
        if (!item.stopId || !Number.isFinite(Number(item.arrivalTime))) continue;
        const minutes = Math.max(0, Math.round((Number(item.arrivalTime) - now) / 60));
        if (minutes > 1440) continue;
        const list = arrivalsByStop.get(String(item.stopId)) || [];
        list.push({ ...item, minutes }); arrivalsByStop.set(String(item.stopId), list);
      }
      for (const list of arrivalsByStop.values()) list.sort((a,b) => a.minutes-b.minutes);
      document.dispatchEvent(new CustomEvent('sofia-motion:arrivals', { detail: { arrivalsByStop } }));
      if (stopsOn) renderStops();
    } catch (error) { console.info('Arrival predictions unavailable:', error.message); }
  }

  async function toggleStopsLayer({ silent = false } = {}) {
    if (stopsOn) {
      stopsOn = false;
      renderStops();
      els.stopsToggle.setAttribute('aria-pressed', 'false');
      showToast('Stops hidden');
      return;
    }
    els.stopsToggle.classList.add('loading');
    try {
      if (!stopsData) {
        const response = await fetch(apiUrl('stops'), { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || data.error) throw new Error(data.error || `HTTP ${response.status}`);
        if (!Array.isArray(data.stops)) throw new Error('unexpected stops format');
        stopsData = data.stops;
        document.dispatchEvent(new CustomEvent('sofia-motion:stops', { detail: { stops: stopsData } }));
      }
      if (!stopsGroup) stopsGroup = L.layerGroup().addTo(map);
      stopsOn = true;
      renderStops();
      els.stopsToggle.setAttribute('aria-pressed', 'true');
      if (!silent) showToast(map.getZoom() < STOPS_MIN_ZOOM ? 'Zoom in closer to see stops' : `${stopsData.length} stops on the map`);
    } catch (error) {
      showToast(`Could not load stops: ${error.message}`);
    } finally {
      els.stopsToggle.classList.remove('loading');
    }
  }

  // Liquid-glass switch behaviour (tap, drag, keyboard) for the BIKE LANES layer.
  // The switch only animates; `onToggle` is the real layer logic and owns aria-pressed.
  function setupLiquidSwitch(el, onToggle) {
    const reduceMotion = () => window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));
    const isOn = () => el.getAttribute('aria-pressed') === 'true';
    let complete = isOn() ? 100 : 0;
    let raf = 0;
    let busy = false;
    let press = null;
    let swallowClickUntil = 0;

    const paint = (value) => { complete = value; el.style.setProperty('--complete', value.toFixed(2)); };
    const setLook = (active) => { el.dataset.active = String(active); el.dataset.pressed = String(active); };

    function tween(to, ms) {
      cancelAnimationFrame(raf);
      const from = complete;
      if (reduceMotion() || from === to || ms <= 0) { paint(to); return Promise.resolve(); }
      return new Promise((resolve) => {
        const t0 = performance.now();
        const step = (now) => {
          const k = Math.min(1, (now - t0) / ms);
          paint(from + (to - from) * k);
          if (k < 1) raf = requestAnimationFrame(step); else resolve();
        };
        raf = requestAnimationFrame(step);
      });
    }

    // Finish at whatever the layer's real state is, then drop the droplet back into the thumb.
    async function settle() {
      await tween(isOn() ? 100 : 0, 120);
      await sleep(reduceMotion() ? 0 : 50);
      el.style.setProperty('--delta', 0);
      setLook(false);
    }

    async function run(wantOn, { delayed = false } = {}) {
      busy = true;
      setLook(true);
      try {
        if (delayed && !reduceMotion()) await sleep(180); // let the cap melt before sliding
        if (wantOn !== isOn()) await onToggle();
      } finally {
        await settle();
        busy = false;
      }
    }

    el.addEventListener('pointerdown', (event) => {
      if (busy || event.button !== 0 || !event.isPrimary) return;
      const rect = el.getBoundingClientRect();
      const remaining = Math.max(24, isOn() ? event.clientX - rect.left : rect.right - event.clientX);
      press = { id: event.pointerId, x: event.clientX, lastX: event.clientX, t: performance.now(), moved: false, remaining, wasOn: isOn() };
      el.setPointerCapture(event.pointerId);
      cancelAnimationFrame(raf);
      setLook(true);
    });

    el.addEventListener('pointermove', (event) => {
      if (!press || event.pointerId !== press.id) return;
      const dx = event.clientX - press.x;
      if (!press.moved && Math.abs(dx) > 4) press.moved = true;
      if (!press.moved) return;
      const progress = Math.min(1, Math.max(0, (press.wasOn ? -dx : dx) / press.remaining));
      paint(press.wasOn ? 100 * (1 - progress) : 100 * progress);
      el.style.setProperty('--delta', Math.min(Math.abs(event.clientX - press.lastX), 12));
      press.lastX = event.clientX;
    });

    const release = (event) => {
      if (!press || event.pointerId !== press.id) return;
      const p = press;
      press = null;
      swallowClickUntil = performance.now() + 400; // the click that follows a pointer gesture is already handled
      if (el.hasPointerCapture(event.pointerId)) el.releasePointerCapture(event.pointerId);
      el.style.setProperty('--delta', 0);
      if (event.type === 'pointercancel') { busy = true; settle().finally(() => { busy = false; }); return; }
      if (p.moved) { run(complete >= 50); return; }
      if (performance.now() - p.t <= 250) { run(!p.wasOn, { delayed: true }); return; }
      busy = true; settle().finally(() => { busy = false; }); // long press without dragging: just peek
    };
    el.addEventListener('pointerup', release);
    el.addEventListener('pointercancel', release);

    // Keyboard (Enter / Space) and assistive tech arrive as clicks with no pointer gesture.
    el.addEventListener('click', (event) => {
      if (busy || performance.now() < swallowClickUntil) return;
      run(!isOn(), { delayed: true });
    });

    paint(complete);
    setLook(false);
    // Glide to the layer's real state after it was changed from code (e.g. on by default).
    return { sync: () => tween(isOn() ? 100 : 0, 350) };
  }

  function bindEvents() {
    els.refresh.addEventListener('click', () => loadVehicles({ manual: true }));
    els.search.addEventListener('input', () => {
      searchTerm = els.search.value.trim().toLowerCase();
      renderList();
      renderMarkers();
    });
    document.querySelectorAll('.filter').forEach(button => {
      button.addEventListener('click', () => {
        modeFilter = button.dataset.mode;
        document.querySelectorAll('.filter').forEach(item => item.classList.toggle('active', item === button));
        renderList();
        renderMarkers();
      });
    });
    els.closeCard.addEventListener('click', () => {
      selectedVehicle = null;
      clearSelectedRoute();
      els.card.classList.add('hidden');
      document.dispatchEvent(new CustomEvent('sofia-motion:vehicle-cleared'));
      renderList();
      renderMarkers();
    });
    els.focusVehicle.addEventListener('click', () => {
      if (!selectedVehicle) return;
      map.flyTo([selectedVehicle.latitude, selectedVehicle.longitude], Math.max(map.getZoom(), 16), { duration: 0.6 });
    });
    els.cityFocus.addEventListener('click', showMyLocation);
    els.zoomIn.addEventListener('click', () => map.zoomIn());
    els.zoomOut.addEventListener('click', () => map.zoomOut());
    const cyclingSwitch = setupLiquidSwitch(els.cyclingToggle, toggleCyclingLayer);
    const stopsSwitch = setupLiquidSwitch(els.stopsToggle, toggleStopsLayer);
    if (els.mobileNav) els.mobileNav.addEventListener('click', (event) => {
      const button = event.target.closest('button[data-nav]'); if (!button) return;
      const tab = button.dataset.nav;
      els.mobileNav.querySelectorAll('button').forEach(item => item.classList.toggle('active', item === button));
      if (tab === 'map') { setMobilePanelCollapsed(true); selectedVehicle = null; clearSelectedRoute(); els.card.classList.add('hidden'); }
      if (tab === 'stops') { setMobilePanelCollapsed(true); if (!stopsOn) toggleStopsLayer(); else map.flyTo(SOFIA, Math.max(map.getZoom(), 14)); }
    });
    if (els.mobilePanelToggle) els.mobilePanelToggle.addEventListener('click', () => setMobilePanelCollapsed(!els.sidePanel.classList.contains('is-collapsed')));
    // Both overlays start switched on; a failed load leaves its switch off and shows the error.
    Promise.all([toggleStopsLayer({ silent: true }), toggleCyclingLayer({ silent: true })])
      .then(() => { stopsSwitch.sync(); cyclingSwitch.sync(); });
    map.on('moveend', renderStops);
    els.aboutBtn.addEventListener('click', () => els.aboutDialog.showModal());
    document.addEventListener('keydown', (event) => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        event.preventDefault(); els.search.focus();
      }
      if (event.key === 'Escape' && !els.aboutDialog.open && !document.getElementById('featuresDialog')?.open) {
        selectedVehicle = null; clearSelectedRoute(); els.card.classList.add('hidden');
        document.dispatchEvent(new CustomEvent('sofia-motion:vehicle-cleared'));
        renderList(); renderMarkers();
      }
    });
  }

  function applyLanguage(next) {
    language = next === 'bg' ? 'bg' : 'en';
    try { localStorage.setItem('sofia-motion-language', language); } catch (_) {}
    document.documentElement.lang = language;
    const bg = language === 'bg'; const t = (en, bgText) => bg ? bgText : en;
    const set = (selector, en, bgText) => { const el = document.querySelector(selector); if (el) el.textContent = t(en,bgText); };
    set('.brand-location','CITY TRANSIT · BULGARIA','ГРАДСКИ ТРАНСПОРТ · БЪЛГАРИЯ');
    set('#detailVehicleLabel','Vehicle','Превозно средство');
    set('#detailUpdatedLabel','Updated','Обновено');
    set('#focusVehicleLabel','FOCUS ON MAP','ПОКАЖИ НА КАРТАТА');
    if (selectedVehicle) selectVehicle(selectedVehicle.id, false);
    set('.panel-intro .eyebrow','CITY NETWORK','ГРАДСКА МРЕЖА');
    set('.panel-intro h1','Move with the city.','Движи се с града.');
    set('.panel-intro p','Live locations of public buses, trams and trolleybuses, published by Sofia Urban Mobility Centre.','Местоположения на автобуси, трамваи, тролейбуси и метро от Центъра за градска мобилност.');
    set('.data-source-line','OFFICIAL GTFS-REALTIME DATA','ОФИЦИАЛНИ GTFS ДАННИ В РЕАЛНО ВРЕМЕ');
    const labels=document.querySelectorAll('.metric-label'); ['ON THE MAP','BUSES','TRAMS','TROLLEYS','METRO'].forEach((v,i)=>{if(labels[i])labels[i].textContent=t(v,['НА КАРТАТА','АВТОБУСИ','ТРАМВАИ','ТРОЛЕЙБУСИ','МЕТРО'][i]);});
    if(els.search)els.search.placeholder=t('Search route or vehicle','Търси линия или превозно средство');
    const modes=document.querySelectorAll('.filter'); ['All','Bus','Tram','Trolley','Metro'].forEach((v,i)=>{if(modes[i]){const count=modes[i].querySelector('span');const dot=modes[i].querySelector('.dot');modes[i].textContent=t(v,['Всички','Автобус','Трамвай','Тролейбус','Метро'][i])+' ';if(count)modes[i].append(count);if(dot)modes[i].prepend(dot);}});
    set('.list-head .eyebrow','LIVE FLEET','ПРЕВОЗНИ СРЕДСТВА'); set('#stopsLabel','STOPS','СПИРКИ'); set('#cyclingLabel','BIKE LANES','ВЕЛОАЛЕИ');
    if (els.languageToggle) {
      els.languageToggle.textContent = bg ? 'EN' : 'БГ';
      els.languageToggle.setAttribute('aria-label', bg ? 'Switch language to English' : 'Смени езика на български');
      els.languageToggle.setAttribute('aria-pressed', String(bg));
      els.languageToggle.title = bg ? 'Switch to English' : 'Смени на български';
    }
    if(els.mobileNav){const names=bg?['Карта','Спирки']:['Map','Stops'];els.mobileNav.querySelectorAll('small').forEach((el,i)=>el.textContent=names[i]);}
    const about=els.aboutDialog?.querySelector('h2');if(about)about.textContent=t('Sofia, in real time.','София в реално време.');
    const kicker=els.aboutDialog?.querySelector('.dialog-kicker');if(kicker)kicker.textContent=t('OPEN CITY DATA','ОТВОРЕНИ ГРАДСКИ ДАННИ');
    document.dispatchEvent(new CustomEvent('sofia-motion:language', { detail: { language } }));
  }
  function refreshVisibleData() {
    if (document.visibilityState !== 'visible') return;
    loadVehicles();
    if (!batterySaverMode || Date.now() - lastArrivalsRefreshAt >= 120_000) {
      lastArrivalsRefreshAt = Date.now();
      loadArrivals();
    }
  }

  function startRefreshLoop() {
    clearInterval(refreshTimer);
    refreshTimer = setInterval(refreshVisibleData, batterySaverMode ? 60_000 : REFRESH_MS);
  }

  window.SofiaMotion = {
    getVehicles: () => vehicleData,
    getStops: () => stopsData || [],
    getSelectedVehicle: () => selectedVehicle,
    getArrivalsByStop: () => arrivalsByStop,
    showToast,
    renderStops,
    focusStop: async (stopId) => {
      if (!stopsData || !stopsOn) await toggleStopsLayer({ silent: true });
      const stop = (stopsData || []).find((item) => String(item[0]) === String(stopId));
      if (!stop) return false;
      if (!stopsOn) {
        stopsOn = true;
        els.stopsToggle.setAttribute('aria-pressed', 'true');
      }
      map.setView([stop[3], stop[4]], Math.max(map.getZoom(), 16), { animate: false });
      renderStops();
      const marker = stopMarkersById.get(String(stopId));
      if (marker) marker.openPopup();
      return true;
    },
    setBatterySaver: (enabled) => {
      batterySaverMode = Boolean(enabled);
      startRefreshLoop();
    },
    showHistory: (points) => {
      if (vehicleHistoryLayer) map.removeLayer(vehicleHistoryLayer);
      vehicleHistoryLayer = null;
      if (Array.isArray(points) && points.length > 1) {
        vehicleHistoryLayer = L.polyline(points, {
          color: '#1450d6', weight: 4, opacity: 0.82,
          dashArray: '8 7', lineCap: 'round', lineJoin: 'round',
        }).addTo(map);
      }
    },
    clearHistory: () => {
      if (vehicleHistoryLayer) map.removeLayer(vehicleHistoryLayer);
      vehicleHistoryLayer = null;
    },
  };

  async function start() {
    if (!window.L) {
      setConnection('error', 'MAP LIBRARY UNAVAILABLE');
      els.list.innerHTML = '<div class="empty-state error-empty"><strong>Map library did not load</strong><span>Check your internet connection and reload this page.</span></div>';
      return;
    }
    initMap();
    bindEvents();
    const updatePhonePanel = () => {
      const portraitPhone = window.matchMedia('(max-width: 600px) and (orientation: portrait)').matches;
      setMobilePanelCollapsed(portraitPhone);
    };
    updatePhonePanel();
    window.addEventListener('orientationchange', updatePhonePanel);
    applyLanguage(language);
    restoreCachedSnapshot();
    await loadSnapshot();
    await loadArrivals();
    await loadVehicles();
    if (STATIC_PAGES) {
      const listHeading = document.querySelector('.list-head .eyebrow');
      if (listHeading) listHeading.textContent = 'DIRECT LIVE FEED';
      const intro = document.querySelector('.panel-intro p');
      if (intro) intro.textContent = 'Bus, tram and trolleybus positions requested directly from Sofia’s official feed and refreshed every 20 seconds while this page is open.';
      const aboutText = els.aboutDialog.querySelector('p');
      if (aboutText) aboutText.textContent = 'Vehicle positions are decoded in your browser from Sofia Traffic GTFS-Realtime. The map requests an update every 20 seconds while this page is visible; the last saved positions remain available if the live feed is temporarily unreachable.';
      els.refresh.title = 'Fetch latest live vehicle positions';
      els.refresh.setAttribute('aria-label', 'Fetch latest live vehicle positions');
    }
    applyLanguage(language);
    startRefreshLoop();
    document.addEventListener('visibilitychange', refreshVisibleData);
    window.addEventListener('beforeunload', () => clearInterval(refreshTimer));
  }

  start();
})();
