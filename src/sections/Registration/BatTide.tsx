import { useEffect, useRef } from 'react';
import { withBase } from '../../config/paths';

export interface BatTideState {
  progress: number; // 0 -> 1 across ~120vh Dates->Registration zone
  active: boolean;
}

interface BatTideProps {
  tideStateRef: React.MutableRefObject<BatTideState>;
  batCountDesktop: number;
  batCountTablet: number;
  batCountMobile: number;
  raggedHeightPx: number;
  reducedMotion: boolean;
  onFallback?: () => void;
}

interface BatManifestEntry {
  readonly file: string;
  readonly w: number;
  readonly h: number;
}

interface DecodedTideSprite {
  readonly main: ImageBitmap;
  readonly blur: ImageBitmap;
  readonly rim: ImageBitmap;
  readonly normScale: number;
}

interface TideBat {
  readonly lane: 0 | 1 | 2;
  readonly spriteIdx: number;
  readonly xNorm: number;
  readonly delay: number; // 0 .. 0.16 in tide phase
  readonly speedMult: number;
  readonly swayAmpPx: number;
  readonly swayFreq: number;
  readonly scale: number;
  readonly alpha: number;
  readonly flapHz: number;
  readonly phase: number;
  readonly flipX: -1 | 1;
}

const MAX_DPR = 1.5;
const FRAME_TIME_BUDGET_MS = 20;
const OVERBUDGET_FRAMES_TO_THROTTLE = 6;

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function buildTideBats(count: number): TideBat[] {
  const rand = seededRand(0xb4771de);
  const list: TideBat[] = [];
  for (let i = 0; i < count; i++) {
    const r = rand();
    const lane: 0 | 1 | 2 = r < 0.35 ? 0 : r < 0.75 ? 1 : 2;
    list.push({
      lane,
      spriteIdx: i,
      xNorm: 0.02 + rand() * 0.96,
      delay: rand() * 0.18,
      speedMult: lane === 0 ? 0.92 : lane === 1 ? 1.12 : 1.32,
      swayAmpPx: (lane === 0 ? 12 : lane === 1 ? 24 : 36) * (0.6 + rand() * 0.6),
      swayFreq: 2.2 + rand() * 2.8,
      scale: lane === 0 ? 0.35 + rand() * 0.25 : lane === 1 ? 0.6 + rand() * 0.35 : 0.95 + rand() * 0.65,
      alpha: lane === 0 ? 0.5 + rand() * 0.2 : lane === 1 ? 0.85 + rand() * 0.15 : 1,
      flapHz: 7 + rand() * 6,
      phase: rand() * Math.PI * 2,
      flipX: rand() < 0.5 ? -1 : 1,
    });
  }
  list.sort((a, b) => a.lane - b.lane);
  return list;
}

async function decodeBitmap(url: string): Promise<ImageBitmap> {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status} for ${url}`);
  return createImageBitmap(await res.blob());
}

export function BatTide({
  tideStateRef,
  batCountDesktop,
  batCountTablet,
  batCountMobile,
  raggedHeightPx,
  reducedMotion,
  onFallback,
}: BatTideProps) {
  const curtainRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const curtain = curtainRef.current;
    const canvas = canvasRef.current;
    if (!curtain) return;

    if (reducedMotion || !canvas) {
      curtain.style.display = 'none';
      if (canvas) canvas.style.display = 'none';
      return;
    }

    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) {
      onFallback?.();
      return;
    }

    let disposed = false;
    let rafId = 0;
    let sprites: DecodedTideSprite[] = [];
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
    let overBudgetStreak = 0;
    let activeBatLimit = 0;
    let allBats: TideBat[] = [];

    const resolveTargetBatCount = (w: number): number =>
      w <= 640 ? batCountMobile : w <= 1024 ? batCountTablet : batCountDesktop;

    const rebuildBatPool = () => {
      const targetCount = resolveTargetBatCount(viewW);
      allBats = buildTideBats(targetCount);
      activeBatLimit = targetCount;
    };

    const resizeCanvas = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.max(1, Math.round(viewW * dpr));
      canvas.height = Math.max(1, Math.round(viewH * dpr));
      rebuildBatPool();
    };
    resizeCanvas();

    const loadSprites = async () => {
      try {
        const res = await fetch(withBase('/img/bats/manifest.json'));
        if (!res.ok) throw new Error(`manifest HTTP ${res.status}`);
        const entries = (await res.json()) as BatManifestEntry[];
        if (!Array.isArray(entries) || entries.length === 0) {
          throw new Error('empty bat manifest');
        }
        const decoded = await Promise.all(
          entries.map(async (entry) => {
            const base = withBase(`/img/bats/${entry.file}`);
            const [main, blur, rim] = await Promise.all([
              decodeBitmap(base),
              decodeBitmap(base.replace(/\.webp$/i, '-blur.webp')),
              decodeBitmap(base.replace(/\.webp$/i, '-rim.webp')),
            ]);
            const maxDim = Math.max(main.width, main.height, 1);
            return { main, blur, rim, normScale: 105 / maxDim };
          })
        );
        if (disposed) {
          decoded.forEach((s) => {
            s.main.close();
            s.blur.close();
            s.rim.close();
          });
          return;
        }
        sprites = decoded;
        wakeLoop();
      } catch {
        if (!disposed) {
          canvas.style.display = 'none';
          onFallback?.();
        }
      }
    };

    const drawFrame = (nowMs: number) => {
      if (disposed) return;
      if (document.hidden) {
        rafId = 0;
        return;
      }
      const frameStart = performance.now();
      const timeSec = nowMs / 1000;
      const { progress: p, active } = tideStateRef.current;

      if (!active && (p <= 0.002 || p >= 0.998)) {
        rafId = 0;
        curtain.style.display = 'none';
        canvas.style.display = 'none';
        return;
      }

      // Phase windows across total zone [0..1]:
      // 0.00 -> 0.44: Bat Tide rises from bottom up past ragged edge to full black cover
      // 0.44 -> 0.59: Blackout beat (full #000 with optional subtle flicker 0.96 -> 1)
      // 0.59 -> 0.90: Curtain yields cleanly into Registration's own #000000 backdrop
      const tideT = Math.min(1, Math.max(0, p / 0.44));
      let curtainOpacity = 1;
      let tideYPercent = 104 - tideT * 124; // +104% (below screen) -> -20% (ragged edge past top)

      if (p > 0.44 && p <= 0.59) {
        tideYPercent = -20;
        const beatPhase = ((p - 0.44) / 0.15) * Math.PI * 3;
        curtainOpacity = 0.96 + 0.04 * (0.5 + 0.5 * Math.cos(beatPhase));
      } else if (p > 0.59) {
        tideYPercent = -20;
        curtainOpacity = Math.max(0, 1 - (p - 0.59) / 0.14);
      }

      if (curtainOpacity > 0.004 && p > 0.002) {
        curtain.style.display = 'block';
        curtain.style.opacity = curtainOpacity.toFixed(3);
        curtain.style.transform = `translate3d(0, ${tideYPercent.toFixed(2)}%, 0)`;
      } else {
        curtain.style.display = 'none';
      }

      // Render upward flying bats while tide wave or exit sweep (p <= 0.66) is active
      if (sprites.length > 0 && p > 0.002 && p < 0.66) {
        canvas.style.display = 'block';
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.clearRect(0, 0, viewW, viewH);

        const waveU = Math.min(1.25, p / 0.56);
        const spriteLen = sprites.length;
        const limit = Math.min(activeBatLimit, allBats.length);

        for (let i = 0; i < limit; i++) {
          const b = allBats[i];
          const localU = (waveU - b.delay) * b.speedMult;
          if (localU <= 0 || localU >= 1.18) continue;

          // Fly from bottom edge (1.08 * viewH) smoothly out past top edge (-0.22 * viewH)
          const py = (1.08 - localU * 1.3) * viewH;
          const sway = Math.sin(timeSec * b.swayFreq + b.phase) * b.swayAmpPx;
          const px = b.xNorm * viewW + sway;

          const sp = sprites[b.spriteIdx % spriteLen];
          const theta = b.phase + timeSec * b.flapHz * Math.PI * 2;
          const flapWave = Math.sin(theta);
          // Wing flap primarily via scale-x oscillation + slight vertical flex
          const sx = b.scale * sp.normScale * b.flipX * (0.62 + 0.38 * (0.5 + 0.5 * flapWave));
          const sy = b.scale * sp.normScale * (0.94 + 0.06 * Math.cos(theta));

          const edgeFade = localU > 0.96 ? Math.max(0, (1.18 - localU) / 0.22) : 1;
          const alpha = b.alpha * Math.min(1, localU / 0.1) * edgeFade;
          if (alpha <= 0.01) continue;

          if (b.lane >= 1) {
            ctx.save();
            ctx.globalAlpha = alpha * 0.38;
            ctx.translate(px, py);
            ctx.scale(sx, sy);
            ctx.drawImage(sp.rim, -sp.rim.width * 0.5, -sp.rim.height * 0.5);
            ctx.restore();
          }

          const bmp = b.lane === 0 ? sp.blur : sp.main;
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.translate(px, py);
          ctx.scale(sx, sy);
          ctx.drawImage(bmp, -bmp.width * 0.5, -bmp.height * 0.5);
          ctx.restore();
        }

        // Dynamic FPS guardrail: lower active bat count if frame cost > 20ms
        const frameElapsed = performance.now() - frameStart;
        if (frameElapsed > FRAME_TIME_BUDGET_MS && activeBatLimit > 20) {
          overBudgetStreak++;
          if (overBudgetStreak >= OVERBUDGET_FRAMES_TO_THROTTLE) {
            activeBatLimit = Math.max(20, Math.round(activeBatLimit * 0.72));
            overBudgetStreak = 0;
          }
        } else {
          overBudgetStreak = Math.max(0, overBudgetStreak - 1);
        }
      } else {
        canvas.style.display = 'none';
      }

      rafId = window.requestAnimationFrame(drawFrame);
    };

    const wakeLoop = () => {
      if (disposed || rafId !== 0 || document.hidden) return;
      rafId = window.requestAnimationFrame(drawFrame);
    };

    const onWake = () => wakeLoop();
    const onVisibilityChange = () => {
      if (!document.hidden && (tideStateRef.current.active || tideStateRef.current.progress > 0.002)) {
        wakeLoop();
      }
    };
    window.addEventListener('kiroween-tide-wake', onWake);
    window.addEventListener('resize', resizeCanvas, { passive: true });
    document.addEventListener('visibilitychange', onVisibilityChange);
    loadSprites();

    return () => {
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('kiroween-tide-wake', onWake);
      window.removeEventListener('resize', resizeCanvas);
      document.removeEventListener('visibilitychange', onVisibilityChange);
      sprites.forEach((s) => {
        s.main.close();
        s.blur.close();
        s.rim.close();
      });
      sprites = [];
    };
  }, [
    tideStateRef,
    batCountDesktop,
    batCountTablet,
    batCountMobile,
    reducedMotion,
    onFallback,
  ]);

  if (reducedMotion) return null;

  return (
    <>
      {/* Fixed #000 rising tide panel with ragged bat/torn top silhouette */}
      <div
        ref={curtainRef}
        className="bat-tide-curtain"
        aria-hidden="true"
        style={
          {
            display: 'none',
            opacity: 0,
            '--ragged-edge-h': `${raggedHeightPx}px`,
          } as React.CSSProperties
        }
      >
        <svg
          className="bat-tide-ragged-svg"
          viewBox="0 0 1200 120"
          preserveAspectRatio="none"
          aria-hidden="true"
        >
          <path
            d="M0,120 L0,76 L26,46 L52,82 L84,38 L108,68 L138,18 L168,72 L198,32 L228,86 L256,42 L292,16 L326,74 L356,34 L388,82 L422,22 L456,64 L492,38 L522,88 L556,14 L588,72 L624,28 L658,78 L692,40 L728,12 L762,68 L796,30 L828,84 L862,36 L898,18 L932,74 L966,34 L1002,86 L1036,24 L1072,70 L1106,38 L1140,82 L1172,42 L1200,74 L1200,120 Z"
            fill="#000000"
          />
        </svg>
        <div className="bat-tide-solid" />
      </div>

      {/* Fixed 2D Canvas flying bats upward above seam during transition only */}
      <canvas
        ref={canvasRef}
        className="bat-tide-canvas"
        aria-hidden="true"
        style={{ display: 'none' }}
      />
    </>
  );
}
