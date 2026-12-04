import { lazy, type MouseEvent, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Button } from '../../components/Button';
import { scrollToSectionById } from '../../components/Navbar/useScrollSpy';
import { SectionErrorBoundary } from '../../components/SectionErrorBoundary';
import { toAppPath } from '../../config/paths';
import { EVENT } from '../../content/event';
import type { FooterDebugCfg } from './FooterDebug';
import { type FooterTransitionRefs, useFooterTimeline } from './useFooterTimeline';
import './Footer.css';

const ArcadeCabinet = lazy(() =>
  import('./ArcadeCabinet').then((m) => ({ default: m.ArcadeCabinet }))
);
const SecurityMonitor = lazy(() =>
  import('./SecurityMonitor').then((m) => ({ default: m.SecurityMonitor }))
);
const FooterDebugControls = lazy(() =>
  import('./FooterDebug').then((m) => ({ default: m.FooterDebugControls }))
);

const DEFAULT_GHOST_SPEED = 1.0;
const DEFAULT_FRIGHTENED_S = 7.0;
const DEFAULT_GLITCH_INTENSITY = 1.0;
const DEFAULT_SCANLINE_OPACITY = 0.24;
const DEFAULT_NOISE_FPS = 15;

interface FooterEmber {
  readonly id: number;
  readonly x: string;
  readonly y: string;
  readonly size: string;
  readonly dur: string;
  readonly delay: string;
  readonly color: string;
}

const FOOTER_EMBERS: readonly FooterEmber[] = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  x: `${18 + ((i * 29) % 64)}%`,
  y: `${22 + ((i * 23) % 66)}%`,
  size: `${2 + (i % 3)}px`,
  dur: `${5.8 + (i % 4) * 1.4}s`,
  delay: `${-((i * 1.2) % 7).toFixed(2)}s`,
  color: i % 3 === 0 ? '#ff7a18' : '#e0182d',
}));

interface FooterProps {
  onNavigate404: () => void;
}

export function Footer({ onNavigate404 }: FooterProps) {
  const isDebug = useMemo(
    () => new URLSearchParams(window.location.search).has('debug'),
    []
  );

  const sectionRef = useRef<HTMLElement>(null);
  const groundLineRef = useRef<HTMLDivElement>(null);
  const cabinetScreenStageRef = useRef<HTMLDivElement>(null);
  const cabinetCrtLineRef = useRef<HTMLDivElement>(null);
  const marqueeRef = useRef<HTMLDivElement>(null);
  const monitorScreenStageRef = useRef<HTMLDivElement>(null);
  const monitorCrtLineRef = useRef<HTMLDivElement>(null);
  const monitorStatusRef = useRef<HTMLSpanElement>(null);
  const centerCardRef = useRef<HTMLDivElement>(null);
  const embersRef = useRef<HTMLDivElement>(null);

  const [inView, setInView] = useState(false);
  const [bootReady, setBootReady] = useState(false);
  const [panelsReady, setPanelsReady] = useState(0);
  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [debugCfg, setDebugCfg] = useState<FooterDebugCfg>({
    ghostSpeedMult: DEFAULT_GHOST_SPEED,
    frightenedTimeS: DEFAULT_FRIGHTENED_S,
    glitchIntensity: DEFAULT_GLITCH_INTENSITY,
    scanlineOpacity: DEFAULT_SCANLINE_OPACITY,
    noiseFps: DEFAULT_NOISE_FPS,
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  // Pause arcade game, video feed & grain rAF strictly while #footer is offscreen
  useEffect(() => {
    const el = sectionRef.current;
    if (!el || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => setInView(entries.some((e) => e.isIntersecting)),
      { threshold: 0.02 }
    );
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const handleBootReadyChange = useCallback((ready: boolean) => {
    setBootReady(ready);
  }, []);

  const handlePanelMounted = useCallback(() => {
    setPanelsReady((n) => n + 1);
  }, []);

  const transitionRefs = useMemo<FooterTransitionRefs>(
    () => ({
      sectionRef,
      groundLineRef,
      cabinetScreenStageRef,
      cabinetCrtLineRef,
      marqueeRef,
      monitorScreenStageRef,
      monitorCrtLineRef,
      monitorStatusRef,
      centerCardRef,
      embersRef,
    }),
    []
  );

  useFooterTimeline({
    refs: transitionRefs,
    reducedMotion,
    panelsReady,
    onBootReadyChange: handleBootReadyChange,
  });

  return (
    <footer
      id="footer"
      ref={sectionRef}
      className="site-footer"
      aria-label="Site footer and interactive crypt arcade"
    >
      {isDebug && (
        <Suspense fallback={null}>
          <FooterDebugControls onChange={setDebugCfg} />
        </Suspense>
      )}

      {/* Seamless top blend + animated crimson ground floor line */}
      <div className="footer-top-blend" aria-hidden="true" />
      <div className="footer-floor-glow" aria-hidden="true" />
      <div ref={groundLineRef} className="footer-ground-line" aria-hidden="true" />

      {/* CSS-only subtle rising center embers */}
      <div ref={embersRef} className="footer-embers" aria-hidden="true">
        {FOOTER_EMBERS.map((e) => (
          <span
            key={e.id}
            className="footer-ember"
            style={
              {
                '--fx': e.x,
                '--fy': e.y,
                '--fsize': e.size,
                '--fdur': e.dur,
                '--fdelay': e.delay,
                '--fcolor': e.color,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      <div className="footer-grid">
        {/* LEFT: Lazy-loaded Playable Mini Arcade Cabinet */}
        <div className="footer-col footer-col--left">
          <SectionErrorBoundary
            label="Arcade Cabinet"
            fallback={<aside className="arcade-cabinet" aria-hidden="true" />}
          >
            <Suspense fallback={<aside className="arcade-cabinet" aria-hidden="true" />}>
              <ArcadeCabinet
                inView={inView}
                bootReady={bootReady}
                reducedMotion={reducedMotion}
                ghostSpeedMult={
                  isDebug ? debugCfg.ghostSpeedMult : DEFAULT_GHOST_SPEED
                }
                frightenedTimeS={
                  isDebug ? debugCfg.frightenedTimeS : DEFAULT_FRIGHTENED_S
                }
                screenStageRef={cabinetScreenStageRef}
                crtLineRef={cabinetCrtLineRef}
                marqueeRef={marqueeRef}
                onMounted={handlePanelMounted}
              />
            </Suspense>
          </SectionErrorBoundary>
        </div>

        {/* CENTRE: Official Event Plaque, Highlights, Links, /404 Entry, Credits */}
        <div className="footer-col footer-col--centre">
          <div ref={centerCardRef} className="footer-center-card">
            <p data-info-item="" className="footer-eyebrow">
              {EVENT.meta.organizer} · {EVENT.links.hashtag}
            </p>

            <h2 data-info-item="" className="footer-wordmark wordmark">
              {EVENT.navLogo}
            </h2>

            <p data-info-item="" className="footer-lead">
              {EVENT.footer.info.lead}
            </p>

            <ul data-info-item="" className="footer-chips" aria-label="Event facts">
              {EVENT.chips.map((chip) => (
                <li key={chip} className="footer-chip">
                  {chip}
                </li>
              ))}
            </ul>

            <div data-info-item="" className="footer-nav-columns">
              <div className="footer-nav-group">
                <h3 className="footer-nav-heading">Explore</h3>
                <ul className="footer-nav-list">
                  {EVENT.nav.map((item) => (
                    <li key={item.id}>
                      <a
                        href={`#${item.id}`}
                        className="footer-link"
                        onClick={(e) => {
                          e.preventDefault();
                          const navEl = document.querySelector<HTMLElement>('.navbar');
                          scrollToSectionById(
                            item.id,
                            navEl?.offsetHeight ?? 84,
                            reducedMotion
                          );
                        }}
                      >
                        {item.label}
                      </a>
                    </li>
                  ))}
                </ul>
              </div>

              <div className="footer-nav-group">
                <h3 className="footer-nav-heading">Resources</h3>
                <ul className="footer-nav-list">
                  <li>
                    <a
                      href={EVENT.links.hackathon}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-link"
                    >
                      Devpost Hub
                    </a>
                  </li>
                  <li>
                    <a
                      href={EVENT.links.rules}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-link"
                    >
                      Official Rules
                    </a>
                  </li>
                  <li>
                    <a
                      href={EVENT.links.resources}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-link"
                    >
                      Starter Resources
                    </a>
                  </li>
                  <li>
                    <a
                      href={EVENT.links.discord}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="footer-link"
                    >
                      Discord
                    </a>
                  </li>
                  <li>
                    <a
                      href={`mailto:${EVENT.links.contactEmail}`}
                      className="footer-link"
                    >
                      {EVENT.links.contactEmail}
                    </a>
                  </li>
                </ul>
              </div>
            </div>

            <div data-info-item="" className="footer-action-row">
              <p className="footer-rules-note">
                <a
                  href={EVENT.links.rules}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="footer-link"
                >
                  {EVENT.footer.info.rulesNote}
                </a>
              </p>

              <Button
                href={toAppPath('/404')}
                size="sm"
                className="footer-404-btn"
                aria-label={EVENT.footer.info.notFoundAriaLabel}
                onClick={(e: MouseEvent<HTMLAnchorElement>) => {
                  e.preventDefault();
                  onNavigate404();
                }}
              >
                {EVENT.footer.info.notFoundBtnLabel}
              </Button>
            </div>

            <div data-info-item="" className="footer-legal">
              <p className="footer-credits">{EVENT.footer.info.creditsLine}</p>
              <p className="footer-copyright">{EVENT.footer.info.copyright}</p>
            </div>
          </div>
        </div>

        {/* RIGHT: Lazy-loaded Retro CRT Security Monitor */}
        <div className="footer-col footer-col--right">
          <SectionErrorBoundary
            label="Security Monitor"
            fallback={<aside className="monitor-card" aria-hidden="true" />}
          >
            <Suspense fallback={<aside className="monitor-card" aria-hidden="true" />}>
              <SecurityMonitor
                inView={inView}
                reducedMotion={reducedMotion}
                glitchIntensity={
                  isDebug ? debugCfg.glitchIntensity : DEFAULT_GLITCH_INTENSITY
                }
                scanlineOpacity={
                  isDebug ? debugCfg.scanlineOpacity : DEFAULT_SCANLINE_OPACITY
                }
                noiseFps={isDebug ? debugCfg.noiseFps : DEFAULT_NOISE_FPS}
                screenStageRef={monitorScreenStageRef}
                crtLineRef={monitorCrtLineRef}
                statusRef={monitorStatusRef}
                onMounted={handlePanelMounted}
              />
            </Suspense>
          </SectionErrorBoundary>
        </div>
      </div>
    </footer>
  );
}
