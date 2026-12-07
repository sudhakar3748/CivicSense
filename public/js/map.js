/**
 * Map Integration Service using Leaflet.js
 * Provides:
 * 1. Citizen interactive pin dropper & reverse geocode lookup
 * 2. Officer municipal GIS map with priority-coded markers
 */

let citizenMap = null;
let citizenMarker = null;

let officerMap = null;
let officerMarkersLayer = null;

const DEFAULT_COORDS = [28.6139, 77.2090]; // Central Metropolitan Area (New Delhi / University Zone)

// Custom SVGs for Map Markers
function createMarkerIcon(color, label = '!') {
  return L.divIcon({
    className: 'custom-map-pin',
    html: `
      <div style="
        background: ${color};
        width: 28px;
        height: 28px;
        border-radius: 50% 50% 50% 0;
        transform: rotate(-45deg);
        display: flex;
        align-items: center;
        justify-content: center;
        box-shadow: 0 4px 12px rgba(0,0,0,0.5), 0 0 10px ${color}88;
        border: 2px solid #ffffff;
      ">
        <span style="
          transform: rotate(45deg);
          color: #ffffff;
          font-weight: 800;
          font-size: 11px;
          font-family: sans-serif;
        ">${label}</span>
      </div>
    `,
    iconSize: [28, 28],
    iconAnchor: [14, 28],
    popupAnchor: [0, -28]
  });
}

/**
 * Initialize Citizen Pin Picker Map
 */
function initCitizenPickerMap(containerId, initialLat = 28.6139, initialLng = 77.2090, onLocationSelect) {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (citizenMap) {
    citizenMap.remove();
    citizenMap = null;
  }

  citizenMap = L.map(containerId, {
    zoomControl: false
  }).setView([initialLat, initialLng], 14);

  L.control.zoom({ position: 'bottomright' }).addTo(citizenMap);

  // CartoDB Dark Matter tile layer for cohesive dark aesthetics
  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap contributors &copy; CARTO',
    maxZoom: 19
  }).addTo(citizenMap);

  const pinIcon = createMarkerIcon('#4f46e5', '📍');
  citizenMarker = L.marker([initialLat, initialLng], {
    draggable: true,
    icon: pinIcon
  }).addTo(citizenMap);

  citizenMarker.on('dragend', function (e) {
    const latlng = e.target.getLatLng();
    if (onLocationSelect) {
      onLocationSelect(latlng.lat, latlng.lng);
    }
  });

  citizenMap.on('click', function (e) {
    citizenMarker.setLatLng(e.latlng);
    if (onLocationSelect) {
      onLocationSelect(e.latlng.lat, e.latlng.lng);
    }
  });

  setTimeout(() => citizenMap && citizenMap.invalidateSize(), 300);
}

function updateCitizenMapLocation(lat, lng) {
  if (citizenMap && citizenMarker) {
    const pos = [lat, lng];
    citizenMarker.setLatLng(pos);
    citizenMap.panTo(pos);
  }
}

/**
 * Initialize Officer Municipal Overview Map
 */
function initOfficerOverviewMap(containerId, complaints = [], onSelectComplaint) {
  const el = document.getElementById(containerId);
  if (!el) return;

  if (officerMap) {
    officerMap.remove();
    officerMap = null;
  }

  officerMap = L.map(containerId).setView(DEFAULT_COORDS, 13);

  L.tileLayer('https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png', {
    attribution: '&copy; OpenStreetMap &copy; CARTO',
    maxZoom: 19
  }).addTo(officerMap);

  officerMarkersLayer = L.layerGroup().addTo(officerMap);
  renderOfficerMapPins(complaints, onSelectComplaint);

  setTimeout(() => officerMap && officerMap.invalidateSize(), 300);
}

function renderOfficerMapPins(complaints = [], onSelectComplaint) {
  if (!officerMap || !officerMarkersLayer) return;

  officerMarkersLayer.clearLayers();

  const colorMap = {
    CRITICAL: '#ef4444',
    HIGH: '#f97316',
    MEDIUM: '#eab308',
    LOW: '#3b82f6'
  };

  const bounds = [];

  complaints.forEach(c => {
    if (!c.latitude || !c.longitude) return;

    const isResolved = c.status === 'Resolved';
    const color = isResolved ? '#10b981' : colorMap[c.severity] || '#6366f1';
    const label = isResolved ? '✓' : c.severity === 'CRITICAL' ? '!' : '●';

    const icon = createMarkerIcon(color, label);
    const marker = L.marker([c.latitude, c.longitude], { icon });

    const popupHtml = `
      <div style="font-family: system-ui, sans-serif; min-width: 190px; color: #0f172a; padding: 2px;">
        <div style="display: flex; justify-content: space-between; align-items: center; margin-bottom: 4px;">
          <strong style="color: #4338ca; font-size: 12px;">${c.id}</strong>
          <span style="font-size: 10px; font-weight: 700; color: ${color}; text-transform: uppercase;">${c.severity}</span>
        </div>
        <div style="font-weight: 600; font-size: 13px; margin-bottom: 4px;">${c.category}</div>
        <div style="font-size: 11px; color: #475569; margin-bottom: 6px; line-height: 1.3;">
          ${c.description.substring(0, 70)}...
        </div>
        <div style="font-size: 10px; color: #64748b; margin-bottom: 8px;">
          📍 ${c.address || 'Reported Spot'}
        </div>
        <button id="map-btn-${c.id}" style="
          width: 100%;
          background: #4f46e5;
          color: white;
          border: none;
          padding: 5px 8px;
          border-radius: 4px;
          font-size: 11px;
          font-weight: 600;
          cursor: pointer;
        ">Inspect Details</button>
      </div>
    `;

    marker.bindPopup(popupHtml);

    marker.on('popupopen', () => {
      const btn = document.getElementById(`map-btn-${c.id}`);
      if (btn && onSelectComplaint) {
        btn.onclick = () => onSelectComplaint(c.id);
      }
    });

    officerMarkersLayer.addLayer(marker);
    bounds.push([c.latitude, c.longitude]);
  });

  if (bounds.length > 0 && officerMap) {
    officerMap.fitBounds(bounds, { padding: [40, 40], maxZoom: 15 });
  }
}
