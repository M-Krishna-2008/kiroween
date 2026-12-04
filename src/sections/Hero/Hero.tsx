import {
  Component,
  lazy,
  Suspense,
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import type { WebGLRenderer } from 'three';
import { Button } from '../../components/Button';
import type { LampRefs } from '../../components/Navbar/Lamp';
import { withBase } from '../../config/paths';
import { BatFlock } from './BatFlock';
import { ContentCard, type ContentCardRefs } from './ContentCard';
import {
  HAND_DEFAULTS,
  type HandDebugValues,
  type HandMotionState,
  type PointerState,
} from './handTypes';
import { useHeroTimeline } from './useHeroTimeline';
import './Hero.css';

const HeroCanvas3D = lazy(() =>
  import('./HeroCanvas3D').then((m) => ({ default: m.HeroCanvas3D }))
);
const HeroDebugPanel = lazy(() =>
  import('./HeroDebugPanel').then((m) => ({ default: m.HeroDebugPanel }))
);

function clampUnit(v: number): number {
  return Math.max(-1, Math.min(1, v));
}

interface WebGLErrorBoundaryProps {
  onError: () => void;
  children: React.ReactNode;
}

interface WebGLErrorBoundaryState {
  hasError: boolean;
}

class WebGLErrorBoundary extends Component<
  WebGLErrorBoundaryProps,
  WebGLErrorBoundaryState
> {
  state: WebGLErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): WebGLErrorBoundaryState {
    return { hasError: true };
  }

  componentDidCatch() {
    this.props.onError();
  }

  render() {
    if (this.state.hasError) return null;
    return this.props.children;
  }
}

function checkWebGLSupport(): boolean {
  try {
    const canvas = document.createElement('canvas');
    return Boolean(
      window.WebGLRenderingContext &&
        (canvas.getContext('webgl2') || canvas.getContext('webgl'))
    );
  } catch {
    return false;
  }
}

const PRELOAD_FONTS = ['1em "Kiroween Display"', '400 1em "Kiroween Text"'] as const;
const FONT_PRELOAD_TIMEOUT_MS = 3000;

function preloadFonts(): Promise<boolean> {
  if (typeof document === 'undefined' || !('fonts' in document)) {
    return Promise.resolve(true);
  }
  return new Promise((resolve) => {
    let settled = false;
    const finish = (ok: boolean) => {
      if (settled) return;
      settled = true;
      window.clearTimeout(timer);
      resolve(ok);
    };
    const timer = window.setTimeout(() => finish(false), FONT_PRELOAD_TIMEOUT_MS);
    Promise.all(PRELOAD_FONTS.map((spec) => document.fonts.load(spec)))
      .then((results) => finish(results.every((faces) => faces.length > 0)))
      .catch(() => finish(false));
  });
}

function preloadImage(src: string): Promise<boolean> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => resolve(true);
    img.onerror = () => resolve(false);
    img.src = src;
    if (img.complete && img.naturalWidth > 0) {
      resolve(true);
    }
  });
}

interface HeroProps {
  navbarRef: React.RefObject<HTMLElement>;
  lampRefs: LampRefs;
}

export function Hero({ navbarRef, lampRefs }: HeroProps) {
  const isDebug = useMemo(
    () => new URLSearchParams(window.location.search).has('debug'),
    []
  );

  const [webglOk, setWebglOk] = useState(() => checkWebGLSupport());
  const [imagesState, setImagesState] = useState({
    done: false,
    skyMoonOk: true,
    sceneMainOk: true,
    heroMasterOk: true,
  });
  const [modelReady, setModelReady] = useState(() => !checkWebGLSupport());
  const [introComplete, setIntroComplete] = useState(false);
  const [heroInView, setHeroInView] = useState(true);
  const [debugValues, setDebugValues] = useState<HandDebugValues>(HAND_DEFAULTS);

  const [viewportMode, setViewportMode] = useState(() => ({
    isMobile: window.innerWidth <= 640,
    isTablet: window.innerWidth > 640 && window.innerWidth <= 1024,
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    finePointer: window.matchMedia('(pointer: fine)').matches,
  }));

  const heroRef = useRef<HTMLElement>(null);
  const sceneCameraRef = useRef<HTMLDivElement>(null);
  const fadeVeilRef = useRef<HTMLDivElement>(null);
  const skyMoonRef = useRef<HTMLDivElement>(null);
  const sceneSkyRef = useRef<HTMLDivElement>(null);
  const sceneGroundRef = useRef<HTMLDivElement>(null);
  const heroMasterRef = useRef<HTMLDivElement>(null);
  const foregroundFogRef = useRef<HTMLDivElement>(null);
  const vignetteRef = useRef<HTMLDivElement>(null);
  const batRefs = useRef<(HTMLDivElement | null)[]>([]);
  const rendererRef = useRef<WebGLRenderer | null>(null);

  const cardRef = useRef<HTMLElement>(null);
  const eyebrowRef = useRef<HTMLParagraphElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const taglineRef = useRef<HTMLParagraphElement>(null);
  const chipsRef = useRef<HTMLUListElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  const cardRefs = useMemo<ContentCardRefs>(
    () => ({
      cardRef,
      eyebrowRef,
      titleRef,
      taglineRef,
      chipsRef,
      ctaRef,
    }),
    []
  );

  const motionRef = useRef<HandMotionState>({
    crawlProgress: 0,
    crawlVelocity: 0,
    animTimeScale: 1,
    twitchBoost: 0,
    isComplete: false,
  });

  const pointerRef = useRef<PointerState>({
    x: 0,
    y: 0,
    active: false,
  });

  // Track responsive breakpoints and motion preferences
  useEffect(() => {
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerMq = window.matchMedia('(pointer: fine)');

    const syncViewport = () => {
      setViewportMode({
        isMobile: window.innerWidth <= 640,
        isTablet: window.innerWidth > 640 && window.innerWidth <= 1024,
        reducedMotion: motionMq.matches,
        finePointer: pointerMq.matches,
      });
    };

    window.addEventListener('resize', syncViewport, { passive: true });
    motionMq.addEventListener('change', syncViewport);
    pointerMq.addEventListener('change', syncViewport);

    return () => {
      window.removeEventListener('resize', syncViewport);
      motionMq.removeEventListener('change', syncViewport);
      pointerMq.removeEventListener('change', syncViewport);
    };
  }, []);

  // Pause R3F WebGL render loop & ambient hero loops when #hero scrolls offscreen
  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl || typeof IntersectionObserver === 'undefined') return;
    const io = new IntersectionObserver(
      (entries) => {
        const visible = entries.some((entry) => entry.isIntersecting);
        setHeroInView(visible);
      },
      { threshold: 0.01 }
    );
    io.observe(heroEl);
    return () => io.disconnect();
  }, []);

  // Preload sky-moon, scene-main, hero-master, foreground-fog and hand.glb before launching
  useEffect(() => {
    let cancelled = false;

    const sceneMainUrl =
      window.innerWidth > 1920
        ? withBase('/img/scene-main@2x.webp')
        : withBase('/img/scene-main.webp');

    Promise.all([
      preloadImage(withBase('/img/sky-moon.webp')),
      preloadImage(sceneMainUrl),
      preloadImage(withBase('/img/hero-master.webp')),
      preloadImage(withBase('/img/foreground-fog.webp')),
      preloadImage(withBase('/img/arcade-sprites.png')),
      preloadFonts(),
    ]).then(([skyMoonOk, sceneMainOk, heroMasterOk]) => {
      if (!cancelled) {
        setImagesState({
          done: true,
          skyMoonOk,
          sceneMainOk,
          heroMasterOk,
        });
      }
    });

    const fallbackTimer = window.setTimeout(() => {
      if (!cancelled) {
        setImagesState((prev) => (prev.done ? prev : { ...prev, done: true }));
        setModelReady(true);
      }
    }, 6000);

    return () => {
      cancelled = true;
      window.clearTimeout(fallbackTimer);
    };
  }, []);

  const assetsReady = imagesState.done && modelReady;

  const handleModelReady = useCallback(() => {
    setModelReady(true);
  }, []);

  const handleWebGLError = useCallback(() => {
    setWebglOk(false);
    setModelReady(true);
  }, []);

  const handleIntroComplete = useCallback(() => {
    setIntroComplete(true);
  }, []);

  const { timelineRef, skipIntro } = useHeroTimeline({
    ready: assetsReady,
    reducedMotion: viewportMode.reducedMotion,
    heroInView,
    isMobile: viewportMode.isMobile,
    isDebug,
    skyMoonOk: imagesState.skyMoonOk,
    heroMasterOk: imagesState.heroMasterOk,
    heroRef,
    sceneCameraRef,
    fadeVeilRef,
    skyMoonRef,
    sceneSkyRef,
    sceneGroundRef,
    heroMasterRef,
    foregroundFogRef,
    vignetteRef,
    batRefs,
    navbarRef,
    lampRefs,
    cardRefs,
    motionRef,
    onIntroComplete: handleIntroComplete,
  });

  // Skip intro via Escape or Space during intro
  useEffect(() => {
    if (!assetsReady || introComplete || viewportMode.reducedMotion) return;

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        skipIntro();
        return;
      }
      if (e.key === ' ' || e.code === 'Space') {
        const activeTag = document.activeElement?.tagName;
        if (
          activeTag === 'INPUT' ||
          activeTag === 'TEXTAREA' ||
          activeTag === 'SELECT' ||
          activeTag === 'A' ||
          activeTag === 'BUTTON'
        ) {
          return;
        }
        e.preventDefault();
        skipIntro();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [assetsReady, introComplete, viewportMode.reducedMotion, skipIntro]);

  // Pointer tracking for subtle post-timeline hand tilt + flashlight gradient
  useEffect(() => {
    const heroEl = heroRef.current;
    if (!heroEl) return;

    const onPointerMove = (e: PointerEvent) => {
      const rect = heroEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      pointerRef.current.x = clampUnit(nx);
      pointerRef.current.y = clampUnit(ny);
      pointerRef.current.active = true;

      if (viewportMode.finePointer && !viewportMode.reducedMotion) {
        heroEl.style.setProperty('--cursor-x', `${e.clientX - rect.left}px`);
        heroEl.style.setProperty('--cursor-y', `${e.clientY - rect.top}px`);
      }
    };

    const onPointerLeave = () => {
      pointerRef.current.active = false;
    };

    heroEl.addEventListener('pointermove', onPointerMove, { passive: true });
    heroEl.addEventListener('pointerleave', onPointerLeave);

    return () => {
      heroEl.removeEventListener('pointermove', onPointerMove);
      heroEl.removeEventListener('pointerleave', onPointerLeave);
    };
  }, [viewportMode.finePointer, viewportMode.reducedMotion]);

  // Dispose Three.js WebGLRenderer and clear bat DOM refs on unmount
  useEffect(() => {
    const currentBats = batRefs;
    return () => {
      rendererRef.current?.dispose();
      rendererRef.current = null;
      currentBats.current = [];
    };
  }, []);

  const sceneMainUrl = imagesState.sceneMainOk
    ? withBase('/img/scene-main.webp')
    : withBase('/img/hero-master.webp');
  const sceneMain2xUrl = withBase('/img/scene-main@2x.webp');

  return (
    <section
      id="hero"
      ref={heroRef}
      className="hero"
      aria-label="Kiroween haunted hackathon hero"
    >
      {isDebug && (
        <Suspense fallback={null}>
          <HeroDebugPanel
            timelineRef={timelineRef}
            onChange={setDebugValues}
          />
        </Suspense>
      )}

      {/* Multi-plane Background Stack wrapped in .scene-camera */}
      <div ref={sceneCameraRef} className="scene-camera" aria-hidden="true">
        {/* 1. sky-moon opening close-up layer */}
        {imagesState.skyMoonOk && (
          <div ref={skyMoonRef} className="scene-layer scene-layer--sky-moon">
            <img
              src={withBase('/img/sky-moon.webp')}
              alt=""
              className="scene-img"
              fetchPriority="high"
              loading="eager"
              decoding="async"
            />
          </div>
        )}

        {/* 2. scene-main SKY layer (top ~65%, 0.85x parallax) */}
        <div ref={sceneSkyRef} className="scene-layer scene-layer--sky">
          <picture className="scene-img">
            {imagesState.sceneMainOk && (
              <source
                media="(min-width: 1921px)"
                srcSet={sceneMain2xUrl}
                type="image/webp"
              />
            )}
            <img
              src={sceneMainUrl}
              alt=""
              className="scene-img"
              fetchPriority="high"
              loading="eager"
              decoding="async"
            />
          </picture>
        </div>

        {/* 3. scene-main GROUND layer (bottom ~55%, 1.15x parallax) */}
        <div ref={sceneGroundRef} className="scene-layer scene-layer--ground">
          <picture className="scene-img">
            {imagesState.sceneMainOk && (
              <source
                media="(min-width: 1921px)"
                srcSet={sceneMain2xUrl}
                type="image/webp"
              />
            )}
            <img
              src={sceneMainUrl}
              alt=""
              className="scene-img"
              loading="eager"
              decoding="async"
            />
          </picture>
        </div>

        {/* 4. hero-master finale layer (bats, ghosts & cobwebs) */}
        {imagesState.heroMasterOk && (
          <div
            ref={heroMasterRef}
            className="scene-layer scene-layer--hero-master"
          >
            <img
              src={withBase('/img/hero-master.webp')}
              alt=""
              className="scene-img"
              loading="eager"
              decoding="async"
            />
          </div>
        )}

        {/* Moon glow pulse + inline SVG bat flock (phases 1 & 2) */}
        <div className="hero-moon-glow" />
        {!viewportMode.reducedMotion && <BatFlock batRefs={batRefs} />}

        {/* 5. Drifting fog, vignette & wine color-grade overlay */}
        <div className="scene-atmosphere">
          <div className="hero-color-grade" />
          <div className="hero-color-grade-multiply" />
          <div ref={vignetteRef} className="hero-vignette" />
          <div className="hero-fog-drift hero-fog-drift--slow" />
          <div className="hero-fog-drift hero-fog-drift--alt" />
        </div>

        {/* 6. foreground-fog layer (fastest: 1.35x parallax) */}
        <div ref={foregroundFogRef} className="hero-foreground-fog">
          <img
            src={withBase('/img/foreground-fog.webp')}
            alt=""
            className="hero-foreground-fog-img"
            loading="eager"
            decoding="async"
          />
        </div>
      </div>

      {/* Black fade-in / skip-dissolve veil */}
      <div ref={fadeVeilRef} className="hero-fade-veil" aria-hidden="true" />

      {/* Pointer-fine subtle flashlight */}
      <div className="hero-flashlight" aria-hidden="true" />

      {/* Transparent lazy-loaded React Three Fiber canvas with the 3D hand */}
      {webglOk && (
        <div
          className={`hero-canvas-layer${isDebug ? ' hero-canvas-layer--interactive' : ''}`}
          aria-hidden="true"
        >
          <WebGLErrorBoundary onError={handleWebGLError}>
            <Suspense fallback={null}>
              <HeroCanvas3D
                heroInView={heroInView}
                isMobile={viewportMode.isMobile}
                isTablet={viewportMode.isTablet}
                isDebug={isDebug}
                reducedMotion={viewportMode.reducedMotion}
                debugValues={debugValues}
                motionRef={motionRef}
                pointerRef={pointerRef}
                rendererRef={rendererRef}
                onReady={handleModelReady}
              />
            </Suspense>
          </WebGLErrorBoundary>
        </div>
      )}

      {/* Hero Content Card */}
      <div className="hero-stage">
        <ContentCard
          cardRef={cardRef}
          eyebrowRef={eyebrowRef}
          titleRef={titleRef}
          taglineRef={taglineRef}
          chipsRef={chipsRef}
          ctaRef={ctaRef}
          titleFlickerActive={introComplete}
        />
      </div>

      {/* Skip intro button (bottom right during intro) */}
      <Button
        size="sm"
        className={`hero-skip-btn${introComplete || !assetsReady ? ' hero-skip-btn--hidden' : ''}`}
        onClick={skipIntro}
        tabIndex={introComplete || !assetsReady ? -1 : 0}
        aria-hidden={introComplete || !assetsReady}
      >
        Skip intro
      </Button>

      {/* Minimal poster loader until sky-moon, scene-main, hero-master & hand.glb load */}
      <div
        className={`hero-poster${assetsReady ? ' hero-poster--hidden' : ''}`}
        aria-hidden={assetsReady}
      >
        <img
          src={withBase('/img/hero-master.webp')}
          alt=""
          className="hero-poster-img"
          fetchPriority="high"
          decoding="async"
        />
        <div className="hero-poster-grade" />
        <div className="hero-loader-pill" role="status" aria-live="polite">
          Awakening the Haunt...
        </div>
      </div>
    </section>
  );
}
