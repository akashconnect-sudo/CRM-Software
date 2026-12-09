import { useContext } from 'react';
import brand from '../config/brand';
import { OrgSettingsContext } from '../context/OrgSettingsContext';
import { ThemeContext } from '../context/ThemeContext';

/** Official Pexbit wordmark — transparent PNG, no plate/box. */
export default function BrandLogo({
  size = 'md',
  className = '',
  showLabel = false,
  label = brand.name,
  tagline = '',
  src,
  variant = 'light',
}) {
  const org = useContext(OrgSettingsContext);
  const themeCtx = useContext(ThemeContext);
  const isDark =
    variant === 'dark'
      ? true
      : variant === 'light'
        ? false
        : themeCtx?.isDark ??
          (typeof document !== 'undefined' && document.documentElement.classList.contains('dark'));

  const defaultSrc = isDark ? brand.logo.dark : brand.logo.light;
  const logoSrc = src || org?.logoUrl || defaultSrc;

  const dim =
    size === 'xs'
      ? 'brand-logo--xs'
      : size === 'sm'
        ? 'brand-logo--sm'
        : size === 'lg'
          ? 'brand-logo--lg'
          : size === 'xl'
            ? 'brand-logo--xl'
            : 'brand-logo--md';

  return (
    <div className={`brand-logo-wrap ${className}`.trim()}>
      <img
        src={logoSrc}
        alt={label}
        className={`brand-logo-img ${dim}`}
        decoding="async"
      />
      {showLabel && (
        <div className="brand-logo-text min-w-0">
          <p className="brand-logo-name">{label}</p>
          {tagline ? <p className="brand-logo-tag">{tagline}</p> : null}
        </div>
      )}
    </div>
  );
}
