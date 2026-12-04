import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { startLenis, stopLenis } from '../../config/scroll';
import { Button } from '../Button';
import { EVENT } from '../../content/event';
import { Lamp, type LampRefs } from './Lamp';
import { scrollToSectionById, useScrollSpy } from './useScrollSpy';
import './Navbar.css';

// Flip between 'main' (--f-main) and 'brand' (--f-brand) for nav link tiles
export const NAV_LABEL_FONT: 'main' | 'brand' = 'main';

const COMPACT_SCROLL_Y = 80;
const NAV_HEIGHT_DEFAULT_PX = 84;
const NAV_HEIGHT_COMPACT_PX = 68;
const DRAWER_ID = 'nav-mobile-drawer';

interface NavbarProps {
  headerRef: React.RefObject<HTMLElement>;
  lampRefs: LampRefs;
}

export function Navbar({ headerRef, lampRefs }: NavbarProps) {
  const trackRef = useRef<HTMLDivElement>(null);
  const tileRefs = useRef<(HTMLAnchorElement | null)[]>([]);
  const hamburgerRef = useRef<HTMLButtonElement>(null);
  const drawerRef = useRef<HTMLDivElement>(null);

  const [isScrolled, setIsScrolled] = useState(() =>
    typeof window !== 'undefined' ? window.scrollY > COMPACT_SCROLL_Y : false
  );
  const [menuOpen, setMenuOpen] = useState(false);
  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const sectionIds = useMemo(() => EVENT.nav.map((item) => item.id), []);
  const activeId = useScrollSpy(sectionIds);
  const activeIndex = Math.max(
    0,
    EVENT.nav.findIndex((item) => item.id === activeId)
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  useEffect(() => {
    const onScroll = () => {
      const next = window.scrollY > COMPACT_SCROLL_Y;
      setIsScrolled((prev) => (prev === next ? prev : next));
    };
    window.addEventListener('scroll', onScroll, { passive: true });
    onScroll();
    return () => window.removeEventListener('scroll', onScroll);
  }, []);

  // Close mobile drawer automatically when resizing back above 820px
  useEffect(() => {
    const onResize = () => {
      if (window.innerWidth > 820 && menuOpen) {
        setMenuOpen(false);
      }
    };
    window.addEventListener('resize', onResize, { passive: true });
    return () => window.removeEventListener('resize', onResize);
  }, [menuOpen]);

  // Escape, outside click, Lenis lock & focus trapping while mobile drawer is open
  useEffect(() => {
    if (!menuOpen) return;

    stopLenis();

    const drawerEl = drawerRef.current;
    const focusables = drawerEl
      ? Array.from(
          drawerEl.querySelectorAll<HTMLElement>('a[href], button:not([disabled])')
        )
      : [];

    // Focus first link inside opened drawer
    const focusRafId = window.requestAnimationFrame(() => {
      focusables[0]?.focus();
    });

    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        setMenuOpen(false);
        hamburgerRef.current?.focus();
        return;
      }

      if (e.key === 'Tab' && focusables.length > 0) {
        const headerEl = headerRef.current;
        const trapped = [
          ...(hamburgerRef.current ? [hamburgerRef.current] : []),
          ...focusables,
        ].filter((el) => !headerEl || headerEl.contains(el));

        if (trapped.length === 0) return;
        const first = trapped[0];
        const last = trapped[trapped.length - 1];

        if (e.shiftKey && document.activeElement === first) {
          e.preventDefault();
          last.focus();
        } else if (!e.shiftKey && document.activeElement === last) {
          e.preventDefault();
          first.focus();
        }
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      const target = e.target as Node | null;
      if (headerRef.current && target && !headerRef.current.contains(target)) {
        setMenuOpen(false);
      }
    };

    document.addEventListener('keydown', onKeyDown);
    document.addEventListener('pointerdown', onPointerDown);
    return () => {
      window.cancelAnimationFrame(focusRafId);
      startLenis();
      document.removeEventListener('keydown', onKeyDown);
      document.removeEventListener('pointerdown', onPointerDown);
    };
  }, [menuOpen, headerRef]);

  const handleNavClick = useCallback(
    (e: React.MouseEvent<HTMLAnchorElement>, id: string) => {
      e.preventDefault();
      setMenuOpen(false);
      const navH = headerRef.current?.offsetHeight || (isScrolled ? NAV_HEIGHT_COMPACT_PX : NAV_HEIGHT_DEFAULT_PX);
      scrollToSectionById(id, navH, reducedMotion);
    },
    [headerRef, isScrolled, reducedMotion]
  );

  const labelFontClass =
    NAV_LABEL_FONT === 'brand' ? 'navbar--labels-brand' : 'navbar--labels-main';

  return (
    <header
      ref={headerRef}
      className={`navbar ${labelFontClass}${isScrolled ? ' is-scrolled' : ''}${
        menuOpen ? ' is-menu-open' : ''
      }`}
    >
      <div className="navbar-capsule">
        <div className="navbar-texture" aria-hidden="true" />

        <div className="navbar-inner">
          <a
            href="#hero"
            className="navbar-logo wordmark"
            onClick={(e) => handleNavClick(e, 'hero')}
          >
            {EVENT.navLogo}
          </a>

          <nav className="navbar-nav" aria-label="Primary">
            <div ref={trackRef} className="nav-tiles-track">
              <Lamp
                activeIndex={activeIndex}
                tileRefs={tileRefs}
                trackRef={trackRef}
                reducedMotion={reducedMotion}
                isScrolled={isScrolled}
                barRef={lampRefs.barRef}
                coneRef={lampRefs.coneRef}
                tileRef={lampRefs.tileRef}
              />

              <ul className="nav-tiles">
                {EVENT.nav.map((item, idx) => {
                  const isActive = item.id === activeId;
                  return (
                    <li key={item.id} className="nav-tile-item">
                      <a
                        ref={(el) => {
                          tileRefs.current[idx] = el;
                        }}
                        href={`#${item.id}`}
                        className={`nav-tile${isActive ? ' is-active' : ''}`}
                        aria-current={isActive ? 'location' : undefined}
                        onClick={(e) => handleNavClick(e, item.id)}
                      >
                        <span className="nav-tile-label">{item.label}</span>
                      </a>
                    </li>
                  );
                })}
              </ul>
            </div>
          </nav>

          <div className="navbar-actions">
            <Button
              href={EVENT.navCta.href}
              size="sm"
              className="nav-cta-btn"
              onClick={(e) =>
                handleNavClick(e, EVENT.navCta.href.replace(/^#/, ''))
              }
            >
              {EVENT.navCta.label}
            </Button>

            <button
              ref={hamburgerRef}
              type="button"
              className="nav-hamburger"
              aria-expanded={menuOpen}
              aria-controls={DRAWER_ID}
              aria-label={menuOpen ? 'Close navigation menu' : 'Open navigation menu'}
              onClick={() => setMenuOpen((prev) => !prev)}
            >
              <span className="nav-hamburger-lines" aria-hidden="true">
                <span />
                <span />
                <span />
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Responsive Mobile Drawer <= 820px */}
      <div
        id={DRAWER_ID}
        ref={drawerRef}
        className={`nav-drawer${menuOpen ? ' is-open' : ''}`}
        hidden={!menuOpen}
        role="dialog"
        aria-modal="true"
        aria-label="Mobile navigation"
      >
        <div className="navbar-texture nav-drawer-texture" aria-hidden="true" />
        <ul className="nav-drawer-list">
          {EVENT.nav.map((item) => {
            const isActive = item.id === activeId;
            return (
              <li key={item.id}>
                <a
                  href={`#${item.id}`}
                  className={`nav-drawer-tile${isActive ? ' is-active' : ''}`}
                  aria-current={isActive ? 'location' : undefined}
                  onClick={(e) => handleNavClick(e, item.id)}
                >
                  {item.label}
                </a>
              </li>
            );
          })}
        </ul>
      </div>
    </header>
  );
}
