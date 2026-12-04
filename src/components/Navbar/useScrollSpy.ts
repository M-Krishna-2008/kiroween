import { useCallback, useEffect, useState } from 'react';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { scrollToPosition } from '../../config/scroll';

const VIEWPORT_TRIGGER_RATIO = 0.45; // section crossing 45% of viewport height becomes active
const NAV_OFFSET_EXTRA_PX = 12;
const DATES_PIN_REVEAL_TARGET_PROGRESS = 0.22; // lands right past the 20% swarm blackout reveal
const RULES_PIN_REVEAL_TARGET_PROGRESS = 0.72; // lands cleanly after lightning + fog as coffins rise

export function scrollToSectionById(
  id: string,
  navHeightPx: number,
  reducedMotion: boolean
): boolean {
  const targetEl = document.getElementById(id);
  if (!targetEl) return false;

  const nextHash = `#${id}`;

  if (id === 'hero') {
    scrollToPosition(0, { immediate: reducedMotion });
    window.history.replaceState(null, '', nextHash);
    return true;
  }

  // On desktop when Dates is pinned, scroll cleanly just past the 20% blackout curtain
  if (id === 'dates' && !reducedMotion && window.innerWidth > 1024) {
    const pinST = ScrollTrigger.getById('dates-pin-st');
    if (pinST) {
      const targetY = Math.round(
        pinST.start + (pinST.end - pinST.start) * DATES_PIN_REVEAL_TARGET_PROGRESS
      );
      scrollToPosition(targetY, { immediate: false });
      window.history.replaceState(null, '', nextHash);
      return true;
    }
  }

  // On Register navigation, land cleanly past the blackout beat so pumpkins & card are lit
  if (id === 'register' && !reducedMotion) {
    const regTransitionST = ScrollTrigger.getById('dates-to-reg-st');
    const regContentY =
      targetEl.getBoundingClientRect().top + window.scrollY - (navHeightPx + NAV_OFFSET_EXTRA_PX);
    const settledY = regTransitionST
      ? Math.max(regContentY, Math.round(regTransitionST.end - window.innerHeight * 0.08))
      : regContentY;
    scrollToPosition(settledY, { immediate: false });
    window.history.replaceState(null, '', nextHash);
    return true;
  }

  // On Rules desktop pin, land cleanly once lightning -> fog -> coffins have emerged
  if (id === 'rules' && !reducedMotion && window.innerWidth > 1024) {
    const rulesPinST = ScrollTrigger.getById('rules-transition-st');
    if (rulesPinST) {
      const targetY = Math.round(
        rulesPinST.start + (rulesPinST.end - rulesPinST.start) * RULES_PIN_REVEAL_TARGET_PROGRESS
      );
      scrollToPosition(targetY, { immediate: false });
      window.history.replaceState(null, '', nextHash);
      return true;
    }
  }

  const targetTop =
    targetEl.getBoundingClientRect().top + window.scrollY - (navHeightPx + NAV_OFFSET_EXTRA_PX);
  scrollToPosition(targetTop, { immediate: reducedMotion });
  window.history.replaceState(null, '', nextHash);
  return true;
}

export function useScrollSpy(sectionIds: readonly string[]): string {
  const [activeId, setActiveId] = useState<string>(sectionIds[0] ?? 'hero');

  const evaluateActiveSection = useCallback(() => {
    const triggerY = window.innerHeight * VIEWPORT_TRIGGER_RATIO;

    // GSAP pin-spacers wrap pinned sections; prefer active pinned trigger explicitly
    const rulesPinST = ScrollTrigger.getById('rules-transition-st');
    if (rulesPinST?.isActive) {
      setActiveId((prev) => (prev === 'rules' ? prev : 'rules'));
      return;
    }

    const datesPinST = ScrollTrigger.getById('dates-pin-st');
    if (datesPinST?.isActive) {
      setActiveId((prev) => (prev === 'dates' ? prev : 'dates'));
      return;
    }

    let matched: string | null = null;
    for (const id of sectionIds) {
      const el = document.getElementById(id);
      if (!el) continue;
      const rect = el.getBoundingClientRect();
      if (rect.top <= triggerY && rect.bottom >= triggerY) {
        matched = id;
        break;
      }
    }

    if (matched) {
      setActiveId((prev) => (prev === matched ? prev : matched));
    }
  }, [sectionIds]);

  useEffect(() => {
    const observedEls = sectionIds
      .map((id) => document.getElementById(id))
      .filter((el): el is HTMLElement => el !== null);

    let observer: IntersectionObserver | null = null;
    if (typeof IntersectionObserver !== 'undefined' && observedEls.length > 0) {
      observer = new IntersectionObserver(
        () => evaluateActiveSection(),
        {
          // Thin horizontal sensor strip centered at 45% viewport height
          rootMargin: '-45% 0px -54.5% 0px',
          threshold: 0,
        }
      );
      observedEls.forEach((el) => observer?.observe(el));
    }

    window.addEventListener('scroll', evaluateActiveSection, { passive: true });
    window.addEventListener('resize', evaluateActiveSection, { passive: true });
    const rafId = window.requestAnimationFrame(evaluateActiveSection);

    return () => {
      window.cancelAnimationFrame(rafId);
      observer?.disconnect();
      window.removeEventListener('scroll', evaluateActiveSection);
      window.removeEventListener('resize', evaluateActiveSection);
    };
  }, [sectionIds, evaluateActiveSection]);

  return activeId;
}
