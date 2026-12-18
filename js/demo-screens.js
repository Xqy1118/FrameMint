// High-craft procedural UI screenshots so users see a sharp, realistic product the instant they open FrameMint.
// Replaced immediately when the user drops, uploads, or pastes (Ctrl+V) their own screenshot.

const sceneCache = new Map();

function roundRectPath(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function drawAnalyticsScene(ctx, w, h) {
  // Background
  ctx.fillStyle = '#0b1018';
  ctx.fillRect(0, 0, w, h);

  // Left Sidebar
  ctx.fillStyle = '#0f1623';
  ctx.fillRect(0, 0, 220, h);
  ctx.fillStyle = 'rgba(255,255,255,0.06)';
  ctx.fillRect(219, 0, 1, h);

  // Brand dot
  roundRectPath(ctx, 24, 26, 28, 28, 8);
  ctx.fillStyle = '#10b981';
  ctx.fill();
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 17px Inter, sans-serif';
  ctx.fillText('PulseMetric', 64, 46);

  const navItems = ['Overview', 'Revenue', 'Funnels', 'Cohorts', 'Live Events', 'API & Keys'];
  navItems.forEach((label, idx) => {
    const y = 86 + idx * 42;
    if (idx === 0) {
      roundRectPath(ctx, 16, y - 22, 188, 34, 8);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fill();
    }
    ctx.fillStyle = idx === 0 ? '#34d399' : '#94a3b8';
    ctx.font = idx === 0 ? '600 14px Inter, sans-serif' : '500 14px Inter, sans-serif';
    ctx.fillText(label, 34, y);
  });

  // Main header
  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px Inter, sans-serif';
  ctx.fillText('Launch Day Overview', 256, 52);
  ctx.fillStyle = '#64748b';
  ctx.font = '500 13px Inter, sans-serif';
  ctx.fillText('Real-time traffic & conversion · Last 24 hours', 256, 74);

  // Live pill
  roundRectPath(ctx, w - 160, 32, 126, 32, 16);
  ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
  ctx.fill();
  ctx.strokeStyle = 'rgba(52, 211, 153, 0.35)';
  ctx.lineWidth = 1;
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(w - 140, 48, 4, 0, Math.PI * 2);
  ctx.fillStyle = '#34d399';
  ctx.fill();
  ctx.fillStyle = '#6ee7b7';
  ctx.font = '600 12px Inter, sans-serif';
  ctx.fillText('412 online now', w - 128, 52);

  // Metric cards
  const metrics = [
    { label: 'Net Revenue', value: '$4,820', delta: '+38.4%', up: true },
    { label: 'Unique Visitors', value: '18,940', delta: '+142%', up: true },
    { label: 'Conversion Rate', value: '4.62%', delta: '+1.2%', up: true },
  ];
  const cardW = (w - 256 - 36 - 32) / 3;
  metrics.forEach((m, i) => {
    const cx = 256 + i * (cardW + 16);
    const cy = 98;
    roundRectPath(ctx, cx, cy, cardW, 108, 14);
    ctx.fillStyle = '#111927';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.07)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 13px Inter, sans-serif';
    ctx.fillText(m.label, cx + 20, cy + 32);

    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 30px Inter, sans-serif';
    ctx.fillText(m.value, cx + 20, cy + 72);

    roundRectPath(ctx, cx + cardW - 76, cy + 20, 58, 24, 12);
    ctx.fillStyle = 'rgba(16, 185, 129, 0.16)';
    ctx.fill();
    ctx.fillStyle = '#34d399';
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(m.delta, cx + cardW - 66, cy + 36);
  });

  // Main Area Chart Card
  const chartX = 256;
  const chartY = 228;
  const chartW = w - 256 - 36;
  const chartH = h - chartY - 32;
  roundRectPath(ctx, chartX, chartY, chartW, chartH, 16);
  ctx.fillStyle = '#111927';
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,255,255,0.07)';
  ctx.stroke();

  ctx.fillStyle = '#e2e8f0';
  ctx.font = '600 15px Inter, sans-serif';
  ctx.fillText('Hourly Launch Purchases', chartX + 24, chartY + 34);

  // Horizontal grid lines
  const plotX = chartX + 24;
  const plotY = chartY + 60;
  const plotW = chartW - 48;
  const plotH = chartH - 96;
  ctx.strokeStyle = 'rgba(255,255,255,0.05)';
  ctx.lineWidth = 1;
  for (let i = 0; i <= 4; i++) {
    const gy = plotY + (plotH / 4) * i;
    ctx.beginPath();
    ctx.moveTo(plotX, gy);
    ctx.lineTo(plotX + plotW, gy);
    ctx.stroke();
  }

  // Smooth curve points
  const vals = [0.22, 0.28, 0.25, 0.38, 0.52, 0.48, 0.66, 0.72, 0.68, 0.84, 0.91, 0.87, 0.96];
  const pts = vals.map((v, i) => ({
    x: plotX + (plotW / (vals.length - 1)) * i,
    y: plotY + plotH * (1 - v),
  }));

  // Gradient fill under curve
  const grad = ctx.createLinearGradient(0, plotY, 0, plotY + plotH);
  grad.addColorStop(0, 'rgba(16, 185, 129, 0.36)');
  grad.addColorStop(1, 'rgba(16, 185, 129, 0.0)');
  ctx.beginPath();
  ctx.moveTo(pts[0].x, plotY + plotH);
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.lineTo(p.x, p.y);
    else {
      const prev = pts[idx - 1];
      const cx = (prev.x + p.x) / 2;
      ctx.bezierCurveTo(cx, prev.y, cx, p.y, p.x, p.y);
    }
  });
  ctx.lineTo(pts[pts.length - 1].x, plotY + plotH);
  ctx.closePath();
  ctx.fillStyle = grad;
  ctx.fill();

  // Stroke line
  ctx.beginPath();
  pts.forEach((p, idx) => {
    if (idx === 0) ctx.moveTo(p.x, p.y);
    else {
      const prev = pts[idx - 1];
      const cx = (prev.x + p.x) / 2;
      ctx.bezierCurveTo(cx, prev.y, cx, p.y, p.x, p.y);
    }
  });
  ctx.strokeStyle = '#34d399';
  ctx.lineWidth = 3;
  ctx.stroke();

  // Highlight point
  const peak = pts[pts.length - 1];
  ctx.beginPath();
  ctx.arc(peak.x, peak.y, 6, 0, Math.PI * 2);
  ctx.fillStyle = '#34d399';
  ctx.fill();
  ctx.beginPath();
  ctx.arc(peak.x, peak.y, 12, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(52, 211, 153, 0.25)';
  ctx.fill();
}

function drawSettingsScene(ctx, w, h) {
  ctx.fillStyle = '#0c111b';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#f8fafc';
  ctx.font = '700 24px Inter, sans-serif';
  ctx.fillText('Workspace & API Credentials', 52, 58);
  ctx.fillStyle = '#64748b';
  ctx.font = '500 14px Inter, sans-serif';
  ctx.fillText('Manage production keys, webhook secrets, and billing email', 52, 84);

  const rows = [
    { label: 'Organization Owner', value: 'alex.morgan@acme-saas.io', tag: 'Admin' },
    { label: 'Live Secret Key', value: 'key_demo_51N9x8K2mPqR7vT4wZ9aB3cDeFgHiJkLm', tag: 'Secret' },
    { label: 'Webhook Signing Secret', value: 'whsec_demo_8f92c1b7e4a03d6f5c11a904b7e21d99', tag: 'Active' },
    { label: 'Production Endpoint', value: 'https://api.acme-saas.io/v2/webhooks', tag: '200 OK' },
  ];

  rows.forEach((row, i) => {
    const ry = 120 + i * 110;
    roundRectPath(ctx, 52, ry, w - 104, 88, 14);
    ctx.fillStyle = '#131b2b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 1;
    ctx.stroke();

    ctx.fillStyle = '#94a3b8';
    ctx.font = '600 13px Inter, sans-serif';
    ctx.fillText(row.label, 76, ry + 32);

    ctx.fillStyle = '#e2e8f0';
    ctx.font = '500 16px "JetBrains Mono", Consolas, monospace';
    ctx.fillText(row.value, 76, ry + 62);

    roundRectPath(ctx, w - 170, ry + 28, 92, 30, 15);
    ctx.fillStyle = i === 1 ? 'rgba(244, 63, 94, 0.16)' : 'rgba(59, 130, 246, 0.16)';
    ctx.fill();
    ctx.fillStyle = i === 1 ? '#fda4af' : '#93c5fd';
    ctx.font = '600 12px Inter, sans-serif';
    ctx.fillText(row.tag, w - 144, ry + 48);
  });
}

function drawKanbanScene(ctx, w, h) {
  ctx.fillStyle = '#f8fafc';
  ctx.fillRect(0, 0, w, h);

  ctx.fillStyle = '#0f172a';
  ctx.font = '700 22px Inter, sans-serif';
  ctx.fillText('Launch Checklist · v2.0 Ship Board', 38, 48);

  const cols = [
    {
      title: 'Store Assets',
      badge: '#059669',
      cards: [
        { t: 'Product Hunt 1270×760', s: '5 slides · Ready to export' },
        { t: 'OpenGraph Launch Card', s: '1200×630 · Verified contrast' },
        { t: 'Chrome Web Store Pack', s: '1280×800 + Marquee' },
      ],
    },
    {
      title: 'In Review',
      badge: '#2563eb',
      cards: [
        { t: 'iOS 6.9" App Store Set', s: 'iPhone 16 Pro Titanium' },
        { t: 'Privacy Redaction Pass', s: 'All API keys blurred' },
      ],
    },
    {
      title: 'Shipped',
      badge: '#d97706',
      cards: [
        { t: 'Lemon Squeezy Checkout', s: '$19 Lifetime · Live' },
        { t: 'Cloudflare Pages Deploy', s: '$0/mo · Global CDN' },
        { t: 'Zero-Backend License API', s: 'Instant browser activation' },
      ],
    },
  ];

  const colW = (w - 76 - 32) / 3;
  cols.forEach((col, ci) => {
    const cx = 38 + ci * (colW + 16);
    roundRectPath(ctx, cx, 78, colW, h - 108, 14);
    ctx.fillStyle = '#f1f5f9';
    ctx.fill();

    ctx.beginPath();
    ctx.arc(cx + 22, 108, 5, 0, Math.PI * 2);
    ctx.fillStyle = col.badge;
    ctx.fill();
    ctx.fillStyle = '#1e293b';
    ctx.font = '700 14px Inter, sans-serif';
    ctx.fillText(col.title, cx + 36, 113);

    col.cards.forEach((card, k) => {
      const cy = 136 + k * 118;
      roundRectPath(ctx, cx + 14, cy, colW - 28, 102, 12);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.strokeStyle = 'rgba(15, 23, 42, 0.08)';
      ctx.lineWidth = 1;
      ctx.stroke();

      ctx.fillStyle = '#0f172a';
      ctx.font = '600 14px Inter, sans-serif';
      ctx.fillText(card.t, cx + 30, cy + 38);

      ctx.fillStyle = '#64748b';
      ctx.font = '500 13px Inter, sans-serif';
      ctx.fillText(card.s, cx + 30, cy + 64);

      roundRectPath(ctx, cx + 30, cy + 76, 64, 14, 7);
      ctx.fillStyle = 'rgba(16, 185, 129, 0.14)';
      ctx.fill();
    });
  });
}

function drawMobileScene(ctx, w, h, variant) {
  ctx.fillStyle = variant === 'mobile-stats' ? '#140f17' : '#091119';
  ctx.fillRect(0, 0, w, h);

  // Status bar time
  ctx.fillStyle = '#f8fafc';
  ctx.font = '600 22px Inter, sans-serif';
  ctx.fillText('9:41', 42, 56);

  ctx.fillStyle = '#94a3b8';
  ctx.font = '600 20px Inter, sans-serif';
  ctx.fillText(variant === 'mobile-stats' ? 'WEEKLY INSIGHTS' : 'TODAY · DEEP WORK', 42, 138);

  ctx.fillStyle = '#ffffff';
  ctx.font = '700 44px Inter, sans-serif';
  ctx.fillText(variant === 'mobile-stats' ? '26h 40m' : '42:18', 42, 198);

  // Center visual ring or bars
  if (variant === 'mobile-stats') {
    const bars = [0.42, 0.65, 0.54, 0.88, 0.94, 0.72, 0.81];
    const days = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
    const baseY = 580;
    bars.forEach((b, idx) => {
      const bx = 56 + idx * 74;
      const bh = b * 260;
      roundRectPath(ctx, bx, baseY - bh, 42, bh, 12);
      ctx.fillStyle = idx === 4 ? '#fb923c' : 'rgba(251, 146, 60, 0.28)';
      ctx.fill();
      ctx.fillStyle = '#94a3b8';
      ctx.font = '600 20px Inter, sans-serif';
      ctx.fillText(days[idx], bx + 13, baseY + 38);
    });
  } else {
    const cx = w / 2;
    const cy = 430;
    ctx.beginPath();
    ctx.arc(cx, cy, 155, 0, Math.PI * 2);
    ctx.strokeStyle = 'rgba(255,255,255,0.08)';
    ctx.lineWidth = 22;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 155, -Math.PI / 2, Math.PI * 0.92);
    ctx.strokeStyle = '#10b981';
    ctx.lineWidth = 22;
    ctx.lineCap = 'round';
    ctx.stroke();

    ctx.fillStyle = '#ffffff';
    ctx.font = '700 54px Inter, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('78%', cx, cy + 16);
    ctx.fillStyle = '#6ee7b7';
    ctx.font = '600 20px Inter, sans-serif';
    ctx.fillText('Sprint Goal', cx, cy + 54);
    ctx.textAlign = 'left';
  }

  // Bottom task cards
  const items = [
    { t: 'Design Product Hunt deck', m: '45m · Done', c: '#10b981' },
    { t: 'Export 6.9" App Store set', m: '25m · Active', c: '#38bdf8' },
    { t: 'Publish v2.0 changelog', m: '15m · Up next', c: '#f59e0b' },
  ];
  items.forEach((it, idx) => {
    const iy = 690 + idx * 124;
    roundRectPath(ctx, 36, iy, w - 72, 102, 22);
    ctx.fillStyle = 'rgba(255,255,255,0.06)';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(74, iy + 51, 10, 0, Math.PI * 2);
    ctx.fillStyle = it.c;
    ctx.fill();
    ctx.fillStyle = '#f8fafc';
    ctx.font = '600 24px Inter, sans-serif';
    ctx.fillText(it.t, 104, iy + 46);
    ctx.fillStyle = '#94a3b8';
    ctx.font = '500 20px Inter, sans-serif';
    ctx.fillText(it.m, 104, iy + 78);
  });
}

export function getDemoScreenCanvas(sceneName = 'analytics') {
  if (sceneCache.has(sceneName)) {
    return sceneCache.get(sceneName);
  }
  const isMobile = sceneName.startsWith('mobile-');
  const canvas = document.createElement('canvas');
  canvas.width = isMobile ? 600 : 1200;
  canvas.height = isMobile ? 1240 : 750;
  const ctx = canvas.getContext('2d');

  if (sceneName === 'settings') drawSettingsScene(ctx, canvas.width, canvas.height);
  else if (sceneName === 'kanban') drawKanbanScene(ctx, canvas.width, canvas.height);
  else if (isMobile) drawMobileScene(ctx, canvas.width, canvas.height, sceneName);
  else drawAnalyticsScene(ctx, canvas.width, canvas.height);

  sceneCache.set(sceneName, canvas);
  return canvas;
}
