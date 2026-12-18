// Smart hosted checkout launcher for Creem dynamic sessions & static Creem/Gumroad links
import { APP_CONFIG } from './config.js';

export async function startCheckout({ buttonEl, onStatus } = {}) {
  const originalText = buttonEl ? buttonEl.textContent : '';
  if (buttonEl) {
    buttonEl.disabled = true;
    buttonEl.textContent = 'Opening secure checkout…';
  }

  const restore = () => {
    if (buttonEl) {
      buttonEl.disabled = false;
      buttonEl.textContent = originalText;
    }
  };

  try {
    // 1. Try dynamic same-origin Cloudflare Pages Function (/api/checkout -> Creem API)
    const resp = await fetch(APP_CONFIG.checkoutApiUrl, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({}),
    });

    if (resp.ok) {
      const data = await resp.json().catch(() => ({}));
      if (data.ok && data.checkout_url) {
        window.location.href = data.checkout_url;
        return { ok: true, url: data.checkout_url };
      }
    }
  } catch {
    // Fall through to static checkoutUrl
  }

  // 2. Fallback to static payment link configured in js/config.js (Creem Payment Link or Gumroad)
  const staticUrl = (APP_CONFIG.checkoutUrl || '').trim();
  if (staticUrl && !staticUrl.includes('REPLACE_WITH')) {
    window.open(staticUrl, '_blank', 'noopener,noreferrer');
    restore();
    return { ok: true, url: staticUrl };
  }

  restore();
  const msg =
    'Checkout is in setup mode: connect your Creem (Alipay payout) or Gumroad account in Cloudflare Pages env vars or js/config.js. You can test Pro locally with the Preview Key.';
  if (typeof onStatus === 'function') {
    onStatus(msg, 'error');
  } else {
    alert(msg);
  }
  return { ok: false, notConfigured: true, message: msg };
}
