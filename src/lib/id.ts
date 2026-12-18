/**
 * Identifier + slug helpers.
 *
 * IDs are stable, human-debuggable strings: `<prefix>_<time36><random>`.
 * They are generated locally only; there is no server coordination.
 */

const ALPHABET = '0123456789abcdefghijklmnopqrstuvwxyz';

export function newId(prefix: string): string {
  const time = Date.now().toString(36);
  let rand = '';
  for (let i = 0; i < 6; i += 1) {
    rand += ALPHABET[Math.floor(Math.random() * ALPHABET.length)];
  }
  return `${prefix}_${time}${rand}`;
}

/** Deterministic, collision-safe key used to make rewards idempotent. */
export function stableKey(...parts: (string | number | undefined | null)[]): string {
  return parts
    .filter((p) => p !== undefined && p !== null && `${p}`.length > 0)
    .map((p) => `${p}`.trim().toLowerCase().replace(/\s+/g, '-'))
    .join(':');
}

export function initials(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return (parts[0][0] + parts[parts.length - 1][0]).toUpperCase();
}
