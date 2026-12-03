(function () {
  'use strict';

  function renderGpsCanvas(canvas, currentLocation, history = [], isSosActive = false) {
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    const w = canvas.width;
    const h = canvas.height;

    // Dark tactical grid background
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, w, h);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.14)';
    ctx.lineWidth = 1;
    const step = 40;
    for (let x = step; x < w; x += step) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, h);
      ctx.stroke();
    }
    for (let y = step; y < h; y += step) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(w, y);
      ctx.stroke();
    }

    const cx = w / 2;
    const cy = h / 2;

    // Radar circles
    [45, 95, 145].forEach((r) => {
      ctx.beginPath();
      ctx.arc(cx, cy, r, 0, Math.PI * 2);
      ctx.strokeStyle = isSosActive ? 'rgba(239, 68, 68, 0.28)' : 'rgba(56, 189, 248, 0.25)';
      ctx.stroke();
    });

    if (!currentLocation) {
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 15px Segoe UI, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('GPS Standby — Start Tracking or Capture Fix', cx, cy);
      return;
    }

    // Plot movement trail relative to currentLocation
    const points = [currentLocation, ...history.slice(0, 15)];
    const scale = 18000; // amplifies small GPS deltas onto canvas

    const projected = points.map((pt) => {
      const dx = (pt.lng - currentLocation.lng) * scale;
      const dy = -(pt.lat - currentLocation.lat) * scale;
      return {
        x: Math.max(24, Math.min(w - 24, cx + dx)),
        y: Math.max(24, Math.min(h - 24, cy + dy))
      };
    });

    if (projected.length > 1) {
      ctx.beginPath();
      ctx.moveTo(projected[0].x, projected[0].y);
      for (let i = 1; i < projected.length; i += 1) {
        ctx.lineTo(projected[i].x, projected[i].y);
      }
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2.5;
      ctx.stroke();

      projected.slice(1).forEach((p) => {
        ctx.beginPath();
        ctx.arc(p.x, p.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = 'rgba(56, 189, 248, 0.7)';
        ctx.fill();
      });
    }

    // Current position marker
    ctx.beginPath();
    ctx.arc(cx, cy, 18, 0, Math.PI * 2);
    ctx.fillStyle = isSosActive ? 'rgba(239, 68, 68, 0.28)' : 'rgba(34, 197, 94, 0.25)';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx, cy, 8, 0, Math.PI * 2);
    ctx.fillStyle = isSosActive ? '#ef4444' : '#22c55e';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Label
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 12px Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(
      `LIVE: ${currentLocation.lat.toFixed(5)}, ${currentLocation.lng.toFixed(5)} (${currentLocation.source.toUpperCase()})`,
      14,
      24
    );
  }

  window.renderGpsCanvas = renderGpsCanvas;
})();
