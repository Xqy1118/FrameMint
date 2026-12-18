// Cloudflare Pages Function: POST /api/checkout
// Dynamically creates a Creem hosted checkout session (with success_url -> /success.html)
// or returns a configured static payment link (Creem Payment Link / Gumroad URL).
//
// Required Cloudflare Pages Environment Variables:
// - Option 1 (Creem Dynamic Checkout - Recommended):
//     CREEM_API_KEY       = creem_xxx (or creem_test_xxx for sandbox testing)
//     CREEM_PRODUCT_ID    = prod_xxx
// - Option 2 (Static Payment Link - Creem or Gumroad):
//     CHECKOUT_URL        = https://creem.io/payment/prod_xxx?theme=dark  (or https://yourname.gumroad.com/l/framemint)

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const origin = new URL(request.url).origin;
    const body = await request.json().catch(() => ({}));
    const email = typeof body.email === 'string' ? body.email.trim() : '';

    // Mode 1: Dynamic Creem Checkout Session (best UX: redirects back to /success.html after payment)
    if (env.CREEM_API_KEY && env.CREEM_PRODUCT_ID) {
      const isTest = String(env.CREEM_API_KEY).startsWith('creem_test_');
      const apiBase = isTest ? 'https://test-api.creem.io/v1' : 'https://api.creem.io/v1';

      const payload = {
        product_id: env.CREEM_PRODUCT_ID,
        success_url: `${origin}/success.html`,
        metadata: {
          source: 'framemint-web',
        },
      };
      if (email) {
        payload.customer = { email };
      }

      const resp = await fetch(`${apiBase}/checkouts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': env.CREEM_API_KEY,
        },
        body: JSON.stringify(payload),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.checkout_url) {
        return json(
          {
            ok: false,
            error: data.message || data.error || 'Could not create Creem checkout session.',
          },
          502
        );
      }

      return json({
        ok: true,
        provider: 'creem',
        mode: isTest ? 'test' : 'live',
        checkout_url: data.checkout_url,
      });
    }

    // Mode 2: Static Payment Link (Creem Payment Link or Gumroad URL)
    if (env.CHECKOUT_URL) {
      return json({
        ok: true,
        provider: env.CHECKOUT_URL.includes('gumroad') ? 'gumroad' : 'creem-static',
        checkout_url: env.CHECKOUT_URL,
      });
    }

    return json(
      {
        ok: false,
        notConfigured: true,
        error: 'Payment checkout is not configured yet. Set CREEM_API_KEY + CREEM_PRODUCT_ID or CHECKOUT_URL in Cloudflare Pages Environment Variables.',
      },
      503
    );
  } catch (err) {
    return json({ ok: false, error: `Checkout error: ${err?.message || 'unknown'}` }, 500);
  }
}
