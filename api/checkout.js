// Vercel Serverless Function: POST /api/checkout
// Supports Creem dynamic checkout sessions (recommended) and static payment links (Creem / Gumroad).
//
// Set in Vercel Dashboard -> Project Settings -> Environment Variables:
// - Option 1 (Creem Dynamic Checkout - Recommended):
//     CREEM_API_KEY     = creem_xxx (or creem_test_xxx)
//     CREEM_PRODUCT_ID  = prod_xxx
// - Option 2 (Static Payment Link - Creem or Gumroad):
//     CHECKOUT_URL      = https://creem.io/payment/prod_xxx?theme=dark

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ ok: false, error: 'Method not allowed' });
  }

  try {
    const proto = req.headers['x-forwarded-proto'] || 'https';
    const host = req.headers['x-forwarded-host'] || req.headers.host || 'framemint.vercel.app';
    const origin = `${proto}://${host}`;

    const rawBody = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const email = typeof rawBody.email === 'string' ? rawBody.email.trim() : '';

    const creemApiKey = process.env.CREEM_API_KEY;
    const creemProductId = process.env.CREEM_PRODUCT_ID;

    if (creemApiKey && creemProductId) {
      const isTest = String(creemApiKey).startsWith('creem_test_');
      const apiBase = isTest ? 'https://test-api.creem.io/v1' : 'https://api.creem.io/v1';

      const payload = {
        product_id: creemProductId,
        success_url: `${origin}/success.html`,
        metadata: { source: 'framemint-vercel' },
      };
      if (email) {
        payload.customer = { email };
      }

      const resp = await fetch(`${apiBase}/checkouts`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': creemApiKey,
        },
        body: JSON.stringify(payload),
      });

      const data = await resp.json().catch(() => ({}));
      if (!resp.ok || !data.checkout_url) {
        return res.status(502).json({
          ok: false,
          error: data.message || data.error || 'Could not create Creem checkout session.',
        });
      }

      return res.status(200).json({
        ok: true,
        provider: 'creem',
        mode: isTest ? 'test' : 'live',
        checkout_url: data.checkout_url,
      });
    }

    if (process.env.CHECKOUT_URL) {
      return res.status(200).json({
        ok: true,
        provider: process.env.CHECKOUT_URL.includes('gumroad') ? 'gumroad' : 'creem-static',
        checkout_url: process.env.CHECKOUT_URL,
      });
    }

    return res.status(503).json({
      ok: false,
      notConfigured: true,
      error:
        'Payment checkout is not configured yet. Add CREEM_API_KEY + CREEM_PRODUCT_ID (or CHECKOUT_URL) in Vercel Environment Variables.',
    });
  } catch (err) {
    return res.status(500).json({
      ok: false,
      error: `Checkout error: ${err?.message || 'unknown'}`,
    });
  }
};
