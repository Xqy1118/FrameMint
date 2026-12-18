// Commercial license activation, verification, and slot deactivation for Creem & Gumroad
import { APP_CONFIG } from './config.js';

const STORAGE_KEY = 'framemint_pro_license_v2';

export function getSavedLicense() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (parsed && parsed.valid && parsed.keyMasked) {
      return parsed;
    }
    return null;
  } catch {
    return null;
  }
}

export function isProUnlocked() {
  return Boolean(getSavedLicense());
}

function saveLicense(record) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(record));
  } catch {
    // ignore storage errors
  }
}

function maskKey(key) {
  if (key.length <= 10) return key;
  return `${key.slice(0, 5)}••••${key.slice(-4)}`;
}

function getLicenseEndpoint() {
  return APP_CONFIG.standaloneWorkerUrl || APP_CONFIG.licenseApiUrl || '/api/license';
}

export async function clearSavedLicense() {
  const existing = getSavedLicense();
  // Release Creem activation slot cleanly if this was a live Creem license
  if (existing && existing.provider === 'creem' && existing.rawKey && existing.instanceId) {
    try {
      await fetch(getLicenseEndpoint(), {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          action: 'deactivate',
          license_key: existing.rawKey,
          instance_id: existing.instanceId,
        }),
      });
    } catch {
      // Ignore network failure on local removal
    }
  }
  try {
    localStorage.removeItem(STORAGE_KEY);
  } catch {
    // ignore storage errors
  }
}

export async function verifyAndActivateLicense(rawKey) {
  const key = (rawKey || '').trim();
  if (!key) {
    return { ok: false, message: 'Please enter your license key.' };
  }

  // Local owner preview key (disable via allowDemoKey: false when going live)
  if (APP_CONFIG.allowDemoKey && key.toUpperCase() === APP_CONFIG.demoLicenseKey.toUpperCase()) {
    const record = {
      valid: true,
      key: maskKey(key.toUpperCase()),
      keyMasked: maskKey(key.toUpperCase()),
      plan: 'Lifetime Pro (Preview)',
      activatedAt: new Date().toISOString(),
      provider: 'preview',
    };
    saveLicense(record);
    return { ok: true, license: record, message: 'Pro unlocked in local preview mode.' };
  }

  try {
    const resp = await fetch(getLicenseEndpoint(), {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        action: 'activate',
        license_key: key,
        instance_name: `FrameMint Web (${navigator.platform || 'browser'})`,
      }),
    });

    const data = await resp.json().catch(() => ({}));
    if (!resp.ok || !data.valid) {
      return {
        ok: false,
        message:
          data.error ||
          'License key could not be verified. Please double-check the key from your receipt email.',
      };
    }

    const record = {
      valid: true,
      key: maskKey(key),
      keyMasked: maskKey(key),
      rawKey: key,
      instanceId: data.instance_id || '',
      plan: data.plan || 'Lifetime Pro',
      customerEmail: data.customer_email || '',
      activatedAt: new Date().toISOString(),
      provider: data.provider || 'creem',
    };
    saveLicense(record);
    return {
      ok: true,
      license: record,
      message: 'Lifetime Pro unlocked! Watermark removed & 2x ZIP export enabled.',
    };
  } catch (err) {
    return {
      ok: false,
      message: `Could not reach verification server (${err?.message || 'offline'}). Please check your connection.`,
    };
  }
}
