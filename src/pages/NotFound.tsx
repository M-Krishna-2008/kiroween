import { type MouseEvent, useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';
import { Button } from '../components/Button';
import { toAppPath, withBase } from '../config/paths';
import { EVENT } from '../content/event';
import handFramesMeta from '../content/handFrames.json';
import { SkullHandle, SkullZero } from './SkullZero';
import { ActiveTaunt, TauntBubble, TauntVariant } from './TauntBubble';
import './NotFound.css';

// ============================================================================
// Named 404 Hand Brain, Skull Taunts & Atmosphere Constants
// ============================================================================
export const HAND_FPS = 10;
export const HAND_FPS_FLEE_MAX = 18;
export const PATROL_SPEED_PX_S = 185;
export const PATROL_PAUSE_S = 0.6;
export const LANE_PAD_PX = 16;

export const ALERT_RADIUS_PX = 240;
export const FLEE_RADIUS_PX = 170;
export const CHASE_SPEED_PX_S = 600;
export const ALERT_DURATION_S = 0.25;
export const ALERT_HOP_PX = 14;
export const ALERT_SCALE_BOOST = 0.08;

export const FLEE_SPEED_MIN_PX_S = 260;
export const FLEE_SPEED_MAX_PX_S = 720;
export const FLEE_EXIT_HYSTERESIS_MULT = 1.2;
export const FLEE_MIN_DURATION_S = 0.28;

export const CORNER_PANIC_MS = 700;
export const CORNER_JITTER_PX = 3.5;
export const CORNER_JUMP_S = 0.6;
export const CORNER_JUMP_PEAK_PX = 145;
export const CORNER_JUMP_CLEARANCE_PX = 165;
export const CORNER_FREEZE_S = 1.2;
export const CORNER_FREEZE_DROP_PX = 16;
export const CORNER_THREATEN_S = 0.6;
export const CORNER_DASH_S = 0.45;
export const CORNER_DASH_SPEED_PX_S = 720;

export const CAUGHT_HOLD_S = 1.2;
export const CAUGHT_SQUASH_S = 0.35;
export const CAUGHT_POPUP_S = 0.25;
export const RECOVER_BRUSH_S = 0.35;
export const RECOVER_DIZZY_S = 0.8;
export const RECOVER_DIZZY_CHANCE = 0.2;
export const RECOVER_RUN_SPEED_PX_S = 440;
export const RECOVER_CALM_S = 2.5;
export const REACTION_COOLDOWN_S = 0.5;

export const EASTER_EGG_CATCHES = 5;
export const EASTER_EGG_SIT_S = 3.0;
export const EASTER_EGG_CTA_GAP_PX = 16;

export const SKULL_ANGRY_CLICKS = 5;
export const SKULL_ANGRY_WINDOW_MS = 4000;
export const SKULL_ANGRY_HOLD_MS = 1800;
export const CTA_WIGGLE_DURATION_S = 0.48;
export const CTA_WIGGLE_OFFSET_PX = 5;
export const CTA_WIGGLE_ROT_DEG = 2.5;

export const HAND_BOB_PX = 5;
export const HAND_FLEE_BOB_PX = 7;
export const HAND_SINGLE_HOP_MS = 120;
export const REDUCED_STATIC_CATCH_MS = 1200;

export const FRAME_DT_MAX_S = 0.05;
export const POINTER_SPEED_EMA_ALPHA = 0.35;
export const POINTER_SPEED_DECAY_RATE = 8;
export const POINTER_MAX_INSTANT_PX_S = 4500;
export const TOUCH_DIRECT_SUPPRESS_MS = 220;

const DOCUMENT_404_TITLE = '404 | Lost in the crypt';

type HandState = 'PATROL' | 'ALERT' | 'FLEE' | 'CORNERED' | 'CAUGHT' | 'RECOVER';
type CornerOption = 'jump' | 'dead' | 'threaten';
type CornerStage = 'panic' | 'jump' | 'dead' | 'threaten' | 'dash';
type RecoverStage = 'brush' | 'dizzy' | 'calm';

const CORNER_OPTIONS: readonly CornerOption[] = ['jump', 'dead', 'threaten'];

interface LayoutCache {
  winW: number;
  winH: number;
  trackLeft: number;
  trackTop: number;
  trackW: number;
  trackH: number;
  handW: number;
  handH: number;
  ctaLeft: number;
  ctaTop: number;
  ctaW: number;
  ctaH: number;
  minX: number;
  maxX: number;
}

interface PointerCache {
  hasValue: boolean;
  x: number;
  y: number;
  prevX: number;
  prevY: number;
  vx: number;
  vy: number;
  speedPxS: number;
  lastMoveMs: number;
  suppressUntilMs: number;
}

interface ActionProxy {
  x: number;
  y: number;
  rot: number;
  scaleX: number;
  scaleY: number;
}

interface HandBrain {
  state: HandState;
  stateElapsedS: number;
  cooldownRemainingS: number;
  x: number;
  y: number;
  facingLeft: boolean;
  patrolPauseRemainingS: number;
  animPhase: number;
  lastFrameIdx: number;
  cornerTimerMs: number;
  cornerAtLeft: boolean;
  cornerStage: CornerStage;
  lastCornerOption: CornerOption | null;
  jumpInFlight: boolean;
  catchCount: number;
  lastHandLineIdx: number;
  caughtDurationS: number;
  caughtIsSeatEgg: boolean;
  recoverStage: RecoverStage;
  recoverRollDizzy: boolean;
  recoverCalmElapsedS: number;
  recoverStartY: number;
  recoverDir: 1 | -1;
}

interface NfEmber {
  readonly id: number;
  readonly x: string;
  readonly y: string;
  readonly size: string;
  readonly dur: string;
  readonly delay: string;
  readonly color: string;
}

const NF_EMBERS: readonly NfEmber[] = Array.from({ length: 10 }, (_, i) => ({
  id: i,
  x: `${10 + ((i * 33) % 80)}%`,
  y: `${24 + ((i * 29) % 60)}%`,
  size: `${2 + (i % 3)}px`,
  dur: `${6 + (i % 4) * 1.3}s`,
  delay: `${-((i * 1.4) % 6).toFixed(2)}s`,
  color: i % 3 === 0 ? '#ff7a18' : '#e0182d',
}));

function CornerCobwebSvg({ className }: { className: string }) {
  return (
    <svg
      className={className}
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.2"
      aria-hidden="true"
    >
      <path d="M120 0 L0 12 M120 0 L28 52 M120 0 L68 92 M120 0 L108 120" />
      <path d="M96 2 C92 18 98 28 118 32" />
      <path d="M70 5 C65 36 80 56 116 62" />
      <path d="M40 8 C38 56 64 84 114 94" />
    </svg>
  );
}

interface NotFoundProps {
  onNavigateHome: () => void;
}

export function NotFound({ onNavigateHome }: NotFoundProps) {
  const pageRef = useRef<HTMLDivElement>(null);
  const trackRef = useRef<HTMLDivElement>(null);
  const runnerRef = useRef<HTMLDivElement>(null);
  const handBtnRef = useRef<HTMLButtonElement>(null);
  const flipRef = useRef<HTMLDivElement>(null);
  const poseRef = useRef<HTMLDivElement>(null);
  const bobRef = useRef<HTMLDivElement>(null);
  const spriteRef = useRef<HTMLDivElement>(null);
  const ctaRef = useRef<HTMLDivElement>(null);

  const skullHandleRef = useRef<SkullHandle | null>(null);
  const handNormXRef = useRef(0);
  const handRunningRef = useRef(false);
  const skullTrackingHandRef = useRef(false);

  const layoutRef = useRef<LayoutCache>({
    winW: 1440,
    winH: 900,
    trackLeft: 0,
    trackTop: 720,
    trackW: 1440,
    trackH: 130,
    handW: 108,
    handH: 120,
    ctaLeft: 620,
    ctaTop: 580,
    ctaW: 200,
    ctaH: 56,
    minX: LANE_PAD_PX,
    maxX: 1316,
  });

  const pointerRef = useRef<PointerCache>({
    hasValue: false,
    x: 0,
    y: 0,
    prevX: 0,
    prevY: 0,
    vx: 0,
    vy: 0,
    speedPxS: 0,
    lastMoveMs: 0,
    suppressUntilMs: 0,
  });

  const actionProxyRef = useRef<ActionProxy>({
    x: 0,
    y: 0,
    rot: 0,
    scaleX: 1,
    scaleY: 1,
  });

  const brainRef = useRef<HandBrain>({
    state: 'PATROL',
    stateElapsedS: 0,
    cooldownRemainingS: 0,
    x: LANE_PAD_PX,
    y: 0,
    facingLeft: false,
    patrolPauseRemainingS: 0,
    animPhase: 0,
    lastFrameIdx: 0,
    cornerTimerMs: 0,
    cornerAtLeft: true,
    cornerStage: 'panic',
    lastCornerOption: null,
    jumpInFlight: false,
    catchCount: 0,
    lastHandLineIdx: -1,
    caughtDurationS: CAUGHT_HOLD_S,
    caughtIsSeatEgg: false,
    recoverStage: 'brush',
    recoverRollDizzy: false,
    recoverCalmElapsedS: 0,
    recoverStartY: 0,
    recoverDir: 1,
  });

  const cornerTlRef = useRef<gsap.core.Timeline | null>(null);
  const caughtTlRef = useRef<gsap.core.Timeline | null>(null);
  const ctaWiggleTlRef = useRef<gsap.core.Timeline | null>(null);
  const skullClickTimesRef = useRef<number[]>([]);
  const skullLineIdxRef = useRef(0);
  const angryTimerRef = useRef<number | null>(null);
  const reducedCatchTimerRef = useRef<number | null>(null);
  const tauntIdSeqRef = useRef(0);

  const [reducedMotion, setReducedMotion] = useState(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );
  const [tabHidden, setTabHidden] = useState(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [inView, setInView] = useState(true);
  const [handImgFailed, setHandImgFailed] = useState(false);
  const [viewportW, setViewportW] = useState(() =>
    typeof window !== 'undefined' ? window.innerWidth || 1440 : 1440
  );

  const [handDizzy, setHandDizzy] = useState(false);
  const [handDustActive, setHandDustActive] = useState(false);
  const [reducedScared, setReducedScared] = useState(false);
  const [reducedCaught, setReducedCaught] = useState(false);
  const [skullAngry, setSkullAngry] = useState(false);
  const [taunt, setTaunt] = useState<ActiveTaunt | null>(null);

  const frameCount = Math.max(0, Math.round(Number(handFramesMeta.frames) || 0));
  const frameRatio =
    (Number(handFramesMeta.w) || 220) / Math.max(1, Number(handFramesMeta.h) || 256);

  const showTaunt = useCallback(
    (text: string, anchorX: number, anchorY: number, variant: TauntVariant) => {
      tauntIdSeqRef.current += 1;
      setTaunt({
        id: tauntIdSeqRef.current,
        text,
        anchorX,
        anchorY,
        variant,
      });
    },
    []
  );

  const handleTauntDismiss = useCallback((id: number) => {
    setTaunt((prev) => (prev && prev.id === id ? null : prev));
  }, []);

  const syncLayoutCache = useCallback(() => {
    const winW = window.innerWidth || 1440;
    const winH = window.innerHeight || 900;
    setViewportW(winW);

    const track = trackRef.current;
    const runner = runnerRef.current;
    const cta = ctaRef.current;

    const tr = track?.getBoundingClientRect();
    const rr = runner?.getBoundingClientRect();
    const cr = cta?.getBoundingClientRect();

    const trackLeft = tr ? tr.left : 0;
    const trackTop = tr ? tr.top : winH - 160;
    const trackW = Math.max(120, tr ? tr.width : winW);
    const trackH = Math.max(60, tr ? tr.height : 120);
    const handW = Math.max(48, rr ? rr.width : 108);
    const handH = Math.max(48, rr ? rr.height : 120);
    const ctaLeft = cr ? cr.left : winW * 0.5 - 100;
    const ctaTop = cr ? cr.top : winH * 0.65;
    const ctaW = cr ? cr.width : 200;
    const ctaH = cr ? cr.height : 56;
    const minX = LANE_PAD_PX;
    const maxX = Math.max(LANE_PAD_PX, trackW - handW - LANE_PAD_PX);

    layoutRef.current = {
      winW,
      winH,
      trackLeft,
      trackTop,
      trackW,
      trackH,
      handW,
      handH,
      ctaLeft,
      ctaTop,
      ctaW,
      ctaH,
      minX,
      maxX,
    };

    const brain = brainRef.current;
    if (brain.x < minX) brain.x = minX;
    if (brain.x > maxX) brain.x = maxX;
  }, []);

  // Set page title & <meta name="robots" content="noindex"> while 404 view is active
  useEffect(() => {
    const prevTitle = document.title;
    document.title = DOCUMENT_404_TITLE;

    let metaRobots = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    let created = false;
    const prevContent = metaRobots?.getAttribute('content') ?? null;

    if (!metaRobots) {
      metaRobots = document.createElement('meta');
      metaRobots.name = 'robots';
      document.head.appendChild(metaRobots);
      created = true;
    }
    metaRobots.setAttribute('content', 'noindex');

    return () => {
      document.title = prevTitle;
      if (created && metaRobots?.parentNode) {
        metaRobots.parentNode.removeChild(metaRobots);
      } else if (metaRobots) {
        if (prevContent === null) metaRobots.removeAttribute('content');
        else metaRobots.setAttribute('content', prevContent);
      }
    };
  }, []);

  // Probe hand sprite atlas silently once (hide hand cleanly if image fails to load)
  useEffect(() => {
    if (frameCount === 0) return;
    let cancelled = false;
    const probe = new Image();
    probe.onload = () => {
      if (!cancelled) setHandImgFailed(false);
    };
    probe.onerror = () => {
      if (!cancelled) setHandImgFailed(true);
    };
    probe.src = withBase('/img/hand-run.webp');
    return () => {
      cancelled = true;
    };
  }, [frameCount]);

  // Motion, tab visibility, offscreen IntersectionObserver & ResizeObserver cache
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const syncMotion = () => setReducedMotion(mq.matches);
    const syncVisibility = () => setTabHidden(document.hidden);

    mq.addEventListener('change', syncMotion);
    document.addEventListener('visibilitychange', syncVisibility);

    const initRaf = window.requestAnimationFrame(syncLayoutCache);
    window.addEventListener('resize', syncLayoutCache, { passive: true });
    window.addEventListener('scroll', syncLayoutCache, { passive: true });
    document.fonts?.ready?.then(syncLayoutCache).catch(() => {});

    const ro =
      typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(() => syncLayoutCache())
        : null;
    if (trackRef.current) ro?.observe(trackRef.current);
    if (runnerRef.current) ro?.observe(runnerRef.current);
    if (ctaRef.current) ro?.observe(ctaRef.current);
    if (pageRef.current) ro?.observe(pageRef.current);

    const el = pageRef.current;
    const io =
      el && typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => setInView(entries.some((entry) => entry.isIntersecting)),
            { threshold: 0.01 }
          )
        : null;
    if (el) io?.observe(el);

    return () => {
      window.cancelAnimationFrame(initRaf);
      mq.removeEventListener('change', syncMotion);
      document.removeEventListener('visibilitychange', syncVisibility);
      window.removeEventListener('resize', syncLayoutCache);
      window.removeEventListener('scroll', syncLayoutCache);
      ro?.disconnect();
      io?.disconnect();
    };
  }, [syncLayoutCache]);

  const pickHandLine = useCallback(() => {
    const lines = EVENT.notFound.handLines;
    if (lines.length <= 1) return lines[0] ?? '';
    const brain = brainRef.current;
    let idx = Math.floor(Math.random() * lines.length);
    if (idx === brain.lastHandLineIdx) {
      idx = (idx + 1) % lines.length;
    }
    brain.lastHandLineIdx = idx;
    return lines[idx];
  }, []);

  const pickNonRepeatingCornerOption = useCallback((lastOpt: CornerOption | null): CornerOption => {
    const first = CORNER_OPTIONS[0] === lastOpt ? CORNER_OPTIONS[1] : CORNER_OPTIONS[0];
    let second = CORNER_OPTIONS[2];
    if (second === lastOpt || second === first) {
      second = CORNER_OPTIONS[1] === lastOpt ? CORNER_OPTIONS[2] : CORNER_OPTIONS[1];
    }
    return Math.random() < 0.5 ? first : second;
  }, []);

  // Pointer & touch listeners (passive, cached geometry only)
  useEffect(() => {
    const pageActive = !tabHidden && inView;
    if (!pageActive) return;

    const updateReducedProximity = (clientX: number, clientY: number) => {
      if (!reducedMotion) return;
      const L = layoutRef.current;
      const centerX = L.trackLeft + L.trackW * 0.5;
      const centerY = L.trackTop + L.trackH - L.handH * 0.5;
      const dist = Math.hypot(centerX - clientX, centerY - clientY);
      setReducedScared(dist <= ALERT_RADIUS_PX);
    };

    const onPointerMove = (e: PointerEvent) => {
      const p = pointerRef.current;
      const now = performance.now();
      if (!p.hasValue) {
        p.hasValue = true;
        p.x = e.clientX;
        p.y = e.clientY;
        p.prevX = e.clientX;
        p.prevY = e.clientY;
        p.vx = 0;
        p.vy = 0;
        p.speedPxS = 0;
        p.lastMoveMs = now;
      } else {
        const dtSec = Math.max(0.004, (now - p.lastMoveMs) / 1000);
        let instVx = (e.clientX - p.x) / dtSec;
        let instVy = (e.clientY - p.y) / dtSec;
        const mag = Math.hypot(instVx, instVy);
        if (mag > POINTER_MAX_INSTANT_PX_S) {
          const clampRatio = POINTER_MAX_INSTANT_PX_S / mag;
          instVx *= clampRatio;
          instVy *= clampRatio;
        }
        p.vx = p.vx * (1 - POINTER_SPEED_EMA_ALPHA) + instVx * POINTER_SPEED_EMA_ALPHA;
        p.vy = p.vy * (1 - POINTER_SPEED_EMA_ALPHA) + instVy * POINTER_SPEED_EMA_ALPHA;
        p.speedPxS = Math.hypot(p.vx, p.vy);
        p.prevX = p.x;
        p.prevY = p.y;
        p.x = e.clientX;
        p.y = e.clientY;
        p.lastMoveMs = now;
      }
      updateReducedProximity(e.clientX, e.clientY);
    };

    const onTouch = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const t = e.touches[0];
      const p = pointerRef.current;
      const now = performance.now();
      const targetNode = e.target as Node | null;
      const touchingHand =
        Boolean(handBtnRef.current && targetNode && handBtnRef.current.contains(targetNode));

      if (touchingHand && e.type === 'touchstart') {
        p.suppressUntilMs = now + TOUCH_DIRECT_SUPPRESS_MS;
      }

      if (!p.hasValue || e.type === 'touchstart') {
        p.hasValue = true;
        p.x = t.clientX;
        p.y = t.clientY;
        p.prevX = t.clientX;
        p.prevY = t.clientY;
        p.vx = 0;
        p.vy = 0;
        p.speedPxS = 0;
        p.lastMoveMs = now;
      } else {
        const dtSec = Math.max(0.004, (now - p.lastMoveMs) / 1000);
        const instVx = (t.clientX - p.x) / dtSec;
        const instVy = (t.clientY - p.y) / dtSec;
        p.vx = p.vx * (1 - POINTER_SPEED_EMA_ALPHA) + instVx * POINTER_SPEED_EMA_ALPHA;
        p.vy = p.vy * (1 - POINTER_SPEED_EMA_ALPHA) + instVy * POINTER_SPEED_EMA_ALPHA;
        p.speedPxS = Math.hypot(p.vx, p.vy);
        p.x = t.clientX;
        p.y = t.clientY;
        p.lastMoveMs = now;
      }
      updateReducedProximity(t.clientX, t.clientY);
    };

    const onLeave = () => {
      const p = pointerRef.current;
      p.hasValue = false;
      p.vx = 0;
      p.vy = 0;
      p.speedPxS = 0;
      if (reducedMotion) setReducedScared(false);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('touchstart', onTouch, { passive: true });
    window.addEventListener('touchmove', onTouch, { passive: true });
    document.addEventListener('mouseleave', onLeave);
    window.addEventListener('blur', onLeave);

    return () => {
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('touchstart', onTouch);
      window.removeEventListener('touchmove', onTouch);
      document.removeEventListener('mouseleave', onLeave);
      window.removeEventListener('blur', onLeave);
    };
  }, [tabHidden, inView, reducedMotion]);

  // Helper to apply one sprite frame without React allocations
  const applySpriteFrame = useCallback(
    (spriteEl: HTMLDivElement | null, frameIdx: number) => {
      if (!spriteEl || frameCount <= 1) return;
      const denom = Math.max(1, frameCount - 1);
      spriteEl.style.backgroundPositionX = `${((frameIdx % frameCount) / denom) * 100}%`;
    },
    [frameCount]
  );

  // Single gsap.ticker loop for the Hand Brain state machine (no per-frame allocations)
  useEffect(() => {
    const pageActive = !tabHidden && inView;
    const runnerEl = runnerRef.current;
    const flipEl = flipRef.current;
    const poseEl = poseRef.current;
    const spriteEl = spriteRef.current;

    if (!pageActive || reducedMotion || handImgFailed || frameCount === 0 || !runnerEl) {
      handRunningRef.current = false;
      skullTrackingHandRef.current = false;
      setHandDustActive(false);
      setHandDizzy(false);
      cornerTlRef.current?.kill();
      caughtTlRef.current?.kill();
      if (runnerEl) runnerEl.style.transform = '';
      if (flipEl) flipEl.style.transform = '';
      if (poseEl) poseEl.style.transform = '';
      return;
    }

    const brain = brainRef.current;
    const proxy = actionProxyRef.current;
    const LInit = layoutRef.current;
    if (brain.x < LInit.minX || brain.x > LInit.maxX) {
      brain.x = (LInit.minX + LInit.maxX) * 0.5;
    }

    let prevTickSec = gsap.ticker.time;
    let lastDustUi = false;
    let lastDizzyUi = false;
    let wasLookingAtHand = false;

    const setDustUi = (active: boolean) => {
      if (active !== lastDustUi) {
        lastDustUi = active;
        setHandDustActive(active);
      }
    };

    const setDizzyUi = (active: boolean) => {
      if (active !== lastDizzyUi) {
        lastDizzyUi = active;
        setHandDizzy(active);
      }
    };

    const startCornerSubAction = (option: CornerOption) => {
      cornerTlRef.current?.kill();
      const L = layoutRef.current;
      const p = pointerRef.current;
      const atLeft = brain.x <= (L.minX + L.maxX) * 0.5;
      brain.cornerAtLeft = atLeft;
      brain.cornerStage = option;
      brain.stateElapsedS = 0;

      if (option === 'jump') {
        brain.jumpInFlight = true;
        const rawTarget = atLeft
          ? Math.max(brain.x + 170, p.x - L.handW * 0.5 + CORNER_JUMP_CLEARANCE_PX)
          : Math.min(brain.x - 170, p.x - L.handW * 0.5 - CORNER_JUMP_CLEARANCE_PX);
        const endX = Math.min(L.maxX, Math.max(L.minX, rawTarget));
        const jumpDir = endX >= brain.x ? 1 : -1;
        brain.facingLeft = jumpDir < 0;

        proxy.x = brain.x;
        proxy.y = 0;
        proxy.rot = 0;
        proxy.scaleX = 1;
        proxy.scaleY = 1;

        const jumpStartCenterX = L.trackLeft + brain.x + L.handW * 0.5;
        const jumpTopY = L.trackTop + L.trackH - L.handH;
        showTaunt(EVENT.notFound.handJumpLine, jumpStartCenterX, jumpTopY, 'hand');

        const halfDur = CORNER_JUMP_S * 0.5;
        const tl = gsap.timeline({
          onComplete: () => {
            brain.jumpInFlight = false;
            brain.x = Math.min(layoutRef.current.maxX, Math.max(layoutRef.current.minX, proxy.x));
            brain.y = 0;
            brain.state = 'FLEE';
            brain.stateElapsedS = 0;
            brain.cornerTimerMs = 0;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
            cornerTlRef.current = null;
          },
        });

        tl.to(proxy, { x: endX, duration: CORNER_JUMP_S, ease: 'power1.inOut' }, 0)
          .to(proxy, { y: -CORNER_JUMP_PEAK_PX, duration: halfDur, ease: 'power2.out' }, 0)
          .to(proxy, { y: 0, duration: halfDur, ease: 'power2.in' }, halfDur)
          .to(
            proxy,
            { rot: jumpDir * 360, duration: CORNER_JUMP_S, ease: 'power1.inOut' },
            0
          );

        cornerTlRef.current = tl;
      } else if (option === 'dead') {
        brain.facingLeft = !atLeft;
      } else {
        // threaten
        const centerX = L.trackLeft + brain.x + L.handW * 0.5;
        brain.facingLeft = p.x < centerX;
      }
    };

    const tick = () => {
      const nowTickSec = gsap.ticker.time;
      const dt = Math.min(FRAME_DT_MAX_S, Math.max(0.001, nowTickSec - prevTickSec));
      prevTickSec = nowTickSec;

      const L = layoutRef.current;
      const p = pointerRef.current;
      const nowMs = performance.now();

      // Smooth decay of cursor velocity when pointer pauses without leaving
      if (p.hasValue && nowMs - p.lastMoveMs > 32) {
        const decay = Math.max(0, 1 - dt * POINTER_SPEED_DECAY_RATE);
        p.vx *= decay;
        p.vy *= decay;
        p.speedPxS = Math.hypot(p.vx, p.vy);
      }

      if (brain.cooldownRemainingS > 0) {
        brain.cooldownRemainingS = Math.max(0, brain.cooldownRemainingS - dt);
      }
      brain.stateElapsedS += dt;

      // Current hand viewport center from cached geometry (zero DOM reads!)
      const handCenterX = L.trackLeft + brain.x + L.handW * 0.5;
      const handCenterY = L.trackTop + L.trackH - L.handH * 0.5 + brain.y;
      const suppressPointer = nowMs < p.suppressUntilMs;
      const hasActivePointer = p.hasValue && !suppressPointer;

      const dx = handCenterX - p.x;
      const dy = handCenterY - p.y;
      const dist = hasActivePointer ? Math.hypot(dx, dy) : Infinity;
      const towardSpeed =
        hasActivePointer && dist > 1 ? (p.vx * dx + p.vy * dy) / dist : 0;

      let activeFps = HAND_FPS;
      let poseY = 0;
      let poseX = 0;
      let rotDeg = 0;
      let scaleX = 1;
      let scaleY = 1;
      let runningThisFrame = false;

      if (brain.state === 'PATROL') {
        if (brain.patrolPauseRemainingS > 0) {
          brain.patrolPauseRemainingS -= dt;
          activeFps = 0;
          if (brain.patrolPauseRemainingS <= 0) {
            brain.facingLeft = !brain.facingLeft;
          }
        } else {
          const dir = brain.facingLeft ? -1 : 1;
          brain.x += dir * PATROL_SPEED_PX_S * dt;
          runningThisFrame = true;
          if (!brain.facingLeft && brain.x >= L.maxX) {
            brain.x = L.maxX;
            brain.patrolPauseRemainingS = PATROL_PAUSE_S;
          } else if (brain.facingLeft && brain.x <= L.minX) {
            brain.x = L.minX;
            brain.patrolPauseRemainingS = PATROL_PAUSE_S;
          }
        }

        // Check pointer proximity -> ALERT or direct FLEE
        if (hasActivePointer && brain.cooldownRemainingS <= 0) {
          const rushing = dist <= ALERT_RADIUS_PX && towardSpeed >= CHASE_SPEED_PX_S;
          if (dist <= FLEE_RADIUS_PX || rushing) {
            brain.state = 'FLEE';
            brain.stateElapsedS = 0;
            brain.cornerTimerMs = 0;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
          } else if (dist <= ALERT_RADIUS_PX) {
            brain.state = 'ALERT';
            brain.stateElapsedS = 0;
            brain.facingLeft = p.x < handCenterX;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
          }
        }
      } else if (brain.state === 'ALERT') {
        brain.facingLeft = p.x < handCenterX;
        activeFps = 0;
        const progress = Math.min(1, brain.stateElapsedS / ALERT_DURATION_S);
        const arc = Math.sin(progress * Math.PI);
        poseY = -arc * ALERT_HOP_PX;
        scaleX = 1 + ALERT_SCALE_BOOST * arc;
        scaleY = 1 + ALERT_SCALE_BOOST * arc;

        if (brain.stateElapsedS >= ALERT_DURATION_S) {
          const stillNear = hasActivePointer && dist <= ALERT_RADIUS_PX;
          if (stillNear || towardSpeed >= CHASE_SPEED_PX_S) {
            brain.state = 'FLEE';
            brain.stateElapsedS = 0;
            brain.cornerTimerMs = 0;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
          } else {
            brain.state = 'PATROL';
            brain.stateElapsedS = 0;
          }
        }
      } else if (brain.state === 'FLEE') {
        const awayDir = hasActivePointer ? (handCenterX >= p.x ? 1 : -1) : (brain.facingLeft ? -1 : 1);
        brain.facingLeft = awayDir < 0;

        const proxFactor = Math.max(0, 1 - dist / (ALERT_RADIUS_PX * 1.1));
        const chaseFactor = Math.max(0, Math.min(1, towardSpeed / CHASE_SPEED_PX_S));
        const urgency = Math.min(1, Math.max(proxFactor * 0.78, chaseFactor * 0.85));
        const fleeSpeed =
          FLEE_SPEED_MIN_PX_S + (FLEE_SPEED_MAX_PX_S - FLEE_SPEED_MIN_PX_S) * urgency;
        activeFps = HAND_FPS + (HAND_FPS_FLEE_MAX - HAND_FPS) * urgency;
        rotDeg = awayDir * 8;

        const prevX = brain.x;
        const nextX = Math.min(L.maxX, Math.max(L.minX, prevX + awayDir * fleeSpeed * dt));
        brain.x = nextX;
        const blockedAtWall =
          (awayDir < 0 && nextX <= L.minX + 0.5) || (awayDir > 0 && nextX >= L.maxX - 0.5);

        runningThisFrame = !blockedAtWall;

        if (blockedAtWall && hasActivePointer && dist <= FLEE_RADIUS_PX) {
          brain.cornerTimerMs += dt * 1000;
          poseX = Math.sin(brain.stateElapsedS * 78) * (CORNER_JITTER_PX * 0.7);
          activeFps = HAND_FPS_FLEE_MAX;
          if (brain.cornerTimerMs >= CORNER_PANIC_MS && brain.cooldownRemainingS <= 0) {
            brain.state = 'CORNERED';
            brain.stateElapsedS = 0;
            brain.cornerStage = 'panic';
            brain.cornerTimerMs = 0;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
          }
        } else {
          brain.cornerTimerMs = Math.max(0, brain.cornerTimerMs - dt * 1000 * 1.5);
        }

        // Exit FLEE smoothly if pointer retreats beyond hysteresis margin
        if (
          brain.state === 'FLEE' &&
          brain.stateElapsedS >= FLEE_MIN_DURATION_S &&
          (!hasActivePointer ||
            (dist > ALERT_RADIUS_PX * FLEE_EXIT_HYSTERESIS_MULT &&
              towardSpeed < CHASE_SPEED_PX_S * 0.3))
        ) {
          brain.state = 'RECOVER';
          brain.stateElapsedS = 0;
          brain.recoverStage = 'calm';
          brain.recoverRollDizzy = false;
          brain.recoverCalmElapsedS = 0;
          brain.recoverDir = brain.facingLeft ? -1 : 1;
        }
      } else if (brain.state === 'CORNERED') {
        if (brain.cornerStage === 'panic') {
          activeFps = 0;
          brain.facingLeft = hasActivePointer ? p.x < handCenterX : !brain.cornerAtLeft;
          poseX = Math.sin(brain.stateElapsedS * 84) * CORNER_JITTER_PX;
          poseY = -6;
          if (brain.stateElapsedS * 1000 >= CORNER_PANIC_MS) {
            const nextOpt = pickNonRepeatingCornerOption(brain.lastCornerOption);
            brain.lastCornerOption = nextOpt;
            startCornerSubAction(nextOpt);
          }
        } else if (brain.cornerStage === 'jump') {
          activeFps = 0;
          brain.x = Math.min(L.maxX, Math.max(L.minX, proxy.x));
          brain.y = proxy.y;
          rotDeg = proxy.rot;
        } else if (brain.cornerStage === 'dead') {
          activeFps = 0;
          poseY = CORNER_FREEZE_DROP_PX;
          rotDeg = brain.cornerAtLeft ? -90 : 90;
          if (brain.stateElapsedS >= CORNER_FREEZE_S) {
            brain.state = 'RECOVER';
            brain.stateElapsedS = 0;
            brain.recoverStage = 'brush';
            brain.recoverRollDizzy = false;
            brain.recoverCalmElapsedS = 0;
            brain.recoverStartY = brain.y;
            brain.recoverDir = brain.cornerAtLeft ? 1 : -1;
            brain.facingLeft = brain.recoverDir < 0;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
          }
        } else if (brain.cornerStage === 'threaten') {
          activeFps = 0;
          brain.facingLeft = hasActivePointer ? p.x < handCenterX : !brain.cornerAtLeft;
          poseY = -10;
          scaleX = 1.1;
          scaleY = 1.12;
          rotDeg = Math.sin(brain.stateElapsedS * 52) * 14;
          if (brain.stateElapsedS >= CORNER_THREATEN_S) {
            brain.cornerStage = 'dash';
            brain.stateElapsedS = 0;
            const dashDir = brain.cornerAtLeft ? 1 : -1;
            brain.recoverDir = dashDir;
            brain.facingLeft = dashDir < 0;
          }
        } else {
          // cornerStage === 'dash'
          runningThisFrame = true;
          activeFps = HAND_FPS_FLEE_MAX;
          rotDeg = brain.recoverDir * 10;
          brain.x = Math.min(
            L.maxX,
            Math.max(L.minX, brain.x + brain.recoverDir * CORNER_DASH_SPEED_PX_S * dt)
          );
          if (brain.stateElapsedS >= CORNER_DASH_S) {
            brain.state = 'FLEE';
            brain.stateElapsedS = 0;
            brain.cornerTimerMs = 0;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
          }
        }
      } else if (brain.state === 'CAUGHT') {
        activeFps = 0;
        brain.x = Math.min(L.maxX, Math.max(L.minX, proxy.x));
        brain.y = proxy.y;
        scaleX = proxy.scaleX;
        scaleY = proxy.scaleY;
        rotDeg = proxy.rot;

        if (brain.stateElapsedS >= brain.caughtDurationS) {
          caughtTlRef.current?.kill();
          caughtTlRef.current = null;
          const rolledDizzy = !brain.caughtIsSeatEgg && Math.random() < RECOVER_DIZZY_CHANCE;
          brain.state = 'RECOVER';
          brain.stateElapsedS = 0;
          brain.recoverStage = 'brush';
          brain.recoverRollDizzy = rolledDizzy;
          brain.recoverCalmElapsedS = 0;
          brain.recoverStartY = brain.y;
          brain.recoverDir = hasActivePointer
            ? handCenterX >= p.x
              ? 1
              : -1
            : brain.facingLeft
              ? -1
              : 1;
          brain.facingLeft = brain.recoverDir < 0;
          brain.cooldownRemainingS = REACTION_COOLDOWN_S;
        }
      } else if (brain.state === 'RECOVER') {
        if (brain.recoverStage === 'brush') {
          activeFps = 0;
          const pBrush = Math.min(1, brain.stateElapsedS / RECOVER_BRUSH_S);
          const easeOutBrush = 1 - (1 - pBrush) * (1 - pBrush);
          brain.y = brain.recoverStartY * (1 - easeOutBrush);
          poseY = -Math.sin(pBrush * Math.PI) * 16;
          rotDeg = Math.sin(pBrush * Math.PI * 5) * 16;
          if (brain.stateElapsedS >= RECOVER_BRUSH_S) {
            brain.y = 0;
            if (brain.recoverRollDizzy) {
              brain.recoverStage = 'dizzy';
              brain.stateElapsedS = 0;
              setDizzyUi(true);
            } else {
              brain.recoverStage = 'calm';
              brain.stateElapsedS = 0;
              brain.recoverCalmElapsedS = 0;
            }
          }
        } else if (brain.recoverStage === 'dizzy') {
          activeFps = 0;
          rotDeg = Math.sin(brain.stateElapsedS * 14) * 10;
          if (brain.stateElapsedS >= RECOVER_DIZZY_S) {
            setDizzyUi(false);
            brain.recoverStage = 'calm';
            brain.stateElapsedS = 0;
            brain.recoverCalmElapsedS = 0;
          }
        } else {
          // recoverStage === 'calm': runs fast (RECOVER_RUN_SPEED_PX_S), eases smoothly into PATROL after 2.5s clear of ALERT_RADIUS
          if (hasActivePointer && dist <= FLEE_RADIUS_PX && brain.cooldownRemainingS <= 0) {
            brain.state = 'FLEE';
            brain.stateElapsedS = 0;
            brain.cornerTimerMs = 0;
            brain.cooldownRemainingS = REACTION_COOLDOWN_S;
          } else {
            const pointerNear = hasActivePointer && dist <= ALERT_RADIUS_PX;
            if (!pointerNear) {
              brain.recoverCalmElapsedS += dt;
            } else {
              brain.recoverCalmElapsedS = 0;
            }

            const calmRatio = Math.min(1, brain.recoverCalmElapsedS / RECOVER_CALM_S);
            const easedRatio = calmRatio * calmRatio * (3 - 2 * calmRatio);
            const speedNow =
              RECOVER_RUN_SPEED_PX_S + (PATROL_SPEED_PX_S - RECOVER_RUN_SPEED_PX_S) * easedRatio;

            runningThisFrame = true;
            activeFps = HAND_FPS + (HAND_FPS_FLEE_MAX - HAND_FPS) * (1 - easedRatio) * 0.65;

            const nextX = brain.x + brain.recoverDir * speedNow * dt;
            if (nextX >= L.maxX) {
              brain.x = L.maxX;
              brain.recoverDir = -1;
            } else if (nextX <= L.minX) {
              brain.x = L.minX;
              brain.recoverDir = 1;
            } else {
              brain.x = nextX;
            }
            brain.facingLeft = brain.recoverDir < 0;

            if (brain.recoverCalmElapsedS >= RECOVER_CALM_S) {
              brain.state = 'PATROL';
              brain.stateElapsedS = 0;
              brain.patrolPauseRemainingS = 0;
            }
          }
        }
      }

      // Apply stepped sprite atlas frames & vertical stride bobbing
      if (activeFps > 0 && runningThisFrame) {
        brain.animPhase += dt * activeFps;
        const frameIdx = Math.floor(brain.animPhase) % Math.max(1, frameCount);
        if (frameIdx !== brain.lastFrameIdx) {
          brain.lastFrameIdx = frameIdx;
          applySpriteFrame(spriteEl, frameIdx);
        }
        const bobAmp = brain.state === 'FLEE' ? HAND_FLEE_BOB_PX : HAND_BOB_PX;
        poseY -= Math.abs(Math.sin(brain.animPhase * (Math.PI / 2))) * bobAmp;
      } else if (brain.lastFrameIdx !== 0) {
        brain.lastFrameIdx = 0;
        applySpriteFrame(spriteEl, 0);
      }

      // Apply GPU-only transforms directly to DOM refs
      runnerEl.style.transform = `translate3d(${brain.x.toFixed(2)}px, ${brain.y.toFixed(2)}px, 0)`;
      if (flipEl) {
        flipEl.style.transform = brain.facingLeft ? 'scaleX(-1)' : 'scaleX(1)';
      }
      if (poseEl) {
        poseEl.style.transform = `translate3d(${poseX.toFixed(2)}px, ${poseY.toFixed(2)}px, 0) rotate(${rotDeg.toFixed(2)}deg) scale(${scaleX.toFixed(3)}, ${scaleY.toFixed(3)})`;
      }

      setDustUi(runningThisFrame);
      if (brain.state !== 'RECOVER' || brain.recoverStage !== 'dizzy') {
        setDizzyUi(false);
      }

      // Sync shared gaze refs with SkullZero
      handRunningRef.current = runningThisFrame;
      handNormXRef.current = Math.max(-1, Math.min(1, ((brain.x + L.handW * 0.5) / L.trackW) * 2 - 1));

      const lookAtHand = brain.state === 'FLEE' || brain.state === 'CORNERED';
      skullTrackingHandRef.current = lookAtHand;
      if (lookAtHand) {
        wasLookingAtHand = true;
        skullHandleRef.current?.lookAtPoint(
          L.trackLeft + brain.x + L.handW * 0.5,
          L.trackTop + L.trackH - L.handH * 0.5 + brain.y
        );
      } else if (wasLookingAtHand) {
        wasLookingAtHand = false;
        skullHandleRef.current?.resumeCursor();
      }
    };

    gsap.ticker.add(tick);

    return () => {
      gsap.ticker.remove(tick);
      cornerTlRef.current?.kill();
      caughtTlRef.current?.kill();
      cornerTlRef.current = null;
      caughtTlRef.current = null;
      handRunningRef.current = false;
      skullTrackingHandRef.current = false;
    };
  }, [
    tabHidden,
    inView,
    reducedMotion,
    handImgFailed,
    frameCount,
    applySpriteFrame,
    pickNonRepeatingCornerOption,
    showTaunt,
  ]);

  // Hand catch click/tap handler
  const handleHandClick = useCallback(() => {
    if (handImgFailed || frameCount === 0) return;
    const L = layoutRef.current;

    if (reducedMotion) {
      brainRef.current.catchCount += 1;
      const isFifth = brainRef.current.catchCount % EASTER_EGG_CATCHES === 0;
      const text = isFifth ? EVENT.notFound.handFiveCatchesLine : pickHandLine();
      const centerX = L.trackLeft + L.trackW * 0.5;
      const topY = L.trackTop + L.trackH - L.handH;

      setReducedCaught(true);
      if (reducedCatchTimerRef.current !== null) window.clearTimeout(reducedCatchTimerRef.current);
      reducedCatchTimerRef.current = window.setTimeout(() => {
        setReducedCaught(false);
        reducedCatchTimerRef.current = null;
      }, REDUCED_STATIC_CATCH_MS);

      showTaunt(text, centerX, topY, 'hand');
      return;
    }

    const brain = brainRef.current;
    if (brain.state === 'CAUGHT') return;

    cornerTlRef.current?.kill();
    cornerTlRef.current = null;
    caughtTlRef.current?.kill();
    caughtTlRef.current = null;
    brain.jumpInFlight = false;
    setHandDizzy(false);

    brain.catchCount += 1;
    const isFifthCatch = brain.catchCount % EASTER_EGG_CATCHES === 0;

    brain.state = 'CAUGHT';
    brain.stateElapsedS = 0;
    brain.cooldownRemainingS = REACTION_COOLDOWN_S;
    brain.caughtIsSeatEgg = isFifthCatch;
    brain.caughtDurationS = isFifthCatch ? EASTER_EGG_SIT_S : CAUGHT_HOLD_S;

    // Skull switches back to cursor and flinches 0.3s
    skullTrackingHandRef.current = false;
    skullHandleRef.current?.resumeCursor();
    skullHandleRef.current?.flinch();

    const proxy = actionProxyRef.current;
    proxy.x = brain.x;
    proxy.y = Math.min(0, brain.y);
    proxy.rot = 0;
    proxy.scaleX = 1;
    proxy.scaleY = 1;

    if (isFifthCatch) {
      const ctaRight = L.ctaLeft + L.ctaW;
      const spaceRight = L.winW - ctaRight;
      const spaceLeft = L.ctaLeft;

      let seatX: number;
      let seatY: number;

      if (spaceRight >= L.handW + LANE_PAD_PX + EASTER_EGG_CTA_GAP_PX) {
        seatX = ctaRight + EASTER_EGG_CTA_GAP_PX - L.trackLeft;
        seatY = L.ctaTop + L.ctaH * 0.5 - (L.trackTop + L.trackH - L.handH * 0.5);
      } else if (spaceLeft >= L.handW + LANE_PAD_PX + EASTER_EGG_CTA_GAP_PX) {
        seatX = L.ctaLeft - L.handW - EASTER_EGG_CTA_GAP_PX - L.trackLeft;
        seatY = L.ctaTop + L.ctaH * 0.5 - (L.trackTop + L.trackH - L.handH * 0.5);
      } else {
        seatX = L.ctaLeft + L.ctaW * 0.5 - L.handW * 0.5 - L.trackLeft;
        seatY = 0;
      }

      seatX = Math.min(L.maxX, Math.max(L.minX, seatX));
      brain.facingLeft = L.trackLeft + seatX + L.handW * 0.5 > L.ctaLeft + L.ctaW * 0.5;

      const tl = gsap.timeline();
      tl.to(proxy, {
        x: seatX,
        y: seatY - 18,
        scaleY: 0.9,
        scaleX: 1.08,
        duration: 0.22,
        ease: 'power2.out',
      }).to(proxy, {
        y: seatY,
        scaleY: 1,
        scaleX: 1,
        rot: 0,
        duration: 0.18,
        ease: 'power2.in',
      });
      caughtTlRef.current = tl;

      showTaunt(
        EVENT.notFound.handFiveCatchesLine,
        L.trackLeft + seatX + L.handW * 0.5,
        L.trackTop + L.trackH - L.handH + seatY,
        'hand'
      );
    } else {
      // Snap back onto floor cleanly if caught mid-arc
      if (proxy.y < 0) {
        proxy.y = 0;
        brain.y = 0;
      }

      const tl = gsap.timeline();
      const s1 = CAUGHT_SQUASH_S * 0.34;
      const s2 = CAUGHT_SQUASH_S * 0.33;
      const s3 = CAUGHT_SQUASH_S * 0.33;
      tl.to(proxy, { scaleY: 0.8, scaleX: 1.16, rot: -8, duration: s1, ease: 'power2.out' })
        .to(proxy, { scaleY: 1.1, scaleX: 0.94, rot: 8, duration: s2, ease: 'power2.inOut' })
        .to(proxy, { scaleY: 1, scaleX: 1, rot: -4, duration: s3, ease: 'power2.out' })
        .to(proxy, { y: -12, rot: 4, duration: CAUGHT_POPUP_S * 0.5, ease: 'power2.out' })
        .to(proxy, { y: 0, rot: 0, duration: CAUGHT_POPUP_S * 0.5, ease: 'power2.in' });
      caughtTlRef.current = tl;

      showTaunt(
        pickHandLine(),
        L.trackLeft + brain.x + L.handW * 0.5,
        L.trackTop + L.trackH - L.handH,
        'hand'
      );
    }
  }, [handImgFailed, frameCount, reducedMotion, pickHandLine, showTaunt]);

  // Skull poke/click handler (ordered lines + 5 fast clicks in 4s angry easter egg)
  const handleSkullClick = useCallback(
    (anchorX: number, anchorY: number) => {
      const now = Date.now();
      const recent = skullClickTimesRef.current.filter(
        (ts) => now - ts <= SKULL_ANGRY_WINDOW_MS
      );
      recent.push(now);
      skullClickTimesRef.current = recent;

      if (recent.length >= SKULL_ANGRY_CLICKS) {
        skullClickTimesRef.current = [];
        setSkullAngry(true);
        if (angryTimerRef.current !== null) window.clearTimeout(angryTimerRef.current);
        angryTimerRef.current = window.setTimeout(() => {
          setSkullAngry(false);
          angryTimerRef.current = null;
        }, SKULL_ANGRY_HOLD_MS);

        showTaunt(EVENT.notFound.skullAngryLine, anchorX, anchorY, 'angry');

        if (!reducedMotion) {
          skullHandleRef.current?.triggerAngry();
          if (ctaRef.current) {
            ctaWiggleTlRef.current?.kill();
            const step = CTA_WIGGLE_DURATION_S / 5;
            ctaWiggleTlRef.current = gsap
              .timeline()
              .fromTo(
                ctaRef.current,
                { x: 0, rotation: 0 },
                {
                  keyframes: [
                    { x: -CTA_WIGGLE_OFFSET_PX, rotation: -CTA_WIGGLE_ROT_DEG, duration: step },
                    { x: CTA_WIGGLE_OFFSET_PX, rotation: CTA_WIGGLE_ROT_DEG, duration: step },
                    { x: -CTA_WIGGLE_OFFSET_PX * 0.6, rotation: -CTA_WIGGLE_ROT_DEG * 0.6, duration: step },
                    { x: CTA_WIGGLE_OFFSET_PX * 0.4, rotation: CTA_WIGGLE_ROT_DEG * 0.4, duration: step },
                    { x: 0, rotation: 0, duration: step },
                  ],
                  ease: 'power2.out',
                }
              );
          }
        }
        return;
      }

      const lines = EVENT.notFound.skullLines;
      const lineIdx = skullLineIdxRef.current % lines.length;
      skullLineIdxRef.current += 1;
      showTaunt(lines[lineIdx], anchorX, anchorY, 'skull');

      // Subtle startle if hand is quietly patrolling
      if (!reducedMotion && brainRef.current.state === 'PATROL' && brainRef.current.cooldownRemainingS <= 0) {
        brainRef.current.patrolPauseRemainingS = Math.max(
          brainRef.current.patrolPauseRemainingS,
          ALERT_DURATION_S
        );
      }
    },
    [reducedMotion, showTaunt]
  );

  // Clean up one-off timers & CTA wiggle tween on unmount
  useEffect(() => {
    return () => {
      if (angryTimerRef.current !== null) window.clearTimeout(angryTimerRef.current);
      if (reducedCatchTimerRef.current !== null) window.clearTimeout(reducedCatchTimerRef.current);
      ctaWiggleTlRef.current?.kill();
    };
  }, []);

  const pageActive = !tabHidden && inView;
  const displayH = 'clamp(88px, 14vh, 130px)';
  const displayW = `calc(${displayH} * ${frameRatio.toFixed(3)})`;
  const cycleDurationS = (frameCount / HAND_FPS).toFixed(2);
  const showHandTrack = !handImgFailed && frameCount > 0;

  return (
    <div
      ref={pageRef}
      className={`nf-page${!pageActive ? ' is-tab-hidden' : ''}${
        skullAngry ? ' is-angry-flash' : ''
      }`}
    >
      <div className="nf-bg" aria-hidden="true">
        <img
          src={withBase('/img/crypt-bg.webp')}
          alt=""
          className="nf-bg-img"
          decoding="async"
        />
        <div className="nf-bg-vignette" />
      </div>
      <div className="nf-ground-glow" aria-hidden="true" />
      <a href="#nf-main" className="skip-link visually-hidden">
        Skip to content
      </a>

      {/* Subtle Corner Cobwebs */}
      <CornerCobwebSvg className="nf-web nf-web--tr" />
      <CornerCobwebSvg className="nf-web nf-web--bl" />
      <CornerCobwebSvg className="nf-web nf-web--br" />

      {/* Faint Drifting CSS Embers */}
      <div className="nf-embers" aria-hidden="true">
        {NF_EMBERS.map((e) => (
          <span
            key={e.id}
            className="nf-ember"
            style={
              {
                '--nx': e.x,
                '--ny': e.y,
                '--nsize': e.size,
                '--ndur': e.dur,
                '--ndelay': e.delay,
                '--ncolor': e.color,
              } as React.CSSProperties
            }
          />
        ))}
      </div>

      {/* Top-Left Brand Wordmark Returning Home */}
      <a
        href={toAppPath('/')}
        className="nf-wordmark-link wordmark"
        onClick={(e) => {
          e.preventDefault();
          onNavigateHome();
        }}
      >
        {EVENT.navLogo}
      </a>

      {/* Center Display Row: "4 [SKULL ZERO] 4" + Heading + Back Home */}
      <main id="nf-main" className="nf-stage">
        <div className="nf-digits-row" aria-label={EVENT.notFound.routeAriaLabel}>
          <span className="nf-digit" aria-hidden="true">
            4
          </span>

          <SkullZero
            reducedMotion={reducedMotion}
            pageActive={pageActive}
            ariaLabel={EVENT.notFound.skullAriaLabel}
            handNormXRef={handNormXRef}
            handRunningRef={handRunningRef}
            skullTrackingHandRef={skullTrackingHandRef}
            skullHandleRef={skullHandleRef}
            angry={skullAngry}
            onSkullClick={handleSkullClick}
          />

          <span className="nf-digit" aria-hidden="true">
            4
          </span>
        </div>

        <h1 className="nf-heading">{EVENT.notFound.heading}</h1>
        <p className="nf-sub">{EVENT.notFound.body}</p>

        <div ref={ctaRef} className="nf-cta-wrap">
          <Button
            href={toAppPath('/')}
            size="lg"
            onClick={(e: MouseEvent<HTMLAnchorElement>) => {
              e.preventDefault();
              onNavigateHome();
            }}
          >
            {EVENT.notFound.ctaLabel}
          </Button>
        </div>
      </main>

      {/* Dark Floor Strip + Interactive Two-Finger Running Hand */}
      {showHandTrack && (
        <div ref={trackRef} className="nf-hand-track">
          <div
            ref={runnerRef}
            className="nf-hand-runner"
            style={
              {
                '--hand-display-w': displayW,
                '--hand-display-h': displayH,
                '--hand-frames': frameCount,
                '--hand-cycle-s': `${cycleDurationS}s`,
              } as React.CSSProperties
            }
          >
            <button
              ref={handBtnRef}
              type="button"
              className={`nf-hand-btn${reducedMotion && reducedScared ? ' is-scared-pose' : ''}${
                reducedMotion && reducedCaught ? ' is-caught-static' : ''
              }`}
              aria-label={EVENT.notFound.handAriaLabel}
              onClick={handleHandClick}
            >
              <div ref={flipRef} className="nf-hand-flip">
                <div ref={poseRef} className="nf-hand-pose">
                  <div
                    className={`nf-hand-dizzy${handDizzy ? ' is-active' : ''}`}
                    aria-hidden="true"
                  >
                    <div className="nf-hand-dizzy-orbit">
                      <span className="nf-hand-dizzy-spark" />
                      <span className="nf-hand-dizzy-spark" />
                      <span className="nf-hand-dizzy-spark" />
                    </div>
                  </div>

                  <div
                    ref={bobRef}
                    className={`nf-hand-bob${
                      handDustActive && !reducedMotion && pageActive ? ' is-running' : ''
                    }`}
                    aria-hidden="true"
                  >
                    <span className="nf-hand-dust" />

                    {frameCount > 1 ? (
                      <div ref={spriteRef} className="nf-hand-sprite--atlas" />
                    ) : (
                      <div ref={spriteRef} className="nf-hand-sprite--single" />
                    )}
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      )}

      <div className="nf-floor" aria-hidden="true" />

      <TauntBubble
        taunt={taunt}
        viewportW={viewportW}
        reducedMotion={reducedMotion}
        onDismiss={handleTauntDismiss}
      />
    </div>
  );
}
