// Studio-grade HTML5 Canvas 2D renderer for FrameMint
import { BACKGROUND_PRESETS, FONT_OPTIONS, PLATFORM_PRESETS } from './presets.js';
import { getDemoScreenCanvas } from './demo-screens.js';

let grainPatternCanvas = null;

function getGrainTile() {
  if (grainPatternCanvas) return grainPatternCanvas;
  const tile = document.createElement('canvas');
  tile.width = 160;
  tile.height = 160;
  const gctx = tile.getContext('2d');
  const img = gctx.createImageData(160, 160);
  const d = img.data;
  let seed = 1337;
  for (let i = 0; i < d.length; i += 4) {
    seed = (seed * 16807) % 2147483647;
    const v = (seed & 255);
    d[i] = v;
    d[i + 1] = v;
    d[i + 2] = v;
    d[i + 3] = 16;
  }
  gctx.putImageData(img, 0, 0);
  grainPatternCanvas = tile;
  return tile;
}

function roundRect(ctx, x, y, w, h, r) {
  const radius = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function wrapText(ctx, text, maxWidth) {
  if (!text || !text.trim()) return [];
  const paragraphs = text.split('\n');
  const lines = [];
  for (const para of paragraphs) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push('');
      continue;
    }
    let current = words[0];
    for (let i = 1; i < words.length; i++) {
      const test = `${current} ${words[i]}`;
      if (ctx.measureText(test).width <= maxWidth) {
        current = test;
      } else {
        lines.push(current);
        current = words[i];
      }
    }
    lines.push(current);
  }
  return lines;
}

function isColorDark(hex) {
  const clean = (hex || '#0f172a').replace('#', '');
  if (clean.length !== 6) return true;
  const r = parseInt(clean.slice(0, 2), 16);
  const g = parseInt(clean.slice(2, 4), 16);
  const b = parseInt(clean.slice(4, 6), 16);
  const lum = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
  return lum < 0.55;
}

export function getBgTheme(slide) {
  const preset = BACKGROUND_PRESETS.find((b) => b.id === slide.bgId) || BACKGROUND_PRESETS[0];
  if (preset.id === 'custom') {
    const dark = isColorDark(slide.customColorA || '#0f172a');
    return {
      ...preset,
      dark,
      textColor: dark ? '#f8fafc' : '#0f172a',
      mutedColor: dark ? 'rgba(226, 232, 240, 0.78)' : 'rgba(30, 41, 59, 0.74)',
      badgeBg: dark ? 'rgba(255,255,255,0.12)' : 'rgba(15,23,42,0.08)',
      badgeBorder: dark ? 'rgba(255,255,255,0.24)' : 'rgba(15,23,42,0.18)',
      badgeText: dark ? '#f8fafc' : '#0f172a',
    };
  }
  return preset;
}

function drawBackground(ctx, w, h, slide, theme) {
  if (theme.id === 'custom') {
    const angleRad = ((slide.customAngle ?? 135) * Math.PI) / 180;
    const dx = Math.cos(angleRad) * w * 0.6;
    const dy = Math.sin(angleRad) * h * 0.6;
    const grad = ctx.createLinearGradient(w / 2 - dx, h / 2 - dy, w / 2 + dx, h / 2 + dy);
    grad.addColorStop(0, slide.customColorA || '#0f172a');
    grad.addColorStop(1, slide.customColorB || '#0d9488');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);
  } else {
    const grad = ctx.createLinearGradient(0, 0, w, h);
    grad.addColorStop(0, theme.stops[0]);
    grad.addColorStop(0.55, theme.stops[1]);
    grad.addColorStop(1, theme.stops[2]);
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, w, h);

    for (const glow of theme.glows || []) {
      const gx = glow.x * w;
      const gy = glow.y * h;
      const gr = glow.r * Math.max(w, h);
      const rg = ctx.createRadialGradient(gx, gy, 0, gx, gy, gr);
      rg.addColorStop(0, glow.color);
      rg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rg;
      ctx.fillRect(0, 0, w, h);
    }
  }

  // Subtle architectural grid or dots pattern
  if (slide.pattern === 'grid') {
    const step = Math.max(36, Math.round(Math.min(w, h) * 0.055));
    ctx.save();
    ctx.strokeStyle = theme.dark ? 'rgba(255,255,255,0.045)' : 'rgba(15,23,42,0.05)';
    ctx.lineWidth = 1;
    ctx.beginPath();
    for (let x = step; x < w; x += step) {
      ctx.moveTo(x + 0.5, 0);
      ctx.lineTo(x + 0.5, h);
    }
    for (let y = step; y < h; y += step) {
      ctx.moveTo(0, y + 0.5);
      ctx.lineTo(w, y + 0.5);
    }
    ctx.stroke();
    ctx.restore();
  } else if (slide.pattern === 'dots') {
    const step = Math.max(30, Math.round(Math.min(w, h) * 0.045));
    ctx.save();
    ctx.fillStyle = theme.dark ? 'rgba(255,255,255,0.09)' : 'rgba(15,23,42,0.09)';
    for (let x = step / 2; x < w; x += step) {
      for (let y = step / 2; y < h; y += step) {
        ctx.fillRect(x, y, 2, 2);
      }
    }
    ctx.restore();
  }

  // Organic film grain
  if (slide.grain) {
    ctx.save();
    const pattern = ctx.createPattern(getGrainTile(), 'repeat');
    if (pattern) {
      ctx.fillStyle = pattern;
      ctx.fillRect(0, 0, w, h);
    }
    ctx.restore();
  }
}

function drawRedactions(ctx, imgSource, screenRect, redactions) {
  if (!redactions || !redactions.length) return;
  const { x, y, w, h } = screenRect;

  for (const box of redactions) {
    const rx = x + box.x * w;
    const ry = y + box.y * h;
    const rw = Math.max(12, box.w * w);
    const rh = Math.max(12, box.h * h);

    ctx.save();
    roundRect(ctx, rx, ry, rw, rh, Math.min(10, rh * 0.25));
    ctx.clip();

    // Strong privacy pixelation + frosted glass overlay (works identically in all browsers without filter bugs)
    const sampleCanvas = document.createElement('canvas');
    const blocksX = Math.max(6, Math.round(rw / 14));
    const blocksY = Math.max(3, Math.round(rh / 14));
    sampleCanvas.width = blocksX;
    sampleCanvas.height = blocksY;
    const sctx = sampleCanvas.getContext('2d');
    const srcW = imgSource.naturalWidth || imgSource.width;
    const srcH = imgSource.naturalHeight || imgSource.height;

    sctx.drawImage(
      imgSource,
      box.x * srcW,
      box.y * srcH,
      box.w * srcW,
      box.h * srcH,
      0,
      0,
      blocksX,
      blocksY
    );

    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(sampleCanvas, rx, ry, rw, rh);
    ctx.imageSmoothingEnabled = true;

    // Frosted tint & crisp privacy outline
    ctx.fillStyle = 'rgba(15, 23, 42, 0.28)';
    ctx.fillRect(rx, ry, rw, rh);
    ctx.restore();

    ctx.save();
    roundRect(ctx, rx, ry, rw, rh, Math.min(10, rh * 0.25));
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.28)';
    ctx.lineWidth = Math.max(1, Math.min(w, h) * 0.002);
    ctx.stroke();
    ctx.restore();
  }
}

function drawDeviceWithScreenshot(ctx, box, slide, imgSource) {
  const { x, y, w, h } = box;
  const frameType = slide.frame || 'macos';
  const radius = Math.max(0, (slide.borderRadius ?? 18) * (Math.min(w, h) / 560));
  const shadowAlpha = slide.shadowStrength ?? 0.85;
  const tiltRad = ((slide.deviceTilt ?? 0) * Math.PI) / 180;

  const srcW = imgSource.naturalWidth || imgSource.width;
  const srcH = imgSource.naturalHeight || imgSource.height;
  const srcAspect = srcW / Math.max(1, srcH);

  // Fit device geometry nicely inside the target box
  let frameW = w;
  let frameH = h;
  let screenInsetTop = 0;
  let screenInsetSide = 0;
  let screenInsetBottom = 0;
  let outerRadius = radius;

  if (frameType === 'iphone') {
    const phoneAspect = 0.485;
    if (w / h > phoneAspect) {
      frameH = h;
      frameW = frameH * phoneAspect;
    } else {
      frameW = w;
      frameH = frameW / phoneAspect;
    }
    const bezel = Math.max(10, frameW * 0.042);
    screenInsetTop = bezel;
    screenInsetSide = bezel;
    screenInsetBottom = bezel;
    outerRadius = frameW * 0.145;
  } else if (frameType === 'ipad') {
    const ipadAspect = srcAspect >= 1 ? 1.33 : 0.75;
    if (w / h > ipadAspect) {
      frameH = h;
      frameW = frameH * ipadAspect;
    } else {
      frameW = w;
      frameH = frameW / ipadAspect;
    }
    const bezel = Math.max(12, Math.min(frameW, frameH) * 0.036);
    screenInsetTop = bezel;
    screenInsetSide = bezel;
    screenInsetBottom = bezel;
    outerRadius = Math.min(frameW, frameH) * 0.055;
  } else if (frameType === 'android') {
    const phoneAspect = 0.49;
    if (w / h > phoneAspect) {
      frameH = h;
      frameW = frameH * phoneAspect;
    } else {
      frameW = w;
      frameH = frameW / phoneAspect;
    }
    const bezel = Math.max(9, frameW * 0.035);
    screenInsetTop = bezel;
    screenInsetSide = bezel;
    screenInsetBottom = bezel;
    outerRadius = frameW * 0.11;
  } else if (frameType === 'macos' || frameType === 'macos-light') {
    const chromeBar = Math.max(30, Math.min(48, h * 0.078));
    const targetInnerH = h - chromeBar;
    const fitW = Math.min(w, targetInnerH * srcAspect);
    const fitH = fitW / srcAspect;
    frameW = fitW;
    frameH = fitH + chromeBar;
    screenInsetTop = chromeBar;
    screenInsetSide = 0;
    screenInsetBottom = 0;
    outerRadius = Math.max(12, radius);
  } else {
    // card or none
    const fitW = Math.min(w, h * srcAspect);
    const fitH = fitW / srcAspect;
    frameW = fitW;
    frameH = fitH;
    outerRadius = frameType === 'none' ? Math.max(0, radius * 0.5) : Math.max(10, radius);
  }

  const fx = x + (w - frameW) / 2;
  const fy = y + (h - frameH) / 2;
  const cx = fx + frameW / 2;
  const cy = fy + frameH / 2;

  ctx.save();
  ctx.translate(cx, cy);
  if (tiltRad !== 0) ctx.rotate(tiltRad);
  ctx.translate(-cx, -cy);

  // Ambient + Contact Drop Shadow
  if (shadowAlpha > 0.01) {
    ctx.save();
    ctx.shadowColor = `rgba(0, 0, 0, ${0.42 * shadowAlpha})`;
    ctx.shadowBlur = Math.max(24, frameW * 0.085);
    ctx.shadowOffsetY = Math.max(14, frameH * 0.045);
    roundRect(ctx, fx, fy, frameW, frameH, outerRadius);
    ctx.fillStyle = frameType === 'macos-light' ? '#ffffff' : '#0b0e14';
    ctx.fill();
    ctx.restore();
  }

  // Outer Device Shell
  if (frameType === 'iphone') {
    // Titanium shell
    const rimGrad = ctx.createLinearGradient(fx, fy, fx + frameW, fy + frameH);
    rimGrad.addColorStop(0, '#52525b');
    rimGrad.addColorStop(0.45, '#27272a');
    rimGrad.addColorStop(1, '#3f3f46');
    roundRect(ctx, fx, fy, frameW, frameH, outerRadius);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    // Inner obsidian bezel
    roundRect(ctx, fx + 3, fy + 3, frameW - 6, frameH - 6, Math.max(6, outerRadius - 3));
    ctx.fillStyle = '#09090b';
    ctx.fill();
  } else if (frameType === 'ipad') {
    const rimGrad = ctx.createLinearGradient(fx, fy, fx + frameW, fy + frameH);
    rimGrad.addColorStop(0, '#52525b');
    rimGrad.addColorStop(0.5, '#27272a');
    rimGrad.addColorStop(1, '#3f3f46');
    roundRect(ctx, fx, fy, frameW, frameH, outerRadius);
    ctx.fillStyle = rimGrad;
    ctx.fill();

    roundRect(ctx, fx + 3, fy + 3, frameW - 6, frameH - 6, Math.max(8, outerRadius - 3));
    ctx.fillStyle = '#09090b';
    ctx.fill();
  } else if (frameType === 'android') {
    roundRect(ctx, fx, fy, frameW, frameH, outerRadius);
    ctx.fillStyle = '#18181b';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();
  } else if (frameType === 'macos' || frameType === 'macos-light') {
    const isLight = frameType === 'macos-light';
    roundRect(ctx, fx, fy, frameW, frameH, outerRadius);
    ctx.fillStyle = isLight ? '#f3f4f6' : '#161b24';
    ctx.fill();

    // Window header chrome
    ctx.save();
    roundRect(ctx, fx, fy, frameW, frameH, outerRadius);
    ctx.clip();

    const barH = screenInsetTop;
    ctx.fillStyle = isLight ? '#eceff3' : '#1b2230';
    ctx.fillRect(fx, fy, frameW, barH);

    // Hairline bottom divider
    ctx.fillStyle = isLight ? 'rgba(15,23,42,0.08)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect(fx, fy + barH - 1, frameW, 1);

    // Traffic lights
    const dotY = fy + barH / 2;
    const dotR = Math.max(4.5, barH * 0.145);
    const dotGap = dotR * 3.1;
    const dotStartX = fx + barH * 0.52;
    ['#ff5f57', '#febc2e', '#28c840'].forEach((color, idx) => {
      ctx.beginPath();
      ctx.arc(dotStartX + idx * dotGap, dotY, dotR, 0, Math.PI * 2);
      ctx.fillStyle = color;
      ctx.fill();
    });

    // Optional URL pill
    if (slide.browserUrl && slide.browserUrl.trim()) {
      const pillW = Math.min(frameW * 0.46, Math.max(150, frameW * 0.34));
      const pillH = Math.max(18, barH * 0.56);
      const pillX = fx + (frameW - pillW) / 2;
      const pillY = fy + (barH - pillH) / 2;
      roundRect(ctx, pillX, pillY, pillW, pillH, pillH / 2);
      ctx.fillStyle = isLight ? 'rgba(255,255,255,0.85)' : 'rgba(255,255,255,0.06)';
      ctx.fill();

      ctx.fillStyle = isLight ? '#64748b' : '#94a3b8';
      ctx.font = `500 ${Math.max(10, Math.round(barH * 0.31))}px Inter, sans-serif`;
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(slide.browserUrl.trim(), fx + frameW / 2, dotY + 0.5, pillW - 20);
      ctx.textAlign = 'left';
      ctx.textBaseline = 'alphabetic';
    }
    ctx.restore();
  }

  // Inner Screenshot Rect
  const sx = fx + screenInsetSide;
  const sy = fy + screenInsetTop;
  const sw = frameW - screenInsetSide * 2;
  const sh = frameH - screenInsetTop - screenInsetBottom;
  const innerRadius =
    frameType === 'macos' || frameType === 'macos-light'
      ? 0
      : Math.max(0, outerRadius - screenInsetSide * 0.6);

  ctx.save();
  if (frameType === 'macos' || frameType === 'macos-light') {
    // Clip to overall outer rounded window, then clip bottom screenshot area
    roundRect(ctx, fx, fy, frameW, frameH, outerRadius);
    ctx.clip();
    ctx.beginPath();
    ctx.rect(sx, sy, sw, sh);
    ctx.clip();
  } else {
    roundRect(ctx, sx, sy, sw, sh, innerRadius);
    ctx.clip();
  }

  // Cover-fit image into screen rect (clean crop if mobile frame holds landscape or vice versa)
  const targetAspect = sw / Math.max(1, sh);
  let drawW = sw;
  let drawH = sh;
  let drawX = sx;
  let drawY = sy;

  if (frameType === 'iphone' || frameType === 'android' || frameType === 'ipad') {
    if (srcAspect > targetAspect) {
      drawH = sh;
      drawW = sh * srcAspect;
      drawX = sx - (drawW - sw) / 2;
    } else {
      drawW = sw;
      drawH = sw / srcAspect;
      drawY = sy;
    }
  }
  ctx.drawImage(imgSource, drawX, drawY, drawW, drawH);

  // Privacy redactions anchored to screenshot screen rect
  drawRedactions(ctx, imgSource, { x: sx, y: sy, w: sw, h: sh }, slide.redactions);
  ctx.restore();

  // Dynamic Island / Punch Hole overlay
  if (frameType === 'iphone') {
    const islandW = frameW * 0.28;
    const islandH = Math.max(14, frameW * 0.072);
    const ix = fx + (frameW - islandW) / 2;
    const iy = sy + frameW * 0.028;
    roundRect(ctx, ix, iy, islandW, islandH, islandH / 2);
    ctx.fillStyle = '#050507';
    ctx.fill();
  } else if (frameType === 'ipad') {
    const camR = Math.max(3.5, Math.min(frameW, frameH) * 0.008);
    ctx.beginPath();
    ctx.arc(fx + frameW / 2, fy + screenInsetTop / 2, camR, 0, Math.PI * 2);
    ctx.fillStyle = '#27272a';
    ctx.fill();
  } else if (frameType === 'android') {
    const camR = Math.max(5, frameW * 0.022);
    ctx.beginPath();
    ctx.arc(fx + frameW / 2, sy + camR * 2.4, camR, 0, Math.PI * 2);
    ctx.fillStyle = '#09090b';
    ctx.fill();
  }

  // Crisp subtle specular outer border
  if (frameType !== 'none') {
    roundRect(ctx, fx + 0.5, fy + 0.5, frameW - 1, frameH - 1, outerRadius);
    ctx.strokeStyle =
      frameType === 'macos-light' ? 'rgba(15, 23, 42, 0.14)' : 'rgba(255, 255, 255, 0.16)';
    ctx.lineWidth = Math.max(1, frameW * 0.002);
    ctx.stroke();
  }

  ctx.restore();

  return {
    frameRect: { x: fx, y: fy, w: frameW, h: frameH },
    screenRect: { x: sx, y: sy, w: sw, h: sh },
  };
}

function drawCopyBlock(ctx, box, slide, theme, align = 'left') {
  const fontPack = FONT_OPTIONS.find((f) => f.id === slide.fontId) || FONT_OPTIONS[0];
  const scale = slide.headlineScale ?? 1;
  const baseUnit = Math.min(box.canvasW, box.canvasH);
  const isTall = box.canvasH > box.canvasW * 1.25;

  const eyebrowSize = Math.round(Math.max(12, baseUnit * (isTall ? 0.021 : 0.0185)));
  const headlineSize = Math.round(Math.max(26, baseUnit * (isTall ? 0.072 : 0.068) * scale));
  const subtitleSize = Math.round(Math.max(15, baseUnit * (isTall ? 0.028 : 0.026)));

  const headlineLineH = Math.round(headlineSize * 1.12);
  const subtitleLineH = Math.round(subtitleSize * 1.45);

  ctx.save();

  // Measure lines first so we can vertically center cleanly in split layouts
  const hasEyebrow = Boolean(slide.eyebrow && slide.eyebrow.trim());
  const eyebrowPillH = hasEyebrow ? Math.round(eyebrowSize * 2.1) : 0;

  ctx.font = `800 ${headlineSize}px ${fontPack.heading}`;
  const headlineLines = wrapText(ctx, slide.headline || '', box.w);

  ctx.font = `500 ${subtitleSize}px ${fontPack.body}`;
  const subtitleLines = wrapText(ctx, slide.subtitle || '', box.w * (align === 'center' ? 0.92 : 0.96));

  const gap1 = hasEyebrow ? Math.round(headlineSize * 0.34) : 0;
  const gap2 = subtitleLines.length ? Math.round(headlineSize * 0.34) : 0;

  const totalH =
    eyebrowPillH +
    gap1 +
    headlineLines.length * headlineLineH +
    gap2 +
    subtitleLines.length * subtitleLineH;

  let curY =
    box.vAlign === 'center'
      ? box.y + Math.max(0, (box.h - totalH) / 2)
      : box.y;

  // Eyebrow badge
  if (hasEyebrow) {
    const label = slide.eyebrow.trim().toUpperCase();
    ctx.font = `700 ${eyebrowSize}px ${fontPack.body}`;
    const textW = ctx.measureText(label).width;
    const padX = Math.round(eyebrowSize * 0.95);
    const pillW = Math.min(box.w, textW + padX * 2);
    const pillX = align === 'center' ? box.x + (box.w - pillW) / 2 : box.x;

    roundRect(ctx, pillX, curY, pillW, eyebrowPillH, eyebrowPillH / 2);
    ctx.fillStyle = theme.badgeBg;
    ctx.fill();
    ctx.strokeStyle = theme.badgeBorder;
    ctx.lineWidth = Math.max(1, baseUnit * 0.0016);
    ctx.stroke();

    ctx.fillStyle = theme.badgeText;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(label, pillX + pillW / 2, curY + eyebrowPillH / 2 + 0.5, pillW - 14);
    curY += eyebrowPillH + gap1;
  }

  // Headline
  ctx.font = `800 ${headlineSize}px ${fontPack.heading}`;
  ctx.fillStyle = theme.textColor;
  ctx.textAlign = align;
  ctx.textBaseline = 'top';
  const anchorX = align === 'center' ? box.x + box.w / 2 : box.x;

  for (const line of headlineLines) {
    ctx.fillText(line, anchorX, curY);
    curY += headlineLineH;
  }

  // Subtitle
  if (subtitleLines.length) {
    curY += gap2;
    ctx.font = `500 ${subtitleSize}px ${fontPack.body}`;
    ctx.fillStyle = theme.mutedColor;
    for (const line of subtitleLines) {
      ctx.fillText(line, anchorX, curY);
      curY += subtitleLineH;
    }
  }

  ctx.restore();
}

function drawCallouts(ctx, w, h, slide, theme) {
  const callouts = slide.callouts || [];
  if (!callouts.length) return [];
  const baseUnit = Math.min(w, h);
  const fontSize = Math.round(Math.max(14, baseUnit * 0.024));
  const pillH = Math.round(fontSize * 2.25);
  const rects = [];

  for (const item of callouts) {
    if (!item.text || !item.text.trim()) continue;
    ctx.save();
    ctx.font = `700 ${fontSize}px Inter, -apple-system, sans-serif`;
    const textW = ctx.measureText(item.text.trim()).width;
    const padX = Math.round(fontSize * 0.95);
    const pillW = textW + padX * 2;
    const px = Math.max(12, Math.min(w - pillW - 12, item.x * w - pillW / 2));
    const py = Math.max(12, Math.min(h - pillH - 12, item.y * h - pillH / 2));

    ctx.shadowColor = 'rgba(0, 0, 0, 0.28)';
    ctx.shadowBlur = 22;
    ctx.shadowOffsetY = 8;

    roundRect(ctx, px, py, pillW, pillH, pillH / 2);
    if (item.style === 'accent') {
      ctx.fillStyle = '#10b981';
      ctx.fill();
    } else {
      ctx.fillStyle = theme.dark ? 'rgba(15, 23, 42, 0.86)' : 'rgba(255, 255, 255, 0.92)';
      ctx.fill();
      ctx.shadowColor = 'transparent';
      ctx.strokeStyle = theme.dark ? 'rgba(255,255,255,0.2)' : 'rgba(15,23,42,0.12)';
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    ctx.shadowColor = 'transparent';
    ctx.fillStyle =
      item.style === 'accent' ? '#042f2e' : theme.dark ? '#f8fafc' : '#0f172a';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(item.text.trim(), px + pillW / 2, py + pillH / 2 + 0.5);
    ctx.restore();

    rects.push({ id: item.id, x: px, y: py, w: pillW, h: pillH });
  }
  return rects;
}

function drawWatermark(ctx, w, h, theme) {
  const baseUnit = Math.min(w, h);
  const fontSize = Math.round(Math.max(12, baseUnit * 0.018));
  const label = 'Made with FrameMint';
  ctx.save();
  ctx.font = `600 ${fontSize}px Inter, -apple-system, sans-serif`;
  const textW = ctx.measureText(label).width;
  const padX = Math.round(fontSize * 0.9);
  const pillH = Math.round(fontSize * 2.05);
  const pillW = textW + padX * 2;
  const px = w - pillW - Math.round(baseUnit * 0.028);
  const py = h - pillH - Math.round(baseUnit * 0.028);

  roundRect(ctx, px, py, pillW, pillH, pillH / 2);
  ctx.fillStyle = theme.dark ? 'rgba(15, 23, 42, 0.72)' : 'rgba(255, 255, 255, 0.82)';
  ctx.fill();
  ctx.strokeStyle = theme.dark ? 'rgba(255,255,255,0.18)' : 'rgba(15,23,42,0.14)';
  ctx.lineWidth = 1;
  ctx.stroke();

  ctx.fillStyle = theme.dark ? 'rgba(248,250,252,0.88)' : 'rgba(15,23,42,0.82)';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText(label, px + pillW / 2, py + pillH / 2 + 0.5);
  ctx.restore();
}

export function computeLayoutBoxes(w, h, slide) {
  const padX = Math.round(w * 0.058);
  const padY = Math.round(h * 0.068);
  const isPortrait = h > w * 1.15;
  let layout = slide.layout || 'split-left';

  // Auto-adapt split layouts gracefully on tall portrait mobile canvases
  if (isPortrait && (layout === 'split-left' || layout === 'split-right')) {
    layout = 'center-hero';
  }

  const devScale = slide.deviceScale ?? 1;
  const offX = (slide.deviceOffsetX ?? 0) * w * 0.25;
  const offY = (slide.deviceOffsetY ?? 0) * h * 0.25;

  let copyBox = null;
  let deviceBox = null;
  let align = 'left';

  if (layout === 'split-left') {
    const leftW = Math.round((w - padX * 2) * 0.40);
    const rightW = Math.round((w - padX * 2) * 0.56);
    copyBox = { x: padX, y: padY, w: leftW, h: h - padY * 2, vAlign: 'center', canvasW: w, canvasH: h };
    deviceBox = { x: w - padX - rightW, y: padY, w: rightW, h: h - padY * 2 };
    align = 'left';
  } else if (layout === 'split-right') {
    const leftW = Math.round((w - padX * 2) * 0.56);
    const rightW = Math.round((w - padX * 2) * 0.40);
    deviceBox = { x: padX, y: padY, w: leftW, h: h - padY * 2 };
    copyBox = { x: w - padX - rightW, y: padY, w: rightW, h: h - padY * 2, vAlign: 'center', canvasW: w, canvasH: h };
    align = 'left';
  } else if (layout === 'bottom-caption') {
    const copyH = Math.round((h - padY * 2) * (isPortrait ? 0.24 : 0.27));
    const devH = h - padY * 2 - copyH - Math.round(h * 0.035);
    deviceBox = { x: padX, y: padY, w: w - padX * 2, h: devH };
    copyBox = { x: padX * 1.2, y: padY + devH + Math.round(h * 0.035), w: w - padX * 2.4, h: copyH, vAlign: 'center', canvasW: w, canvasH: h };
    align = 'center';
  } else if (layout === 'showcase-bleed') {
    deviceBox = { x: padX * 0.85, y: padY * 0.85, w: w - padX * 1.7, h: h - padY * 1.7 };
    copyBox = null;
    align = 'center';
  } else {
    // center-hero
    const copyH = Math.round((h - padY * 2) * (isPortrait ? 0.25 : 0.30));
    const devH = h - padY * 2 - copyH - Math.round(h * 0.035);
    copyBox = { x: padX * 1.2, y: padY, w: w - padX * 2.4, h: copyH, vAlign: 'center', canvasW: w, canvasH: h };
    deviceBox = { x: padX, y: padY + copyH + Math.round(h * 0.035), w: w - padX * 2, h: devH };
    align = 'center';
  }

  // Apply user scale and offset around device box center
  const scaledW = deviceBox.w * devScale;
  const scaledH = deviceBox.h * devScale;
  deviceBox = {
    x: deviceBox.x + (deviceBox.w - scaledW) / 2 + offX,
    y: deviceBox.y + (deviceBox.h - scaledH) / 2 + offY,
    w: scaledW,
    h: scaledH,
  };

  return { copyBox, deviceBox, align };
}

/**
 * Render a single slide to a target HTMLCanvasElement
 * @returns geometry info for interactive hit-testing in Studio
 */
export function renderSlideToCanvas(canvas, slide, options = {}) {
  const platform =
    options.platform ||
    PLATFORM_PRESETS.find((p) => p.id === options.platformId) ||
    PLATFORM_PRESETS[0];

  const pixelScale = options.pixelScale ?? 1;
  const w = platform.width;
  const h = platform.height;

  canvas.width = Math.round(w * pixelScale);
  canvas.height = Math.round(h * pixelScale);

  const ctx = canvas.getContext('2d');
  ctx.save();
  ctx.scale(pixelScale, pixelScale);

  const theme = getBgTheme(slide);
  drawBackground(ctx, w, h, slide, theme);

  const { copyBox, deviceBox, align } = computeLayoutBoxes(w, h, slide);

  const imgSource = options.loadedImage || getDemoScreenCanvas(slide.demoScene || 'analytics');
  const deviceGeo = drawDeviceWithScreenshot(ctx, deviceBox, slide, imgSource);

  if (copyBox) {
    drawCopyBlock(ctx, copyBox, slide, theme, align);
  }

  const calloutRects = drawCallouts(ctx, w, h, slide, theme);

  if (options.showWatermark) {
    drawWatermark(ctx, w, h, theme);
  }

  ctx.restore();

  return {
    width: w,
    height: h,
    frameRect: deviceGeo.frameRect,
    screenRect: deviceGeo.screenRect,
    calloutRects,
  };
}

export function loadImageElement(dataUrl) {
  return new Promise((resolve, reject) => {
    if (!dataUrl) {
      resolve(null);
      return;
    }
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = (e) => reject(e);
    img.src = dataUrl;
  });
}

export async function renderSlideToPngBytes(slide, options = {}) {
  const offscreen = document.createElement('canvas');
  const loadedImage = slide.imageDataUrl ? await loadImageElement(slide.imageDataUrl) : null;
  renderSlideToCanvas(offscreen, slide, { ...options, loadedImage });
  const blob = await new Promise((resolve) => offscreen.toBlob(resolve, 'image/png', 1));
  const buffer = await blob.arrayBuffer();
  return new Uint8Array(buffer);
}
