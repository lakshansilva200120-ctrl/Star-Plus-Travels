/**
 * Star Plus Travel & Tourism LLC — Executive Meeting Room Engine (js/meeting-room.js)
 * 100% Free, Unlimited-Minutes Jitsi Meet External IFrame Integration
 * Zero external API keys, zero accounts, deterministic HMAC-SHA256 + Base64URL invite tokens
 * and cross-device self-validating 6-digit access codes with automatic expiration.
 */

(function (root, factory) {
  if (typeof define === 'function' && define.amd) {
    define([], factory);
  } else if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.StarplusMeetingRoom = factory();
  }
})(typeof self !== 'undefined' ? self : this, function () {
  'use strict';

  const STORAGE_KEY = 'starplus_executive_meetings_v1';
  const REVOKED_KEY = 'starplus_revoked_meetings_v1';
  const PRODUCTION_CONTACT_URL = 'https://www.starplustraveluae.com/contact.html';
  const JITSI_DOMAIN = 'meet.jit.si';
  const JITSI_SCRIPT_SRC = 'https://meet.jit.si/external_api.js';

  // Deterministic signing key for self-validating client-side invite tokens & 6-digit codes
  const SIGNING_SECRET = 'StarPlusTravelUAE::ExecutiveConciergeRoom::v2::DubaiColombo2026';

  // 5-minute slot granularity for compact 6-digit cross-device PINs
  const SLOT_MS = 5 * 60 * 1000;
  const CATEGORIES = ['VIP Client', 'B2B Meeting', 'Staff Briefing'];
  const EXPIRED_MESSAGE = 'This meeting code or link has expired. Please request a new invite from Star Plus Travel.';

  // Coprime multiplier mod 1,000,000 for 6-digit code permutation
  const SCRAMBLE_MUL = 739391n;
  const SCRAMBLE_ADD = 184207n;
  const MOD_MILLION = 1000000n;

  function modInverse(a, m) {
    let [oldR, r] = [a, m];
    let [oldS, s] = [1n, 0n];
    while (r !== 0n) {
      const q = oldR / r;
      [oldR, r] = [r, oldR - q * r];
      [oldS, s] = [s, oldS - q * s];
    }
    return ((oldS % m) + m) % m;
  }

  const SCRAMBLE_INV = modInverse(SCRAMBLE_MUL, MOD_MILLION);

  // ---------------------------------------------------------------------------
  // Pure-JS SHA-256 & HMAC-SHA256 (synchronous, works in all browsers & HTTP/HTTPS)
  // ---------------------------------------------------------------------------
  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function utf8ToBytes(str) {
    if (typeof TextEncoder !== 'undefined') {
      return new TextEncoder().encode(str);
    }
    const out = [];
    for (let i = 0; i < str.length; i++) {
      let c = str.charCodeAt(i);
      if (c < 0x80) out.push(c);
      else if (c < 0x800) out.push(0xc0 | (c >> 6), 0x80 | (c & 0x3f));
      else out.push(0xe0 | (c >> 12), 0x80 | ((c >> 6) & 0x3f), 0x80 | (c & 0x3f));
    }
    return new Uint8Array(out);
  }

  function bytesToUtf8(bytes) {
    if (typeof TextDecoder !== 'undefined') {
      return new TextDecoder().decode(bytes);
    }
    let s = '';
    for (let i = 0; i < bytes.length; i++) s += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(s));
  }

  function rotr(n, x) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256Bytes(msgBytes) {
    const l = msgBytes.length;
    const bitLenHi = Math.floor((l * 8) / 0x100000000);
    const bitLenLo = (l * 8) >>> 0;
    const padLen = ((l + 9 + 63) & ~63);
    const buf = new Uint8Array(padLen);
    buf.set(msgBytes);
    buf[l] = 0x80;
    const view = new DataView(buf.buffer);
    view.setUint32(padLen - 8, bitLenHi, false);
    view.setUint32(padLen - 4, bitLenLo, false);

    let h0 = 0x6a09e667, h1 = 0xbb67ae85, h2 = 0x3c6ef372, h3 = 0xa54ff53a;
    let h4 = 0x510e527f, h5 = 0x9b05688c, h6 = 0x1f83d9ab, h7 = 0x5be0cd19;
    const w = new Uint32Array(64);

    for (let i = 0; i < padLen; i += 64) {
      for (let t = 0; t < 16; t++) w[t] = view.getUint32(i + t * 4, false);
      for (let t = 16; t < 64; t++) {
        const s0 = rotr(7, w[t - 15]) ^ rotr(18, w[t - 15]) ^ (w[t - 15] >>> 3);
        const s1 = rotr(17, w[t - 2]) ^ rotr(19, w[t - 2]) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) >>> 0;
      }

      let a = h0, b = h1, c = h2, d = h3, e = h4, f = h5, g = h6, h = h7;
      for (let t = 0; t < 64; t++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + SHA256_K[t] + w[t]) >>> 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) >>> 0;

        h = g; g = f; f = e; e = (d + temp1) >>> 0;
        d = c; c = b; b = a; a = (temp1 + temp2) >>> 0;
      }

      h0 = (h0 + a) >>> 0; h1 = (h1 + b) >>> 0; h2 = (h2 + c) >>> 0; h3 = (h3 + d) >>> 0;
      h4 = (h4 + e) >>> 0; h5 = (h5 + f) >>> 0; h6 = (h6 + g) >>> 0; h7 = (h7 + h) >>> 0;
    }

    const out = new Uint8Array(32);
    const outView = new DataView(out.buffer);
    [h0, h1, h2, h3, h4, h5, h6, h7].forEach((v, idx) => outView.setUint32(idx * 4, v, false));
    return out;
  }

  function hmacSha256Hex(secretStr, messageStr) {
    let keyBytes = utf8ToBytes(secretStr);
    if (keyBytes.length > 64) keyBytes = sha256Bytes(keyBytes);
    const oKeyPad = new Uint8Array(64);
    const iKeyPad = new Uint8Array(64);
    for (let i = 0; i < 64; i++) {
      const kb = i < keyBytes.length ? keyBytes[i] : 0;
      oKeyPad[i] = kb ^ 0x5c;
      iKeyPad[i] = kb ^ 0x36;
    }
    const msgBytes = utf8ToBytes(messageStr);
    const inner = new Uint8Array(64 + msgBytes.length);
    inner.set(iKeyPad);
    inner.set(msgBytes, 64);
    const innerHash = sha256Bytes(inner);

    const outer = new Uint8Array(64 + 32);
    outer.set(oKeyPad);
    outer.set(innerHash, 64);
    const digest = sha256Bytes(outer);
    return Array.from(digest).map(b => b.toString(16).padStart(2, '0')).join('');
  }

  // URL-safe Base64 encode/decode supporting full Unicode titles
  function base64UrlEncode(str) {
    const bytes = utf8ToBytes(str);
    let bin = '';
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    const b64 = typeof btoa === 'function' ? btoa(bin) : Buffer.from(bytes).toString('base64');
    return b64.replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
  }

  function base64UrlDecode(b64url) {
    let b64 = String(b64url).replace(/-/g, '+').replace(/_/g, '/');
    while (b64.length % 4 !== 0) b64 += '=';
    const bin = typeof atob === 'function' ? atob(b64) : Buffer.from(b64, 'base64').toString('binary');
    const bytes = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return bytesToUtf8(bytes);
  }

  function randomInt(maxExclusive) {
    if (typeof crypto !== 'undefined' && typeof crypto.getRandomValues === 'function') {
      const arr = new Uint32Array(1);
      crypto.getRandomValues(arr);
      return arr[0] % maxExclusive;
    }
    return Math.floor(Math.random() * maxExclusive);
  }

  // Constant-time string equality check
  function timingSafeEqualStr(a, b) {
    if (typeof a !== 'string' || typeof b !== 'string' || a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) {
      diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
    }
    return diff === 0;
  }

  // ---------------------------------------------------------------------------
  // Local Operations Hub Room Persistence
  // ---------------------------------------------------------------------------
  function getStoredRooms() {
    try {
      if (typeof localStorage === 'undefined') return [];
      const raw = localStorage.getItem(STORAGE_KEY);
      const list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (_) {
      return [];
    }
  }

  function saveStoredRooms(rooms) {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(rooms));
      }
    } catch (_) {}
  }

  function getRevokedSlugs() {
    try {
      if (typeof localStorage === 'undefined') return new Set();
      const raw = localStorage.getItem(REVOKED_KEY);
      const arr = raw ? JSON.parse(raw) : [];
      return new Set(Array.isArray(arr) ? arr : []);
    } catch (_) {
      return new Set();
    }
  }

  function revokeRoom(roomSlug) {
    const rooms = getStoredRooms().filter(r => r.roomSlug !== roomSlug);
    saveStoredRooms(rooms);
    try {
      if (typeof localStorage !== 'undefined') {
        const revoked = Array.from(getRevokedSlugs());
        if (!revoked.includes(roomSlug)) revoked.push(roomSlug);
        localStorage.setItem(REVOKED_KEY, JSON.stringify(revoked.slice(-100)));
      }
    } catch (_) {}
    return rooms;
  }

  function getActiveRooms() {
    const now = Date.now();
    const rooms = getStoredRooms().filter(r => r && r.exp > now);
    if (rooms.length !== getStoredRooms().length) {
      saveStoredRooms(rooms);
    }
    return rooms.sort((a, b) => b.createdAt - a.createdAt);
  }

  // ---------------------------------------------------------------------------
  // Generate Room & Self-Validating Token + 6-Digit Cross-Device Access Code
  // ---------------------------------------------------------------------------
  function deriveRoomSlug(expSlot, catIdx, nonce) {
    const hex = hmacSha256Hex(SIGNING_SECRET, `ROOM|${expSlot}|${catIdx}|${nonce}`);
    return `StarPlusTravelUAE-${hex.slice(0, 12).toUpperCase()}`;
  }

  function generateRoom(options = {}) {
    const cleanTitle = String(options.title || '').trim() || 'Executive Travel Consultation';
    const cleanCategory = CATEGORIES.includes(options.category) ? options.category : 'VIP Client';
    const catIdx = CATEGORIES.indexOf(cleanCategory);
    const mins = Math.max(1, Number(options.expiresInMinutes) || 60);

    const now = Date.now();
    const rawExp = now + mins * 60 * 1000;
    // Align to nearest 5-minute ceiling slot so both the 6-digit PIN and URL token share identical roomSlug & validity
    const expSlot = Math.ceil(rawExp / SLOT_MS);
    const exp = expSlot * SLOT_MS;

    const existingCodes = new Set(getActiveRooms().map(r => r.accessCode));
    let nonce = randomInt(16);
    let accessCode = '';
    for (let attempt = 0; attempt < 16; attempt++) {
      const candidateNonce = (nonce + attempt) % 16;
      const slotMod = expSlot % 512;
      const payload = slotMod * 48 + candidateNonce * 3 + catIdx; // 0..24575
      const macHex = hmacSha256Hex(SIGNING_SECRET, `PIN|${expSlot}|${catIdx}|${candidateNonce}`).slice(0, 8);
      const mac = parseInt(macHex, 16) % 40;
      const packed = payload * 40 + mac; // 0..983039
      const scrambled = Number((BigInt(packed) * SCRAMBLE_MUL + SCRAMBLE_ADD) % MOD_MILLION);
      const candidateCode = String(scrambled).padStart(6, '0');
      if (!existingCodes.has(candidateCode)) {
        nonce = candidateNonce;
        accessCode = candidateCode;
        break;
      }
      accessCode = candidateCode;
    }

    const roomSlug = deriveRoomSlug(expSlot, catIdx, nonce);

    // Compact HMAC-signed Base64URL token carrying full custom title, category, slug & exp
    const tokenPayloadObj = {
      s: roomSlug,
      t: cleanTitle,
      c: cleanCategory,
      e: exp,
      p: accessCode
    };
    const payloadB64 = base64UrlEncode(JSON.stringify(tokenPayloadObj));
    const sig = hmacSha256Hex(SIGNING_SECRET, payloadB64).slice(0, 16);
    const inviteToken = `${payloadB64}.${sig}`;
    const inviteUrl = `${PRODUCTION_CONTACT_URL}?invite=${encodeURIComponent(inviteToken)}`;

    const roomRecord = {
      id: roomSlug,
      roomSlug,
      title: cleanTitle,
      category: cleanCategory,
      createdAt: now,
      expiresInMinutes: mins,
      exp,
      accessCode,
      formattedCode: `${accessCode.slice(0, 3)}-${accessCode.slice(3)}`,
      inviteToken,
      inviteUrl
    };

    const current = getActiveRooms();
    current.unshift(roomRecord);
    saveStoredRooms(current);

    return roomRecord;
  }

  // ---------------------------------------------------------------------------
  // Validate Invite Token, Full Invite URL, or 6-Digit Access Code
  // ---------------------------------------------------------------------------
  function validateRoom(rawInput) {
    if (!rawInput || typeof rawInput !== 'string') {
      return { valid: false, reason: 'Please enter a valid 6-digit Meeting Code or Invite Token.' };
    }

    let trimmed = rawInput.trim();

    // Extract ?invite= or ?code= parameter if user pasted a full URL
    if (trimmed.includes('invite=') || trimmed.includes('code=')) {
      try {
        const qIndex = trimmed.indexOf('?');
        const params = new URLSearchParams(qIndex !== -1 ? trimmed.slice(qIndex) : trimmed);
        const extracted = params.get('invite') || params.get('code');
        if (extracted) trimmed = extracted.trim();
      } catch (_) {}
    }

    const revoked = getRevokedSlugs();

    // 1. Check HMAC-signed Base64URL Invite Token (<payloadB64>.<sig16>)
    if (trimmed.includes('.')) {
      const dotIdx = trimmed.lastIndexOf('.');
      const payloadB64 = trimmed.slice(0, dotIdx);
      const providedSig = trimmed.slice(dotIdx + 1).toLowerCase();

      if (!payloadB64 || providedSig.length !== 16) {
        return { valid: false, reason: EXPIRED_MESSAGE };
      }

      const expectedSig = hmacSha256Hex(SIGNING_SECRET, payloadB64).slice(0, 16);
      if (!timingSafeEqualStr(providedSig, expectedSig)) {
        return { valid: false, reason: EXPIRED_MESSAGE };
      }

      try {
        const decoded = JSON.parse(base64UrlDecode(payloadB64));
        if (!decoded || typeof decoded.s !== 'string' || !decoded.s.startsWith('StarPlusTravelUAE-') || typeof decoded.e !== 'number') {
          return { valid: false, reason: EXPIRED_MESSAGE };
        }
        if (revoked.has(decoded.s) || Date.now() >= decoded.e) {
          return { valid: false, expired: true, reason: EXPIRED_MESSAGE };
        }
        return {
          valid: true,
          roomSlug: decoded.s,
          title: decoded.t || 'Executive Travel Consultation',
          category: decoded.c || 'VIP Client',
          exp: decoded.e,
          accessCode: decoded.p || '',
          inviteToken: trimmed
        };
      } catch (_) {
        return { valid: false, reason: EXPIRED_MESSAGE };
      }
    }

    // 2. Check 6-Digit Access Code (works both locally with full title AND cross-device with zero DB!)
    const digitsOnly = trimmed.replace(/[\s-]+/g, '');
    if (/^\d{6}$/.test(digitsOnly)) {
      // Check local storage first in case same browser has custom title
      const storedMatch = getStoredRooms().find(r => r && r.accessCode === digitsOnly);
      if (storedMatch) {
        if (revoked.has(storedMatch.roomSlug) || Date.now() >= storedMatch.exp) {
          return { valid: false, expired: true, reason: EXPIRED_MESSAGE };
        }
        return {
          valid: true,
          roomSlug: storedMatch.roomSlug,
          title: storedMatch.title,
          category: storedMatch.category,
          exp: storedMatch.exp,
          accessCode: storedMatch.accessCode,
          inviteToken: storedMatch.inviteToken
        };
      }

      // Deterministic zero-DB cross-device 6-digit verification
      const codeNum = BigInt(parseInt(digitsOnly, 10));
      const diff = (codeNum - SCRAMBLE_ADD + MOD_MILLION) % MOD_MILLION;
      const packed = Number((diff * SCRAMBLE_INV) % MOD_MILLION);
      if (packed < 0 || packed >= 983040) {
        return { valid: false, reason: EXPIRED_MESSAGE };
      }

      const mac = packed % 40;
      const payload = Math.floor(packed / 40);
      const catIdx = payload % 3;
      const nonce = Math.floor(payload / 3) % 16;
      const slotMod = Math.floor(payload / 48);

      const nowSlot = Math.floor(Date.now() / SLOT_MS);
      // Reconstruct unique 512-slot cycle window around nowSlot (-210 slots = -17.5h past, +301 slots = +25h future)
      const backDist = ((nowSlot % 512) - slotMod + 512) % 512;
      let candidateSlot = nowSlot - backDist;
      if (backDist > 210) {
        candidateSlot += 512;
      }

      const expectedMacHex = hmacSha256Hex(SIGNING_SECRET, `PIN|${candidateSlot}|${catIdx}|${nonce}`).slice(0, 8);
      const expectedMac = parseInt(expectedMacHex, 16) % 40;
      if (mac !== expectedMac) {
        return { valid: false, reason: EXPIRED_MESSAGE };
      }

      const roomSlug = deriveRoomSlug(candidateSlot, catIdx, nonce);
      const exp = candidateSlot * SLOT_MS;
      if (revoked.has(roomSlug) || Date.now() >= exp) {
        return { valid: false, expired: true, reason: EXPIRED_MESSAGE };
      }

      const categoryName = CATEGORIES[catIdx] || 'VIP Client';
      return {
        valid: true,
        roomSlug,
        title: `Star Plus ${categoryName} Session`,
        category: categoryName,
        exp,
        accessCode: digitsOnly
      };
    }

    return { valid: false, reason: EXPIRED_MESSAGE };
  }

  // ---------------------------------------------------------------------------
  // Formatting & Jitsi External IFrame API Loader / Controller
  // ---------------------------------------------------------------------------
  function formatCountdown(msRemaining) {
    if (msRemaining <= 0) return 'Expired';
    const totalSeconds = Math.floor(msRemaining / 1000);
    const hrs = Math.floor(totalSeconds / 3600);
    const mins = Math.floor((totalSeconds % 3600) / 60);
    const secs = totalSeconds % 60;
    const pad = n => String(n).padStart(2, '0');
    if (hrs > 0) {
      return `${pad(hrs)}h ${pad(mins)}m ${pad(secs)}s`;
    }
    return `${pad(mins)}m ${pad(secs)}s`;
  }

  let jitsiScriptPromise = null;
  function loadJitsiExternalApi() {
    if (typeof window !== 'undefined' && typeof window.JitsiMeetExternalAPI === 'function') {
      return Promise.resolve(window.JitsiMeetExternalAPI);
    }
    if (jitsiScriptPromise) return jitsiScriptPromise;

    jitsiScriptPromise = new Promise((resolve, reject) => {
      const existing = document.querySelector(`script[src="${JITSI_SCRIPT_SRC}"]`);
      if (existing) {
        existing.addEventListener('load', () => resolve(window.JitsiMeetExternalAPI));
        existing.addEventListener('error', () => reject(new Error('Failed to load Jitsi Meet External API.')));
        return;
      }
      const script = document.createElement('script');
      script.src = JITSI_SCRIPT_SRC;
      script.async = true;
      script.onload = () => {
        if (typeof window.JitsiMeetExternalAPI === 'function') {
          resolve(window.JitsiMeetExternalAPI);
        } else {
          jitsiScriptPromise = null;
          reject(new Error('JitsiMeetExternalAPI unavailable after script load.'));
        }
      };
      script.onerror = () => {
        jitsiScriptPromise = null;
        reject(new Error('Unable to connect to Jitsi video server. Please check your internet connection.'));
      };
      document.head.appendChild(script);
    });

    return jitsiScriptPromise;
  }

  /**
   * Mounts a clean, zero-download Jitsi video room inside parentNode, locks body scroll,
   * skips Jitsi's secondary pre-join screen, and enforces automatic hangup at `room.exp`
   */
  async function mountJitsiSession(config) {
    const { parentNode, room, displayName, onCountdownTick, onSessionEnded, onExpired } = config;
    const JitsiAPI = await loadJitsiExternalApi();

    parentNode.innerHTML = '';

    if (typeof document !== 'undefined' && document.body) {
      document.body.style.overflow = 'hidden';
      document.documentElement.style.overflow = 'hidden';
    }

    const resolvedName = String(displayName || 'VIP Guest').trim() || 'VIP Guest';

    const api = new JitsiAPI(JITSI_DOMAIN, {
      roomName: room.roomSlug,
      width: '100%',
      height: '100%',
      parentNode,
      userInfo: {
        displayName: resolvedName
      },
      configOverwrite: {
        prejoinConfig: { enabled: false },
        prejoinPageEnabled: false,
        disableDeepLinking: true,
        startWithAudioMuted: false,
        startWithVideoMuted: false,
        enableWelcomePage: false,
        subject: room.title || 'Star Plus Executive Meeting'
      },
      interfaceConfigOverwrite: {
        SHOW_JITSI_WATERMARK: false,
        SHOW_WATERMARK_FOR_GUESTS: false,
        SHOW_BRAND_WATERMARK: false,
        MOBILE_APP_PROMO: false,
        TOOLBAR_BUTTONS: ['microphone', 'camera', 'desktop', 'chat', 'raisehand', 'tileview', 'fullscreen', 'hangup']
      }
    });

    // Guarantee full-width / full-height iframe inside flex mount container
    try {
      const iframeEl = typeof api.getIFrame === 'function' ? api.getIFrame() : parentNode.querySelector('iframe');
      if (iframeEl) {
        iframeEl.style.width = '100%';
        iframeEl.style.height = '100%';
        iframeEl.style.minHeight = '460px';
        iframeEl.style.border = '0';
        iframeEl.style.display = 'block';
      }
    } catch (_) {}

    // Inject luxury Star Plus Travel brand badge over top-left watermark corner if not already mounted on wrapper
    try {
      parentNode.style.position = 'relative';
      parentNode.style.overflow = 'hidden';
      const wrapperStage = parentNode.parentElement;
      const hasStaticBadge = wrapperStage && wrapperStage.querySelector('.sp-jitsi-brand-overlay');
      if (!hasStaticBadge && !parentNode.querySelector('.sp-jitsi-brand-overlay')) {
        const badge = document.createElement('div');
        badge.className = 'sp-jitsi-brand-overlay';
        badge.setAttribute('aria-hidden', 'true');
        badge.style.cssText = 'position:absolute;top:12px;left:14px;z-index:20;background:#0b1120;border:1px solid rgba(212,175,55,0.45);border-radius:10px;min-width:240px;min-height:52px;padding:8px 14px;display:flex;align-items:center;gap:12px;pointer-events:none;box-shadow:0 4px 16px rgba(0,0,0,0.65);user-select:none;';
        badge.innerHTML = `
          <img src="/assets/logo-white-text.png?v=2" alt="Star Plus Travel and Tourism LLC" style="height:32px;width:auto;object-fit:contain;flex-shrink:0;display:block;" onerror="this.onerror=null;this.src='/assets/logo.png';" />
          <span style="width:1px;height:28px;background:linear-gradient(180deg,rgba(212,175,55,0.12),rgba(212,175,55,0.55),rgba(212,175,55,0.12));flex-shrink:0;"></span>
          <div style="display:flex;align-items:center;gap:6px;line-height:1.25;">
            <span style="width:7px;height:7px;border-radius:9999px;background:#f59e0b;box-shadow:0 0 8px rgba(245,158,11,0.85);display:inline-block;flex-shrink:0;"></span>
            <span style="font-size:10.5px;font-weight:800;letter-spacing:0.07em;color:#f8fafc;text-transform:uppercase;">EXECUTIVE CONCIERGE <span style="color:#fbbf24;">&bull;</span> <span style="color:#cbd5e1;font-weight:700;">PRIVATE ENCRYPTED VIDEO SUITE</span></span>
          </div>
        `;
        parentNode.appendChild(badge);
      }
    } catch (_) {}

    let disposed = false;
    let timerId = null;

    function cleanup(reason) {
      if (disposed) return;
      disposed = true;
      if (timerId) {
        clearInterval(timerId);
        timerId = null;
      }
      if (typeof document !== 'undefined' && document.body) {
        document.body.style.overflow = '';
        document.documentElement.style.overflow = '';
      }
      try {
        api.dispose();
      } catch (_) {}
      parentNode.innerHTML = '';
      if (reason === 'expired' && typeof onExpired === 'function') {
        onExpired();
      } else if (typeof onSessionEnded === 'function') {
        onSessionEnded();
      }
    }

    api.addEventListener('readyToClose', () => cleanup('closed'));
    api.addEventListener('videoConferenceLeft', () => cleanup('left'));

    function tick() {
      if (disposed) return;
      const remaining = room.exp - Date.now();
      if (remaining <= 0) {
        try {
          api.executeCommand('hangup');
        } catch (_) {}
        cleanup('expired');
        return;
      }
      if (typeof onCountdownTick === 'function') {
        onCountdownTick(formatCountdown(remaining), remaining);
      }
    }

    tick();
    timerId = setInterval(tick, 1000);

    return {
      api,
      hangupAndClose: () => {
        try {
          api.executeCommand('hangup');
        } catch (_) {}
        cleanup('manual');
      }
    };
  }

  return {
    CATEGORIES,
    EXPIRED_MESSAGE,
    PRODUCTION_CONTACT_URL,
    generateRoom,
    validateRoom,
    getActiveRooms,
    revokeRoom,
    formatCountdown,
    loadJitsiExternalApi,
    mountJitsiSession
  };
});
