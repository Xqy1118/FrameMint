// Vercel Serverless Function: POST /api/license
// Secure server-side license activation, validation, and deactivation for Creem & Gumroad.
//
// Set in Vercel Dashboard -> Project Settings -> Environment Variables:
// - Creem (Recommended - Alipay payout supported):
//     CREEM_API_KEY = creem_xxx (or creem_test_xxx)
// - Gumroad:
//     GUMROAD_PRODUCT_ID = your_gumroad_product_id

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ valid: false, error: 'Method not allowed' });
  }

  try {
    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : (req.body || {});
    const key = String(body.license_key || body.key || '').trim();
    const action = String(body.action || 'activate').toLowerCase();
    const instanceName = String(body.instance_name || 'FrameMint Web').slice(0, 80);
    const instanceId = String(body.instance_id || '').trim();

    if (!key) {
      return res.status(400).json({ valid: false, error: 'Please enter a license key.' });
    }

    const creemApiKey = process.env.CREEM_API_KEY;
    const gumroadProductId = process.env.GUMROAD_PRODUCT_ID;
    const explicitProvider = String(process.env.PAYMENT_PROVIDER || '').toLowerCase();

    // Gumroad mode
    if (explicitProvider === 'gumroad' || (!creemApiKey && gumroadProductId)) {
      if (action === 'deactivate') {
        return res.status(200).json({ ok: true, deactivated: true });
      }
      const form = new URLSearchParams({
        product_id: gumroadProductId || '',
        license_key: key,
        increment_uses_count: action === 'activate' ? 'true' : 'false',
      });
      const resp = await fetch('https://api.gumroad.com/v2/licenses/verify', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: form.toString(),
      });
      const data = await resp.json().catch(() => ({}));
      const valid = Boolean(
        data.success && !data.purchase?.refunded && !data.purchase?.chargebacked
      );
      return res.status(valid ? 200 : 400).json({
        valid,
        provider: 'gumroad',
        plan: 'Lifetime Pro',
        customer_email: data.purchase?.email || '',
        error: valid ? undefined : data.message || 'Invalid or refunded Gumroad license key.',
      });
    }

    // Creem mode (Recommended)
    if (creemApiKey) {
      const isTest = String(creemApiKey).startsWith('creem_test_');
      const apiBase = isTest ? 'https://test-api.creem.io/v1' : 'https://api.creem.io/v1';

      if (action === 'deactivate') {
        if (!instanceId) {
          return res.status(200).json({ ok: true, deactivated: true });
        }
        const resp = await fetch(`${apiBase}/licenses/deactivate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': creemApiKey,
          },
          body: JSON.stringify({ key, instance_id: instanceId }),
        });
        return res.status(200).json({ ok: resp.ok, deactivated: resp.ok });
      }

      if (action === 'validate' && instanceId) {
        const resp = await fetch(`${apiBase}/licenses/validate`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': creemApiKey,
          },
          body: JSON.stringify({ key, instance_id: instanceId }),
        });
        const data = await resp.json().catch(() => ({}));
        const valid = Boolean(resp.ok && (data.status === 'active' || data.valid === true));
        return res.status(valid ? 200 : 400).json({
          valid,
          provider: 'creem',
          plan: 'Lifetime Pro',
          instance_id: data.instance?.id || instanceId,
          error: valid ? undefined : data.message || data.error || 'License key is not active.',
        });
      }

      // Activate
      const resp = await fetch(`${apiBase}/licenses/activate`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'x-api-key': creemApiKey,
        },
        body: JSON.stringify({ key, instance_name: instanceName }),
      });
      const data = await resp.json().catch(() => ({}));
      const active = Boolean(
        resp.ok && (data.status === 'active' || data.instance?.status === 'active')
      );

      if (!active) {
        return res.status(400).json({
          valid: false,
          provider: 'creem',
          error: data.message || data.error || 'Invalid or inactive Creem license key.',
        });
      }

      return res.status(200).json({
        valid: true,
        provider: 'creem',
        mode: isTest ? 'test' : 'live',
        plan: 'Lifetime Pro',
        instance_id: data.instance?.id || '',
        customer_email: data.customer?.email || '',
      });
    }

    return res.status(503).json({
      valid: false,
      notConfigured: true,
      error:
        'License backend is not configured yet. Add CREEM_API_KEY or GUMROAD_PRODUCT_ID in Vercel Environment Variables.',
    });
  } catch (err) {
    return res.status(500).json({
      valid: false,
      error: `Verification error: ${err?.message || 'unknown'}`,
    });
  }
};
