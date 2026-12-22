/**
 * Admin authentication helper for Dreamwed Stories.
 * Never embeds the plaintext admin password in the client bundle; verifies a
 * salted SHA-256 digest, uses expiring signed sessionStorage tokens, and enforces
 * brute-force lockout after consecutive failed attempts.
 */

const AUTH_SALT = "dw_stories_v2_salt_96";
const EXPECTED_PASS_HASH = "38782c3725f7a1579ad7397203aa46d985b50d24f1a3e74815f06cbe2849d5d4";

const SESSION_KEY = "dreamwed_admin_session_v2";
const LOCKOUT_KEY = "dreamwed_admin_lockout_v1";
const SESSION_DURATION_MS = 8 * 60 * 60 * 1000; // 8 hours
const MAX_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 60 * 1000; // 60 seconds

// Pure-JS SHA-256 fallback for contexts where window.crypto.subtle is unavailable (e.g. non-HTTPS)
function sha256Fallback(ascii) {
  const rightRotate = (value, amount) => (value >>> amount) | (value << (32 - amount));
  const mathPow = Math.pow;
  const maxWord = mathPow(2, 32);
  let result = "";
  const words = [];
  const bytes = new TextEncoder().encode(ascii);
  const asciiBitLength = bytes.length * 8;

  const hash = (sha256Fallback.h = sha256Fallback.h || []);
  const k = (sha256Fallback.k = sha256Fallback.k || []);
  let primeCounter = k.length;
  const isComposite = {};
  for (let candidate = 2; primeCounter < 64; candidate++) {
    if (!isComposite[candidate]) {
      for (let i = 0; i < 313; i += candidate) {
        isComposite[i] = candidate;
      }
      hash[primeCounter] = (mathPow(candidate, 0.5) * maxWord) | 0;
      k[primeCounter++] = (mathPow(candidate, 1 / 3) * maxWord) | 0;
    }
  }

  const padded = Array.from(bytes);
  padded.push(0x80);
  while ((padded.length % 64) - 56) padded.push(0);
  for (let i = 0; i < padded.length; i++) {
    words[i >> 2] |= padded[i] << (((3 - i) % 4) * 8);
  }
  words[words.length] = (asciiBitLength / maxWord) | 0;
  words[words.length] = asciiBitLength | 0;

  const h = hash.slice(0, 8);
  for (let j = 0; j < words.length; ) {
    const w = words.slice(j, (j += 16));
    const oldHash = h.slice(0);
    for (let i = 0; i < 64; i++) {
      const w15 = w[i - 15];
      const w2 = w[i - 2];
      const a = h[0];
      const e = h[4];
      const temp1 =
        h[7] +
        (rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25)) +
        ((e & h[5]) ^ (~e & h[6])) +
        k[i] +
        (w[i] =
          i < 16
            ? w[i]
            : (w[i - 16] +
                (rightRotate(w15, 7) ^ rightRotate(w15, 18) ^ (w15 >>> 3)) +
                w[i - 7] +
                (rightRotate(w2, 17) ^ rightRotate(w2, 19) ^ (w2 >>> 10))) |
              0);
      const temp2 =
        (rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22)) +
        ((a & h[1]) ^ (a & h[2]) ^ (h[1] & h[2]));

      h.unshift((temp1 + temp2) | 0);
      h.pop();
      h[4] = (h[4] + temp1) | 0;
    }
    for (let i = 0; i < 8; i++) {
      h[i] = (h[i] + oldHash[i]) | 0;
    }
  }
  for (let i = 0; i < 8; i++) {
    for (let j = 3; j + 1; j--) {
      const b = (h[i] >> (j * 8)) & 255;
      result += (b < 16 ? "0" : "") + b.toString(16);
    }
  }
  return result;
}

export async function sha256Hex(input) {
  if (typeof window !== "undefined" && window.crypto?.subtle) {
    const encoded = new TextEncoder().encode(input);
    const digest = await window.crypto.subtle.digest("SHA-256", encoded);
    return Array.from(new Uint8Array(digest))
      .map((b) => b.toString(16).padStart(2, "0"))
      .join("");
  }
  return sha256Fallback(input);
}

function constantTimeEqual(a, b) {
  if (typeof a !== "string" || typeof b !== "string" || a.length !== b.length) {
    return false;
  }
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export function getLockoutStatus() {
  try {
    const raw = localStorage.getItem(LOCKOUT_KEY);
    if (!raw) return { locked: false, remainingSeconds: 0, attempts: 0 };
    const data = JSON.parse(raw);
    const now = Date.now();
    if (data.lockedUntil && now < data.lockedUntil) {
      return {
        locked: true,
        remainingSeconds: Math.ceil((data.lockedUntil - now) / 1000),
        attempts: data.attempts || MAX_ATTEMPTS
      };
    }
    if (data.lockedUntil && now >= data.lockedUntil) {
      localStorage.removeItem(LOCKOUT_KEY);
      return { locked: false, remainingSeconds: 0, attempts: 0 };
    }
    return { locked: false, remainingSeconds: 0, attempts: data.attempts || 0 };
  } catch {
    return { locked: false, remainingSeconds: 0, attempts: 0 };
  }
}

function recordFailedAttempt() {
  try {
    const current = getLockoutStatus();
    const nextAttempts = (current.attempts || 0) + 1;
    const payload = { attempts: nextAttempts };
    if (nextAttempts >= MAX_ATTEMPTS) {
      payload.lockedUntil = Date.now() + LOCKOUT_DURATION_MS;
    }
    localStorage.setItem(LOCKOUT_KEY, JSON.stringify(payload));
    return getLockoutStatus();
  } catch {
    return { locked: false, remainingSeconds: 0, attempts: 1 };
  }
}

function clearLockout() {
  try {
    localStorage.removeItem(LOCKOUT_KEY);
  } catch {
    // ignore storage errors
  }
}

async function computeSessionSignature(nonce, expiresAt) {
  return sha256Hex(`${AUTH_SALT}:session:${nonce}:${expiresAt}:${EXPECTED_PASS_HASH}`);
}

export async function createAdminSession() {
  const nonce =
    typeof window !== "undefined" && window.crypto?.randomUUID
      ? window.crypto.randomUUID()
      : Math.random().toString(36).slice(2) + Date.now().toString(36);
  const expiresAt = Date.now() + SESSION_DURATION_MS;
  const sig = await computeSessionSignature(nonce, expiresAt);
  try {
    localStorage.removeItem("dreamwed_admin_auth"); // Purge legacy insecure key
    sessionStorage.setItem(SESSION_KEY, JSON.stringify({ nonce, expiresAt, sig }));
  } catch {
    // ignore storage errors
  }
}

export async function hasValidAdminSession() {
  try {
    localStorage.removeItem("dreamwed_admin_auth"); // Purge legacy bypass key
    const raw = sessionStorage.getItem(SESSION_KEY);
    if (!raw) return false;
    const { nonce, expiresAt, sig } = JSON.parse(raw);
    if (!nonce || !expiresAt || !sig || Date.now() > expiresAt) {
      sessionStorage.removeItem(SESSION_KEY);
      return false;
    }
    const expectedSig = await computeSessionSignature(nonce, expiresAt);
    return constantTimeEqual(sig, expectedSig);
  } catch {
    return false;
  }
}

export function clearAdminSession() {
  try {
    localStorage.removeItem("dreamwed_admin_auth");
    sessionStorage.removeItem(SESSION_KEY);
  } catch {
    // ignore storage errors
  }
}

/**
 * Verifies admin username and password against backend API (when running)
 * and cryptographic salted SHA-256 digest (for static/offline deployments).
 */
export async function verifyAdminCredentials(username, password, apiBase = "") {
  const lock = getLockoutStatus();
  if (lock.locked) {
    return {
      ok: false,
      locked: true,
      remainingSeconds: lock.remainingSeconds,
      error: `Too many failed attempts. Try again in ${lock.remainingSeconds}s.`
    };
  }

  const normalizedUser = String(username || "").trim().toLowerCase();
  const rawPass = String(password || "");

  // Optional backend check when API server is reachable
  if (apiBase) {
    try {
      const res = await fetch(`${apiBase}/api/admin/login`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ username: normalizedUser, password: rawPass })
      });
      if (res.ok) {
        const data = await res.json();
        if (data.success) {
          clearLockout();
          await createAdminSession();
          return { ok: true };
        }
      } else if (res.status === 401 || res.status === 429) {
        const errData = await res.json().catch(() => ({}));
        const nextLock = recordFailedAttempt();
        return {
          ok: false,
          locked: nextLock.locked,
          remainingSeconds: nextLock.remainingSeconds,
          error:
            errData.error ||
            (nextLock.locked
              ? `Too many failed attempts. Try again in ${nextLock.remainingSeconds}s.`
              : `Invalid credentials (${MAX_ATTEMPTS - nextLock.attempts} attempts remaining).`)
        };
      }
    } catch {
      // Static hosting or offline mode: fall through to client-side salted digest check
    }
  }

  const digest = await sha256Hex(`${AUTH_SALT}:${rawPass}`);
  if (normalizedUser === "admin" && constantTimeEqual(digest, EXPECTED_PASS_HASH)) {
    clearLockout();
    await createAdminSession();
    return { ok: true };
  }

  const nextLock = recordFailedAttempt();
  return {
    ok: false,
    locked: nextLock.locked,
    remainingSeconds: nextLock.remainingSeconds,
    error: nextLock.locked
      ? `Too many failed attempts. Try again in ${nextLock.remainingSeconds}s.`
      : `Invalid username or password (${MAX_ATTEMPTS - nextLock.attempts} attempts remaining).`
  };
}
