// Cloudflare Pages Function: POST /api/license
// Secure server-side license activation, validation, and deactivation for Creem & Gumroad.
// API secrets stay safely on Cloudflare Edge and are never exposed in frontend code.
//
// Supported Cloudflare Pages Environment Variables:
// - Creem (Recommended for China mainland indie devs - Alipay payout supported):
//     CREEM_API_KEY = creem_xxx (or creem_test_xxx for sandbox testing)
// - Gumroad:
//     GUMROAD_PRODUCT_ID = your_gumroad_product_id

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

async function handleCreem(env, action, key, instanceName, instanceId) {
  const apiKey = env.CREEM_API_KEY;
  const isTest = String(apiKey).startsWith('creem_test_');
  const apiBase = isTest ? 'https://test-api.creem.io/v1' : 'https://api.creem.io/v1';

  if (action === 'deactivate') {
    if (!instanceId) {
      return json({ valid: false, deactivated: true });
    }
    const resp = await fetch(`${apiBase}/licenses/deactivate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({ key, instance_id: instanceId }),
    });
    const data = await resp.json().catch(() => ({}));
    return json({ ok: resp.ok, deactivated: resp.ok, raw: data });
  }

  if (action === 'validate' && instanceId) {
    const resp = await fetch(`${apiBase}/licenses/validate`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify({ key, instance_id: instanceId }),
    });
    const data = await resp.json().catch(() => ({}));
    const valid = Boolean(resp.ok && (data.status === 'active' || data.valid === true));
    return json(
      {
        valid,
        provider: 'creem',
        plan: 'Lifetime Pro',
        instance_id: data.instance?.id || instanceId,
        error: valid ? undefined : data.message || data.error || 'License key is not active.',
      },
      valid ? 200 : 400
    );
  }

  // Default: activate a new browser instance
  const resp = await fetch(`${apiBase}/licenses/activate`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': apiKey,
    },
    body: JSON.stringify({
      key,
      instance_name: instanceName || 'FrameMint Web Browser',
    }),
  });
  const data = await resp.json().catch(() => ({}));
  const active = Boolean(resp.ok && (data.status === 'active' || data.instance?.status === 'active'));

  if (!active) {
    return json(
      {
        valid: false,
        provider: 'creem',
        error: data.message || data.error || 'Invalid or inactive Creem license key.',
      },
      400
    );
  }

  return json({
    valid: true,
    provider: 'creem',
    mode: isTest ? 'test' : 'live',
    plan: 'Lifetime Pro',
    instance_id: data.instance?.id || '',
    customer_email: data.customer?.email || '',
  });
}

async function handleGumroad(env, action, key) {
  if (action === 'deactivate') {
    return json({ ok: true, deactivated: true });
  }

  const form = new URLSearchParams({
    product_id: env.GUMROAD_PRODUCT_ID || '',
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
    data.success &&
    !data.purchase?.refunded &&
    !data.purchase?.chargebacked
  );

  return json(
    {
      valid,
      provider: 'gumroad',
      plan: 'Lifetime Pro',
      customer_email: data.purchase?.email || '',
      error: valid ? undefined : data.message || 'Invalid or refunded Gumroad license key.',
    },
    valid ? 200 : 400
  );
}

export async function onRequestPost(context) {
  const { request, env } = context;

  try {
    const body = await request.json().catch(() => ({}));
    const key = String(body.license_key || body.key || '').trim();
    const action = String(body.action || 'activate').toLowerCase();
    const instanceName = String(body.instance_name || 'FrameMint Web').slice(0, 80);
    const instanceId = String(body.instance_id || '').trim();

    if (!key) {
      return json({ valid: false, error: 'Please enter a license key.' }, 400);
    }

    const explicitProvider = String(env.PAYMENT_PROVIDER || '').toLowerCase();

    if (explicitProvider === 'gumroad' || (!env.CREEM_API_KEY && env.GUMROAD_PRODUCT_ID)) {
      return await handleGumroad(env, action, key);
    }

    if (env.CREEM_API_KEY) {
      return await handleCreem(env, action, key, instanceName, instanceId);
    }

    return json(
      {
        valid: false,
        notConfigured: true,
        error: 'License backend is not configured yet. Add CREEM_API_KEY or GUMROAD_PRODUCT_ID in Cloudflare Pages Environment Variables.',
      },
      503
    );
  } catch (err) {
    return json({ valid: false, error: `Verification error: ${err?.message || 'unknown'}` }, 500);
  }
}
