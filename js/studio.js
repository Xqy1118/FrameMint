import { APP_CONFIG } from './config.js';
import { startCheckout } from './checkout.js';
import {
  BACKGROUND_PRESETS,
  FONT_OPTIONS,
  FRAME_OPTIONS,
  LAYOUT_OPTIONS,
  PLATFORM_PRESETS,
  STARTER_TEMPLATES,
} from './presets.js';
import {
  loadImageElement,
  renderSlideToCanvas,
  renderSlideToPngBytes,
} from './renderer.js';
import {
  clearSavedLicense,
  getSavedLicense,
  isProUnlocked,
  verifyAndActivateLicense,
} from './license.js';
import { buildZipBlob } from './zip.js';

const STORAGE_DECK_KEY = 'framemint_autosave_deck_v1';

// Application State
const state = {
  platformId: 'ph-gallery',
  slides: [],
  activeSlideIndex: 0,
  exportScale: 1,
  blurDrawMode: false,
  selectedBundlePlatforms: new Set(['ph-gallery', 'og-social', 'cws-screenshot']),
};

const imageCache = new Map();
let lastGeometry = null;
let dragCalloutId = null;
let blurDragStart = null;
let toastTimer = null;

// Undo / Redo snapshot history
const historyStack = [];
let historyIndex = -1;
let isRestoringHistory = false;
let historyDebounceTimer = null;

// DOM refs
const els = {
  platformSelect: document.getElementById('platformSelect'),
  templateSelect: document.getElementById('templateSelect'),
  proStatusBtn: document.getElementById('proStatusBtn'),
  undoBtn: document.getElementById('undoBtn'),
  redoBtn: document.getElementById('redoBtn'),
  copyClipboardBtn: document.getElementById('copyClipboardBtn'),
  quickExportPngBtn: document.getElementById('quickExportPngBtn'),
  quickExportZipBtn: document.getElementById('quickExportZipBtn'),
  importProjectBtn: document.getElementById('importProjectBtn'),
  saveProjectBtn: document.getElementById('saveProjectBtn'),
  slidesList: document.getElementById('slidesList'),
  slideCount: document.getElementById('slideCount'),
  addSlideBtn: document.getElementById('addSlideBtn'),
  syncThemeBtn: document.getElementById('syncThemeBtn'),
  studioCanvas: document.getElementById('studioCanvas'),
  canvasWrapper: document.getElementById('canvasWrapper'),
  blurDraftRect: document.getElementById('blurDraftRect'),
  stageDropZone: document.getElementById('stageDropZone'),
  dropOverlay: document.getElementById('dropOverlay'),
  stageDimsBadge: document.getElementById('stageDimsBadge'),
  stageModeHint: document.getElementById('stageModeHint'),
  statusRight: document.getElementById('statusRight'),
  uploadImageBtn: document.getElementById('uploadImageBtn'),
  inspectorUploadBox: document.getElementById('inspectorUploadBox'),
  blurModeBtn: document.getElementById('blurModeBtn'),
  toggleBlurFromPanelBtn: document.getElementById('toggleBlurFromPanelBtn'),
  resetDemoBtn: document.getElementById('resetDemoBtn'),
  imageFileInput: document.getElementById('imageFileInput'),
  projectFileInput: document.getElementById('projectFileInput'),

  eyebrowInput: document.getElementById('eyebrowInput'),
  headlineInput: document.getElementById('headlineInput'),
  subtitleInput: document.getElementById('subtitleInput'),
  browserUrlInput: document.getElementById('browserUrlInput'),
  demoSceneChips: document.getElementById('demoSceneChips'),
  layoutChips: document.getElementById('layoutChips'),
  frameChips: document.getElementById('frameChips'),
  bgSwatches: document.getElementById('bgSwatches'),
  customGradientControls: document.getElementById('customGradientControls'),
  customColorA: document.getElementById('customColorA'),
  customColorB: document.getElementById('customColorB'),
  customAngleRange: document.getElementById('customAngleRange'),
  angleVal: document.getElementById('angleVal'),
  patternChips: document.getElementById('patternChips'),
  grainToggle: document.getElementById('grainToggle'),
  fontChips: document.getElementById('fontChips'),
  headlineScaleRange: document.getElementById('headlineScaleRange'),
  headlineScaleVal: document.getElementById('headlineScaleVal'),
  deviceScaleRange: document.getElementById('deviceScaleRange'),
  deviceScaleVal: document.getElementById('deviceScaleVal'),
  deviceTiltRange: document.getElementById('deviceTiltRange'),
  deviceTiltVal: document.getElementById('deviceTiltVal'),
  radiusRange: document.getElementById('radiusRange'),
  radiusVal: document.getElementById('radiusVal'),
  shadowRange: document.getElementById('shadowRange'),
  shadowVal: document.getElementById('shadowVal'),
  offsetXRange: document.getElementById('offsetXRange'),
  offsetYRange: document.getElementById('offsetYRange'),
  resetNudgeBtn: document.getElementById('resetNudgeBtn'),

  addCalloutBtn: document.getElementById('addCalloutBtn'),
  calloutsList: document.getElementById('calloutsList'),
  redactionsList: document.getElementById('redactionsList'),
  exportScaleChips: document.getElementById('exportScaleChips'),
  exportSingleBtn: document.getElementById('exportSingleBtn'),
  exportDeckZipBtn: document.getElementById('exportDeckZipBtn'),
  bundleCheckList: document.getElementById('bundleCheckList'),
  exportBundleZipBtn: document.getElementById('exportBundleZipBtn'),

  proModal: document.getElementById('proModal'),
  closeProModalBtn: document.getElementById('closeProModalBtn'),
  checkoutLinkBtn: document.getElementById('checkoutLinkBtn'),
  licenseKeyInput: document.getElementById('licenseKeyInput'),
  activateKeyBtn: document.getElementById('activateKeyBtn'),
  fillDemoKeyBtn: document.getElementById('fillDemoKeyBtn'),
  licenseMsg: document.getElementById('licenseMsg'),
  proUnlockedState: document.getElementById('proUnlockedState'),
  proPurchaseState: document.getElementById('proPurchaseState'),
  activeLicenseMeta: document.getElementById('activeLicenseMeta'),
  deactivateLicenseBtn: document.getElementById('deactivateLicenseBtn'),
  toast: document.getElementById('toast'),
};

function clone(obj) {
  return JSON.parse(JSON.stringify(obj));
}

function showToast(msg) {
  els.toast.textContent = msg;
  els.toast.classList.add('visible');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => els.toast.classList.remove('visible'), 2600);
}

function getCurrentSlide() {
  return state.slides[state.activeSlideIndex] || state.slides[0];
}

function getCurrentPlatform() {
  return PLATFORM_PRESETS.find((p) => p.id === state.platformId) || PLATFORM_PRESETS[0];
}

function persistDeck() {
  try {
    localStorage.setItem(
      STORAGE_DECK_KEY,
      JSON.stringify({
        platformId: state.platformId,
        slides: state.slides,
        activeSlideIndex: state.activeSlideIndex,
      })
    );
  } catch {
    // ignore quota errors if user loaded very large local images
  }
}

function loadInitialDeck() {
  const params = new URLSearchParams(window.location.search);
  const requestedTemplate = params.get('template');
  if (requestedTemplate) {
    const tpl = STARTER_TEMPLATES.find((t) => t.id === requestedTemplate);
    if (tpl) {
      state.platformId = tpl.platformId;
      state.slides = clone(tpl.slides);
      state.activeSlideIndex = 0;
      return;
    }
  }

  try {
    const raw = localStorage.getItem(STORAGE_DECK_KEY);
    if (raw) {
      const saved = JSON.parse(raw);
      if (saved && Array.isArray(saved.slides) && saved.slides.length) {
        state.platformId = saved.platformId || 'ph-gallery';
        state.slides = saved.slides;
        state.activeSlideIndex = Math.min(saved.activeSlideIndex || 0, saved.slides.length - 1);
        return;
      }
    }
  } catch {
    // fall back to starter template
  }

  const starter = STARTER_TEMPLATES[0];
  state.platformId = starter.platformId;
  state.slides = clone(starter.slides);
  state.activeSlideIndex = 0;
}

async function getLoadedImage(dataUrl) {
  if (!dataUrl) return null;
  if (imageCache.has(dataUrl)) return imageCache.get(dataUrl);
  try {
    const img = await loadImageElement(dataUrl);
    imageCache.set(dataUrl, img);
    return img;
  } catch {
    return null;
  }
}

function updateProUI() {
  const unlocked = isProUnlocked();
  const lic = getSavedLicense();

  if (unlocked) {
    els.proStatusBtn.textContent = '★ Pro Active';
    els.proStatusBtn.classList.add('is-unlocked');
    els.statusRight.textContent = 'Lifetime Pro active · Watermark-free · 2x Retina & ZIP enabled';
    els.proUnlockedState.style.display = 'block';
    els.proPurchaseState.style.display = 'none';
    els.activeLicenseMeta.textContent = `${lic.plan || 'Lifetime Pro'} · Key ${lic.key}`;
  } else {
    els.proStatusBtn.textContent = `Unlock Pro · ${APP_CONFIG.priceDisplay}`;
    els.proStatusBtn.classList.remove('is-unlocked');
    els.statusRight.textContent = `Free preview · Upgrade (${APP_CONFIG.priceDisplay} once) for no watermark, 2x Retina & ZIP`;
    els.proUnlockedState.style.display = 'none';
    els.proPurchaseState.style.display = 'flex';
  }

  els.checkoutLinkBtn.href = APP_CONFIG.checkoutUrl || '#';
  els.fillDemoKeyBtn.style.display = APP_CONFIG.allowDemoKey ? 'inline-flex' : 'none';
}

function openProModal(hintMessage = '') {
  updateProUI();
  els.licenseMsg.textContent = hintMessage;
  els.licenseMsg.className = 'license-msg';
  els.proModal.classList.add('open');
  els.proModal.setAttribute('aria-hidden', 'false');
}

function closeProModal() {
  els.proModal.classList.remove('open');
  els.proModal.setAttribute('aria-hidden', 'true');
}

function setBlurMode(enabled) {
  state.blurDrawMode = enabled;
  els.canvasWrapper.classList.toggle('blur-mode', enabled);
  els.blurModeBtn.classList.toggle('active', enabled);
  els.toggleBlurFromPanelBtn.classList.toggle('active', enabled);
  els.stageModeHint.textContent = enabled
    ? 'Click & drag over screenshot to blur'
    : 'Drag callouts on canvas';
}

async function renderMainStage() {
  const slide = getCurrentSlide();
  const platform = getCurrentPlatform();
  const img = await getLoadedImage(slide.imageDataUrl);

  els.stageDimsBadge.textContent = `${platform.width} × ${platform.height} px`;

  lastGeometry = renderSlideToCanvas(els.studioCanvas, slide, {
    platform,
    loadedImage: img,
    pixelScale: 1,
    showWatermark: !isProUnlocked(),
  });
}

async function renderThumbnails() {
  const platform = getCurrentPlatform();
  els.slideCount.textContent = String(state.slides.length);
  els.slidesList.innerHTML = '';

  for (let i = 0; i < state.slides.length; i++) {
    const slide = state.slides[i];
    const card = document.createElement('div');
    card.className = `slide-thumb-card ${i === state.activeSlideIndex ? 'active' : ''}`;
    card.dataset.index = String(i);

    const thumbCanvas = document.createElement('canvas');
    thumbCanvas.className = 'slide-thumb-canvas';
    const img = await getLoadedImage(slide.imageDataUrl);
    renderSlideToCanvas(thumbCanvas, slide, {
      platform,
      loadedImage: img,
      pixelScale: Math.min(0.24, 240 / Math.max(platform.width, platform.height)),
      showWatermark: false,
    });

    const meta = document.createElement('div');
    meta.className = 'slide-thumb-meta';

    const label = document.createElement('span');
    label.className = 'slide-thumb-label';
    label.textContent = `${String(i + 1).padStart(2, '0')} · ${slide.headline || 'Untitled'}`;

    const actions = document.createElement('div');
    actions.className = 'slide-thumb-actions';

    const dupBtn = document.createElement('button');
    dupBtn.className = 'icon-mini-btn';
    dupBtn.title = 'Duplicate slide';
    dupBtn.textContent = '⧉';
    dupBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      duplicateSlide(i);
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'icon-mini-btn';
    delBtn.title = 'Delete slide';
    delBtn.textContent = '✕';
    delBtn.disabled = state.slides.length <= 1;
    delBtn.addEventListener('click', (e) => {
      e.stopPropagation();
      deleteSlide(i);
    });

    actions.append(dupBtn, delBtn);
    meta.append(label, actions);
    card.append(thumbCanvas, meta);

    card.addEventListener('click', () => {
      state.activeSlideIndex = i;
      syncInspectorFromSlide();
      renderAll();
    });

    els.slidesList.appendChild(card);
  }
}

function updateHistoryButtons() {
  if (els.undoBtn) els.undoBtn.disabled = historyIndex <= 0;
  if (els.redoBtn) els.redoBtn.disabled = historyIndex >= historyStack.length - 1;
}

function recordHistory(immediate = false) {
  if (isRestoringHistory) return;
  const push = () => {
    const snap = JSON.stringify({
      platformId: state.platformId,
      slides: state.slides,
      activeSlideIndex: state.activeSlideIndex,
    });
    if (historyIndex >= 0 && historyStack[historyIndex] === snap) return;
    historyStack.splice(historyIndex + 1);
    historyStack.push(snap);
    if (historyStack.length > 35) historyStack.shift();
    historyIndex = historyStack.length - 1;
    updateHistoryButtons();
  };
  clearTimeout(historyDebounceTimer);
  if (immediate) push();
  else historyDebounceTimer = setTimeout(push, 280);
}

function applyHistorySnapshot(index) {
  if (index < 0 || index >= historyStack.length) return;
  isRestoringHistory = true;
  historyIndex = index;
  const data = JSON.parse(historyStack[historyIndex]);
  state.platformId = data.platformId;
  state.slides = data.slides;
  state.activeSlideIndex = Math.min(data.activeSlideIndex || 0, data.slides.length - 1);
  syncInspectorFromSlide();
  updateHistoryButtons();
  renderAll().finally(() => {
    isRestoringHistory = false;
  });
}

async function renderAll() {
  persistDeck();
  recordHistory(false);
  await renderMainStage();
  await renderThumbnails();
}

function syncInspectorFromSlide() {
  const s = getCurrentSlide();
  els.platformSelect.value = state.platformId;
  els.eyebrowInput.value = s.eyebrow || '';
  els.headlineInput.value = s.headline || '';
  els.subtitleInput.value = s.subtitle || '';
  els.browserUrlInput.value = s.browserUrl || '';

  els.customColorA.value = s.customColorA || '#0f172a';
  els.customColorB.value = s.customColorB || '#0d9488';
  els.customAngleRange.value = String(s.customAngle ?? 135);
  els.angleVal.textContent = `${s.customAngle ?? 135}°`;
  els.customGradientControls.style.display = s.bgId === 'custom' ? 'flex' : 'none';

  els.grainToggle.checked = Boolean(s.grain);

  els.headlineScaleRange.value = String(s.headlineScale ?? 1);
  els.headlineScaleVal.textContent = `${Math.round((s.headlineScale ?? 1) * 100)}%`;

  els.deviceScaleRange.value = String(s.deviceScale ?? 1);
  els.deviceScaleVal.textContent = `${Math.round((s.deviceScale ?? 1) * 100)}%`;

  els.deviceTiltRange.value = String(s.deviceTilt ?? 0);
  els.deviceTiltVal.textContent = `${s.deviceTilt ?? 0}°`;

  els.radiusRange.value = String(s.borderRadius ?? 18);
  els.radiusVal.textContent = `${s.borderRadius ?? 18}px`;

  els.shadowRange.value = String(s.shadowStrength ?? 0.85);
  els.shadowVal.textContent = `${Math.round((s.shadowStrength ?? 0.85) * 100)}%`;

  if (els.offsetXRange) els.offsetXRange.value = String(s.deviceOffsetX ?? 0);
  if (els.offsetYRange) els.offsetYRange.value = String(s.deviceOffsetY ?? 0);

  // Highlight active chips & swatches
  els.layoutChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.layout === s.layout);
  });
  els.frameChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.frame === s.frame);
  });
  els.bgSwatches.querySelectorAll('.swatch-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.bg === s.bgId);
  });
  els.patternChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.pattern === (s.pattern || 'none'));
  });
  els.fontChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.font === (s.fontId || 'geometric'));
  });
  els.demoSceneChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.classList.toggle('active', !s.imageDataUrl && btn.dataset.scene === (s.demoScene || 'analytics'));
  });

  renderCalloutsInspector();
  renderRedactionsInspector();
}

function renderCalloutsInspector() {
  const s = getCurrentSlide();
  els.calloutsList.innerHTML = '';

  if (!s.callouts || !s.callouts.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:12px;color:#64748b;padding:8px 0;';
    empty.textContent = 'No badges on this slide yet.';
    els.calloutsList.appendChild(empty);
    return;
  }

  s.callouts.forEach((c, idx) => {
    const row = document.createElement('div');
    row.className = 'callout-item';

    const input = document.createElement('input');
    input.className = 'input';
    input.value = c.text;
    input.placeholder = 'e.g. ⚡ 100% Local';
    input.addEventListener('input', () => {
      c.text = input.value;
      renderAll();
    });

    const controls = document.createElement('div');
    controls.className = 'field-row';

    const styleBtn = document.createElement('button');
    styleBtn.className = 'btn btn-sm';
    styleBtn.textContent = c.style === 'accent' ? 'Style: Mint Accent' : 'Style: Glass Pill';
    styleBtn.addEventListener('click', () => {
      c.style = c.style === 'accent' ? 'glass' : 'accent';
      renderCalloutsInspector();
      renderAll();
    });

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-danger btn-sm';
    delBtn.textContent = 'Delete';
    delBtn.addEventListener('click', () => {
      s.callouts.splice(idx, 1);
      renderCalloutsInspector();
      renderAll();
    });

    controls.append(styleBtn, delBtn);
    row.append(input, controls);
    els.calloutsList.appendChild(row);
  });
}

function renderRedactionsInspector() {
  const s = getCurrentSlide();
  els.redactionsList.innerHTML = '';

  if (!s.redactions || !s.redactions.length) {
    const empty = document.createElement('div');
    empty.style.cssText = 'font-size:12px;color:#64748b;padding:8px 0;';
    empty.textContent = 'No privacy blur boxes yet. Click "Draw Blur Box" then drag over sensitive info.';
    els.redactionsList.appendChild(empty);
    return;
  }

  s.redactions.forEach((r, idx) => {
    const row = document.createElement('div');
    row.className = 'redact-item';
    const inner = document.createElement('div');
    inner.className = 'field-row';

    const label = document.createElement('span');
    label.style.fontWeight = '600';
    label.textContent = `Blur Region #${idx + 1}`;

    const delBtn = document.createElement('button');
    delBtn.className = 'btn btn-danger btn-sm';
    delBtn.textContent = 'Remove';
    delBtn.addEventListener('click', () => {
      s.redactions.splice(idx, 1);
      renderRedactionsInspector();
      renderAll();
    });

    inner.append(label, delBtn);
    row.appendChild(inner);
    els.redactionsList.appendChild(row);
  });
}

function duplicateSlide(index) {
  if (state.slides.length >= 6) {
    showToast('Maximum 6 slides per launch deck.');
    return;
  }
  const copy = clone(state.slides[index]);
  copy.id = `slide-${Date.now()}`;
  state.slides.splice(index + 1, 0, copy);
  state.activeSlideIndex = index + 1;
  syncInspectorFromSlide();
  renderAll();
  showToast('Slide duplicated');
}

function deleteSlide(index) {
  if (state.slides.length <= 1) return;
  state.slides.splice(index, 1);
  state.activeSlideIndex = Math.max(0, Math.min(state.activeSlideIndex, state.slides.length - 1));
  syncInspectorFromSlide();
  renderAll();
  showToast('Slide removed');
}

function addNewSlide() {
  if (state.slides.length >= 6) {
    showToast('Maximum 6 slides per launch deck.');
    return;
  }
  const base = clone(getCurrentSlide());
  base.id = `slide-${Date.now()}`;
  base.headline = 'Highlight your next standout feature.';
  base.subtitle = 'Keep every slide visually unified across your launch.';
  base.callouts = [];
  base.redactions = [];
  state.slides.push(base);
  state.activeSlideIndex = state.slides.length - 1;
  syncInspectorFromSlide();
  renderAll();
  showToast('Added new slide');
}

function applyImageFile(file) {
  if (!file || !file.type.startsWith('image/')) {
    showToast('Please choose a valid PNG, JPG, or WebP image.');
    return;
  }
  const reader = new FileReader();
  reader.onload = () => {
    const slide = getCurrentSlide();
    slide.imageDataUrl = reader.result;
    syncInspectorFromSlide();
    renderAll();
    showToast('Screenshot loaded locally');
  };
  reader.readAsDataURL(file);
}

function downloadBlob(blob, filename) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1500);
}

async function copyCurrentSlideToClipboard() {
  const pro = isProUnlocked();
  const scale = state.exportScale === 2 && pro ? 2 : 1;
  const slide = getCurrentSlide();
  const platform = getCurrentPlatform();

  try {
    if (!navigator.clipboard || typeof ClipboardItem === 'undefined') {
      throw new Error('Clipboard image API unavailable in this browser');
    }
    const bytes = await renderSlideToPngBytes(slide, {
      platform,
      pixelScale: scale,
      showWatermark: !pro,
    });
    const blob = new Blob([bytes], { type: 'image/png' });
    await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
    showToast('Copied PNG to clipboard! Ready to paste into X, Slack or Reddit.');
  } catch {
    showToast('Clipboard copy blocked by browser — downloading PNG instead.');
    await exportCurrentSlidePng();
  }
}

async function exportCurrentSlidePng() {
  const pro = isProUnlocked();
  const scale = state.exportScale === 2 && pro ? 2 : 1;
  const slide = getCurrentSlide();
  const platform = getCurrentPlatform();

  showToast(`Rendering ${platform.width * scale}×${platform.height * scale} PNG…`);
  const bytes = await renderSlideToPngBytes(slide, {
    platform,
    pixelScale: scale,
    showWatermark: !pro,
  });
  const blob = new Blob([bytes], { type: 'image/png' });
  const num = String(state.activeSlideIndex + 1).padStart(2, '0');
  downloadBlob(blob, `framemint-${num}-${platform.id}-${platform.width * scale}x${platform.height * scale}.png`);
  showToast(pro ? 'Exported clean PNG!' : 'Exported Free PNG (Upgrade for watermark-free 2x)');
}

async function exportFullDeckZip() {
  if (!isProUnlocked()) {
    openProModal('Full Deck ZIP export is a Lifetime Pro feature ($19 one-time).');
    return;
  }
  const platform = getCurrentPlatform();
  const scale = state.exportScale;
  showToast(`Packaging ${state.slides.length} slides into ZIP…`);

  const files = [];
  for (let i = 0; i < state.slides.length; i++) {
    const bytes = await renderSlideToPngBytes(state.slides[i], {
      platform,
      pixelScale: scale,
      showWatermark: false,
    });
    const num = String(i + 1).padStart(2, '0');
    files.push({
      name: `${platform.id}/${num}-slide-${platform.width * scale}x${platform.height * scale}.png`,
      data: bytes,
    });
  }

  const zipBlob = buildZipBlob(files);
  downloadBlob(zipBlob, `framemint-${platform.id}-deck.zip`);
  showToast(`Exported ${files.length} crisp PNGs in ZIP!`);
}

async function exportMultiPlatformBundleZip() {
  if (!isProUnlocked()) {
    openProModal('Multi-Platform Launch Bundle ZIP is a Lifetime Pro feature ($19 one-time).');
    return;
  }
  const chosenIds = Array.from(state.selectedBundlePlatforms);
  if (!chosenIds.length) {
    showToast('Select at least one platform in the bundle list.');
    return;
  }

  const scale = state.exportScale;
  const totalCount = chosenIds.length * state.slides.length;
  showToast(`Generating ${totalCount} multi-platform launch assets…`);

  const files = [];
  for (const pid of chosenIds) {
    const platform = PLATFORM_PRESETS.find((p) => p.id === pid);
    if (!platform) continue;
    for (let i = 0; i < state.slides.length; i++) {
      const bytes = await renderSlideToPngBytes(state.slides[i], {
        platform,
        pixelScale: scale,
        showWatermark: false,
      });
      const num = String(i + 1).padStart(2, '0');
      files.push({
        name: `${platform.id}/${num}-${platform.width * scale}x${platform.height * scale}.png`,
        data: bytes,
      });
    }
  }

  const zipBlob = buildZipBlob(files);
  downloadBlob(zipBlob, `framemint-launch-bundle-${chosenIds.length}-platforms.zip`);
  showToast(`Bundle ready! ${files.length} assets exported.`);
}

// Canvas coordinate conversion for interactive drag & privacy blur drawing
function clientToCanvasCoords(clientX, clientY) {
  const rect = els.studioCanvas.getBoundingClientRect();
  const scaleX = els.studioCanvas.width / Math.max(1, rect.width);
  const scaleY = els.studioCanvas.height / Math.max(1, rect.height);
  return {
    cx: (clientX - rect.left) * scaleX,
    cy: (clientY - rect.top) * scaleY,
    rx: clientX - rect.left,
    ry: clientY - rect.top,
    rect,
  };
}

function setupCanvasInteractions() {
  const canvas = els.studioCanvas;

  canvas.addEventListener('pointerdown', (e) => {
    if (!lastGeometry) return;
    const { cx, cy, rx, ry } = clientToCanvasCoords(e.clientX, e.clientY);

    if (state.blurDrawMode) {
      blurDragStart = { cx, cy, rx, ry };
      els.blurDraftRect.style.display = 'block';
      els.blurDraftRect.style.left = `${rx}px`;
      els.blurDraftRect.style.top = `${ry}px`;
      els.blurDraftRect.style.width = '0px';
      els.blurDraftRect.style.height = '0px';
      canvas.setPointerCapture(e.pointerId);
      return;
    }

    // Hit-test callouts
    const hit = (lastGeometry.calloutRects || []).find(
      (r) => cx >= r.x && cx <= r.x + r.w && cy >= r.y && cy <= r.y + r.h
    );
    if (hit) {
      dragCalloutId = hit.id;
      canvas.setPointerCapture(e.pointerId);
    }
  });

  canvas.addEventListener('pointermove', (e) => {
    if (!lastGeometry) return;
    const { cx, cy, rx, ry } = clientToCanvasCoords(e.clientX, e.clientY);

    if (blurDragStart) {
      const left = Math.min(blurDragStart.rx, rx);
      const top = Math.min(blurDragStart.ry, ry);
      const width = Math.abs(rx - blurDragStart.rx);
      const height = Math.abs(ry - blurDragStart.ry);
      els.blurDraftRect.style.left = `${left}px`;
      els.blurDraftRect.style.top = `${top}px`;
      els.blurDraftRect.style.width = `${width}px`;
      els.blurDraftRect.style.height = `${height}px`;
      return;
    }

    if (dragCalloutId) {
      const slide = getCurrentSlide();
      const target = (slide.callouts || []).find((c) => c.id === dragCalloutId);
      if (target) {
        target.x = Math.max(0.05, Math.min(0.95, cx / lastGeometry.width));
        target.y = Math.max(0.05, Math.min(0.95, cy / lastGeometry.height));
        renderMainStage();
      }
    }
  });

  canvas.addEventListener('pointerup', (e) => {
    if (blurDragStart && lastGeometry) {
      const { cx, cy } = clientToCanvasCoords(e.clientX, e.clientY);
      els.blurDraftRect.style.display = 'none';

      const x1 = Math.min(blurDragStart.cx, cx);
      const y1 = Math.min(blurDragStart.cy, cy);
      const x2 = Math.max(blurDragStart.cx, cx);
      const y2 = Math.max(blurDragStart.cy, cy);

      const sr = lastGeometry.screenRect;
      const clampedX1 = Math.max(sr.x, Math.min(sr.x + sr.w, x1));
      const clampedY1 = Math.max(sr.y, Math.min(sr.y + sr.h, y1));
      const clampedX2 = Math.max(sr.x, Math.min(sr.x + sr.w, x2));
      const clampedY2 = Math.max(sr.y, Math.min(sr.y + sr.h, y2));

      const slide = getCurrentSlide();
      slide.redactions = slide.redactions || [];

      if (clampedX2 - clampedX1 > 12 && clampedY2 - clampedY1 > 10) {
        if (!isProUnlocked() && slide.redactions.length >= 1) {
          openProModal('Free includes 1 privacy blur box per slide. Upgrade to Pro for unlimited blur boxes.');
        } else {
          slide.redactions.push({
            id: `r-${Date.now()}`,
            x: (clampedX1 - sr.x) / sr.w,
            y: (clampedY1 - sr.y) / sr.h,
            w: (clampedX2 - clampedX1) / sr.w,
            h: (clampedY2 - clampedY1) / sr.h,
          });
          renderRedactionsInspector();
          renderAll();
          showToast('Privacy blur applied');
        }
      }

      blurDragStart = null;
      setBlurMode(false);
    }

    if (dragCalloutId) {
      dragCalloutId = null;
      renderAll();
    }
  });
}

function buildStaticControls() {
  // Platform selector
  PLATFORM_PRESETS.forEach((p) => {
    const opt = document.createElement('option');
    opt.value = p.id;
    opt.textContent = `${p.shortName} (${p.width}×${p.height})${p.proOnly ? ' · Pro' : ''}`;
    els.platformSelect.appendChild(opt);
  });

  // Template selector
  STARTER_TEMPLATES.forEach((t) => {
    const opt = document.createElement('option');
    opt.value = t.id;
    opt.textContent = t.name;
    els.templateSelect.appendChild(opt);
  });

  // Layout chips
  LAYOUT_OPTIONS.forEach((l) => {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.layout = l.id;
    btn.textContent = l.name;
    btn.addEventListener('click', () => {
      getCurrentSlide().layout = l.id;
      syncInspectorFromSlide();
      renderAll();
    });
    els.layoutChips.appendChild(btn);
  });

  // Frame chips
  FRAME_OPTIONS.forEach((f) => {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.frame = f.id;
    btn.textContent = f.name;
    btn.addEventListener('click', () => {
      getCurrentSlide().frame = f.id;
      syncInspectorFromSlide();
      renderAll();
    });
    els.frameChips.appendChild(btn);
  });

  // Background swatches
  BACKGROUND_PRESETS.forEach((bg) => {
    const btn = document.createElement('button');
    btn.className = 'swatch-btn';
    btn.dataset.bg = bg.id;
    btn.title = bg.name;
    if (bg.id === 'custom') {
      btn.style.background = 'conic-gradient(#10b981, #0ea5e9, #f97316, #f43f5e, #10b981)';
    } else {
      btn.style.background = `linear-gradient(135deg, ${bg.stops[0]}, ${bg.stops[1]}, ${bg.stops[2]})`;
    }
    btn.addEventListener('click', () => {
      getCurrentSlide().bgId = bg.id;
      syncInspectorFromSlide();
      renderAll();
    });
    els.bgSwatches.appendChild(btn);
  });

  // Font chips
  FONT_OPTIONS.forEach((f) => {
    const btn = document.createElement('button');
    btn.className = 'chip-btn';
    btn.dataset.font = f.id;
    btn.textContent = f.name.split(' ')[1] || f.name;
    btn.addEventListener('click', () => {
      getCurrentSlide().fontId = f.id;
      syncInspectorFromSlide();
      renderAll();
    });
    els.fontChips.appendChild(btn);
  });

  // Multi-platform bundle checkboxes
  PLATFORM_PRESETS.forEach((p) => {
    const row = document.createElement('div');
    row.className = 'bundle-check-row';
    const label = document.createElement('label');
    const cb = document.createElement('input');
    cb.type = 'checkbox';
    cb.checked = state.selectedBundlePlatforms.has(p.id);
    cb.addEventListener('change', () => {
      if (cb.checked) state.selectedBundlePlatforms.add(p.id);
      else state.selectedBundlePlatforms.delete(p.id);
    });
    label.append(cb, document.createTextNode(p.shortName));
    const dims = document.createElement('span');
    dims.className = 'bundle-dims';
    dims.textContent = `${p.width}×${p.height}`;
    row.append(label, dims);
    els.bundleCheckList.appendChild(row);
  });
}

function wireEvents() {
  // Tabs
  document.querySelectorAll('.tab-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const target = btn.dataset.tab;
      document.querySelectorAll('.tab-btn').forEach((b) => b.classList.toggle('active', b === btn));
      document.querySelectorAll('.tab-pane').forEach((p) => {
        p.classList.toggle('active', p.dataset.pane === target);
      });
    });
  });

  // Platform change
  els.platformSelect.addEventListener('change', () => {
    const next = PLATFORM_PRESETS.find((p) => p.id === els.platformSelect.value);
    if (!next) return;
    if (next.proOnly && !isProUnlocked()) {
      els.platformSelect.value = state.platformId;
      openProModal(`${next.name} is a Pro preset. Upgrade once for $19 to unlock all presets.`);
      return;
    }
    state.platformId = next.id;
    renderAll();
  });

  // Starter template load
  els.templateSelect.addEventListener('change', () => {
    const tpl = STARTER_TEMPLATES.find((t) => t.id === els.templateSelect.value);
    if (!tpl) return;
    state.platformId = tpl.platformId;
    state.slides = clone(tpl.slides);
    state.activeSlideIndex = 0;
    els.templateSelect.value = '';
    syncInspectorFromSlide();
    renderAll();
    showToast(`Loaded "${tpl.name}"`);
  });

  // Slide management
  els.addSlideBtn.addEventListener('click', addNewSlide);
  els.syncThemeBtn.addEventListener('click', () => {
    const src = getCurrentSlide();
    state.slides.forEach((s) => {
      s.bgId = src.bgId;
      s.customColorA = src.customColorA;
      s.customColorB = src.customColorB;
      s.customAngle = src.customAngle;
      s.pattern = src.pattern;
      s.grain = src.grain;
      s.fontId = src.fontId;
      s.frame = src.frame;
    });
    renderAll();
    showToast('Theme synced across all slides');
  });

  // Content inputs
  els.eyebrowInput.addEventListener('input', () => {
    getCurrentSlide().eyebrow = els.eyebrowInput.value;
    renderAll();
  });
  els.headlineInput.addEventListener('input', () => {
    getCurrentSlide().headline = els.headlineInput.value;
    renderAll();
  });
  els.subtitleInput.addEventListener('input', () => {
    getCurrentSlide().subtitle = els.subtitleInput.value;
    renderAll();
  });
  els.browserUrlInput.addEventListener('input', () => {
    getCurrentSlide().browserUrl = els.browserUrlInput.value;
    renderAll();
  });

  // Demo scenes
  els.demoSceneChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const s = getCurrentSlide();
      s.imageDataUrl = null;
      s.demoScene = btn.dataset.scene;
      syncInspectorFromSlide();
      renderAll();
    });
  });

  // Custom gradient & pattern
  els.customColorA.addEventListener('input', () => {
    getCurrentSlide().customColorA = els.customColorA.value;
    renderAll();
  });
  els.customColorB.addEventListener('input', () => {
    getCurrentSlide().customColorB = els.customColorB.value;
    renderAll();
  });
  els.customAngleRange.addEventListener('input', () => {
    getCurrentSlide().customAngle = Number(els.customAngleRange.value);
    els.angleVal.textContent = `${els.customAngleRange.value}°`;
    renderAll();
  });
  els.patternChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      getCurrentSlide().pattern = btn.dataset.pattern;
      syncInspectorFromSlide();
      renderAll();
    });
  });
  els.grainToggle.addEventListener('change', () => {
    getCurrentSlide().grain = els.grainToggle.checked;
    renderAll();
  });

  // Sliders
  els.headlineScaleRange.addEventListener('input', () => {
    const v = Number(els.headlineScaleRange.value);
    getCurrentSlide().headlineScale = v;
    els.headlineScaleVal.textContent = `${Math.round(v * 100)}%`;
    renderAll();
  });
  els.deviceScaleRange.addEventListener('input', () => {
    const v = Number(els.deviceScaleRange.value);
    getCurrentSlide().deviceScale = v;
    els.deviceScaleVal.textContent = `${Math.round(v * 100)}%`;
    renderAll();
  });
  els.deviceTiltRange.addEventListener('input', () => {
    const v = Number(els.deviceTiltRange.value);
    getCurrentSlide().deviceTilt = v;
    els.deviceTiltVal.textContent = `${v}°`;
    renderAll();
  });
  els.radiusRange.addEventListener('input', () => {
    const v = Number(els.radiusRange.value);
    getCurrentSlide().borderRadius = v;
    els.radiusVal.textContent = `${v}px`;
    renderAll();
  });
  els.shadowRange.addEventListener('input', () => {
    const v = Number(els.shadowRange.value);
    getCurrentSlide().shadowStrength = v;
    els.shadowVal.textContent = `${Math.round(v * 100)}%`;
    renderAll();
  });
  els.offsetXRange?.addEventListener('input', () => {
    getCurrentSlide().deviceOffsetX = Number(els.offsetXRange.value);
    renderAll();
  });
  els.offsetYRange?.addEventListener('input', () => {
    getCurrentSlide().deviceOffsetY = Number(els.offsetYRange.value);
    renderAll();
  });
  els.resetNudgeBtn?.addEventListener('click', () => {
    const s = getCurrentSlide();
    s.deviceOffsetX = 0;
    s.deviceOffsetY = 0;
    syncInspectorFromSlide();
    renderAll();
  });

  // Undo / Redo & Keyboard Shortcuts
  els.undoBtn?.addEventListener('click', () => applyHistorySnapshot(historyIndex - 1));
  els.redoBtn?.addEventListener('click', () => applyHistorySnapshot(historyIndex + 1));
  window.addEventListener('keydown', (e) => {
    const targetTag = (e.target?.tagName || '').toLowerCase();
    const isTyping = targetTag === 'input' || targetTag === 'textarea';
    if ((e.ctrlKey || e.metaKey) && !isTyping) {
      const k = e.key.toLowerCase();
      if (k === 'z' && !e.shiftKey) {
        e.preventDefault();
        applyHistorySnapshot(historyIndex - 1);
      } else if ((k === 'z' && e.shiftKey) || k === 'y') {
        e.preventDefault();
        applyHistorySnapshot(historyIndex + 1);
      }
    }
  });

  // Callouts & Blur
  els.addCalloutBtn.addEventListener('click', () => {
    const s = getCurrentSlide();
    s.callouts = s.callouts || [];
    if (s.callouts.length >= 4) {
      showToast('Up to 4 badges per slide keeps designs crisp.');
      return;
    }
    s.callouts.push({
      id: `c-${Date.now()}`,
      text: '✦ New Feature',
      x: 0.68,
      y: 0.22 + s.callouts.length * 0.14,
      style: s.callouts.length % 2 === 0 ? 'accent' : 'glass',
    });
    renderCalloutsInspector();
    renderAll();
  });

  const toggleBlur = () => setBlurMode(!state.blurDrawMode);
  els.blurModeBtn.addEventListener('click', toggleBlur);
  els.toggleBlurFromPanelBtn.addEventListener('click', toggleBlur);

  // Image upload, drag/drop, clipboard paste
  const openUpload = () => els.imageFileInput.click();
  els.uploadImageBtn.addEventListener('click', openUpload);
  els.inspectorUploadBox.addEventListener('click', openUpload);
  els.imageFileInput.addEventListener('change', (e) => {
    if (e.target.files && e.target.files[0]) {
      applyImageFile(e.target.files[0]);
      els.imageFileInput.value = '';
    }
  });
  els.resetDemoBtn.addEventListener('click', () => {
    getCurrentSlide().imageDataUrl = null;
    syncInspectorFromSlide();
    renderAll();
    showToast('Switched back to built-in demo screenshot');
  });

  els.stageDropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    els.dropOverlay.classList.add('visible');
  });
  els.stageDropZone.addEventListener('dragleave', (e) => {
    if (!els.stageDropZone.contains(e.relatedTarget)) {
      els.dropOverlay.classList.remove('visible');
    }
  });
  els.stageDropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    els.dropOverlay.classList.remove('visible');
    const file = e.dataTransfer?.files?.[0];
    if (file) applyImageFile(file);
  });

  window.addEventListener('paste', (e) => {
    const items = e.clipboardData?.items || [];
    for (const item of items) {
      if (item.type.startsWith('image/')) {
        const file = item.getAsFile();
        if (file) {
          applyImageFile(file);
          break;
        }
      }
    }
  });

  // Save / Load JSON project
  els.saveProjectBtn.addEventListener('click', () => {
    if (!isProUnlocked()) {
      openProModal('Saving reusable .framemint.json project files is included in Lifetime Pro ($19).');
      return;
    }
    const payload = JSON.stringify(
      { version: 1, platformId: state.platformId, slides: state.slides },
      null,
      2
    );
    downloadBlob(new Blob([payload], { type: 'application/json' }), 'launch-deck.framemint.json');
    showToast('Project saved (.framemint.json)');
  });

  els.importProjectBtn.addEventListener('click', () => els.projectFileInput.click());
  els.projectFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      try {
        const data = JSON.parse(String(reader.result || '{}'));
        if (!Array.isArray(data.slides) || !data.slides.length) throw new Error('Invalid deck');
        state.platformId = data.platformId || 'ph-gallery';
        state.slides = data.slides;
        state.activeSlideIndex = 0;
        syncInspectorFromSlide();
        renderAll();
        showToast('Project deck loaded!');
      } catch {
        showToast('Could not read .framemint.json file.');
      }
    };
    reader.readAsText(file);
    els.projectFileInput.value = '';
  });

  // Export scale & buttons
  els.exportScaleChips.querySelectorAll('.chip-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      const nextScale = Number(btn.dataset.scale);
      if (nextScale === 2 && !isProUnlocked()) {
        openProModal('2x Retina crisp PNG export requires Lifetime Pro ($19 one-time).');
        return;
      }
      state.exportScale = nextScale;
      els.exportScaleChips.querySelectorAll('.chip-btn').forEach((b) => {
        b.classList.toggle('active', Number(b.dataset.scale) === state.exportScale);
      });
    });
  });

  els.copyClipboardBtn?.addEventListener('click', copyCurrentSlideToClipboard);
  els.quickExportPngBtn.addEventListener('click', exportCurrentSlidePng);
  els.exportSingleBtn.addEventListener('click', exportCurrentSlidePng);
  els.quickExportZipBtn.addEventListener('click', exportFullDeckZip);
  els.exportDeckZipBtn.addEventListener('click', exportFullDeckZip);
  els.exportBundleZipBtn.addEventListener('click', exportMultiPlatformBundleZip);

  // Pro Modal & License activation
  els.proStatusBtn.addEventListener('click', () => openProModal());
  els.checkoutLinkBtn.addEventListener('click', (e) => {
    e.preventDefault();
    startCheckout({
      buttonEl: els.checkoutLinkBtn,
      onStatus: (msg, type) => {
        els.licenseMsg.textContent = msg;
        els.licenseMsg.className = `license-msg ${type || ''}`;
      },
    });
  });
  els.closeProModalBtn.addEventListener('click', closeProModal);
  els.proModal.addEventListener('click', (e) => {
    if (e.target === els.proModal) closeProModal();
  });
  els.fillDemoKeyBtn.addEventListener('click', () => {
    els.licenseKeyInput.value = APP_CONFIG.demoLicenseKey;
  });
  els.activateKeyBtn.addEventListener('click', async () => {
    els.activateKeyBtn.disabled = true;
    els.activateKeyBtn.textContent = 'Checking…';
    const res = await verifyAndActivateLicense(els.licenseKeyInput.value);
    els.activateKeyBtn.disabled = false;
    els.activateKeyBtn.textContent = 'Activate';

    els.licenseMsg.textContent = res.message;
    els.licenseMsg.className = `license-msg ${res.ok ? 'success' : 'error'}`;
    if (res.ok) {
      updateProUI();
      renderMainStage();
      showToast('Lifetime Pro unlocked!');
    }
  });
  els.deactivateLicenseBtn.addEventListener('click', async () => {
    await clearSavedLicense();
    state.exportScale = 1;
    els.exportScaleChips.querySelectorAll('.chip-btn').forEach((b) => {
      b.classList.toggle('active', Number(b.dataset.scale) === state.exportScale);
    });
    updateProUI();
    renderMainStage();
    showToast('License removed from this browser');
  });
}

// Boot
buildStaticControls();
loadInitialDeck();
updateProUI();
syncInspectorFromSlide();
wireEvents();
setupCanvasInteractions();
recordHistory(true);
renderAll();
