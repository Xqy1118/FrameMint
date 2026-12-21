// Cloudflare Pages Function: POST /api/license
// Secure server-side license activation, validation, and deactivation for Creem & Gumroad.
// API secrets stay safely on Cloudflare Edge and are never exposed in frontend code.
//
// Supported Cloudflare Pages Environment Variables:
// - Creem (Recommended for China mainland indie devs - Alipay payout supported):
//     CREEM_API_KEY = creem_xxx (or creem_test_xxx for sandbox testing)
//     CREEM_PRODUCT_ID = prod_xxx (optional; defaults to the live FrameMint
//       product below. Set it when using a test key, whose product ID differs.)
// - Gumroad:
//     GUMROAD_PRODUCT_ID = your_gumroad_product_id

const LIVE_FRAMEMINT_PRODUCT_ID = 'prod_1aIB2AMhhcSCyNSHvoEzfA';

function json(data, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'Content-Type': 'application/json',
      'Cache-Control': 'no-store',
    },
  });
}

function errorMessage(data, fallback) {
  const message = data && (data.message || data.error);
  if (Array.isArray(message)) return message.join('; ') || fallback;
  return message || fallback;
}

async function handleCreem(env, action, key, instanceName, instanceId) {
  const apiKey = env.CREEM_API_KEY;
  const isTest = String(apiKey).startsWith('creem_test_');
  const apiBase = isTest ? 'https://test-api.creem.io/v1' : 'https://api.creem.io/v1';
  // Creem finds keys for other products in the same store too, so every
  // answer must be checked against the FrameMint product ID.
  const expectedProductId =
    env.CREEM_PRODUCT_ID || (isTest ? '' : LIVE_FRAMEMINT_PRODUCT_ID);
  const productMatches = (data) =>
    !expectedProductId || data.product_id === expectedProductId;
  const wrongProduct = () =>
    json(
      {
        valid: false,
        provider: 'creem',
        error: 'This license key is not for FrameMint Lifetime Pro.',
      },
      400
    );

  const creemPost = async (path, payload) => {
    const resp = await fetch(`${apiBase}${path}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': apiKey,
      },
      body: JSON.stringify(payload),
    });
    const data = await resp.json().catch(() => ({}));
    return { resp, data };
  };

  if (action === 'deactivate') {
    if (!instanceId) {
      return json({ valid: false, deactivated: true });
    }
    const check = await creemPost('/licenses/validate', {
      key,
      instance_id: instanceId,
    });
    if (check.resp.ok && !productMatches(check.data)) {
      return wrongProduct();
    }
    const { resp, data } = await creemPost('/licenses/deactivate', {
      key,
      instance_id: instanceId,
    });
    return json({ ok: resp.ok, deactivated: resp.ok, raw: data });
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
    return json(
      {
        valid,
        provider: 'creem',
        plan: 'Lifetime Pro',
        instance_id: data.instance?.id || instanceId,
        error: valid ? undefined : errorMessage(data, 'License key is not active.'),
      },
      valid ? 200 : 400
    );
  }

  // Activate: confirm the key belongs to FrameMint before spending an
  // activation on it. A fresh key reports status "inactive" here.
  const check = await creemPost('/licenses/validate', { key });
  if (!check.resp.ok) {
    return json(
      {
        valid: false,
        provider: 'creem',
        error: errorMessage(check.data, 'Invalid or inactive Creem license key.'),
      },
      400
    );
  }
  if (!productMatches(check.data)) {
    return wrongProduct();
  }
  if (check.data.status !== 'active' && check.data.status !== 'inactive') {
    return json(
      {
        valid: false,
        provider: 'creem',
        error: 'Invalid or inactive Creem license key.',
      },
      400
    );
  }

  const { resp, data } = await creemPost('/licenses/activate', {
    key,
    instance_name: instanceName || 'FrameMint Web Browser',
  });
  const active = Boolean(
    resp.ok && (data.status === 'active' || data.instance?.status === 'active')
  );

  if (!active) {
    return json(
      {
        valid: false,
        provider: 'creem',
        error: errorMessage(data, 'Invalid or inactive Creem license key.'),
      },
      400
    );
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
