import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import gsap from 'gsap';

// ============================================================================
// Taunt Bubble Constants
// ============================================================================

const TAUNT_POP_DURATION_S = 0.28;
const TAUNT_HOLD_DURATION_S = 1.6;
const TAUNT_FADE_DURATION_S = 0.24;
const TAUNT_EDGE_PAD_PX = 12;
const TAUNT_OFFSET_Y_PX = 16;
const TAUNT_TAIL_EDGE_MARGIN_PX = 20;

export type TauntVariant = 'skull' | 'hand' | 'angry';

export interface ActiveTaunt {
  id: number;
  text: string;
  anchorX: number;
  anchorY: number;
  variant: TauntVariant;
}

interface TauntBubbleProps {
  taunt: ActiveTaunt | null;
  viewportW: number;
  reducedMotion: boolean;
  onDismiss: (id: number) => void;
}

interface BubbleCoords {
  leftPx: number;
  topPx: number;
  tailXpx: number;
  placedBelow: boolean;
}

/**
 * Single viewport-clamped speech bubble shared across skull and creeping-hand taunts.
 * Keeps a persistent aria-live region mounted and replaces any prior taunt cleanly.
 */
export function TauntBubble({ taunt, viewportW, reducedMotion, onDismiss }: TauntBubbleProps) {
  const bubbleRef = useRef<HTMLDivElement>(null);
  const [coords, setCoords] = useState<BubbleCoords>({
    leftPx: 0,
    topPx: 0,
    tailXpx: 28,
    placedBelow: false,
  });

  useLayoutEffect(() => {
    if (!taunt || !bubbleRef.current) return;
    const el = bubbleRef.current;
    const width = el.offsetWidth || 180;
    const height = el.offsetHeight || 44;
    const vw = viewportW > 0 ? viewportW : window.innerWidth;

    const minLeft = TAUNT_EDGE_PAD_PX;
    const maxLeft = Math.max(TAUNT_EDGE_PAD_PX, vw - width - TAUNT_EDGE_PAD_PX);
    const rawLeft = taunt.anchorX - width * 0.5;
    const leftPx = Math.min(maxLeft, Math.max(minLeft, rawLeft));

    const maxTail = Math.max(TAUNT_TAIL_EDGE_MARGIN_PX, width - TAUNT_TAIL_EDGE_MARGIN_PX);
    const tailXpx = Math.min(maxTail, Math.max(TAUNT_TAIL_EDGE_MARGIN_PX, taunt.anchorX - leftPx));

    const aboveTop = taunt.anchorY - height - TAUNT_OFFSET_Y_PX;
    const placedBelow = aboveTop < TAUNT_EDGE_PAD_PX;
    const topPx = placedBelow
      ? taunt.anchorY + TAUNT_OFFSET_Y_PX
      : aboveTop;

    setCoords({ leftPx, topPx, tailXpx, placedBelow });
  }, [taunt, viewportW]);

  useEffect(() => {
    if (!taunt || !bubbleRef.current) return;
    const targetId = taunt.id;

    if (reducedMotion) {
      const timer = window.setTimeout(() => {
        onDismiss(targetId);
      }, TAUNT_HOLD_DURATION_S * 1000);
      return () => window.clearTimeout(timer);
    }

    const el = bubbleRef.current;
    const tl = gsap.timeline({
      onComplete: () => onDismiss(targetId),
    });

    tl.fromTo(
      el,
      { opacity: 0, scale: 0.6, y: 10 },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: TAUNT_POP_DURATION_S,
        ease: 'back.out(2.1)',
      }
    )
      .to({}, { duration: TAUNT_HOLD_DURATION_S })
      .to(el, {
        opacity: 0,
        scale: 0.9,
        y: -6,
        duration: TAUNT_FADE_DURATION_S,
        ease: 'power2.in',
      });

    return () => {
      tl.kill();
    };
  }, [taunt, reducedMotion, onDismiss]);

  return (
    <div className="nf-taunt-layer" role="status" aria-live="polite" aria-atomic="true">
      {taunt ? (
        <div
          key={taunt.id}
          ref={bubbleRef}
          className={`nf-taunt-bubble nf-taunt-bubble--${taunt.variant}${
            coords.placedBelow ? ' is-below' : ''
          }`}
          style={{
            left: `${coords.leftPx}px`,
            top: `${coords.topPx}px`,
            ['--tail-x' as string]: `${coords.tailXpx}px`,
          }}
        >
          <span className="nf-taunt-text">{taunt.text}</span>
          <span className="nf-taunt-tail" aria-hidden="true" />
        </div>
      ) : null}
    </div>
  );
}
