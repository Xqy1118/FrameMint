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

  // Static Creem payment link fallback (works immediately while /api/checkout upgrades to dynamic sessions once CREEM_API_KEY is set)
  checkoutUrl: 'https://www.creem.io/product/prod_1aIB2AMhhcSCyNSHvoEzfA',

  // Built-in same-origin Vercel / Cloudflare Pages Functions endpoints (zero CORS, API keys stay server-side)
  checkoutApiUrl: '/api/checkout',
  licenseApiUrl: '/api/license',

  // Optional: If hosting frontend outside Vercel/Cloudflare Pages, set your standalone Worker URL here:
  standaloneWorkerUrl: '',

  // Production security: preview key disabled so Pro requires a real Creem / Gumroad license key
  allowDemoKey: false,
  demoLicenseKey: '',

  supportEmail: '3281292160@qq.com',
  siteUrl: 'https://framemint.xiaqiyi77.club',
};
