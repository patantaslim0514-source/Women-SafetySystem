/**
 * ============================================================================
 * Women Safety System — Dashboard Controller
 * ============================================================================
 */

import { SafetyAPI } from "./api.js";
import {
  requireAuth,
  showToast,
  showFormBanner,
  setFieldError,
  validatePhone,
  escapeHtml,
  triggerHaptic
} from "./auth.js";
import { initSosModule, getRealGpsPosition } from "./sos.js";

let hasRealGpsFix = false;
let latestRealCoords = null;
let dashboardMap = null;
let dashboardMarker = null;
let dashboardAccuracyCircle = null;
let checkInInterval = null;
let activeCheckIn = null;

function renderDashboardMap(coords, activeAlert) {
  const container = document.getElementById("dashboardMiniMap");
  if (!container) return;

  const targetLat = coords?.latitude ?? activeAlert?.latitude;
  const targetLng = coords?.longitude ?? activeAlert?.longitude;

  if (!targetLat || !targetLng) {
    if (!dashboardMap) {
      container.innerHTML = `
        <div class="empty-state" style="height:100%; display:flex; flex-direction:column; align-items:center; justify-content:center; padding:1.25rem; background:rgba(255,255,255,0.04);">
          <i class="fa-solid fa-location-crosshairs" style="color:#93c5fd; font-size:2rem;"></i>
          <p style="color:#e2e8f0; font-size:0.88rem; max-width:34ch; margin-top:0.5rem;">
            Waiting for real browser GPS permission to render your live position on OpenStreetMap.
          </p>
        </div>
      `;
    }
    return;
  }

  if (typeof L === "undefined") return;

  if (!dashboardMap) {
    container.innerHTML = "";
    dashboardMap = L.map("dashboardMiniMap", {
      zoomControl: true,
      attributionControl: true
    }).setView([targetLat, targetLng], 15);

    L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
      attribution: "&copy; OpenStreetMap",
      maxZoom: 19
    }).addTo(dashboardMap);
  } else {
    dashboardMap.setView([targetLat, targetLng], 15);
  }

  const pulseIcon = L.divIcon({
    className: "",
    html: `<div class="pulse-marker-pin"></div>`,
    iconSize: [20, 20],
    iconAnchor: [10, 10]
  });

  if (!dashboardMarker) {
    dashboardMarker = L.marker([targetLat, targetLng], { icon: pulseIcon }).addTo(dashboardMap);
  } else {
    dashboardMarker.setLatLng([targetLat, targetLng]);
  }

  const accText = coords?.accuracy ? `<br>Accuracy: ±${coords.accuracy}m` : "";
  dashboardMarker.bindPopup(
    `<strong>${coords ? "Your Live GPS Position" : "Latest SOS Coordinate"}</strong><br>Lat: ${targetLat}<br>Lng: ${targetLng}${accText}`
  );

  if (dashboardAccuracyCircle) {
    dashboardMap.removeLayer(dashboardAccuracyCircle);
    dashboardAccuracyCircle = null;
  }
  if (coords?.accuracy) {
    dashboardAccuracyCircle = L.circle([targetLat, targetLng], {
      radius: Math.min(coords.accuracy, 400),
      color: "#dc2626",
      fillColor: "#dc2626",
      fillOpacity: 0.14,
      weight: 1.5
    }).addTo(dashboardMap);
  }
}

function renderCurrentAlertStatus(alerts) {
  const badgeEl = document.getElementById("dashboardAlertStatusBadge");
  const textEl = document.getElementById("dashboardAlertStatusText");
  if (!badgeEl || !textEl) return;

  const latest = alerts[0];
  if (!latest) {
    badgeEl.className = "badge badge-green";
    badgeEl.innerHTML = `<i class="fa-solid fa-shield-check"></i> NO ACTIVE ALERT`;
    textEl.textContent = "System ready. Tap the red SOS button only during an emergency.";
    return;
  }

  if (latest.status === "ACTIVE") {
    badgeEl.className = "badge badge-red";
    badgeEl.innerHTML = `<i class="fa-solid fa-tower-broadcast"></i> ACTIVE SOS ALERT`;
    textEl.textContent =
      latest.deliveryMessage ||
      `Alert logged at ${new Date(latest.timestamp).toLocaleTimeString()} (${latest.latitude}, ${latest.longitude}).`;
  } else if (latest.status === "CANCELLED") {
    badgeEl.className = "badge badge-navy";
    badgeEl.innerHTML = `<i class="fa-solid fa-ban"></i> LAST ALERT CANCELLED`;
    textEl.textContent = `Cancelled at ${new Date(latest.cancelledAt || latest.timestamp).toLocaleString()}.`;
  } else {
    badgeEl.className = "badge badge-green";
    badgeEl.innerHTML = `<i class="fa-solid fa-check"></i> SAFE / RESOLVED`;
    textEl.textContent = `Last alert resolved at ${new Date(latest.resolvedAt || latest.timestamp).toLocaleString()}.`;
  }
}

function renderSosHistory(alerts, onRefresh) {
  const listEl = document.getElementById("sosHistoryList");
  if (!listEl) return;

  if (!alerts.length) {
    listEl.innerHTML = `
      <div class="empty-state">
        <i class="fa-solid fa-shield-heart"></i>
        <p>No SOS alerts recorded yet.</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = alerts
    .slice(0, 6)
    .map((a) => {
      const dateStr = a.timestamp ? new Date(a.timestamp).toLocaleString() : "Just now";
      const badgeClass =
        a.status === "ACTIVE"
          ? "badge-red"
          : a.status === "CANCELLED"
          ? "badge-navy"
          : "badge-green";

      return `
        <div class="history-item">
          <div style="flex:1; min-width:220px;">
            <div style="display:flex; align-items:center; gap:0.5rem; flex-wrap:wrap;">
              <span class="badge ${badgeClass}">${escapeHtml(a.status)}</span>
              <strong style="color:var(--navy-900); font-size:0.9rem;">
                GPS: ${escapeHtml(a.latitude)}, ${escapeHtml(a.longitude)}
              </strong>
            </div>
            <div style="font-size:0.8rem; color:var(--slate-600); margin-top:0.25rem;">
              <i class="fa-regular fa-clock"></i> ${escapeHtml(dateStr)} •
              ${escapeHtml(a.deliveryMessage || a.deliveryStatus || "Logged in SQLite")}
            </div>
          </div>
          <div style="display:flex; gap:0.45rem; flex-wrap:wrap;">
            ${
              a.shareUrl
                ? `<a href="${escapeHtml(a.shareUrl)}" target="_blank" rel="noopener" class="btn btn-sm btn-soft-navy"><i class="fa-solid fa-satellite-dish"></i> Live View</a>`
                : ""
            }
            ${
              a.mapsUrl
                ? `<a href="${escapeHtml(a.mapsUrl)}" target="_blank" rel="noopener" class="btn btn-sm btn-outline"><i class="fa-solid fa-map-location-dot"></i> Maps</a>`
                : ""
            }
            ${
              a.status === "ACTIVE"
                ? `
                  <button type="button" class="btn btn-sm btn-outline cancel-alert-btn" data-id="${escapeHtml(a.id)}">Cancel</button>
                  <button type="button" class="btn btn-sm btn-primary resolve-alert-btn" data-id="${escapeHtml(a.id)}">Mark Safe</button>
                `
                : ""
            }
          </div>
        </div>
      `;
    })
    .join("");

  listEl.querySelectorAll(".cancel-alert-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      await SafetyAPI.updateSosStatus(id, "CANCELLED");
      showToast("SOS alert marked as Cancelled.", "info");
      onRefresh();
    });
  });

  listEl.querySelectorAll(".resolve-alert-btn").forEach((btn) => {
    btn.addEventListener("click", async () => {
      const id = btn.getAttribute("data-id");
      await SafetyAPI.updateSosStatus(id, "RESOLVED");
      showToast("SOS alert marked as Safe / Resolved.", "success");
      onRefresh();
    });
  });
}

function updateReadinessCard({ contacts, profile }) {
  const scoreEl = document.getElementById("statReadinessScore");
  const tipEl = document.getElementById("statReadinessTip");
  if (!scoreEl || !tipEl) return;

  let score = 20;
  const tips = [];

  if (contacts.length >= 1) score += 25;
  else tips.push("Add at least 1 trusted contact");

  if (contacts.length >= 2) score += 15;
  else if (contacts.length === 1) tips.push("Add a 2nd backup emergency contact");

  if (hasRealGpsFix) score += 25;
  else tips.push("Grant browser GPS access for full protection");

  if (profile?.mobileNumber && profile?.emergencyContactNumber) score += 10;
  else tips.push("Complete mobile & emergency number in Profile");

  if (profile?.bloodGroup || profile?.homeAddress) score += 5;

  const hour = new Date().getHours();
  if (hour >= 21 || hour < 5) {
    tips.unshift("Late-hour caution: consider Night Mode & Check-In Timer");
  }

  scoreEl.textContent = `${Math.min(100, score)}%`;
  tipEl.textContent = tips[0] || "All essential safeguards active";
}

function initCheckInTimer(sosController) {
  const form = document.getElementById("checkInForm");
  const destEl = document.getElementById("checkInDestination");
  const minsEl = document.getElementById("checkInMinutes");
  const startBtn = document.getElementById("checkInStartBtn");
  const arrivedBtn = document.getElementById("checkInArrivedBtn");
  const displayEl = document.getElementById("checkInCountdownDisplay");
  const noteEl = document.getElementById("checkInActiveNote");
  const badgeEl = document.getElementById("checkInStatusBadge");
  const missedBanner = document.getElementById("checkInMissedBanner");
  const escalateBtn = document.getElementById("checkInEscalateSosBtn");

  if (!form || !displayEl) return;

  const stopTimerInterval = () => {
    if (checkInInterval) {
      clearInterval(checkInInterval);
      checkInInterval = null;
    }
  };

  let overdueNotified = false;

  const renderCheckInState = () => {
    if (!activeCheckIn || !["ACTIVE", "OVERDUE"].includes(activeCheckIn.status)) {
      stopTimerInterval();
      overdueNotified = false;
      displayEl.textContent = "00:00";
      noteEl.textContent = "Start a timer when commuting alone.";
      badgeEl.className = "badge badge-navy";
      badgeEl.textContent = "Inactive";
      arrivedBtn.classList.add("hidden");
      missedBanner.classList.add("hidden");
      startBtn.disabled = false;
      return;
    }

    const expiresMs = new Date(activeCheckIn.expiresAt).getTime();
    const diffMs = expiresMs - Date.now();

    if (diffMs <= 0) {
      stopTimerInterval();
      displayEl.textContent = "00:00";
      noteEl.textContent = `Trip: ${activeCheckIn.destination} — Overdue!`;
      badgeEl.className = "badge badge-red";
      badgeEl.textContent = "OVERDUE";
      arrivedBtn.classList.remove("hidden");
      missedBanner.classList.remove("hidden");
      startBtn.disabled = false;

      if (!overdueNotified && activeCheckIn.status === "ACTIVE") {
        overdueNotified = true;
        activeCheckIn.status = "OVERDUE";
        SafetyAPI.updateCheckInStatus(activeCheckIn.id, "OVERDUE").catch(() => {});
      }
      return;
    }

    const totalSec = Math.ceil(diffMs / 1000);
    const mins = String(Math.floor(totalSec / 60)).padStart(2, "0");
    const secs = String(totalSec % 60).padStart(2, "0");
    displayEl.textContent = `${mins}:${secs}`;
    noteEl.textContent = `Monitoring trip: ${activeCheckIn.destination}`;
    badgeEl.className = "badge badge-green";
    badgeEl.textContent = "Timer Active";
    arrivedBtn.classList.remove("hidden");
    missedBanner.classList.add("hidden");
    startBtn.disabled = true;
  };

  const startTicker = () => {
    stopTimerInterval();
    renderCheckInState();
    checkInInterval = setInterval(renderCheckInState, 1000);
  };

  form.addEventListener("submit", async (e) => {
    e.preventDefault();
    const durationMinutes = Math.max(1, Number(minsEl.value || 20));
    const destination = destEl.value.trim() || "Solo Commute";
    startBtn.disabled = true;
    try {
      activeCheckIn = await SafetyAPI.startCheckIn({ destination, durationMinutes });
      overdueNotified = false;
      showToast(`Safety Check-In Timer started for ${durationMinutes} minute(s).`, "info");
      startTicker();
    } catch (err) {
      startBtn.disabled = false;
      showToast(err.message || "Could not start check-in timer.", "error");
    }
  });

  arrivedBtn?.addEventListener("click", async () => {
    if (!activeCheckIn) return;
    try {
      await SafetyAPI.updateCheckInStatus(activeCheckIn.id, "COMPLETED");
      activeCheckIn = null;
      renderCheckInState();
      showToast("Glad you arrived safely! Check-In timer cleared.", "success");
    } catch (err) {
      showToast(err.message || "Failed to clear timer.", "error");
    }
  });

  escalateBtn?.addEventListener("click", async () => {
    if (activeCheckIn) {
      await SafetyAPI.updateCheckInStatus(activeCheckIn.id, "ESCALATED").catch(() => {});
      activeCheckIn = null;
      renderCheckInState();
    }
    sosController?.openConfirmModal("CHECKIN_TIMEOUT");
  });

  SafetyAPI.getCheckIns()
    .then((res) => {
      activeCheckIn = res.activeCheckIn || null;
      startTicker();
    })
    .catch(() => renderCheckInState());
}

async function checkRealLocationStatus(onResult) {
  const statusEl = document.getElementById("statGpsStatus");
  const coordsEl = document.getElementById("statGpsCoords");
  const mapBadgeEl = document.getElementById("dashboardMapBadge");
  if (!statusEl || !coordsEl) return;

  statusEl.textContent = "Checking...";
  coordsEl.textContent = "Requesting browser location permission...";

  try {
    const coords = await getRealGpsPosition();
    hasRealGpsFix = true;
    latestRealCoords = coords;
    statusEl.textContent = "Location Active";
    coordsEl.textContent = `${coords.latitude}, ${coords.longitude} (±${coords.accuracy}m)`;
    if (mapBadgeEl) {
      mapBadgeEl.className = "badge badge-green";
      mapBadgeEl.innerHTML = `<i class="fa-solid fa-satellite-dish"></i> Live GPS Fix`;
    }
  } catch (err) {
    hasRealGpsFix = false;
    latestRealCoords = null;
    statusEl.textContent = "Location Unavailable";
    coordsEl.textContent = err.message;
    if (mapBadgeEl) {
      mapBadgeEl.className = "badge badge-red";
      mapBadgeEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> GPS Permission Needed`;
    }
  } finally {
    if (typeof onResult === "function") onResult();
  }
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireAuth();
  if (!user) return;

  let cachedState = { contacts: [], profile: user, alerts: [] };

  const refreshDashboard = async () => {
    const [profile, contacts, alerts] = await Promise.all([
      SafetyAPI.getCurrentUser(),
      SafetyAPI.getContacts(),
      SafetyAPI.getSosAlerts()
    ]);

    cachedState = { contacts, profile, alerts };

    const welcomeEl = document.getElementById("dashboardWelcomeName");
    if (welcomeEl) {
      welcomeEl.textContent = profile?.fullName || "User";
    }

    const contactsCountEl = document.getElementById("statContactsCount");
    const contactsSubEl = document.getElementById("statContactsSub");
    if (contactsCountEl) contactsCountEl.textContent = String(contacts.length);
    if (contactsSubEl) {
      contactsSubEl.textContent =
        contacts.length > 0
          ? `${contacts[0].name} (${contacts[0].phone})`
          : "No contacts added yet";
    }

    renderCurrentAlertStatus(alerts);
    renderSosHistory(alerts, refreshDashboard);
    updateReadinessCard({ contacts, profile });

    const activeAlert = alerts.find((a) => a.status === "ACTIVE") || null;
    renderDashboardMap(latestRealCoords, activeAlert);

    if (profile) {
      document.getElementById("profName").value = profile.fullName || "";
      document.getElementById("profEmail").value = profile.email || "";
      document.getElementById("profPhone").value = profile.mobileNumber || "";
      document.getElementById("profEmergencyPhone").value =
        profile.emergencyContactNumber || "";
      const bloodEl = document.getElementById("profBloodGroup");
      const addrEl = document.getElementById("profHomeAddress");
      const medEl = document.getElementById("profMedicalNotes");
      if (bloodEl) bloodEl.value = profile.bloodGroup || "";
      if (addrEl) addrEl.value = profile.homeAddress || "";
      if (medEl) medEl.value = profile.medicalNotes || "";
    }

    return cachedState;
  };

  const sosController = initSosModule({
    defaultSource: "DASHBOARD",
    onAlertStateChange: refreshDashboard
  });

  await refreshDashboard();
  initCheckInTimer(sosController);

  checkRealLocationStatus(() => {
    updateReadinessCard(cachedState);
    const activeAlert = cachedState.alerts.find((a) => a.status === "ACTIVE") || null;
    renderDashboardMap(latestRealCoords, activeAlert);
  });

  const params = new URLSearchParams(window.location.search);
  if (params.get("triggerSos") === "1") {
    sosController.openConfirmModal("QUICK_NAV");
  }

  document.getElementById("refreshLocationStatusBtn")?.addEventListener("click", () => {
    checkRealLocationStatus(() => {
      updateReadinessCard(cachedState);
      const activeAlert = cachedState.alerts.find((a) => a.status === "ACTIVE") || null;
      renderDashboardMap(latestRealCoords, activeAlert);
    });
  });

  document.getElementById("dashboardMapRefreshBtn")?.addEventListener("click", () => {
    checkRealLocationStatus(() => {
      updateReadinessCard(cachedState);
      const activeAlert = cachedState.alerts.find((a) => a.status === "ACTIVE") || null;
      renderDashboardMap(latestRealCoords, activeAlert);
    });
  });

  document.getElementById("dashboardLogoutBtn")?.addEventListener("click", async () => {
    await SafetyAPI.logoutUser();
    showToast("Logged out successfully.", "info");
    setTimeout(() => {
      window.location.href = "login.html";
    }, 350);
  });

  // Quick Android Safety Shortcuts (1-Tap Siren, Quick Share GPS, Shake-to-SOS)
  let quickSirenCtx = null;
  let quickSirenTimer = null;
  const quickSirenBtn = document.getElementById("quickSirenBtn");

  const stopQuickSiren = () => {
    if (quickSirenTimer) {
      clearInterval(quickSirenTimer);
      quickSirenTimer = null;
    }
    if (quickSirenCtx) {
      quickSirenCtx.close().catch(() => {});
      quickSirenCtx = null;
    }
    quickSirenBtn?.classList.remove("active-siren");
    if (quickSirenBtn) {
      quickSirenBtn.querySelector("span").textContent = "Quick Siren";
    }
  };

  quickSirenBtn?.addEventListener("click", async () => {
    if (quickSirenTimer) {
      stopQuickSiren();
      showToast("Quick siren stopped.", "info");
      return;
    }
    const AudioCtx = window.AudioContext || window.webkitAudioContext;
    if (!AudioCtx) {
      showToast("Web Audio API not supported in this browser.", "error");
      return;
    }
    try {
      quickSirenCtx = new AudioCtx();
      if (quickSirenCtx.state === "suspended") await quickSirenCtx.resume();
      const beep = () => {
        if (!quickSirenCtx) return;
        const now = quickSirenCtx.currentTime;
        const osc = quickSirenCtx.createOscillator();
        const gain = quickSirenCtx.createGain();
        osc.type = "sawtooth";
        osc.frequency.setValueAtTime(880, now);
        osc.frequency.linearRampToValueAtTime(1480, now + 0.35);
        osc.frequency.linearRampToValueAtTime(880, now + 0.7);
        gain.gain.setValueAtTime(0.35, now);
        gain.gain.exponentialRampToValueAtTime(0.01, now + 0.72);
        osc.connect(gain);
        gain.connect(quickSirenCtx.destination);
        osc.start(now);
        osc.stop(now + 0.74);
      };
      beep();
      quickSirenTimer = setInterval(beep, 760);
      quickSirenBtn.classList.add("active-siren");
      quickSirenBtn.querySelector("span").textContent = "Stop Siren";
      triggerHaptic([100, 50, 100]);
      showToast("Loud emergency siren active! Tap again to stop.", "error");
    } catch {
      showToast("Audio playback blocked by browser settings.", "error");
    }
  });

  document.getElementById("quickShareGpsBtn")?.addEventListener("click", async () => {
    try {
      const coords = latestRealCoords || (await getRealGpsPosition());
      const mapsUrl = `https://www.google.com/maps?q=${coords.latitude},${coords.longitude}`;
      const text = `My current live GPS location: ${mapsUrl}`;
      if (navigator.share) {
        try {
          await navigator.share({ title: "My Live GPS Location", text, url: mapsUrl });
          return;
        } catch {
          // fallback to clipboard
        }
      }
      await navigator.clipboard.writeText(text);
      showToast("Real GPS Google Maps link copied!", "success");
    } catch (err) {
      showToast(err.message || "Enable GPS permission first to share real location.", "error");
    }
  });

  // Shake-to-SOS (Android DeviceMotion API)
  const shakeBtn = document.getElementById("shakeSosToggleBtn");
  const shakeLabel = document.getElementById("shakeSosLabel");
  let shakeEnabled = localStorage.getItem("wss_shake_sos") === "1";
  let shakeCount = 0;
  let lastShakeAt = 0;

  const onDeviceMotion = (e) => {
    if (!shakeEnabled) return;
    const acc = e.accelerationIncludingGravity;
    if (!acc) return;
    const magnitude = Math.abs(acc.x || 0) + Math.abs(acc.y || 0) + Math.abs(acc.z || 0);
    if (magnitude > 34) {
      const now = Date.now();
      if (now - lastShakeAt > 350) {
        lastShakeAt = now;
        shakeCount += 1;
        if (shakeCount >= 3) {
          shakeCount = 0;
          sosController.openConfirmModal("DASHBOARD");
        }
      }
    } else if (Date.now() - lastShakeAt > 2500) {
      shakeCount = 0;
    }
  };

  const syncShakeUi = () => {
    if (shakeLabel) shakeLabel.textContent = shakeEnabled ? "Shake SOS: On" : "Shake SOS: Off";
    shakeBtn?.classList.toggle("active-siren", shakeEnabled);
    if (shakeEnabled) {
      window.addEventListener("devicemotion", onDeviceMotion);
    } else {
      window.removeEventListener("devicemotion", onDeviceMotion);
    }
  };

  syncShakeUi();

  shakeBtn?.addEventListener("click", async () => {
    if (!shakeEnabled && typeof DeviceMotionEvent !== "undefined" && typeof DeviceMotionEvent.requestPermission === "function") {
      try {
        const perm = await DeviceMotionEvent.requestPermission();
        if (perm !== "granted") {
          showToast("Motion sensor permission denied.", "error");
          return;
        }
      } catch {
        // ignore on non-iOS browsers
      }
    }
    shakeEnabled = !shakeEnabled;
    localStorage.setItem("wss_shake_sos", shakeEnabled ? "1" : "0");
    syncShakeUi();
    showToast(
      shakeEnabled
        ? "Shake-to-SOS enabled! Shake phone firmly 3 times to open SOS."
        : "Shake-to-SOS disabled.",
      "info"
    );
  });

  // Profile update form
  const profileForm = document.getElementById("profileForm");
  const profBanner = document.getElementById("profileBanner");

  profileForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    showFormBanner(profBanner, "");

    const nameEl = document.getElementById("profName");
    const phoneEl = document.getElementById("profPhone");
    const emerEl = document.getElementById("profEmergencyPhone");
    const bloodEl = document.getElementById("profBloodGroup");
    const addrEl = document.getElementById("profHomeAddress");
    const medEl = document.getElementById("profMedicalNotes");

    let valid = true;
    if (nameEl.value.trim().length < 2) {
      setFieldError(nameEl, document.getElementById("profNameError"), "Enter full name (min 2 chars).");
      valid = false;
    } else {
      setFieldError(nameEl, document.getElementById("profNameError"), "");
    }

    if (!validatePhone(phoneEl.value)) {
      setFieldError(phoneEl, document.getElementById("profPhoneError"), "Enter a valid mobile number.");
      valid = false;
    } else {
      setFieldError(phoneEl, document.getElementById("profPhoneError"), "");
    }

    if (emerEl.value.trim() && !validatePhone(emerEl.value)) {
      setFieldError(
        emerEl,
        document.getElementById("profEmergencyPhoneError"),
        "Enter a valid emergency contact number."
      );
      valid = false;
    } else {
      setFieldError(emerEl, document.getElementById("profEmergencyPhoneError"), "");
    }

    if (!valid) return;

    const saveBtn = document.getElementById("saveProfileBtn");
    saveBtn.disabled = true;
    saveBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Saving...`;

    try {
      await SafetyAPI.updateProfile({
        fullName: nameEl.value,
        mobileNumber: phoneEl.value,
        emergencyContactNumber: emerEl.value,
        bloodGroup: bloodEl?.value || "",
        homeAddress: addrEl?.value || "",
        medicalNotes: medEl?.value || ""
      });
      await refreshDashboard();
      showFormBanner(profBanner, "Safety profile updated in SQLite database.", "success");
      showToast("Profile updated!", "success");
    } catch (err) {
      showFormBanner(profBanner, err.message || "Failed to update profile.", "error");
    } finally {
      saveBtn.disabled = false;
      saveBtn.innerHTML = `<i class="fa-solid fa-floppy-disk"></i> Save Profile`;
    }
  });
});
