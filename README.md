# FrameMint — Local-First Launch Screenshot & Mockup Studio

Turn raw app screenshots into store-ready **Product Hunt**, **App Store 6.9"**, **iPad 13"**, **Chrome Web Store**, **Google Play**, and **OpenGraph** launch decks in 60 seconds—100% locally in the browser with zero server costs.

## Highlights
- **Zero backend / \$0 hosting**: Pure ES Modules + HTML5 Canvas 2D + dependency-free RFC ZIP packager.
- **Multi-platform Launch Decks**: Design up to 6 cohesive slides and batch-export across multiple stores in one ZIP.
- **Built-in Privacy Blur**: Click and drag directly over API keys, tokens, or emails inside screenshots.
- **Commercial Checkout & Licensing**: Built-in Cloudflare Pages Functions (`/api/checkout`, `/api/license`) + post-payment `/success.html` activation supporting **Creem** (Alipay payout supported) and **Gumroad**.
- **SEO Ready**: Dedicated landing pages for Product Hunt, App Store, and Chrome Web Store specs + JSON-LD + `sitemap.xml`.

## Run Locally
```bash
node scripts/dev-server.mjs
```
Then open `http://127.0.0.1:4173/`.

## Deploy & Monetize
See [`docs/LAUNCH_PLAYBOOK.md`](docs/LAUNCH_PLAYBOOK.md) for the complete 3-minute Cloudflare Pages deployment guide, Lemon Squeezy / Gumroad setup, and ready-to-post launch copy.
