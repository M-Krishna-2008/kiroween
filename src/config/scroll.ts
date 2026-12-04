import Lenis from 'lenis';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

// ============================================================================
// Named Global Smooth Scroll Constants (tuned for weighty, calm traversal)
// ============================================================================
export const SCROLL_LERP = 0.075;
export const WHEEL_MULTIPLIER = 0.7;
export const TOUCH_MULTIPLIER = 1;
export const SMOOTH_TOUCH = false;
export const DURATION_ANCHOR = 1.8; // seconds for navbar / anchor glide
export const SCROLL_LENGTH_SCALE = 1.35; // global pin/end distance scale across ScrollTriggers
export const SCROLL_SCRUB_SMOOTH = 1.0; // within 0.8-1.2 for silky scroll-scrub trailing

export function easeInOutCubic(t: number): number {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

interface ScrollRuntimeState {
  lenis: Lenis | null;
  lerp: number;
  wheelMultiplier: number;
  lengthScale: number;
  stopLocks: number;
  reducedMotion: boolean;
}

const runtime: ScrollRuntimeState = {
  lenis: null,
  lerp: SCROLL_LERP,
  wheelMultiplier: WHEEL_MULTIPLIER,
  lengthScale: SCROLL_LENGTH_SCALE,
  stopLocks: 0,
  reducedMotion: false,
};

export function registerLenisInstance(instance: Lenis | null, reducedMotion: boolean): void {
  runtime.lenis = instance;
  runtime.reducedMotion = reducedMotion;
  if (instance && runtime.stopLocks > 0) {
    instance.stop();
  }
}

export function getLenis(): Lenis | null {
  return runtime.lenis;
}

export function getScrollLengthScale(): number {
  return runtime.lengthScale;
}

export function updateLenisLiveConfig(next: {
  lerp?: number;
  wheelMultiplier?: number;
  lengthScale?: number;
}): void {
  if (typeof next.lerp === 'number') {
    runtime.lerp = next.lerp;
    if (runtime.lenis) {
      runtime.lenis.options.lerp = next.lerp;
    }
  }
  if (typeof next.wheelMultiplier === 'number') {
    runtime.wheelMultiplier = next.wheelMultiplier;
    if (runtime.lenis) {
      runtime.lenis.options.wheelMultiplier = next.wheelMultiplier;
    }
  }
  if (typeof next.lengthScale === 'number' && next.lengthScale !== runtime.lengthScale) {
    runtime.lengthScale = next.lengthScale;
    ScrollTrigger.refresh();
  }
}

export function stopLenis(): void {
  runtime.stopLocks += 1;
  runtime.lenis?.stop();
}

export function startLenis(): void {
  runtime.stopLocks = Math.max(0, runtime.stopLocks - 1);
  if (runtime.stopLocks === 0) {
    runtime.lenis?.start();
  }
}

export function scrollToPosition(
  targetY: number,
  options?: { immediate?: boolean; duration?: number; offset?: number }
): void {
  const clampedY = Math.max(0, Math.round(targetY));
  const immediate = Boolean(options?.immediate || runtime.reducedMotion);
  const lenis = runtime.lenis;

  if (lenis && !runtime.reducedMotion) {
    lenis.scrollTo(clampedY, {
      offset: options?.offset ?? 0,
      duration: immediate ? 0 : (options?.duration ?? DURATION_ANCHOR),
      immediate,
      easing: easeInOutCubic,
      force: true,
    });
    return;
  }

  window.scrollTo({
    top: clampedY,
    behavior: immediate ? 'auto' : 'smooth',
  });
}

export function scrollToTarget(
  target: string | number | HTMLElement,
  options?: { offset?: number; duration?: number; immediate?: boolean }
): void {
  if (typeof target === 'number') {
    scrollToPosition(target, options);
    return;
  }

  const immediate = Boolean(options?.immediate || runtime.reducedMotion);
  const lenis = runtime.lenis;

  if (lenis && !runtime.reducedMotion) {
    lenis.scrollTo(target, {
      offset: options?.offset ?? 0,
      duration: immediate ? 0 : (options?.duration ?? DURATION_ANCHOR),
      immediate,
      easing: easeInOutCubic,
      force: true,
    });
    return;
  }

  if (typeof target === 'string') {
    const cleanId = target.startsWith('#') ? target.slice(1) : target;
    const el = document.getElementById(cleanId);
    if (!el) return;
    const y = el.getBoundingClientRect().top + window.scrollY + (options?.offset ?? 0);
    window.scrollTo({ top: Math.max(0, Math.round(y)), behavior: immediate ? 'auto' : 'smooth' });
    return;
  }

  const y = target.getBoundingClientRect().top + window.scrollY + (options?.offset ?? 0);
  window.scrollTo({ top: Math.max(0, Math.round(y)), behavior: immediate ? 'auto' : 'smooth' });
}
