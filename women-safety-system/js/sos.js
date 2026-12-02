/**
 * ============================================================================
 * Women Safety System — SOS Emergency Alert Module
 * ============================================================================
 * Separate from the Alarm & Fake-Call module (alarm.js).
 * - Requires user confirmation before dispatch
 * - Captures real browser GPS coordinates (never uses fake coordinates)
 * - Saves alert record in SQLite database via /api/sos
 * - Reports honestly whether backend SMS delivery succeeded or manual/WhatsApp fallback is needed
 * - Generates a real Live Guardian Tracking link (/live-track.html?token=...)
 * - Supports cancelling accidental alerts and marking Safe / Resolved
 */

import { SafetyAPI } from "./api.js";
import { showToast, escapeHtml, triggerHaptic } from "./auth.js";

let isSosInFlight = false;
let lastSosSentAt = 0;
const SOS_COOLDOWN_MS = 15000;

export function getRealGpsPosition() {
  return new Promise((resolve, reject) => {
    if (!navigator.geolocation) {
      reject(new Error("Browser Geolocation API is not supported on this device."));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (pos) => {
        resolve({
          latitude: Number(pos.coords.latitude.toFixed(6)),
          longitude: Number(pos.coords.longitude.toFixed(6)),
          accuracy: Math.round(pos.coords.accuracy)
        });
      },
      (err) => {
        let msg = "Unable to retrieve your GPS location.";
        if (err.code === 1) {
          msg =
            "Location permission was denied. Please allow location access in your browser site settings to send accurate GPS coordinates.";
        } else if (err.code === 2) {
          msg = "GPS signal is currently unavailable. Please verify your device location services.";
        } else if (err.code === 3) {
          msg = "Location request timed out. Please move near an open area and retry.";
        }
        reject(new Error(msg));
      },
      {
        enableHighAccuracy: true,
        timeout: 12000,
        maximumAge: 0
      }
    );
  });
}

function formatWhatsAppUrl(phone, text) {
  const digits = String(phone || "").replace(/[^\d]/g, "");
  return `https://wa.me/${digits}?text=${encodeURIComponent(text)}`;
}

function ensureSosModalsExist() {
  if (document.getElementById("sosConfirmModal")) return;

  const markup = `
    <!-- Step 1: SOS Confirmation Modal -->
    <div id="sosConfirmModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sosConfirmTitle">
      <div class="modal-card">
        <div style="text-align:center;">
          <span class="badge badge-red"><i class="fa-solid fa-triangle-exclamation"></i> CONFIRM EMERGENCY SOS</span>
          <h2 id="sosConfirmTitle" style="margin-top:0.85rem; color:var(--navy-900);">Send Emergency SOS Alert?</h2>
          <p style="color:var(--slate-600); font-size:0.93rem; margin:0.6rem 0 1rem;">
            This will capture your real-time browser GPS coordinates, log an active SOS emergency in the database,
            create a live guardian tracking link, and dispatch alerts to your trusted contacts.
          </p>
        </div>

        <div class="form-group" style="text-align:left; margin-bottom:0.85rem;">
          <label for="sosSituationNote" class="form-label" style="font-size:0.84rem;">Optional Situation Note</label>
          <input type="text" id="sosSituationNote" class="form-control" maxlength="200" placeholder="e.g., Walking alone near main gate, feel unsafe" />
        </div>

        <div id="sosConfirmStatusBox" class="alert-banner hidden" role="alert"></div>

        <div style="display:flex; gap:0.75rem; justify-content:center; flex-wrap:wrap; margin-top:1rem;">
          <button type="button" id="sosConfirmSendBtn" class="btn btn-danger btn-lg">
            <i class="fa-solid fa-paper-plane"></i> Confirm &amp; Send SOS
          </button>
          <button type="button" id="sosConfirmCancelBtn" class="btn btn-outline btn-lg">
            <i class="fa-solid fa-xmark"></i> Cancel
          </button>
        </div>
      </div>
    </div>

    <!-- Step 2: SOS Result & Active Alert Management Modal -->
    <div id="sosResultModal" class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="sosResultTitle">
      <div class="modal-card" style="max-width:620px; max-height:92vh; overflow-y:auto;">
        <div style="display:flex; align-items:center; justify-content:space-between; gap:0.75rem; margin-bottom:0.85rem;">
          <span id="sosResultBadge" class="badge badge-red"><i class="fa-solid fa-tower-broadcast"></i> SOS ALERT ACTIVE</span>
          <button type="button" id="sosResultCloseBtn" class="btn btn-sm btn-outline">Close</button>
        </div>

        <h2 id="sosResultTitle" style="color:var(--navy-900); font-size:1.25rem; margin-bottom:0.65rem;">SOS Alert Status</h2>

        <div id="sosDeliveryNotice" class="alert-banner info" role="status"></div>

        <div style="background:var(--navy-50); border:1px solid var(--slate-200); border-radius:10px; padding:0.95rem; margin-bottom:1rem;">
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:0.45rem; flex-wrap:wrap; gap:0.5rem;">
            <strong style="font-size:0.84rem; color:var(--navy-900);">Emergency Message &amp; Live Guardian Link</strong>
            <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
              <button type="button" id="sosCopyMsgBtn" class="btn btn-sm btn-soft-navy">
                <i class="fa-regular fa-copy"></i> Copy Message
              </button>
              <a id="sosLiveLinkBtn" href="#" target="_blank" rel="noopener" class="btn btn-sm btn-primary">
                <i class="fa-solid fa-satellite-dish"></i> Open Live Tracker
              </a>
            </div>
          </div>
          <p id="sosGeneratedMessage" style="font-size:0.88rem; color:var(--slate-800); word-break:break-word;"></p>
          <div style="margin-top:0.55rem; font-size:0.82rem; color:var(--slate-600);">
            Coordinates: <strong id="sosResultCoords">--</strong> •
            <a id="sosResultMapsLink" href="#" target="_blank" rel="noopener" style="color:var(--red-600); font-weight:600; text-decoration:underline;">Open in Google Maps</a>
          </div>
        </div>

        <h3 style="font-size:0.95rem; color:var(--navy-900); margin-bottom:0.55rem;">
          <i class="fa-solid fa-address-book" style="color:var(--red-600);"></i> Notify Registered Emergency Contacts
        </h3>
        <div id="sosContactsFallbackList" style="display:flex; flex-direction:column; gap:0.55rem; margin-bottom:1.15rem;"></div>

        <div style="display:flex; gap:0.65rem; flex-wrap:wrap; justify-content:space-between; border-top:1px solid var(--slate-200); padding-top:1rem;">
          <button type="button" id="sosCancelAccidentalBtn" class="btn btn-outline">
            <i class="fa-solid fa-ban"></i> Cancel Accidental Alert
          </button>
          <div style="display:flex; gap:0.5rem; flex-wrap:wrap;">
            <a href="tel:112" class="btn btn-danger">
              <i class="fa-solid fa-phone-volume"></i> Call 112
            </a>
            <button type="button" id="sosMarkSafeBtn" class="btn btn-primary">
              <i class="fa-solid fa-shield-check"></i> Mark Safe
            </button>
          </div>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", markup);
}

export function initSosModule({ onAlertStateChange, defaultSource = "DASHBOARD" } = {}) {
  ensureSosModalsExist();

  const triggerBtn = document.getElementById("sosTriggerBtn");
  const confirmModal = document.getElementById("sosConfirmModal");
  const confirmStatusBox = document.getElementById("sosConfirmStatusBox");
  const confirmSendBtn = document.getElementById("sosConfirmSendBtn");
  const confirmCancelBtn = document.getElementById("sosConfirmCancelBtn");
  const situationNoteInput = document.getElementById("sosSituationNote");

  const resultModal = document.getElementById("sosResultModal");
  const resultCloseBtn = document.getElementById("sosResultCloseBtn");
  const resultBadge = document.getElementById("sosResultBadge");
  const deliveryNotice = document.getElementById("sosDeliveryNotice");
  const generatedMessageEl = document.getElementById("sosGeneratedMessage");
  const resultCoordsEl = document.getElementById("sosResultCoords");
  const resultMapsLink = document.getElementById("sosResultMapsLink");
  const liveLinkBtn = document.getElementById("sosLiveLinkBtn");
  const contactsListEl = document.getElementById("sosContactsFallbackList");
  const copyMsgBtn = document.getElementById("sosCopyMsgBtn");
  const cancelAccidentalBtn = document.getElementById("sosCancelAccidentalBtn");
  const markSafeBtn = document.getElementById("sosMarkSafeBtn");

  let currentActiveAlertId = null;
  let pendingTriggerSource = defaultSource;

  const setConfirmBanner = (msg, type = "error") => {
    if (!msg) {
      confirmStatusBox.className = "alert-banner hidden";
      confirmStatusBox.innerHTML = "";
      return;
    }
    confirmStatusBox.className = `alert-banner ${type}`;
    confirmStatusBox.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i><span></span>`;
    confirmStatusBox.querySelector("span").textContent = msg;
  };

  const openConfirmModal = (source = defaultSource) => {
    if (isSosInFlight) {
      showToast("SOS request is already in progress. Please wait.", "info");
      return;
    }

    const elapsed = Date.now() - lastSosSentAt;
    if (lastSosSentAt > 0 && elapsed < SOS_COOLDOWN_MS) {
      const waitSec = Math.ceil((SOS_COOLDOWN_MS - elapsed) / 1000);
      showToast(`Please wait ${waitSec}s before sending another SOS alert to prevent duplicates.`, "info");
      return;
    }

    triggerHaptic([80, 40, 80]);
    pendingTriggerSource = source;
    setConfirmBanner("");
    if (situationNoteInput) situationNoteInput.value = "";
    confirmSendBtn.disabled = false;
    confirmSendBtn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> Confirm &amp; Send SOS`;
    confirmModal.classList.add("open");
  };

  triggerBtn?.addEventListener("click", () => openConfirmModal(defaultSource));

  confirmCancelBtn?.addEventListener("click", () => {
    if (isSosInFlight) return;
    confirmModal.classList.remove("open");
    showToast("SOS confirmation cancelled.", "info");
  });

  confirmSendBtn?.addEventListener("click", async () => {
    if (isSosInFlight) return;
    isSosInFlight = true;
    setConfirmBanner("");

    confirmSendBtn.disabled = true;
    confirmSendBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Acquiring Real GPS...`;

    try {
      // 1. Capture real GPS coordinates (throws if permission denied / unavailable)
      const coords = await getRealGpsPosition();
      const situationNote = situationNoteInput?.value?.trim() || "";

      confirmSendBtn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Logging &amp; Dispatching...`;

      // 2. Save in SQLite backend & attempt real SMS/Webhook dispatch
      const result = await SafetyAPI.createSosAlert({
        latitude: coords.latitude,
        longitude: coords.longitude,
        accuracy: coords.accuracy,
        situationNote,
        triggerSource: pendingTriggerSource
      });

      const { alert, contacts } = result;
      currentActiveAlertId = alert.id;
      lastSosSentAt = Date.now();

      // 3. Honest delivery banner (never claim SMS sent unless Twilio actually succeeded)
      let deliveryType = "info";
      if (alert.deliveryStatus === "SMS_SENT") {
        deliveryType = "success";
      } else if (
        alert.deliveryStatus === "NO_CONTACTS" ||
        alert.deliveryStatus === "SMS_DISPATCH_FAILED" ||
        alert.deliveryStatus === "DB_RECORDED_SMS_NOT_CONFIGURED"
      ) {
        deliveryType = "error";
      }

      const fullShareText = `${alert.message} Live Tracker: ${alert.shareUrl}`;

      confirmModal.classList.remove("open");
      resultBadge.className = "badge badge-red";
      resultBadge.innerHTML = `<i class="fa-solid fa-tower-broadcast"></i> SOS ALERT ACTIVE`;
      deliveryNotice.className = `alert-banner ${deliveryType}`;
      deliveryNotice.innerHTML = `<i class="fa-solid ${
        deliveryType === "success" ? "fa-circle-check" : "fa-triangle-exclamation"
      }"></i><span></span>`;
      deliveryNotice.querySelector("span").textContent = alert.deliveryMessage;

      generatedMessageEl.textContent = fullShareText;
      resultCoordsEl.textContent = `${alert.latitude}, ${alert.longitude} (±${alert.accuracy ?? "?"}m)`;
      resultMapsLink.href = alert.mapsUrl;
      liveLinkBtn.href = alert.shareUrl;

      if (!contacts || contacts.length === 0) {
        contactsListEl.innerHTML = `
          <div style="font-size:0.86rem; color:var(--slate-600);">
            No emergency contacts saved yet. <a href="contacts.html" style="color:var(--red-600); font-weight:600; text-decoration:underline;">Add Emergency Contacts</a>
          </div>
        `;
      } else {
        contactsListEl.innerHTML = contacts
          .map((c) => {
            const smsHref = `sms:${encodeURIComponent(c.phone)}?body=${encodeURIComponent(fullShareText)}`;
            const waHref = formatWhatsAppUrl(c.phone, fullShareText);
            return `
              <div style="display:flex; align-items:center; justify-content:space-between; gap:0.65rem; flex-wrap:wrap; padding:0.65rem 0.85rem; border:1px solid var(--slate-200); border-radius:10px;">
                <div>
                  <strong style="color:var(--navy-900);">${escapeHtml(c.name)}</strong>
                  ${c.isPrimary ? `<span class="badge badge-red" style="margin-left:0.35rem; font-size:0.68rem;">Primary</span>` : ""}
                  <div style="font-size:0.82rem; color:var(--slate-600);">${escapeHtml(c.relationship)} • ${escapeHtml(c.phone)}</div>
                </div>
                <div style="display:flex; gap:0.4rem; flex-wrap:wrap;">
                  <a href="${waHref}" target="_blank" rel="noopener" class="btn btn-sm btn-primary" style="background:#16a34a;">
                    <i class="fa-brands fa-whatsapp"></i> WhatsApp
                  </a>
                  <a href="${smsHref}" class="btn btn-sm btn-danger">
                    <i class="fa-solid fa-comment-sms"></i> SMS
                  </a>
                  <a href="tel:${escapeHtml(c.phone)}" class="btn btn-sm btn-outline">
                    <i class="fa-solid fa-phone"></i> Call
                  </a>
                </div>
              </div>
            `;
          })
          .join("");
      }

      resultModal.classList.add("open");
      if (typeof onAlertStateChange === "function") {
        onAlertStateChange(alert);
      }
    } catch (err) {
      setConfirmBanner(err.message || "Failed to send SOS alert.", "error");
      confirmSendBtn.disabled = false;
      confirmSendBtn.innerHTML = `<i class="fa-solid fa-rotate-right"></i> Retry GPS &amp; Send SOS`;
    } finally {
      isSosInFlight = false;
    }
  });

  copyMsgBtn?.addEventListener("click", async () => {
    try {
      await navigator.clipboard.writeText(generatedMessageEl.textContent);
      showToast("Emergency message & live link copied to clipboard.", "success");
    } catch {
      showToast("Clipboard unavailable. Please select and copy manually.", "error");
    }
  });

  resultCloseBtn?.addEventListener("click", () => {
    resultModal.classList.remove("open");
  });

  cancelAccidentalBtn?.addEventListener("click", async () => {
    if (!currentActiveAlertId) return;
    await SafetyAPI.updateSosStatus(currentActiveAlertId, "CANCELLED");
    lastSosSentAt = 0;
    resultModal.classList.remove("open");
    showToast("Accidental SOS alert cancelled and updated in database.", "info");
    if (typeof onAlertStateChange === "function") {
      onAlertStateChange();
    }
  });

  markSafeBtn?.addEventListener("click", async () => {
    if (!currentActiveAlertId) return;
    await SafetyAPI.updateSosStatus(currentActiveAlertId, "RESOLVED");
    lastSosSentAt = 0;
    resultModal.classList.remove("open");
    showToast("Alert marked as Resolved. Stay safe!", "success");
    if (typeof onAlertStateChange === "function") {
      onAlertStateChange();
    }
  });

  return { openConfirmModal };
}
