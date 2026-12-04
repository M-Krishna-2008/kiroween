import { useEffect, useRef } from 'react';
import { withBase } from '../../config/paths';

// ============================================================================
// Named Swarm & Sprite Constants
// ============================================================================
export const SWARM_BLACKOUT_PEAK_S = 0.55;
export const SWARM_BLACKOUT_MAX_ALPHA = 0.92;
export const SWARM_LERP_SPEED = 11.5;
export const SWARM_CAMERA_SHAKE_PX = 3.5;

export const BAT_COUNT_DESKTOP = 140;
export const BAT_COUNT_TABLET = 60;
export const BAT_COUNT_MOBILE = 30;
export const AMBIENT_BAT_COUNT = 10;
export const AMBIENT_NEAR_MIN_INTERVAL_S = 12;
export const AMBIENT_NEAR_MAX_INTERVAL_S = 20;

const MAX_DPR = 1.5;
const MANIFEST_URL = withBase('/img/bats/manifest.json');

interface BatManifestEntry {
  readonly file: string;
  readonly w: number;
  readonly h: number;
  readonly source: string;
}

interface DecodedSprite {
  readonly main: ImageBitmap;
  readonly blur: ImageBitmap;
  readonly rim: ImageBitmap;
  readonly baseNormScale: number; // normalizes raw pixel width to ~120px base span
}

type BatLane = 0 | 1 | 2; // 0 = far, 1 = mid, 2 = near

interface SwarmBat {
  readonly lane: BatLane;
  readonly spriteIdx: number;
  readonly flipX: -1 | 1;
  readonly delay: number;
  readonly duration: number;
  readonly startX: number; // normalized viewport [0..1]
  readonly startY: number;
  readonly ctrlX: number;
  readonly ctrlY: number;
  readonly endX: number;
  readonly endY: number;
  readonly startScale: number;
  readonly endScale: number;
  readonly baseAlpha: number;
  readonly rimAlpha: number;
  readonly flapFreqHz: number;
  readonly flapPhase: number;
  readonly bankRad: number;
  readonly jinkFreq: number;
  readonly jinkAmp: number;
  readonly seed: number;
}

interface AmbientBat {
  readonly spriteIdx: number;
  readonly dir: -1 | 1;
  readonly lane: 0 | 1;
  readonly startYNorm: number;
  readonly speedPxSec: number;
  readonly scale: number;
  readonly alpha: number;
  readonly waveAmpPx: number;
  readonly waveFreq: number;
  readonly flapFreqHz: number;
  readonly phase: number;
  xNorm: number; // cyclic [0..1] along crossing span
}

interface NearAmbientPass {
  active: boolean;
  spriteIdx: number;
  dir: -1 | 1;
  progress: number;
  durationSec: number;
  yStartNorm: number;
  yEndNorm: number;
  nextTriggerTime: number;
  flickerFired: boolean;
}

export interface BatSwarmState {
  targetS: number;
  inTransitionBand: boolean;
  ambientActive: boolean;
}

interface BatSwarmProps {
  swarmStateRef: React.MutableRefObject<BatSwarmState>;
  reducedMotion: boolean;
  onNearPass?: () => void;
  onSpritesFailed?: () => void;
}

function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (1664525 * state + 1013904223) >>> 0;
    return state / 4294967296;
  };
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

function buildSwarmBats(count: number): SwarmBat[] {
  const rand = seededRandom(0x5a17b2c1 ^ count);
  const bats: SwarmBat[] = [];

  for (let i = 0; i < count; i++) {
    const laneRoll = rand();
    const lane: BatLane = laneRoll < 0.38 ? 0 : laneRoll < 0.78 ? 1 : 2;
    const isNear = lane === 2;
    const isMid = lane === 1;

    // Distribute delays so ~75% fill screen around s ≈ 0.55 while later wave sweeps clear by s = 1
    const earlyWave = rand() < 0.62;
    const delay = earlyWave ? rand() * 0.2 : 0.14 + rand() * 0.21;
    const duration = 0.45 + rand() * 0.15;

    const startX = 0.5 + (rand() - 0.5) * 0.5;
    const startY = 0.98 + rand() * 0.16;

    // Radial fan outward past top, top-left, top-right, or mid-side borders
    const angleSpread = (rand() - 0.5) * Math.PI * 1.15;
    const radius = isNear ? 1.15 + rand() * 0.45 : 0.9 + rand() * 0.55;
    const endX = 0.5 + Math.sin(angleSpread) * radius;
    const endY = 0.55 - Math.cos(angleSpread) * radius * 1.15;

    const midJitterX = (rand() - 0.5) * 0.36;
    const midJitterY = (rand() - 0.5) * 0.24;
    const ctrlX = (startX + endX) * 0.5 + midJitterX;
    const ctrlY = (startY + endY) * 0.5 - 0.14 + midJitterY;

    const startScale = isNear ? 0.1 + rand() * 0.05 : isMid ? 0.07 + rand() * 0.05 : 0.05 + rand() * 0.04;
    const endScale = isNear
      ? 4.8 + rand() * 2.2
      : isMid
        ? 3.0 + rand() * 1.6
        : 2.0 + rand() * 1.4;

    bats.push({
      lane,
      spriteIdx: i, // wrapped modulo manifest length during draw
      flipX: rand() < 0.5 ? -1 : 1,
      delay,
      duration,
      startX,
      startY,
      ctrlX,
      ctrlY,
      endX,
      endY,
      startScale,
      endScale,
      baseAlpha: lane === 0 ? 0.5 + rand() * 0.2 : isMid ? 0.88 + rand() * 0.12 : 1,
      rimAlpha: 0.35 + rand() * 0.1,
      flapFreqHz: 7 + rand() * 6,
      flapPhase: rand() * Math.PI * 2,
      bankRad: ((rand() - 0.5) * 24 * Math.PI) / 180,
      jinkFreq: 4 + rand() * 5,
      jinkAmp: 0.015 + rand() * 0.025,
      seed: rand() * 100,
    });
  }

  // Draw far -> mid -> near
  bats.sort((a, b) => a.lane - b.lane);
  return bats;
}

function buildAmbientBats(): AmbientBat[] {
  const rand = seededRandom(0x91e4f00d);
  const items: AmbientBat[] = [];
  for (let i = 0; i < AMBIENT_BAT_COUNT; i++) {
    const lane: 0 | 1 = rand() < 0.55 ? 0 : 1;
    items.push({
      spriteIdx: i,
      dir: rand() < 0.5 ? 1 : -1,
      lane,
      startYNorm: 0.1 + rand() * 0.78,
      speedPxSec: lane === 0 ? 48 + rand() * 34 : 85 + rand() * 45,
      scale: lane === 0 ? 0.24 + rand() * 0.14 : 0.38 + rand() * 0.2,
      alpha: lane === 0 ? 0.22 + rand() * 0.12 : 0.34 + rand() * 0.14,
      waveAmpPx: 14 + rand() * 24,
      waveFreq: 0.8 + rand() * 1.1,
      flapFreqHz: 5.5 + rand() * 3.5,
      phase: rand() * Math.PI * 2,
      xNorm: rand(),
    });
  }
  return items;
}

async function fetchImageBitmap(url: string): Promise<ImageBitmap> {
  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`Failed loading ${url} (${res.status})`);
  }
  const blob = await res.blob();
  return createImageBitmap(blob);
}

function computeBlackoutAlpha(s: number): number {
  if (s <= 0) return 0;
  if (s <= SWARM_BLACKOUT_PEAK_S) {
    const t = s / SWARM_BLACKOUT_PEAK_S;
    const eased = t * t * (3 - 2 * t);
    return eased * SWARM_BLACKOUT_MAX_ALPHA;
  }
  const t = clamp((s - SWARM_BLACKOUT_PEAK_S) / (1 - SWARM_BLACKOUT_PEAK_S), 0, 1);
  const eased = t * t * (3 - 2 * t);
  return (1 - eased) * SWARM_BLACKOUT_MAX_ALPHA;
}

export function BatSwarm({
  swarmStateRef,
  reducedMotion,
  onNearPass,
  onSpritesFailed,
}: BatSwarmProps) {
  const blackoutRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    if (reducedMotion) return;

    const blackoutEl = blackoutRef.current;
    const canvas = canvasRef.current;
    if (!blackoutEl || !canvas) return;
    const ctx = canvas.getContext('2d', { alpha: true });
    if (!ctx) return;

    let disposed = false;
    let rafId = 0;
    let sprites: DecodedSprite[] = [];
    let swarmBats: SwarmBat[] = [];
    const ambientBats: AmbientBat[] = buildAmbientBats();
    let currentS = swarmStateRef.current.targetS;
    let lastTs = performance.now();
    let viewW = window.innerWidth;
    let viewH = window.innerHeight;
    let dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);

    const nearPass: NearAmbientPass = {
      active: false,
      spriteIdx: 0,
      dir: 1,
      progress: 0,
      durationSec: 1.45,
      yStartNorm: 0.7,
      yEndNorm: 0.25,
      nextTriggerTime: performance.now() / 1000 + AMBIENT_NEAR_MIN_INTERVAL_S,
      flickerFired: false,
    };

    const getBatCountForViewport = (w: number): number =>
      w <= 640 ? BAT_COUNT_MOBILE : w <= 1024 ? BAT_COUNT_TABLET : BAT_COUNT_DESKTOP;

    const syncCanvasSize = () => {
      viewW = window.innerWidth;
      viewH = window.innerHeight;
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      canvas.width = Math.max(1, Math.round(viewW * dpr));
      canvas.height = Math.max(1, Math.round(viewH * dpr));
      swarmBats = buildSwarmBats(getBatCountForViewport(viewW));
    };
    syncCanvasSize();

    const loadSprites = async () => {
      try {
        const res = await fetch(MANIFEST_URL);
        if (!res.ok) throw new Error(`manifest HTTP ${res.status}`);
        const entries = (await res.json()) as BatManifestEntry[];
        if (!Array.isArray(entries) || entries.length === 0) {
          throw new Error('empty bat sprite manifest');
        }

        const loaded = await Promise.all(
          entries.map(async (entry) => {
            const base = withBase(`/img/bats/${entry.file}`);
            const blurUrl = base.replace(/\.webp$/i, '-blur.webp');
            const rimUrl = base.replace(/\.webp$/i, '-rim.webp');
            const [main, blur, rim] = await Promise.all([
              fetchImageBitmap(base),
              fetchImageBitmap(blurUrl),
              fetchImageBitmap(rimUrl),
            ]);
            const maxDim = Math.max(main.width, main.height, 1);
            return {
              main,
              blur,
              rim,
              baseNormScale: 120 / maxDim,
            };
          })
        );

        if (disposed) {
          loaded.forEach((s) => {
            s.main.close();
            s.blur.close();
            s.rim.close();
          });
          return;
        }
        sprites = loaded;
        ensureLoopRunning();
      } catch {
        if (!disposed) {
          blackoutEl.style.opacity = '0';
          blackoutEl.style.display = 'none';
          canvas.style.display = 'none';
          onSpritesFailed?.();
        }
      }
    };

    const drawSpriteCentered = (
      bitmap: ImageBitmap,
      x: number,
      y: number,
      scaleX: number,
      scaleY: number,
      skewX: number,
      rotRad: number,
      alpha: number
    ) => {
      if (alpha <= 0.01) return;
      ctx.save();
      ctx.globalAlpha = clamp(alpha, 0, 1);
      ctx.translate(x, y);
      ctx.rotate(rotRad);
      ctx.transform(scaleX, 0, skewX, scaleY, 0, 0);
      ctx.drawImage(bitmap, -bitmap.width * 0.5, -bitmap.height * 0.5);
      ctx.restore();
    };

    const drawTransitionSwarm = (s: number, timeSec: number) => {
      const spriteCount = sprites.length;
      if (spriteCount === 0) return;

      // Subtle red blood-moon atmospheric flash peaking behind dense bats
      const flashEnvelope = Math.exp(-Math.pow((s - SWARM_BLACKOUT_PEAK_S) / 0.24, 2));
      if (flashEnvelope > 0.02) {
        const grad = ctx.createRadialGradient(
          viewW * 0.5,
          viewH * 0.45,
          0,
          viewW * 0.5,
          viewH * 0.45,
          Math.max(viewW, viewH) * 0.65
        );
        grad.addColorStop(0, `rgba(224, 24, 45, ${(0.24 * flashEnvelope).toFixed(3)})`);
        grad.addColorStop(0.5, `rgba(116, 28, 50, ${(0.14 * flashEnvelope).toFixed(3)})`);
        grad.addColorStop(1, 'rgba(9, 9, 9, 0)');
        ctx.fillStyle = grad;
        ctx.fillRect(0, 0, viewW, viewH);
      }

      // Camera shake (2-4px) at peak blackout coverage
      const shakePower = Math.exp(-Math.pow((s - SWARM_BLACKOUT_PEAK_S) / 0.14, 2));
      const shakeX =
        shakePower > 0.05
          ? (Math.sin(timeSec * 41) + Math.cos(timeSec * 29)) * 0.5 * SWARM_CAMERA_SHAKE_PX * shakePower
          : 0;
      const shakeY =
        shakePower > 0.05
          ? (Math.cos(timeSec * 37) - Math.sin(timeSec * 23)) * 0.5 * SWARM_CAMERA_SHAKE_PX * shakePower
          : 0;

      if (shakeX !== 0 || shakeY !== 0) {
        ctx.save();
        ctx.translate(shakeX, shakeY);
      }

      for (let i = 0; i < swarmBats.length; i++) {
        const bat = swarmBats[i];
        const rawU = (s - bat.delay) / bat.duration;
        if (rawU <= 0 || rawU >= 1.04) continue;
        const u = clamp(rawU, 0, 1);

        // Perspective acceleration toward the lens
        const t = u * u * (0.28 + 0.72 * u);
        const invT = 1 - t;
        const bx =
          invT * invT * bat.startX +
          2 * invT * t * bat.ctrlX +
          t * t * bat.endX;
        const by =
          invT * invT * bat.startY +
          2 * invT * t * bat.ctrlY +
          t * t * bat.endY;

        // Instantaneous Bezier tangent vector for flight heading
        const dx = 2 * invT * (bat.ctrlX - bat.startX) + 2 * t * (bat.endX - bat.ctrlX);
        const dy = 2 * invT * (bat.ctrlY - bat.startY) + 2 * t * (bat.endY - bat.ctrlY);

        // Time-based sinusoidal flutter & erratic jink even when scroll pauses
        const flutterWave = Math.sin(timeSec * 3.8 + bat.seed);
        const jinkWave =
          Math.sin(timeSec * bat.jinkFreq + bat.seed * 1.7) *
          Math.cos(timeSec * (bat.jinkFreq * 0.63));
        const px = (bx + jinkWave * bat.jinkAmp * (0.25 + 0.75 * u)) * viewW;
        const py = (by + flutterWave * 0.012 * (0.3 + u)) * viewH;

        const scale =
          bat.startScale + (bat.endScale - bat.startScale) * Math.pow(t, 0.92);
        const sprite = sprites[bat.spriteIdx % spriteCount];
        const normScale = scale * sprite.baseNormScale;

        // Wing flap oscillator (7-13 Hz)
        const theta = bat.flapPhase + timeSec * bat.flapFreqHz * Math.PI * 2;
        const flapSin = 0.5 + 0.5 * Math.sin(theta);
        const sy = normScale * (0.55 + 0.45 * flapSin);
        const sx = normScale * bat.flipX * (1 - 0.07 * flapSin);
        const skewX = Math.cos(theta) * 0.1 * bat.flipX;

        const headingRot = clamp(Math.atan2(dx * viewW, -dy * viewH), -0.78, 0.78);
        const jinkRot = jinkWave * 0.14;
        const rot = headingRot * 0.7 + bat.bankRad + jinkRot;

        const fadeIn = clamp(u / 0.12, 0, 1);
        const fadeOut = u > 0.88 ? clamp((1 - u) / 0.12, 0, 1) : 1;
        const alpha = bat.baseAlpha * fadeIn * fadeOut;

        // Ghost trails along velocity for rushing near bats
        const speedNorm = Math.hypot(dx * viewW, dy * viewH) * t;
        if (bat.lane === 2 && speedNorm > 90 && u > 0.2) {
          const vxNorm = (dx * viewW) / Math.max(1, Math.hypot(dx * viewW, dy * viewH));
          const vyNorm = (dy * viewH) / Math.max(1, Math.hypot(dx * viewW, dy * viewH));
          const ghostDist = clamp(scale * 11, 14, 72);
          drawSpriteCentered(
            sprite.blur,
            px - vxNorm * ghostDist * 1.7,
            py - vyNorm * ghostDist * 1.7,
            sx * 0.94,
            sy * 0.94,
            skewX,
            rot,
            alpha * 0.13
          );
          drawSpriteCentered(
            sprite.blur,
            px - vxNorm * ghostDist * 0.85,
            py - vyNorm * ghostDist * 0.85,
            sx * 0.97,
            sy * 0.97,
            skewX,
            rot,
            alpha * 0.24
          );
        }

        // Blood-moon red backlight rim underneath mid & near bats
        if (bat.lane >= 1) {
          drawSpriteCentered(
            sprite.rim,
            px,
            py,
            sx,
            sy,
            skewX,
            rot,
            bat.rimAlpha * fadeIn * fadeOut
          );
        }

        const primaryBmp =
          bat.lane === 0 || (bat.lane === 2 && speedNorm > 220)
            ? sprite.blur
            : sprite.main;
        drawSpriteCentered(primaryBmp, px, py, sx, sy, skewX, rot, alpha);
      }

      if (shakeX !== 0 || shakeY !== 0) {
        ctx.restore();
      }
    };

    const drawAmbientSwarm = (dt: number, timeSec: number) => {
      const spriteCount = sprites.length;
      if (spriteCount === 0) return;

      const spanW = viewW + 320;
      for (let i = 0; i < ambientBats.length; i++) {
        const ab = ambientBats[i];
        ab.xNorm += (ab.dir * ab.speedPxSec * dt) / spanW;
        if (ab.xNorm > 1) ab.xNorm -= 1;
        if (ab.xNorm < 0) ab.xNorm += 1;

        const px = -160 + ab.xNorm * spanW;
        const py =
          ab.startYNorm * viewH +
          Math.sin(timeSec * ab.waveFreq + ab.phase) * ab.waveAmpPx;

        const sprite = sprites[ab.spriteIdx % spriteCount];
        const normScale = ab.scale * sprite.baseNormScale;
        const theta = ab.phase + timeSec * ab.flapFreqHz * Math.PI * 2;
        const flapSin = 0.5 + 0.5 * Math.sin(theta);
        const sy = normScale * (0.58 + 0.42 * flapSin);
        const sx = normScale * ab.dir * (1 - 0.06 * flapSin);
        const skewX = Math.cos(theta) * 0.08 * ab.dir;
        const slopeTilt =
          (Math.cos(timeSec * ab.waveFreq + ab.phase) * ab.waveAmpPx * ab.waveFreq) /
          Math.max(40, ab.speedPxSec);

        if (ab.lane === 1) {
          drawSpriteCentered(
            sprite.rim,
            px,
            py,
            sx,
            sy,
            skewX,
            slopeTilt * 0.25,
            ab.alpha * 0.4
          );
        }
        drawSpriteCentered(
          ab.lane === 0 ? sprite.blur : sprite.main,
          px,
          py,
          sx,
          sy,
          skewX,
          slopeTilt * 0.25,
          ab.alpha
        );
      }

      // Rare foreground swoop every 12-20 seconds that flickers timeline glow
      if (!nearPass.active && timeSec >= nearPass.nextTriggerTime) {
        nearPass.active = true;
        nearPass.progress = 0;
        nearPass.flickerFired = false;
        nearPass.dir = Math.random() < 0.5 ? 1 : -1;
        nearPass.spriteIdx = Math.floor(Math.random() * spriteCount);
        nearPass.yStartNorm = 0.25 + Math.random() * 0.5;
        nearPass.yEndNorm = 0.2 + Math.random() * 0.55;
      }

      if (nearPass.active) {
        nearPass.progress += dt / nearPass.durationSec;
        if (!nearPass.flickerFired && nearPass.progress >= 0.42) {
          nearPass.flickerFired = true;
          onNearPass?.();
        }
        if (nearPass.progress >= 1) {
          nearPass.active = false;
          nearPass.nextTriggerTime =
            timeSec +
            AMBIENT_NEAR_MIN_INTERVAL_S +
            Math.random() * (AMBIENT_NEAR_MAX_INTERVAL_S - AMBIENT_NEAR_MIN_INTERVAL_S);
        } else {
          const u = nearPass.progress;
          const xStart = nearPass.dir === 1 ? -0.18 : 1.18;
          const xEnd = nearPass.dir === 1 ? 1.18 : -0.18;
          const px = (xStart + (xEnd - xStart) * u) * viewW;
          const py =
            (nearPass.yStartNorm + (nearPass.yEndNorm - nearPass.yStartNorm) * u) *
              viewH +
            Math.sin(u * Math.PI) * -55;

          const sprite = sprites[nearPass.spriteIdx % spriteCount];
          const passScale = (2.1 + Math.sin(u * Math.PI) * 1.4) * sprite.baseNormScale;
          const theta = timeSec * 10.5 * Math.PI * 2;
          const flapSin = 0.5 + 0.5 * Math.sin(theta);
          const sy = passScale * (0.55 + 0.45 * flapSin);
          const sx = passScale * nearPass.dir * (1 - 0.07 * flapSin);

          drawSpriteCentered(sprite.rim, px, py, sx, sy, 0.08 * nearPass.dir, 0.14 * nearPass.dir, 0.42);
          drawSpriteCentered(sprite.blur, px - nearPass.dir * 38, py, sx * 0.96, sy * 0.96, 0.08 * nearPass.dir, 0.14 * nearPass.dir, 0.22);
          drawSpriteCentered(sprite.main, px, py, sx, sy, 0.08 * nearPass.dir, 0.14 * nearPass.dir, 0.95);
        }
      }
    };

    const tick = (nowMs: number) => {
      if (disposed) return;
      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTs) / 1000));
      lastTs = nowMs;
      const timeSec = nowMs / 1000;

      const state = swarmStateRef.current;
      const lerpAlpha = 1 - Math.exp(-SWARM_LERP_SPEED * dt);
      currentS += (state.targetS - currentS) * lerpAlpha;
      if (Math.abs(state.targetS - currentS) < 0.0008) {
        currentS = state.targetS;
      }

      const showTransition =
        sprites.length > 0 &&
        (state.inTransitionBand || (currentS > 0.003 && currentS < 0.997));
      const showAmbient = sprites.length > 0 && state.ambientActive && !showTransition;

      if (document.hidden || (!showTransition && !showAmbient)) {
        rafId = 0;
        blackoutEl.style.opacity = '0';
        blackoutEl.style.display = 'none';
        canvas.style.display = 'none';
        return;
      }

      if (canvas.style.display !== 'block') {
        canvas.style.display = 'block';
      }

      if (showTransition) {
        const blkAlpha = computeBlackoutAlpha(currentS);
        blackoutEl.style.display = blkAlpha > 0.004 ? 'block' : 'none';
        blackoutEl.style.opacity = blkAlpha.toFixed(3);
      } else {
        blackoutEl.style.opacity = '0';
        blackoutEl.style.display = 'none';
      }

      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      if (showTransition) {
        drawTransitionSwarm(currentS, timeSec);
      } else if (showAmbient) {
        drawAmbientSwarm(dt, timeSec);
      }

      rafId = window.requestAnimationFrame(tick);
    };

    const ensureLoopRunning = () => {
      if (disposed || rafId !== 0 || sprites.length === 0) return;
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tick);
    };

    const onSwarmWake = () => ensureLoopRunning();
    window.addEventListener('kiroween-swarm-wake', onSwarmWake);
    window.addEventListener('resize', syncCanvasSize, { passive: true });
    loadSprites();

    return () => {
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      window.removeEventListener('kiroween-swarm-wake', onSwarmWake);
      window.removeEventListener('resize', syncCanvasSize);
      sprites.forEach((s) => {
        s.main.close();
        s.blur.close();
        s.rim.close();
      });
      sprites = [];
    };
  }, [swarmStateRef, reducedMotion, onNearPass, onSpritesFailed]);

  if (reducedMotion) return null;

  return (
    <>
      <div
        ref={blackoutRef}
        className="dates-blackout"
        aria-hidden="true"
        style={{ display: 'none', opacity: 0 }}
      />
      <canvas
        ref={canvasRef}
        className="bat-swarm-canvas"
        aria-hidden="true"
        style={{ display: 'none' }}
      />
    </>
  );
}
