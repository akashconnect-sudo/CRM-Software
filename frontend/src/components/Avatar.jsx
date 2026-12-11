import { useMemo } from 'react';
import { avatarTintIndex, resolveAvatarPresentation } from '../utils/avatarPresentation';

export { avatarTintIndex };

function BoyGlyph() {
  return (
    <svg viewBox="0 0 40 40" className="crm-avatar__glyph" aria-hidden="true">
      <circle cx="20" cy="14" r="7" fill="currentColor" opacity="0.95" />
      <path d="M8 34c2-8 8-12 12-12s10 4 12 12" fill="currentColor" opacity="0.9" />
    </svg>
  );
}

function GirlGlyph() {
  return (
    <svg viewBox="0 0 40 40" className="crm-avatar__glyph" aria-hidden="true">
      <circle cx="20" cy="13" r="7" fill="currentColor" opacity="0.95" />
      <path d="M10 34c1.5-9 7-13 10-13s8.5 4 10 13" fill="currentColor" opacity="0.9" />
      <path d="M12 18c2 4 6 6 8 6s6-2 8-6" fill="currentColor" opacity="0.55" />
    </svg>
  );
}

/**
 * Person / customer avatar.
 * Fallback: illustrated glyph by gender → colored initials.
 * Company logo in the top bar stays separate (Navbar).
 */
export default function Avatar({
  id,
  name = '',
  gender = null,
  size = 'md',
  className = '',
  title,
}) {
  const presentation = useMemo(
    () => resolveAvatarPresentation({ id, name, gender }),
    [id, name, gender]
  );
  const { tint, initials } = presentation;
  const label = title || name || 'User';
  const showBoy = presentation.mode === 'boy';
  const showGirl = presentation.mode === 'girl';

  return (
    <span
      className={`crm-avatar crm-avatar--${size} crm-avatar--tint-${tint} ${className}`.trim()}
      role="img"
      aria-label={label}
      title={label}
    >
      {showBoy ? (
        <BoyGlyph />
      ) : showGirl ? (
        <GirlGlyph />
      ) : (
        <span className="crm-avatar__initials">{initials}</span>
      )}
    </span>
  );
}
