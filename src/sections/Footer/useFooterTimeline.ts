import { useEffect } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SCROLL_SCRUB_SMOOTH } from '../../config/scroll';

gsap.registerPlugin(ScrollTrigger);

// ============================================================================
// Named Rules -> Footer ("Power On") Transition Timing Constants
// ============================================================================
export const FOOTER_TRANSITION_ZONE_VH = 90;
export const FOOTER_SCRUB = SCROLL_SCRUB_SMOOTH; // 1.0 smooth trail
export const CRT_BOOT_DURATION_S = 0.6;
export const CRT_STAGGER_S = 0.2;
export const CENTER_INFO_STAGGER_S = 0.08;
export const REDUCED_MOTION_FADE_S = 0.3;

export interface FooterTransitionRefs {
  sectionRef: React.RefObject<HTMLElement>;
  groundLineRef: React.RefObject<HTMLDivElement>;
  cabinetScreenStageRef: React.RefObject<HTMLDivElement>;
  cabinetCrtLineRef: React.RefObject<HTMLDivElement>;
  marqueeRef: React.RefObject<HTMLDivElement>;
  monitorScreenStageRef: React.RefObject<HTMLDivElement>;
  monitorCrtLineRef: React.RefObject<HTMLDivElement>;
  monitorStatusRef: React.RefObject<HTMLSpanElement>;
  centerCardRef: React.RefObject<HTMLDivElement>;
  embersRef: React.RefObject<HTMLDivElement>;
}

interface UseFooterTimelineOptions {
  refs: FooterTransitionRefs;
  reducedMotion: boolean;
  panelsReady: number;
  onBootReadyChange: (ready: boolean) => void;
}

export function useFooterTimeline({
  refs,
  reducedMotion,
  panelsReady,
  onBootReadyChange,
}: UseFooterTimelineOptions) {
  useEffect(() => {
    const section = refs.sectionRef.current;
    const groundLine = refs.groundLineRef.current;
    const cabStage = refs.cabinetScreenStageRef.current;
    const cabLine = refs.cabinetCrtLineRef.current;
    const marquee = refs.marqueeRef.current;
    const monStage = refs.monitorScreenStageRef.current;
    const monLine = refs.monitorCrtLineRef.current;
    const monStatus = refs.monitorStatusRef.current;
    const embers = refs.embersRef.current;
    const infoItems = Array.from(
      refs.centerCardRef.current?.querySelectorAll<HTMLElement>('[data-info-item]') ?? []
    );

    if (!section) return;

    const rulesSection = document.getElementById('rules');
    const rulesBackdrop =
      rulesSection?.querySelector<HTMLElement>('.rules-backdrop') ?? null;
    const footerCards = Array.from(
      section.querySelectorAll<HTMLElement>(
        '.arcade-cabinet, .footer-center-card, .monitor-card'
      )
    );

    const allTargets = [
      groundLine,
      cabStage,
      cabLine,
      marquee,
      monStage,
      monLine,
      monStatus,
      embers,
      rulesBackdrop,
      ...infoItems,
      ...footerCards,
    ].filter((el): el is HTMLElement => el !== null);

    // Ensure outer layout cards never hold leftover inline transforms
    if (footerCards.length > 0) {
      gsap.set(footerCards, { clearProps: 'transform' });
    }

    // Reduced-motion path: quick 300ms opacity fade, zero CRT scanline stretch
    if (reducedMotion) {
      gsap.set(allTargets, { clearProps: 'transform,filter,opacity' });
      onBootReadyChange(true);

      gsap.set(section, { opacity: 0 });
      const rmTl = gsap.timeline({
        scrollTrigger: {
          trigger: section,
          start: 'top 82%',
          once: true,
        },
      });
      rmTl.to(section, {
        opacity: 1,
        duration: REDUCED_MOTION_FADE_S,
        ease: 'power1.out',
      });

      return () => {
        rmTl.scrollTrigger?.kill();
        rmTl.kill();
        gsap.set(section, { clearProps: 'opacity' });
      };
    }

    onBootReadyChange(false);

    // Pre-power-on states (pure transform & opacity only); info starts visible or fades cleanly early
    if (groundLine) gsap.set(groundLine, { scaleX: 0, opacity: 0.4 });
    if (cabStage) {
      gsap.set(cabStage, {
        scaleX: 0.25,
        scaleY: 0.015,
        opacity: 0,
        transformOrigin: 'center center',
        force3D: true,
      });
    }
    if (cabLine) {
      gsap.set(cabLine, { scaleX: 0, scaleY: 1, opacity: 0, transformOrigin: 'center center' });
    }
    if (monStage) {
      gsap.set(monStage, {
        scaleX: 0.25,
        scaleY: 0.015,
        opacity: 0,
        transformOrigin: 'center center',
        force3D: true,
      });
    }
    if (monLine) {
      gsap.set(monLine, { scaleX: 0, scaleY: 1, opacity: 0, transformOrigin: 'center center' });
    }
    if (marquee) gsap.set(marquee, { opacity: 0.35 });
    if (monStatus) gsap.set(monStatus, { opacity: 0.25 });
    if (embers) gsap.set(embers, { opacity: 0 });
    if (infoItems.length > 0) gsap.set(infoItems, { opacity: 0.12, y: 16 });

    // Master reversible power-on timeline reaching progress === 1 cleanly at bottom bottom
    const tl = gsap.timeline({
      scrollTrigger: {
        id: 'footer-poweron-st',
        trigger: section,
        refreshPriority: -3, // resolves after rules-transition-st (-2)
        start: 'top 92%',
        end: () => 'bottom bottom',
        scrub: FOOTER_SCRUB,
        invalidateOnRefresh: true,
        onUpdate: (self) => {
          onBootReadyChange(self.progress >= 0.45);
        },
        onEnter: () => onBootReadyChange(true),
        onLeave: () => {
          onBootReadyChange(true);
          if (footerCards.length > 0) gsap.set(footerCards, { clearProps: 'transform' });
          if (cabStage) gsap.set(cabStage, { clearProps: 'transform' });
          if (monStage) gsap.set(monStage, { clearProps: 'transform' });
          if (infoItems.length > 0) gsap.set(infoItems, { clearProps: 'transform' });
        },
        onLeaveBack: () => onBootReadyChange(false),
      },
      onComplete: () => {
        if (footerCards.length > 0) gsap.set(footerCards, { clearProps: 'transform' });
      },
    });

    // a) Rules fog/glow dims to near-black while crimson ground line draws out from center
    if (rulesBackdrop) {
      tl.to(
        rulesBackdrop,
        { opacity: 0.08, duration: 0.25, ease: 'power1.inOut' },
        0
      );
    }
    if (groundLine) {
      tl.to(
        groundLine,
        { scaleX: 1, opacity: 1, duration: 0.28, ease: 'power2.out' },
        0.02
      );
    }

    // b) Arcade Cabinet & Security Monitor classic CRT boot (0.6s normalized each, staggered)
    const unitNorm = CRT_BOOT_DURATION_S / 1.5;
    const stagNorm = CRT_STAGGER_S / 1.5;
    const cabAt = 0.08;
    const monAt = cabAt + stagNorm;

    if (cabLine && cabStage) {
      tl.to(
        cabLine,
        {
          keyframes: [
            { scaleX: 1, opacity: 1, duration: unitNorm * 0.22 },
            { scaleX: 1, opacity: 0, duration: unitNorm * 0.38 },
          ],
          ease: 'none',
        },
        cabAt
      );
      tl.to(
        cabStage,
        {
          keyframes: [
            { scaleX: 1, scaleY: 0.035, opacity: 1, duration: unitNorm * 0.25 },
            { scaleX: 1.01, scaleY: 1, opacity: 1, duration: unitNorm * 0.55 },
            { scaleX: 1, scaleY: 1, opacity: 1, duration: unitNorm * 0.2 },
          ],
          ease: 'power2.out',
        },
        cabAt + unitNorm * 0.16
      );
    }

    if (marquee) {
      tl.to(
        marquee,
        {
          keyframes: [
            { opacity: 0.9, duration: 0.04 },
            { opacity: 0.28, duration: 0.04 },
            { opacity: 1, duration: 0.05 },
          ],
          ease: 'none',
        },
        cabAt + unitNorm * 0.45
      );
    }

    if (monLine && monStage) {
      tl.to(
        monLine,
        {
          keyframes: [
            { scaleX: 1, opacity: 1, duration: unitNorm * 0.22 },
            { scaleX: 1, opacity: 0, duration: unitNorm * 0.38 },
          ],
          ease: 'none',
        },
        monAt
      );
      tl.to(
        monStage,
        {
          keyframes: [
            { scaleX: 1, scaleY: 0.035, opacity: 1, duration: unitNorm * 0.25 },
            { scaleX: 1.01, scaleY: 1, opacity: 1, duration: unitNorm * 0.55 },
            { scaleX: 1, scaleY: 1, opacity: 1, duration: unitNorm * 0.2 },
          ],
          ease: 'power2.out',
        },
        monAt + unitNorm * 0.16
      );
    }

    if (monStatus) {
      tl.to(
        monStatus,
        { opacity: 1, duration: 0.14, ease: 'power1.out' },
        monAt + unitNorm * 0.55
      );
    }

    // c) Centre info lines fade up cleanly across [0.15 .. 0.65] well before scroll ends
    if (infoItems.length > 0) {
      tl.to(
        infoItems,
        {
          opacity: 1,
          y: 0,
          duration: 0.18,
          stagger: CENTER_INFO_STAGGER_S * 0.4,
          ease: 'power2.out',
        },
        0.14
      );
    }
    if (embers) {
      tl.to(embers, { opacity: 1, duration: 0.2, ease: 'power1.out' }, 0.35);
    }

    tl.to({}, { duration: 0.01 }, 0.99);

    const onRefresh = () => ScrollTrigger.refresh();
    window.addEventListener('load', onRefresh);

    return () => {
      window.removeEventListener('load', onRefresh);
      tl.scrollTrigger?.kill();
      tl.kill();
      gsap.set(allTargets, { clearProps: 'transform,filter,opacity' });
    };
  }, [refs, reducedMotion, panelsReady, onBootReadyChange]);
}
