(() => {
  'use strict';

  const SOFIA = [42.6977, 23.3219];
  const STATIC_PAGES = true;
  const REFRESH_MS = 60_000;
  const SNAPSHOT_STORAGE_KEY = 'sofia-motion-last-vehicles-v1';

  function apiUrl(endpoint) {
    return `/data/${endpoint}.json?cache=${Date.now()}`;
  }
  const $ = (id) => document.getElementById(id);

  const els = {
    liveState: $('liveState'), liveLabel: $('liveLabel'), total: $('totalVehicles'),
    buses: $('busCount'), trams: $('tramCount'), trolleys: $('trolleyCount'),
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
  let markerById = new Map();
  let selectedVehicle = null;
  let modeFilter = 'all';
  let searchTerm = '';
  let firstFitDone = false;
  let cyclingLayer = null;
  let cyclingLoaded = false;
  let toastTimer = null;
  let refreshTimer = null;
  let lastFeedTimestamp = null;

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
    els.liveLabel.textContent = label;
  }

  function formatTime(epoch) {
    if (!epoch) return '—';
    const date = new Date(Number(epoch) * 1000);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function timeAgo(epoch) {
    if (!epoch) return 'time not supplied';
    const diff = Math.max(0, Math.round(Date.now() - Number(epoch) * 1000));
    if (diff < 60_000) return `${Math.max(1, Math.round(diff / 1000))} sec ago`;
    if (diff < 3_600_000) return `${Math.round(diff / 60_000)} min ago`;
    return `${Math.round(diff / 3_600_000)} hr ago`;
  }

  function vehicleSpeed(vehicle) {
    if (!Number.isFinite(vehicle.speedMps)) return '';
    return `${Math.round(vehicle.speedMps * 3.6)} km/h`;
  }

  function createIcon(vehicle) {
    const mode = MODE[vehicle.mode] || MODE.other;
    const label = routeLabel(vehicle) === '—' ? mode.glyph : routeLabel(vehicle);
    const width = Math.max(34, Math.min(58, 16 + label.length * 8));
    const html = `<span class="vehicle-pin ${vehicle.mode}" aria-label="${escapeHtml(mode.label)} ${escapeHtml(label)}"><i>${escapeHtml(label)}</i></span>`;
    return L.divIcon({ className: 'vehicle-icon-wrap', html, iconSize: [width, 28], iconAnchor: [width / 2, 14] });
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
    els.allCount.textContent = vehicleData.length.toLocaleString();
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

  function animateMarkerTo(marker, latitude, longitude) {
    const target = L.latLng(latitude, longitude);
    const current = marker.getLatLng();
    const distance = map.distance(current, target);
    const reduceMotion = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;

    if (reduceMotion || distance < 3) {
      if (marker._motionFrame) cancelAnimationFrame(marker._motionFrame);
      marker.setLatLng(target);
      return;
    }

    if (marker._motionFrame) cancelAnimationFrame(marker._motionFrame);
    const start = current;
    const duration = Math.min(1200, Math.max(450, distance * 10));
    let startedAt = null;

    const step = (timestamp) => {
      if (startedAt === null) startedAt = timestamp;
      const progress = Math.min(1, (timestamp - startedAt) / duration);
      const eased = progress < 0.5
        ? 4 * progress * progress * progress
        : 1 - Math.pow(-2 * progress + 2, 3) / 2;
      marker.setLatLng([
        start.lat + (target.lat - start.lat) * eased,
        start.lng + (target.lng - start.lng) * eased,
      ]);
      if (progress < 1) marker._motionFrame = requestAnimationFrame(step);
      else marker._motionFrame = null;
    };

    marker._motionFrame = requestAnimationFrame(step);
  }

  function renderMarkers() {
    const visibleIds = new Set();
    for (const vehicle of visibleVehicles()) {
      visibleIds.add(vehicle.id);
      let marker = markerById.get(vehicle.id);
      const iconKey = `${vehicle.mode}:${routeLabel(vehicle)}`;
      if (!marker) {
        marker = L.marker([vehicle.latitude, vehicle.longitude], { icon: createIcon(vehicle), keyboard: true, title: `${MODE[vehicle.mode]?.label || 'Vehicle'} ${routeLabel(vehicle)} · ${vehicle.label}` });
        marker._motionIconKey = iconKey;
        marker.on('click', () => selectVehicle(vehicle.id, false));
        marker.addTo(map);
        markerById.set(vehicle.id, marker);
      } else {
        animateMarkerTo(marker, vehicle.latitude, vehicle.longitude);
        // Refresh the badge only when its public route label or vehicle mode changes.
        // This avoids replaying the entrance animation on every 20-second feed refresh.
        if (marker._motionIconKey !== iconKey) {
          marker.setIcon(createIcon(vehicle));
          marker._motionIconKey = iconKey;
        }
        marker.setOpacity(1);
      }
      const isSelected = selectedVehicle?.id === vehicle.id;
      if (isSelected) marker.setZIndexOffset(1000);
      else marker.setZIndexOffset(0);
      marker.getElement()?.classList.toggle('vehicle-marker-selected', isSelected);
      marker.bindTooltip(`<strong>${escapeHtml(routeLabel(vehicle))}</strong> · ${escapeHtml(vehicle.label)}`, { direction: 'top', offset: [0, -13], opacity: 0.96, className: 'route-tooltip' });
    }
    for (const [id, marker] of markerById) {
      if (!visibleIds.has(id)) {
        if (marker._motionFrame) cancelAnimationFrame(marker._motionFrame);
        map.removeLayer(marker);
        markerById.delete(id);
      }
    }
  }

  function renderAll() {
    renderStats();
    renderList();
    renderMarkers();
  }

  function selectVehicle(id, pan) {
    const vehicle = vehicleData.find(item => item.id === id);
    if (!vehicle) return;
    selectedVehicle = vehicle;
    const mode = MODE[vehicle.mode] || MODE.other;
    els.detailMode.textContent = `LIVE ${mode.label.toUpperCase()}`;
    els.detailRoute.textContent = routeLabel(vehicle);
    els.detailType.textContent = mode.label;
    els.detailId.textContent = vehicle.label || vehicle.id;
    els.detailTime.textContent = timeAgo(vehicle.timestamp);
    const speed = vehicleSpeed(vehicle);
    const bearing = Number.isFinite(vehicle.bearing) ? `${Math.round(vehicle.bearing)}° bearing` : '';
    els.detailExtra.textContent = [speed, bearing, `Trip ${vehicle.tripId || 'not supplied'}`].filter(Boolean).join(' · ');
    els.card.classList.remove('hidden');
    renderList();
    renderMarkers();
    if (pan) map.flyTo([vehicle.latitude, vehicle.longitude], Math.max(map.getZoom(), 15), { duration: 0.7 });
  }

  function restoreCachedSnapshot() {
    try {
      const cached = JSON.parse(localStorage.getItem(SNAPSHOT_STORAGE_KEY) || 'null');
      if (!cached || !Array.isArray(cached.vehicles) || cached.vehicles.length === 0) return false;
      vehicleData = cached.vehicles.map((vehicle) => ({
        ...vehicle,
        mode: modeFromRoute(vehicle.routeId, vehicle.routeType),
        routeNumber: vehicle.routeNumber ? String(vehicle.routeNumber) : null,
      }));
      lastFeedTimestamp = cached.feedTimestamp || null;
      renderAll();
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

  async function loadVehicles({ manual = false } = {}) {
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
          }));
        } catch (storageError) {
          // The live map still works when local storage is unavailable or full.
        }
      }
      renderAll();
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
      if (!firstFitDone && vehicleData.length) {
        const bounds = L.latLngBounds(vehicleData.map(v => [v.latitude, v.longitude]));
        if (bounds.isValid()) map.fitBounds(bounds.pad(0.08), { maxZoom: 14, animate: false });
        firstFitDone = true;
      }
      if (selectedVehicle) {
        const newerSelected = vehicleData.find(item => item.id === selectedVehicle.id);
        if (newerSelected) selectVehicle(newerSelected.id, false);
        else { selectedVehicle = null; els.card.classList.add('hidden'); }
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

  async function toggleCyclingLayer() {
    const active = els.cyclingToggle.getAttribute('aria-pressed') === 'true';
    if (active) {
      if (cyclingLayer) map.removeLayer(cyclingLayer);
      els.cyclingToggle.setAttribute('aria-pressed', 'false');
      showToast('Cycling layer hidden');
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
      showToast('Cycling infrastructure layer enabled · source data through 01 Feb 2021');
    } catch (error) {
      showToast(`Could not load cycling data: ${error.message}`);
    } finally {
      els.cyclingToggle.classList.remove('loading');
    }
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
      els.card.classList.add('hidden');
      renderList();
      renderMarkers();
    });
    els.focusVehicle.addEventListener('click', () => {
      if (!selectedVehicle) return;
      map.flyTo([selectedVehicle.latitude, selectedVehicle.longitude], Math.max(map.getZoom(), 16), { duration: 0.6 });
    });
    els.cityFocus.addEventListener('click', () => map.flyTo(SOFIA, 13, { duration: 0.7 }));
    els.zoomIn.addEventListener('click', () => map.zoomIn());
    els.zoomOut.addEventListener('click', () => map.zoomOut());
    els.cyclingToggle.addEventListener('click', toggleCyclingLayer);
    els.aboutBtn.addEventListener('click', () => els.aboutDialog.showModal());
    document.addEventListener('keydown', (event) => {
      if (event.key === '/' && !['INPUT', 'TEXTAREA'].includes(document.activeElement.tagName)) {
        event.preventDefault(); els.search.focus();
      }
      if (event.key === 'Escape' && !els.aboutDialog.open) {
        selectedVehicle = null; els.card.classList.add('hidden'); renderList(); renderMarkers();
      }
    });
  }

  async function start() {
    if (!window.L) {
      setConnection('error', 'MAP LIBRARY UNAVAILABLE');
      els.list.innerHTML = '<div class="empty-state error-empty"><strong>Map library did not load</strong><span>Check your internet connection and reload this page.</span></div>';
      return;
    }
    initMap();
    bindEvents();
    restoreCachedSnapshot();
    await loadVehicles();
    if (STATIC_PAGES) {
      const listHeading = document.querySelector('.list-head .eyebrow');
      if (listHeading) listHeading.textContent = 'PUBLISHED SNAPSHOT';
      const intro = document.querySelector('.panel-intro p');
      if (intro) intro.textContent = 'Recent bus, tram and trolleybus positions from Sofia’s official feed. GitHub Pages publishes a refreshed data snapshot about every 5 minutes.';
      const aboutText = els.aboutDialog.querySelector('p');
      if (aboutText) aboutText.textContent = 'Vehicle positions are decoded from Sofia Traffic GTFS-Realtime. This GitHub Pages edition displays the latest snapshot published by GitHub Actions, usually refreshed about every five minutes.';
      els.refresh.title = 'Reload latest published snapshot';
      els.refresh.setAttribute('aria-label', 'Reload latest published snapshot');
    }
    refreshTimer = setInterval(() => loadVehicles(), REFRESH_MS);
    window.addEventListener('beforeunload', () => clearInterval(refreshTimer));
  }

  start();
})();
