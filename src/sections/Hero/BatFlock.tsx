export interface BatConfig {
  readonly id: number;
  readonly startX: number;
  readonly startY: number;
  readonly endX: number;
  readonly endY: number;
  readonly startScale: number;
  readonly endScale: number;
  readonly startRot: number;
  readonly endRot: number;
  readonly delay: number;
  readonly duration: number;
  readonly flapMs: number;
}

export const BAT_CONFIGS: readonly BatConfig[] = [
  {
    id: 0,
    startX: -14,
    startY: 5,
    endX: 18,
    endY: -12,
    startScale: 0.95,
    endScale: 0.42,
    startRot: -14,
    endRot: 8,
    delay: 0.15,
    duration: 2.8,
    flapMs: 280,
  },
  {
    id: 1,
    startX: -18,
    startY: 2,
    endX: 15,
    endY: -8,
    startScale: 0.82,
    endScale: 0.36,
    startRot: -10,
    endRot: 12,
    delay: 0.32,
    duration: 2.9,
    flapMs: 320,
  },
  {
    id: 2,
    startX: -11,
    startY: 9,
    endX: 22,
    endY: -4,
    startScale: 1.08,
    endScale: 0.48,
    startRot: -18,
    endRot: 4,
    delay: 0.48,
    duration: 2.7,
    flapMs: 260,
  },
  {
    id: 3,
    startX: -20,
    startY: -2,
    endX: 12,
    endY: -15,
    startScale: 0.72,
    endScale: 0.3,
    startRot: -8,
    endRot: 15,
    delay: 0.65,
    duration: 2.85,
    flapMs: 350,
  },
  {
    id: 4,
    startX: -15,
    startY: 12,
    endX: 20,
    endY: -7,
    startScale: 0.88,
    endScale: 0.38,
    startRot: -12,
    endRot: 9,
    delay: 0.9,
    duration: 2.65,
    flapMs: 300,
  },
  {
    id: 5,
    startX: -22,
    startY: 6,
    endX: 16,
    endY: -11,
    startScale: 0.64,
    endScale: 0.28,
    startRot: -6,
    endRot: 14,
    delay: 1.15,
    duration: 2.55,
    flapMs: 370,
  },
  {
    id: 6,
    startX: -12,
    startY: 0,
    endX: 24,
    endY: -14,
    startScale: 0.78,
    endScale: 0.33,
    startRot: -15,
    endRot: 6,
    delay: 1.4,
    duration: 2.4,
    flapMs: 295,
  },
];

interface BatFlockProps {
  batRefs: React.MutableRefObject<(HTMLDivElement | null)[]>;
}

export function BatFlock({ batRefs }: BatFlockProps) {
  return (
    <div className="hero-bat-flock" aria-hidden="true">
      {BAT_CONFIGS.map((bat, index) => (
        <div
          key={bat.id}
          ref={(el) => {
            batRefs.current[index] = el;
          }}
          className="hero-bat"
          style={
            {
              '--flap-duration': `${bat.flapMs}ms`,
            } as React.CSSProperties
          }
        >
          <svg
            className="hero-bat-svg"
            viewBox="0 0 64 28"
            width="44"
            height="20"
            fill="currentColor"
            aria-hidden="true"
          >
            {/* Body & ears */}
            <path d="M32 9c1.2 0 2.2 1 2.2 2.4l1-2.6 1 2.9c.5 1.4.4 3.5-.6 5.2-.9 1.6-2 2.5-3.6 2.5s-2.7-.9-3.6-2.5c-1-1.7-1.1-3.8-.6-5.2l1-2.9 1 2.6c0-1.4 1-2.4 2.2-2.4Z" />
            {/* Left wing */}
            <path
              className="hero-bat-wing hero-bat-wing--left"
              d="M30 12C24 6 14 2 2 5c4 4 7 7 8 11 4-2 8-1 11 2 2-3 5-3 9-6Z"
            />
            {/* Right wing */}
            <path
              className="hero-bat-wing hero-bat-wing--right"
              d="M34 12C40 6 50 2 62 5c-4 4-7 7-8 11-4-2-8-1-11 2-2-3-5-3-9-6Z"
            />
          </svg>
        </div>
      ))}
    </div>
  );
}
