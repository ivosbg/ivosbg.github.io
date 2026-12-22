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
    cyclingToggle: $('cyclingToggle'), aboutBtn: $('aboutBtn'), aboutDialog: $('aboutDialog'),
    toast: $('toast'),
  };

  let map;
  let vehicleData = [];
  let initialSnapshotLoading = true;
  let followSelectedVehicle = false;
  let markerById = new Map();
  let selectedVehicle = null;
  let modeFilter = 'bus';
  let searchTerm = '';
  let firstFitDone = false;
  let cyclingLayer = null;
  let cyclingLoaded = false;
  let stopsData = null;
  let stopsGroup = null;
  let stopsOn = false;
  let stopsRenderer = null;
  let stopsIntent = 0;
  let stopsFetch = null;
  let toastTimer = null;
  let refreshTimer = null;
  let lastFeedTimestamp = null;
  let routeInfoById = new Map();
  let routeShapesByTrip = {};
  let plannerData = null;
  let plannerLayer = null;
  let plannerStartStop = null;
  let plannerEndStop = null;
  let plannerOptions = [];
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

  const DIRECT_TRIP_UPDATES_URL = 'https://gtfs.sofiatraffic.bg/api/v1/trip-updates';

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

  // Official Sofia metro line colours.
  const METRO_COLORS = { M1: '#e32b25', M2: '#0066b3', M3: '#2e9e48', M4: '#ffd200' };

  // Square "M" badge; a station on several lines is split between their colours.
  function metroBadge(lines, caption) {
    const colors = lines.map((line) => METRO_COLORS[String(line).toUpperCase()]).filter(Boolean);
    if (!colors.length) colors.push('#6b7280');
    const step = 100 / colors.length;
    const fill = `linear-gradient(135deg, ${colors.map((c, i) => `${c} ${i * step}% ${(i + 1) * step}%`).join(', ')})`;
    const onYellow = colors.length === 1 && colors[0] === METRO_COLORS.M4;
    return `<span class="metro-badge${onYellow ? ' on-light' : ''}" style="--metro-fill:${fill}"><b>M</b>${caption ? `<small>${escapeHtml(caption)}</small>` : ''}</span>`;
  }

  // Simple pictograms: bus has a plain roof, tram a single pantograph, trolleybus two poles.
  const VEHICLE_COLORS = { bus: '#16915f', tram: '#e4571b', trolley: '#2467e8', other: '#6b7280' };
  const ROOF = { bus: '', tram: 'M9 6l3-4 3 4M8 2h8', trolley: 'M9 6L5 1M14 6l-4-5' };
  const WHEELS = '<circle cx="8.5" cy="20" r="2"/><circle cx="15.5" cy="20" r="2"/>';

  function vehicleBadge(mode, caption) {
    const roof = ROOF[mode] ? `<path d="${ROOF[mode]}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round"/>` : '';
    return `<span class="metro-badge" style="--metro-fill:${VEHICLE_COLORS[mode] || VEHICLE_COLORS.other}"><svg viewBox="0 0 24 22" aria-hidden="true" fill="currentColor">${roof}<path d="M5 8a2 2 0 012-2h10a2 2 0 012 2v11H5zM7 9v5h10V9z" fill-rule="evenodd"/>${WHEELS}</svg><small>${escapeHtml(caption)}</small></span>`;
  }

  function createIcon(vehicle) {
    const mode = MODE[vehicle.mode] || MODE.other;
    const label = routeLabel(vehicle) === '—' ? mode.glyph : routeLabel(vehicle);
    const isMetro = vehicle.mode === 'metro';
    if (isMetro) {
      const html = `<span class="vehicle-pin metro" aria-label="${escapeHtml(mode.label)} ${escapeHtml(label)}">${metroBadge([label], label === 'M' ? '' : label)}</span>`;
      return L.divIcon({ className: 'vehicle-icon-wrap', html, iconSize: [36, 36], iconAnchor: [18, 18] });
    }
    const width = Math.max(34, Math.min(52, 14 + label.length * 8));
    const html = `<span class="vehicle-pin badged ${vehicle.mode}" aria-label="${escapeHtml(mode.label)} ${escapeHtml(label)}">${vehicleBadge(vehicle.mode, label)}</span>`;
    return L.divIcon({ className: 'vehicle-icon-wrap', html, iconSize: [width, 36], iconAnchor: [width / 2, 18] });
  }

  function initMap() {
    map = L.map('map', {
      zoomControl: false, preferCanvas: true,
      zoomSnap: 0.25, zoomDelta: 0.5,
      wheelDebounceTime: 35, wheelPxPerZoomLevel: 90,
      // Avoid animating hundreds of DOM vehicle markers during wheel/pinch zoom.
      zoomAnimation: true, fadeAnimation: false, markerZoomAnimation: false,
      easeLinearity: 0.22,
    }).setView(SOFIA, 13);
    // Stops get their own canvas, so hiding them never redraws other layers.
    map.createPane('stopsPane').style.zIndex = 410;
    stopsRenderer = L.canvas({ pane: 'stopsPane', padding: 0.3 });
    map.createPane('cyclingPane').style.zIndex = 420;
    map.createPane('stationsPane').style.zIndex = 590;
    map.createPane('vehiclesPane').style.zIndex = 600;
    L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
      maxZoom: 19,
      crossOrigin: 'anonymous',
      attribution: '&copy; <a href="https://www.openstreetmap.org/copyright" target="_blank" rel="noreferrer">OpenStreetMap contributors</a>',
    }).addTo(map);
    map.on('popupopen', () => document.body.classList.add('popup-open'));
    map.on('popupclose', () => document.body.classList.remove('popup-open'));
    L.control.scale({ imperial: false, position: 'bottomright', maxWidth: 100 }).addTo(map);
    setTimeout(() => map.invalidateSize({ pan: false }), 100);
    // Coalesce resize/orientation bursts into one Leaflet layout pass per frame.
    let resizeFrame = 0;
    window.addEventListener('resize', () => {
      if (resizeFrame) return;
      resizeFrame = requestAnimationFrame(() => {
        resizeFrame = 0;
        map.invalidateSize({ pan: false, debounceMoveend: true });
      });
    }, { passive: true });
  }

  function isVisible(vehicle) {
    const modeMatch = modeFilter === 'all' || vehicle.mode === modeFilter;
    if (!modeMatch) return false;
    if (window.SofiaMotionLine && `${vehicle.mode}|${routeLabel(vehicle)}` !== window.SofiaMotionLine) return false;
    if (!searchTerm) return true;
    const haystack = `${routeLabel(vehicle)} ${vehicle.routeId} ${vehicle.id} ${vehicle.label} ${vehicle.tripId}`.toLowerCase();
    return haystack.includes(searchTerm);
  }

  // One place for the vehicle type, shared by the top switch and the panel filters.
  function setMode(mode) {
    modeFilter = mode;
    document.querySelectorAll('.filter').forEach((chip) => chip.classList.toggle('active', chip.dataset.mode === mode));
    document.dispatchEvent(new CustomEvent('sofia-motion:mode', { detail: { mode } }));
    renderList();
    renderMarkers();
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
    if (!vehicleData.length && initialSnapshotLoading) {
      els.list.innerHTML = `<div class="fleet-skeleton" aria-label="${language === 'bg' ? 'Зареждане на превозните средства' : 'Loading vehicles'}" aria-busy="true">${Array.from({ length: 6 }, () => '<div class="skeleton-row"><i></i><span><b></b><small></small></span><em></em></div>').join('')}</div>`;
      els.listCount.textContent = language === 'bg' ? 'Зареждане…' : 'Loading…';
      return;
    }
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
    // DOM marker animation is costly on touch devices and when the whole fleet is visible.
    const heavyFleet = vehicleData.length > 90 || markerById.size > 90;
    const phone = window.innerWidth <= 600;
    if (batterySaverMode || heavyFleet || phone || reduceMotion || document.hidden || !onScreen || distance < 3) {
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

  // Hiding a whole pane keeps its markers built, so switching tabs is cheap.
  // Done from here, not from a stylesheet, so a stale cached CSS file cannot break it.
  function applyLayerVisibility() {
    const stopsOnly = stopsOn && window.matchMedia('(max-width: 600px)').matches;
    map.getPane('vehiclesPane').style.display = stopsOnly ? 'none' : '';
    map.getPane('stopsPane').style.display = stopsOn ? '' : 'none';
    map.getPane('stationsPane').style.display = stopsOn ? '' : 'none';
    // Vehicle tooltips live in Leaflet's shared tooltip pane.
    map.getPane('tooltipPane').style.display = stopsOnly ? 'none' : '';
    return stopsOnly;
  }

  function renderMarkers() {
    // Hidden vehicles need no updates.
    if (applyLayerVisibility()) return;
    const visibleIds = new Set();
    // Keep a generous buffer around the viewport so markers do not pop in at the screen edge.
    const markerBounds = map.getBounds().pad(window.innerWidth <= 600 ? 0.45 : 0.65);
    for (const vehicle of visibleVehicles()) {
      const isSelectedVehicle = selectedVehicle?.id === vehicle.id;
      if (!isSelectedVehicle && !markerBounds.contains([vehicle.latitude, vehicle.longitude])) continue;
      visibleIds.add(vehicle.id);
      let marker = markerById.get(vehicle.id);
      const iconKey = `${vehicle.mode}:${routeLabel(vehicle)}`;
      const tooltipKey = `${routeLabel(vehicle)} · ${vehicle.label}`;
      if (!marker) {
        marker = L.marker([vehicle.latitude, vehicle.longitude], { icon: createIcon(vehicle), pane: 'vehiclesPane', keyboard: true, title: `${MODE[vehicle.mode]?.label || 'Vehicle'} ${routeLabel(vehicle)} · ${vehicle.label}` });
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

  function closeVehicleCard() {
    if (els.card.classList.contains('hidden') || els.card.classList.contains('is-closing')) return;
    els.card.classList.add('is-closing');
    const finish = (event) => {
      if (event && event.target !== els.card) return;
      els.card.removeEventListener('animationend', finish);
      els.card.classList.remove('is-closing');
      els.card.classList.add('hidden');
    };
    els.card.addEventListener('animationend', finish);
  }

  function updateFollowButton() {
    const button = $('followVehicle');
    if (!button) return;
    button.classList.toggle('is-active', followSelectedVehicle);
    button.setAttribute('aria-pressed', String(followSelectedVehicle));
    button.textContent = language === 'bg'
      ? (followSelectedVehicle ? 'Следването е включено ✓' : 'Следвай превозното средство')
      : (followSelectedVehicle ? 'Following vehicle ✓' : 'Follow vehicle');
  }

  function selectVehicle(id, pan) {
    const vehicle = vehicleData.find(item => item.id === id);
    if (!vehicle) return;
    selectedVehicle = vehicle;
    drawSelectedRoute(vehicle);
    if (followSelectedVehicle) updateFollowButton();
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
    els.card.classList.remove('hidden', 'is-closing');
    renderList();
    renderMarkers();
    document.dispatchEvent(new CustomEvent('sofia-motion:vehicle-selected', { detail: { vehicle } }));
    if (pan || followSelectedVehicle) map.flyTo([vehicle.latitude, vehicle.longitude], Math.max(map.getZoom(), 15), { duration: 0.7 });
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
        else { selectedVehicle = null; closeVehicleCard(); document.dispatchEvent(new CustomEvent('sofia-motion:vehicle-cleared')); }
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
        else { selectedVehicle = null; closeVehicleCard(); }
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
          renderer: L.svg({ pane: 'cyclingPane' }),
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

  // The feed can list one physical stop once per vehicle type. On the map, records with the same
  // stop number that sit next to each other become one stop; record[9] keeps all of their ids.
  let mergedFrom = null;
  let mergedStops = [];
  const mergedId = new Map();

  function mapStops() {
    if (mergedFrom === stopsData) return mergedStops;
    mergedFrom = stopsData;
    mergedStops = [];
    mergedId.clear();
    const byCode = new Map();
    for (const stop of stopsData) {
      const code = (stop[8] || []).length ? '' : String(stop[1] || '');
      const near = code && (byCode.get(code) || []).find((other) => Math.abs(other[3] - stop[3]) < 0.0007 && Math.abs(other[4] - stop[4]) < 0.001);
      if (near) {
        for (const i of [5, 6, 7]) near[i] = [...new Set([...near[i], ...stop[i]])].sort((a, b) => String(a).localeCompare(String(b), undefined, { numeric: true }));
        near[9].push(String(stop[0]));
        mergedId.set(String(stop[0]), String(near[0]));
        continue;
      }
      const record = stop.slice(0, 9);
      record[9] = [String(stop[0])];
      mergedStops.push(record);
      if (code) byCode.set(code, [...(byCode.get(code) || []), record]);
    }
    return mergedStops;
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
    const ids = stop[9] || [String(stop[0])];
    const arrivals = ids.flatMap((id) => arrivalsByStop.get(id) || []).sort((a, b) => a.minutes - b.minutes).slice(0, ids.length > 1 ? 6 : 4);
    // A favourite saved under any of the merged ids still shows as saved.
    const favoriteId = ids.find((id) => window.SofiaMotionFeatures?.isFavoriteStop(id)) || String(stop[0]);
    const hasScheduledMetro = arrivals.some(item => item.scheduled);
    const etaTitle = language === 'bg'
      ? (hasScheduledMetro ? 'Следващи влакове · по разписание' : 'Следващи пристигания')
      : (hasScheduledMetro ? 'Next trains · scheduled' : 'Next arrivals');
    const etaEmpty = language === 'bg' ? 'Няма налично време за пристигане' : 'No arrival time available';
    const modeName = (label) => (language === 'bg' ? ({ Metro: 'Метро', Bus: 'Автобус', Tram: 'Трамвай', Trolleybus: 'Тролейбус' }[label] || label) : label);
    // Three columns: line, direction, minutes. "Scheduled" is already in the heading when every row is.
    const allScheduled = arrivals.every((item) => item.scheduled);
    const etaRow = (item) => {
      const direction = item.fromStopName && item.toStopName ? `${item.fromStopName} → ${item.toStopName}` : modeName(item.modeLabel);
      const tag = item.scheduled && !allScheduled ? `<small>${language === 'bg' ? 'по разписание' : 'scheduled'}</small>` : '';
      return `<div class="eta-row"><b>${escapeHtml(item.routeNumber || '—')}</b><em>${escapeHtml(direction)}${tag}</em><span>${escapeHtml(item.minutes)}${language === 'bg' ? '\u00a0мин.' : '\u00a0min'}</span></div>`;
    };
    const eta = arrivals.length ? `<div class="stop-arrivals"><strong>${etaTitle}</strong>${arrivals.map(etaRow).join('')}</div>` : `<div class="stop-arrivals-empty">${etaEmpty}</div>`;
    const isFavorite = Boolean(window.SofiaMotionFeatures?.isFavoriteStop(favoriteId));
    const favoriteLabel = language === 'bg'
      ? (isFavorite ? 'Премахни от любими' : 'Добави в любими')
      : (isFavorite ? 'Remove favorite' : 'Add favorite');
    const favoriteButton = `<button type="button" class="stop-favorite-toggle" data-favorite-stop="${escapeHtml(favoriteId)}" aria-pressed="${isFavorite}"><span class="fav-star" aria-hidden="true">${isFavorite ? '★' : '☆'}</span> <span class="fav-text">${favoriteLabel}</span></button>`;
    const alightButton = `<button type="button" class="stop-alight" data-alight="${escapeHtml(stop[0])}">${language === 'bg' ? 'Извести ме тук' : 'Alert me here'}</button>`;
    return `<strong>${escapeHtml(stop[2] || 'Stop')}</strong><br/>${code}${groups}${eta}${favoriteButton}${alightButton}<button type="button" class="stop-report" data-report="${escapeHtml((stop[2] || '') + ' · ' + (stop[1] || stop[0]))}">${language === 'bg' ? 'Сигнал за грешна спирка' : 'Report a wrong stop'}</button>`;
  }

  function renderStops() {
    applyLayerVisibility();
    // While off, keep the built markers so turning stops on again is instant.
    if (!stopsGroup || !stopsData || !stopsOn) return;
    const zoom = map.getZoom();
    const bounds = map.getBounds().pad(0.25);
    // Phones hide the vehicles in the Stops tab, so stops can stay visible much further out.
    const minZoom = window.matchMedia('(max-width: 600px)').matches ? 10 : STOPS_MIN_ZOOM;
    const shouldShow = stopsOn && zoom >= minZoom;
    const visibleStopIds = new Set();
    const newMarkers = [];

    // Diff the visible stops instead of clearing and rebuilding the entire layer
    // on every zoom/pan. This avoids hundreds of unnecessary SVG/DOM operations.
    if (shouldShow) {
      for (const stop of mapStops()) {
        const stopId = String(stop[0]);
        const latLng = [stop[3], stop[4]];
        if (!bounds.contains(latLng) || isClosedStop(stop[1], stop[2])) continue;
        visibleStopIds.add(stopId);
        const isMetroStop = (stop[8] || []).length > 0;
        const radius = isMetroStop ? (zoom >= 16 ? 15 : 11) : (zoom >= 16 ? 7 : zoom >= 14 ? 5 : zoom >= 12 ? 3 : 2);
        const weight = isMetroStop ? 3 : zoom >= 14 ? 2 : 1;
        let marker = stopMarkersById.get(stopId);

        if (!marker) {
          marker = isMetroStop ? L.marker(latLng, {
            icon: L.divIcon({ className: 'vehicle-icon-wrap metro-station', html: metroBadge(stop[8]), iconSize: [26, 26], iconAnchor: [13, 13] }),
            title: stop[2] || 'Metro', pane: 'stationsPane',
          }).bindPopup(() => stopPopup(stop), { autoPan: false, maxWidth: 300 }) : L.circleMarker(latLng, {
            radius, weight, color: '#fff', renderer: stopsRenderer,
            fillColor: stopColor(stop), fillOpacity: 0, opacity: 0, className: 'stop-marker',
          }).bindPopup(() => stopPopup(stop), { autoPan: false, maxWidth: 300 });
          marker.on('click', () => {
            const targetZoom = Math.max(map.getZoom(), 16);
            // On phones the stop goes below the middle, leaving room for its card above.
            const drop = window.matchMedia('(max-width: 600px)').matches ? map.getSize().y * 0.22 : 0;
            const target = map.unproject(map.project([stop[3], stop[4]], targetZoom).subtract([0, drop]), targetZoom);
            const needsRecenter = map.getZoom() < 16 || map.getCenter().distanceTo(target) > 8;
            if (needsRecenter) {
              map.once('moveend', () => stopMarkersById.get(stopId)?.openPopup());
              map.flyTo(target, targetZoom, { animate: true, duration: 0.55 });
            }
          });
          marker.addTo(stopsGroup);
          stopMarkersById.set(stopId, marker);
          newMarkers.push([stopId, marker]);
        } else if (isMetroStop) {
          marker.setOpacity(1);
        } else if ((marker.options.radius !== radius || marker.options.opacity !== 1 || marker.options.fillOpacity !== 1)) {
          marker.setStyle({ radius, weight, opacity: 1, fillOpacity: 1 });
        }
      }
    }

    if (newMarkers.length) {
      const reveal = () => {
        for (const [stopId, marker] of newMarkers) {
          if (stopsOn && stopMarkersById.get(stopId) === marker) marker.setStyle?.({ opacity: 1, fillOpacity: 1 });
        }
      };
      if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) reveal();
      else requestAnimationFrame(reveal);
    }

    for (const [stopId, marker] of stopMarkersById) {
      if (!visibleStopIds.has(stopId)) {
        stopsGroup.removeLayer(marker);
        stopMarkersById.delete(stopId);
      }
    }
  }

  function decodeTripUpdateFeed(buffer) {
    const feed = readProtoFields(buffer);
    const headerBytes = protoBytes(feed, 1);
    const header = headerBytes ? readProtoFields(headerBytes) : new Map();
    const feedTimestamp = Number(protoNumber(header, 3) || 0);
    const now = Math.floor(Date.now() / 1000);
    const arrivals = [];

    for (const entityBytes of protoRepeatedBytes(feed, 2)) {
      const entity = readProtoFields(entityBytes);
      const updateBytes = protoBytes(entity, 3);
      if (!updateBytes) continue;
      const update = readProtoFields(updateBytes);
      const tripBytes = protoBytes(update, 1);
      if (!tripBytes) continue;
      const trip = readProtoFields(tripBytes);
      const routeId = protoString(trip, 5).replace(/^SOFIA:/i, '');
      const routeInfo = routeInfoById.get(normalizedRouteId(routeId)) || {};
      const mode = modeFromRoute(routeId, routeInfo.routeType);
      if (mode === 'other') continue;
      const modeLabel = ({ metro: 'Metro', bus: 'Bus', tram: 'Tram', trolley: 'Trolleybus' })[mode];

      for (const stopBytes of protoRepeatedBytes(update, 2)) {
        const stop = readProtoFields(stopBytes);
        const stopId = protoString(stop, 4);
        if (!stopId) continue;
        const eventBytes = protoBytes(stop, 2) || protoBytes(stop, 3);
        if (!eventBytes) continue;
        const event = readProtoFields(eventBytes);
        const arrivalTime = Number(protoNumber(event, 2) || 0);
        if (!arrivalTime || arrivalTime < now - 60 || arrivalTime > now + 7200) continue;
        arrivals.push({
          stopId, routeId,
          routeNumber: routeInfo.routeNumber ? String(routeInfo.routeNumber) : '',
          mode, modeLabel, tripId: protoString(trip, 1),
          arrivalTime, delaySeconds: protoNumber(event, 1), scheduled: false,
        });
      }
    }
    arrivals.sort((a, b) => a.arrivalTime - b.arrivalTime);
    return { feedTimestamp, arrivals };
  }

  function publishArrivals(records) {
    const next = new Map();
    const now = Math.floor(Date.now() / 1000);
    for (const item of records || []) {
      const stopId = String(item.stopId || '');
      const arrivalTime = Number(item.arrivalTime);
      if (!stopId || !Number.isFinite(arrivalTime) || arrivalTime < now - 60 || arrivalTime > now + 86400) continue;
      const minutes = Math.max(0, Math.round((arrivalTime - now) / 60));
      const list = next.get(stopId) || [];
      list.push({ ...item, minutes });
      next.set(stopId, list);
    }
    for (const list of next.values()) list.sort((a, b) => a.arrivalTime - b.arrivalTime);
    arrivalsByStop = next;
    document.dispatchEvent(new CustomEvent('sofia-motion:arrivals', { detail: { arrivalsByStop } }));
    // Stop popups read arrivals lazily when opened; rebuilding every stop marker
    // on each arrivals refresh only creates needless DOM work.
  }

  async function loadArrivals() {
    try {
      const response = await fetch(DIRECT_TRIP_UPDATES_URL, {
        cache: 'no-store', mode: 'cors', credentials: 'omit',
      });
      if (!response.ok) throw new Error('Trip updates HTTP ' + response.status);
      const buffer = await response.arrayBuffer();
      if (buffer.byteLength < 8) throw new Error('Trip updates feed is empty');
      const live = decodeTripUpdateFeed(buffer);
      if (!live.feedTimestamp || Math.abs(Date.now() / 1000 - live.feedTimestamp) > 600) {
        throw new Error('Trip updates feed is stale');
      }
      // Preserve scheduled metro estimates only when the live feed has no metro data.
      if (!live.arrivals.some(item => item.mode === 'metro')) {
        const snapshotResponse = await fetch(apiUrl('arrivals'), { cache: 'no-store' });
        if (snapshotResponse.ok) {
          const snapshot = await snapshotResponse.json();
          if (Array.isArray(snapshot.arrivals)) {
            live.arrivals.push(...snapshot.arrivals.filter(item => item.mode === 'metro' && item.scheduled));
          }
        }
      }
      publishArrivals(live.arrivals);
    } catch (error) {
      try {
        const response = await fetch(apiUrl('arrivals'), { cache: 'no-store' });
        const data = await response.json();
        if (!response.ok || data.error || !Array.isArray(data.arrivals)) throw new Error(data.error || 'Arrival snapshot unavailable');
        publishArrivals(data.arrivals);
      } catch (fallbackError) {
        console.info('Live arrival predictions unavailable:', error.message, fallbackError.message);
      }
    }
  }

  function syncMobileNavState(tab = stopsOn ? 'stops' : 'map') {
    if (!els.mobileNav) return;
    els.mobileNav.querySelectorAll('button[data-nav]').forEach((button) => {
      const active = button.dataset.nav === tab;
      button.classList.toggle('active', active);
      button.setAttribute('aria-pressed', String(active));
    });
    els.mobileNav.style.setProperty('--liquid-index', tab === 'stops' ? '1' : '0');
    els.mobileNav.style.removeProperty('--liquid-x');
  }

  async function toggleStopsLayer({ silent = false } = {}) {
    if (stopsOn) {
      stopsOn = false;
      map.closePopup();
      renderMarkers();
      syncMobileNavState('map');
      if (!silent) showToast('Stops hidden');
      return;
    }
    const intent = ++stopsIntent;
    try {
      if (!stopsData) {
        // Share one request between quick repeat taps.
        stopsFetch ||= (async () => {
          const response = await fetch(apiUrl('stops'), { cache: 'no-store' });
          const data = await response.json();
          if (!response.ok || data.error) throw new Error(data.error || `HTTP ${response.status}`);
          if (!Array.isArray(data.stops)) throw new Error('unexpected stops format');
          stopsData = data.stops;
          document.dispatchEvent(new CustomEvent('sofia-motion:stops', { detail: { stops: stopsData } }));
        })().finally(() => { stopsFetch = null; });
        await stopsFetch;
      }
      // The person chose Map (or tapped again) while this was loading.
      if (intent !== stopsIntent) return;
      if (!stopsGroup) stopsGroup = L.layerGroup().addTo(map);
      stopsOn = true;
      renderStops();
      renderMarkers();
      syncMobileNavState('stops');
      if (!silent && map.getZoom() < 15) map.flyTo(map.getCenter(), 15, { duration: 0.62 });
      if (!silent) showToast(`${stopsData.length} stops on the map`);
    } catch (error) {
      showToast(`Could not load stops: ${error.message}`);
      if (!stopsOn) syncMobileNavState('map');
    } finally {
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


  const plannerEls = {
    dialog: $('routePlannerDialog'), open: $('routePlannerBtn'),
    from: $('plannerFrom'), to: $('plannerTo'),
    fromSuggestions: $('plannerFromSuggestions'), toSuggestions: $('plannerToSuggestions'),
    swap: $('plannerSwap'), search: $('plannerSearch'), results: $('plannerResults'),
  };

  async function loadPlannerData() {
    if (plannerData) return plannerData;
    const response = await fetch(apiUrl('planner'), { cache: 'no-store' });
    const data = await response.json();
    if (!response.ok || data.error || !Array.isArray(data.stops) || !Array.isArray(data.edges)) {
      throw new Error(data.error || 'Journey planner data is not available');
    }
    plannerData = data;
    return plannerData;
  }

  function plannerStopLabel(stop) {
    return stop ? (stop.name + (stop.code ? ' · ' + stop.code : '')) : '';
  }

  // Temporary stops that no longer exist but are still in the published GTFS data.
  // Matched by code, or by name so that both directions are covered.
  function isClosedStop(code, name) {
    const text = String(name || '').toLocaleLowerCase('bg');
    return ['6689', '6671'].includes(String(code)) || (text.includes('гробищен парк драгалевци') && text.includes('временна'));
  }

  function renderPlannerSuggestions(which) {
    const input = which === 'from' ? plannerEls.from : plannerEls.to;
    const container = which === 'from' ? plannerEls.fromSuggestions : plannerEls.toSuggestions;
    const query = input.value.trim().toLocaleLowerCase('bg');
    const selected = which === 'from' ? plannerStartStop : plannerEndStop;
    if (!plannerData || query.length < 2 || (selected && input.value === plannerStopLabel(selected))) {
      container.classList.remove('open');
      container.replaceChildren();
      return;
    }
    const matches = plannerData.stops
      .filter(stop => !isClosedStop(stop.code, stop.name))
      .filter(stop => (stop.name + ' ' + stop.code).toLocaleLowerCase('bg').includes(query))
      .sort((a, b) => {
        const aStart = a.name.toLocaleLowerCase('bg').startsWith(query) ? 0 : 1;
        const bStart = b.name.toLocaleLowerCase('bg').startsWith(query) ? 0 : 1;
        return aStart - bStart || a.name.localeCompare(b.name, 'bg');
      }).slice(0, 8);
    container.replaceChildren();
    for (const stop of matches) {
      const button = document.createElement('button');
      button.type = 'button';
      button.textContent = plannerStopLabel(stop);
      button.addEventListener('click', () => {
        if (which === 'from') { plannerStartStop = stop; plannerEls.from.value = plannerStopLabel(stop); }
        else { plannerEndStop = stop; plannerEls.to.value = plannerStopLabel(stop); }
        container.classList.remove('open');
        container.replaceChildren();
      });
      container.append(button);
    }
    container.classList.toggle('open', matches.length > 0);
  }

  function plannerShortestPath(startId, endId, transferPenalty = 5, blockedRoutes = new Set()) {
    if (!plannerData || startId === endId) return null;
    const adjacency = new Map();
    for (const edge of plannerData.edges) {
      if (blockedRoutes.has(edge.routeId)) continue;
      if (!adjacency.has(edge.from)) adjacency.set(edge.from, []);
      adjacency.get(edge.from).push(edge);
    }
    const heap = [];
    const push = item => {
      heap.push(item);
      let i = heap.length - 1;
      while (i > 0) {
        const p = Math.floor((i - 1) / 2);
        if (heap[p].cost <= item.cost) break;
        heap[i] = heap[p]; i = p;
      }
      heap[i] = item;
    };
    const pop = () => {
      const first = heap[0], last = heap.pop();
      if (heap.length) {
        let i = 0;
        while (true) {
          let child = i * 2 + 1;
          if (child >= heap.length) break;
          if (child + 1 < heap.length && heap[child + 1].cost < heap[child].cost) child++;
          if (heap[child].cost >= last.cost) break;
          heap[i] = heap[child]; i = child;
        }
        heap[i] = last;
      }
      return first;
    };
    const startKey = startId + '::';
    const distances = new Map([[startKey, 0]]);
    const previous = new Map();
    push({ key: startKey, stopId: startId, routeId: '', cost: 0 });
    let destinationKey = null;
    while (heap.length) {
      const current = pop();
      if (current.cost !== distances.get(current.key)) continue;
      if (current.stopId === endId) { destinationKey = current.key; break; }
      for (const edge of adjacency.get(current.stopId) || []) {
        const walking = edge.mode === 'walk';
        const nextRouteId = walking ? current.routeId : edge.routeId;
        const transfer = !walking && current.routeId && current.routeId !== edge.routeId ? transferPenalty : 0;
        const nextCost = current.cost + Math.max(0.5, Number(edge.minutes) || 1) + transfer;
        const nextKey = edge.to + '::' + nextRouteId;
        if (nextCost >= (distances.get(nextKey) ?? Infinity)) continue;
        distances.set(nextKey, nextCost);
        previous.set(nextKey, { key: current.key, edge });
        push({ key: nextKey, stopId: edge.to, routeId: nextRouteId, cost: nextCost });
      }
    }
    if (!destinationKey) return null;
    const edges = [];
    let cursor = destinationKey;
    while (cursor !== startKey) {
      const step = previous.get(cursor);
      if (!step) return null;
      edges.push(step.edge);
      cursor = step.key;
    }
    edges.reverse();
    return { edges, cost: distances.get(destinationKey) };
  }

  function buildPlannerJourney(path) {
    if (!path) return null;
    const stopById = new Map(plannerData.stops.map(stop => [stop.id, stop]));
    const legs = [];
    for (const edge of path.edges) {
      const last = legs[legs.length - 1];
      const legRouteId = edge.mode === 'walk' ? '__walk__' : edge.routeId;
      if (last && last.routeId === legRouteId && last.mode === edge.mode && last.to === edge.from) {
        last.to = edge.to;
        last.minutes += Number(edge.minutes) || 0;
        last.edges.push(edge);
      } else {
        legs.push({
          routeId: legRouteId, line: edge.line, mode: edge.mode, color: edge.color,
          from: edge.from, to: edge.to, minutes: Number(edge.minutes) || 0, edges: [edge],
        });
      }
    }
    legs.forEach(leg => {
      leg.fromName = stopById.get(leg.from)?.name || leg.from;
      leg.toName = stopById.get(leg.to)?.name || leg.to;
    });
    const rideMinutes = legs.reduce((sum, leg) => sum + leg.minutes, 0);
    const transitLegs = legs.filter(leg => leg.mode !== 'walk');
    const transfers = Math.max(0, transitLegs.length - 1);
    return { legs, rideMinutes, transfers, totalMinutes: Math.round(rideMinutes + transfers * 5), edges: path.edges };
  }

  function calculatePlannerOptions() {
    if (!plannerStartStop || !plannerEndStop) {
      plannerEls.results.innerHTML = '<div class="planner-status">' + (language === 'bg' ? 'Избери начална и крайна спирка от предложенията.' : 'Choose a starting stop and destination from the suggestions.') + '</div>';
      return;
    }
    if (plannerStartStop.id === plannerEndStop.id) {
      plannerEls.results.innerHTML = '<div class="planner-status">' + (language === 'bg' ? 'Началната и крайната спирка трябва да са различни.' : 'Choose two different stops.') + '</div>';
      return;
    }
    const first = plannerShortestPath(plannerStartStop.id, plannerEndStop.id, 5);
    const paths = [];
    if (first) paths.push(first);
    const firstRoutes = [...new Set((first?.edges || []).filter(edge => edge.mode !== 'walk').map(edge => edge.routeId))];
    for (const routeId of firstRoutes) {
      if (paths.length >= 3) break;
      const alternate = plannerShortestPath(plannerStartStop.id, plannerEndStop.id, 5, new Set([routeId]));
      if (alternate && !paths.some(item => item.edges.map(edge => edge.routeId).join('|') === alternate.edges.map(edge => edge.routeId).join('|'))) paths.push(alternate);
    }
    plannerOptions = paths.map(buildPlannerJourney).filter(Boolean);
    const walk = option => option.legs.reduce((sum, leg) => sum + (leg.mode === 'walk' ? leg.minutes : 0), 0);
    const rank = { changes: option => option.transfers, walk }[plannerSort] || (option => option.totalMinutes);
    plannerOptions.sort((x, y) => rank(x) - rank(y) || x.totalMinutes - y.totalMinutes);
    if (!plannerOptions.length) {
      plannerEls.results.innerHTML = '<div class="planner-status">' + (language === 'bg' ? 'Не намерих връзка между тези спирки в публикуваното разписание.' : 'No scheduled connection was found between these stops.') + '</div>';
      return;
    }
    plannerEls.results.innerHTML = plannerOptions.map((option, index) => {
      const legs = option.legs.map(leg => {
        const mode = language === 'bg'
          ? ({ buses: 'Автобус', trams: 'Трамвай', trolleys: 'Тролейбус', metro: 'Метро', walk: 'Пеша' }[leg.mode] || leg.mode)
          : ({ buses: 'Bus', trams: 'Tram', trolleys: 'Trolleybus', metro: 'Metro', walk: 'Walk' }[leg.mode] || leg.mode);
        const color = /^#[0-9a-f]{6}$/i.test(leg.color) ? leg.color : ({ buses:'#16915f', trams:'#e4571b', trolleys:'#2467e8', metro:'#7b3fe4', walk:'#64748b' }[leg.mode] || '#1450d6');
        const badge = leg.mode === 'walk' ? (language === 'bg' ? 'ПЕШ' : 'WALK') : leg.line;
        return '<div class="planner-leg"><span class="planner-line-badge" style="background:' + color + '">' + escapeHtml(badge) + '</span><span><strong>' + mode + '</strong> · ' + escapeHtml(leg.fromName) + ' → ' + escapeHtml(leg.toName) + '<br/><small>' + Math.max(1, Math.round(leg.minutes)) + (language === 'bg' ? ' мин.' : ' min') + '</small></span></div>';
      }).join('');
      const first = option.legs.find(leg => leg.mode !== 'walk');
      const next = first ? (arrivalsByStop.get(String(first.from)) || []).filter(item => String(item.routeNumber) === String(first.line)).slice(0, 3).map(item => item.minutes) : [];
      const leave = first ? '<span class="planner-leave">' + escapeHtml((language === 'bg' ? 'Линия ' : 'Line ') + first.line + (next.length
        ? (language === 'bg' ? ' тръгва след ' : ' leaves in ') + next.join(', ') + (language === 'bg' ? ' мин.' : ' min')
        : (language === 'bg' ? ': няма данни за следващо тръгване' : ': no departure data'))) + '</span>' : '';
      const due = document.querySelector('.planner-arrive input')?.value;
      let by = '';
      if (due) {
        const [h, m] = due.split(':').map(Number);
        const at = (h * 60 + m - option.totalMinutes - 10 + 2880) % 1440;
        const clock = String(Math.floor(at / 60)).padStart(2, '0') + ':' + String(at % 60).padStart(2, '0');
        by = '<span class="planner-leave">' + (language === 'bg' ? 'Тръгни около ' + clock + ' (приблизително, с 10 мин. запас)' : 'Leave around ' + clock + ' (estimate, 10 min spare)') + '</span>';
      }
      return '<button type="button" class="planner-option" data-planner-option="' + index + '"><span class="planner-option-head"><strong>' + option.totalMinutes + (language === 'bg' ? ' мин.' : ' min') + '</strong><small>' + (option.transfers ? option.transfers + (language === 'bg' ? ' прекач.' : ' transfers') : (language === 'bg' ? 'Без прекачване' : 'Direct')) + '</small></span><span class="planner-legs">' + legs + '</span>' + leave + by + '</button>';
    }).join('');
    plannerEls.results.querySelectorAll('[data-planner-option]').forEach(button => {
      button.addEventListener('click', () => showPlannerOption(Number(button.dataset.plannerOption)));
    });
  }

  function showPlannerOption(index) {
    const option = plannerOptions[index];
    if (!option || !map) return;
    try { localStorage.setItem('sofia-motion-my-lines', JSON.stringify(option.legs.filter(leg => leg.mode !== 'walk').map(leg => String(leg.line)))); } catch (_) {}
    if (plannerLayer) map.removeLayer(plannerLayer);
    plannerLayer = L.layerGroup().addTo(map);
    const stopById = new Map(plannerData.stops.map(stop => [stop.id, stop]));
    const bounds = [];
    for (const leg of option.legs) {
      const coordinates = [stopById.get(leg.from), ...leg.edges.map(edge => stopById.get(edge.to))]
        .filter(Boolean).map(stop => [stop.lat, stop.lon]);
      if (coordinates.length < 2) continue;
      bounds.push(...coordinates);
      const color = /^#[0-9a-f]{6}$/i.test(leg.color) ? leg.color : ({ buses:'#16915f', trams:'#e4571b', trolleys:'#2467e8', metro:'#7b3fe4' }[leg.mode] || '#1450d6');
      L.polyline(coordinates, { color, weight: 7, opacity: .9, dashArray: leg.mode === 'walk' ? '5 7' : null, lineCap: 'round', lineJoin: 'round' }).addTo(plannerLayer);
    }
    const start = stopById.get(plannerStartStop.id), end = stopById.get(plannerEndStop.id);
    if (start) L.circleMarker([start.lat,start.lon], { radius: 9, color:'#fff', weight:3, fillColor:'#16a36a', fillOpacity:1 }).bindTooltip(language === 'bg' ? 'Начало' : 'Start').addTo(plannerLayer);
    if (end) L.circleMarker([end.lat,end.lon], { radius: 9, color:'#fff', weight:3, fillColor:'#e4571b', fillOpacity:1 }).bindTooltip(language === 'bg' ? 'Край' : 'Destination').addTo(plannerLayer);
    if (bounds.length > 1) map.fitBounds(L.latLngBounds(bounds).pad(.16), { maxZoom: 15, animate: true });
    if (plannerEls.dialog.open) plannerEls.dialog.close();
    showToast(language === 'bg' ? 'Маршрутът е показан схематично на картата.' : 'The stop-to-stop route is shown schematically on the map.');
  }

  function openRoutePlanner() {
    plannerEls.dialog.showModal();
    plannerEls.results.innerHTML = '<div class="planner-status">' + (language === 'bg' ? 'Зареждане на официалните спирки и разписания…' : 'Loading official stops and timetables…') + '</div>';
    loadPlannerData().then(() => {
      if (!plannerStartStop && !plannerEndStop) plannerEls.from.focus();
      if (!plannerStartStop && !plannerEndStop) plannerEls.results.replaceChildren();
    }).catch(error => {
      plannerEls.results.innerHTML = '<div class="planner-status">' + escapeHtml(language === 'bg' ? 'Планировчикът не може да зареди данните: ' + error.message : 'Could not load journey data: ' + error.message) + '</div>';
    });
  }

  let plannerSort = 'fast';

  function enhancePlanner() {
    const KEY = 'sofia-motion-recent-trips-v1';
    const say = (en, bg) => (language === 'bg' ? bg : en);
    const read = () => { try { const v = JSON.parse(localStorage.getItem(KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (_) { return []; } };
    const locate = document.createElement('button');
    locate.type = 'button';
    locate.className = 'feature-action planner-locate';
    const recents = document.createElement('div');
    recents.className = 'planner-recents';
    plannerEls.search.before(locate);
    plannerEls.results.before(recents);

    const setStop = (which, stop) => {
      if (which === 'from') plannerStartStop = stop; else plannerEndStop = stop;
      plannerEls[which].value = plannerStopLabel(stop);
      plannerEls[which + 'Suggestions'].classList.remove('open');
      plannerEls[which + 'Suggestions'].replaceChildren();
    };
    const run = () => { if (plannerStartStop && plannerEndStop) plannerEls.search.click(); };

    const sorts = document.createElement('div');
    sorts.className = 'planner-sorts';
    const share = document.createElement('button');
    share.type = 'button';
    share.className = 'feature-action';
    const labels = { fast: ['Fastest', 'Най-бързо'], changes: ['Fewer changes', 'По-малко смени'], walk: ['Less walking', 'По-малко ходене'] };
    for (const id of Object.keys(labels)) {
      const button = document.createElement('button');
      button.type = 'button';
      button.className = 'feature-action';
      button.dataset.sort = id;
      button.addEventListener('click', () => { plannerSort = id; render(); run(); });
      sorts.append(button);
    }
    locate.after(sorts);
    plannerEls.results.after(share);
    share.addEventListener('click', async () => {
      if (!plannerStartStop || !plannerEndStop) { showToast(say('Choose both stops first.', 'Първо изберете двете спирки.')); return; }
      const url = new URL(location.pathname, location.origin);
      url.searchParams.set('from', plannerStartStop.id);
      url.searchParams.set('to', plannerEndStop.id);
      try {
        if (navigator.share) await navigator.share({ title: 'Sofia Motion', url: url.href });
        else { await navigator.clipboard.writeText(url.href); showToast(say('Link copied.', 'Връзката е копирана.')); }
      } catch (_) {} // closing the share sheet is not an error
    });

    const arrive = document.createElement('label');
    arrive.className = 'planner-arrive';
    arrive.innerHTML = '<span></span><input type="time">';
    arrive.querySelector('input').addEventListener('change', run);
    const walkTo = document.createElement('button');
    walkTo.type = 'button';
    walkTo.className = 'feature-action planner-walk';
    sorts.after(arrive);
    share.before(walkTo);
    const actions = document.createElement('div');
    actions.className = 'planner-actions';
    actions.append(walkTo, share);
    plannerEls.results.after(actions);
    walkTo.addEventListener('click', () => {
      const stop = plannerStartStop;
      if (!stop) { showToast(say('Choose a starting stop first.', 'Първо избери начална спирка.')); return; }
      // Apple Maps on Apple devices, Google Maps elsewhere.
      const apple = /iPhone|iPad|Macintosh/.test(navigator.userAgent);
      window.open(apple
        ? 'https://maps.apple.com/?dirflg=w&daddr=' + stop.lat + ',' + stop.lon
        : 'https://www.google.com/maps/dir/?api=1&travelmode=walking&destination=' + stop.lat + ',' + stop.lon, '_blank', 'noopener');
    });

    const render = () => {
      arrive.querySelector('span').textContent = say('Arrive by', 'Да пристигна до');
      walkTo.textContent = say('Walk to the start stop', 'Пеша до началната спирка');
      share.textContent = say('Share this trip', 'Сподели пътуването');
      sorts.querySelectorAll('button').forEach(button => {
        const on = button.dataset.sort === plannerSort;
        button.textContent = labels[button.dataset.sort][language === 'bg' ? 1 : 0];
        button.classList.toggle('is-active', on);
        button.setAttribute('aria-pressed', String(on));
      });
      locate.textContent = say('Start from my location', 'Тръгни от моето местоположение');
      recents.replaceChildren();
      if (!plannerData) return;
      const byId = new Map(plannerData.stops.map(stop => [String(stop.id), stop]));
      for (const [a, b] of read()) {
        const from = byId.get(a), to = byId.get(b);
        if (!from || !to) continue;
        const chip = document.createElement('button');
        chip.type = 'button';
        chip.className = 'feature-action';
        chip.textContent = from.name + ' → ' + to.name;
        chip.addEventListener('click', () => { setStop('from', from); setStop('to', to); run(); });
        recents.append(chip);
      }
    };

    locate.addEventListener('click', () => {
      if (!navigator.geolocation) { showToast(say('Location is not available.', 'Местоположението не е достъпно.')); return; }
      locate.disabled = true;
      locate.textContent = say('Finding you…', 'Търсене…');
      navigator.geolocation.getCurrentPosition(async ({ coords }) => {
        try {
          const data = await loadPlannerData();
          const k = Math.cos(coords.latitude * Math.PI / 180);
          const distance = stop => Math.hypot(stop.lat - coords.latitude, (stop.lon - coords.longitude) * k) * 111320;
          const nearest = data.stops.filter(stop => !isClosedStop(stop.code, stop.name)).reduce((best, stop) => (!best || distance(stop) < distance(best) ? stop : best), null);
          if (!nearest || distance(nearest) > 2000) showToast(say('No stop within 2 km of you.', 'Няма спирка до 2 км от вас.'));
          else {
            setStop('from', nearest);
            showToast(say('Nearest stop: ', 'Най-близка спирка: ') + nearest.name + ' (' + Math.round(distance(nearest)) + (language === 'bg' ? ' м)' : ' m)'));
            if (plannerEndStop) run(); else plannerEls.to.focus();
          }
        } catch (error) { showToast(error.message); }
        locate.disabled = false;
        render();
      }, () => {
        locate.disabled = false;
        render();
        showToast(say('Could not get your location. Check Safari location permission.', 'Няма достъп до местоположението. Проверете разрешенията.'));
      }, { enableHighAccuracy: true, timeout: 10000, maximumAge: 30000 });
    });

    plannerEls.search.addEventListener('click', async () => {
      try { await loadPlannerData(); } catch (_) { return; }
      if (!plannerStartStop || !plannerEndStop || !plannerEls.results.querySelector('[data-planner-option]')) return;
      const trip = [String(plannerStartStop.id), String(plannerEndStop.id)];
      const list = [trip, ...read().filter(item => item.join('|') !== trip.join('|'))].slice(0, 4);
      try { localStorage.setItem(KEY, JSON.stringify(list)); } catch (_) {}
      render();
    });
    plannerEls.fromSuggestions.addEventListener('click', run);
    plannerEls.toSuggestions.addEventListener('click', run);
    plannerEls.swap.addEventListener('click', run);
    plannerEls.open?.addEventListener('click', () => { render(); loadPlannerData().then(render).catch(() => {}); });
    const shared = new URLSearchParams(location.search);
    if (shared.has('from') && shared.has('to')) {
      plannerEls.open?.click();
      loadPlannerData().then(data => {
        const find = id => data.stops.find(stop => String(stop.id) === id);
        const from = find(shared.get('from')), to = find(shared.get('to'));
        if (from && to) { setStop('from', from); setStop('to', to); run(); }
      }).catch(() => {});
    }
  }

  function bindEvents() {
    els.refresh.addEventListener('click', () => loadVehicles({ manual: true }));
    if (plannerEls.open) plannerEls.open.addEventListener('click', openRoutePlanner);
    plannerEls.from.addEventListener('input', () => { plannerStartStop = null; renderPlannerSuggestions('from'); });
    plannerEls.to.addEventListener('input', () => { plannerEndStop = null; renderPlannerSuggestions('to'); });
    plannerEls.swap.addEventListener('click', () => {
      const start = plannerStartStop; plannerStartStop = plannerEndStop; plannerEndStop = start;
      const value = plannerEls.from.value; plannerEls.from.value = plannerEls.to.value; plannerEls.to.value = value;
      plannerEls.fromSuggestions.classList.remove('open'); plannerEls.toSuggestions.classList.remove('open');
    });
    plannerEls.search.addEventListener('click', async () => {
      try { await loadPlannerData(); calculatePlannerOptions(); }
      catch (error) { plannerEls.results.innerHTML = '<div class="planner-status">' + escapeHtml(error.message) + '</div>'; }
    });
    plannerEls.dialog.addEventListener('click', event => {
      if (event.target === plannerEls.dialog) plannerEls.dialog.close();
    });
    enhancePlanner();
    els.search.addEventListener('input', () => {
      searchTerm = els.search.value.trim().toLowerCase();
      renderList();
      renderMarkers();
    });
    document.querySelectorAll('.filter').forEach(button => {
      button.addEventListener('click', () => setMode(button.dataset.mode));
    });
    els.closeCard.addEventListener('click', () => {
      selectedVehicle = null;
      followSelectedVehicle = false;
      updateFollowButton();
      clearSelectedRoute();
      closeVehicleCard();
      document.dispatchEvent(new CustomEvent('sofia-motion:vehicle-cleared'));
      renderList();
      renderMarkers();
    });
    els.focusVehicle.addEventListener('click', () => {
      if (!selectedVehicle) return;
      map.flyTo([selectedVehicle.latitude, selectedVehicle.longitude], Math.max(map.getZoom(), 16), { duration: 0.6 });
    });
    const followButton = $('followVehicle');
    if (followButton) followButton.addEventListener('click', () => {
      if (!selectedVehicle) return;
      followSelectedVehicle = !followSelectedVehicle;
      updateFollowButton();
      if (followSelectedVehicle) {
        map.flyTo([selectedVehicle.latitude, selectedVehicle.longitude], Math.max(map.getZoom(), 16), { duration: 0.65 });
        showToast(language === 'bg' ? 'Следването на превозното средство е включено.' : 'Vehicle follow is on.');
      } else {
        showToast(language === 'bg' ? 'Следването е изключено.' : 'Vehicle follow is off.');
      }
    });
    map.on('dragstart', () => {
      if (!followSelectedVehicle) return;
      followSelectedVehicle = false;
      updateFollowButton();
      showToast(language === 'bg' ? 'Следването е спряно при местене на картата.' : 'Follow paused because you moved the map.');
    });
    els.cityFocus.addEventListener('click', showMyLocation);
    els.zoomIn.addEventListener('click', () => map.zoomIn());
    els.zoomOut.addEventListener('click', () => map.zoomOut());
    const cyclingSwitch = setupLiquidSwitch(els.cyclingToggle, toggleCyclingLayer);
    if (els.mobileNav) {
      const activateMobileTab = (tab) => {
        const button = els.mobileNav.querySelector(`button[data-nav="${tab}"]`);
        if (!button) return;
        syncMobileNavState(tab);
        // Let the bubble start moving before the heavier map work.
        requestAnimationFrame(() => setTimeout(() => applyMobileTab(tab), 0));
      };
      const applyMobileTab = (tab) => {
        if (tab === 'map') {
          setMobilePanelCollapsed(true);
          selectedVehicle = null; followSelectedVehicle = false; updateFollowButton(); clearSelectedRoute(); closeVehicleCard();
          stopsIntent += 1;
          if (stopsOn) toggleStopsLayer();
        }
        if (tab === 'stops') {
          setMobilePanelCollapsed(true);
          if (!stopsOn) toggleStopsLayer();
          else if (map.getZoom() < 15) map.flyTo(map.getCenter(), 15, { duration: 0.62 });
        }
      };
      const navButtons = Array.from(els.mobileNav.querySelectorAll('button[data-nav]'));
      let navPointer = null;
      let navDragged = false;
      let navMoveFrame = 0;
      let pendingNavPoint = null;
      let suppressNavClick = false;
      let navLiftTimer = 0;
      // Lens map: flat in the middle (labels stay readable), bending only near the rim.
      // Red, green and blue bend by different amounts, which gives the coloured fringe.
      const buildLens = () => {
        if (!document.documentElement.classList.contains('lg-refract')) return;
        const box = els.mobileNav.querySelector('.liquid-indicator');
        const w = box.offsetWidth; const h = box.offsetHeight;
        if (!w || !h || document.getElementById('tab-lens')) return;
        const canvas = document.createElement('canvas');
        const q = 4; // supersample so the bend has no visible steps
        canvas.width = w * q; canvas.height = h * q;
        const ctx = canvas.getContext('2d');
        const image = ctx.createImageData(w * q, h * q);
        const r = h / 2; const bezel = 16;
        for (let y = 0; y < h * q; y += 1) {
          for (let x = 0; x < w * q; x += 1) {
            const px = (x + 0.5) / q;
            const dx = px - Math.max(r, Math.min(w - r, px));
            const dy = (y + 0.5) / q - r;
            const dist = Math.hypot(dx, dy) || 1;
            const t = Math.max(0, Math.min(1, 1 - (r - dist) / bezel));
            const bend = t * t * (3 - 2 * t) * t; // eases in, like a curved glass edge
            const i = (y * w * q + x) * 4;
            image.data.set([128 - (dx / dist) * bend * 127, 128 - (dy / dist) * bend * 127, 128, 255], i);
          }
        }
        ctx.putImageData(image, 0, 0);
        const channel = (name, scale, matrix) => `<feDisplacementMap in="SourceGraphic" in2="map" scale="${scale}" xChannelSelector="R" yChannelSelector="G"/><feColorMatrix values="${matrix}" result="${name}"/>`;
        document.body.insertAdjacentHTML('beforeend', `<svg aria-hidden="true" style="position:absolute;width:0;height:0"><filter id="tab-lens" filterUnits="userSpaceOnUse" x="0" y="0" width="${w}" height="${h}" color-interpolation-filters="sRGB"><feImage href="${canvas.toDataURL()}" x="0" y="0" width="${w}" height="${h}" preserveAspectRatio="none" result="map"/>${
          channel('r', 11, '1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0')}${
          channel('g', 10, '0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0')}${
          channel('b', 9, '0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0')}<feBlend in="r" in2="g" mode="screen"/><feBlend in2="b" mode="screen"/><feGaussianBlur stdDeviation="0.3"/></filter></svg>`);
      };
      // Live springs using Apple's duration/bounce model. They keep their velocity when the
      // target changes, so a release carries on from the finger's motion without a jerk.
      const springNav = () => {
        const nav = els.mobileNav;
        const lens = nav.querySelector('.liquid-indicator');
        if (!lens) return;
        const x = { value: null, speed: 0 };
        const lift = { value: 0, speed: 0 };
        const step = (spring, target, duration, bounce, dt) => {
          const stiffness = (2 * Math.PI / duration) ** 2;
          const damping = 4 * Math.PI * (1 - bounce) / duration;
          spring.speed += (stiffness * (target - spring.value) - damping * spring.speed) * dt;
          spring.value += spring.speed * dt;
        };
        let frame = 0;
        let last = 0;
        // Cached so the frame loop does not force layout or query the page 60+ times a second.
        const stillQuery = window.matchMedia('(prefers-reduced-motion: reduce)');
        let navWidth = 0;
        let navHeight = 0;
        let filterNodes = [];
        let filterSize = '';
        const tick = (now) => {
          frame = 0;
          if (!navWidth) { navWidth = nav.clientWidth; navHeight = nav.clientHeight; }
          const width = (navWidth - 8) / 2;
          const height = navHeight - 8;
          if (width <= 0) { x.value = null; return; }
          const fingerX = parseFloat(nav.style.getPropertyValue('--liquid-x'));
          const targetX = Number.isFinite(fingerX) ? fingerX : Number(nav.style.getPropertyValue('--liquid-index')) * width;
          const targetLift = /is-(pressed|lifting|dragging)/.test(nav.className) ? 1 : 0;
          const still = stillQuery.matches;
          if (x.value === null || still) { x.value = targetX; x.speed = 0; }
          if (still) { lift.value = targetLift; lift.speed = 0; }
          let left = still ? 0 : Math.min(0.064, last ? (now - last) / 1000 : 1 / 60);
          last = now;
          const dragging = nav.classList.contains('is-dragging');
          while (left > 0) {
            const dt = Math.min(left, 1 / 240);
            step(x, targetX, dragging ? 0.16 : 0.42, dragging ? 0 : 0.24, dt);
            step(lift, targetLift, 0.36, 0.34, dt);
            left -= dt;
          }
          // The droplet stretches with speed and thins a little, then recovers as it slows.
          const stretch = Math.min(0.16, Math.abs(x.speed) / 2600);
          const w = width * (1 + 0.2 * lift.value + stretch);
          const h = height * (1 + 0.38 * lift.value - stretch * 0.5);
          lens.style.width = `${w.toFixed(2)}px`;
          lens.style.height = `${h.toFixed(2)}px`;
          lens.style.bottom = 'auto';
          lens.style.scale = '1';
          lens.style.transform = `translate3d(${(x.value - (w - width) / 2).toFixed(2)}px,${(-(h - height) / 2).toFixed(2)}px,0)`;
          if (!filterNodes.length) filterNodes = document.querySelectorAll('#tab-lens, #tab-lens feImage');
          const size = `${w.toFixed(2)} ${h.toFixed(2)}`;
          if (size !== filterSize && filterNodes.length) {
            filterSize = size;
            filterNodes.forEach((node) => {
              node.setAttribute('width', w.toFixed(2));
              node.setAttribute('height', h.toFixed(2));
            });
          }
          const settled = Math.abs(targetX - x.value) < 0.1 && Math.abs(x.speed) < 2
            && Math.abs(targetLift - lift.value) < 0.002 && Math.abs(lift.speed) < 0.02;
          if (settled) last = 0;
          else frame = requestAnimationFrame(tick);
        };
        const wake = () => { if (!frame) frame = requestAnimationFrame(tick); };
        new MutationObserver(wake).observe(nav, { attributes: true, attributeFilter: ['class', 'style'] });
        new ResizeObserver(() => { x.value = null; navWidth = 0; wake(); }).observe(nav);
        wake();
      };
      springNav();
      // Build the lens image while the page is idle, not during the first press.
      (window.requestIdleCallback || ((run) => setTimeout(run, 1500)))(() => buildLens());
      const tabAtX = (x) => x < navPointer.rect.left + navPointer.rect.width / 2 ? 'map' : 'stops';
      const setNavLight = (point) => {
        const lens = els.mobileNav.querySelector('.liquid-indicator');
        if (!lens) return;
        const rect = lens.getBoundingClientRect();
        if (!rect.width || !rect.height) return;
        const x = Math.max(0, Math.min(100, ((point.x - rect.left) / rect.width) * 100));
        const y = Math.max(0, Math.min(100, ((point.y - rect.top) / rect.height) * 100));
        lens.style.setProperty('--liquid-light-x', x.toFixed(1) + '%');
        lens.style.setProperty('--liquid-light-y', y.toFixed(1) + '%');
      };
      const updateNavDrag = (point) => {
        if (!navPointer) return;
        const dx = point.x - navPointer.startX;
        const dy = point.y - navPointer.startY;
        if (!navDragged && Math.abs(dx) < 7 && Math.abs(dy) < 7) return;
        navDragged = true;
        const tab = tabAtX(point.x);
        const distanceX = point.x - navPointer.lastX;
        const deltaX = Math.abs(distanceX);
        const sampleTime = Number.isFinite(point.t) ? point.t : performance.now();
        const elapsed = Math.max(1, sampleTime - navPointer.lastTime);
        const rawVelocityX = elapsed <= 180 ? distanceX / elapsed : 0;
        navPointer.velocityX = (navPointer.velocityX || 0) * Math.exp(-elapsed / 85) * 0.55 + rawVelocityX * 0.45;
        // Keep a short, decaying peak so the release still reflects a quick flick
        // when the final pointer sample arrives just after the finger has slowed.
        navPointer.peakVelocityX = Math.max(
          (navPointer.peakVelocityX || 0) * Math.exp(-elapsed / 220),
          Math.abs(navPointer.velocityX),
        );
        navPointer.lastTime = sampleTime;
        navPointer.lastX = point.x;
        navPointer.tab = tab;
        els.mobileNav.classList.add('is-dragging');
        const lensWidth = (navPointer.rect.width - 8) / 2;
        const fingerX = Math.max(0, Math.min(lensWidth, point.x - navPointer.rect.left - 4 - lensWidth / 2));
        els.mobileNav.style.setProperty('--liquid-x', fingerX.toFixed(1) + 'px');
        const swipeSpeed = Math.min(1.15, Math.max(Math.abs(navPointer.velocityX), navPointer.peakVelocityX || 0) / 1.45);
        els.mobileNav.style.setProperty('--liquid-stretch', String(1 + swipeSpeed * 0.16));
        setNavLight(point);
        els.mobileNav.style.setProperty('--liquid-index', tab === 'stops' ? '1' : '0');
        if (navPointer.lastTab !== tab) {
          navPointer.lastTab = tab;
          navButtons.forEach((button) => button.classList.toggle('active', button.dataset.nav === tab));
        }
      };
      els.mobileNav.addEventListener('pointerdown', (event) => {
        if ((event.pointerType === 'mouse' && event.button !== 0) || !event.isPrimary) return;
        const button = event.target.closest('button[data-nav]');
        if (!button) return;
        const rect = els.mobileNav.getBoundingClientRect();
        navPointer = {
          id: event.pointerId,
          startX: event.clientX,
          startY: event.clientY,
          lastX: event.clientX,
          lastTime: event.timeStamp,
          velocityX: 0,
          peakVelocityX: 0,
          lastTab: button.dataset.nav,
          tab: button.dataset.nav,
          rect,
        };
        setNavLight({ x: event.clientX, y: event.clientY });
        navDragged = false;
        pendingNavPoint = null;
        buildLens();
        clearTimeout(navLiftTimer);
        els.mobileNav.classList.remove('is-lifting');
        els.mobileNav.classList.add('is-pressed');
        els.mobileNav.setPointerCapture?.(event.pointerId);
      });
      els.mobileNav.addEventListener('pointermove', (event) => {
        if (!navPointer || event.pointerId !== navPointer.id) return;
        pendingNavPoint = { x: event.clientX, y: event.clientY, t: event.timeStamp };
        if (navMoveFrame) return;
        navMoveFrame = requestAnimationFrame(() => {
          navMoveFrame = 0;
          const point = pendingNavPoint;
          pendingNavPoint = null;
          if (point) updateNavDrag(point);
        });
      });
      const finishNavPointer = (event) => {
        if (!navPointer || event.pointerId !== navPointer.id) return;
        // Touch starts captured on the button; moving capture to the bar must not end the drag.
        if (event.type === 'lostpointercapture' && event.target !== els.mobileNav) return;
        const { rect } = navPointer;
        // Sliding well away from the bar before letting go cancels, as on iOS.
        const completedByUser = event.type === 'pointerup'
          && event.clientY > rect.top - 60 && event.clientY < rect.bottom + 60;
        if (navMoveFrame) {
          cancelAnimationFrame(navMoveFrame);
          navMoveFrame = 0;
        }
        if (completedByUser) updateNavDrag({ x: event.clientX, y: event.clientY, t: event.timeStamp });
        const wasDragged = navDragged;
        const releaseVelocity = Math.max(Math.abs(navPointer.velocityX || 0), navPointer.peakVelocityX || 0);
        const swipeSpeed = completedByUser ? Math.min(1, releaseVelocity / 1.35) : 0;
        els.mobileNav.style.setProperty('--liquid-snap-duration', Math.round(440 + swipeSpeed * 100) + 'ms');
        pendingNavPoint = null;
        const shouldActivate = completedByUser;
        const nextTab = completedByUser ? navPointer.tab : (stopsOn ? 'stops' : 'map');
        navPointer = null;
        navDragged = false;
        els.mobileNav.classList.remove('is-pressed', 'is-dragging');
        els.mobileNav.style.setProperty('--liquid-stretch', '1');
        const navLens = els.mobileNav.querySelector('.liquid-indicator');
        if (navLens) {
          navLens.style.setProperty('--liquid-light-x', '28%');
          navLens.style.setProperty('--liquid-light-y', '8%');
        }
        // A press released away from the bar must not fall through to a click.
        if (event.type === 'pointerup') {
          suppressNavClick = true;
          setTimeout(() => { suppressNavClick = false; }, 0);
        }
        if (shouldActivate) {
          // Stay lifted while the bubble travels, so a quick tap shows it too.
          if (!wasDragged) {
            els.mobileNav.classList.add('is-lifting');
            navLiftTimer = setTimeout(() => els.mobileNav.classList.remove('is-lifting'), 220);
          }
          activateMobileTab(nextTab);
          event.preventDefault();
        } else {
          syncMobileNavState();
        }
      };
      els.mobileNav.addEventListener('pointerup', finishNavPointer);
      els.mobileNav.addEventListener('pointercancel', finishNavPointer);
      els.mobileNav.addEventListener('lostpointercapture', finishNavPointer);
      els.mobileNav.addEventListener('click', (event) => {
        if (suppressNavClick) { event.preventDefault(); return; }
        const button = event.target.closest('button[data-nav]');
        if (button) activateMobileTab(button.dataset.nav);
      });
    }
    syncMobileNavState();
    if (els.mobilePanelToggle) els.mobilePanelToggle.addEventListener('click', () => setMobilePanelCollapsed(!els.sidePanel.classList.contains('is-collapsed')));
    // Desktop starts with stops visible; phones keep the lighter Map-first view.
    toggleCyclingLayer({ silent: true }).then(() => { cyclingSwitch.sync(); });
    if (window.matchMedia('(min-width: 769px)').matches) {
      toggleStopsLayer({ silent: true });
    }
    // Hide vehicle markers during the whole zoom interaction, including
    // the two-finger pinch phase before Leaflet starts its final zoom animation.
    // Leaflet fires zoomstart only after a pinch has actually changed scale;
    // its touch handler finishes the zoom animation after touchend.
    const mapContainer = map.getContainer();
    let pinchGestureActive = false;
    let pinchGestureEnded = false;
    let pinchZoomStarted = false;
    let pendingPinchRestore = 0;
    const hideVehiclesForZoom = () => {
      mapContainer.classList.add('vehicle-markers-zooming');
      markerAnimations.clear();
      if (markerAnimationFrame !== null) {
        cancelAnimationFrame(markerAnimationFrame);
        markerAnimationFrame = null;
      }
    };
    const restoreVehiclesAfterZoom = () => {
      mapContainer.classList.remove('vehicle-markers-zooming');
      pinchGestureActive = false;
      pinchGestureEnded = false;
      pinchZoomStarted = false;
    };
    const beginPinchGesture = (event) => {
      if (!event.touches || event.touches.length < 2) return;
      pinchGestureActive = true;
      pinchGestureEnded = false;
      pinchZoomStarted = false;
      if (pendingPinchRestore) {
        cancelAnimationFrame(pendingPinchRestore);
        pendingPinchRestore = 0;
      }
      hideVehiclesForZoom();
    };
    const finishPinchGesture = () => {
      if (!pinchGestureActive) return;
      pinchGestureEnded = true;
      // If the fingers were released without a real zoom, restore on the
      // next paint. Otherwise zoomend restores after Leaflet's animation.
      if (!pinchZoomStarted) {
        pendingPinchRestore = requestAnimationFrame(() => {
          pendingPinchRestore = requestAnimationFrame(() => {
            pendingPinchRestore = 0;
            if (pinchGestureActive && pinchGestureEnded && !pinchZoomStarted) {
              restoreVehiclesAfterZoom();
            }
          });
        });
      }
    };
    mapContainer.addEventListener('touchstart', beginPinchGesture, { passive: true });
    document.addEventListener('touchend', (event) => {
      if (event.touches && event.touches.length < 2) finishPinchGesture();
    }, { passive: true, capture: true });
    document.addEventListener('touchcancel', finishPinchGesture, { passive: true, capture: true });
    map.on('zoomstart', () => {
      if (pinchGestureActive) pinchZoomStarted = true;
      hideVehiclesForZoom();
    });
    map.on('zoomend', () => {
      // A pinch zoom ends only after the user releases the fingers and the
      // Leaflet zoom animation completes. Do not reveal markers mid-gesture.
      if (!pinchGestureActive || pinchGestureEnded) restoreVehiclesAfterZoom();
    });

    map.on('moveend', () => {
      renderStops();
      renderMarkers();
    });
    els.aboutBtn.addEventListener('click', () => els.aboutDialog.showModal());
    document.addEventListener('keydown', (event) => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        event.preventDefault(); els.search.focus();
      }
      if (event.key === 'Escape' && !els.aboutDialog.open && !document.getElementById('featuresDialog')?.open) {
        selectedVehicle = null; clearSelectedRoute(); closeVehicleCard();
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
    updateFollowButton();
    set('#plannerTitle','Plan your journey','Планирай пътуването си');
    set('#plannerIntro','Choose two stops to find public transport connections across Sofia.','Избери две спирки, за да намериш връзка с градски транспорт в София.');
    set('#plannerFromLabel','From','От');
    set('#plannerToLabel','To','До');
    if (plannerEls.from) plannerEls.from.placeholder = t('Starting stop','Начална спирка');
    if (plannerEls.to) plannerEls.to.placeholder = t('Destination stop','Крайна спирка');
    if (plannerEls.search) plannerEls.search.innerHTML = t('Find routes <span>↗</span>','Намери маршрути <span>↗</span>');
    set('#plannerFootnote','Travel times are estimates based on scheduled GTFS trips, not live departure predictions. The map line connects stops schematically.','Времената са ориентировъчни според разписанието на GTFS, а не прогноза за следващо пристигане. Линията на картата свързва спирките схематично.');
    if (plannerOptions.length && plannerData) calculatePlannerOptions();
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
    // An open stop card is rebuilt so it changes language too.
    map?.eachLayer((layer) => { if (layer.getPopup?.() && layer.isPopupOpen()) layer.getPopup().update(); });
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
    lineOf: routeLabel,
    getMode: () => modeFilter,
    setMode,
    renderAll,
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
      }
      map.setView([stop[3], stop[4]], Math.max(map.getZoom(), 16), { animate: false });
      renderStops();
      const marker = stopMarkersById.get(mergedId.get(String(stopId)) || String(stopId));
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
    initialSnapshotLoading = false;
    renderList();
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

  start().catch((error) => {
    console.error('Sofia Motion startup failed:', error);
  }).finally(() => {
    const loadingScreen = document.getElementById('loadingScreen');
    if (loadingScreen) {
      loadingScreen.classList.add('is-hidden');
      loadingScreen.setAttribute('aria-hidden', 'true');
    }
  });
})();
