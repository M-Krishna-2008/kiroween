import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import gsap from 'gsap';
import { withBase } from '../../config/paths';
import { EVENT, type RuleCard } from '../../content/event';
import { CoffinCard, DEFAULT_MAX_TILT_DEG } from './CoffinCard';
import type { RulesDebugConfig } from './RulesDebug';
import {
  RULES_MAX_PARTICLES,
  RulesParticlesCanvas,
  type RulesParticlesHandle,
} from './RulesParticlesCanvas';
import { type RulesTransitionRefs, useRulesTimeline } from './useRulesTimeline';
import './Rules.css';

const RulesDebugControls = lazy(() =>
  import('./RulesDebug').then((m) => ({ default: m.RulesDebugControls }))
);

const DEFAULT_FLIP_DURATION_S = 1.3;
const DEFAULT_FOG_SPEED = 1.0;
const DEFAULT_FLASH_INTENSITY = 1.0;
const MID_FLIP_SCREEN_FLASH_OPACITY = 0.25;

export function Rules() {
  const isDebug = useMemo(
    () => new URLSearchParams(window.location.search).has('debug'),
    []
  );

  const sectionRef = useRef<HTMLElement>(null);
  const graveyardRef = useRef<HTMLDivElement>(null);
  const lightningRef = useRef<HTMLDivElement>(null);
  const moonGlowRef = useRef<HTMLDivElement>(null);
  const fogBackRef = useRef<HTMLDivElement>(null);
  const fogMidRef = useRef<HTMLDivElement>(null);
  const fogFrontRef = useRef<HTMLDivElement>(null);
  const groundMistRef = useRef<HTMLDivElement>(null);
  const websRef = useRef<HTMLDivElement>(null);
  const headerBlockRef = useRef<HTMLElement>(null);
  const cardRefs = useRef<(HTMLDivElement | null)[]>([]);
  const flipFlashRef = useRef<HTMLDivElement>(null);
  const flipVignetteRef = useRef<HTMLDivElement>(null);
  const particlesRef = useRef<RulesParticlesHandle>(null);

  const [openCardId, setOpenCardId] = useState<RuleCard['id'] | null>(null);
  const [isAnimating, setIsAnimating] = useState(false);
  const animatingCountRef = useRef(0);
  const [prefs, setPrefs] = useState(() => ({
    reducedMotion: window.matchMedia('(prefers-reduced-motion: reduce)').matches,
    finePointer: window.matchMedia('(pointer: fine)').matches,
  }));
  const [debugCfg, setDebugCfg] = useState<RulesDebugConfig>({
    fogSpeed: DEFAULT_FOG_SPEED,
    flashIntensity: DEFAULT_FLASH_INTENSITY,
    maxTilt: DEFAULT_MAX_TILT_DEG,
    flipDuration: DEFAULT_FLIP_DURATION_S,
    particleCount: 26,
  });

  useEffect(() => {
    const motionMq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const pointerMq = window.matchMedia('(pointer: fine)');
    const sync = () => {
      setPrefs({
        reducedMotion: motionMq.matches,
        finePointer: pointerMq.matches,
      });
    };
    motionMq.addEventListener('change', sync);
    pointerMq.addEventListener('change', sync);
    return () => {
      motionMq.removeEventListener('change', sync);
      pointerMq.removeEventListener('change', sync);
    };
  }, []);

  // Close open coffin card with Escape when idle
  useEffect(() => {
    if (!openCardId) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isAnimating) {
        setOpenCardId(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [openCardId, isAnimating]);

  const handlePhase3Bats = useCallback(() => {
    particlesRef.current?.triggerDistantBats();
  }, []);

  const transitionRefs = useMemo<RulesTransitionRefs>(
    () => ({
      sectionRef,
      graveyardRef,
      lightningRef,
      moonGlowRef,
      fogBackRef,
      fogMidRef,
      fogFrontRef,
      groundMistRef,
      websRef,
      headerBlockRef,
      cardRefs,
    }),
    []
  );

  useRulesTimeline({
    refs: transitionRefs,
    reducedMotion: prefs.reducedMotion,
    fogSpeedMult: isDebug ? debugCfg.fogSpeed : DEFAULT_FOG_SPEED,
    flashIntensity: isDebug ? debugCfg.flashIntensity : DEFAULT_FLASH_INTENSITY,
    onPhase3Bats: handlePhase3Bats,
  });

  const handleRequestToggle = useCallback((id: RuleCard['id']) => {
    setOpenCardId((prev) => (prev === id ? null : id));
  }, []);

  const handleFlipPhaseStart = useCallback(() => {
    animatingCountRef.current += 1;
    setIsAnimating(true);
  }, []);

  const handleFlipPhaseEnd = useCallback(() => {
    animatingCountRef.current = Math.max(0, animatingCountRef.current - 1);
    if (animatingCountRef.current === 0) {
      setIsAnimating(false);
    }
  }, []);

  const handleMidFlipBurst = useCallback(
    (btnEl: HTMLElement) => {
      particlesRef.current?.emitFlipBurst(
        btnEl,
        isDebug ? debugCfg.particleCount : 26
      );

      if (prefs.reducedMotion) return;

      // Screen-wide crimson flash overlay (0 -> 0.25 -> 0) + vignette squeeze + background push
      if (flipFlashRef.current) {
        gsap.fromTo(
          flipFlashRef.current,
          { opacity: 0 },
          {
            keyframes: [
              { opacity: MID_FLIP_SCREEN_FLASH_OPACITY, duration: 0.08, ease: 'power2.out' },
              { opacity: 0, duration: 0.26, ease: 'power2.in' },
            ],
            overwrite: 'auto',
          }
        );
      }

      if (flipVignetteRef.current) {
        gsap.fromTo(
          flipVignetteRef.current,
          { opacity: 0, scale: 1.06 },
          {
            keyframes: [
              { opacity: 0.72, scale: 0.96, duration: 0.14, ease: 'power2.out' },
              { opacity: 0, scale: 1.04, duration: 0.35, ease: 'power2.in' },
            ],
            overwrite: 'auto',
          }
        );
      }

      if (graveyardRef.current) {
        gsap.fromTo(
          graveyardRef.current,
          { scale: 1.03, y: 0 },
          {
            keyframes: [
              { scale: 1.06, y: -8, duration: 0.16, ease: 'power2.out' },
              { scale: 1.03, y: 0, duration: 0.42, ease: 'power2.inOut' },
            ],
            overwrite: 'auto',
          }
        );
      }
    },
    [isDebug, debugCfg.particleCount, prefs.reducedMotion]
  );

  const handleHoverChange = useCallback((btnEl: HTMLElement | null) => {
    particlesRef.current?.setHoverTarget(btnEl);
  }, []);

  return (
    <section
      id="rules"
      ref={sectionRef}
      className="rules"
      aria-labelledby="rules-heading"
    >
      {isDebug && (
        <Suspense fallback={null}>
          <RulesDebugControls onChange={setDebugCfg} />
        </Suspense>
      )}

      {/* Seamless pure #000000 top blend gradient from Registration */}
      <div className="rules-top-seam" aria-hidden="true" />

      {/* Phase 1 Darkened Graveyard Silhouette + Lightning Flash */}
      <div className="rules-backdrop" aria-hidden="true">
        <div ref={graveyardRef} className="rules-graveyard">
          <img
            src={withBase('/img/scene-main.webp')}
            alt=""
            className="rules-graveyard-img"
            loading="lazy"
            decoding="async"
          />
          <div className="rules-graveyard-grade" />
        </div>

        {/* Distant crimson moon glow behind coffin altar */}
        <div ref={moonGlowRef} className="rules-moon-glow" />

        {/* Phase 2: Three horizontal parallax fog bands */}
        <div ref={fogBackRef} className="rules-fog rules-fog--back" />
        <div ref={fogMidRef} className="rules-fog rules-fog--mid" />
        <div ref={fogFrontRef} className="rules-fog rules-fog--front">
          <img
            src={withBase('/img/foreground-fog.webp')}
            alt=""
            className="rules-fog-img"
            loading="lazy"
            decoding="async"
          />
        </div>

        {/* Ground mist along bottom edge behind resting coffins */}
        <div ref={groundMistRef} className="rules-ground-mist" />

        {/* Phase 3: Top-corner cobwebs */}
        <div ref={websRef} className="rules-corner-webs">
          <img
            src={withBase('/img/sky-webs.webp')}
            alt=""
            className="rules-webs-img"
            loading="lazy"
            decoding="async"
          />
        </div>

        {/* Phase 1 Lightning Overlay + Mid-flip Transient Flash & Vignette */}
        <div ref={lightningRef} className="rules-lightning-flash" />
        <div ref={flipFlashRef} className="rules-flip-flash" />
        <div ref={flipVignetteRef} className="rules-flip-vignette" />
      </div>

      {/* Single shared 2D particle canvas capped at <= 60 particles */}
      <RulesParticlesCanvas
        ref={particlesRef}
        sectionRef={sectionRef}
        reducedMotion={prefs.reducedMotion}
        maxParticles={RULES_MAX_PARTICLES}
      />

      <div className="rules-inner">
        <header ref={headerBlockRef} className="rules-header">
          <h2 id="rules-heading" className="rules-heading">
            {EVENT.rules.title}
          </h2>
          <p className="rules-sub">{EVENT.rules.sub}</p>
          <p className="rules-note">
            {EVENT.rules.notePrefix}
            <a
              href={EVENT.rules.noteHref}
              className="rules-note-link"
              target="_blank"
              rel="noopener noreferrer"
            >
              {EVENT.rules.noteLinkLabel}
            </a>
          </p>
        </header>

        <div className="rules-deck" role="group" aria-label="Hackathon rule cards">
          {EVENT.rules.cards.map((card, idx) => (
            <CoffinCard
              key={card.id}
              card={card}
              index={idx}
              isFlipped={openCardId === card.id}
              anyFlipped={openCardId !== null}
              isAnimating={isAnimating}
              reducedMotion={prefs.reducedMotion}
              finePointer={prefs.finePointer}
              maxTiltDeg={isDebug ? debugCfg.maxTilt : DEFAULT_MAX_TILT_DEG}
              flipDurationS={
                isDebug ? debugCfg.flipDuration : DEFAULT_FLIP_DURATION_S
              }
              entranceRef={(el) => {
                cardRefs.current[idx] = el;
              }}
              onRequestToggle={handleRequestToggle}
              onFlipPhaseStart={handleFlipPhaseStart}
              onFlipPhaseEnd={handleFlipPhaseEnd}
              onMidFlipBurst={handleMidFlipBurst}
              onHoverChange={handleHoverChange}
            />
          ))}
        </div>
      </div>
    </section>
  );
}
