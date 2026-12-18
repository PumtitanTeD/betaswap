/**
 * URL safety.
 *
 * All user-supplied links are rendered through these helpers. Only http(s) and
 * mailto are accepted; `javascript:`, `data:` and other protocols are rejected
 * so that a stored link cannot become an XSS vector.
 */

const SAFE_PROTOCOLS = new Set(['http:', 'https:', 'mailto:']);

export interface SafeUrl {
  href: string;
  host: string;
}

export function safeUrl(raw: string | null | undefined): SafeUrl | null {
  if (!raw) return null;
  const value = raw.trim();
  if (!value) return null;
  try {
    const parsed = new URL(value, window.location.origin);
    if (!SAFE_PROTOCOLS.has(parsed.protocol)) return null;
    return { href: parsed.href, host: parsed.host || parsed.protocol.replace(':', '') };
  } catch {
    return null;
  }
}

/** Accepts an https URL only (for product/access links). */
export function isHttpsUrl(raw: string): boolean {
  const safe = safeUrl(raw);
  return !!safe && safe.href.startsWith('https://');
}

/** Accepts an image URL that is either inline data (small) or https. */
export function isSafeMediaUrl(raw: string): boolean {
  const value = raw.trim();
  if (value.startsWith('data:image/')) {
    return /^data:image\/(png|jpe?g|webp|gif|avif);base64,[a-z0-9+/=\s]+$/i.test(value);
  }
  return safeUrl(value)?.href.startsWith('https://') ?? false;
}
