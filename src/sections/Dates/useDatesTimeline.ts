import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getScrollLengthScale, SCROLL_SCRUB_SMOOTH } from '../../config/scroll';
import type { BatSwarmState } from './BatSwarm';
import type { TimelineRefs } from './Timeline';

gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// Named Swarm, Pin & Reveal Constants
// ============================================================================
export const SWARM_APPROACH_END_S = 0.55;
export const SWARM_PIN_REVEAL_FRAC = 0.2;
export const SWARM_REVEAL_END_FACTOR = 1.05; // desktop nav click settles right past reveal (s = 1)
export const TIMELINE_SCRUB = SCROLL_SCRUB_SMOOTH; // smoothed 1.0s trail
export const TIMELINE_ACTIVE_SCREEN_RATIO = 0.6;

export const REVEAL_START_SCALE = 1.6;
export const REVEAL_START_BLUR_PX = 14;
export const REVEAL_STAGGER_S = 0.25;
export const REVEAL_DURATION_S = 0.9;
export const REVEAL_EASE = 'power3.out';

export interface DatesTimelineRefs {
  sectionRef: React.RefObject<HTMLElement>;
  headerBlockRef: React.RefObject<HTMLDivElement>;
  countdownRef: React.RefObject<HTMLDivElement>;
  timelineRefs: TimelineRefs;
}

interface UseDatesTimelineOptions {
  refs: DatesTimelineRefs;
  swarmStateRef: React.MutableRefObject<BatSwarmState>;
  reducedMotion: boolean;
  spritesFailed: boolean;
}

function wakeSwarm() {
  window.dispatchEvent(new Event('kiroween-swarm-wake'));
}

function clearInlineTransforms(elements: (HTMLElement | null)[]) {
  for (const el of elements) {
    if (el) {
      gsap.set(el, { clearProps: 'transform,filter,opacity' });
    }
  }
}

export function useDatesTimeline({
  refs,
  swarmStateRef,
  reducedMotion,
  spritesFailed,
}: UseDatesTimelineOptions) {
  useEffect(() => {
    const section = refs.sectionRef.current;
    const headerBlock = refs.headerBlockRef.current;
    const countdown = refs.countdownRef.current;
    const viewport = refs.timelineRefs.viewportRef.current;
    const track = refs.timelineRefs.trackRef.current;
    const lineBase = refs.timelineRefs.lineBaseRef.current;
    const lineProgress = refs.timelineRefs.lineProgressRef.current;

    if (!section || !viewport || !track || !lineBase || !lineProgress) return;

    const revealSequence = [headerBlock, countdown, viewport].filter(
      (el): el is HTMLDivElement => el !== null
    );
    const nodeEls = refs.timelineRefs.nodeRefs.current.filter(
      (el): el is HTMLDivElement => el !== null
    );
    const cardEls = refs.timelineRefs.cardRefs.current.filter(
      (el): el is HTMLElement => el !== null
    );

    const updateActiveCardDesktop = () => {
      if (cardEls.length === 0) return;
      const targetScreenX = window.innerWidth * TIMELINE_ACTIVE_SCREEN_RATIO;
      const trackX = Number(gsap.getProperty(track, 'x')) || 0;
      const trackRectLeft = track.getBoundingClientRect().left;
      // Note: getBoundingClientRect().left already includes trackX, so card offsetLeft suffices
      let bestIdx = 0;
      let bestDist = Infinity;

      for (let i = 0; i < cardEls.length; i++) {
        const card = cardEls[i];
        const li = card.parentElement;
        const centerOffset = li ? li.offsetLeft + li.offsetWidth * 0.5 : card.offsetLeft + card.offsetWidth * 0.5;
        const screenCenter = trackRectLeft + centerOffset;
        const dist = Math.abs(screenCenter - targetScreenX);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }

      // Suppress unused warning while guaranteeing numeric sanity
      void trackX;

      for (let i = 0; i < cardEls.length; i++) {
        cardEls[i].classList.toggle('is-active', i === bestIdx);
      }
    };

    const setScrollActiveNearestCenter = () => {
      if (cardEls.length === 0) return;
      const targetScreenX = window.innerWidth * TIMELINE_ACTIVE_SCREEN_RATIO;
      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < cardEls.length; i++) {
        const rect = cardEls[i].getBoundingClientRect();
        const dist = Math.abs(rect.left + rect.width * 0.5 - targetScreenX);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      for (let i = 0; i < cardEls.length; i++) {
        cardEls[i].classList.toggle('is-active', i === bestIdx);
      }
    };

    const onViewportScroll = () => setScrollActiveNearestCenter();
    viewport.addEventListener('scroll', onViewportScroll, { passive: true });

    const mm = gsap.matchMedia();

    // ------------------------------------------------------------------------
    // Reduced motion or failed sprites fallback (no swarm, no pin, simple fade)
    // ------------------------------------------------------------------------
    if (reducedMotion || spritesFailed) {
      swarmStateRef.current.targetS = 0;
      swarmStateRef.current.inTransitionBand = false;
      swarmStateRef.current.ambientActive = false;
      clearInlineTransforms([...revealSequence, track, lineBase, lineProgress, ...nodeEls]);
      gsap.set(lineProgress, { scaleX: 1, scaleY: 1 });
      gsap.set(revealSequence, { opacity: 0 });

      const fadeTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 78%',
          once: true,
        },
      });
      fadeTl.to(revealSequence, {
        opacity: 1,
        duration: 0.5,
        stagger: 0.12,
        ease: 'power1.out',
      });
      setScrollActiveNearestCenter();

      return () => {
        fadeTl.scrollTrigger?.kill();
        fadeTl.kill();
        viewport.removeEventListener('scroll', onViewportScroll);
        mm.revert();
      };
    }

    // ------------------------------------------------------------------------
    // Desktop (> 1024px): Swarm Approach + Pinned Reveal + Horizontal Timeline
    // ------------------------------------------------------------------------
    mm.add('(min-width: 1025px)', () => {
      const calcMaxTravel = () =>
        Math.max(320, track.scrollWidth - viewport.clientWidth + 48);

      const calcPinDistance = () =>
        Math.round((calcMaxTravel() / (1 - SWARM_PIN_REVEAL_FRAC)) * getScrollLengthScale());

      gsap.set(revealSequence, {
        scale: REVEAL_START_SCALE,
        filter: `blur(${REVEAL_START_BLUR_PX}px)`,
        opacity: 0,
        force3D: true,
      });
      gsap.set(lineBase, {
        scaleX: 0,
        transformOrigin: 'left center',
      });
      gsap.set(lineProgress, {
        scaleX: 0,
        transformOrigin: 'left center',
      });
      gsap.set(nodeEls, {
        scale: 0.5,
        opacity: 0,
      });

      const approachST = ScrollTrigger.create({
        trigger: section,
        start: 'top bottom',
        end: 'top top',
        scrub: 0.9,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          const pinScroll = ScrollTrigger.getById('dates-pin-st');
          // Only drive approach [0..0.55] before pin takes over
          if (!pinScroll || window.scrollY < pinScroll.start) {
            swarmStateRef.current.targetS = self.progress * SWARM_APPROACH_END_S;
            swarmStateRef.current.inTransitionBand = self.isActive || self.progress > 0;
            swarmStateRef.current.ambientActive = false;
            wakeSwarm();
          }
        },
        onLeaveBack: () => {
          swarmStateRef.current.targetS = 0;
          swarmStateRef.current.inTransitionBand = false;
          swarmStateRef.current.ambientActive = false;
          wakeSwarm();
        },
      });

      const pinTl = gsap.timeline({
        scrollTrigger: {
          id: 'dates-pin-st',
          trigger: section,
          start: 'top top',
          end: () => `+=${calcPinDistance()}`,
          refreshPriority: 1,
          pin: true,
          pinSpacing: true,
          anticipatePin: 1,
          invalidateOnRefresh: true,
          scrub: TIMELINE_SCRUB,
          onUpdate: (self) => {
            if (self.progress <= SWARM_PIN_REVEAL_FRAC) {
              const frac = self.progress / SWARM_PIN_REVEAL_FRAC;
              swarmStateRef.current.targetS =
                SWARM_APPROACH_END_S + frac * (1 - SWARM_APPROACH_END_S);
              swarmStateRef.current.inTransitionBand = self.isActive;
              swarmStateRef.current.ambientActive = false;
            } else {
              swarmStateRef.current.targetS = 1;
              swarmStateRef.current.inTransitionBand = false;
              swarmStateRef.current.ambientActive = self.isActive;
            }
            updateActiveCardDesktop();
            wakeSwarm();
          },
          onLeave: () => {
            swarmStateRef.current.inTransitionBand = false;
            swarmStateRef.current.ambientActive = false;
            wakeSwarm();
          },
          onEnterBack: () => {
            swarmStateRef.current.ambientActive = true;
            wakeSwarm();
          },
          onLeaveBack: () => {
            swarmStateRef.current.ambientActive = false;
            swarmStateRef.current.inTransitionBand = true;
            wakeSwarm();
          },
        },
      });

      // Phase A: first 20% of pin timeline (t: 0 -> 2 of total 10)
      revealSequence.forEach((el, idx) => {
        pinTl.to(
          el,
          {
            scale: 1,
            filter: 'blur(0px)',
            opacity: 1,
            duration: REVEAL_DURATION_S,
            ease: REVEAL_EASE,
            force3D: true,
          },
          0.06 + idx * REVEAL_STAGGER_S
        );
      });

      pinTl.to(
        lineBase,
        {
          scaleX: 1,
          duration: 0.65,
          ease: 'power2.out',
        },
        1.0
      );

      if (nodeEls.length > 0) {
        pinTl.to(
          nodeEls,
          {
            scale: 1,
            opacity: 1,
            duration: 0.4,
            stagger: 0.08,
            ease: 'back.out(1.6)',
          },
          1.25
        );
      }

      // Phase B: remaining 80% (t: 2 -> 10) scrubs horizontal timeline track
      pinTl.to(
        track,
        {
          x: () => -calcMaxTravel(),
          ease: 'none',
          duration: 8,
        },
        2
      );

      pinTl.to(
        lineProgress,
        {
          scaleX: 1,
          ease: 'none',
          duration: 8,
        },
        2
      );

      updateActiveCardDesktop();

      return () => {
        approachST.kill();
        pinTl.scrollTrigger?.kill();
        pinTl.kill();
        clearInlineTransforms([...revealSequence, track, lineBase, lineProgress, ...nodeEls]);
      };
    });

    // ------------------------------------------------------------------------
    // Tablet & Mobile (<= 1024px): Bat swarm transition WITHOUT pinning
    // ------------------------------------------------------------------------
    mm.add('(max-width: 1024px)', () => {
      const isMobile = window.innerWidth <= 640;
      gsap.set(track, { clearProps: 'transform' });

      gsap.set(revealSequence, {
        scale: REVEAL_START_SCALE,
        filter: `blur(${REVEAL_START_BLUR_PX}px)`,
        opacity: 0,
        force3D: true,
      });

      gsap.set(lineBase, {
        ...(isMobile ? { scaleY: 0, transformOrigin: 'top center' } : { scaleX: 0, transformOrigin: 'left center' }),
      });
      gsap.set(lineProgress, {
        scaleX: 1,
        scaleY: 1,
      });

      const mobileSwarmST = ScrollTrigger.create({
        trigger: section,
        start: 'top bottom',
        end: 'bottom 20%',
        scrub: 0.9,
        onUpdate: (self) => {
          // 0..0.32 approach (0 -> 0.55), 0.32..0.55 reveal (0.55 -> 1), then ambient
          const p = self.progress;
          if (p <= 0.32) {
            swarmStateRef.current.targetS = (p / 0.32) * SWARM_APPROACH_END_S;
            swarmStateRef.current.inTransitionBand = self.isActive;
            swarmStateRef.current.ambientActive = false;
          } else if (p <= 0.56) {
            swarmStateRef.current.targetS =
              SWARM_APPROACH_END_S + ((p - 0.32) / 0.24) * (1 - SWARM_APPROACH_END_S);
            swarmStateRef.current.inTransitionBand = self.isActive;
            swarmStateRef.current.ambientActive = false;
          } else {
            swarmStateRef.current.targetS = 1;
            swarmStateRef.current.inTransitionBand = false;
            swarmStateRef.current.ambientActive = self.isActive;
          }
          wakeSwarm();
        },
        onLeave: () => {
          swarmStateRef.current.inTransitionBand = false;
          swarmStateRef.current.ambientActive = false;
          wakeSwarm();
        },
        onLeaveBack: () => {
          swarmStateRef.current.targetS = 0;
          swarmStateRef.current.inTransitionBand = false;
          swarmStateRef.current.ambientActive = false;
          wakeSwarm();
        },
      });

      const revealTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 62%',
          once: true,
        },
      });

      revealSequence.forEach((el, idx) => {
        revealTl.to(
          el,
          {
            scale: 1,
            filter: 'blur(0px)',
            opacity: 1,
            duration: REVEAL_DURATION_S,
            ease: REVEAL_EASE,
            force3D: true,
          },
          idx * REVEAL_STAGGER_S
        );
      });

      revealTl.to(
        lineBase,
        {
          scaleX: 1,
          scaleY: 1,
          duration: 0.7,
          ease: 'power2.out',
        },
        0.55
      );

      setScrollActiveNearestCenter();

      return () => {
        mobileSwarmST.kill();
        revealTl.scrollTrigger?.kill();
        revealTl.kill();
        clearInlineTransforms([...revealSequence, lineBase, lineProgress]);
      };
    });

    // Refresh ScrollTrigger measurements once fonts and sky-forest load
    const onLoadRefresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoadRefresh);
    document.fonts?.ready?.then(onLoadRefresh).catch(() => {});

    return () => {
      window.removeEventListener('load', onLoadRefresh);
      viewport.removeEventListener('scroll', onViewportScroll);
      mm.revert();
    };
  }, [refs, swarmStateRef, reducedMotion, spritesFailed]);
}
