const iconSvg = '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="6" cy="18" r="3"/><circle cx="18" cy="18" r="3"/><path d="M6 18h7l4-8h3l2 8M13 18l3-8-1-3h-4"/></svg>';
const state = { scooters: [], markers: new Map(), selectedId: null, filter: 'all', search: '', range: null, source: 'demo', map: null, toastTimer: null };
const $ = (id) => document.getElementById(id);

function showToast(message) {
  const toast = $('toast'); toast.textContent = message; toast.classList.add('show');
  clearTimeout(state.toastTimer); state.toastTimer = setTimeout(() => toast.classList.remove('show'), 2200);
}

function byNumericId(value) { return Number(String(value).replace(/\D/g, '')) || 0; }
function statusName(status) { return status === 'in-use' ? 'In use' : status === 'charging' ? 'Charging' : 'Available'; }
function displayScooters() {
  const query = state.search.trim().toLowerCase();
  return state.scooters.filter((s) => {
    const matchesStatus = state.filter === 'all' || s.status === state.filter;
    const matchesQuery = !query || s.id.toLowerCase().includes(query) || s.area.toLowerCase().includes(query);
    const id = byNumericId(s.id);
    const matchesRange = !state.range || (id >= state.range[0] && id <= state.range[1]);
    return matchesStatus && matchesQuery && matchesRange;
  });
}

function markerClass(scooter) {
  const status = scooter.status === 'in-use' ? 'in-use' : scooter.status === 'charging' ? 'charging' : '';
  const low = scooter.battery < 25 ? 'low' : '';
  const selected = scooter.id === state.selectedId ? 'selected' : '';
  return `scooter-marker ${status} ${low} ${selected}`;
}

function initMap() {
  if (!window.L) return false;
  state.map = L.map('map', { zoomControl: false, attributionControl: true, preferCanvas: true }).setView([42.6977, 23.3219], 13);
  L.tileLayer('https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png', { attribution: '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> &copy; <a href="https://carto.com/attributions">CARTO</a>', subdomains: 'abcd', maxZoom: 20 }).addTo(state.map);
  return true;
}

function markerFor(scooter) {
  const icon = L.divIcon({ className: 'custom-marker', html: `<div class="${markerClass(scooter)}">${iconSvg}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] });
  return L.marker([scooter.lat, scooter.lng], { icon, title: scooter.id, keyboard: true }).on('click', () => selectScooter(scooter.id, true));
}

function renderMarkers() {
  if (!state.map) return;
  const visible = new Set(displayScooters().map((s) => s.id));
  for (const [id, marker] of state.markers) {
    if (!visible.has(id)) { state.map.removeLayer(marker); state.markers.delete(id); }
  }
  for (const scooter of displayScooters()) {
    const previous = state.markers.get(scooter.id);
    if (previous) state.map.removeLayer(previous);
    const marker = markerFor(scooter).addTo(state.map);
    state.markers.set(scooter.id, marker);
  }
}

function renderList() {
  const visible = displayScooters();
  $('visibleCount').textContent = `${visible.length} scooter${visible.length === 1 ? '' : 's'}`;
  $('scooterList').innerHTML = visible.length ? visible.map((s) => `<button class="scooter-row ${s.id === state.selectedId ? 'selected' : ''}" data-id="${escapeHtml(s.id)}"><span class="row-symbol">${iconSvg}</span><span class="row-info"><span class="row-top"><span class="row-id">${escapeHtml(s.id)}</span><span class="row-status ${s.status === 'in-use' ? 'status-in-use' : s.status === 'charging' ? 'status-charging' : ''}">${statusName(s.status)}</span></span><span class="row-area">${escapeHtml(s.area)}</span></span><span class="row-battery"><span class="mini-battery"><i style="width:${clamp(s.battery)}%"></i></span>${clamp(s.battery)}%</span></button>`).join('') : '<div class="empty-state"><strong>No scooters found</strong>Try another ID, area, or filter.</div>';
  document.querySelectorAll('.scooter-row').forEach((row) => row.addEventListener('click', () => selectScooter(row.dataset.id, true)));
  renderMarkers();
}

function renderStats() {
  const available = state.scooters.filter((s) => s.status === 'available').length;
  const inUse = state.scooters.filter((s) => s.status === 'in-use').length;
  const low = state.scooters.filter((s) => s.battery < 25).length;
  $('availableCount').textContent = String(available).padStart(2, '0');
  $('inUseCount').textContent = String(inUse).padStart(2, '0');
  $('lowCount').textContent = String(low).padStart(2, '0');
  $('allCount').textContent = state.scooters.length;
}

function renderSelected() {
  const scooter = state.scooters.find((s) => s.id === state.selectedId);
  const card = $('selectionCard');
  if (!scooter) { card.classList.add('hidden'); return; }
  card.classList.remove('hidden');
  $('selectedId').textContent = scooter.id;
  $('selectedStatus').textContent = statusName(scooter.status).toUpperCase();
  $('selectedStatus').className = `status-pill ${scooter.status === 'in-use' ? 'in-use' : scooter.status === 'charging' ? 'charging' : ''}`;
  $('selectedBattery').textContent = `${clamp(scooter.battery)}%`;
  $('batteryFill').style.width = `${clamp(scooter.battery)}%`;
  $('rangeEstimate').textContent = `~ ${Math.round(clamp(scooter.battery) * .5)} km range`;
  $('selectedSeen').textContent = scooter.seen || 'Recently';
  $('selectedArea').textContent = scooter.area;
  if (state.map && state.markers.has(scooter.id)) state.markers.get(scooter.id).setIcon(L.divIcon({ className: 'custom-marker', html: `<div class="${markerClass(scooter)}">${iconSvg}</div>`, iconSize: [30, 30], iconAnchor: [15, 15] }));
}

function selectScooter(id, pan = false) {
  state.selectedId = id;
  renderSelected(); renderList();
  if (pan) {
    const scooter = state.scooters.find((s) => s.id === id);
    if (scooter && state.map) state.map.flyTo([scooter.lat, scooter.lng], Math.max(state.map.getZoom(), 15), { duration: .6 });
  }
}

function escapeHtml(text) { return String(text).replace(/[&<>"']/g, (char) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[char]); }
function clamp(n) { return Math.max(0, Math.min(100, Number(n) || 0)); }

async function loadFeed(showMessage = false) {
  $('refreshButton').classList.add('spinning');
  try {
    const response = await fetch('/api/scooters', { cache: 'no-store' });
    if (!response.ok) throw new Error('Feed unavailable');
    const payload = await response.json();
    state.scooters = Array.isArray(payload) ? payload : payload.scooters || [];
    state.source = payload.source || 'demo';
    $('feedLabel').textContent = state.source === 'connected' ? 'CONNECTED FEED' : 'DEMO FEED';
    $('feedBadge').classList.toggle('connected', state.source === 'connected');
    $('updatedLabel').textContent = `Updated ${new Date(payload.updatedAt || Date.now()).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}`;
    if (!state.selectedId || !state.scooters.some((s) => s.id === state.selectedId)) state.selectedId = state.scooters[0]?.id || null;
    renderStats(); renderList(); renderSelected();
    if (showMessage) showToast('Scooter data refreshed');
  } catch {
    $('updatedLabel').textContent = 'Feed unavailable';
    if (showMessage) showToast('Could not reach the scooter feed');
  } finally { $('refreshButton').classList.remove('spinning'); }
}

function bindEvents() {
  $('searchInput').addEventListener('input', (event) => { state.search = event.target.value; renderList(); });
  document.querySelectorAll('.filter-chip').forEach((button) => button.addEventListener('click', () => {
    state.filter = button.dataset.filter;
    document.querySelectorAll('.filter-chip').forEach((b) => b.classList.toggle('active', b === button));
    renderList();
  }));
  $('refreshButton').addEventListener('click', () => loadFeed(true));
  $('helpButton').addEventListener('click', () => $('connectionDialog').showModal());
  $('rangeButton').addEventListener('click', () => $('rangeDialog').showModal());
  $('applyRange').addEventListener('click', (event) => {
    event.preventDefault();
    const from = byNumericId($('rangeFrom').value), to = byNumericId($('rangeTo').value);
    if (!from || !to || from > to) { showToast('Enter a valid ID range'); return; }
    state.range = [from, to]; $('rangeDialog').close(); $('searchInput').value = ''; state.search = '';
    document.querySelectorAll('.filter-chip').forEach((b) => b.classList.toggle('active', b.dataset.filter === 'all'));
    state.filter = 'all'; renderList(); showToast(`${displayScooters().length} scooters in that range`);
  });
  $('closeSelection').addEventListener('click', () => { $('selectionCard').classList.add('hidden'); });
  $('copyCoords').addEventListener('click', async () => {
    const s = state.scooters.find((item) => item.id === state.selectedId);
    if (!s) return;
    try { await navigator.clipboard.writeText(`${s.lat}, ${s.lng}`); showToast('Coordinates copied'); }
    catch { showToast(`${s.lat.toFixed(5)}, ${s.lng.toFixed(5)}`); }
  });
  $('focusSelected').addEventListener('click', () => selectScooter(state.selectedId, true));
  $('locateButton').addEventListener('click', () => {
    const visible = displayScooters();
    if (visible.length && state.map) state.map.fitBounds(visible.map((s) => [s.lat, s.lng]), { padding: [60, 60], maxZoom: 14 });
  });
  $('zoomIn').addEventListener('click', () => state.map?.zoomIn());
  $('zoomOut').addEventListener('click', () => state.map?.zoomOut());
  document.addEventListener('keydown', (event) => {
    if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === 'k') { event.preventDefault(); $('searchInput').focus(); }
    if (event.key === 'Escape') { document.querySelectorAll('dialog[open]').forEach((dialog) => dialog.close()); }
  });
}

function boot() {
  bindEvents();
  if (initMap()) loadFeed();
  else { $('updatedLabel').textContent = 'Map library unavailable'; showToast('Map service did not load. Check your connection.'); }
  setInterval(() => loadFeed(), 30000);
}

document.addEventListener('DOMContentLoaded', boot);
