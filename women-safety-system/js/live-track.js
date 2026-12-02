/**
 * ============================================================================
 * Women Safety System — Public Guardian Live SOS Tracker
 * ============================================================================
 */

import { SafetyAPI } from "./api.js";
import { escapeHtml } from "./auth.js";

let liveMap = null;
let liveMarker = null;
let liveTrail = null;
let refreshTimer = null;

function renderGuardianMap(alert) {
  if (typeof L === "undefined") return;
  const lat = alert.latitude;
  const lng = alert.longitude;

  if (!liveMap) {
    liveMap = L.map("guardianLiveMap").setView([lat, lng], 16);
    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap contributors",
      maxZoom: 19
    }).addTo(liveMap);

    liveTrail = L.polyline([], {
      color: "#dc2626",
      weight: 4,
      opacity: 0.9
    }).addTo(liveMap);
  }

  const pulseIcon = L.divIcon({
    className: "",
    html: `<div class="pulse-marker-pin"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

  if (!liveMarker) {
    liveMarker = L.marker([lat, lng], { icon: pulseIcon }).addTo(liveMap);
    liveMap.setView([lat, lng], 16);
  } else {
    liveMarker.setLatLng([lat, lng]);
    liveMap.panTo([lat, lng], { animate: true });
  }

  liveMarker
    .bindPopup(
      `<strong>${escapeHtml(alert.personName)}</strong><br>Status: ${escapeHtml(
        alert.status
      )}<br>${lat}, ${lng}`
    )
    .openPopup();

  if (Array.isArray(alert.trail) && alert.trail.length > 0) {
    liveTrail.setLatLngs(alert.trail.map((p) => [p.latitude, p.longitude]));
  }
}

async function loadLiveAlert(token) {
  const errorBox = document.getElementById("liveTrackError");
  const contentBox = document.getElementById("liveTrackContent");

  try {
    const alert = await SafetyAPI.getLiveAlertByToken(token);
    errorBox.classList.add("hidden");
    contentBox.classList.remove("hidden");

    const badge = document.getElementById("liveStatusBadge");
    if (alert.status === "ACTIVE") {
      badge.className = "badge badge-red";
      badge.innerHTML = `<i class="fa-solid fa-tower-broadcast"></i> ACTIVE EMERGENCY`;
    } else if (alert.status === "CANCELLED") {
      badge.className = "badge badge-navy";
      badge.innerHTML = `<i class="fa-solid fa-ban"></i> CANCELLED`;
    } else {
      badge.className = "badge badge-green";
      badge.innerHTML = `<i class="fa-solid fa-shield-check"></i> MARKED SAFE`;
    }

    document.getElementById("livePersonName").textContent = alert.personName;
    document.getElementById("livePersonPhone").textContent = alert.contactMobile || "--";
    document.getElementById("liveCallPersonBtn").href = `tel:${alert.contactMobile || "112"}`;
    document.getElementById("liveCoordsText").textContent = `${alert.latitude}, ${alert.longitude}`;
    document.getElementById("liveAccText").textContent = alert.accuracy ? `±${alert.accuracy} m` : "--";
    document.getElementById("liveUpdatedText").textContent = new Date(alert.updatedAt).toLocaleString();
    document.getElementById("liveNoteText").textContent =
      alert.situationNote || "Emergency SOS triggered from Women Safety System.";
    document.getElementById("liveMapsDirectionsBtn").href = alert.mapsUrl;

    renderGuardianMap(alert);

    if (alert.status !== "ACTIVE" && refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  } catch (err) {
    contentBox.classList.add("hidden");
    errorBox.classList.remove("hidden");
    errorBox.querySelector("span").textContent =
      err.message || "Invalid or expired Live Guardian Tracking token.";
    if (refreshTimer) {
      clearInterval(refreshTimer);
      refreshTimer = null;
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  const params = new URLSearchParams(window.location.search);
  const token = params.get("token");
  const errorBox = document.getElementById("liveTrackError");

  if (!token) {
    errorBox.classList.remove("hidden");
    errorBox.querySelector("span").textContent =
      "No live tracking token provided in the URL. Open a valid SOS Live View link from your Dashboard.";
    return;
  }

  loadLiveAlert(token);
  refreshTimer = setInterval(() => loadLiveAlert(token), 8000);
});
