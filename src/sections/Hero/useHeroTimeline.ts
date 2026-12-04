import { useEffect, useRef } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import type { LampRefs } from '../../components/Navbar/Lamp';
import { getScrollLengthScale, SCROLL_SCRUB_SMOOTH } from '../../config/scroll';
import { BAT_CONFIGS } from './BatFlock';
import type { ContentCardRefs } from './ContentCard';
import type { HandMotionState } from './handTypes';

gsap.registerPlugin(ScrollTrigger);

export type HeroTimeline = gsap.core.Timeline;

// ============================================================================
// Named Timing, Scale, Parallax & Ease Constants (adjust here to tune pacing)
// ============================================================================
export const FADE_IN_DURATION = 0.8;

// Phase 1: "moon" (0.0 - 2.8s)
export const PHASE1_START = 0.0;
export const PHASE1_DURATION = 2.8;
export const PHASE1_START_SCALE_DESKTOP = 3.2;
export const PHASE1_START_SCALE_MOBILE = 2.4;
export const PHASE1_END_SCALE = 2.8;
export const PHASE1_ORIGIN_X = 49;
export const PHASE1_ORIGIN_Y = 30;
export const PHASE1_ROTATION_DEG = -1.5;
export const PHASE1_EASE = 'power2.inOut';

// Phase 2: "castle and fence" (2.2 - 3.6s)
export const PHASE2_START = 2.2;
export const PHASE2_DURATION = 1.4;
export const PHASE2_END_SCALE = 2.3;
export const PHASE2_ORIGIN_X = 30;
export const PHASE2_ORIGIN_Y = 62;
export const PHASE2_ROTATION_END_DEG = 0;
export const PHASE2_EASE = 'power2.inOut';
export const SCENE_MAIN_FADE_START = 2.2;
export const SCENE_MAIN_FADE_DURATION = 1.1;
export const SKY_MOON_FADE_OUT_START = 3.05;
export const SKY_MOON_FADE_OUT_DURATION = 0.55;

// Phase 3: "pull back" (3.6 - 7.0s)
export const PHASE3_START = 3.6;
export const PHASE3_DURATION = 3.4;
export const PHASE3_END_SCALE = 1.15;
export const PHASE3_ORIGIN_X = 50;
export const PHASE3_ORIGIN_Y = 55;
export const PHASE3_EASE = 'power2.inOut';

// Phase 4: "settle" (7.0 - 9.0s) & finale crossfade
export const PHASE4_START = 7.0;
export const PHASE4_DURATION = 2.0;
export const PHASE4_END_SCALE = 1.0;
export const PHASE4_ORIGIN_X = 50;
export const PHASE4_ORIGIN_Y = 50;
export const PHASE4_EASE = 'power3.out';
export const HERO_MASTER_FADE_START = 7.8;
export const HERO_MASTER_FADE_DURATION = 1.2;

// Parallax depth multipliers relative to .scene-camera zoom delta
export const PARALLAX_SKY_RATE = 0.85;
export const PARALLAX_GROUND_RATE = 1.15;
export const PARALLAX_FOG_RATE = 1.35;

// Post-intro perpetual breathing zoom (1.0 <-> 1.02 over 12s yoyo)
export const BREATH_SCALE_MAX = 1.02;
export const BREATH_HALF_DURATION = 6.0;
export const BREATH_EASE = 'sine.inOut';

// Hand, Card Drag & Content Reveal Offset (starts when camera is mostly pulled back)
export const HAND_START = 5.0;
export const HAND_CRAWL_DELAY = 0.6;
export const HAND_CRAWL_DURATION = 3.6;
export const HAND_CRAWL_EASE = 'power2.inOut';
export const CARD_DRAG_LAG = 0.14;
export const CARD_SETTLE_DURATION = 0.72;
export const REVEAL_OFFSET = 2.55;
export const REVEAL_STAGGER = 0.3;
export const REVEAL_START_SCALE = 1.6;
export const REVEAL_START_BLUR_PX = 14;
export const NAVBAR_REVEAL_START_SCALE = 1.2;
export const NAVBAR_REVEAL_START_BLUR_PX = 12;
export const REVEAL_DURATION = 0.9;
export const REVEAL_LETTER_STAGGER = 0.06;
export const REVEAL_EASE = 'power3.out';
export const HAND_REST_EASE_DELAY = 4.2;
export const HAND_REST_TIMESCALE = 0.15;
export const INTRO_TOTAL_DURATION = 12.2;

interface UseHeroTimelineOptions {
  ready: boolean;
  reducedMotion: boolean;
  heroInView: boolean;
  isMobile: boolean;
  isDebug: boolean;
  skyMoonOk: boolean;
  heroMasterOk: boolean;
  heroRef: React.RefObject<HTMLElement>;
  sceneCameraRef: React.RefObject<HTMLDivElement>;
  fadeVeilRef: React.RefObject<HTMLDivElement>;
  skyMoonRef: React.RefObject<HTMLDivElement>;
  sceneSkyRef: React.RefObject<HTMLDivElement>;
  sceneGroundRef: React.RefObject<HTMLDivElement>;
  heroMasterRef: React.RefObject<HTMLDivElement>;
  foregroundFogRef: React.RefObject<HTMLDivElement>;
  vignetteRef: React.RefObject<HTMLDivElement>;
  batRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
  navbarRef: React.RefObject<HTMLElement>;
  lampRefs: LampRefs;
  cardRefs: ContentCardRefs;
  motionRef: React.MutableRefObject<HandMotionState>;
  onIntroComplete: () => void;
}

export function useHeroTimeline({
  ready,
  reducedMotion,
  heroInView,
  isMobile,
  isDebug,
  skyMoonOk,
  heroMasterOk,
  heroRef,
  sceneCameraRef,
  fadeVeilRef,
  skyMoonRef,
  sceneSkyRef,
  sceneGroundRef,
  heroMasterRef,
  foregroundFogRef,
  vignetteRef,
  batRefs,
  navbarRef,
  lampRefs,
  cardRefs,
  motionRef,
  onIntroComplete,
}: UseHeroTimelineOptions) {
  const timelineRef = useRef<HeroTimeline | null>(null);
  const breathTweenRef = useRef<gsap.core.Tween | null>(null);
  const ambientBatTweenRef = useRef<gsap.core.Tween | null>(null);
  const ambientBatTimeoutRef = useRef<number | null>(null);
  const twitchTimeoutRef = useRef<number | null>(null);
  const twitchTweenRef = useRef<gsap.core.Tween | null>(null);
  const skipTweenRef = useRef<gsap.core.Timeline | null>(null);
  const heroInViewRef = useRef(heroInView);
  useEffect(() => {
    heroInViewRef.current = heroInView;
  }, [heroInView]);

  // Pause/resume post-intro ambient Hero loops cleanly when Hero leaves/enters viewport
  useEffect(() => {
    if (heroInView) {
      breathTweenRef.current?.resume();
    } else {
      breathTweenRef.current?.pause();
    }
  }, [heroInView]);

  useEffect(() => {
    if (!ready) return;

    const sceneCamera = sceneCameraRef.current;
    const fadeVeil = fadeVeilRef.current;
    const skyMoon = skyMoonRef.current;
    const sceneSky = sceneSkyRef.current;
    const sceneGround = sceneGroundRef.current;
    const heroMaster = heroMasterRef.current;
    const fgFog = foregroundFogRef.current;
    const vignette = vignetteRef.current;
    const navbar = navbarRef.current;
    const card = cardRefs.cardRef.current;
    const eyebrow = cardRefs.eyebrowRef.current;
    const titleChars = Array.from(
      cardRefs.titleRef.current?.querySelectorAll<HTMLSpanElement>('.hero-title-char') ?? []
    );
    const tagline = cardRefs.taglineRef.current;
    const chips = cardRefs.chipsRef.current;
    const cta = cardRefs.ctaRef.current;
    const bats = batRefs.current.filter(
      (el): el is HTMLDivElement => el !== null
    );

    if (
      !sceneCamera ||
      !fadeVeil ||
      !sceneSky ||
      !sceneGround ||
      !fgFog ||
      !vignette ||
      !navbar ||
      !card
    ) {
      return;
    }

    const cardElements = [eyebrow, ...titleChars, tagline, chips, cta].filter(
      (el): el is HTMLElement => el !== null
    );
    const lampBar = lampRefs.barRef.current;
    const lampCone = lampRefs.coneRef.current;
    const lampTile = lampRefs.tileRef.current;
    const lampGlowEls = [lampBar, lampTile].filter(
      (el): el is HTMLDivElement => el !== null
    );

    const clearAmbientLoops = () => {
      breathTweenRef.current?.kill();
      breathTweenRef.current = null;
      ambientBatTweenRef.current?.kill();
      ambientBatTweenRef.current = null;
      if (ambientBatTimeoutRef.current !== null) {
        window.clearTimeout(ambientBatTimeoutRef.current);
        ambientBatTimeoutRef.current = null;
      }
      if (twitchTimeoutRef.current !== null) {
        window.clearTimeout(twitchTimeoutRef.current);
        twitchTimeoutRef.current = null;
      }
      twitchTweenRef.current?.kill();
      twitchTweenRef.current = null;
    };

    clearAmbientLoops();
    skipTweenRef.current?.kill();
    skipTweenRef.current = null;

    if (reducedMotion) {
      motionRef.current.crawlProgress = 1;
      motionRef.current.crawlVelocity = 0;
      motionRef.current.animTimeScale = 0.12;
      motionRef.current.twitchBoost = 0;
      motionRef.current.isComplete = true;

      gsap.set(sceneCamera, {
        scale: 1,
        rotation: 0,
        transformOrigin: '50% 50%',
        force3D: true,
      });
      gsap.set([sceneSky, sceneGround, fgFog], {
        scale: 1,
        transformOrigin: '50% 50%',
        force3D: true,
      });
      if (skyMoon) gsap.set(skyMoon, { opacity: 0 });
      gsap.set([sceneSky, sceneGround], { opacity: heroMasterOk ? 0 : 1 });
      if (heroMaster) gsap.set(heroMaster, { opacity: heroMasterOk ? 1 : 0 });
      gsap.set(bats, { opacity: 0 });
      gsap.set(vignette, { opacity: 0.72 });
      gsap.set(fadeVeil, { opacity: 1 });
      gsap.set(card, { x: 0, rotation: 0, skewX: 0, opacity: 0 });
      gsap.set([...cardElements, navbar], { scale: 1, filter: 'none', opacity: 0 });
      if (lampGlowEls.length > 0) gsap.set(lampGlowEls, { opacity: 1 });
      if (lampCone) gsap.set(lampCone, { opacity: 1 });

      const tl = gsap.timeline({
        onComplete: () => {
          onIntroComplete();
        },
      });
      tl.to(fadeVeil, { opacity: 0, duration: 0.45, ease: 'power1.out' }, 0);
      tl.to(
        [card, ...cardElements, navbar],
        { opacity: 1, duration: 0.5, ease: 'power1.out' },
        0.1
      );

      timelineRef.current = tl;
      return () => {
        clearAmbientLoops();
        tl.kill();
        timelineRef.current = null;
      };
    }

    const startScale = isMobile
      ? PHASE1_START_SCALE_MOBILE
      : PHASE1_START_SCALE_DESKTOP;

    // Start state: fade in from black on moon extreme close-up, all content hidden
    gsap.set(fadeVeil, { opacity: 1 });
    gsap.set(sceneCamera, {
      scale: startScale,
      rotation: PHASE1_ROTATION_DEG,
      transformOrigin: `${PHASE1_ORIGIN_X}% ${PHASE1_ORIGIN_Y}%`,
      force3D: true,
    });

    if (skyMoonOk && skyMoon) {
      gsap.set(skyMoon, { opacity: 1, force3D: true });
      gsap.set([sceneSky, sceneGround], { opacity: 0, force3D: true });
    } else {
      if (skyMoon) gsap.set(skyMoon, { opacity: 0 });
      gsap.set([sceneSky, sceneGround], { opacity: 1, force3D: true });
    }

    if (heroMaster) {
      gsap.set(heroMaster, { opacity: 0, force3D: true });
    }
    gsap.set(fgFog, { opacity: 1, force3D: true });
    gsap.set(vignette, { opacity: 1 });
    gsap.set(bats, { opacity: 0, force3D: true });

    const isTablet = window.innerWidth > 640 && window.innerWidth <= 1024;
    const crawlSpan = 1.12 - (isTablet ? 0.2 : 0.22);
    const startCardX = isMobile ? 0 : window.innerWidth * crawlSpan;

    gsap.set(card, {
      x: startCardX,
      rotation: 0,
      skewX: 0,
      opacity: 0,
      transformOrigin: '50% 80%',
    });

    gsap.set(cardElements, {
      scale: REVEAL_START_SCALE,
      filter: `blur(${REVEAL_START_BLUR_PX}px)`,
      opacity: 0,
    });
    gsap.set(navbar, {
      scale: NAVBAR_REVEAL_START_SCALE,
      filter: `blur(${NAVBAR_REVEAL_START_BLUR_PX}px)`,
      opacity: 0,
    });
    if (lampGlowEls.length > 0) gsap.set(lampGlowEls, { opacity: 0 });
    if (lampCone) gsap.set(lampCone, { opacity: 0 });

    const camProxy = {
      scale: startScale,
      originX: PHASE1_ORIGIN_X,
      originY: PHASE1_ORIGIN_Y,
      rotation: PHASE1_ROTATION_DEG,
    };

    const handProxy = {
      crawl: 0,
      cardProgress: 0,
      cardSettleX: 0,
      cardRotate: 0,
      cardSkew: 0,
      animTimeScale: 1.0,
    };

    motionRef.current.crawlProgress = 0;
    motionRef.current.crawlVelocity = 0;
    motionRef.current.animTimeScale = 1.0;
    motionRef.current.twitchBoost = 0;
    motionRef.current.isComplete = false;

    const startAmbientLoops = () => {
      if (isDebug) return;

      // Perpetual slow breathing zoom (1.0 <-> 1.02 over 12s yoyo)
      breathTweenRef.current = gsap.fromTo(
        sceneCamera,
        { scale: PHASE4_END_SCALE },
        {
          scale: BREATH_SCALE_MAX,
          duration: BREATH_HALF_DURATION,
          ease: BREATH_EASE,
          repeat: -1,
          yoyo: true,
          force3D: true,
          paused: !heroInViewRef.current,
        }
      );

      // Resting hand finger twitch every 4 - 6s
      const scheduleTwitch = () => {
        if (isDebug) return;
        const delayMs = 4000 + Math.random() * 2000;
        twitchTimeoutRef.current = window.setTimeout(() => {
          if (!motionRef.current.isComplete) return;
          if (!heroInViewRef.current) {
            scheduleTwitch();
            return;
          }
          twitchTweenRef.current?.kill();
          twitchTweenRef.current = gsap.to(motionRef.current, {
            twitchBoost: 1,
            duration: 0.16,
            ease: 'power2.out',
            yoyo: true,
            repeat: 1,
            repeatDelay: 0.12,
            onComplete: () => {
              motionRef.current.twitchBoost = 0;
              scheduleTwitch();
            },
          });
        }, delayMs);
      };
      scheduleTwitch();

      // Occasional solo bat gliding high across the moonlit sky
      const scheduleAmbientBat = () => {
        if (isDebug || bats.length === 0) return;
        const delayMs = 8000 + Math.random() * 6000;
        ambientBatTimeoutRef.current = window.setTimeout(() => {
          if (!heroInViewRef.current) {
            scheduleAmbientBat();
            return;
          }
          const soloBat = bats[0];
          if (!soloBat) return;
          ambientBatTweenRef.current?.kill();
          ambientBatTweenRef.current = gsap.fromTo(
            soloBat,
            {
              x: '-20vw',
              y: '6vh',
              scale: 0.45,
              rotation: -10,
              opacity: 0,
            },
            {
              x: '24vw',
              y: '-12vh',
              scale: 0.3,
              rotation: 12,
              keyframes: [
                { opacity: 0.85, duration: 0.6 },
                { opacity: 0.85, duration: 2.2 },
                { opacity: 0, duration: 0.7 },
              ],
              duration: 3.5,
              ease: 'power1.inOut',
              force3D: true,
              onComplete: scheduleAmbientBat,
            }
          );
        }, delayMs);
      };
      scheduleAmbientBat();
    };

    const syncCameraAndParallax = () => {
      const originStr = `${camProxy.originX.toFixed(2)}% ${camProxy.originY.toFixed(2)}%`;
      const sCam = camProxy.scale;

      gsap.set(sceneCamera, {
        scale: sCam,
        rotation: camProxy.rotation,
        transformOrigin: originStr,
        force3D: true,
      });

      // Multi-plane parallax: sky scales 0.85x, ground 1.15x, foreground fog 1.35x relative to camera
      const skyScale = (1 + PARALLAX_SKY_RATE * (sCam - 1)) / sCam;
      const groundScale = (1 + PARALLAX_GROUND_RATE * (sCam - 1)) / sCam;
      const fogScale = (1 + PARALLAX_FOG_RATE * (sCam - 1)) / sCam;

      gsap.set(sceneSky, {
        scale: skyScale,
        transformOrigin: originStr,
        force3D: true,
      });
      gsap.set(sceneGround, {
        scale: groundScale,
        transformOrigin: originStr,
        force3D: true,
      });
      gsap.set(fgFog, {
        scale: fogScale,
        transformOrigin: originStr,
        force3D: true,
      });
    };

    syncCameraAndParallax();

    const handCrawlStart = HAND_START + HAND_CRAWL_DELAY;

    const tl = gsap.timeline({
      defaults: { overwrite: 'auto' },
      onUpdate: () => {
        syncCameraAndParallax();

        // If scrubbed back before end in ?debug, cancel ambient breathing loops
        if (tl.progress() < 0.999) {
          breathTweenRef.current?.kill();
          breathTweenRef.current = null;
        }

        // Instantaneous analytical velocity for power2.inOut crawl
        const t = tl.time();
        let velocity = 0;
        if (t >= handCrawlStart && t <= handCrawlStart + HAND_CRAWL_DURATION) {
          const u = (t - handCrawlStart) / HAND_CRAWL_DURATION;
          velocity = u < 0.5 ? 4 * u : 4 * (1 - u);
        }

        motionRef.current.crawlProgress = handProxy.crawl;
        motionRef.current.crawlVelocity = velocity;
        motionRef.current.animTimeScale = handProxy.animTimeScale;

        if (isMobile) {
          gsap.set(card, { x: 0, rotation: 0, skewX: 0 });
        } else {
          const currentX =
            startCardX * (1 - handProxy.cardProgress) + handProxy.cardSettleX;
          gsap.set(card, {
            x: currentX,
            rotation: handProxy.cardRotate,
            skewX: handProxy.cardSkew,
          });
        }
      },
      onComplete: () => {
        motionRef.current.crawlVelocity = 0;
        motionRef.current.isComplete = true;
        onIntroComplete();
        startAmbientLoops();
      },
    });

    // ------------------------------------------------------------------------
    // Background Camera Sequence (0.0 - 9.0s)
    // ------------------------------------------------------------------------

    // t 0.0 - 0.8: Fade in from black
    tl.to(
      fadeVeil,
      { opacity: 0, duration: FADE_IN_DURATION, ease: 'power2.out' },
      0
    );

    // Phase 1 "moon" (0.0 - 2.8): 3.2 (2.4 mobile) -> 2.8 at 49% 30%
    tl.to(
      camProxy,
      {
        scale: PHASE1_END_SCALE,
        duration: PHASE1_DURATION,
        ease: PHASE1_EASE,
      },
      PHASE1_START
    );

    // 7 Bat silhouettes flying across the moon during Phase 1 & Phase 2
    BAT_CONFIGS.forEach((cfg, idx) => {
      const batEl = bats[idx];
      if (!batEl) return;

      tl.fromTo(
        batEl,
        {
          x: `${cfg.startX}vw`,
          y: `${cfg.startY}vh`,
          scale: cfg.startScale,
          rotation: cfg.startRot,
          opacity: 0,
        },
        {
          x: `${cfg.endX}vw`,
          y: `${cfg.endY}vh`,
          scale: cfg.endScale,
          rotation: cfg.endRot,
          duration: cfg.duration,
          ease: 'power2.inOut',
          force3D: true,
        },
        cfg.delay
      );
      tl.to(
        batEl,
        {
          opacity: 0.92,
          duration: cfg.duration * 0.22,
          ease: 'power1.out',
        },
        cfg.delay
      );
      tl.to(
        batEl,
        {
          opacity: 0,
          duration: cfg.duration * 0.3,
          ease: 'power1.in',
        },
        cfg.delay + cfg.duration * 0.7
      );
    });

    // Phase 2 "castle and fence" (2.2 - 3.6): zoom to 2.3, origin -> 30% 62%, tilt -1.5° -> 0°
    tl.to(
      camProxy,
      {
        scale: PHASE2_END_SCALE,
        originX: PHASE2_ORIGIN_X,
        originY: PHASE2_ORIGIN_Y,
        rotation: PHASE2_ROTATION_END_DEG,
        duration: PHASE2_DURATION,
        ease: PHASE2_EASE,
      },
      PHASE2_START
    );

    if (skyMoonOk && skyMoon) {
      tl.to(
        [sceneSky, sceneGround],
        {
          opacity: 1,
          duration: SCENE_MAIN_FADE_DURATION,
          ease: 'power2.inOut',
        },
        SCENE_MAIN_FADE_START
      );
      tl.to(
        skyMoon,
        {
          opacity: 0,
          duration: SKY_MOON_FADE_OUT_DURATION,
          ease: 'power2.out',
        },
        SKY_MOON_FADE_OUT_START
      );
    }

    // Phase 3 "pull back" (3.6 - 7.0): zoom 2.3 -> 1.15, origin -> 50% 55%
    tl.to(
      camProxy,
      {
        scale: PHASE3_END_SCALE,
        originX: PHASE3_ORIGIN_X,
        originY: PHASE3_ORIGIN_Y,
        duration: PHASE3_DURATION,
        ease: PHASE3_EASE,
      },
      PHASE3_START
    );
    tl.to(
      vignette,
      {
        opacity: 0.72,
        duration: PHASE3_DURATION + PHASE4_DURATION,
        ease: 'power2.out',
      },
      PHASE3_START
    );

    // Phase 4 "settle" (7.0 - 9.0): zoom 1.15 -> 1.0 (power3.out), crossfade to hero-master
    tl.to(
      camProxy,
      {
        scale: PHASE4_END_SCALE,
        originX: PHASE4_ORIGIN_X,
        originY: PHASE4_ORIGIN_Y,
        duration: PHASE4_DURATION,
        ease: PHASE4_EASE,
      },
      PHASE4_START
    );

    if (heroMasterOk && heroMaster) {
      tl.to(
        heroMaster,
        {
          opacity: 1,
          duration: HERO_MASTER_FADE_DURATION,
          ease: 'power2.inOut',
        },
        HERO_MASTER_FADE_START
      );
    }

    // ------------------------------------------------------------------------
    // Offset Hand Crawl, Card Drag & Content Reveals by HAND_START (5.0s)
    // ------------------------------------------------------------------------
    tl.to(
      handProxy,
      {
        crawl: 1,
        duration: HAND_CRAWL_DURATION,
        ease: HAND_CRAWL_EASE,
      },
      handCrawlStart
    );

    tl.to(
      card,
      {
        opacity: 1,
        duration: 0.65,
        ease: 'power2.out',
      },
      HAND_START + 0.65
    );
    tl.to(
      handProxy,
      {
        cardProgress: 1,
        duration: HAND_CRAWL_DURATION,
        ease: HAND_CRAWL_EASE,
      },
      handCrawlStart + CARD_DRAG_LAG
    );

    tl.to(
      handProxy,
      {
        cardRotate: 1.85,
        cardSkew: 4.2,
        duration: 1.8,
        ease: 'sine.inOut',
      },
      handCrawlStart + CARD_DRAG_LAG
    );
    tl.to(
      handProxy,
      {
        cardRotate: -0.75,
        cardSkew: -1.6,
        cardSettleX: -12,
        duration: 1.65,
        ease: 'power2.in',
      },
      handCrawlStart + CARD_DRAG_LAG + 1.8
    );
    tl.to(
      handProxy,
      {
        cardRotate: 0,
        cardSkew: 0,
        cardSettleX: 0,
        duration: CARD_SETTLE_DURATION,
        ease: 'back.out(2.1)',
      },
      handCrawlStart + CARD_DRAG_LAG + 3.45
    );

    const revealStart = HAND_START + REVEAL_OFFSET;

    if (eyebrow) {
      tl.to(
        eyebrow,
        {
          scale: 1,
          filter: 'blur(0px)',
          opacity: 1,
          duration: REVEAL_DURATION,
          ease: REVEAL_EASE,
        },
        revealStart
      );
    }
    if (titleChars.length > 0) {
      tl.to(
        titleChars,
        {
          scale: 1,
          filter: 'blur(0px)',
          opacity: 1,
          duration: REVEAL_DURATION,
          stagger: REVEAL_LETTER_STAGGER,
          ease: REVEAL_EASE,
        },
        revealStart + REVEAL_STAGGER
      );
    }
    if (tagline) {
      tl.to(
        tagline,
        {
          scale: 1,
          filter: 'blur(0px)',
          opacity: 1,
          duration: REVEAL_DURATION,
          ease: REVEAL_EASE,
        },
        revealStart + REVEAL_STAGGER * 2
      );
    }
    if (chips) {
      tl.to(
        chips,
        {
          scale: 1,
          filter: 'blur(0px)',
          opacity: 1,
          duration: REVEAL_DURATION,
          ease: REVEAL_EASE,
        },
        revealStart + REVEAL_STAGGER * 3
      );
    }
    if (cta) {
      tl.to(
        cta,
        {
          scale: 1,
          filter: 'blur(0px)',
          opacity: 1,
          duration: REVEAL_DURATION,
          ease: REVEAL_EASE,
        },
        revealStart + REVEAL_STAGGER * 4
      );
    }
    const navbarAt = revealStart + REVEAL_STAGGER * 5;
    tl.to(
      navbar,
      {
        scale: 1,
        filter: 'blur(0px)',
        opacity: 1,
        duration: REVEAL_DURATION,
        ease: REVEAL_EASE,
      },
      navbarAt
    );

    // Quick 3-step lamp flicker (0.2 -> 1 -> 0.4 -> 1) then spotlight cone fade-in
    const lampAt = navbarAt + REVEAL_DURATION * 0.7;
    if (lampGlowEls.length > 0) {
      tl.to(
        lampGlowEls,
        {
          keyframes: [
            { opacity: 0.2, duration: 0.06 },
            { opacity: 1, duration: 0.08 },
            { opacity: 0.4, duration: 0.07 },
            { opacity: 1, duration: 0.11 },
          ],
          ease: 'none',
        },
        lampAt
      );
    }
    if (lampCone) {
      tl.to(
        lampCone,
        {
          opacity: 1,
          duration: 0.35,
          ease: 'power2.out',
        },
        lampAt + 0.28
      );
    }

    // Ease hand clip timeScale down to rest
    tl.to(
      handProxy,
      {
        animTimeScale: HAND_REST_TIMESCALE,
        duration: 0.65,
        ease: 'power2.out',
      },
      HAND_START + HAND_REST_EASE_DELAY
    );

    // Pad full intro timeline to 12.0s
    tl.to({}, { duration: 0.5 }, INTRO_TOTAL_DURATION - 0.5);

    timelineRef.current = tl;

    // Gentle scroll-scrubbed exit pull on stage wrapper (only transform + opacity)
    const heroEl = heroRef.current;
    const heroStageEl = heroEl?.querySelector<HTMLElement>('.hero-stage') ?? null;
    let exitTween: gsap.core.Tween | null = null;
    if (heroEl && heroStageEl && !reducedMotion) {
      exitTween = gsap.to(heroStageEl, {
        y: -48,
        opacity: 0.32,
        ease: 'none',
        force3D: true,
        scrollTrigger: {
          id: 'hero-exit-st',
          trigger: heroEl,
          start: 'top top',
          end: () => `+=${Math.round(window.innerHeight * getScrollLengthScale())}`,
          scrub: SCROLL_SCRUB_SMOOTH,
          invalidateOnRefresh: true,
        },
      });
    }

    return () => {
      exitTween?.scrollTrigger?.kill();
      exitTween?.kill();
      if (heroStageEl) gsap.set(heroStageEl, { clearProps: 'transform,opacity' });
      clearAmbientLoops();
      skipTweenRef.current?.kill();
      skipTweenRef.current = null;
      tl.kill();
      timelineRef.current = null;
    };
  }, [
    ready,
    reducedMotion,
    isMobile,
    isDebug,
    skyMoonOk,
    heroMasterOk,
    heroRef,
    sceneCameraRef,
    fadeVeilRef,
    skyMoonRef,
    sceneSkyRef,
    sceneGroundRef,
    heroMasterRef,
    foregroundFogRef,
    vignetteRef,
    batRefs,
    navbarRef,
    lampRefs,
    cardRefs,
    motionRef,
    onIntroComplete,
  ]);

  const skipIntro = () => {
    const tl = timelineRef.current;
    const fadeVeil = fadeVeilRef.current;
    if (!tl || tl.progress() >= 0.999) return;

    if (reducedMotion || !fadeVeil) {
      tl.progress(1);
      return;
    }

    skipTweenRef.current?.kill();
    tl.pause();

    // Smooth dark-veil dissolve to final resting state without frantic fast-forwarding
    const skipTl = gsap.timeline({
      onComplete: () => {
        skipTweenRef.current = null;
      },
    });
    skipTl.to(fadeVeil, {
      opacity: 0.88,
      duration: 0.22,
      ease: 'power2.in',
      onComplete: () => {
        tl.progress(1);
      },
    });
    skipTl.to(fadeVeil, {
      opacity: 0,
      duration: 0.34,
      ease: 'power2.out',
    });
    skipTweenRef.current = skipTl;
  };

  return { timelineRef, skipIntro };
}
