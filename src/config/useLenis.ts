import { useEffect, useState } from 'react';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import Lenis from 'lenis';
import { scrollToSectionById } from '../components/Navbar/useScrollSpy';
import {
  registerLenisInstance,
  SCROLL_LERP,
  SMOOTH_TOUCH,
  TOUCH_MULTIPLIER,
  WHEEL_MULTIPLIER,
} from './scroll';

gsap.registerPlugin(ScrollTrigger);

const HASH_SCROLL_DELAY_MS = 120;

export function useLenis(): void {
  const [reducedMotion, setReducedMotion] = useState(
    () =>
      typeof window !== 'undefined' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches
  );

  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const sync = () => setReducedMotion(mq.matches);
    mq.addEventListener('change', sync);
    return () => mq.removeEventListener('change', sync);
  }, []);

  useEffect(() => {
    if (reducedMotion) {
      document.documentElement.classList.remove('lenis', 'lenis-smooth');
      registerLenisInstance(null, true);

      const refreshOnReady = () => ScrollTrigger.refresh();
      window.addEventListener('load', refreshOnReady);
      document.fonts?.ready?.then(refreshOnReady).catch(() => {});

      return () => {
        window.removeEventListener('load', refreshOnReady);
        registerLenisInstance(null, false);
      };
    }

    const lenis = new Lenis({
      lerp: SCROLL_LERP,
      wheelMultiplier: WHEEL_MULTIPLIER,
      touchMultiplier: TOUCH_MULTIPLIER,
      syncTouch: SMOOTH_TOUCH,
      smoothWheel: true,
      anchors: false,
      autoRaf: false,
      respectReducedMotion: true,
    });

    document.documentElement.classList.add('lenis', 'lenis-smooth');
    registerLenisInstance(lenis, false);

    const onLenisScroll = () => {
      ScrollTrigger.update();
    };
    lenis.on('scroll', onLenisScroll);

    const tick = (timeSec: number) => {
      lenis.raf(timeSec * 1000);
    };
    gsap.ticker.add(tick);
    gsap.ticker.lagSmoothing(0);

    let hashTimer: number | null = null;
    const handleFontsAndLoad = () => {
      ScrollTrigger.refresh();
      lenis.resize();

      const rawHash = window.location.hash;
      if (rawHash && rawHash.length > 1) {
        const targetId = rawHash.slice(1);
        if (hashTimer !== null) window.clearTimeout(hashTimer);
        hashTimer = window.setTimeout(() => {
          scrollToSectionById(targetId, 84, false);
          hashTimer = null;
        }, HASH_SCROLL_DELAY_MS);
      }
    };

    const onWindowLoad = () => {
      ScrollTrigger.refresh();
      lenis.resize();
    };

    window.addEventListener('load', onWindowLoad);
    document.fonts?.ready?.then(handleFontsAndLoad).catch(() => {});

    return () => {
      if (hashTimer !== null) window.clearTimeout(hashTimer);
      window.removeEventListener('load', onWindowLoad);
      gsap.ticker.remove(tick);
      lenis.off('scroll', onLenisScroll);
      lenis.destroy();
      document.documentElement.classList.remove('lenis', 'lenis-smooth');
      registerLenisInstance(null, false);
    };
  }, [reducedMotion]);
}
