import { useCallback, useEffect, useRef } from 'react';
import gsap from 'gsap';
import { withBase } from '../../config/paths';
import type { RuleCard } from '../../content/event';

// ============================================================================
// Named 3D Coffin Flip & Hover Timing Constants (~1.30s total flip)
// ============================================================================
export const FLIP_ANTICIPATION_S = 0.12;
export const FLIP_LAUNCH_S = 0.78;
export const FLIP_MID_BURST_AT_S = 0.36;
export const FLIP_SETTLE_THUD_S = 0.4; // 0.12 + 0.78 + 0.40 = 1.30s total
export const FLIP_REVERSE_S = 0.65;
export const RULE_LINE_STAGGER_S = 0.1;

export const DEFAULT_MAX_TILT_DEG = 10;
export const HOVER_LIFT_Z_PX = 40;
export const HOVER_LIFT_Y_PX = -10;
export const FLIP_CAMERA_PUSH_Z_PX = 220;
export const FLIP_CAMERA_SCALE = 1.06;
export const OTHER_CARD_DIM_BRIGHTNESS = 0.55;
export const OTHER_CARD_PUSH_Z_PX = -60;
export const REDUCED_MOTION_CROSSFADE_S = 0.3;

let coffinDecoded = false;
export function preDecodeCoffinFront(): void {
  if (coffinDecoded || typeof Image === 'undefined') return;
  coffinDecoded = true;
  const img = new Image();
  img.src = withBase('/img/coffin-front.webp');
  img.decode?.().catch(() => {});
}

function supports3DPreserve(): boolean {
  if (typeof CSS === 'undefined' || !CSS.supports) return false;
  return (
    CSS.supports('transform-style', 'preserve-3d') &&
    CSS.supports('perspective', '1600px')
  );
}

function RuleCardIcon({ icon }: { icon: RuleCard['icon'] }) {
  if (icon === 'hammer') {
    return (
      <svg className="coffin-back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <path d="m15 12-8.5 8.5c-.83.83-2.17.83-3 0 0 0 0 0 0 0a2.12 2.12 0 0 1 0-3L12 9" />
        <path d="M17.64 15 22 10.64" />
        <path d="m20.91 11.7-1.25-1.25c-.6-.6-.93-1.4-.93-2.25v-.86L16.01 4.6a5.56 5.56 0 0 0-3.94-1.64H9l.92.82A6.18 6.18 0 0 1 12 8.4v1.56l2 2h2.47l2.26 1.91" />
      </svg>
    );
  }
  if (icon === 'anchor') {
    return (
      <svg className="coffin-back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
        <circle cx="12" cy="5" r="3" />
        <line x1="12" y1="22" x2="12" y2="8" />
        <path d="M5 12H2a10 10 0 0 0 20 0h-3" />
      </svg>
    );
  }
  return (
    <svg className="coffin-back-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.75" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M2.06 12.35a1 1 0 0 1 0-.7C3.5 7.73 7.36 5 12 5s8.5 2.73 9.94 6.65a1 1 0 0 1 0 .7C20.5 16.27 16.64 19 12 19s-8.5-2.73-9.94-6.65Z" />
      <circle cx="12" cy="12" r="3.1" />
    </svg>
  );
}

interface CoffinCardProps {
  card: RuleCard;
  index: number;
  isFlipped: boolean;
  anyFlipped: boolean;
  isAnimating: boolean;
  reducedMotion: boolean;
  finePointer: boolean;
  maxTiltDeg: number;
  flipDurationS: number;
  entranceRef: (el: HTMLDivElement | null) => void;
  onRequestToggle: (id: RuleCard['id']) => void;
  onFlipPhaseStart: (isOpening: boolean) => void;
  onFlipPhaseEnd: () => void;
  onMidFlipBurst: (btnEl: HTMLElement) => void;
  onHoverChange: (btnEl: HTMLElement | null) => void;
}

export function CoffinCard({
  card,
  index,
  isFlipped,
  anyFlipped,
  isAnimating,
  reducedMotion,
  finePointer,
  maxTiltDeg,
  flipDurationS,
  entranceRef,
  onRequestToggle,
  onFlipPhaseStart,
  onFlipPhaseEnd,
  onMidFlipBurst,
  onHoverChange,
}: CoffinCardProps) {
  const btnRef = useRef<HTMLButtonElement>(null);
  const tiltRef = useRef<HTMLDivElement>(null);
  const dimRef = useRef<HTMLDivElement>(null);
  const card3DRef = useRef<HTMLDivElement>(null);
  const frontFaceRef = useRef<HTMLDivElement>(null);
  const backFaceRef = useRef<HTMLDivElement>(null);
  const shadowRef = useRef<HTMLDivElement>(null);
  const numeralRef = useRef<HTMLSpanElement>(null);
  const ruleLineRefs = useRef<(HTMLLIElement | null)[]>([]);

  const quickRxRef = useRef<gsap.QuickToFunc | null>(null);
  const quickRyRef = useRef<gsap.QuickToFunc | null>(null);
  const quickYRef = useRef<gsap.QuickToFunc | null>(null);
  const quickZRef = useRef<gsap.QuickToFunc | null>(null);
  const flipTlRef = useRef<gsap.core.Timeline | null>(null);
  const prevFlippedRef = useRef(false);
  const use3D = !reducedMotion && supports3DPreserve();

  useEffect(() => {
    preDecodeCoffinFront();
  }, []);

  // Setup GSAP quickTo smooth pointer tilt on fine-pointer non-reduced desktop
  useEffect(() => {
    const tiltEl = tiltRef.current;
    if (!tiltEl || !finePointer || reducedMotion || !use3D) {
      quickRxRef.current = null;
      quickRyRef.current = null;
      quickYRef.current = null;
      quickZRef.current = null;
      return;
    }

    gsap.set(tiltEl, { transformPerspective: 1600 });
    quickRxRef.current = gsap.quickTo(tiltEl, 'rotationX', { duration: 0.32, ease: 'power3.out' });
    quickRyRef.current = gsap.quickTo(tiltEl, 'rotationY', { duration: 0.32, ease: 'power3.out' });
    quickYRef.current = gsap.quickTo(tiltEl, 'y', { duration: 0.35, ease: 'power3.out' });
    quickZRef.current = gsap.quickTo(tiltEl, 'z', { duration: 0.35, ease: 'power3.out' });

    return () => {
      gsap.killTweensOf(tiltEl);
    };
  }, [finePointer, reducedMotion, use3D]);

  // Recess & dim non-active cards when another card is open
  useEffect(() => {
    const dimEl = dimRef.current;
    if (!dimEl) return;

    const shouldRecess = anyFlipped && !isFlipped;
    gsap.to(dimEl, {
      z: use3D && shouldRecess ? OTHER_CARD_PUSH_Z_PX : 0,
      filter: shouldRecess ? `brightness(${OTHER_CARD_DIM_BRIGHTNESS})` : 'brightness(1)',
      duration: reducedMotion ? 0.25 : 0.45,
      ease: 'power2.out',
      overwrite: 'auto',
    });
  }, [anyFlipped, isFlipped, reducedMotion, use3D]);

  // Execute full 3D flip timeline OR graceful reduced/fallback crossfade
  useEffect(() => {
    const wasFlipped = prevFlippedRef.current;
    prevFlippedRef.current = isFlipped;
    if (wasFlipped === isFlipped) return;

    const tiltEl = tiltRef.current;
    const cardEl = card3DRef.current;
    const frontEl = frontFaceRef.current;
    const backEl = backFaceRef.current;
    const shadowEl = shadowRef.current;
    const numeralEl = numeralRef.current;
    const lines = ruleLineRefs.current.filter((el): el is HTMLLIElement => el !== null);
    const btnEl = btnRef.current;
    if (!cardEl || !tiltEl || !frontEl || !backEl) return;

    flipTlRef.current?.kill();

    if (!use3D) {
      // Crossfade fallback for reduced motion or non-3D environments
      if (numeralEl) gsap.set(numeralEl, { opacity: 1 });
      gsap.set(lines, { opacity: 1, y: 0, clipPath: 'none' });
      lines.forEach((l) => l.classList.add('is-revealed'));

      if (isFlipped) {
        gsap.set(backEl, { rotationY: 0, visibility: 'visible' });
        gsap.to(frontEl, { opacity: 0, duration: REDUCED_MOTION_CROSSFADE_S, ease: 'power1.out' });
        gsap.fromTo(
          backEl,
          { opacity: 0 },
          { opacity: 1, duration: REDUCED_MOTION_CROSSFADE_S, ease: 'power1.out' }
        );
      } else {
        gsap.to(backEl, { opacity: 0, duration: REDUCED_MOTION_CROSSFADE_S, ease: 'power1.out' });
        gsap.to(frontEl, { opacity: 1, duration: REDUCED_MOTION_CROSSFADE_S, ease: 'power1.out' });
      }
      return;
    }

    gsap.set(backEl, { rotationY: 180, opacity: 1, visibility: 'visible' });
    gsap.set(frontEl, { opacity: 1, visibility: 'visible' });

    const scaleTime = Math.max(0.5, flipDurationS / 1.3);
    onFlipPhaseStart(isFlipped);

    // Promote only during active flip choreography
    cardEl.style.willChange = 'transform';
    tiltEl.style.willChange = 'transform';

    if (isFlipped) {
      gsap.set(lines, { opacity: 0, y: 14 });
      lines.forEach((l) => l.classList.remove('is-revealed'));
      if (numeralEl) gsap.set(numeralEl, { opacity: 0.2, scale: 0.9 });

      const tl = gsap.timeline({
        onComplete: () => {
          cardEl.style.willChange = 'auto';
          tiltEl.style.willChange = 'auto';
          onFlipPhaseEnd();
        },
      });

      const d1 = FLIP_ANTICIPATION_S * scaleTime;
      const d2 = FLIP_LAUNCH_S * scaleTime;
      const d3 = FLIP_SETTLE_THUD_S * scaleTime;

      // 1. Anticipation squash + crimson charge
      tl.to(
        tiltEl,
        {
          scale: 0.97,
          rotationX: 4,
          rotationY: 0,
          y: 0,
          z: -16,
          duration: d1,
          ease: 'power2.in',
        },
        0
      );

      // 2. Launch forward + rotateY 0 -> 180 with back.out(1.4) & rotateZ wobble
      tl.to(
        tiltEl,
        {
          z: FLIP_CAMERA_PUSH_Z_PX,
          scale: FLIP_CAMERA_SCALE,
          rotationX: 0,
          y: -14,
          duration: d2 * 0.72,
          ease: 'power2.out',
        },
        d1
      );
      tl.to(
        cardEl,
        {
          rotationY: 180,
          keyframes: [
            { rotationZ: -2.4, duration: d2 * 0.35 },
            { rotationZ: 1.6, duration: d2 * 0.35 },
            { rotationZ: 0, duration: d2 * 0.3 },
          ],
          duration: d2,
          ease: 'back.out(1.4)',
        },
        d1
      );
      if (shadowEl) {
        tl.to(
          shadowEl,
          { scale: 1.24, opacity: 0.38, duration: d2 * 0.7, ease: 'power2.out' },
          d1
        );
      }

      // 3. Mid-flip bursts + screen flash + camera nudge
      tl.call(
        () => {
          if (btnEl) onMidFlipBurst(btnEl);
        },
        undefined,
        d1 + FLIP_MID_BURST_AT_S * scaleTime
      );

      // 4. Heavy "thud" settle back to z = 0 + shadow bounce
      const settleAt = d1 + d2 * 0.85;
      tl.to(
        tiltEl,
        {
          z: 0,
          y: 0,
          keyframes: [
            { scale: 1.02, duration: d3 * 0.45, ease: 'power2.in' },
            { scale: 1, duration: d3 * 0.55, ease: 'power3.out' },
          ],
          duration: d3,
        },
        settleAt
      );
      if (shadowEl) {
        tl.to(
          shadowEl,
          {
            keyframes: [
              { scale: 0.92, opacity: 0.86, duration: d3 * 0.45 },
              { scale: 1, opacity: 0.68, duration: d3 * 0.55 },
            ],
            duration: d3,
          },
          settleAt
        );
      }

      // Reveal rule lines one-by-one (0.1s stagger + underline sweep) + glowing numeral
      const linesAt = settleAt + d3 * 0.45;
      if (numeralEl) {
        tl.to(
          numeralEl,
          { opacity: 1, scale: 1, duration: 0.35, ease: 'power2.out' },
          linesAt
        );
      }
      lines.forEach((lineEl, idx) => {
        const at = linesAt + idx * RULE_LINE_STAGGER_S;
        tl.to(
          lineEl,
          {
            opacity: 1,
            y: 0,
            duration: 0.28,
            ease: 'power2.out',
            onStart: () => lineEl.classList.add('is-revealed'),
          },
          at
        );
      });

      flipTlRef.current = tl;
    } else {
      // Snappy reverse flip back to coffin front
      const dRev = Math.max(0.32, FLIP_REVERSE_S * scaleTime);
      const tl = gsap.timeline({
        onComplete: () => {
          cardEl.style.willChange = 'auto';
          tiltEl.style.willChange = 'auto';
          lines.forEach((l) => l.classList.remove('is-revealed'));
          onFlipPhaseEnd();
        },
      });

      tl.to(
        tiltEl,
        {
          keyframes: [
            { z: 95, scale: 1.03, y: -6, duration: dRev * 0.45, ease: 'power2.out' },
            { z: 0, scale: 1, y: 0, rotationX: 0, rotationY: 0, duration: dRev * 0.55, ease: 'power3.out' },
          ],
          duration: dRev,
        },
        0
      );
      tl.to(
        cardEl,
        {
          rotationY: 0,
          rotationZ: 0,
          duration: dRev,
          ease: 'power2.inOut',
        },
        0
      );
      if (shadowEl) {
        tl.to(shadowEl, { scale: 1, opacity: 0.6, duration: dRev, ease: 'power2.out' }, 0);
      }

      flipTlRef.current = tl;
    }

    return () => {
      flipTlRef.current?.kill();
    };
  }, [
    isFlipped,
    use3D,
    flipDurationS,
    onFlipPhaseStart,
    onFlipPhaseEnd,
    onMidFlipBurst,
  ]);

  const handlePointerMove = useCallback(
    (e: React.PointerEvent<HTMLButtonElement>) => {
      const btnEl = btnRef.current;
      if (!btnEl || !finePointer || reducedMotion) return;

      const rect = btnEl.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const rx = (e.clientX - rect.left) / rect.width;
      const ry = (e.clientY - rect.top) / rect.height;
      btnEl.style.setProperty('--mx', `${(rx * 100).toFixed(1)}%`);
      btnEl.style.setProperty('--my', `${(ry * 100).toFixed(1)}%`);

      if (isAnimating) return;
      const nx = rx * 2 - 1;
      const ny = ry * 2 - 1;
      const tiltX = Math.max(-maxTiltDeg, Math.min(maxTiltDeg, -ny * maxTiltDeg));
      const tiltY = Math.max(-maxTiltDeg, Math.min(maxTiltDeg, nx * maxTiltDeg));

      quickRxRef.current?.(tiltX);
      quickRyRef.current?.(tiltY);
      quickYRef.current?.(HOVER_LIFT_Y_PX);
      quickZRef.current?.(HOVER_LIFT_Z_PX);
      if (shadowRef.current) {
        gsap.to(shadowRef.current, {
          scale: 0.92,
          opacity: 0.85,
          x: -nx * 10,
          duration: 0.25,
          overwrite: 'auto',
        });
      }
    },
    [finePointer, reducedMotion, isAnimating, maxTiltDeg]
  );

  const handlePointerEnter = useCallback(() => {
    if (btnRef.current && finePointer && !reducedMotion) {
      btnRef.current.classList.add('is-hovered');
      onHoverChange(btnRef.current);
    }
  }, [finePointer, reducedMotion, onHoverChange]);

  const handlePointerLeave = useCallback(() => {
    const btnEl = btnRef.current;
    btnEl?.classList.remove('is-hovered');
    onHoverChange(null);

    if (isAnimating || !finePointer || reducedMotion) return;
    quickRxRef.current?.(0);
    quickRyRef.current?.(0);
    quickYRef.current?.(0);
    quickZRef.current?.(0);
    if (shadowRef.current) {
      gsap.to(shadowRef.current, {
        scale: 1,
        opacity: 0.6,
        x: 0,
        duration: 0.35,
        overwrite: 'auto',
      });
    }
  }, [isAnimating, finePointer, reducedMotion, onHoverChange]);

  const labelReadable =
    card.title.charAt(0).toUpperCase() + card.title.slice(1).toLowerCase();

  return (
    <div ref={entranceRef} className={`coffin-entrance coffin-entrance--${index}`}>
      <div className={`coffin-rest coffin-rest--${index}`}>
        <div
          className={`coffin-float coffin-float--${index}${isFlipped ? ' is-static' : ''}`}
        >
          <div ref={shadowRef} className="coffin-shadow" aria-hidden="true" />

          <div className="coffin-scene">
            <button
              ref={btnRef}
              type="button"
              className={`coffin-btn${isFlipped ? ' is-flipped' : ''}${
                anyFlipped && !isFlipped ? ' is-recessed' : ''
              }`}
              aria-pressed={isFlipped}
              aria-label={`Flip card: ${labelReadable}`}
              onClick={() => {
                if (!isAnimating) onRequestToggle(card.id);
              }}
              onPointerEnter={handlePointerEnter}
              onPointerMove={handlePointerMove}
              onPointerLeave={handlePointerLeave}
            >
              <span className="coffin-ground-glow" aria-hidden="true" />

              <div ref={tiltRef} className="coffin-tilt">
                <div ref={dimRef} className="coffin-dim">
                  <div ref={card3DRef} className="coffin-card">
                    {/* FRONT FACE: Graveyard Coffin Illustration */}
                    <div
                      ref={frontFaceRef}
                      className="coffin-face coffin-face--front"
                    >
                      <img
                        src={withBase('/img/coffin-front.webp')}
                        srcSet={`${withBase('/img/coffin-front.webp')} 768w, ${withBase('/img/coffin-front@2x.webp')} 1280w`}
                        sizes="(max-width: 640px) 84vw, (max-width: 1024px) 44vw, 25vw"
                        alt=""
                        className="coffin-front-img"
                        loading="lazy"
                        decoding="async"
                      />
                      <span className="coffin-front-specular" aria-hidden="true" />
                      <span className="coffin-front-rim" aria-hidden="true" />
                      <span className="coffin-front-badge" aria-hidden="true">
                        <span className="coffin-front-numeral">{card.numeral}</span>
                        <span className="coffin-front-title">{card.title}</span>
                      </span>
                    </div>

                    {/* BACK FACE: Exact Hexagon Clipped Leather/Wood Engraved Rules */}
                    <div
                      ref={backFaceRef}
                      className="coffin-face coffin-face--back"
                    >
                      <div className="coffin-back-texture" aria-hidden="true" />

                      {/* Crisp inset --wine hairline following exact hexagon proportions */}
                      <svg
                        className="coffin-back-hex-frame"
                        viewBox="0 0 846 1489"
                        preserveAspectRatio="none"
                        aria-hidden="true"
                      >
                        <polygon
                          points="174,4.5 671,4.5 844,326 616,1484.5 235,1484.5 2,326"
                          className="coffin-back-hex-outer"
                        />
                        <polygon
                          points="191,27 654,27 816,329 598,1458 253,1458 30,329"
                          className="coffin-back-hex-inner"
                        />
                      </svg>

                      <div className="coffin-back-content">
                        <div className="coffin-back-head">
                          <RuleCardIcon icon={card.icon} />
                          <span ref={numeralRef} className="coffin-back-numeral">
                            {card.numeral}
                          </span>
                          <h3 className="coffin-back-title">{card.title}</h3>
                        </div>

                        <ul className="coffin-rules-list">
                          {card.items.map((ruleText, ruleIdx) => (
                            <li
                              key={ruleIdx}
                              ref={(el) => {
                                ruleLineRefs.current[ruleIdx] = el;
                              }}
                              className="coffin-rule-item"
                            >
                              <span className="coffin-rule-bullet" aria-hidden="true">
                                +
                              </span>
                              <span className="coffin-rule-text">
                                {ruleText}
                                <span className="coffin-rule-underline" aria-hidden="true" />
                              </span>
                            </li>
                          ))}
                        </ul>

                        <p className="coffin-back-counter">{card.counter}</p>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
