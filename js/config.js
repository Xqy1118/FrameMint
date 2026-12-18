// FrameMint Commercial Payment & License Configuration
//
// Recommended 2026 Setup for China Mainland Indie Developers:
//   Creem (https://creem.io) — No overseas company required, direct Alipay payout, 3.9% + $0.40 fee.
// Alternative:
//   Gumroad (https://gumroad.com) — No overseas company required, PayPal / Payoneer payout.
//
// When deployed on Cloudflare Pages, simply add your secrets in Cloudflare Dashboard:
//   CREEM_API_KEY       (e.g. creem_xxx or creem_test_xxx)
//   CREEM_PRODUCT_ID    (e.g. prod_xxx)
// The built-in /api/checkout and /api/license Cloudflare Pages Functions will work automatically!

export const APP_CONFIG = {
  brandName: 'FrameMint',
  tagline: 'Turn raw screenshots into store-ready launch decks in 60 seconds.',
  priceDisplay: '$19',
  priceLabel: 'One-time payment · Lifetime Pro',

  // Optional static fallback payment link (e.g. Creem Payment Link https://creem.io/payment/prod_xxx?theme=dark
  // or Gumroad https://yourname.gumroad.com/l/framemint). Leave empty if using dynamic /api/checkout via Creem API.
  checkoutUrl: '',

  // Built-in same-origin Cloudflare Pages Functions endpoints (zero CORS, API keys stay server-side)
  checkoutApiUrl: '/api/checkout',
  licenseApiUrl: '/api/license',

  // Optional: If hosting frontend outside Cloudflare Pages (e.g. GitHub Pages), set your standalone Worker URL here:
  standaloneWorkerUrl: '',

  // Set to false once you go live with real Creem / Gumroad payments.
  // While true, entering the preview key below unlocks Pro locally for testing.
  allowDemoKey: true,
  demoLicenseKey: 'FMINT-PRO-PREVIEW-2026',

  supportEmail: 'hello@framemint.app',
  siteUrl: 'https://framemint.xiaqiyi77.club',
};
