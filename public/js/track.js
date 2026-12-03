(function () {
  'use strict';

  const params = new URLSearchParams(window.location.search);
  const token = params.get('token');

  function escapeHtml(value) {
    return String(value ?? '')
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  function formatTime(iso) {
    if (!iso) return '--';
    const d = new Date(iso);
    return Number.isNaN(d.getTime()) ? '--' : d.toLocaleTimeString();
  }

  async function refresh() {
    if (!token) {
      document.getElementById('trackErrorCard').classList.remove('hidden');
      document.getElementById('trackContentGrid').classList.add('hidden');
      document.getElementById('trackErrorMsg').textContent = 'No live tracking token provided in the URL.';
      return;
    }

    try {
      const res = await fetch(`/api/track?token=${encodeURIComponent(token)}`);
      const data = await res.json();
      if (!res.ok) {
        throw new Error(data.error || 'Unable to load tracking session.');
      }

      document.getElementById('trackErrorCard').classList.add('hidden');
      document.getElementById('trackContentGrid').classList.remove('hidden');

      document.getElementById('trackedUserTitle').textContent = `${data.userName} — Live GPS`;

      const statusPill = document.getElementById('trackStatusPill');
      if (data.activeAlert) {
        statusPill.textContent = 'SOS ACTIVE';
        statusPill.className = 'pill pill-danger';
      } else if (data.isActive) {
        statusPill.textContent = 'Live Tracking ON';
        statusPill.className = 'pill pill-active';
      } else {
        statusPill.textContent = 'Tracking Standby';
        statusPill.className = 'pill pill-muted';
      }

      const sosBanner = document.getElementById('trackSosBanner');
      if (data.activeAlert) {
        sosBanner.classList.remove('hidden');
        document.getElementById('trackSosHeadline').textContent = `SOS Triggered at ${formatTime(data.activeAlert.triggeredAt)}`;
        document.getElementById('trackSosMessage').textContent = data.activeAlert.message;
      } else {
        sosBanner.classList.add('hidden');
      }

      const loc = data.currentLocation;
      window.renderGpsCanvas(
        document.getElementById('trackMapCanvas'),
        loc,
        data.history || [],
        Boolean(data.activeAlert)
      );

      document.getElementById('tLat').textContent = loc ? loc.lat.toFixed(6) : '--';
      document.getElementById('tLng').textContent = loc ? loc.lng.toFixed(6) : '--';
      document.getElementById('tSource').textContent = loc
        ? `${loc.source.toUpperCase()}${loc.accuracy ? ` (${loc.accuracy}m)` : ''}`
        : '--';
      document.getElementById('tTime').textContent = loc ? formatTime(loc.timestamp) : '--';
      document.getElementById('trackOverlayCoords').textContent = loc
        ? `Lat ${loc.lat.toFixed(5)}, Lng ${loc.lng.toFixed(5)}`
        : 'Waiting for coordinates...';

      const mapBtn = document.getElementById('trackOpenMapsBtn');
      if (loc) {
        mapBtn.href = `https://maps.google.com/?q=${loc.lat},${loc.lng}`;
        mapBtn.classList.remove('disabled');
      } else {
        mapBtn.classList.add('disabled');
      }

      document.getElementById('responderMedicalInfo').innerHTML = `
        <div><strong>User:</strong> ${escapeHtml(data.userName)}</div>
        <div><strong>Blood Group:</strong> ${escapeHtml(data.bloodGroup || 'Not specified')}</div>
        <div><strong>Medical Notes:</strong> ${escapeHtml(data.medicalNotes || 'None provided')}</div>
      `;

      const histEl = document.getElementById('trackHistoryList');
      if (!data.history || data.history.length === 0) {
        histEl.innerHTML = '<p class="muted">No GPS history recorded yet.</p>';
      } else {
        histEl.innerHTML = data.history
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
    } catch (err) {
      document.getElementById('trackErrorCard').classList.remove('hidden');
      document.getElementById('trackContentGrid').classList.add('hidden');
      document.getElementById('trackErrorMsg').textContent = err.message;
      const statusPill = document.getElementById('trackStatusPill');
      statusPill.textContent = 'Error';
      statusPill.className = 'pill pill-danger';
    }
  }

  refresh();
  setInterval(refresh, 3000);
})();
