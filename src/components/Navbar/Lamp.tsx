import { useEffect, useLayoutEffect, useRef } from 'react';
import gsap from 'gsap';

export interface LampRefs {
  barRef: React.RefObject<HTMLDivElement>;
  coneRef: React.RefObject<HTMLDivElement>;
  tileRef: React.RefObject<HTMLDivElement>;
}

interface LampProps {
  activeIndex: number;
  tileRefs: React.MutableRefObject<(HTMLAnchorElement | null)[]>;
  trackRef: React.RefObject<HTMLDivElement>;
  reducedMotion: boolean;
  isScrolled: boolean;
  barRef: React.RefObject<HTMLDivElement>;
  coneRef: React.RefObject<HTMLDivElement>;
  tileRef: React.RefObject<HTMLDivElement>;
}

const LAMP_GLIDE_DURATION_S = 0.55;
const LAMP_GLIDE_EASE = 'back.out(1.22)';

export function Lamp({
  activeIndex,
  tileRefs,
  trackRef,
  reducedMotion,
  isScrolled,
  barRef,
  coneRef,
  tileRef,
}: LampProps) {
  const lampRef = useRef<HTMLDivElement>(null);
  const initializedRef = useRef(false);

  useLayoutEffect(() => {
    const lamp = lampRef.current;
    const track = trackRef.current;
    const activeTile = tileRefs.current[activeIndex];
    if (!lamp || !track || !activeTile) return;

    const targetX = activeTile.offsetLeft;
    const targetWidth = activeTile.offsetWidth;
    if (targetWidth <= 0) return;

    if (!initializedRef.current || reducedMotion) {
      initializedRef.current = true;
      gsap.set(lamp, { x: targetX, width: targetWidth });
      return;
    }

    gsap.to(lamp, {
      x: targetX,
      width: targetWidth,
      duration: LAMP_GLIDE_DURATION_S,
      ease: LAMP_GLIDE_EASE,
      overwrite: 'auto',
    });
  }, [activeIndex, tileRefs, trackRef, reducedMotion, isScrolled]);

  // Keep lamp locked to tile bounds across font loads and responsive resizes
  useEffect(() => {
    const lamp = lampRef.current;
    const activeTile = tileRefs.current[activeIndex];
    if (!lamp || !activeTile) return;

    const syncImmediately = () => {
      const tile = tileRefs.current[activeIndex];
      if (!tile || !lampRef.current || tile.offsetWidth <= 0) return;
      gsap.set(lampRef.current, { x: tile.offsetLeft, width: tile.offsetWidth });
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(syncImmediately);
      ro.observe(activeTile);
      if (trackRef.current) ro.observe(trackRef.current);
    }

    window.addEventListener('resize', syncImmediately);
    document.fonts?.ready?.then(syncImmediately).catch(() => {});

    return () => {
      ro?.disconnect();
      window.removeEventListener('resize', syncImmediately);
    };
  }, [activeIndex, tileRefs, trackRef]);

  return (
    <div ref={lampRef} className="nav-lamp" aria-hidden="true">
      <div ref={barRef} className="nav-lamp-bar" />
      <div ref={coneRef} className="nav-lamp-cone" />
      <div ref={tileRef} className="nav-lamp-tile" />
    </div>
  );
}
