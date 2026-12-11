import { Link, NavLink, useLocation } from 'react-router-dom';
import { useEffect, useId, useState } from 'react';
import { createPortal } from 'react-dom';
import BrandLogo from '../BrandLogo';
import brand from '../../config/brand';
import MarketingThemeToggle from './MarketingThemeToggle';

const NAV = [
  { to: '/', label: 'Home', end: true },
  { to: '/features', label: 'Features' },
  { to: '/modules', label: 'Modules' },
  { to: '/pricing', label: 'Pricing' },
  { to: '/faq', label: 'FAQ' },
];

export default function MarketingNavbar() {
  const { pathname } = useLocation();
  const [scrolled, setScrolled] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const menuId = useId();
  const canPortal = typeof document !== 'undefined';

  useEffect(() => {
    const onScroll = () => setScrolled(window.scrollY > 12);
    onScroll();
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  useEffect(() => {
    setMenuOpen(false);
  }, [pathname]);

  useEffect(() => {
    const root = document.documentElement;
    if (menuOpen) {
      root.classList.add('mkt-menu-lock');
      document.body.style.overflow = 'hidden';
    } else {
      root.classList.remove('mkt-menu-lock');
      document.body.style.overflow = '';
    }
    return () => {
      root.classList.remove('mkt-menu-lock');
      document.body.style.overflow = '';
    };
  }, [menuOpen]);

  useEffect(() => {
    if (!menuOpen) return undefined;
    const onKey = (e) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    const onResize = () => {
      // Desktop layout takes over; close drawer to avoid stuck overlay.
      if (window.matchMedia('(min-width: 1024px)').matches) setMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    window.addEventListener('resize', onResize);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('resize', onResize);
    };
  }, [menuOpen]);

  const closeMenu = () => setMenuOpen(false);
  const toggleMenu = () => setMenuOpen((v) => !v);

  const drawer =
    menuOpen && canPortal
      ? createPortal(
          <div
            className="mkt-nav__drawer is-open"
            id={menuId}
            role="dialog"
            aria-modal="true"
            aria-label="Site menu"
          >
            <button
              type="button"
              className="mkt-nav__drawer-backdrop"
              aria-label="Close menu"
              onClick={closeMenu}
            />
            <nav className="mkt-nav__drawer-panel" aria-label="Mobile">
              <div className="mkt-nav__drawer-head">
                <Link
                  to="/"
                  className="mkt-nav__drawer-brand"
                  onClick={closeMenu}
                  aria-label={brand.name}
                >
                  <BrandLogo size="sm" variant="light" />
                </Link>
                <button
                  type="button"
                  className="mkt-nav__drawer-close"
                  aria-label="Close menu"
                  onClick={closeMenu}
                >
                  ✕
                </button>
              </div>
              <div className="mkt-nav__drawer-links">
                {NAV.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    className={({ isActive }) => `mkt-nav__link ${isActive ? 'is-active' : ''}`}
                    onClick={closeMenu}
                  >
                    {item.label}
                  </NavLink>
                ))}
              </div>
              <div className="mkt-nav__mobile-cta">
                <MarketingThemeToggle className="mkt-theme-toggle--drawer" />
                <Link to="/login" className="mkt-btn mkt-btn--ghost" onClick={closeMenu}>
                  Login
                </Link>
                <Link
                  to="/login?mode=register"
                  className="mkt-btn mkt-btn--gold"
                  onClick={closeMenu}
                >
                  Start free trial
                </Link>
              </div>
            </nav>
          </div>,
          document.body
        )
      : null;

  return (
    <header
      className={`mkt-nav ${scrolled ? 'mkt-nav--scrolled' : ''} ${menuOpen ? 'mkt-nav--open' : ''}`}
    >
      <div className="mkt-nav__bar">
        <div className="mkt-nav__inner">
          <Link to="/" className="mkt-nav__brand" onClick={closeMenu} aria-label={brand.name}>
            <BrandLogo size="sm" variant="light" />
          </Link>

          <nav className="mkt-nav__desktop" aria-label="Site">
            {NAV.map((item) => (
              <NavLink
                key={item.to}
                to={item.to}
                end={item.end}
                className={({ isActive }) => `mkt-nav__link ${isActive ? 'is-active' : ''}`}
              >
                {item.label}
              </NavLink>
            ))}
          </nav>

          <div className="mkt-nav__actions">
            <MarketingThemeToggle className="mkt-theme-toggle--bar" />
            <Link to="/login" className="mkt-btn mkt-btn--ghost mkt-btn--sm">
              Login
            </Link>
            <Link
              to="/login?mode=register"
              className="mkt-btn mkt-btn--gold mkt-btn--sm mkt-nav__cta-full"
            >
              Start free trial
            </Link>
            <Link
              to="/login?mode=register"
              className="mkt-btn mkt-btn--gold mkt-btn--sm mkt-nav__cta-short"
            >
              Trial
            </Link>
          </div>

          <MarketingThemeToggle className="mkt-theme-toggle--compact" />

          <button
            type="button"
            className="mkt-nav__burger"
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls={menuId}
            onClick={toggleMenu}
          >
            <span />
            <span />
            <span />
          </button>
        </div>
      </div>
      {drawer}
    </header>
  );
}
