(function () {
  'use strict';

  const state = {
    auth: { loggedIn: false, user: null, language: 'en', hasAccounts: false },
    authMode: 'login',
    profile: {},
    contacts: [],
    tracking: { isActive: false, shareToken: '', currentLocation: null, history: [] },
    alerts: [],
    checklist: {},
    resources: { helplines: [], guidance: [], awarenessTips: [], preparednessChecklist: [] },
    selectedGuidanceId: null,
    watchId: null,
    simTimer: null,
    simCoords: { lat: 16.5062, lng: 80.6480 },
    sosCountdownTimer: null,
    fakeCallScheduleTimer: null,
    fakeCallDurationTimer: null
  };

  function getLangBundle() {
    if (window.SamsthitiI18n) {
      return window.SamsthitiI18n.getBundle(state.auth.language || 'en');
    }
    return {};
  }

  function t(key, fallback = '') {
    const b = getLangBundle();
    return b[key] !== undefined ? b[key] : fallback;
  }

  function applyLanguage(lang) {
    state.auth.language = lang || 'en';
    document.documentElement.lang = state.auth.language;
    const bundle = getLangBundle();

    document.querySelectorAll('[data-i18n]').forEach((el) => {
      const key = el.dataset.i18n;
      if (bundle[key] !== undefined) {
        el.textContent = bundle[key];
      }
    });

    document.querySelectorAll('[data-i18n-placeholder]').forEach((el) => {
      const key = el.dataset.i18nPlaceholder;
      if (bundle[key] !== undefined) {
        el.placeholder = bundle[key];
      }
    });

    document.querySelectorAll('#loginLangPills .lang-pill').forEach((btn) => {
      btn.classList.toggle('active', btn.dataset.lang === state.auth.language);
    });

    const profLang = document.getElementById('profileLanguageSelect');
    if (profLang) profLang.value = state.auth.language;

    updateAuthModeUi();
    renderAll();
  }

  function updateAuthModeUi() {
    const isReg = state.authMode === 'register';
    const regFields = document.getElementById('authRegisterFields');
    const signInTab = document.getElementById('authTabSignIn');
    const regTab = document.getElementById('authTabRegister');
    const submitBtn = document.getElementById('authSubmitBtn');
    if (regFields) regFields.classList.toggle('hidden', !isReg);
    if (signInTab) signInTab.classList.toggle('active', !isReg);
    if (regTab) regTab.classList.toggle('active', isReg);
    if (submitBtn) {
      submitBtn.textContent = isReg ? t('registerBtn', 'Create Account & Continue') : t('loginBtn', 'Sign In & Continue');
    }
  }

  function renderAuthGate() {
    const authScreen = document.getElementById('authScreen');
    const mainApp = document.getElementById('mainAppContainer');
    const loggedIn = Boolean(state.auth && state.auth.loggedIn);
    if (authScreen) authScreen.classList.toggle('hidden', loggedIn);
    if (mainApp) mainApp.classList.toggle('hidden', !loggedIn);
  }

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  function formatTime(iso) {
    if (!iso) return '--';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '--' : d.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  }

  function showToast(message) {
    const el = document.getElementById('toast');
    el.textContent = message;
    el.classList.remove('hidden');
    clearTimeout(el._timer);
    el._timer = setTimeout(() => el.classList.add('hidden'), 3200);
  }

  async function api(url, options = {}) {
    const res = await fetch(url, {
      headers: { 'Content-Type': 'application/json' },
      ...options
    });
    const data = await res.json().catch(() => ({}));
    if (!res.ok) {
      throw new Error(data.error || `Request failed (${res.status})`);
    }
    return data;
  }

  // Navigation
  function switchTab(tabName) {
    document.querySelectorAll('.tab-panel').forEach((p) => p.classList.remove('active'));
    const target = document.getElementById(`tab-${tabName}`);
    if (target) target.classList.add('active');

    document.querySelectorAll('[data-nav]').forEach((btn) => {
      if (btn.classList.contains('nav-item') || btn.classList.contains('mnav-item')) {
        btn.classList.toggle('active', btn.dataset.nav === tabName);
      }
    });
  }

  // Rendering functions
  function renderStatusPills() {
    const gpsBadge = document.getElementById('gpsStatusBadge');
    const sosBadge = document.getElementById('sosStatusBadge');
    const activeAlert = state.alerts.find((a) => a.status === 'active');

    if (state.tracking.isActive) {
      gpsBadge.textContent = state.simTimer ? t('gpsSim', 'GPS: Simulated Live') : t('gpsLive', 'GPS: Live Tracking');
      gpsBadge.className = 'pill pill-active';
    } else if (state.tracking.currentLocation) {
      gpsBadge.textContent = t('gpsReady', 'GPS: Fix Ready');
      gpsBadge.className = 'pill pill-safe';
    } else {
      gpsBadge.textContent = t('gpsStandby', 'GPS: Standby');
      gpsBadge.className = 'pill pill-muted';
    }

    if (activeAlert) {
      sosBadge.textContent = t('statusSosActive', 'SOS ACTIVE');
      sosBadge.className = 'pill pill-danger';
    } else {
      sosBadge.textContent = t('statusSafe', 'Safe');
      sosBadge.className = 'pill pill-safe';
    }

    const activeContacts = state.contacts.filter((c) => c.notifyOnSos !== false).length;
    document.getElementById('contactCountPill').textContent = `${activeContacts} ${t('savedContactsTitle', 'trusted contact(s)')}`;
  }

  function renderActiveSosBanner() {
    const banner = document.getElementById('activeSosBanner');
    const activeAlert = state.alerts.find((a) => a.status === 'active');
    if (!activeAlert) {
      banner.classList.add('hidden');
      return;
    }

    banner.classList.remove('hidden');
    document.getElementById('activeSosTitle').textContent = `SOS Active — Dispatched to ${activeAlert.recipients.length} contact(s)`;
    const locText = activeAlert.location
      ? `${activeAlert.location.lat}, ${activeAlert.location.lng}`
      : 'Coordinates pending';
    document.getElementById('activeSosMeta').textContent = `Triggered at ${formatTime(activeAlert.triggeredAt)} • GPS: ${locText}`;

    const fullShareUrl = `${window.location.origin}${activeAlert.sharePath}`;
    const dispatchEl = document.getElementById('activeSosDispatch');

    if (activeAlert.recipients.length === 0) {
      dispatchEl.innerHTML = `<div class="dispatch-chip">No emergency contacts configured yet. <a href="#" onclick="return false" data-nav="contacts">Add Contacts</a></div>`;
      return;
    }

    dispatchEl.innerHTML = activeAlert.recipients
      .map((r) => {
        const smsBody = encodeURIComponent(`${activeAlert.message} Live tracker: ${fullShareUrl}`);
        const cleanPhone = r.phone.replace(/[^\d+]/g, '');
        const waPhone = cleanPhone.replace(/^\+/, '');
        return `
          <div class="dispatch-chip">
            <strong>${escapeHtml(r.name)}</strong> (${escapeHtml(r.relation)})<br />
            <span>${escapeHtml(r.phone)} • Alert Logged</span>
            <div class="dispatch-actions">
              <a href="tel:${escapeHtml(cleanPhone)}">Call</a>
              <a href="sms:${escapeHtml(cleanPhone)}?body=${smsBody}">Send SMS</a>
              <a href="https://wa.me/${escapeHtml(waPhone)}?text=${smsBody}" target="_blank" rel="noopener noreferrer">WhatsApp</a>
            </div>
          </div>
        `;
      })
      .join('');
  }

  function renderSosSnapshotAndHistory() {
    const loc = state.tracking.currentLocation;
    const preview = document.getElementById('sosLocationPreview');
    if (loc) {
      const mapsUrl = `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
      preview.innerHTML = `
        <div><strong>Lat:</strong> ${loc.lat} &nbsp; <strong>Lng:</strong> ${loc.lng}</div>
        <p class="muted" style="margin: 0.25rem 0 0.5rem;">Source: ${escapeHtml(loc.source.toUpperCase())} • Updated ${formatTime(loc.timestamp)}</p>
        <div class="btn-row">
          <a href="${mapsUrl}" target="_blank" rel="noopener noreferrer" class="btn btn-outline btn-sm">Open in Maps</a>
          <button type="button" id="captureGpsNowBtn" class="btn btn-secondary btn-sm">Refresh GPS</button>
        </div>
      `;
    } else {
      preview.innerHTML = `
        <p class="muted">No GPS fix captured yet. Click "Get Current GPS" or enable tracking.</p>
        <button type="button" id="captureGpsNowBtn" class="btn btn-secondary btn-sm">Get Current GPS</button>
      `;
    }
    const refreshBtn = document.getElementById('captureGpsNowBtn');
    if (refreshBtn) refreshBtn.addEventListener('click', () => captureSingleGpsFix(true));

    const list = document.getElementById('alertHistoryList');
    if (state.alerts.length === 0) {
      list.innerHTML = '<p class="muted">No SOS alerts triggered yet.</p>';
      return;
    }

    list.innerHTML = state.alerts
      .slice(0, 6)
      .map((a) => `
        <div class="list-item">
          <div>
            <h4>${a.status === 'active' ? '🔴 ACTIVE SOS' : '🟢 Resolved SOS'} • ${formatTime(a.triggeredAt)}</h4>
            <p>${escapeHtml(a.message)}</p>
            <p>Recipients notified: ${a.recipients.length}</p>
          </div>
          ${a.status === 'active'
            ? `<button type="button" class="btn btn-outline btn-sm" data-resolve-sos="${escapeHtml(a.id)}">Resolve</button>`
            : ''}
        </div>
      `)
      .join('');
  }

  function renderTrackingView() {
    const loc = state.tracking.currentLocation;
    const activeAlert = Boolean(state.alerts.find((a) => a.status === 'active'));
    const canvas = document.getElementById('gpsMapCanvas');
    window.renderGpsCanvas(canvas, loc, state.tracking.history, activeAlert);

    const toggleBtn = document.getElementById('toggleTrackingBtn');
    toggleBtn.textContent = state.tracking.isActive ? t('stopTracking', 'Stop Tracking') : t('startTracking', 'Start Tracking');
    toggleBtn.className = state.tracking.isActive ? 'btn btn-danger btn-sm' : 'btn btn-primary btn-sm';

    const simBtn = document.getElementById('simulateGpsBtn');
    simBtn.textContent = state.simTimer ? t('stopSimulation', 'Stop Simulation') : t('simulateGps', 'Simulate GPS');

    document.getElementById('latVal').textContent = loc ? loc.lat.toFixed(6) : '--';
    document.getElementById('lngVal').textContent = loc ? loc.lng.toFixed(6) : '--';
    document.getElementById('accVal').textContent = loc
      ? `${loc.accuracy ? `${loc.accuracy}m` : 'Exact'} (${loc.source.toUpperCase()})`
      : '--';
    document.getElementById('timeVal').textContent = loc ? formatTime(loc.timestamp) : '--';
    document.getElementById('mapOverlayCoords').textContent = loc
      ? `Lat ${loc.lat.toFixed(5)}, Lng ${loc.lng.toFixed(5)}`
      : 'Waiting for GPS signal...';

    const mapsLink = document.getElementById('openGoogleMapsLink');
    if (loc) {
      mapsLink.href = `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
      mapsLink.classList.remove('disabled');
    } else {
      mapsLink.href = '#';
      mapsLink.classList.add('disabled');
    }

    const shareUrl = `${window.location.origin}/track.html?token=${encodeURIComponent(state.tracking.shareToken)}`;
    document.getElementById('shareLinkInput').value = shareUrl;
    document.getElementById('openSharePageBtn').href = shareUrl;

    const historyEl = document.getElementById('locationHistoryList');
    if (state.tracking.history.length === 0) {
      historyEl.innerHTML = '<p class="muted">No location points recorded yet.</p>';
    } else {
      historyEl.innerHTML = state.tracking.history
        .slice(0, 8)
        .map((pt) => `
          <div class="list-item">
            <div>
              <h4>${pt.lat.toFixed(5)}, ${pt.lng.toFixed(5)}</h4>
              <p>${pt.source.toUpperCase()} • ${formatTime(pt.timestamp)}</p>
            </div>
            <a class="btn btn-outline btn-sm" href="https://maps.google.com/?q=${pt.lat},${pt.lng}" target="_blank" rel="noopener noreferrer">Map</a>
          </div>
        `)
        .join('');
    }
  }

  function renderContactsAndHelplines() {
    const listEl = document.getElementById('contactsList');
    if (state.contacts.length === 0) {
      listEl.innerHTML = '<p class="muted">No trusted contacts added yet. Add family or friends above.</p>';
    } else {
      listEl.innerHTML = state.contacts
        .map((c) => {
          const cleanPhone = c.phone.replace(/[^\d+]/g, '');
          return `
            <div class="list-item">
              <div>
                <h4>${escapeHtml(c.name)} ${c.isPrimary ? '<span class="pill pill-active">Primary</span>' : ''}</h4>
                <p>${escapeHtml(c.relation)} • ${escapeHtml(c.phone)}</p>
                <p>${c.notifyOnSos !== false ? 'SOS Alerts: Enabled' : 'SOS Alerts: Muted'}${c.email ? ` • ${escapeHtml(c.email)}` : ''}</p>
              </div>
              <div class="btn-row">
                <a href="tel:${escapeHtml(cleanPhone)}" class="btn btn-outline btn-sm">Call</a>
                <button type="button" class="btn btn-outline btn-sm" data-edit-contact="${escapeHtml(c.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-delete-contact="${escapeHtml(c.id)}">Delete</button>
              </div>
            </div>
          `;
        })
        .join('');
    }

    const helplinesEl = document.getElementById('helplinesList');
    helplinesEl.innerHTML = state.resources.helplines
      .map((h) => `
        <div class="helpline-card">
          <div>
            <span class="pill pill-muted">${escapeHtml(h.category)}</span>
            <h4 style="margin: 0.45rem 0 0.2rem;">${escapeHtml(h.name)}</h4>
            <div class="helpline-num">${escapeHtml(h.number)}</div>
          </div>
          <a href="tel:${escapeHtml(h.number)}" class="btn btn-danger btn-sm">Dial ${escapeHtml(h.number)}</a>
        </div>
      `)
      .join('');
  }

  function getLocalizedGuidanceItem(item) {
    if (!item) return null;
    const translated = getLangBundle().guidanceItems?.[item.id];
    if (!translated) return item;
    return {
      ...item,
      title: translated.title || item.title,
      summary: translated.summary || item.summary,
      steps: Array.isArray(translated.steps) ? translated.steps : item.steps
    };
  }

  function renderGuidance() {
    const selector = document.getElementById('guidanceSelector');
    const detail = document.getElementById('guidanceDetail');
    const list = (state.resources.guidance || []).map(getLocalizedGuidanceItem);
    if (list.length === 0) return;

    if (!state.selectedGuidanceId) {
      state.selectedGuidanceId = list[0].id;
    }

    selector.innerHTML = list
      .map((g) => `
        <button type="button" class="situation-btn ${g.id === state.selectedGuidanceId ? 'active' : ''}" data-guidance-id="${escapeHtml(g.id)}">
          ${escapeHtml(g.title)}
        </button>
      `)
      .join('');

    const current = list.find((g) => g.id === state.selectedGuidanceId) || list[0];
    detail.innerHTML = `
      <div class="card-head">
        <h3>${escapeHtml(current.title)}</h3>
        <span class="pill ${current.severity === 'high' ? 'pill-danger' : 'pill-active'}">
          ${current.severity === 'high' ? '!' : '•'}
        </span>
      </div>
      <p class="muted">${escapeHtml(current.summary)}</p>
      <ol class="step-list">
        ${current.steps
          .map((step, i) => `
            <li class="step-item">
              <span class="step-num">${i + 1}</span>
              <span>${escapeHtml(step)}</span>
            </li>
          `)
          .join('')}
      </ol>
    `;
  }

  function renderAwareness() {
    const tipsEl = document.getElementById('awarenessTipsList');
    const bundle = getLangBundle();
    tipsEl.innerHTML = (state.resources.awarenessTips || [])
      .map((tItem) => {
        const locTip = bundle.tipsItems?.[tItem.id] || tItem;
        return `
          <div class="list-item">
            <div>
              <span class="pill pill-active" style="margin-bottom: 0.35rem;">${escapeHtml(locTip.category)}</span>
              <h4>${escapeHtml(locTip.title)}</h4>
              <p>${escapeHtml(locTip.description)}</p>
            </div>
          </div>
        `;
      })
      .join('');

    const items = state.resources.preparednessChecklist || [];
    const checkedCount = items.filter((item) => Boolean(state.checklist[item.id])).length;
    const pct = items.length ? Math.round((checkedCount / items.length) * 100) : 0;

    document.getElementById('readinessScorePill').textContent = `${pct}% ${t('readySuffix', 'Ready')}`;
    document.getElementById('readinessProgressBar').style.width = `${pct}%`;

    document.getElementById('preparednessList').innerHTML = items
      .map((item) => {
        const locText = bundle.checklistItems?.[item.id] || item.text;
        return `
          <label class="check-card">
            <input type="checkbox" data-check-id="${escapeHtml(item.id)}" ${state.checklist[item.id] ? 'checked' : ''} />
            <span>${escapeHtml(locText)}</span>
          </label>
        `;
      })
      .join('');
  }

  function renderProfileForm() {
    const p = state.profile || {};
    document.getElementById('profileName').value = p.name || '';
    document.getElementById('profilePhone').value = p.phone || '';
    document.getElementById('profileBloodGroup').value = p.bloodGroup || '';
    document.getElementById('profileSafeAddress').value = p.safeAddress || '';
    document.getElementById('profileMedicalNotes').value = p.medicalNotes || '';
    document.getElementById('profileSosDelay').value = String(p.sosDelaySeconds ?? 0);
  }

  function renderAll() {
    renderStatusPills();
    renderActiveSosBanner();
    renderSosSnapshotAndHistory();
    renderTrackingView();
    renderContactsAndHelplines();
    renderGuidance();
    renderAwareness();
  }

  // GPS Actions
  async function pushLocationToServer(lat, lng, accuracy, source, isActive) {
    try {
      const data = await api('/api/location', {
        method: 'POST',
        body: JSON.stringify({ lat, lng, accuracy, source, isActive })
      });
      state.tracking = data.tracking;
      renderStatusPills();
      renderSosSnapshotAndHistory();
      renderTrackingView();
    } catch (err) {
      showToast(err.message);
    }
  }

  function captureSingleGpsFix(notify = false) {
    return new Promise((resolve) => {
      if (!navigator.geolocation) {
        if (notify) showToast('Browser geolocation unavailable. Use Simulate GPS for demo.');
        resolve(null);
        return;
      }
      navigator.geolocation.getCurrentPosition(
        async (pos) => {
          const { latitude, longitude, accuracy } = pos.coords;
          await pushLocationToServer(latitude, longitude, accuracy, 'gps', state.tracking.isActive);
          if (notify) showToast('GPS location updated.');
          resolve({ lat: latitude, lng: longitude, accuracy, source: 'gps' });
        },
        () => {
          if (notify) showToast('Location permission denied/unavailable. You can use Simulate GPS.');
          resolve(null);
        },
        { enableHighAccuracy: true, timeout: 7000 }
      );
    });
  }

  async function startLiveTracking() {
    stopSimulation();
    if (!navigator.geolocation) {
      showToast('Browser GPS unavailable. Starting simulated tracking instead.');
      toggleSimulation();
      return;
    }

    await api('/api/location/status', { method: 'POST', body: JSON.stringify({ isActive: true }) })
      .then((d) => { state.tracking = d.tracking; })
      .catch(() => {});

    state.watchId = navigator.geolocation.watchPosition(
      (pos) => {
        pushLocationToServer(pos.coords.latitude, pos.coords.longitude, pos.coords.accuracy, 'gps', true);
      },
      () => {
        showToast('GPS watch error. Switch to Simulate GPS if testing indoors.');
      },
      { enableHighAccuracy: true, maximumAge: 5000, timeout: 10000 }
    );
    renderAll();
    showToast('Live GPS tracking started.');
  }

  async function stopLiveTracking() {
    if (state.watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(state.watchId);
      state.watchId = null;
    }
    stopSimulation();
    const d = await api('/api/location/status', { method: 'POST', body: JSON.stringify({ isActive: false }) });
    state.tracking = d.tracking;
    renderAll();
    showToast('Live tracking stopped.');
  }

  function stopSimulation() {
    if (state.simTimer) {
      clearInterval(state.simTimer);
      state.simTimer = null;
    }
  }

  function toggleSimulation() {
    if (state.simTimer) {
      stopSimulation();
      api('/api/location/status', { method: 'POST', body: JSON.stringify({ isActive: false }) })
        .then((d) => { state.tracking = d.tracking; renderAll(); })
        .catch(() => {});
      showToast('Simulated GPS stopped.');
      return;
    }

    if (state.watchId !== null && navigator.geolocation) {
      navigator.geolocation.clearWatch(state.watchId);
      state.watchId = null;
    }

    if (state.tracking.currentLocation) {
      state.simCoords = {
        lat: state.tracking.currentLocation.lat,
        lng: state.tracking.currentLocation.lng
      };
    }

    const stepSim = () => {
      state.simCoords.lat += (Math.random() - 0.35) * 0.0005;
      state.simCoords.lng += (Math.random() - 0.35) * 0.0005;
      pushLocationToServer(state.simCoords.lat, state.simCoords.lng, 10, 'simulated', true);
    };

    stepSim();
    state.simTimer = setInterval(stepSim, 3000);
    showToast('Simulated GPS tracking active (updating every 3s).');
  }

  // SOS Actions
  async function executeSosTrigger() {
    if (!window.SafetyAudio.isSirenPlaying) {
      toggleAlarm();
    }

    if (!state.tracking.isActive && navigator.geolocation && state.watchId === null) {
      startLiveTracking();
    }

    const customMsg = document.getElementById('sosCustomMessage').value.trim();
    let loc = state.tracking.currentLocation;
    if (!loc) {
      loc = await captureSingleGpsFix(false);
    }

    try {
      const data = await api('/api/sos', {
        method: 'POST',
        body: JSON.stringify({
          message: customMsg,
          location: loc
        })
      });
      state.alerts.unshift(data.alert);
      state.tracking.isActive = true;
      document.getElementById('sosCustomMessage').value = '';
      renderAll();

      const recipients = data.alert.recipients || [];
      if (recipients.length > 0) {
        const primary = state.contacts.find((c) => c.isPrimary && c.notifyOnSos !== false) || recipients[0];
        const cleanPhone = String(primary.phone || '').replace(/[^\d+]/g, '');
        if (cleanPhone) {
          const callLink = document.createElement('a');
          callLink.href = `tel:${cleanPhone}`;
          callLink.style.display = 'none';
          document.body.appendChild(callLink);
          callLink.click();
          callLink.remove();
        }
        showToast(`SOS Alarm ON • Live location sent & calling ${primary.name}`);
      } else {
        showToast('SOS Alarm ON! Add trusted contacts to send location & call.');
      }
    } catch (err) {
      showToast(err.message);
    }
  }

  function initiateSos() {
    if (window.SafetyAudio.isSirenPlaying) {
      toggleAlarm();
      showToast('SOS alarm stopped.');
      return;
    }

    const delay = Number(state.profile.sosDelaySeconds) || 0;
    if (delay <= 0) {
      executeSosTrigger();
      return;
    }

    clearInterval(state.sosCountdownTimer);
    let remaining = delay;
    const box = document.getElementById('sosCountdownBox');
    const valEl = document.getElementById('sosCountdownValue');
    box.classList.remove('hidden');
    valEl.textContent = String(remaining);

    state.sosCountdownTimer = setInterval(() => {
      remaining -= 1;
      if (remaining <= 0) {
        clearInterval(state.sosCountdownTimer);
        box.classList.add('hidden');
        executeSosTrigger();
      } else {
        valEl.textContent = String(remaining);
      }
    }, 1000);
  }

  async function resolveSosAlert(alertId) {
    try {
      const data = await api(`/api/sos/${encodeURIComponent(alertId)}/resolve`, { method: 'POST' });
      const idx = state.alerts.findIndex((a) => a.id === alertId);
      if (idx !== -1) state.alerts[idx] = data.alert;
      if (window.SafetyAudio.isSirenPlaying) {
        toggleAlarm();
      }
      renderAll();
      showToast('SOS marked as resolved.');
    } catch (err) {
      showToast(err.message);
    }
  }

  // Alarm & Fake Call
  function toggleAlarm() {
    const btn = document.getElementById('alarmToggleBtn');
    const quickSirenLabel = document.querySelector('#quickSirenBtn strong');
    const strobe = document.getElementById('alarmStrobeCheck').checked;
    if (window.SafetyAudio.isSirenPlaying) {
      window.SafetyAudio.stopSiren();
      document.body.classList.remove('alarm-strobe');
      btn.textContent = t('startAlarmBtn', 'Start Loud Alarm');
      if (quickSirenLabel) quickSirenLabel.textContent = t('quickAlarm', 'Loud Alarm');
    } else {
      window.SafetyAudio.startSiren();
      if (strobe) document.body.classList.add('alarm-strobe');
      btn.textContent = t('stopAlarmBtn', 'Stop Loud Alarm');
      if (quickSirenLabel) quickSirenLabel.textContent = t('quickStopAlarm', 'Stop Alarm');
    }
  }

  // Voice Keyword Guidance (SpeechRecognition + Mic Level Fallback + SpeechSynthesis)
  let activeRecognition = null;
  let micStream = null;
  let micRaf = null;
  let micAudioCtx = null;

  function setVoiceStatus(msg) {
    const el = document.getElementById('voiceStatusText');
    if (el) el.textContent = msg;
  }

  function stopMicMonitor() {
    if (micRaf) {
      cancelAnimationFrame(micRaf);
      micRaf = null;
    }
    if (micStream) {
      micStream.getTracks().forEach((tr) => tr.stop());
      micStream = null;
    }
    if (micAudioCtx) {
      micAudioCtx.close().catch(() => {});
      micAudioCtx = null;
    }
    const meterWrap = document.getElementById('voiceMicMeterWrap');
    const meterBar = document.getElementById('voiceMicMeterBar');
    if (meterWrap) meterWrap.classList.add('hidden');
    if (meterBar) meterBar.style.width = '8%';
  }

  async function startMicMonitor(onSpeechFallback = null) {
    stopMicMonitor();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      return false;
    }
    try {
      micStream = await navigator.mediaDevices.getUserMedia({ audio: true });
      const AudioCtx = window.AudioContext || window.webkitAudioContext;
      if (AudioCtx) {
        micAudioCtx = new AudioCtx();
        const src = micAudioCtx.createMediaStreamSource(micStream);
        const analyser = micAudioCtx.createAnalyser();
        analyser.fftSize = 256;
        src.connect(analyser);

        const data = new Uint8Array(analyser.frequencyBinCount);
        const meterWrap = document.getElementById('voiceMicMeterWrap');
        const meterBar = document.getElementById('voiceMicMeterBar');
        if (meterWrap) meterWrap.classList.remove('hidden');

        let heardVoice = false;
        const startTime = Date.now();

        const tick = () => {
          if (!micStream) return;
          analyser.getByteFrequencyData(data);
          let sum = 0;
          for (let i = 0; i < data.length; i += 1) sum += data[i];
          const avg = sum / data.length;
          if (meterBar) {
            meterBar.style.width = `${Math.min(100, Math.max(8, Math.round(avg * 2.2)))}%`;
          }
          if (avg > 14) {
            heardVoice = true;
          }
          if (onSpeechFallback && heardVoice && Date.now() - startTime > 1600) {
            const cb = onSpeechFallback;
            onSpeechFallback = null;
            stopMicMonitor();
            cb();
            return;
          }
          micRaf = requestAnimationFrame(tick);
        };
        tick();
      }
      return true;
    } catch (_err) {
      return false;
    }
  }

  function matchGuidanceByKeywords(spokenText) {
    const list = state.resources.guidance || [];
    const normalized = String(spokenText || '').toLowerCase().trim();
    if (!list.length) return { item: null, matched: [] };

    let bestItem = null;
    let bestMatches = [];

    list.forEach((item) => {
      const keywords = Array.isArray(item.keywords) ? item.keywords : [];
      const hits = keywords.filter((kw) => normalized.includes(kw.toLowerCase()));
      if (hits.length > bestMatches.length) {
        bestMatches = hits;
        bestItem = item;
      }
    });

    if (!bestItem) {
      bestItem = list.find((g) => g.id === 'feeling-threatened') || list[0];
    }
    return { item: getLocalizedGuidanceItem(bestItem), matched: bestMatches };
  }

  function stopVoiceGuidance() {
    if (activeRecognition) {
      try { activeRecognition.stop(); } catch (_err) {}
      activeRecognition = null;
    }
    stopMicMonitor();
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    const listenBtn = document.getElementById('voiceListenBtn');
    if (listenBtn) listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');
  }

  function speakGuidanceItem(item, matchedKeywords = []) {
    const localized = getLocalizedGuidanceItem(item);
    if (!localized) return;
    if (!('speechSynthesis' in window)) {
      setVoiceStatus(`${localized.title} (Text-to-Speech unavailable).`);
      return;
    }

    window.speechSynthesis.cancel();
    const stepsText = (localized.steps || []).map((s, idx) => `${idx + 1}. ${s}`).join(' ');
    const fullText = `${localized.title}. ${localized.summary} ${stepsText}`;
    const utterance = new SpeechSynthesisUtterance(fullText);
    const targetLang = getLangBundle().speechLang || 'en-IN';
    utterance.lang = targetLang;
    utterance.rate = 0.95;

    const voices = window.speechSynthesis.getVoices ? window.speechSynthesis.getVoices() : [];
    const langPrefix = targetLang.split('-')[0];
    const matchedVoice = voices.find((v) => v.lang && v.lang.toLowerCase().startsWith(langPrefix));
    if (matchedVoice) {
      utterance.voice = matchedVoice;
    }

    const kwLabel = matchedKeywords.length ? ` (${matchedKeywords.join(', ')})` : '';
    setVoiceStatus(`🔊 ${localized.title}${kwLabel}`);

    utterance.onend = () => {
      setVoiceStatus(`✓ ${localized.title}${kwLabel}`);
    };
    window.speechSynthesis.speak(utterance);
  }

  function handleVoiceKeywordsInput(text) {
    const clean = String(text || '').trim();
    if (!clean) {
      showToast('Speak or enter keywords first.');
      return;
    }
    const { item, matched } = matchGuidanceByKeywords(clean);
    if (!item) return;
    state.selectedGuidanceId = item.id;
    renderGuidance();
    speakGuidanceItem(item, matched);
  }

  async function startVoiceListening() {
    const listenBtn = document.getElementById('voiceListenBtn');
    if (activeRecognition || micStream) {
      stopVoiceGuidance();
      setVoiceStatus(t('voiceReady', 'Voice guidance ready.'));
      return;
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    const micGranted = await startMicMonitor();
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;

    if (!Recognition) {
      if (micGranted) {
        if (listenBtn) listenBtn.textContent = t('voiceListeningBtn', '⏹️ Stop Listening');
        setVoiceStatus('🎙️ Mic active! Speak now — auto-guiding in 2s, or tap a situation below.');
        stopMicMonitor();
        await startMicMonitor(() => {
          if (listenBtn) listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');
          const list = state.resources.guidance || [];
          const current = list.find((g) => g.id === (state.selectedGuidanceId || 'feeling-threatened')) || list[0];
          state.selectedGuidanceId = current.id;
          renderGuidance();
          speakGuidanceItem(current);
        });
      } else {
        setVoiceStatus('Mic unavailable — type keywords or tap any situation below and press Speak Guidance.');
      }
      return;
    }

    const recognition = new Recognition();
    recognition.lang = getLangBundle().speechLang || 'en-IN';
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    activeRecognition = recognition;

    if (listenBtn) listenBtn.textContent = t('voiceListeningBtn', '⏹️ Stop Listening');
    setVoiceStatus('🎙️ Listening... Speak now (e.g., "following me", "cab", "help").');

    let finalTranscript = '';

    recognition.onresult = (event) => {
      let interim = '';
      for (let i = event.resultIndex; i < event.results.length; i += 1) {
        const res = event.results[i];
        if (res.isFinal) {
          finalTranscript += res[0].transcript;
        } else {
          interim += res[0].transcript;
        }
      }
      const display = (finalTranscript || interim).trim();
      const input = document.getElementById('voiceKeywordInput');
      if (input && display) input.value = display;

      if (finalTranscript.trim()) {
        activeRecognition = null;
        stopMicMonitor();
        if (listenBtn) listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');
        handleVoiceKeywordsInput(finalTranscript.trim());
      }
    };

    recognition.onerror = async (event) => {
      activeRecognition = null;
      const errCode = event.error;

      if (errCode === 'network' || errCode === 'service-not-allowed') {
        if (micGranted) {
          setVoiceStatus('🎙️ Mic listening (offline voice mode) — speak now to hear urgent safety guidance.');
          stopMicMonitor();
          await startMicMonitor(() => {
            if (listenBtn) listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');
            const typed = document.getElementById('voiceKeywordInput').value.trim();
            if (typed) {
              handleVoiceKeywordsInput(typed);
            } else {
              const list = state.resources.guidance || [];
              const urgent = list.find((g) => g.id === 'feeling-threatened') || list[0];
              state.selectedGuidanceId = urgent.id;
              renderGuidance();
              speakGuidanceItem(urgent);
            }
          });
          return;
        }
        if (listenBtn) listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');
        setVoiceStatus('Speech service offline here — tap any situation below or type keywords and tap Speak.');
        return;
      }

      stopMicMonitor();
      if (listenBtn) listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');

      if (errCode === 'no-speech') {
        setVoiceStatus('No speech heard yet. Tap Listen Voice and speak, or tap Speak Guidance.');
      } else if (errCode === 'not-allowed' || errCode === 'audio-capture') {
        setVoiceStatus('Microphone blocked/unavailable. Allow mic access or tap a situation below.');
      } else {
        setVoiceStatus('Could not capture voice. Type keywords or tap a situation below.');
      }
    };

    recognition.onend = () => {
      activeRecognition = null;
      if (!micRaf && listenBtn) {
        listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');
      }
      if (!micRaf) stopMicMonitor();
    };

    try {
      recognition.start();
    } catch (_err) {
      activeRecognition = null;
      stopMicMonitor();
      if (listenBtn) listenBtn.textContent = t('voiceListenBtn', '🎙️ Listen Voice');
    }
  }

  function launchFakeCall() {
    const overlay = document.getElementById('fakeCallOverlay');
    const name = document.getElementById('fakeCallerName').value.trim() || 'Dad';
    const sub = document.getElementById('fakeCallerLabel').value.trim() || 'Mobile';

    document.getElementById('fcCallerName').textContent = name;
    document.getElementById('fcCallerSub').textContent = sub;
    document.getElementById('fcCallState').textContent = 'Incoming Call...';
    document.getElementById('fcCallTimer').classList.add('hidden');
    document.getElementById('fcAcceptBtn').classList.remove('hidden');
    document.getElementById('fcDeclineBtn').classList.remove('hidden');
    document.getElementById('fcEndBtn').classList.add('hidden');

    overlay.classList.remove('hidden');
    window.SafetyAudio.startRingtone();
  }

  function closeFakeCall() {
    window.SafetyAudio.stopRingtone();
    clearInterval(state.fakeCallDurationTimer);
    document.getElementById('fakeCallOverlay').classList.add('hidden');
  }

  function scheduleFakeCall(overrideSeconds = null) {
    clearInterval(state.fakeCallScheduleTimer);
    const delay = overrideSeconds !== null ? overrideSeconds : Number(document.getElementById('fakeCallDelay').value);
    const statusEl = document.getElementById('fakeCallTimerStatus');
    const cancelBtn = document.getElementById('cancelFakeCallScheduleBtn');

    if (delay <= 0) {
      statusEl.textContent = '';
      cancelBtn.classList.add('hidden');
      launchFakeCall();
      return;
    }

    let left = delay;
    cancelBtn.classList.remove('hidden');
    statusEl.textContent = `Fake call will ring in ${left}s...`;
    showToast(`Fake call scheduled in ${left}s.`);

    state.fakeCallScheduleTimer = setInterval(() => {
      left -= 1;
      if (left <= 0) {
        clearInterval(state.fakeCallScheduleTimer);
        statusEl.textContent = '';
        cancelBtn.classList.add('hidden');
        launchFakeCall();
      } else {
        statusEl.textContent = `Fake call will ring in ${left}s...`;
      }
    }, 1000);
  }

  // Event Wiring
  function bindEvents() {
    document.body.addEventListener('click', (e) => {
      const navBtn = e.target.closest('[data-nav]');
      if (navBtn) {
        switchTab(navBtn.dataset.nav);
        return;
      }

      const guidanceBtn = e.target.closest('[data-guidance-id]');
      if (guidanceBtn) {
        state.selectedGuidanceId = guidanceBtn.dataset.guidanceId;
        renderGuidance();
        return;
      }

      const resolveBtn = e.target.closest('[data-resolve-sos]');
      if (resolveBtn) {
        resolveSosAlert(resolveBtn.dataset.resolveSos);
        return;
      }

      const editContactBtn = e.target.closest('[data-edit-contact]');
      if (editContactBtn) {
        const contact = state.contacts.find((c) => c.id === editContactBtn.dataset.editContact);
        if (contact) {
          document.getElementById('contactEditId').value = contact.id;
          document.getElementById('contactName').value = contact.name;
          document.getElementById('contactPhone').value = contact.phone;
          document.getElementById('contactRelation').value = contact.relation;
          document.getElementById('contactEmail').value = contact.email || '';
          document.getElementById('contactNotifyOnSos').checked = contact.notifyOnSos !== false;
          document.getElementById('contactIsPrimary').checked = Boolean(contact.isPrimary);
          document.getElementById('contactFormTitle').textContent = 'Edit Trusted Contact';
          document.getElementById('saveContactBtn').textContent = 'Update Contact';
          document.getElementById('cancelContactEditBtn').classList.remove('hidden');
        }
        return;
      }

      const delContactBtn = e.target.closest('[data-delete-contact]');
      if (delContactBtn) {
        const id = delContactBtn.dataset.deleteContact;
        api(`/api/contacts/${encodeURIComponent(id)}`, { method: 'DELETE' })
          .then(() => {
            state.contacts = state.contacts.filter((c) => c.id !== id);
            renderAll();
            showToast('Contact removed.');
          })
          .catch((err) => showToast(err.message));
      }
    });

    document.getElementById('sosMainBtn').addEventListener('click', initiateSos);
    document.getElementById('guidanceTriggerSosBtn').addEventListener('click', initiateSos);
    document.getElementById('quickVoiceGuideBtn').addEventListener('click', () => {
      switchTab('guidance');
      startVoiceListening();
    });
    document.getElementById('voiceListenBtn').addEventListener('click', startVoiceListening);
    document.getElementById('voiceSpeakBtn').addEventListener('click', () => {
      const list = state.resources.guidance || [];
      const current = list.find((g) => g.id === state.selectedGuidanceId) || list[0];
      speakGuidanceItem(current);
    });
    document.getElementById('voiceStopBtn').addEventListener('click', () => {
      stopVoiceGuidance();
      setVoiceStatus('Voice stopped.');
    });
    document.getElementById('voiceMatchInputBtn').addEventListener('click', () => {
      handleVoiceKeywordsInput(document.getElementById('voiceKeywordInput').value);
    });
    document.getElementById('voiceKeywordInput').addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        e.preventDefault();
        handleVoiceKeywordsInput(e.target.value);
      }
    });
    document.getElementById('cancelSosCountdownBtn').addEventListener('click', () => {
      clearInterval(state.sosCountdownTimer);
      document.getElementById('sosCountdownBox').classList.add('hidden');
    });

    document.getElementById('resolveSosBtn').addEventListener('click', () => {
      const active = state.alerts.find((a) => a.status === 'active');
      if (active) resolveSosAlert(active.id);
    });

    document.getElementById('quickShareLocationBtn').addEventListener('click', async () => {
      if (!state.tracking.currentLocation) {
        await captureSingleGpsFix(true);
      }
      const shareUrl = `${window.location.origin}/track.html?token=${encodeURIComponent(state.tracking.shareToken)}`;
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(shareUrl).catch(() => {});
      }
      showToast('Live GPS link copied to clipboard!');
      switchTab('tracking');
    });

    document.getElementById('quickSirenBtn').addEventListener('click', toggleAlarm);
    document.getElementById('alarmToggleBtn').addEventListener('click', toggleAlarm);
    document.getElementById('quickFakeCallBtn').addEventListener('click', () => scheduleFakeCall(5));

    document.getElementById('toggleTrackingBtn').addEventListener('click', () => {
      if (state.tracking.isActive) stopLiveTracking();
      else startLiveTracking();
    });
    document.getElementById('simulateGpsBtn').addEventListener('click', toggleSimulation);
    document.getElementById('refreshGpsBtn').addEventListener('click', () => captureSingleGpsFix(true));

    document.getElementById('copyShareLinkBtn').addEventListener('click', async () => {
      const input = document.getElementById('shareLinkInput');
      if (navigator.clipboard) {
        await navigator.clipboard.writeText(input.value).catch(() => {});
      } else {
        input.select();
        document.execCommand('copy');
      }
      showToast('Live tracking link copied!');
    });

    document.getElementById('regenTokenBtn').addEventListener('click', async () => {
      try {
        const data = await api('/api/location/token', { method: 'POST' });
        state.tracking = data.tracking;
        renderTrackingView();
        showToast('Generated new private sharing link.');
      } catch (err) {
        showToast(err.message);
      }
    });

    // Contacts form
    function resetContactForm() {
      document.getElementById('contactForm').reset();
      document.getElementById('contactEditId').value = '';
      document.getElementById('contactNotifyOnSos').checked = true;
      document.getElementById('contactFormTitle').textContent = 'Add Trusted Emergency Contact';
      document.getElementById('saveContactBtn').textContent = 'Save Contact';
      document.getElementById('cancelContactEditBtn').classList.add('hidden');
    }

    document.getElementById('cancelContactEditBtn').addEventListener('click', resetContactForm);
    document.getElementById('contactForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const editId = document.getElementById('contactEditId').value;
      const payload = {
        name: document.getElementById('contactName').value,
        phone: document.getElementById('contactPhone').value,
        relation: document.getElementById('contactRelation').value,
        email: document.getElementById('contactEmail').value,
        notifyOnSos: document.getElementById('contactNotifyOnSos').checked,
        isPrimary: document.getElementById('contactIsPrimary').checked
      };

      try {
        if (editId) {
          const data = await api(`/api/contacts/${encodeURIComponent(editId)}`, {
            method: 'PUT',
            body: JSON.stringify(payload)
          });
          const idx = state.contacts.findIndex((c) => c.id === editId);
          if (idx !== -1) state.contacts[idx] = data.contact;
          showToast('Contact updated.');
        } else {
          const data = await api('/api/contacts', {
            method: 'POST',
            body: JSON.stringify(payload)
          });
          state.contacts.push(data.contact);
          showToast('Emergency contact added.');
        }
        resetContactForm();
        renderAll();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Checklist
    document.getElementById('preparednessList').addEventListener('change', async (e) => {
      const cb = e.target.closest('[data-check-id]');
      if (!cb) return;
      try {
        const data = await api('/api/checklist', {
          method: 'PUT',
          body: JSON.stringify({ id: cb.dataset.checkId, checked: cb.checked })
        });
        state.checklist = data.checklist;
        renderAwareness();
      } catch (err) {
        showToast(err.message);
      }
    });

    // Fake Call controls
    document.getElementById('scheduleFakeCallBtn').addEventListener('click', () => scheduleFakeCall(null));
    document.getElementById('cancelFakeCallScheduleBtn').addEventListener('click', () => {
      clearInterval(state.fakeCallScheduleTimer);
      document.getElementById('fakeCallTimerStatus').textContent = '';
      document.getElementById('cancelFakeCallScheduleBtn').classList.add('hidden');
    });

    document.getElementById('fcDeclineBtn').addEventListener('click', closeFakeCall);
    document.getElementById('fcEndBtn').addEventListener('click', closeFakeCall);
    document.getElementById('fcAcceptBtn').addEventListener('click', () => {
      window.SafetyAudio.stopRingtone();
      document.getElementById('fcCallState').textContent = 'Connected';
      document.getElementById('fcAcceptBtn').classList.add('hidden');
      document.getElementById('fcDeclineBtn').classList.add('hidden');
      document.getElementById('fcEndBtn').classList.remove('hidden');

      const timerEl = document.getElementById('fcCallTimer');
      timerEl.classList.remove('hidden');
      let sec = 0;
      timerEl.textContent = '00:00';
      clearInterval(state.fakeCallDurationTimer);
      state.fakeCallDurationTimer = setInterval(() => {
        sec += 1;
        const mm = String(Math.floor(sec / 60)).padStart(2, '0');
        const ss = String(sec % 60).padStart(2, '0');
        timerEl.textContent = `${mm}:${ss}`;
      }, 1000);
    });

    // Login & Language controls
    document.getElementById('loginLangPills').addEventListener('click', (e) => {
      const btn = e.target.closest('[data-lang]');
      if (!btn) return;
      const lang = btn.dataset.lang;
      applyLanguage(lang);
      api('/api/auth/language', { method: 'PUT', body: JSON.stringify({ language: lang }) }).catch(() => {});
    });

    document.getElementById('authTabSignIn').addEventListener('click', () => {
      state.authMode = 'login';
      document.getElementById('authErrorText').classList.add('hidden');
      updateAuthModeUi();
    });

    document.getElementById('authTabRegister').addEventListener('click', () => {
      state.authMode = 'register';
      document.getElementById('authErrorText').classList.add('hidden');
      updateAuthModeUi();
    });

    document.getElementById('authForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const errEl = document.getElementById('authErrorText');
      errEl.classList.add('hidden');

      const email = document.getElementById('authEmail').value.trim();
      const password = document.getElementById('authPassword').value;
      const name = document.getElementById('authName').value.trim();
      const phone = document.getElementById('authPhone').value.trim();
      const endpoint = state.authMode === 'register' ? '/api/auth/register' : '/api/auth/login';

      try {
        const data = await api(endpoint, {
          method: 'POST',
          body: JSON.stringify({
            email,
            password,
            name,
            phone,
            language: state.auth.language
          })
        });
        state.auth = data.auth;
        if (data.profile) state.profile = data.profile;
        document.getElementById('authPassword').value = '';
        renderProfileForm();
        applyLanguage(state.auth.language);
        renderAuthGate();
        switchTab('sos');
        showToast(`Welcome, ${state.auth.user?.name || email}!`);
      } catch (err) {
        errEl.textContent = err.message;
        errEl.classList.remove('hidden');
      }
    });

    document.getElementById('profileLanguageSelect').addEventListener('change', (e) => {
      const lang = e.target.value;
      applyLanguage(lang);
      api('/api/auth/language', { method: 'PUT', body: JSON.stringify({ language: lang }) }).catch(() => {});
      showToast('Language updated.');
    });

    document.getElementById('logoutBtn').addEventListener('click', async () => {
      stopVoiceGuidance();
      if (window.SafetyAudio.isSirenPlaying) toggleAlarm();
      try {
        const data = await api('/api/auth/logout', { method: 'POST' });
        state.auth = data.auth;
      } catch (_err) {
        state.auth.loggedIn = false;
      }
      renderAuthGate();
    });

    // Profile form
    document.getElementById('profileForm').addEventListener('submit', async (e) => {
      e.preventDefault();
      const payload = {
        name: document.getElementById('profileName').value,
        phone: document.getElementById('profilePhone').value,
        bloodGroup: document.getElementById('profileBloodGroup').value,
        safeAddress: document.getElementById('profileSafeAddress').value,
        medicalNotes: document.getElementById('profileMedicalNotes').value,
        sosDelaySeconds: Number(document.getElementById('profileSosDelay').value)
      };

      try {
        const data = await api('/api/profile', { method: 'PUT', body: JSON.stringify(payload) });
        state.profile = data.profile;
        const msg = document.getElementById('profileSavedMsg');
        msg.classList.remove('hidden');
        setTimeout(() => msg.classList.add('hidden'), 2500);
        showToast('Safety profile saved.');
      } catch (err) {
        showToast(err.message);
      }
    });
  }

  function setupAndroidShellAndPwa() {
    const clockEl = document.getElementById('androidClock');
    const updateClock = () => {
      if (clockEl) {
        clockEl.textContent = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
      }
    };
    updateClock();
    setInterval(updateClock, 15000);

    const layoutBtn = document.getElementById('toggleLayoutModeBtn');
    if (layoutBtn) {
      layoutBtn.addEventListener('click', () => {
        const isAndroid = document.body.classList.toggle('android-mode');
        layoutBtn.textContent = isAndroid ? 'Switch to Wide View' : 'Switch to Android View';
      });
    }

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    let deferredPrompt = null;
    const installBtn = document.getElementById('installPwaBtn');
    window.addEventListener('beforeinstallprompt', (e) => {
      e.preventDefault();
      deferredPrompt = e;
      if (installBtn) installBtn.classList.remove('hidden');
    });

    if (installBtn) {
      installBtn.addEventListener('click', async () => {
        if (!deferredPrompt) return;
        deferredPrompt.prompt();
        await deferredPrompt.userChoice.catch(() => {});
        deferredPrompt = null;
        installBtn.classList.add('hidden');
      });
    }
  }

  async function init() {
    setupAndroidShellAndPwa();
    bindEvents();
    try {
      const data = await api('/api/state');
      state.auth = data.auth || state.auth;
      state.authMode = state.auth.hasAccounts ? 'login' : 'register';
      state.profile = data.profile || {};
      state.contacts = data.contacts || [];
      state.tracking = data.tracking || state.tracking;
      state.alerts = data.alerts || [];
      state.checklist = data.checklist || {};
      state.resources = data.resources || state.resources;
      renderProfileForm();
      applyLanguage(state.auth.language || 'en');
      renderAuthGate();
    } catch (err) {
      showToast(`Failed to load app state: ${err.message}`);
    }
  }

  init();
})();
