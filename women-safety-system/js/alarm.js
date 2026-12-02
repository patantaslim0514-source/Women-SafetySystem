/**
 * ============================================================================
 * Women Safety System — Alarm & Fake-Call Alert Module
 * ============================================================================
 * Completely separate from the actual SOS Emergency Notification system (sos.js).
 * Handles browser Web Audio API permission & playback restrictions cleanly.
 */

import { requireAuth, showToast, showFormBanner } from "./auth.js";

let alarmCtx = null;
let alarmInterval = null;
let isAlarmActive = false;

let ringCtx = null;
let ringInterval = null;
let fakeCallTimer = null;
let callDurationInterval = null;

async function createUnlockedAudioContext(existingCtx) {
  const AudioCtx = window.AudioContext || window.webkitAudioContext;
  if (!AudioCtx) {
    throw new Error("Web Audio API is not supported in this browser.");
  }
  const ctx = existingCtx && existingCtx.state !== "closed" ? existingCtx : new AudioCtx();
  if (ctx.state === "suspended") {
    await ctx.resume();
  }
  return ctx;
}

function playSirenSweep(ctx) {
  const now = ctx.currentTime;
  const osc1 = ctx.createOscillator();
  const osc2 = ctx.createOscillator();
  const masterGain = ctx.createGain();

  osc1.type = "sawtooth";
  osc2.type = "square";

  osc1.frequency.setValueAtTime(820, now);
  osc1.frequency.linearRampToValueAtTime(1480, now + 0.4);
  osc1.frequency.linearRampToValueAtTime(820, now + 0.8);

  osc2.frequency.setValueAtTime(410, now);
  osc2.frequency.linearRampToValueAtTime(740, now + 0.4);
  osc2.frequency.linearRampToValueAtTime(410, now + 0.8);

  masterGain.gain.setValueAtTime(0.42, now);
  masterGain.gain.exponentialRampToValueAtTime(0.02, now + 0.82);

  osc1.connect(masterGain);
  osc2.connect(masterGain);
  masterGain.connect(ctx.destination);

  osc1.start(now);
  osc2.start(now);
  osc1.stop(now + 0.84);
  osc2.stop(now + 0.84);
}

function stopLoudAlarm(ui) {
  isAlarmActive = false;
  if (alarmInterval) {
    clearInterval(alarmInterval);
    alarmInterval = null;
  }
  if (alarmCtx) {
    alarmCtx.close().catch(() => {});
    alarmCtx = null;
  }

  ui.startBtn.disabled = false;
  ui.stopBtn.disabled = true;
  ui.warningBanner.classList.add("hidden");
  ui.statusBadge.className = "badge badge-navy";
  ui.statusBadge.innerHTML = `<i class="fa-solid fa-volume-off"></i> Alarm Standby`;
}

function stopFakeCallAudio() {
  if (ringInterval) {
    clearInterval(ringInterval);
    ringInterval = null;
  }
  if (ringCtx) {
    ringCtx.close().catch(() => {});
    ringCtx = null;
  }
}

function playRingToneBurst(ctx) {
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = "sine";
  osc.frequency.setValueAtTime(440, now);
  osc.frequency.setValueAtTime(480, now + 0.25);
  gain.gain.setValueAtTime(0.22, now);
  gain.gain.exponentialRampToValueAtTime(0.01, now + 0.75);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.78);
}

document.addEventListener("DOMContentLoaded", async () => {
  const user = await requireAuth();
  if (!user) return;

  const startBtn = document.getElementById("startAlarmBtn");
  const stopBtn = document.getElementById("stopAlarmBtn");
  const warningBanner = document.getElementById("alarmWarningBanner");
  const audioErrorBanner = document.getElementById("alarmAudioErrorBanner");
  const statusBadge = document.getElementById("alarmStatusBadge");

  const ui = { startBtn, stopBtn, warningBanner, statusBadge };

  startBtn?.addEventListener("click", async () => {
    if (isAlarmActive) return;
    showFormBanner(audioErrorBanner, "");

    try {
      alarmCtx = await createUnlockedAudioContext(alarmCtx);
      isAlarmActive = true;

      playSirenSweep(alarmCtx);
      alarmInterval = setInterval(() => {
        if (isAlarmActive && alarmCtx) {
          playSirenSweep(alarmCtx);
        }
      }, 860);

      startBtn.disabled = true;
      stopBtn.disabled = false;
      warningBanner.classList.remove("hidden");
      statusBadge.className = "badge badge-red";
      statusBadge.innerHTML = `<i class="fa-solid fa-volume-high"></i> ALARM ACTIVE`;
      showToast("Loud emergency warning alarm activated!", "error");
    } catch (err) {
      isAlarmActive = false;
      showFormBanner(
        audioErrorBanner,
        `Audio playback blocked or unavailable (${err.message}). Check browser sound permissions and unmute device volume.`,
        "error"
      );
    }
  });

  stopBtn?.addEventListener("click", () => {
    stopLoudAlarm(ui);
    showToast("Emergency warning alarm stopped.", "info");
  });

  /* ==========================================================================
     Fake-Call Demonstration Interface
     ========================================================================== */
  const fakeCallForm = document.getElementById("fakeCallForm");
  const callerInput = document.getElementById("fakeCallerName");
  const delaySelect = document.getElementById("fakeCallDelay");
  const triggerFakeCallBtn = document.getElementById("triggerFakeCallBtn");
  const fakeCallStatusText = document.getElementById("fakeCallScheduleNote");

  const fakeCallModal = document.getElementById("fakeCallModal");
  const modalCallerName = document.getElementById("fakeCallDisplayCaller");
  const modalCallSub = document.getElementById("fakeCallSubStatus");
  const acceptBtn = document.getElementById("fakeCallAcceptBtn");
  const declineBtn = document.getElementById("fakeCallDeclineBtn");

  const closeFakeCallModal = () => {
    stopFakeCallAudio();
    if (callDurationInterval) {
      clearInterval(callDurationInterval);
      callDurationInterval = null;
    }
    fakeCallModal.classList.remove("open");
    acceptBtn.classList.remove("hidden");
    declineBtn.innerHTML = `<i class="fa-solid fa-phone-slash"></i> Decline`;
  };

  const launchIncomingCall = async (callerName) => {
    modalCallerName.textContent = callerName;
    modalCallSub.textContent = "Incoming mobile call...";
    fakeCallModal.classList.add("open");

    try {
      ringCtx = await createUnlockedAudioContext(ringCtx);
      playRingToneBurst(ringCtx);
      ringInterval = setInterval(() => {
        if (ringCtx) playRingToneBurst(ringCtx);
      }, 1400);
    } catch {
      modalCallSub.textContent = "Incoming mobile call (browser muted delayed ringtone)...";
    }
  };

  fakeCallForm?.addEventListener("submit", async (e) => {
    e.preventDefault();
    if (fakeCallTimer) {
      clearTimeout(fakeCallTimer);
      fakeCallTimer = null;
    }

    const caller = callerInput.value.trim() || "Mom";
    const delaySec = Number(delaySelect.value || 0);

    try {
      ringCtx = await createUnlockedAudioContext(ringCtx);
    } catch {
      // Ignore if blocked; handled gracefully on ring
    }

    if (delaySec === 0) {
      fakeCallStatusText.textContent = "";
      launchIncomingCall(caller);
    } else {
      triggerFakeCallBtn.disabled = true;
      fakeCallStatusText.textContent = `Fake call from "${caller}" scheduled in ${delaySec} seconds...`;
      fakeCallTimer = setTimeout(() => {
        triggerFakeCallBtn.disabled = false;
        fakeCallStatusText.textContent = "";
        launchIncomingCall(caller);
      }, delaySec * 1000);
    }
  });

  acceptBtn?.addEventListener("click", () => {
    stopFakeCallAudio();
    acceptBtn.classList.add("hidden");
    declineBtn.innerHTML = `<i class="fa-solid fa-phone-slash"></i> End Call`;

    let seconds = 0;
    modalCallSub.textContent = "Connected • 00:00";
    callDurationInterval = setInterval(() => {
      seconds += 1;
      const mins = String(Math.floor(seconds / 60)).padStart(2, "0");
      const secs = String(seconds % 60).padStart(2, "0");
      modalCallSub.textContent = `Connected • ${mins}:${secs}`;
    }, 1000);
  });

  declineBtn?.addEventListener("click", () => {
    closeFakeCallModal();
    showToast("Fake call ended.", "info");
  });
});
