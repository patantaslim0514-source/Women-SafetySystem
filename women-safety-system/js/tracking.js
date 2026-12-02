/**
 * ============================================================================
 * Women Safety System — Real-Time GPS Tracking Module (Leaflet + OpenStreetMap)
 * ============================================================================
 * Uses actual browser Geolocation API data only (never generates fake coords).
 */

import { SafetyAPI } from "./api.js";
import { requireAuth, showToast, showFormBanner, escapeHtml } from "./auth.js";
import { initSosModule } from "./sos.js";

let map = null;
let userMarker = null;
let accuracyCircle = null;
let pathPolyline = null;
let nearbyLayerGroup = null;
let pathCoords = [];
let watchId = null;
let latestRealCoords = null;
let latestResolvedAddress = "";
let lastGeocodeAt = 0;
let lastDbLogAt = 0;
let popupOpenedOnce = false;
let activeSosAlertId = null;

function ensureMapAtPosition(lat, lng) {
  if (typeof L === "undefined") return;

  if (!map) {
    const mapContainer = document.getElementById("trackingMap");
    if (mapContainer) mapContainer.innerHTML = "";

    map = L.map("trackingMap").setView([lat, lng], 16);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(map);

    pathPolyline = L.polyline([], {
      color: "#1d4273",
      weight: 4,
      opacity: 0.85
    }).addTo(map);

    nearbyLayerGroup = L.layerGroup().addTo(map);
  }
}

function showMapPlaceholder(message) {
  if (map) return;
  const mapContainer = document.getElementById("trackingMap");
  if (!mapContainer) return;
  mapContainer.innerHTML = `
    <div class="empty-state" style="height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; background:var(--navy-50); padding:1.5rem;">
      <i class="fa-solid fa-location-crosshairs" style="color:var(--navy-700);"></i>
      <p style="max-width:42ch; color:var(--slate-700); font-weight:500;">${escapeHtml(message)}</p>
    </div>
  `;
}

async function resolveAddress(lat, lng) {
  const now = Date.now();
  if (now - lastGeocodeAt < 15000) return;
  lastGeocodeAt = now;

  const addrEl = document.getElementById("telAddress");
  if (!addrEl) return;
  addrEl.textContent = "Resolving street address...";

  try {
    const res = await fetch(
      `https://nominatim.openstreetmap.org/reverse?format=jsonv2&lat=${lat}&lon=${lng}`
    );
    if (!res.ok) throw new Error("Reverse geocoding unavailable");
    const data = await res.json();
    latestResolvedAddress = data.display_name || `${lat}, ${lng}`;
    addrEl.textContent = latestResolvedAddress;
  } catch {
    latestResolvedAddress = "";
    addrEl.textContent = `${lat}, ${lng} (Address lookup unavailable offline)`;
  }
}

function enableLocationActionButtons() {
  ["shareLocationBtn", "findPoliceBtn", "findHospitalBtn", "saveLocationBtn"].forEach((id) => {
    const btn = document.getElementById(id);
    if (btn) btn.disabled = false;
  });
}

async function renderLocationHistory() {
  const listEl = document.getElementById("locationHistoryList");
  if (!listEl) return;

  try {
    const locations = await SafetyAPI.getLocations();
    if (!locations.length) {
      listEl.innerHTML = `
        <div class="empty-state">
          <i class="fa-solid fa-route"></i>
          <p>No GPS snapshots logged yet. Acquire your real GPS location and click "Save Snapshot" or start Live Tracking.</p>
        </div>
      `;
      return;
    }

    listEl.innerHTML = locations
      .slice(0, 8)
      .map(
        (loc) => `
        <div class="history-item">
          <div>
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <span class="badge ${loc.source.startsWith("SOS") ? "badge-red" : "badge-navy"}">${escapeHtml(loc.source)}</span>
              <strong style="color:var(--navy-900); font-size:0.9rem;">${escapeHtml(loc.latitude)}, ${escapeHtml(loc.longitude)}</strong>
            </div>
            <div style="font-size:0.8rem; color:var(--slate-600); margin-top:0.2rem;">
              <i class="fa-regular fa-clock"></i> ${escapeHtml(new Date(loc.recordedAt).toLocaleString())}
              ${loc.accuracy ? `• ±${escapeHtml(loc.accuracy)}m` : ""}
              ${loc.address ? `• ${escapeHtml(loc.address)}` : ""}
            </div>
          </div>
          <a href="https://www.google.com/maps?q=${encodeURIComponent(loc.latitude)},${encodeURIComponent(loc.longitude)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline">
            <i class="fa-solid fa-map-location-dot"></i> Maps
          </a>
        </div>
      `
      )
      .join("");
  } catch {
    listEl.innerHTML = `<div class="empty-state"><p>Could not load GPS history.</p></div>`;
  }
}

async function showRealLocationOnMap(pos, { isLive = false } = {}) {
  const lat = Number(pos.coords.latitude.toFixed(6));
  const lng = Number(pos.coords.longitude.toFixed(6));
  const accuracy = Math.round(pos.coords.accuracy);
  const speed = pos.coords.speed;

  latestRealCoords = { latitude: lat, longitude: lng, accuracy, speed };
  enableLocationActionButtons();

  document.getElementById("telLat").textContent = String(lat);
  document.getElementById("telLng").textContent = String(lng);
  document.getElementById("telAcc").textContent = `±${accuracy} meters`;
  document.getElementById("telUpdated").textContent = new Date().toLocaleTimeString();

  ensureMapAtPosition(lat, lng);
  if (!map) return;

  const pulseIcon = L.divIcon({
    className: "",
    html: `<div class="pulse-marker-pin"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

  if (!userMarker) {
    userMarker = L.marker([lat, lng], { icon: pulseIcon }).addTo(map);
    map.setView([lat, lng], 16);
  } else {
    userMarker.setLatLng([lat, lng]);
    map.panTo([lat, lng], { animate: true });
  }

  userMarker.bindPopup(
    `<strong>Your Actual GPS Position</strong><br>Lat: ${lat}<br>Lng: ${lng}<br>Accuracy: ±${accuracy}m`
  );
  if (!popupOpenedOnce) {
    userMarker.openPopup();
    popupOpenedOnce = true;
  }

  if (accuracyCircle) {
    map.removeLayer(accuracyCircle);
  }
  accuracyCircle = L.circle([lat, lng], {
    radius: Math.min(accuracy, 400),
    color: "#dc2626",
    fillColor: "#dc2626",
    fillOpacity: 0.14,
    weight: 1.5
  }).addTo(map);

  pathCoords.push([lat, lng]);
  pathPolyline?.setLatLngs(pathCoords);
  resolveAddress(lat, lng);

  // Persist live tracking points to SQLite every 20 seconds (and update active SOS if any)
  if (isLive && Date.now() - lastDbLogAt > 20000) {
    lastDbLogAt = Date.now();
    try {
      if (activeSosAlertId) {
        await SafetyAPI.updateSosLocation(activeSosAlertId, {
          latitude: lat,
          longitude: lng,
          accuracy,
          address: latestResolvedAddress
        });
      } else {
        await SafetyAPI.logLocation({
          latitude: lat,
          longitude: lng,
          accuracy,
          speed,
          address: latestResolvedAddress,
          source: "LIVE_WATCH"
        });
      }
      renderLocationHistory();
    } catch {
      // Non-fatal background log failure
    }
  }
}

async function searchNearbyAmenity(amenityType, label) {
  if (!latestRealCoords || !map || !nearbyLayerGroup) {
    showToast("Acquire your real GPS location first.", "error");
    return;
  }

  const { latitude, longitude } = latestRealCoords;
  showToast(`Searching OpenStreetMap for nearby ${label}...`, "info");

  const query = `[out:json][timeout:10];(node["amenity"="${amenityType}"](around:3500,${latitude},${longitude});way["amenity"="${amenityType}"](around:3500,${latitude},${longitude}););out center 10;`;

  try {
    const res = await fetch("https://overpass-api.de/api/interpreter", {
      method: "POST",
      body: query
    });
    if (!res.ok) throw new Error("Overpass API busy");
    const data = await res.json();
    const elements = data.elements || [];

    nearbyLayerGroup.clearLayers();
    if (elements.length === 0) {
      showToast(`No ${label} entries found within 3.5 km on OpenStreetMap.`, "info");
      return;
    }

    let plotted = 0;
    elements.forEach((el) => {
      const pLat = el.lat ?? el.center?.lat;
      const pLng = el.lon ?? el.center?.lon;
      if (!pLat || !pLng) return;
      plotted += 1;

      const name = el.tags?.name || label;
      const marker = L.circleMarker([pLat, pLng], {
        radius: 8,
        color: amenityType === "police" ? "#0b1f3a" : "#16a34a",
        fillColor: amenityType === "police" ? "#1d4273" : "#22c55e",
        fillOpacity: 0.9,
        weight: 2
      });
      marker.bindPopup(
        `<strong>${escapeHtml(name)}</strong><br>${escapeHtml(label)}<br><a href="https://www.google.com/maps/dir/?api=1&destination=${pLat},${pLng}" target="_blank" rel="noopener">Directions</a>`
      );
      marker.addTo(nearbyLayerGroup);
    });

    showToast(`Plotted ${plotted} nearby ${label} on map.`, "success");
  } catch {
    showToast(`Could not query nearby ${label} right now (Overpass API unavailable).`, "error");
  }
}

function handleGeoError(err, errorBanner) {
  let msg = "Unable to retrieve your location.";
  if (err?.code === 1) {
    msg =
      "Location permission denied. Please enable location access in your browser site settings and click 'Refresh My Location'.";
  } else if (err?.code === 2) {
    msg =
      "GPS position is currently unavailable. Verify that device location services are turned on.";
  } else if (err?.code === 3) {
    msg = "Location request timed out. Please try clicking 'Refresh My Location' again.";
  }

  document.getElementById("telLat").textContent = "Unavailable";
  document.getElementById("telLng").textContent = "Unavailable";
  document.getElementById("telAcc").textContent = "Unavailable";
  document.getElementById("telUpdated").textContent = "--";
  const addrEl = document.getElementById("telAddress");
  if (addrEl) addrEl.textContent = "Unavailable without GPS permission.";
  showMapPlaceholder(msg);
  showFormBanner(errorBanner, msg, "error");
  showToast(msg, "error", 4500);
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireAuth();
  if (!user) return;

  const refreshBtn = document.getElementById("refreshLocationBtn");
  const startLiveBtn = document.getElementById("startLiveTrackingBtn");
  const stopLiveBtn = document.getElementById("stopLiveTrackingBtn");
  const saveBtn = document.getElementById("saveLocationBtn");
  const shareBtn = document.getElementById("shareLocationBtn");
  const findPoliceBtn = document.getElementById("findPoliceBtn");
  const findHospitalBtn = document.getElementById("findHospitalBtn");
  const statusBadge = document.getElementById("trackingStatusBadge");
  const errorBanner = document.getElementById("trackingErrorBanner");

  const syncActiveSos = async () => {
    try {
      const alerts = await SafetyAPI.getSosAlerts();
      const active = alerts.find((a) => a.status === "ACTIVE");
      activeSosAlertId = active ? active.id : null;
    } catch {
      activeSosAlertId = null;
    }
  };

  initSosModule({
    defaultSource: "TRACKING_PAGE",
    onAlertStateChange: () => {
      syncActiveSos();
      renderLocationHistory();
    }
  });

  await syncActiveSos();
  await renderLocationHistory();

  showMapPlaceholder("Requesting browser location permission to load OpenStreetMap...");

  const fetchSingleLocation = () => {
    showFormBanner(errorBanner, "");
    if (!navigator.geolocation) {
      const msg = "Browser Geolocation API is not supported on this browser.";
      showMapPlaceholder(msg);
      showFormBanner(errorBanner, msg, "error");
      return;
    }

    if (statusBadge) {
      statusBadge.className = "badge badge-navy";
      statusBadge.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Requesting Location...`;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        showRealLocationOnMap(pos, { isLive: false });
        if (statusBadge && watchId === null) {
          statusBadge.className = "badge badge-green";
          statusBadge.innerHTML = `<i class="fa-solid fa-location-dot"></i> Location Acquired`;
        }
      },
      (err) => {
        handleGeoError(err, errorBanner);
        if (statusBadge) {
          statusBadge.className = "badge badge-red";
          statusBadge.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Location Denied / Unavailable`;
        }
      },
      {
        enableHighAccuracy: true,
        timeout: 10000,
        maximumAge: 0
      }
    );
  };

  const startLiveTracking = () => {
    showFormBanner(errorBanner, "");
    if (!navigator.geolocation) {
      showFormBanner(errorBanner, "Browser Geolocation API is not supported on this browser.", "error");
      return;
    }

    if (watchId !== null) {
      navigator.geolocation.clearWatch(watchId);
    }

    if (statusBadge) {
      statusBadge.className = "badge badge-green";
      statusBadge.innerHTML = `<i class="fa-solid fa-satellite-dish"></i> Live Tracking Active`;
    }
    startLiveBtn.disabled = true;
    stopLiveBtn.disabled = false;

    watchId = navigator.geolocation.watchPosition(
      (pos) => {
        showFormBanner(errorBanner, "");
        showRealLocationOnMap(pos, { isLive: true });
      },
      (err) => {
        handleGeoError(err, errorBanner);
        stopLiveTracking();
      },
      {
        enableHighAccuracy: true,
        maximumAge: 3000,
        timeout: 12000
      }
    );

    showToast("Live GPS tracking started via watchPosition().", "success");
  };

  const stopLiveTracking = () => {
    if (watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(watchId);
      watchId = null;
    }
    startLiveBtn.disabled = false;
    stopLiveBtn.disabled = true;
    if (statusBadge) {
      statusBadge.className = "badge badge-navy";
      statusBadge.innerHTML = `<i class="fa-solid fa-pause"></i> Live Tracking Stopped`;
    }
  };

  refreshBtn?.addEventListener("click", fetchSingleLocation);
  startLiveBtn?.addEventListener("click", startLiveTracking);
  stopLiveBtn?.addEventListener("click", () => {
    stopLiveTracking();
    showToast("Live GPS tracking stopped.", "info");
  });

  saveBtn?.addEventListener("click", async () => {
    if (!latestRealCoords) return;
    saveBtn.disabled = true;
    saveBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Saving...`;
    try {
      await SafetyAPI.logLocation({
        latitude: latestRealCoords.latitude,
        longitude: latestRealCoords.longitude,
        accuracy: latestRealCoords.accuracy,
        speed: latestRealCoords.speed,
        address: latestResolvedAddress,
        source: "SNAPSHOT"
      });
      await renderLocationHistory();
      showToast("Real GPS snapshot saved to database.", "success");
    } catch (err) {
      showToast(err.message || "Failed to save GPS snapshot.", "error");
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = `<i class="fa-solid fa-bookmark"></i> Save Snapshot`;
    }
  });

  shareBtn?.addEventListener("click", async () => {
    if (!latestRealCoords) return;
    const mapsUrl = `https://www.google.com/maps?q=${latestRealCoords.latitude},${latestRealCoords.longitude}`;
    const shareText = `My live GPS location: ${mapsUrl}`;

    if (navigator.share) {
      try {
        await navigator.share({ title: "My Live GPS Location", text: shareText, url: mapsUrl });
        return;
      } catch {
        // Fallback to clipboard
      }
    }

    try {
      await navigator.clipboard.writeText(shareText);
      showToast("Google Maps location link copied to clipboard!", "success");
    } catch {
      showToast(shareText, "info", 5000);
    }
  });

  findPoliceBtn?.addEventListener("click", () => searchNearbyAmenity("police", "Police Stations"));
  findHospitalBtn?.addEventListener("click", () => searchNearbyAmenity("hospital", "Hospitals"));

  fetchSingleLocation();
});
