// Vercel Serverless Function: POST /api/license
// Secure server-side license activation, validation, and deactivation for Creem & Gumroad.
//
// Set in Vercel Dashboard -> Project Settings -> Environment Variables:
// - Creem (Recommended - Alipay payout supported):
//     CREEM_API_KEY = creem_xxx (or creem_test_xxx)
//     CREEM_PRODUCT_ID = prod_xxx (optional; defaults to the live FrameMint
//       product below. Set it when using a test key, whose product ID differs.)
// - Gumroad:
//     GUMROAD_PRODUCT_ID = your_gumroad_product_id

const LIVE_FRAMEMINT_PRODUCT_ID = 'prod_1aIB2AMhhcSCyNSHvoEzfA';

function errorMessage(data, fallback) {
  const message = data && (data.message || data.error);
  if (Array.isArray(message)) return message.join('; ') || fallback;
  return message || fallback;
}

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
      // Creem finds keys for other products in the same store too, so every
      // answer must be checked against the FrameMint product ID.
      const expectedProductId =
        process.env.CREEM_PRODUCT_ID || (isTest ? '' : LIVE_FRAMEMINT_PRODUCT_ID);
      const productMatches = (data) =>
        !expectedProductId || data.product_id === expectedProductId;
      const wrongProduct = () =>
        res.status(400).json({
          valid: false,
          provider: 'creem',
          error: 'This license key is not for FrameMint Lifetime Pro.',
        });

      const creemPost = async (path, payload) => {
        const resp = await fetch(`${apiBase}${path}`, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            'x-api-key': creemApiKey,
          },
          body: JSON.stringify(payload),
        });
        const data = await resp.json().catch(() => ({}));
        return { resp, data };
      };

      if (action === 'deactivate') {
        if (!instanceId) {
          return res.status(200).json({ ok: true, deactivated: true });
        }
        const check = await creemPost('/licenses/validate', {
          key,
          instance_id: instanceId,
        });
        if (check.resp.ok && !productMatches(check.data)) {
          return wrongProduct();
        }
        const { resp } = await creemPost('/licenses/deactivate', {
          key,
          instance_id: instanceId,
        });
        return res.status(200).json({ ok: resp.ok, deactivated: resp.ok });
      }

      if (action === 'validate') {
        const payload = instanceId ? { key, instance_id: instanceId } : { key };
        const { resp, data } = await creemPost('/licenses/validate', payload);
        if (resp.ok && !productMatches(data)) {
          return wrongProduct();
        }
        const valid = Boolean(
          resp.ok &&
            data.status === 'active' &&
            (!instanceId || data.instance?.status === 'active')
        );
        return res.status(valid ? 200 : 400).json({
          valid,
          provider: 'creem',
          plan: 'Lifetime Pro',
          instance_id: data.instance?.id || instanceId,
          error: valid
            ? undefined
            : errorMessage(data, 'License key is not active.'),
        });
      }

      // Activate: confirm the key belongs to FrameMint before spending an
      // activation on it. A fresh key reports status "inactive" here.
      const check = await creemPost('/licenses/validate', { key });
      if (!check.resp.ok) {
        return res.status(400).json({
          valid: false,
          provider: 'creem',
          error: errorMessage(check.data, 'Invalid or inactive Creem license key.'),
        });
      }
      if (!productMatches(check.data)) {
        return wrongProduct();
      }
      if (check.data.status !== 'active' && check.data.status !== 'inactive') {
        return res.status(400).json({
          valid: false,
          provider: 'creem',
          error: 'Invalid or inactive Creem license key.',
        });
      }

      const { resp, data } = await creemPost('/licenses/activate', {
        key,
        instance_name: instanceName,
      });
      const active = Boolean(
        resp.ok && (data.status === 'active' || data.instance?.status === 'active')
      );

      if (!active) {
        return res.status(400).json({
          valid: false,
          provider: 'creem',
          error: errorMessage(data, 'Invalid or inactive Creem license key.'),
        });
      }

      if (!productMatches(data)) {
        // Should not happen after the check above; undo the activation so a
        // foreign key does not lose a device slot.
        if (data.instance?.id) {
          await creemPost('/licenses/deactivate', {
            key,
            instance_id: data.instance.id,
          }).catch(() => {});
        }
        return wrongProduct();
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
