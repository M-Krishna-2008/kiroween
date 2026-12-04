import { lazy, Suspense, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { withBase } from '../../config/paths';
import { EVENT } from '../../content/event';
import { BatTide, type BatTideState } from './BatTide';
import { RegistrationForm } from './RegistrationForm';
import {
  BAT_COUNT_DESKTOP,
  BAT_COUNT_MOBILE,
  BAT_COUNT_TABLET,
  DEFAULT_RAGGED_EDGE_PX,
  useDatesToRegTransition,
  type RegTransitionRefs,
} from './useDatesToRegTransition';
import './Registration.css';

const RegistrationDebugControls = lazy(() =>
  import('./RegistrationDebug').then((m) => ({
    default: m.RegistrationDebugControls,
  }))
);

interface RegEmber {
  readonly id: number;
  readonly x: string;
  readonly y: string;
  readonly size: string;
  readonly dur: string;
  readonly delay: string;
  readonly driftX: string;
  readonly color: string;
}

const REG_EMBERS: readonly RegEmber[] = Array.from({ length: 14 }, (_, i) => ({
  id: i,
  x: `${6 + ((i * 29) % 88)}%`,
  y: `${18 + ((i * 23) % 72)}%`,
  size: `${2 + (i % 3)}px`,
  dur: `${6 + (i % 5) * 1.3}s`,
  delay: `${-((i * 1.4) % 8).toFixed(2)}s`,
  driftX: `${(i % 2 === 0 ? 1 : -1) * (10 + (i % 3) * 6)}px`,
  color: i % 3 === 0 ? '#e0182d' : '#ff7a18',
}));

export function Registration() {
  const isDebug = useMemo(
    () => new URLSearchParams(window.location.search).has('debug'),
    []
  );

  const sectionRef = useRef<HTMLElement>(null);
  const videoStageRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const orangeGlowRef = useRef<HTMLDivElement>(null);
  const captionRef = useRef<HTMLParagraphElement>(null);
  const cardRef = useRef<HTMLDivElement>(null);
  const headingBlockRef = useRef<HTMLDivElement>(null);
  const fieldRowRefs = useRef<(HTMLElement | null)[]>([]);

  const tideStateRef = useRef<BatTideState>({
    progress: 0,
    active: false,
  });

  const [reducedMotion, setReducedMotion] = useState(
    () => window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );
  const [videoError, setVideoError] = useState(false);
  const [fallbackMode, setFallbackMode] = useState(false);
  const [debugCfg, setDebugCfg] = useState({
    batCount: BAT_COUNT_DESKTOP,
    raggedHeightPx: DEFAULT_RAGGED_EDGE_PX,
    igniteDelayS: 0,
  });

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Play portrait pumpkin video ONLY while section is in view and tab is visible
  useEffect(() => {
    const videoEl = videoRef.current;
    const sectionEl = sectionRef.current;
    if (!videoEl || !sectionEl || reducedMotion || videoError) return;

    let isVisible = false;
    const syncPlayback = () => {
      if (isVisible && !document.hidden) {
        videoEl.play().catch(() => {});
      } else {
        videoEl.pause();
      }
    };

    const io = new IntersectionObserver(
      (entries) => {
        isVisible = entries.some((entry) => entry.isIntersecting);
        syncPlayback();
      },
      { threshold: 0.05 }
    );
    io.observe(sectionEl);
    document.addEventListener('visibilitychange', syncPlayback);

    return () => {
      io.disconnect();
      document.removeEventListener('visibilitychange', syncPlayback);
      videoEl.pause();
    };
  }, [reducedMotion, videoError]);

  const handleFallback = useCallback(() => {
    setFallbackMode(true);
  }, []);

  const transitionRefs = useMemo<RegTransitionRefs>(
    () => ({
      sectionRef,
      videoStageRef,
      orangeGlowRef,
      captionRef,
      cardRef,
      headingBlockRef,
      fieldRowRefs,
    }),
    []
  );

  useDatesToRegTransition({
    refs: transitionRefs,
    tideStateRef,
    reducedMotion,
    igniteDelayOverrideS: isDebug ? debugCfg.igniteDelayS : 0,
  });

  return (
    <>
      {isDebug && (
        <Suspense fallback={null}>
          <RegistrationDebugControls onChange={setDebugCfg} />
        </Suspense>
      )}

      <BatTide
        tideStateRef={tideStateRef}
        batCountDesktop={isDebug ? debugCfg.batCount : BAT_COUNT_DESKTOP}
        batCountTablet={BAT_COUNT_TABLET}
        batCountMobile={BAT_COUNT_MOBILE}
        raggedHeightPx={isDebug ? debugCfg.raggedHeightPx : DEFAULT_RAGGED_EDGE_PX}
        reducedMotion={reducedMotion}
        onFallback={handleFallback}
      />

      <section
        id="register"
        ref={sectionRef}
        className={`registration${fallbackMode ? ' registration--fallback-seam' : ''}`}
        aria-labelledby="reg-heading"
      >
        {fallbackMode && <div className="reg-fallback-gradient" aria-hidden="true" />}

        {/* Faint orange/red embers drifting upward in pure #000000 darkness */}
        <div className="reg-embers" aria-hidden="true">
          {REG_EMBERS.map((ember) => (
            <span
              key={ember.id}
              className="reg-ember"
              style={
                {
                  '--rx': ember.x,
                  '--ry': ember.y,
                  '--rsize': ember.size,
                  '--rdur': ember.dur,
                  '--rdelay': ember.delay,
                  '--rdrift': ember.driftX,
                  '--rcolor': ember.color,
                } as React.CSSProperties
              }
            />
          ))}
        </div>

        <div className="reg-container">
          {/* Left (~42%): Portrait Pumpkin Video melting into #000000 */}
          <div className="reg-video-col">
            <div ref={orangeGlowRef} className="reg-orange-glow" aria-hidden="true" />
            <div ref={videoStageRef} className="reg-video-stage">
              {!reducedMotion && !videoError ? (
                <video
                  ref={videoRef}
                  className="reg-video"
                  poster={withBase('/img/pumpkins-poster.webp')}
                  muted
                  loop
                  playsInline
                  autoPlay
                  preload="metadata"
                  onError={() => setVideoError(true)}
                >
                  <source src={withBase('/video/pumpkins.webm')} type="video/webm" />
                  <source src={withBase('/video/pumpkins.mp4')} type="video/mp4" />
                </video>
              ) : (
                <img
                  src={withBase('/img/pumpkins-poster.webp')}
                  alt=""
                  className="reg-video reg-video--poster"
                  loading="lazy"
                  decoding="async"
                />
              )}
            </div>
            <p ref={captionRef} className="reg-video-caption">
              {EVENT.registration.videoCaption}
            </p>
          </div>

          {/* Right (~58%): Dark Glass Registration Card */}
          <div className="reg-form-col">
            <RegistrationForm
              ref={cardRef}
              reducedMotion={reducedMotion}
              headingBlockRef={headingBlockRef}
              fieldRowRefs={fieldRowRefs}
            />
          </div>
        </div>
      </section>
    </>
  );
}
