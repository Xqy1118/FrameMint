// Standalone Cloudflare Worker mirror (only needed if hosting frontend outside Cloudflare Pages, e.g. GitHub Pages)
// If deploying to Cloudflare Pages, /functions/api/checkout.js and /functions/api/license.js work automatically!

export default {
  async fetch(request, env) {
    const allowedOrigin = env.ALLOWED_ORIGIN || '*';
    const corsHeaders = {
      'Access-Control-Allow-Origin': allowedOrigin,
      'Access-Control-Allow-Methods': 'POST, OPTIONS',
      'Access-Control-Allow-Headers': 'Content-Type',
      'Content-Type': 'application/json',
    };

    if (request.method === 'OPTIONS') {
      return new Response(null, { status: 204, headers: corsHeaders });
    }

    if (request.method !== 'POST') {
      return new Response(JSON.stringify({ valid: false, error: 'Method not allowed' }), {
        status: 405,
        headers: corsHeaders,
      });
    }

    try {
      const body = await request.json().catch(() => ({}));
      const key = String(body.license_key || body.key || '').trim();
      const action = String(body.action || 'activate').toLowerCase();
      const instanceName = String(body.instance_name || 'FrameMint Web').slice(0, 80);
      const instanceId = String(body.instance_id || '').trim();

      if (!key) {
        return new Response(JSON.stringify({ valid: false, error: 'Missing license_key' }), {
          status: 400,
          headers: corsHeaders,
        });
      }

      if (env.CREEM_API_KEY) {
        const isTest = String(env.CREEM_API_KEY).startsWith('creem_test_');
        const apiBase = isTest ? 'https://test-api.creem.io/v1' : 'https://api.creem.io/v1';

        if (action === 'deactivate' && instanceId) {
          const resp = await fetch(`${apiBase}/licenses/deactivate`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json', 'x-api-key': env.CREEM_API_KEY },
            body: JSON.stringify({ key, instance_id: instanceId }),
          });
          return new Response(JSON.stringify({ ok: resp.ok, deactivated: resp.ok }), {
            status: 200,
            headers: corsHeaders,
          });
        }

        const resp = await fetch(`${apiBase}/licenses/activate`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json', 'x-api-key': env.CREEM_API_KEY },
          body: JSON.stringify({ key, instance_name: instanceName }),
        });
        const data = await resp.json().catch(() => ({}));
        const valid = Boolean(resp.ok && (data.status === 'active' || data.instance?.status === 'active'));
        return new Response(
          JSON.stringify({
            valid,
            provider: 'creem',
            plan: 'Lifetime Pro',
            instance_id: data.instance?.id || '',
            customer_email: data.customer?.email || '',
            error: valid ? undefined : data.message || data.error || 'Invalid Creem license key.',
          }),
          { status: valid ? 200 : 400, headers: corsHeaders }
        );
      }

      // Gumroad fallback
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
      const valid = Boolean(data.success && !data.purchase?.refunded && !data.purchase?.chargebacked);
      return new Response(
        JSON.stringify({
          valid,
          provider: 'gumroad',
          plan: 'Lifetime Pro',
          customer_email: data.purchase?.email || '',
          error: valid ? undefined : data.message || 'Invalid or refunded Gumroad license key.',
        }),
        { status: valid ? 200 : 400, headers: corsHeaders }
      );
    } catch (err) {
      return new Response(
        JSON.stringify({ valid: false, error: `Verification error: ${err?.message || 'unknown'}` }),
        { status: 500, headers: corsHeaders }
      );
    }
  },
};
