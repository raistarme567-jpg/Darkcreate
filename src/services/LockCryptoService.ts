/**
 * Client-side WebCrypto Salted Password Hashing for App Lock & Profile Lock.
 * Never persists plaintext lock passwords to localStorage.
 */

function toHex(bytes: Uint8Array): string {
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}

function fromHex(hex: string): Uint8Array {
  const clean = hex.replace(/[^a-f0-9]/gi, '');
  const out = new Uint8Array(clean.length / 2);
  for (let i = 0; i < out.length; i++) {
    out[i] = parseInt(clean.slice(i * 2, i * 2 + 2), 16);
  }
  return out;
}

function timingSafeHexEqual(a: string, b: string): boolean {
  if (a.length !== b.length || a.length === 0) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

export async function hashLockPassword(password: string): Promise<string> {
  const saltBytes = crypto.getRandomValues(new Uint8Array(16));
  const saltHex = toHex(saltBytes);
  const encoder = new TextEncoder();

  if (typeof crypto !== 'undefined' && crypto.subtle) {
    const baseKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes,
        iterations: 100000,
        hash: 'SHA-256',
      },
      baseKey,
      256
    );
    return `pbkdf2$${saltHex}$${toHex(new Uint8Array(derived))}`;
  }

  // Fallback for non-secure test contexts without SubtleCrypto
  const data = encoder.encode(`${saltHex}:${password}`);
  let h1 = 0x811c9dc5;
  for (let i = 0; i < data.length; i++) {
    h1 ^= data[i];
    h1 = Math.imul(h1, 0x01000193);
  }
  return `fnv1a$${saltHex}$${(h1 >>> 0).toString(16).padStart(8, '0')}`;
}

export async function verifyLockPassword(
  password: string,
  storedHash: string | undefined
): Promise<boolean> {
  if (!storedHash || !password) return false;
  const parts = storedHash.split('$');
  if (parts.length !== 3) return false;
  const [scheme, saltHex, expectedDigest] = parts;
  const encoder = new TextEncoder();

  if (scheme === 'pbkdf2' && typeof crypto !== 'undefined' && crypto.subtle) {
    const saltBytes = fromHex(saltHex);
    const baseKey = await crypto.subtle.importKey(
      'raw',
      encoder.encode(password),
      { name: 'PBKDF2' },
      false,
      ['deriveBits']
    );
    const derived = await crypto.subtle.deriveBits(
      {
        name: 'PBKDF2',
        salt: saltBytes.buffer as ArrayBuffer,
        iterations: 100000,
        hash: 'SHA-256',
      },
      baseKey,
      256
    );
    return timingSafeHexEqual(toHex(new Uint8Array(derived)), expectedDigest);
  }

  if (scheme === 'fnv1a') {
    const data = encoder.encode(`${saltHex}:${password}`);
    let h1 = 0x811c9dc5;
    for (let i = 0; i < data.length; i++) {
      h1 ^= data[i];
      h1 = Math.imul(h1, 0x01000193);
    }
    const digest = (h1 >>> 0).toString(16).padStart(8, '0');
    return timingSafeHexEqual(digest, expectedDigest);
  }

  return false;
}

export function detectDefaultMobileDeviceLabel(): string {
  if (typeof navigator === 'undefined') return 'Desktop Browser';
  const ua = navigator.userAgent || '';
  if (/android/i.test(ua)) return 'Android Device';
  if (/iphone/i.test(ua)) return 'iPhone';
  if (/ipad/i.test(ua)) return 'iPad';
  if (/macintosh|mac os/i.test(ua)) return 'Mac Studio / Browser';
  if (/windows/i.test(ua)) return 'Windows PC';
  if (/linux/i.test(ua)) return 'Linux Workstation';
  return 'Web Studio Device';
}
