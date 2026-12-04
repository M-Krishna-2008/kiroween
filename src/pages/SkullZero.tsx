import { useCallback, useEffect, useRef, useState } from 'react';
import gsap from 'gsap';

// ============================================================================
// Named Skull Eye-Tracking, Blink & Jaw Clatter Constants
// ============================================================================
export const EYE_QUICK_TO_DURATION_S = 0.25;
export const EYE_QUICK_TO_EASE = 'power3.out';
export const SOCKET_RADIUS_X = 11;
export const SOCKET_RADIUS_Y = 8.5;
export const HEAD_TILT_MAX_DEG = 4;
export const HEAD_SHIFT_MAX_PX = 6;
export const IDLE_AFTER_MS = 3000;
export const BLINK_MIN_MS = 3000;
export const BLINK_MAX_MS = 6000;
export const BLINK_DURATION_MS = 120;
export const JAW_CLATTER_DURATION_S = 0.4;
export const FLINCH_DURATION_S = 0.3;
export const FLINCH_BLINK_HOLD_S = 0.14;
export const FLINCH_SHAKE_PX = 4;
export const FLINCH_TILT_DEG = 4;
export const FLARE_DURATION_MS = 520;
export const CLICK_SHAKE_DURATION_S = 0.28;
export const ANGRY_SHAKE_DURATION_S = 0.36;
export const HEAD_TRACK_DURATION_S = 0.35;
export const IDLE_WANDER_INTERVAL_MS = 1500;

const VIEW_W = 220;
const VIEW_H = 260;
const LEFT_SOCKET_SVG = { x: 74, y: 114 } as const;
const RIGHT_SOCKET_SVG = { x: 146, y: 114 } as const;
const SOCKET_GAIN_REF_PX = 260;
const SOCKET_GAIN_EXP = 0.78;

export interface SkullHandle {
  lookAtPoint: (clientX: number, clientY: number) => void;
  resumeCursor: () => void;
  flinch: () => void;
  triggerAngry: () => void;
}

interface SkullZeroProps {
  reducedMotion: boolean;
  pageActive: boolean;
  ariaLabel: string;
  handNormXRef: React.MutableRefObject<number>; // -1..1 horizontal screen ratio when hand runs
  handRunningRef: React.MutableRefObject<boolean>;
  skullTrackingHandRef: React.MutableRefObject<boolean>;
  skullHandleRef: React.MutableRefObject<SkullHandle | null>;
  angry: boolean;
  onSkullClick: (anchorX: number, anchorY: number) => void;
}

export function SkullZero({
  reducedMotion,
  pageActive,
  ariaLabel,
  handNormXRef,
  handRunningRef,
  skullTrackingHandRef,
  skullHandleRef,
  angry,
  onSkullClick,
}: SkullZeroProps) {
  const wrapRef = useRef<HTMLButtonElement>(null);
  const svgRef = useRef<SVGSVGElement>(null);
  const leftPupilRef = useRef<SVGGElement>(null);
  const rightPupilRef = useRef<SVGGElement>(null);
  const jawRef = useRef<SVGGElement>(null);
  const leftLidRef = useRef<SVGRectElement>(null);
  const rightLidRef = useRef<SVGRectElement>(null);

  const [flaring, setFlaring] = useState(false);
  const flareTimerRef = useRef<number | null>(null);
  const flinchTlRef = useRef<gsap.core.Timeline | null>(null);
  const angryTlRef = useRef<gsap.core.Timeline | null>(null);
  const lastPointerRef = useRef<{ x: number; y: number; hasValue: boolean }>({
    x: 0,
    y: 0,
    hasValue: false,
  });

  // Cached viewport geometry (updated ONLY on mount, resize, scroll — zero thrash per move)
  const rectCacheRef = useRef<{
    left: number;
    top: number;
    width: number;
    height: number;
    winW: number;
    winH: number;
  }>({ left: 0, top: 0, width: 220, height: 260, winW: 1440, winH: 900 });

  const lastInputTimeRef = useRef<number>(0);
  const isIdleRef = useRef(false);

  const quickRefs = useRef<{
    lx: gsap.QuickToFunc | null;
    ly: gsap.QuickToFunc | null;
    rx: gsap.QuickToFunc | null;
    ry: gsap.QuickToFunc | null;
    headRot: gsap.QuickToFunc | null;
    headX: gsap.QuickToFunc | null;
    headY: gsap.QuickToFunc | null;
  }>({
    lx: null,
    ly: null,
    rx: null,
    ry: null,
    headRot: null,
    headX: null,
    headY: null,
  });

  const updateRectCache = useCallback(() => {
    const svg = svgRef.current;
    if (!svg) return;
    const r = svg.getBoundingClientRect();
    rectCacheRef.current = {
      left: r.left,
      top: r.top,
      width: Math.max(1, r.width),
      height: Math.max(1, r.height),
      winW: window.innerWidth || 1440,
      winH: window.innerHeight || 900,
    };
  }, []);

  // Setup GSAP quickTo functions & cached rect listeners
  useEffect(() => {
    const lp = leftPupilRef.current;
    const rp = rightPupilRef.current;
    const wrap = wrapRef.current;
    const jawEl = jawRef.current;
    const leftLidEl = leftLidRef.current;
    const rightLidEl = rightLidRef.current;
    const flareTimerRefCurrent = flareTimerRef;
    if (!lp || !rp || !wrap) return;

    lastInputTimeRef.current = Date.now();
    updateRectCache();

    const eyeDur = reducedMotion ? 0.08 : EYE_QUICK_TO_DURATION_S;
    quickRefs.current.lx = gsap.quickTo(lp, 'x', { duration: eyeDur, ease: EYE_QUICK_TO_EASE });
    quickRefs.current.ly = gsap.quickTo(lp, 'y', { duration: eyeDur, ease: EYE_QUICK_TO_EASE });
    quickRefs.current.rx = gsap.quickTo(rp, 'x', { duration: eyeDur, ease: EYE_QUICK_TO_EASE });
    quickRefs.current.ry = gsap.quickTo(rp, 'y', { duration: eyeDur, ease: EYE_QUICK_TO_EASE });

    if (!reducedMotion) {
      quickRefs.current.headRot = gsap.quickTo(wrap, 'rotation', {
        duration: HEAD_TRACK_DURATION_S,
        ease: 'power2.out',
      });
      quickRefs.current.headX = gsap.quickTo(wrap, 'x', {
        duration: HEAD_TRACK_DURATION_S,
        ease: 'power2.out',
      });
      quickRefs.current.headY = gsap.quickTo(wrap, 'y', {
        duration: HEAD_TRACK_DURATION_S,
        ease: 'power2.out',
      });
    } else {
      quickRefs.current.headRot = null;
      quickRefs.current.headX = null;
      quickRefs.current.headY = null;
      gsap.set(wrap, { rotation: 0, x: 0, y: 0 });
    }

    const onLayoutChange = () => updateRectCache();
    const svgEl = svgRef.current;
    const ro =
      svgEl && typeof ResizeObserver !== 'undefined'
        ? new ResizeObserver(onLayoutChange)
        : null;
    if (svgEl) ro?.observe(svgEl);

    window.addEventListener('resize', onLayoutChange, { passive: true });
    window.addEventListener('scroll', onLayoutChange, { passive: true });
    document.fonts?.ready?.then(updateRectCache).catch(() => {});

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', onLayoutChange);
      window.removeEventListener('scroll', onLayoutChange);
      if (flareTimerRefCurrent.current !== null) window.clearTimeout(flareTimerRefCurrent.current);
      flinchTlRef.current?.kill();
      angryTlRef.current?.kill();
      gsap.killTweensOf([lp, rp, wrap, jawEl, leftLidEl, rightLidEl]);
    };
  }, [reducedMotion, updateRectCache]);

  const lookAtViewportPoint = useCallback(
    (clientX: number, clientY: number) => {
      const c = rectCacheRef.current;
      const q = quickRefs.current;
      if (!q.lx || !q.ly || !q.rx || !q.ry) return;

      const computeEyeVector = (sock: { x: number; y: number }) => {
        const sx = c.left + (sock.x / VIEW_W) * c.width;
        const sy = c.top + (sock.y / VIEW_H) * c.height;
        const dx = clientX - sx;
        const dy = clientY - sy;
        const dist = Math.hypot(dx, dy);
        if (dist < 0.001) return { ox: 0, oy: 0 };
        const gain = Math.min(1, Math.pow(dist / SOCKET_GAIN_REF_PX, SOCKET_GAIN_EXP));
        return {
          ox: (dx / dist) * SOCKET_RADIUS_X * gain,
          oy: (dy / dist) * SOCKET_RADIUS_Y * gain,
        };
      };

      const leftVec = computeEyeVector(LEFT_SOCKET_SVG);
      const rightVec = computeEyeVector(RIGHT_SOCKET_SVG);
      q.lx(leftVec.ox);
      q.ly(leftVec.oy);
      q.rx(rightVec.ox);
      q.ry(rightVec.oy);

      if (!reducedMotion && q.headRot && q.headX && q.headY) {
        const skullCx = c.left + c.width * 0.5;
        const skullCy = c.top + c.height * 0.5;
        const nx = Math.max(-1, Math.min(1, (clientX - skullCx) / (c.winW * 0.45)));
        const ny = Math.max(-1, Math.min(1, (clientY - skullCy) / (c.winH * 0.45)));
        q.headRot(nx * HEAD_TILT_MAX_DEG);
        q.headX(nx * HEAD_SHIFT_MAX_PX);
        q.headY(ny * HEAD_SHIFT_MAX_PX);
      }
    },
    [reducedMotion]
  );

  const recenterEyes = useCallback(() => {
    const q = quickRefs.current;
    q.lx?.(0);
    q.ly?.(0);
    q.rx?.(0);
    q.ry?.(0);
    if (!reducedMotion) {
      q.headRot?.(0);
      q.headX?.(0);
      q.headY?.(0);
    }
  }, [reducedMotion]);

  // Expose imperative gaze/reaction API for Hand Brain state transitions
  useEffect(() => {
    skullHandleRef.current = {
      lookAtPoint: (clientX: number, clientY: number) => {
        if (reducedMotion || !pageActive) return;
        lookAtViewportPoint(clientX, clientY);
      },
      resumeCursor: () => {
        if (!pageActive) return;
        if (lastPointerRef.current.hasValue) {
          lookAtViewportPoint(lastPointerRef.current.x, lastPointerRef.current.y);
        } else {
          recenterEyes();
        }
      },
      flinch: () => {
        if (reducedMotion || !wrapRef.current) return;
        flinchTlRef.current?.kill();
        const lids = [leftLidRef.current, rightLidRef.current].filter(
          (el): el is SVGRectElement => el !== null
        );
        const step = FLINCH_DURATION_S / 4;
        const tl = gsap.timeline();
        if (lids.length > 0) {
          tl.set(lids, { scaleY: 1 }, 0).set(lids, { scaleY: 0 }, FLINCH_BLINK_HOLD_S);
        }
        tl.fromTo(
          wrapRef.current,
          { x: 0, rotation: 0 },
          {
            keyframes: [
              { x: -FLINCH_SHAKE_PX, rotation: -FLINCH_TILT_DEG, duration: step, ease: 'power2.out' },
              { x: FLINCH_SHAKE_PX, rotation: FLINCH_TILT_DEG, duration: step, ease: 'power2.inOut' },
              { x: -FLINCH_SHAKE_PX * 0.5, rotation: -FLINCH_TILT_DEG * 0.5, duration: step, ease: 'power2.inOut' },
              { x: 0, rotation: 0, duration: step, ease: 'power2.out' },
            ],
            overwrite: 'auto',
          },
          0
        );
        flinchTlRef.current = tl;
      },
      triggerAngry: () => {
        if (reducedMotion || !wrapRef.current) return;
        angryTlRef.current?.kill();
        const step = ANGRY_SHAKE_DURATION_S / 4;
        const tl = gsap.timeline();
        tl.fromTo(
          wrapRef.current,
          { x: 0, rotation: 0 },
          {
            keyframes: [
              { x: -5, rotation: -4, duration: step, ease: 'power2.out' },
              { x: 5, rotation: 4, duration: step, ease: 'power2.inOut' },
              { x: -3, rotation: -2, duration: step, ease: 'power2.inOut' },
              { x: 0, rotation: 0, duration: step, ease: 'power2.out' },
            ],
            overwrite: 'auto',
          }
        );
        if (jawRef.current) {
          tl.fromTo(
            jawRef.current,
            { y: 0 },
            {
              keyframes: [
                { y: 18, duration: step, ease: 'power2.out' },
                { y: 2, duration: step, ease: 'power2.in' },
                { y: 15, duration: step, ease: 'power2.out' },
                { y: 0, duration: step, ease: 'power2.in' },
              ],
              overwrite: 'auto',
            },
            0
          );
        }
        angryTlRef.current = tl;
      },
    };
    return () => {
      skullHandleRef.current = null;
    };
  }, [skullHandleRef, reducedMotion, pageActive, lookAtViewportPoint, recenterEyes]);

  // Window pointer, touch, blur & mouseleave tracking
  useEffect(() => {
    if (!pageActive) return;

    const onPointerMove = (e: PointerEvent) => {
      lastInputTimeRef.current = Date.now();
      isIdleRef.current = false;
      lastPointerRef.current = { x: e.clientX, y: e.clientY, hasValue: true };
      if (!reducedMotion && skullTrackingHandRef.current) return;
      lookAtViewportPoint(e.clientX, e.clientY);
    };

    const onTouch = (e: TouchEvent) => {
      if (e.touches.length === 0) return;
      const t = e.touches[0];
      lastInputTimeRef.current = Date.now();
      isIdleRef.current = false;
      lastPointerRef.current = { x: t.clientX, y: t.clientY, hasValue: true };
      if (!reducedMotion && skullTrackingHandRef.current) return;
      lookAtViewportPoint(t.clientX, t.clientY);
    };

    const onLeave = () => {
      if (!reducedMotion && skullTrackingHandRef.current) return;
      recenterEyes();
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
  }, [pageActive, reducedMotion, skullTrackingHandRef, lookAtViewportPoint, recenterEyes]);

  // Idle wandering & glancing down at passing running hand + random blinking (3-6s)
  useEffect(() => {
    if (reducedMotion || !pageActive) return;

    let disposed = false;
    let blinkTimeout: number | null = null;
    let blinkCloseTimeout: number | null = null;
    let wanderStepCounter = 0;

    const scheduleBlink = () => {
      if (disposed) return;
      const delayMs =
        BLINK_MIN_MS + Math.random() * (BLINK_MAX_MS - BLINK_MIN_MS);
      blinkTimeout = window.setTimeout(() => {
        if (disposed || document.hidden) {
          scheduleBlink();
          return;
        }
        const lids = [leftLidRef.current, rightLidRef.current].filter(
          (el): el is SVGRectElement => el !== null
        );
        if (lids.length > 0) {
          gsap.set(lids, { scaleY: 1 });
          blinkCloseTimeout = window.setTimeout(() => {
            if (!disposed) gsap.set(lids, { scaleY: 0 });
            scheduleBlink();
          }, BLINK_DURATION_MS);
        } else {
          scheduleBlink();
        }
      }, delayMs);
    };
    scheduleBlink();

    const idleInterval = window.setInterval(() => {
      if (disposed || document.hidden || skullTrackingHandRef.current) return;
      const elapsedIdle = Date.now() - lastInputTimeRef.current;
      if (elapsedIdle < IDLE_AFTER_MS) return;

      isIdleRef.current = true;
      wanderStepCounter++;
      const c = rectCacheRef.current;

      // Every third idle beat while hand is crossing on floor, glance down at hand X
      if (handRunningRef.current && wanderStepCounter % 3 === 0) {
        const targetX = c.winW * (0.5 + handNormXRef.current * 0.42);
        const targetY = c.top + c.height * 1.15;
        lookAtViewportPoint(targetX, targetY);
      } else {
        const rx = (Math.random() * 2 - 1) * SOCKET_RADIUS_X * 0.88;
        const ry = (Math.random() * 2 - 1) * SOCKET_RADIUS_Y * 0.78;
        quickRefs.current.lx?.(rx);
        quickRefs.current.ly?.(ry);
        quickRefs.current.rx?.(rx);
        quickRefs.current.ry?.(ry);
        quickRefs.current.headRot?.((rx / SOCKET_RADIUS_X) * 2.2);
      }
    }, IDLE_WANDER_INTERVAL_MS);

    return () => {
      disposed = true;
      if (blinkTimeout !== null) window.clearTimeout(blinkTimeout);
      if (blinkCloseTimeout !== null) window.clearTimeout(blinkCloseTimeout);
      window.clearInterval(idleInterval);
      if (flareTimerRef.current !== null) window.clearTimeout(flareTimerRef.current);
    };
  }, [
    reducedMotion,
    pageActive,
    handNormXRef,
    handRunningRef,
    skullTrackingHandRef,
    lookAtViewportPoint,
  ]);

  const handleSkullActivate = useCallback(() => {
    if (rectCacheRef.current.width <= 1) {
      updateRectCache();
    }
    const c = rectCacheRef.current;
    onSkullClick(c.left + c.width * 0.5, c.top + c.height * 0.04);

    setFlaring(true);
    if (flareTimerRef.current !== null) window.clearTimeout(flareTimerRef.current);
    flareTimerRef.current = window.setTimeout(() => {
      setFlaring(false);
      flareTimerRef.current = null;
    }, FLARE_DURATION_MS);

    if (reducedMotion) return;

    if (wrapRef.current) {
      const shakeStep = CLICK_SHAKE_DURATION_S / 4;
      gsap.fromTo(
        wrapRef.current,
        { x: 0, rotation: 0 },
        {
          keyframes: [
            { x: -3, rotation: -2.5, duration: shakeStep, ease: 'power2.out' },
            { x: 3, rotation: 2.5, duration: shakeStep, ease: 'power2.inOut' },
            { x: -1.5, rotation: -1, duration: shakeStep, ease: 'power2.inOut' },
            { x: 0, rotation: 0, duration: shakeStep, ease: 'power2.out' },
          ],
          overwrite: 'auto',
        }
      );
    }

    if (jawRef.current) {
      const step = JAW_CLATTER_DURATION_S / 4;
      gsap.fromTo(
        jawRef.current,
        { y: 0 },
        {
          keyframes: [
            { y: 15, duration: step, ease: 'power2.out' },
            { y: 1, duration: step, ease: 'power2.in' },
            { y: 12, duration: step, ease: 'power2.out' },
            { y: 0, duration: step, ease: 'power2.in' },
          ],
          overwrite: 'auto',
        }
      );
    }
  }, [onSkullClick, reducedMotion, updateRectCache]);

  return (
    <button
      ref={wrapRef}
      type="button"
      role="button"
      className={`nf-skull-btn${flaring ? ' is-flaring' : ''}${angry ? ' is-angry' : ''}`}
      onClick={handleSkullActivate}
      aria-label={ariaLabel}
      tabIndex={0}
    >
      <svg
        ref={svgRef}
        className="nf-skull-svg"
        viewBox={`0 0 ${VIEW_W} ${VIEW_H}`}
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
      >
        <defs>
          <radialGradient id="nfBoneGrad" cx="46%" cy="34%" r="65%">
            <stop offset="0%" stopColor="#F5ECEE" />
            <stop offset="56%" stopColor="#D4C2C7" />
            <stop offset="100%" stopColor="#6E5159" />
          </radialGradient>

          <linearGradient id="nfJawGrad" x1="50%" y1="0%" x2="50%" y2="100%">
            <stop offset="0%" stopColor="#D4C2C7" />
            <stop offset="100%" stopColor="#583E46" />
          </linearGradient>

          <radialGradient id="nfPupilGlow" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stopColor="#FFF6F7" />
            <stop offset="32%" stopColor="#FF3045" />
            <stop offset="72%" stopColor="#E0182D" stopOpacity="0.88" />
            <stop offset="100%" stopColor="#E0182D" stopOpacity="0" />
          </radialGradient>

          <clipPath id="nfLeftSocketClip">
            <ellipse cx={LEFT_SOCKET_SVG.x} cy={LEFT_SOCKET_SVG.y} rx="23" ry="19" />
          </clipPath>

          <clipPath id="nfRightSocketClip">
            <ellipse cx={RIGHT_SOCKET_SVG.x} cy={RIGHT_SOCKET_SVG.y} rx="23" ry="19" />
          </clipPath>
        </defs>

        {/* Lower Jaw (articulates on click clatter) */}
        <g ref={jawRef}>
          <path
            d="M 62 174 L 68 214 Q 110 242 152 214 L 158 174 L 143 182 L 77 182 Z"
            fill="url(#nfJawGrad)"
            stroke="#3B101C"
            strokeWidth="2.5"
          />
          {/* Lower Teeth Row */}
          <rect x="78" y="182" width="11" height="16" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
          <rect x="91" y="183" width="12" height="17" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
          <rect x="104" y="184" width="12" height="17" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
          <rect x="117" y="183" width="12" height="17" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
          <rect x="131" y="182" width="11" height="16" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
        </g>

        {/* Main Cranium & Cheek Notches */}
        <path
          d="M 110 14
             C 56 14 26 52 26 102
             C 26 124 35 138 42 146
             L 32 162
             L 55 168
             L 66 190
             L 154 190
             L 165 168
             L 188 162
             L 178 146
             C 185 138 194 124 194 102
             C 194 52 164 14 110 14 Z"
          fill="url(#nfBoneGrad)"
          stroke="#E0182D"
          strokeOpacity="0.48"
          strokeWidth="2.2"
        />

        {/* Upper Teeth */}
        <rect x="74" y="172" width="12" height="18" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
        <rect x="87" y="173" width="11" height="19" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
        <rect x="99" y="174" width="11" height="19" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
        <rect x="111" y="174" width="11" height="19" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
        <rect x="123" y="173" width="11" height="19" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />
        <rect x="135" y="172" width="12" height="18" rx="3" fill="#EFE4E6" stroke="#28161C" strokeWidth="1.8" />

        {/* Subtle Cranium Cracks */}
        <path
          d="M 116 17 L 122 36 L 114 48 L 124 62 M 46 72 L 58 80 L 54 91"
          stroke="#3B101C"
          strokeOpacity="0.58"
          strokeWidth="2"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Nose Cavity */}
        <path
          d="M 110 132 L 99 157 Q 105 162 110 156 Q 115 162 121 157 Z"
          fill="#090507"
          stroke="#3B101C"
          strokeWidth="1.6"
        />

        {/* Left Eye Socket + Tracked Pupil + Blink Shutter */}
        <ellipse
          cx={LEFT_SOCKET_SVG.x}
          cy={LEFT_SOCKET_SVG.y}
          rx="23"
          ry="19"
          fill="#060305"
          stroke="#2E0C15"
          strokeWidth="2"
        />
        <g clipPath="url(#nfLeftSocketClip)">
          <g ref={leftPupilRef}>
            <circle cx={LEFT_SOCKET_SVG.x} cy={LEFT_SOCKET_SVG.y} r="14" fill="url(#nfPupilGlow)" />
            <circle cx={LEFT_SOCKET_SVG.x} cy={LEFT_SOCKET_SVG.y} r="5.5" fill="#E0182D" />
            <circle cx={LEFT_SOCKET_SVG.x - 1.8} cy={LEFT_SOCKET_SVG.y - 1.8} r="2" fill="#FFF8F9" />
          </g>
          <rect
            ref={leftLidRef}
            x={LEFT_SOCKET_SVG.x - 24}
            y={LEFT_SOCKET_SVG.y - 20}
            width="48"
            height="40"
            fill="#1D1217"
            style={{ transformOrigin: `${LEFT_SOCKET_SVG.x}px ${LEFT_SOCKET_SVG.y - 20}px`, transform: 'scaleY(0)' }}
          />
        </g>

        {/* Right Eye Socket + Tracked Pupil + Blink Shutter */}
        <ellipse
          cx={RIGHT_SOCKET_SVG.x}
          cy={RIGHT_SOCKET_SVG.y}
          rx="23"
          ry="19"
          fill="#060305"
          stroke="#2E0C15"
          strokeWidth="2"
        />
        <g clipPath="url(#nfRightSocketClip)">
          <g ref={rightPupilRef}>
            <circle cx={RIGHT_SOCKET_SVG.x} cy={RIGHT_SOCKET_SVG.y} r="14" fill="url(#nfPupilGlow)" />
            <circle cx={RIGHT_SOCKET_SVG.x} cy={RIGHT_SOCKET_SVG.y} r="5.5" fill="#E0182D" />
            <circle cx={RIGHT_SOCKET_SVG.x - 1.8} cy={RIGHT_SOCKET_SVG.y - 1.8} r="2" fill="#FFF8F9" />
          </g>
          <rect
            ref={rightLidRef}
            x={RIGHT_SOCKET_SVG.x - 24}
            y={RIGHT_SOCKET_SVG.y - 20}
            width="48"
            height="40"
            fill="#1D1217"
            style={{ transformOrigin: `${RIGHT_SOCKET_SVG.x}px ${RIGHT_SOCKET_SVG.y - 20}px`, transform: 'scaleY(0)' }}
          />
        </g>
      </svg>
    </button>
  );
}
