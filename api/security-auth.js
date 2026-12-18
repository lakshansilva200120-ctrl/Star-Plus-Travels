/**
 * Star Plus Travel & Tourism LLC — Dedicated Security Console Authentication API (/api/security-auth.js)
 *
 * Strictly authenticates `/admin-security.html` against Vercel environment variables:
 *   - process.env.SECURITY_ADMIN_USER
 *   - process.env.SECURITY_ADMIN_PASS
 *
 * POST /api/security-auth
 *   - Expects `{ username, password }`
 *   - Returns HTTP 500 `{ error: "Security credentials not configured in Vercel" }` if either env var is missing
 *   - Validates both username & password via `crypto.timingSafeEqual` (with safe Buffer byte-length pre-check)
 *   - Captures Vercel request IP, approximate city/country, lat/lng, and device details on successful sign-in
 *   - Returns a signed HMAC session token + latest 100 login session records
 *
 * GET /api/security-auth
 *   - Verifies `Authorization: Bearer <token>` signed by current SECURITY_ADMIN_USER / SECURITY_ADMIN_PASS
 *   - Returns the latest 100 recorded login sessions
 */

import crypto from 'node:crypto';

const SUPABASE_FALLBACK_URL = 'https://wzxeuqoaafnchgeaibzn.supabase.co';
const SUPABASE_FALLBACK_KEY = 'sb_publishable_E1oAdQukxCsZ97wXtq34-Q_UsiweL3W';
const VAULT_ROW_ID = '__ADMIN_LOGIN_LOGS_V1__';
const MAX_LOG_ENTRIES = 100;
const SESSION_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours

let memoryLogsCache = [];

/**
 * Constant-time UTF-8 string comparison using crypto.timingSafeEqual.
 * Always verifies Buffer byte lengths match first so timingSafeEqual never throws RangeError.
 */
function timingSafeStringEqual(input, expected) {
  if (typeof input !== 'string' || typeof expected !== 'string') {
    return false;
  }
  const bufA = Buffer.from(input, 'utf8');
  const bufB = Buffer.from(expected, 'utf8');
  if (bufA.length !== bufB.length) {
    return false;
  }
  return crypto.timingSafeEqual(bufA, bufB);
}

function deriveTokenSecret(configuredUser, configuredPass) {
  return crypto
    .createHash('sha256')
    .update(`starplus-security-session-v1::${configuredUser}::${configuredPass}`, 'utf8')
    .digest();
}

function createSecurityToken(configuredUser, configuredPass) {
  const exp = Date.now() + SESSION_TTL_MS;
  const userB64 = Buffer.from(configuredUser, 'utf8').toString('base64url');
  const payload = `${exp}.${userB64}`;
  const sig = crypto
    .createHmac('sha256', deriveTokenSecret(configuredUser, configuredPass))
    .update(payload, 'utf8')
    .digest('hex');
  return `spsec1.${payload}.${sig}`;
}

function verifySecurityToken(token, configuredUser, configuredPass) {
  if (!token || typeof token !== 'string' || !token.startsWith('spsec1.')) {
    return false;
  }
  const parts = token.split('.');
  if (parts.length !== 4) {
    return false;
  }
  const exp = Number(parts[1]);
  if (!Number.isFinite(exp) || Date.now() > exp) {
    return false;
  }
  const payload = `${parts[1]}.${parts[2]}`;
  const providedSig = parts[3];
  const expectedSig = crypto
    .createHmac('sha256', deriveTokenSecret(configuredUser, configuredPass))
    .update(payload, 'utf8')
    .digest('hex');
  return timingSafeStringEqual(providedSig, expectedSig);
}

function getVaultKey() {
  const secretSeed =
    process.env.ADMIN_SECURITY_VAULT_SECRET ||
    process.env.STARPLUS_ADMIN_PASSCODE ||
    'starplus@admin::starplus-operations-security-vault-v1';
  return crypto.createHash('sha256').update(String(secretSeed), 'utf8').digest();
}

function encryptLogsPayload(logs) {
  const key = getVaultKey();
  const iv = crypto.randomBytes(12);
  const cipher = crypto.createCipheriv('aes-256-gcm', key, iv);
  const plaintext = Buffer.from(JSON.stringify(logs), 'utf8');
  const encrypted = Buffer.concat([cipher.update(plaintext), cipher.final()]);
  const tag = cipher.getAuthTag();
  return `enc:v1:${iv.toString('base64')}:${tag.toString('base64')}:${encrypted.toString('base64')}`;
}

function decryptLogsPayload(raw) {
  if (!raw || typeof raw !== 'string' || !raw.startsWith('enc:v1:')) return [];
  try {
    const parts = raw.split(':');
    if (parts.length !== 5) return [];
    const iv = Buffer.from(parts[2], 'base64');
    const tag = Buffer.from(parts[3], 'base64');
    const ciphertext = Buffer.from(parts[4], 'base64');
    const decipher = crypto.createDecipheriv('aes-256-gcm', getVaultKey(), iv);
    decipher.setAuthTag(tag);
    const decrypted = Buffer.concat([decipher.update(ciphertext), decipher.final()]);
    const parsed = JSON.parse(decrypted.toString('utf8'));
    return Array.isArray(parsed) ? parsed : [];
  } catch (err) {
    console.warn('[api/security-auth] Vault decrypt failed:', err.message);
    return [];
  }
}

function safeDecodeHeader(val, fallback = 'Unknown') {
  if (!val || typeof val !== 'string') return fallback;
  const trimmed = val.trim();
  if (!trimmed) return fallback;
  try {
    return decodeURIComponent(trimmed.replace(/\+/g, ' ')).trim() || fallback;
  } catch {
    return trimmed || fallback;
  }
}

function extractClientIp(req) {
  const xff = req.headers['x-forwarded-for'];
  let rawIp = '';
  if (Array.isArray(xff) && xff.length > 0) {
    rawIp = String(xff[0]).split(',')[0].trim();
  } else if (typeof xff === 'string' && xff.trim()) {
    rawIp = xff.split(',')[0].trim();
  } else if (typeof req.headers['x-real-ip'] === 'string' && req.headers['x-real-ip'].trim()) {
    rawIp = req.headers['x-real-ip'].trim();
  } else if (req.socket && req.socket.remoteAddress) {
    rawIp = String(req.socket.remoteAddress).trim();
  }
  if (!rawIp) return 'Unknown';
  return rawIp.replace(/^::ffff:/i, '');
}

function parseCoordinate(raw, min, max, decimals = 6) {
  if (raw === undefined || raw === null || raw === '') return null;
  const num = Number.parseFloat(String(raw).trim());
  if (!Number.isFinite(num) || num < min || num > max) return null;
  return Number(num.toFixed(decimals));
}

function formatCountryDisplay(codeRaw) {
  const code = safeDecodeHeader(codeRaw, 'Unknown');
  if (!code || code === 'Unknown') return 'Unknown';
  const upper = code.toUpperCase();
  if (upper.length === 2 && typeof Intl !== 'undefined' && typeof Intl.DisplayNames === 'function') {
    try {
      const regionNames = new Intl.DisplayNames(['en'], { type: 'region' });
      const fullName = regionNames.of(upper);
      if (fullName && fullName !== upper) {
        return `${fullName} (${upper})`;
      }
    } catch {}
  }
  return upper;
}

function buildIpFallbackLocation(city, country) {
  const c = city && city !== 'Unknown' ? city : '';
  const co = country && country !== 'Unknown' ? country : '';
  if (c && co) return `${c}, ${co}`;
  if (c) return c;
  if (co) return co;
  return 'Unknown';
}

async function reverseGeocodeGpsArea(lat, lng, fallbackCity, fallbackCountryCode) {
  const controller = typeof AbortController !== 'undefined' ? new AbortController() : null;
  const timeoutId = controller ? setTimeout(() => controller.abort(), 3500) : null;

  try {
    const endpoint = `https://nominatim.openstreetmap.org/reverse?format=json&lat=${encodeURIComponent(lat)}&lon=${encodeURIComponent(lng)}&zoom=14&accept-language=en`;
    const res = await fetch(endpoint, {
      headers: {
        'User-Agent': 'StarPlusTravelAdmin/1.0',
        'Accept': 'application/json',
        'Accept-Language': 'en'
      },
      ...(controller ? { signal: controller.signal } : {})
    });

    if (!res.ok) return null;
    const data = await res.json();
    const addr = (data && typeof data.address === 'object' && data.address) ? data.address : {};

    const area = String(
      addr.suburb ||
      addr.neighbourhood ||
      addr.quarter ||
      addr.city_district ||
      addr.residential ||
      addr.borough ||
      addr.commercial ||
      ''
    ).trim();

    const city = String(
      addr.city ||
      addr.town ||
      addr.municipality ||
      addr.state_district ||
      addr.state ||
      (fallbackCity && fallbackCity !== 'Unknown' ? fallbackCity : '') ||
      ''
    ).trim();

    const countryIso = String(
      addr.country_code ||
      (fallbackCountryCode && fallbackCountryCode.length === 2 ? fallbackCountryCode : '') ||
      ''
    ).trim().toUpperCase();

    const parts = [];
    if (area) parts.push(area);
    if (city && (!area || area.toLowerCase() !== city.toLowerCase())) {
      parts.push(city);
    }
    if (countryIso) {
      parts.push(countryIso);
    } else if (addr.country) {
      parts.push(String(addr.country).trim());
    }

    if (parts.length > 0) {
      return {
        location: parts.join(', '),
        areaOrCity: area && city && area.toLowerCase() !== city.toLowerCase()
          ? `${area}, ${city}`
          : (area || city || fallbackCity || 'Unknown'),
        countryDisplay: countryIso ? formatCountryDisplay(countryIso) : ''
      };
    }
  } catch (err) {
    console.warn('[api/security-auth] Nominatim reverse geocode fallback:', err.message);
  } finally {
    if (timeoutId) clearTimeout(timeoutId);
  }
  return null;
}

function parseUserAgentLabel(uaString) {
  const ua = String(uaString || '').trim();
  if (!ua) return 'Unknown Browser / Device';

  let browser = 'Web Browser';
  let match = null;

  if ((match = ua.match(/EdgA?\/([\d.]+)/))) {
    browser = `Edge ${match[1].split('.')[0]}`;
  } else if ((match = ua.match(/OPR\/([\d.]+)/)) || (match = ua.match(/Opera\/([\d.]+)/))) {
    browser = `Opera ${match[1].split('.')[0]}`;
  } else if ((match = ua.match(/SamsungBrowser\/([\d.]+)/))) {
    browser = `Samsung Internet ${match[1].split('.')[0]}`;
  } else if ((match = ua.match(/CriOS\/([\d.]+)/))) {
    browser = `Chrome ${match[1].split('.')[0]}`;
  } else if ((match = ua.match(/FxiOS\/([\d.]+)/))) {
    browser = `Firefox ${match[1].split('.')[0]}`;
  } else if ((match = ua.match(/Chrome\/([\d.]+)/)) && !/Chromium/i.test(ua)) {
    browser = `Chrome ${match[1].split('.')[0]}`;
  } else if ((match = ua.match(/Firefox\/([\d.]+)/))) {
    browser = `Firefox ${match[1].split('.')[0]}`;
  } else if ((match = ua.match(/Version\/([\d.]+).*Safari/))) {
    browser = `Safari ${match[1].split('.')[0]}`;
  } else if (/Safari/i.test(ua)) {
    browser = 'Safari';
  }

  let os = 'Unknown OS';
  if (/iPhone/i.test(ua)) {
    const iosMatch = ua.match(/OS (\d+)[._](\d+)?/);
    os = iosMatch ? `iPhone (iOS ${iosMatch[1]})` : 'iPhone (iOS)';
  } else if (/iPad/i.test(ua)) {
    const ipadMatch = ua.match(/OS (\d+)[._](\d+)?/);
    os = ipadMatch ? `iPad (iPadOS ${ipadMatch[1]})` : 'iPadOS';
  } else if (/Android/i.test(ua)) {
    const andMatch = ua.match(/Android ([\d.]+)/);
    os = andMatch ? `Android ${andMatch[1].split('.')[0]}` : 'Android';
  } else if (/Windows NT 10\.0/i.test(ua)) {
    os = 'Windows 10/11';
  } else if (/Windows NT/i.test(ua)) {
    os = 'Windows';
  } else if (/Mac OS X/i.test(ua)) {
    os = 'macOS';
  } else if (/CrOS/i.test(ua)) {
    os = 'ChromeOS';
  } else if (/Linux/i.test(ua)) {
    os = 'Linux';
  }

  return `${browser} • ${os}`;
}

function getSupabaseConfig() {
  const url = (process.env.SUPABASE_URL || process.env.VITE_SUPABASE_URL || SUPABASE_FALLBACK_URL).replace(/\/+$/, '');
  const key =
    process.env.SUPABASE_SERVICE_ROLE_KEY ||
    process.env.SUPABASE_KEY ||
    process.env.SUPABASE_ANON_KEY ||
    SUPABASE_FALLBACK_KEY;
  return { url, key };
}

function sanitizeDeviceId(raw) {
  if (!raw || typeof raw !== 'string') return 'Unknown';
  const cleaned = raw.trim().toUpperCase();
  return /^DEV-[0-9A-Z]{4,12}$/.test(cleaned) ? cleaned : 'Unknown';
}

function sanitizeScreenResolution(raw) {
  if (!raw || typeof raw !== 'string') return '';
  const cleaned = raw.trim().toLowerCase();
  return /^\d{2,5}x\d{2,5}$/.test(cleaned) ? cleaned : '';
}

function normalizeRowToSession(row) {
  if (!row || typeof row !== 'object') return null;
  const createdTs = String(row.timestamp || row.created_at || new Date().toISOString());
  const city = String(row.city || 'Unknown');
  const country = String(row.country || 'Unknown');
  const location = String(row.location || '').trim() || buildIpFallbackLocation(city, country);
  return {
    id: String(row.id || `sess_${Date.now()}`),
    adminUser: String(row.adminUser || row.admin_user || row.username || 'Security Admin'),
    ip: String(row.ip || 'Unknown'),
    city,
    country,
    location,
    lat: typeof row.lat === 'number' && Number.isFinite(row.lat) ? row.lat : null,
    lng: typeof row.lng === 'number' && Number.isFinite(row.lng) ? row.lng : null,
    userAgent: String(row.userAgent || row.user_agent || ''),
    device: String(row.device || row.device_label || parseUserAgentLabel(row.userAgent || row.user_agent || '')),
    deviceId: sanitizeDeviceId(row.deviceId || row.device_id || ''),
    screen: sanitizeScreenResolution(row.screen || row.screen_resolution || ''),
    locationSource: (row.locationSource === 'gps' || row.location_source === 'gps') ? 'gps' : 'ip',
    isActive: row.isActive === true || row.is_active === true,
    lastSeen: String(row.lastSeen || row.last_seen || createdTs),
    timestamp: createdTs
  };
}

async function fetchStoredSessions() {
  const { url, key } = getSupabaseConfig();
  const headers = {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Accept': 'application/json'
  };

  // 1. Check dedicated admin_login_logs table first
  try {
    const tableRes = await fetch(
      `${url}/rest/v1/admin_login_logs?select=*&order=created_at.desc&limit=${MAX_LOG_ENTRIES}`,
      { headers }
    );
    if (tableRes.ok) {
      const rows = await tableRes.json();
      if (Array.isArray(rows)) {
        const normalized = rows.map(normalizeRowToSession).filter(Boolean);
        memoryLogsCache = normalized;
        return normalized;
      }
    }
  } catch (err) {
    console.warn('[api/security-auth] admin_login_logs query skipped:', err.message);
  }

  // 2. Fallback to AES-256-GCM encrypted vault row in site_pricing
  try {
    const vaultRes = await fetch(
      `${url}/rest/v1/site_pricing?package_id=eq.${encodeURIComponent(VAULT_ROW_ID)}&select=promo_badge,updated_at`,
      { headers }
    );
    if (vaultRes.ok) {
      const rows = await vaultRes.json();
      if (Array.isArray(rows) && rows.length > 0 && rows[0].promo_badge) {
        const decrypted = decryptLogsPayload(rows[0].promo_badge)
          .map(normalizeRowToSession)
          .filter(Boolean)
          .slice(0, MAX_LOG_ENTRIES);
        memoryLogsCache = decrypted;
        return decrypted;
      }
    }
  } catch (err) {
    console.warn('[api/security-auth] Vault read failed:', err.message);
  }

  return memoryLogsCache.slice(0, MAX_LOG_ENTRIES);
}

async function appendAndFetchSessions(record) {
  const { url, key } = getSupabaseConfig();
  const headers = {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json; charset=utf-8',
    'Accept': 'application/json'
  };

  // 1. Try dedicated admin_login_logs table
  try {
    let insertRes = await fetch(`${url}/rest/v1/admin_login_logs`, {
      method: 'POST',
      headers: { ...headers, 'Prefer': 'return=minimal' },
      body: JSON.stringify({
        id: record.id,
        admin_user: record.adminUser,
        ip: record.ip,
        city: record.city,
        country: record.country,
        location: record.location,
        lat: record.lat,
        lng: record.lng,
        user_agent: record.userAgent,
        device_label: record.device,
        device_id: record.deviceId,
        screen: record.screen,
        location_source: record.locationSource,
        is_active: record.isActive,
        last_seen: record.lastSeen,
        created_at: record.timestamp
      })
    });

    if (insertRes.status === 400) {
      insertRes = await fetch(`${url}/rest/v1/admin_login_logs`, {
        method: 'POST',
        headers: { ...headers, 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          id: record.id,
          admin_user: record.adminUser,
          ip: record.ip,
          city: record.city,
          country: record.country,
          lat: record.lat,
          lng: record.lng,
          user_agent: record.userAgent,
          device_label: record.device,
          created_at: record.timestamp
        })
      });
    }

    if (insertRes.ok) {
      try {
        const staleRes = await fetch(
          `${url}/rest/v1/admin_login_logs?select=id&order=created_at.desc&offset=${MAX_LOG_ENTRIES}`,
          { headers }
        );
        if (staleRes.ok) {
          const staleRows = await staleRes.json();
          if (Array.isArray(staleRows) && staleRows.length > 0) {
            const ids = staleRows.map((r) => `"${String(r.id).replace(/"/g, '')}"`).join(',');
            await fetch(`${url}/rest/v1/admin_login_logs?id=in.(${ids})`, {
              method: 'DELETE',
              headers
            });
          }
        }
      } catch {}
      return await fetchStoredSessions();
    }
  } catch (err) {
    console.warn('[api/security-auth] admin_login_logs insert skipped:', err.message);
  }

  // 2. Fallback to encrypted latest-100 list in site_pricing
  const existing = await fetchStoredSessions();
  const merged = [
    record,
    ...existing.filter((item) => item && item.id !== record.id)
  ].slice(0, MAX_LOG_ENTRIES);
  memoryLogsCache = merged;

  try {
    const encryptedVault = encryptLogsPayload(merged);
    await fetch(`${url}/rest/v1/site_pricing`, {
      method: 'POST',
      headers: {
        ...headers,
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        package_id: VAULT_ROW_ID,
        aed: 0,
        usd: 0,
        duration: 'system_vault',
        promo_badge: encryptedVault,
        is_available: false,
        updated_at: record.timestamp
      })
    });
  } catch (err) {
    console.warn('[api/security-auth] Vault upsert failed:', err.message);
  }

  return merged;
}

async function updateSecuritySessionActivity({ sessionId, deviceId, isActive }) {
  const { url, key } = getSupabaseConfig();
  const headers = {
    'apikey': key,
    'Authorization': `Bearer ${key}`,
    'Content-Type': 'application/json; charset=utf-8',
    'Accept': 'application/json'
  };
  const nowIso = new Date().toISOString();
  const cleanDevId = sanitizeDeviceId(deviceId || '');

  if (sessionId) {
    try {
      await fetch(`${url}/rest/v1/admin_login_logs?id=eq.${encodeURIComponent(sessionId)}`, {
        method: 'PATCH',
        headers: { ...headers, 'Prefer': 'return=minimal' },
        body: JSON.stringify({
          is_active: Boolean(isActive),
          last_seen: nowIso
        })
      });
    } catch {}
  }

  const existing = await fetchStoredSessions();
  if (!existing.length) return existing;

  let matched = false;
  const updated = existing.map((s) => {
    if (!s) return s;
    if (!matched && sessionId && s.id === sessionId) {
      matched = true;
      return {
        ...s,
        deviceId: s.deviceId && s.deviceId !== 'Unknown' ? s.deviceId : cleanDevId,
        isActive: Boolean(isActive),
        lastSeen: nowIso
      };
    }
    return s;
  });

  if (!matched) return existing;
  memoryLogsCache = updated;

  try {
    const encryptedVault = encryptLogsPayload(updated);
    await fetch(`${url}/rest/v1/site_pricing`, {
      method: 'POST',
      headers: {
        ...headers,
        'Prefer': 'resolution=merge-duplicates,return=minimal'
      },
      body: JSON.stringify({
        package_id: VAULT_ROW_ID,
        aed: 0,
        usd: 0,
        duration: 'system_vault',
        promo_badge: encryptedVault,
        is_available: false,
        updated_at: nowIso
      })
    });
  } catch (err) {
    console.warn('[api/security-auth] Heartbeat/logout vault update failed:', err.message);
  }

  return updated;
}

async function readJsonBody(req) {
  if (req.body && typeof req.body === 'object') {
    return req.body;
  }
  if (typeof req.body === 'string') {
    try {
      return JSON.parse(req.body);
    } catch {
      return {};
    }
  }
  try {
    const chunks = [];
    for await (const chunk of req) {
      chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk);
    }
    if (chunks.length === 0) return {};
    const raw = Buffer.concat(chunks).toString('utf8');
    return raw ? JSON.parse(raw) : {};
  } catch {
    return {};
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  res.setHeader('Access-Control-Allow-Headers', 'Content-Type, Authorization');
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store, max-age=0');

  if (req.method === 'OPTIONS') {
    return res.status(200).end();
  }

  const configuredUser = typeof process.env.SECURITY_ADMIN_USER === 'string'
    ? process.env.SECURITY_ADMIN_USER.trim()
    : '';
  const configuredPass = typeof process.env.SECURITY_ADMIN_PASS === 'string'
    ? process.env.SECURITY_ADMIN_PASS.trim()
    : '';

  if (!configuredUser || !configuredPass) {
    return res.status(500).json({
      error: 'Security credentials not configured in Vercel'
    });
  }

  // GET: Fetch latest 100 login sessions using signed security admin token
  if (req.method === 'GET') {
    const authHeader = req.headers['authorization'] || '';
    const token = authHeader.replace(/^Bearer\s+/i, '').trim();

    if (!verifySecurityToken(token, configuredUser, configuredPass)) {
      return res.status(401).json({
        error: 'Unauthorized: Valid security admin session required.'
      });
    }

    const sessions = await fetchStoredSessions();
    return res.status(200).json({
      success: true,
      count: sessions.length,
      sessions
    });
  }

  // POST: Authenticate strictly against SECURITY_ADMIN_USER & SECURITY_ADMIN_PASS (or heartbeat/logout active session)
  if (req.method === 'POST') {
    try {
      const body = await readJsonBody(req);
      const action = typeof body.action === 'string' ? body.action.trim() : 'login';

      if (action === 'heartbeat' || action === 'logout') {
        const authHeader = req.headers['authorization'] || '';
        const token = authHeader.replace(/^Bearer\s+/i, '').trim();
        if (!verifySecurityToken(token, configuredUser, configuredPass)) {
          return res.status(401).json({
            error: 'Unauthorized security session.'
          });
        }
        const targetSid = typeof body.sessionId === 'string' ? body.sessionId.trim() : '';
        const updatedSessions = await updateSecuritySessionActivity({
          sessionId: targetSid,
          deviceId: body.deviceId,
          isActive: action === 'heartbeat'
        });
        return res.status(200).json({
          success: true,
          active: action === 'heartbeat',
          sessions: updatedSessions
        });
      }

      const submittedUser = typeof body.username === 'string' ? body.username.trim() : '';
      const submittedPass = typeof body.password === 'string' ? body.password.trim() : '';

      if (!submittedUser || !submittedPass) {
        return res.status(400).json({
          error: 'Both username and password are required.'
        });
      }

      // Evaluate both comparisons without short-circuiting so timing reveals neither field
      const userValid = timingSafeStringEqual(submittedUser, configuredUser);
      const passValid = timingSafeStringEqual(submittedPass, configuredPass);

      if (!userValid || !passValid) {
        return res.status(401).json({
          error: 'Invalid username or password.'
        });
      }

      const ip = extractClientIp(req);
      const rawCountryHeader = safeDecodeHeader(req.headers['x-vercel-ip-country'], '');
      let city = safeDecodeHeader(req.headers['x-vercel-ip-city'], 'Unknown');
      let country = formatCountryDisplay(req.headers['x-vercel-ip-country']);

      const clientGpsLat = body.locationSource === 'gps' ? parseCoordinate(body.lat, -90, 90, 6) : null;
      const clientGpsLng = body.locationSource === 'gps' ? parseCoordinate(body.lng, -180, 180, 6) : null;
      const hasValidClientGps =
        clientGpsLat !== null &&
        clientGpsLng !== null &&
        !(clientGpsLat === 0 && clientGpsLng === 0);

      const lat = hasValidClientGps
        ? clientGpsLat
        : parseCoordinate(req.headers['x-vercel-ip-latitude'], -90, 90, 4);
      const lng = hasValidClientGps
        ? clientGpsLng
        : parseCoordinate(req.headers['x-vercel-ip-longitude'], -180, 180, 4);
      const locationSource = hasValidClientGps ? 'gps' : 'ip';

      let location = buildIpFallbackLocation(city, country);
      if (hasValidClientGps) {
        const geo = await reverseGeocodeGpsArea(lat, lng, city, rawCountryHeader);
        if (geo && geo.location) {
          location = geo.location;
          if (geo.areaOrCity) city = geo.areaOrCity;
          if (geo.countryDisplay) country = geo.countryDisplay;
        }
      }

      const userAgent = String(req.headers['user-agent'] || '').slice(0, 500);
      const device = parseUserAgentLabel(userAgent);
      const deviceId = sanitizeDeviceId(body.deviceId);
      const screen = sanitizeScreenResolution(body.screen);
      const timestamp = new Date().toISOString();
      const id = `sess_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;

      const sessionRecord = {
        id,
        adminUser: submittedUser,
        ip,
        city,
        country,
        location,
        lat,
        lng,
        locationSource,
        userAgent,
        device,
        deviceId,
        screen,
        isActive: true,
        lastSeen: timestamp,
        timestamp
      };

      const sessions = await appendAndFetchSessions(sessionRecord);
      const token = createSecurityToken(configuredUser, configuredPass);

      return res.status(200).json({
        success: true,
        authenticated: true,
        token,
        adminUser: submittedUser,
        session: sessionRecord,
        sessions
      });
    } catch (err) {
      console.error('[api/security-auth] Error:', err);
      return res.status(500).json({
        error: 'Internal server error verifying security credentials.'
      });
    }
  }

  return res.status(405).json({
    error: 'Method Not Allowed'
  });
}
