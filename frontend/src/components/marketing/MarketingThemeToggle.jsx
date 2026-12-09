import { useTheme } from '../../context/ThemeContext';

/** Light / dark switch for the public marketing site (phone, tablet, desktop). */
export default function MarketingThemeToggle({ className = '' }) {
  const theme = useTheme();
  if (!theme) return null;
  const { isDark, toggleTheme } = theme;

  return (
    <button
      type="button"
      className={`mkt-theme-toggle ${className}`.trim()}
      onClick={toggleTheme}
      aria-label={isDark ? 'Switch to light mode' : 'Switch to dark mode'}
      title={isDark ? 'Light mode' : 'Dark mode'}
    >
      <span className="mkt-theme-toggle__icon" aria-hidden="true">
        {isDark ? (
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
            <circle cx="12" cy="12" r="4" />
            <path d="M12 2v2M12 20v2M4.9 4.9l1.4 1.4M17.7 17.7l1.4 1.4M2 12h2M20 12h2M4.9 19.1l1.4-1.4M17.7 6.3l1.4-1.4" />
          </svg>
        ) : (
          <svg viewBox="0 0 24 24" fill="currentColor">
            <path d="M21 14.3A8.2 8.2 0 0110.7 3a7.5 7.5 0 1010.3 11.3z" />
          </svg>
        )}
      </span>
      <span className="mkt-theme-toggle__label">{isDark ? 'Light' : 'Dark'}</span>
    </button>
  );
}
