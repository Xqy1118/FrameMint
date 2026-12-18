import { APP_CONFIG } from './config.js';
import { startCheckout } from './checkout.js';
import { PLATFORM_PRESETS, STARTER_TEMPLATES } from './presets.js';
import { renderSlideToCanvas } from './renderer.js';

const canvas = document.getElementById('heroPreviewCanvas');
const platformPills = document.getElementById('heroPlatformPills');
const bgSwatches = document.getElementById('heroBgSwatches');
const checkoutBtn = document.getElementById('landingCheckoutBtn');
const priceEl = document.getElementById('landingPrice');
const supportMail = document.getElementById('supportMailLink');

if (checkoutBtn) {
  checkoutBtn.addEventListener('click', (e) => {
    e.preventDefault();
    startCheckout({ buttonEl: checkoutBtn });
  });
}
if (priceEl) priceEl.textContent = APP_CONFIG.priceDisplay;
if (supportMail) supportMail.href = `mailto:${APP_CONFIG.supportEmail}`;

const demoState = {
  platformId: 'ph-gallery',
  bgId: 'obsidian-mint',
};

function renderHeroDemo() {
  if (!canvas) return;
  const platform =
    PLATFORM_PRESETS.find((p) => p.id === demoState.platformId) || PLATFORM_PRESETS[0];
  const isMobile = platform.id === 'ios-69';
  const baseSlide = JSON.parse(
    JSON.stringify(
      isMobile ? STARTER_TEMPLATES[1].slides[0] : STARTER_TEMPLATES[0].slides[0]
    )
  );
  baseSlide.bgId = demoState.bgId;
  if (platform.id === 'cws-screenshot') {
    baseSlide.layout = 'center-hero';
    baseSlide.eyebrow = 'CHROME WEB STORE · 1280×800';
    baseSlide.headline = 'Ship store-ready extension graphics.';
  } else if (platform.id === 'og-social') {
    baseSlide.layout = 'split-left';
    baseSlide.eyebrow = 'OPENGRAPH & X LAUNCH CARD';
  }

  renderSlideToCanvas(canvas, baseSlide, {
    platform,
    pixelScale: isMobile ? 0.45 : 0.85,
    showWatermark: false,
  });
}

platformPills?.querySelectorAll('.demo-chip').forEach((btn) => {
  btn.addEventListener('click', () => {
    demoState.platformId = btn.dataset.platform;
    platformPills.querySelectorAll('.demo-chip').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    renderHeroDemo();
  });
});

bgSwatches?.querySelectorAll('.mini-swatch').forEach((btn) => {
  btn.addEventListener('click', () => {
    demoState.bgId = btn.dataset.bg;
    bgSwatches.querySelectorAll('.mini-swatch').forEach((b) => {
      b.classList.toggle('active', b === btn);
    });
    renderHeroDemo();
  });
});

renderHeroDemo();
