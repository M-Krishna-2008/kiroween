import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getScrollLengthScale, SCROLL_SCRUB_SMOOTH } from '../../config/scroll';
import type { BatTideState } from './BatTide';

gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// Named Dates -> Registration Transition Constants
// ============================================================================
export const TRANSITION_ZONE_VH = 120;
export const BAT_COUNT_DESKTOP = 98;
export const BAT_COUNT_TABLET = 40;
export const BAT_COUNT_MOBILE = 20;
export const BLACKOUT_HOLD = 0.15;
export const IGNITE_DURATION = 0.9;
export const FLICKER_STEPS = [
  { opacity: 0, brightness: 0.2 },
  { opacity: 0.6, brightness: 0.55 },
  { opacity: 0.2, brightness: 0.25 },
  { opacity: 0.9, brightness: 0.85 },
  { opacity: 0.5, brightness: 0.6 },
  { opacity: 1, brightness: 1 },
] as const;
export const DEFAULT_RAGGED_EDGE_PX = 96;
export const TRANSITION_SCRUB = SCROLL_SCRUB_SMOOTH;

export interface RegTransitionRefs {
  sectionRef: React.RefObject<HTMLElement>;
  videoStageRef: React.RefObject<HTMLDivElement>;
  orangeGlowRef: React.RefObject<HTMLDivElement>;
  captionRef: React.RefObject<HTMLParagraphElement>;
  cardRef: React.RefObject<HTMLDivElement>;
  headingBlockRef: React.RefObject<HTMLDivElement>;
  fieldRowRefs: React.MutableRefObject<(HTMLElement | null)[]>;
}

interface UseDatesToRegTransitionOptions {
  refs: RegTransitionRefs;
  tideStateRef: React.MutableRefObject<BatTideState>;
  reducedMotion: boolean;
  igniteDelayOverrideS?: number;
}

function wakeTide() {
  window.dispatchEvent(new Event('kiroween-tide-wake'));
}

export function useDatesToRegTransition({
  refs,
  tideStateRef,
  reducedMotion,
  igniteDelayOverrideS = 0,
}: UseDatesToRegTransitionOptions) {
  useEffect(() => {
    const regSection = refs.sectionRef.current;
    const videoStage = refs.videoStageRef.current;
    const orangeGlow = refs.orangeGlowRef.current;
    const caption = refs.captionRef.current;
    const card = refs.cardRef.current;
    const headingBlock = refs.headingBlockRef.current;

    if (!regSection || !videoStage || !card) return;

    const datesSection = document.getElementById('dates');
    const datesInner = datesSection?.querySelector<HTMLElement>('.dates-inner') ?? null;
    const datesBg = datesSection?.querySelector<HTMLElement>('.dates-bg') ?? null;
    const animTargets = [
      datesInner,
      datesBg,
      videoStage,
      orangeGlow,
      caption,
    ].filter((el): el is HTMLElement => el !== null);

    // Ensure the registration box and its fields stay statically visible with no scroll effect
    const staticBoxEls = [
      card,
      headingBlock,
      ...refs.fieldRowRefs.current.filter((el): el is HTMLElement => el !== null),
    ].filter((el): el is HTMLElement => el !== null);
    gsap.set(staticBoxEls, { clearProps: 'transform,filter,opacity' });

    // Reduced-motion path: simple 400ms crossfade for video stage, card always visible
    if (reducedMotion) {
      tideStateRef.current.active = false;
      tideStateRef.current.progress = 0;

      gsap.set(animTargets, { clearProps: 'transform,filter,opacity' });
      gsap.set(videoStage, { opacity: 0 });

      const rmTl = gsap.timeline({
        scrollTrigger: {
          trigger: regSection,
          start: 'top 78%',
          once: true,
        },
      });
      rmTl.to(videoStage, {
        opacity: 1,
        duration: 0.4,
        ease: 'power1.out',
      });

      return () => {
        rmTl.scrollTrigger?.kill();
        rmTl.kill();
        gsap.set(animTargets, { clearProps: 'transform,filter,opacity' });
      };
    }

    // Initial pre-ignite state for lantern video only (registration box remains static)
    gsap.set(videoStage, { opacity: 0 });
    if (orangeGlow) gsap.set(orangeGlow, { opacity: 0, scale: 0.85 });
    if (caption) gsap.set(caption, { opacity: 0, y: 12 });

    const extraDelayNorm = Math.min(0.14, Math.max(0, igniteDelayOverrideS * 0.1));
    const zoneDistance = () =>
      Math.round(window.innerHeight * (TRANSITION_ZONE_VH / 100) * getScrollLengthScale());

    // Normalized master timeline [total = 2.0s units] scrubbed across ~120vh zone
    // Strictly starts AFTER dates-pin-st finishes on desktop so the pin never breaks.
    const tl = gsap.timeline({
      scrollTrigger: {
        id: 'dates-to-reg-st',
        trigger: regSection,
        refreshPriority: -1, // refreshes after Dates pin end is resolved
        start: () => {
          const datesPin = ScrollTrigger.getById('dates-pin-st');
          if (datesPin && window.innerWidth > 1024) {
            return Math.round(datesPin.end + 2);
          }
          return 'top 95%';
        },
        end: () => `+=${zoneDistance()}`,
        scrub: TRANSITION_SCRUB,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          tideStateRef.current.progress = self.progress;
          tideStateRef.current.active = self.isActive;
          wakeTide();
        },
        onLeave: () => {
          tideStateRef.current.progress = 1;
          tideStateRef.current.active = false;
          wakeTide();
        },
        onLeaveBack: () => {
          tideStateRef.current.progress = 0;
          tideStateRef.current.active = false;
          wakeTide();
        },
      },
    });

    // Span normalized timeline duration 0 -> 1.0 (BLACKOUT_HOLD = 0.15 across 0.44..0.59)
    const blackoutEnd = 0.44 + BLACKOUT_HOLD;

    // a) Dates dim & drift up (0 -> 0.44) while BatTide rises
    if (datesInner) {
      tl.to(
        datesInner,
        {
          opacity: 0.15,
          y: -40,
          duration: 0.42,
          ease: 'power1.inOut',
        },
        0
      );
    }
    if (datesBg) {
      tl.to(
        datesBg,
        {
          opacity: 0.12,
          duration: 0.42,
          ease: 'power1.inOut',
        },
        0
      );
    }

    // d) Ignite lanterns + card rise (after blackoutEnd + optional debug ignite delay)
    const igniteStart = blackoutEnd + extraDelayNorm;
    const igniteSpan = Math.min(0.24, Math.max(0.16, (IGNITE_DURATION / 4.2)));
    const stepDur = igniteSpan / (FLICKER_STEPS.length - 1);

    tl.to(
      videoStage,
      {
        keyframes: FLICKER_STEPS.slice(1).map((step) => ({
          opacity: step.opacity,
          duration: stepDur,
        })),
        ease: 'none',
      },
      igniteStart
    );

    if (orangeGlow) {
      tl.to(
        orangeGlow,
        {
          opacity: 0.9,
          scale: 1.05,
          duration: igniteSpan * 1.1,
          ease: 'power2.out',
        },
        igniteStart + stepDur * 1.5
      );
    }
    if (caption) {
      tl.to(
        caption,
        {
          opacity: 1,
          y: 0,
          duration: 0.14,
          ease: 'power2.out',
        },
        igniteStart + igniteSpan * 0.7
      );
    }

    // Pad timeline end explicitly to 1.0 so scrub progress maps cleanly 1:1
    tl.to({}, { duration: 0.01 }, 0.99);

    const onRefreshNeeded = () => ScrollTrigger.refresh();
    window.addEventListener('load', onRefreshNeeded);

    return () => {
      window.removeEventListener('load', onRefreshNeeded);
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set(animTargets, { clearProps: 'transform,filter,opacity' });
    };
  }, [refs, tideStateRef, reducedMotion, igniteDelayOverrideS]);
}
