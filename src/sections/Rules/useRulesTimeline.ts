import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { getScrollLengthScale, SCROLL_SCRUB_SMOOTH } from '../../config/scroll';

gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// Named Rules Transition & Coffin Entrance Timing Constants
// ============================================================================
export const RULES_TRANSITION_ZONE_VH = 110;
export const RULES_SCRUB = SCROLL_SCRUB_SMOOTH; // 1.0 smooth trail
export const LIGHTNING_FLASH_S = 0.12;
export const GRAVEYARD_SETTLE_OPACITY = 0.35;
export const COFFIN_RISE_Y_PX = 120;
export const COFFIN_RISE_ROTX_DEG = 18;
export const COFFIN_RISE_BLUR_PX = 10;
export const COFFIN_RISE_STAGGER_S = 0.18;
export const COFFIN_RISE_DURATION_S = 0.92;
export const REDUCED_MOTION_FADE_S = 0.4;

export interface RulesTransitionRefs {
  sectionRef: React.RefObject<HTMLElement>;
  graveyardRef: React.RefObject<HTMLDivElement>;
  lightningRef: React.RefObject<HTMLDivElement>;
  moonGlowRef: React.RefObject<HTMLDivElement>;
  fogBackRef: React.RefObject<HTMLDivElement>;
  fogMidRef: React.RefObject<HTMLDivElement>;
  fogFrontRef: React.RefObject<HTMLDivElement>;
  groundMistRef: React.RefObject<HTMLDivElement>;
  websRef: React.RefObject<HTMLDivElement>;
  headerBlockRef: React.RefObject<HTMLElement>;
  cardRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
}

interface UseRulesTimelineOptions {
  refs: RulesTransitionRefs;
  reducedMotion: boolean;
  fogSpeedMult: number;
  flashIntensity: number;
  onPhase3Bats?: () => void;
}

export function useRulesTimeline({
  refs,
  reducedMotion,
  fogSpeedMult,
  flashIntensity,
  onPhase3Bats,
}: UseRulesTimelineOptions) {
  useEffect(() => {
    const section = refs.sectionRef.current;
    const graveyard = refs.graveyardRef.current;
    const lightning = refs.lightningRef.current;
    const moonGlow = refs.moonGlowRef.current;
    const fogBack = refs.fogBackRef.current;
    const fogMid = refs.fogMidRef.current;
    const fogFront = refs.fogFrontRef.current;
    const groundMist = refs.groundMistRef.current;
    const webs = refs.websRef.current;
    const headerBlock = refs.headerBlockRef.current;
    const cards = refs.cardRefs.current.filter((el): el is HTMLDivElement => el !== null);

    if (!section || !graveyard) return;

    const fogLayers = [fogBack, fogMid, fogFront].filter(
      (el): el is HTMLDivElement => el !== null
    );
    const allAnimated = [
      graveyard,
      lightning,
      moonGlow,
      ...fogLayers,
      groundMist,
      webs,
      headerBlock,
      ...cards,
    ].filter((el): el is HTMLElement => el !== null);

    // Reduced-motion path: simple 400ms fade from black to dim graveyard + coffins visible
    if (reducedMotion) {
      gsap.set(allAnimated, { clearProps: 'transform,filter,opacity' });
      gsap.set(graveyard, { opacity: 0 });
      if (lightning) gsap.set(lightning, { opacity: 0 });
      if (headerBlock) gsap.set(headerBlock, { opacity: 0 });
      gsap.set(cards, { opacity: 0, y: 0, rotationX: 0, filter: 'none' });

      const rmTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 78%',
          once: true,
        },
      });
      rmTl.to(graveyard, {
        opacity: GRAVEYARD_SETTLE_OPACITY,
        duration: REDUCED_MOTION_FADE_S,
        ease: 'power1.out',
      });
      if (headerBlock) {
        rmTl.to(
          headerBlock,
          { opacity: 1, duration: REDUCED_MOTION_FADE_S, ease: 'power1.out' },
          0.1
        );
      }
      if (cards.length > 0) {
        rmTl.to(
          cards,
          { opacity: 1, duration: REDUCED_MOTION_FADE_S, stagger: 0.08, ease: 'power1.out' },
          0.14
        );
      }

      return () => {
        rmTl.scrollTrigger?.kill();
        rmTl.kill();
        gsap.set(allAnimated, { clearProps: 'transform,filter,opacity' });
      };
    }

    // Initial pure-black atmosphere state continuing smoothly out of Registration
    gsap.set(graveyard, { opacity: 0 });
    if (lightning) gsap.set(lightning, { opacity: 0 });
    if (moonGlow) gsap.set(moonGlow, { opacity: 0, y: 42, scale: 0.9 });
    fogLayers.forEach((fog, i) =>
      gsap.set(fog, { opacity: 0, xPercent: i % 2 === 0 ? -6 : 6 })
    );
    if (groundMist) gsap.set(groundMist, { opacity: 0, y: 24 });
    if (webs) gsap.set(webs, { opacity: 0 });
    if (headerBlock) gsap.set(headerBlock, { opacity: 0, y: -18 });
    gsap.set(cards, {
      y: COFFIN_RISE_Y_PX,
      rotationX: COFFIN_RISE_ROTX_DEG,
      transformPerspective: 1200,
      opacity: 0,
      filter: `blur(${COFFIN_RISE_BLUR_PX}px)`,
      force3D: true,
    });

    let coffinsRevealed = false;
    let batsTriggered = false;
    let entranceTl: gsap.core.Timeline | null = null;

    // A3 play-once coffin entrance rising from the ground mist
    const triggerCoffinsEntrance = () => {
      if (coffinsRevealed) return;
      coffinsRevealed = true;

      const riseTl = gsap.timeline();
      if (headerBlock) {
        riseTl.to(
          headerBlock,
          { opacity: 1, y: 0, duration: 0.55, ease: 'power2.out' },
          0
        );
      }
      if (cards.length > 0) {
        riseTl.to(
          cards,
          {
            y: 0,
            rotationX: 0,
            opacity: 1,
            filter: 'blur(0px)',
            duration: COFFIN_RISE_DURATION_S,
            stagger: COFFIN_RISE_STAGGER_S,
            ease: 'power3.out',
            force3D: true,
          },
          0.14
        );
      }
      entranceTl = riseTl;
    };

    const flashPeak = Math.min(1, Math.max(0.15, flashIntensity));
    const speedX = Math.max(0.4, Math.min(2.2, fogSpeedMult));
    const zoneDist = () =>
      Math.round(window.innerHeight * (RULES_TRANSITION_ZONE_VH / 100) * getScrollLengthScale());

    const mm = gsap.matchMedia();

    const populateAtmosphereTimeline = (tl: gsap.core.Timeline) => {
      // Phase 1 (0.00 -> 0.30): Dual lightning strike reveals graveyard silhouette, then dims to ~35%
      const fDur = Math.max(0.04, LIGHTNING_FLASH_S * 0.42); // scaled inside [0..1] normalized timeline
      tl.to(
        graveyard,
        {
          keyframes: [
            { opacity: 0.92 * flashPeak, duration: fDur },
            { opacity: 0.14, duration: fDur * 0.7 },
            { opacity: 0.85 * flashPeak, duration: fDur },
            { opacity: GRAVEYARD_SETTLE_OPACITY, duration: 0.12 },
          ],
          ease: 'none',
        },
        0.02
      );

      if (lightning) {
        tl.to(
          lightning,
          {
            keyframes: [
              { opacity: 0.36 * flashPeak, duration: fDur },
              { opacity: 0.04, duration: fDur * 0.7 },
              { opacity: 0.3 * flashPeak, duration: fDur },
              { opacity: 0, duration: 0.1 },
            ],
            ease: 'none',
          },
          0.02
        );
      }

      // Phase 2 (0.22 -> 0.68): 3 fog layers drift across at varied parallax + red moon glow rises
      fogLayers.forEach((fog, idx) => {
        const dir = idx % 2 === 0 ? 1 : -1;
        const distPct = (5 + idx * 3.5) * speedX * dir;
        tl.to(
          fog,
          {
            opacity: 0.24 + idx * 0.08,
            xPercent: distPct,
            duration: 0.48,
            ease: 'power1.out',
          },
          0.2 + idx * 0.05
        );
      });

      if (moonGlow) {
        tl.to(
          moonGlow,
          {
            opacity: 0.48,
            y: 0,
            scale: 1.04,
            duration: 0.42,
            ease: 'power2.out',
          },
          0.26
        );
      }
      if (groundMist) {
        tl.to(
          groundMist,
          {
            opacity: 0.86,
            y: 0,
            duration: 0.4,
            ease: 'power2.out',
          },
          0.32
        );
      }

      // Phase 3 (0.55 -> 0.96): corner cobwebs fade in, bats cross, coffins rise
      if (webs) {
        tl.to(
          webs,
          {
            opacity: 0.32,
            duration: 0.32,
            ease: 'power1.out',
          },
          0.55
        );
      }

      tl.to({}, { duration: 0.02 }, 0.98);
    };

    mm.add('(min-width: 1025px)', () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          id: 'rules-transition-st',
          trigger: section,
          refreshPriority: -2, // resolves strictly AFTER dates-pin-st (1) and dates-to-reg-st (-1)
          start: () => {
            const regST = ScrollTrigger.getById('dates-to-reg-st');
            // Guarantee Rules pin only begins cleanly after Registration transition completes
            const rectTopScrollY =
              window.scrollY + section.getBoundingClientRect().top;
            return regST
              ? Math.max(Math.round(rectTopScrollY), Math.round(regST.end + 12))
              : 'top top';
          },
          end: () => `+=${zoneDist()}`,
          pin: true,
          pinSpacing: true,
          anticipatePin: 1,
          scrub: RULES_SCRUB,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (self.progress >= 0.5 && !batsTriggered) {
              batsTriggered = true;
              onPhase3Bats?.();
            }
            if (self.progress >= 0.56 && !coffinsRevealed) {
              triggerCoffinsEntrance();
            }
          },
        },
      });

      populateAtmosphereTimeline(tl);

      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
      };
    });

    mm.add('(max-width: 1024px)', () => {
      const tl = gsap.timeline({
        scrollTrigger: {
          id: 'rules-transition-st',
          trigger: section,
          refreshPriority: -2,
          start: 'top 68%',
          end: () =>
            `+=${Math.round(window.innerHeight * 0.82 * getScrollLengthScale())}`,
          scrub: RULES_SCRUB,
          invalidateOnRefresh: true,
          onUpdate: (self) => {
            if (self.progress >= 0.42 && !batsTriggered) {
              batsTriggered = true;
              onPhase3Bats?.();
            }
            if (self.progress >= 0.45 && !coffinsRevealed) {
              triggerCoffinsEntrance();
            }
          },
        },
      });

      populateAtmosphereTimeline(tl);

      return () => {
        tl.scrollTrigger?.kill();
        tl.kill();
      };
    });

    const onLoadRefresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', onLoadRefresh);

    return () => {
      window.removeEventListener('load', onLoadRefresh);
      entranceTl?.kill();
      mm.revert();
      gsap.set(allAnimated, { clearProps: 'transform,filter,opacity' });
    };
  }, [refs, reducedMotion, fogSpeedMult, flashIntensity, onPhase3Bats]);
}
