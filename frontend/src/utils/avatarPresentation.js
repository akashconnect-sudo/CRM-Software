const TINT_COUNT = 8;

/** Stable 0..n-1 from id or name — different people get stable different colors. */
export function avatarTintIndex(seed, count = TINT_COUNT) {
  const s = String(seed || 'x');
  let h = 0;
  for (let i = 0; i < s.length; i += 1) h = (h * 31 + s.charCodeAt(i)) >>> 0;
  return h % count;
}

function initialsFromName(name) {
  const parts = String(name || '')
    .trim()
    .split(/\s+/)
    .filter(Boolean);
  if (!parts.length) return '?';
  if (parts.length === 1) return parts[0].slice(0, 2).toUpperCase();
  return `${parts[0][0] || ''}${parts[1][0] || ''}`.toUpperCase();
}

/**
 * Pure avatar presentation rules (tint + gender glyph vs initials).
 * Boy/girl glyphs only when gender is saved as MALE/FEMALE; otherwise initials.
 * @returns {{ tint: number, mode: 'boy'|'girl'|'initials', initials: string }}
 */
export function resolveAvatarPresentation({ id, name = '', gender = null } = {}) {
  const tint = avatarTintIndex(id || name);
  const g = String(gender || '').toUpperCase();
  const initials = initialsFromName(name);

  if (g === 'MALE') return { tint, mode: 'boy', initials };
  if (g === 'FEMALE') return { tint, mode: 'girl', initials };
  return { tint, mode: 'initials', initials };
}
