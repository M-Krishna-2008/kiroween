import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SCROLL_SCRUB_SMOOTH } from '../../config/scroll';
import { EVENT } from '../../content/event';

gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// Named Timing, Delay & Ease Constants (adjust here to tune About reveal)
// ============================================================================
export const ABOUT_TRIGGER_START = 'top 70%'; // fires once ~30% of section is visible

export const HAND_ENTRANCE_DURATION = 1.4;
export const HAND_ENTRANCE_EASE = 'power3.out';
export const HAND_ENTRANCE_X_PERCENT = 18;
export const HAND_ENTRANCE_ROTATE_DEG = 6;
export const HAND_ENTRANCE_SCALE = 1.35;
export const HAND_ENTRANCE_BLUR_PX = 12;

export const CONTENT_REVEAL_DELAY = 0.25;
export const CONTENT_STAGGER = 0.25;
export const CONTENT_REVEAL_DURATION = 0.9;
export const CONTENT_REVEAL_EASE = 'power3.out';
export const CONTENT_START_SCALE = 1.6;
export const CONTENT_START_BLUR_PX = 14;

export const STAT_COUNT_DURATION = 1.3;
export const STAT_COUNT_EASE = 'power2.out';

export const HAND_IDLE_FLOAT_Y = 10;
export const HAND_IDLE_FLOAT_HALF_DURATION = 3.0; // 6s full yoyo cycle
export const HAND_PARALLAX_DISTANCE = 40;
export const HAND_TILT_MAX_DEG = 4;

export interface AboutTimelineRefs {
  sectionRef: React.RefObject<HTMLElement>;
  handParallaxRef: React.RefObject<HTMLDivElement>;
  handEntranceRef: React.RefObject<HTMLDivElement>;
  handIdleRef: React.RefObject<HTMLDivElement>;
  eyebrowRef: React.RefObject<HTMLParagraphElement>;
  headingRef: React.RefObject<HTMLHeadingElement>;
  leadRef: React.RefObject<HTMLParagraphElement>;
  trickCardRef: React.RefObject<HTMLElement>;
  treatCardRef: React.RefObject<HTMLElement>;
  statsRowRef: React.RefObject<HTMLDListElement>;
  statValueRefs: React.MutableRefObject<(HTMLSpanElement | null)[]>;
  chipsRef: React.RefObject<HTMLUListElement>;
  ctaRef: React.RefObject<HTMLDivElement>;
}

interface UseAboutTimelineOptions {
  refs: AboutTimelineRefs;
  reducedMotion: boolean;
  finePointer: boolean;
}

export function useAboutTimeline({
  refs,
  reducedMotion,
  finePointer,
}: UseAboutTimelineOptions) {
  useEffect(() => {
    const section = refs.sectionRef.current;
    const handParallax = refs.handParallaxRef.current;
    const handEntrance = refs.handEntranceRef.current;
    const handIdle = refs.handIdleRef.current;
    const eyebrow = refs.eyebrowRef.current;
    const heading = refs.headingRef.current;
    const lead = refs.leadRef.current;
    const trickCard = refs.trickCardRef.current;
    const treatCard = refs.treatCardRef.current;
    const statsRow = refs.statsRowRef.current;
    const chips = refs.chipsRef.current;
    const cta = refs.ctaRef.current;

    if (!section || !handParallax || !handEntrance || !handIdle) return;

    const leftSequence = [
      eyebrow,
      heading,
      lead,
      trickCard,
      treatCard,
      statsRow,
      chips,
      cta,
    ].filter((el): el is HTMLElement => el !== null);

    const setFinalStatText = () => {
      EVENT.about.stats.forEach((stat, idx) => {
        const el = refs.statValueRefs.current[idx];
        if (el) {
          el.textContent = `${stat.prefix}${stat.to}${stat.suffix}`;
        }
      });
    };

    if (reducedMotion) {
      setFinalStatText();
      gsap.set(handParallax, { y: 0 });
      gsap.set(handEntrance, {
        xPercent: 0,
        rotation: 0,
        scale: 1,
        filter: 'none',
        opacity: 0,
      });
      gsap.set(handIdle, { y: 0, rotationX: 0, rotationY: 0 });
      gsap.set(leftSequence, {
        scale: 1,
        filter: 'none',
        opacity: 0,
      });

      const tl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: ABOUT_TRIGGER_START,
          once: true,
        },
      });
      tl.to([handEntrance, ...leftSequence], {
        opacity: 1,
        duration: 0.5,
        ease: 'power1.out',
      });

      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
      };
    }

    // Initial hidden pre-entrance states
    gsap.set(handEntrance, {
      xPercent: HAND_ENTRANCE_X_PERCENT,
      rotation: HAND_ENTRANCE_ROTATE_DEG,
      scale: HAND_ENTRANCE_SCALE,
      filter: `blur(${HAND_ENTRANCE_BLUR_PX}px)`,
      opacity: 0,
      force3D: true,
    });

    gsap.set(leftSequence, {
      scale: CONTENT_START_SCALE,
      filter: `blur(${CONTENT_START_BLUR_PX}px)`,
      opacity: 0,
      force3D: true,
    });

    // Reset stat counters to 0 before reveal
    EVENT.about.stats.forEach((stat, idx) => {
      const el = refs.statValueRefs.current[idx];
      if (el) {
        el.textContent = `${stat.prefix}0${stat.suffix}`;
      }
    });

    let floatTween: gsap.core.Tween | null = null;

    const tl = gsap.timeline({
      scrollTrigger: {
        trigger: section,
        start: ABOUT_TRIGGER_START,
        once: true,
      },
      onComplete: () => {
        floatTween = gsap.fromTo(
          handIdle,
          { y: -HAND_IDLE_FLOAT_Y },
          {
            y: HAND_IDLE_FLOAT_Y,
            duration: HAND_IDLE_FLOAT_HALF_DURATION,
            ease: 'sine.inOut',
            repeat: -1,
            yoyo: true,
            force3D: true,
          }
        );
      },
    });

    // 1. Hand wrapper zooms in from right
    tl.to(
      handEntrance,
      {
        xPercent: 0,
        rotation: 0,
        scale: 1,
        filter: 'blur(0px)',
        opacity: 1,
        duration: HAND_ENTRANCE_DURATION,
        ease: HAND_ENTRANCE_EASE,
        force3D: true,
      },
      0
    );

    // 2. Left content elements zoom-out reveal sequentially (0.25s stagger, 0.9s power3.out)
    leftSequence.forEach((el, index) => {
      const atTime = CONTENT_REVEAL_DELAY + index * CONTENT_STAGGER;
      tl.to(
        el,
        {
          scale: 1,
          filter: 'blur(0px)',
          opacity: 1,
          duration: CONTENT_REVEAL_DURATION,
          ease: CONTENT_REVEAL_EASE,
          force3D: true,
        },
        atTime
      );

      // Trigger count-up when stats row enters
      if (el === statsRow) {
        EVENT.about.stats.forEach((stat, statIdx) => {
          const valEl = refs.statValueRefs.current[statIdx];
          if (!valEl) return;
          const counter = { current: 0 };
          tl.to(
            counter,
            {
              current: stat.to,
              duration: STAT_COUNT_DURATION,
              ease: STAT_COUNT_EASE,
              onUpdate: () => {
                valEl.textContent = `${stat.prefix}${Math.round(counter.current)}${stat.suffix}`;
              },
            },
            atTime
          );
        });
      }
    });

    // Scroll parallax fallback for browsers without native CSS scroll-driven view-timeline
    const supportsViewTimeline =
      typeof CSS !== 'undefined' &&
      CSS.supports('(animation-timeline: view()) and (animation-range: entry)');

    let parallaxTween: gsap.core.Tween | null = null;
    if (!supportsViewTimeline) {
      parallaxTween = gsap.fromTo(
        handParallax,
        { y: -HAND_PARALLAX_DISTANCE * 0.5 },
        {
          y: HAND_PARALLAX_DISTANCE * 0.5,
          ease: 'none',
          scrollTrigger: {
            trigger: section,
            start: 'top bottom',
            end: 'bottom top',
            scrub: SCROLL_SCRUB_SMOOTH,
          },
        }
      );
    }

    // Fine-pointer bounded cursor tilt (±4°, lerped, perspective 1000px)
    let targetRx = 0;
    let targetRy = 0;
    let currentRx = 0;
    let currentRy = 0;
    let tiltRafId: number | null = null;

    const updateTilt = () => {
      currentRx += (targetRx - currentRx) * 0.1;
      currentRy += (targetRy - currentRy) * 0.1;

      gsap.set(handIdle, {
        transformPerspective: 1000,
        rotationX: currentRx,
        rotationY: currentRy,
      });

      if (
        Math.abs(targetRx - currentRx) > 0.01 ||
        Math.abs(targetRy - currentRy) > 0.01
      ) {
        tiltRafId = window.requestAnimationFrame(updateTilt);
      } else {
        tiltRafId = null;
      }
    };

    const kickTiltLoop = () => {
      if (tiltRafId === null) {
        tiltRafId = window.requestAnimationFrame(updateTilt);
      }
    };

    const onPointerMove = (e: PointerEvent) => {
      const rect = section.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1;
      targetRy = Math.max(-HAND_TILT_MAX_DEG, Math.min(HAND_TILT_MAX_DEG, nx * HAND_TILT_MAX_DEG));
      targetRx = Math.max(-HAND_TILT_MAX_DEG, Math.min(HAND_TILT_MAX_DEG, -ny * HAND_TILT_MAX_DEG));
      kickTiltLoop();
    };

    const onPointerLeave = () => {
      targetRx = 0;
      targetRy = 0;
      kickTiltLoop();
    };

    if (finePointer) {
      section.addEventListener('pointermove', onPointerMove, { passive: true });
      section.addEventListener('pointerleave', onPointerLeave);
    }

    const refreshId = window.requestAnimationFrame(() => {
      ScrollTrigger.refresh();
    });

    return () => {
      window.cancelAnimationFrame(refreshId);
      if (finePointer) {
        section.removeEventListener('pointermove', onPointerMove);
        section.removeEventListener('pointerleave', onPointerLeave);
      }
      if (tiltRafId !== null) window.cancelAnimationFrame(tiltRafId);
      floatTween?.kill();
      parallaxTween?.scrollTrigger?.kill();
      parallaxTween?.kill();
      tl.scrollTrigger?.kill();
      tl.kill();
    };
  }, [refs, reducedMotion, finePointer]);
}
