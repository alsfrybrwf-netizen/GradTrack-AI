/**
 * محرك رسوم بيانية خفيف بدون مكتبات خارجية (Canvas 2D)
 * يعرض مخطط دائري لنسبة الإنجاز ومخطط أعمدة لتقدم المراحل
 */
window.GradTrackCharts = {
  drawProgressRing(canvasId, percent, completed, total) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const size = 200;
    canvas.width = size * dpr;
    canvas.height = size * dpr;
    canvas.style.width = size + "px";
    canvas.style.height = size + "px";
    ctx.scale(dpr, dpr);

    const cx = size / 2;
    const cy = size / 2;
    const r = 74;
    const lineW = 16;

    ctx.clearRect(0, 0, size, size);

    // Background track
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(148, 163, 184, 0.18)";
    ctx.lineWidth = lineW;
    ctx.stroke();

    // Progress arc
    const startAngle = -Math.PI / 2;
    const endAngle = startAngle + (Math.PI * 2 * Math.max(0, Math.min(100, percent))) / 100;
    const grad = ctx.createLinearGradient(0, 0, size, size);
    if (percent === 0) {
      grad.addColorStop(0, "#f43f5e");
      grad.addColorStop(1, "#f59e0b");
    } else {
      grad.addColorStop(0, "#38bdf8");
      grad.addColorStop(1, "#10b981");
    }

    ctx.beginPath();
    ctx.arc(cx, cy, r, startAngle, endAngle);
    ctx.strokeStyle = grad;
    ctx.lineWidth = lineW;
    ctx.lineCap = "round";
    ctx.stroke();

    // Center text
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 28px Tajawal, Segoe UI, sans-serif";
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillText(`${percent}%`, cx, cy - 8);

    ctx.fillStyle = "#94a3b8";
    ctx.font = "600 13px Tajawal, Segoe UI, sans-serif";
    ctx.fillText(`${completed} / ${total} مهام`, cx, cy + 20);
  },

  drawStageBars(canvasId, stages) {
    const canvas = document.getElementById(canvasId);
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    const dpr = window.devicePixelRatio || 1;
    const w = Math.max(320, canvas.parentElement.clientWidth - 20);
    const h = 210;
    canvas.width = w * dpr;
    canvas.height = h * dpr;
    canvas.style.width = w + "px";
    canvas.style.height = h + "px";
    ctx.scale(dpr, dpr);

    ctx.clearRect(0, 0, w, h);
    if (!stages || stages.length === 0) return;

    const padX = 24;
    const padBottom = 42;
    const padTop = 24;
    const chartH = h - padBottom - padTop;
    const colW = (w - padX * 2) / stages.length;
    const barW = Math.min(48, colW * 0.52);

    stages.forEach((st, idx) => {
      const x = padX + idx * colW + (colW - barW) / 2;
      const barH = Math.max(6, (st.percent / 100) * chartH);
      const y = padTop + (chartH - barH);

      // Track
      ctx.fillStyle = "rgba(148, 163, 184, 0.14)";
      ctx.beginPath();
      ctx.roundRect(x, padTop, barW, chartH, 8);
      ctx.fill();

      // Fill
      const grad = ctx.createLinearGradient(0, padTop, 0, padTop + chartH);
      grad.addColorStop(0, st.percent >= 80 ? "#10b981" : "#38bdf8");
      grad.addColorStop(1, "#0284c7");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.roundRect(x, y, barW, barH, 8);
      ctx.fill();

      // Percent label
      ctx.fillStyle = "#e2e8f0";
      ctx.font = "bold 12px Tajawal, Segoe UI, sans-serif";
      ctx.textAlign = "center";
      ctx.fillText(`${Math.round(st.percent)}%`, x + barW / 2, y - 8);

      // Stage label
      ctx.fillStyle = "#94a3b8";
      ctx.font = "600 11px Tajawal, Segoe UI, sans-serif";
      const label = st.stage.length > 13 ? st.stage.slice(0, 12) + "…" : st.stage;
      ctx.fillText(label, x + barW / 2, h - 14);
    });
  },
};
