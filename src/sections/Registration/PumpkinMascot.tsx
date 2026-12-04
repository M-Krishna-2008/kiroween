import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { withBase } from '../../config/paths';

export type PumpkinState = 'idle' | 'typing' | 'angry' | 'happy';

const OUTGOING_DURATION_S = 0.2;
const INCOMING_DURATION_S = 0.35;
const INCOMING_EASE = 'back.out(2)';
const SPARKLE_ANGLES = [0, 72, 144, 216, 288] as const;

export const PUMPKIN_SPRITE_URLS = {
  happy: withBase('/img/pumpkin-happy.webp'),
  angry: withBase('/img/pumpkin-angry.webp'),
  typing: withBase('/img/pumpkin-thinking.webp'),
} as const;

let preloaded = false;
export function preloadPumpkinSprites(): void {
  if (preloaded || typeof Image === 'undefined') return;
  preloaded = true;
  Object.values(PUMPKIN_SPRITE_URLS).forEach((src) => {
    const img = new Image();
    img.src = src;
  });
}

interface PumpkinMascotProps {
  state: PumpkinState;
  reducedMotion: boolean;
  label: string;
}

function getStatusDescription(label: string, state: PumpkinState): string {
  switch (state) {
    case 'angry':
      return `${label} needs attention`;
    case 'typing':
      return `Checking ${label}`;
    case 'happy':
      return `${label} valid`;
    default:
      return '';
  }
}

export function PumpkinMascot({
  state,
  reducedMotion,
  label,
}: PumpkinMascotProps) {
  const happyRef = useRef<HTMLImageElement>(null);
  const angryRef = useRef<HTMLImageElement>(null);
  const thinkingRef = useRef<HTMLImageElement>(null);
  const qMarkRef = useRef<HTMLSpanElement>(null);
  const sparklesRef = useRef<(HTMLSpanElement | null)[]>([]);
  const prevStateRef = useRef<PumpkinState>('idle');
  const bobTweenRef = useRef<gsap.core.Tween | null>(null);

  useEffect(() => {
    preloadPumpkinSprites();
  }, []);

  useEffect(() => {
    const imgByState: Record<Exclude<PumpkinState, 'idle'>, HTMLImageElement | null> = {
      happy: happyRef.current,
      angry: angryRef.current,
      typing: thinkingRef.current,
    };

    const allImgs = [happyRef.current, angryRef.current, thinkingRef.current].filter(
      (el): el is HTMLImageElement => el !== null
    );
    const qEl = qMarkRef.current;

    const killAll = () => {
      bobTweenRef.current?.kill();
      bobTweenRef.current = null;
      gsap.killTweensOf(allImgs);
      if (qEl) gsap.killTweensOf(qEl);
      sparklesRef.current.forEach((sp) => {
        if (sp) gsap.killTweensOf(sp);
      });
    };

    const prevState = prevStateRef.current;
    prevStateRef.current = state;

    bobTweenRef.current?.kill();
    bobTweenRef.current = null;
    if (qEl) gsap.killTweensOf(qEl);

    if (reducedMotion) {
      allImgs.forEach((img) => gsap.set(img, { autoAlpha: 0, scale: 1, rotation: 0, y: 0 }));
      if (qEl) gsap.set(qEl, { autoAlpha: 0, y: 0 });
      if (state !== 'idle') {
        const target = imgByState[state];
        if (target) gsap.set(target, { autoAlpha: 1, scale: 1, rotation: 0, y: 0 });
        if (state === 'typing' && qEl) gsap.set(qEl, { autoAlpha: 0.9, y: 0 });
      }
      return killAll;
    }

    // Initial mount or staying idle: keep all mascots scaled down cleanly
    if (state === 'idle') {
      allImgs.forEach((img) => {
        gsap.to(img, {
          autoAlpha: 0,
          scale: 0,
          rotation: -8,
          duration: OUTGOING_DURATION_S,
          ease: 'power2.in',
          overwrite: 'auto',
        });
      });
      if (qEl) gsap.set(qEl, { autoAlpha: 0 });
      return killAll;
    }

    // Shrink & rotate out outgoing image if changing state
    if (prevState !== 'idle' && prevState !== state) {
      const prevEl = imgByState[prevState];
      if (prevEl) {
        gsap.to(prevEl, {
          autoAlpha: 0,
          scale: 0.4,
          rotation: -14,
          duration: OUTGOING_DURATION_S,
          ease: 'power2.in',
          overwrite: 'auto',
        });
      }
    }

    // Hide unrelated non-outgoing faces
    (['happy', 'angry', 'typing'] as const).forEach((key) => {
      if (key !== state && key !== prevState && imgByState[key]) {
        gsap.set(imgByState[key], { autoAlpha: 0, scale: 0.4, y: 0, rotation: 0 });
      }
    });

    const nextEl = imgByState[state];
    if (nextEl && prevState !== state) {
      gsap.fromTo(
        nextEl,
        { autoAlpha: 0, scale: 0.4, rotation: state === 'angry' ? 12 : -14, y: 0 },
        {
          autoAlpha: 1,
          scale: 1,
          duration: INCOMING_DURATION_S,
          ease: INCOMING_EASE,
          overwrite: 'auto',
          keyframes:
            state === 'happy'
              ? [
                  { rotation: 7, scale: 1.08, duration: 0.16 },
                  { rotation: -4, scale: 0.97, duration: 0.11 },
                  { rotation: 0, scale: 1, duration: 0.1 },
                ]
              : [
                  { rotation: -6, duration: 0.15 },
                  { rotation: 4, duration: 0.11 },
                  { rotation: 0, duration: 0.09 },
                ],
        }
      );
    }

    // Thinking subtle question-mark bob
    if (state === 'typing') {
      if (qEl) {
        gsap.set(qEl, { autoAlpha: 1, y: 0 });
        bobTweenRef.current = gsap.to(qEl, {
          y: -4,
          rotation: 8,
          duration: 0.7,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
        });
      }
      if (nextEl) {
        gsap.to(nextEl, {
          y: -2.5,
          duration: 0.95,
          ease: 'sine.inOut',
          repeat: -1,
          yoyo: true,
          delay: INCOMING_DURATION_S,
        });
      }
    } else if (qEl) {
      gsap.set(qEl, { autoAlpha: 0, y: 0, rotation: 0 });
    }

    // Happy sparkle burst (4-6 tiny gold dots shooting radially outward)
    if (state === 'happy' && prevState !== 'happy') {
      sparklesRef.current.forEach((sp, idx) => {
        if (!sp) return;
        const rad = (SPARKLE_ANGLES[idx] * Math.PI) / 180;
        const dist = 26 + (idx % 2) * 8;
        gsap.fromTo(
          sp,
          { x: 0, y: 0, scale: 0.4, opacity: 1 },
          {
            x: Math.cos(rad) * dist,
            y: Math.sin(rad) * dist,
            scale: 1.15,
            opacity: 0,
            duration: 0.52,
            ease: 'power2.out',
            overwrite: 'auto',
          }
        );
      });
    }

    return killAll;
  }, [state, reducedMotion]);

  const srStatus = getStatusDescription(label, state);

  return (
    <div className={`reg-mascot reg-mascot--${state}`}>
      {/* One persistent stack of 3 preloaded images prevents state swap flicker */}
      <img
        ref={happyRef}
        src={PUMPKIN_SPRITE_URLS.happy}
        alt=""
        className="reg-mascot-img"
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        style={{ opacity: 0, visibility: 'hidden' }}
      />
      <img
        ref={angryRef}
        src={PUMPKIN_SPRITE_URLS.angry}
        alt=""
        className="reg-mascot-img"
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        style={{ opacity: 0, visibility: 'hidden' }}
      />
      <img
        ref={thinkingRef}
        src={PUMPKIN_SPRITE_URLS.typing}
        alt=""
        className="reg-mascot-img"
        loading="lazy"
        decoding="async"
        aria-hidden="true"
        style={{ opacity: 0, visibility: 'hidden' }}
      />

      <span ref={qMarkRef} className="reg-mascot-qmark" aria-hidden="true">
        ?
      </span>

      <span className="reg-mascot-sparkles" aria-hidden="true">
        {SPARKLE_ANGLES.map((_, idx) => (
          <span
            key={idx}
            ref={(el) => {
              sparklesRef.current[idx] = el;
            }}
            className="reg-mascot-sparkle"
          />
        ))}
      </span>

      <span className="visually-hidden">{srStatus}</span>
    </div>
  );
}
