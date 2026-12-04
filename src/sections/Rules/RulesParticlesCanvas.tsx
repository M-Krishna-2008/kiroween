import { useEffect, useImperativeHandle, useRef, forwardRef } from 'react';
import { withBase } from '../../config/paths';

export const RULES_MAX_PARTICLES = 60;
const FLIP_BURST_DEFAULT_COUNT = 26;
const DISTANT_BAT_COUNT = 6;
const MAX_DPR = 1.5;

interface BatManifestEntry {
  readonly file: string;
  readonly w: number;
  readonly h: number;
}

interface DecodedBatSprite {
  readonly main: ImageBitmap;
  readonly normScale: number;
}

type ParticleKind = 'ember' | 'wisp' | 'bat' | 'distant-bat';

interface RuleParticle {
  kind: ParticleKind;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  alpha: number;
  maxAlpha: number;
  age: number;
  life: number;
  rot: number;
  vRot: number;
  flapHz: number;
  phase: number;
  spriteIdx: number;
  color: string;
}

export interface RulesParticlesHandle {
  emitFlipBurst: (sourceEl: HTMLElement, count?: number) => void;
  setHoverTarget: (sourceEl: HTMLElement | null) => void;
  triggerDistantBats: () => void;
}

interface RulesParticlesCanvasProps {
  sectionRef: React.RefObject<HTMLElement>;
  reducedMotion: boolean;
  maxParticles?: number;
}

export const RulesParticlesCanvas = forwardRef<
  RulesParticlesHandle,
  RulesParticlesCanvasProps
>(function RulesParticlesCanvas(
  { sectionRef, reducedMotion, maxParticles = RULES_MAX_PARTICLES },
  ref
) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<RuleParticle[]>([]);
  const hoverTargetRef = useRef<HTMLElement | null>(null);
  const hoverAccumRef = useRef(0);
  const inViewRef = useRef(false);
  const spritesRef = useRef<DecodedBatSprite[]>([]);
  const wakeRef = useRef<() => void>(() => {});
  const cappedLimit = Math.min(RULES_MAX_PARTICLES, Math.max(8, maxParticles));
  const limitRef = useRef(cappedLimit);
  useEffect(() => {
    limitRef.current = cappedLimit;
  }, [cappedLimit]);

  const pushParticle = (p: RuleParticle) => {
    const list = particlesRef.current;
    if (list.length >= limitRef.current) {
      // Evict oldest hover ember first before discarding bursts
      const emberIdx = list.findIndex((item) => item.kind === 'ember');
      if (emberIdx !== -1) list.splice(emberIdx, 1);
      else list.shift();
    }
    list.push(p);
  };

  useImperativeHandle(
    ref,
    () => ({
      emitFlipBurst(sourceEl: HTMLElement, count = FLIP_BURST_DEFAULT_COUNT) {
        if (reducedMotion || !canvasRef.current) return;
        const canvasRect = canvasRef.current.getBoundingClientRect();
        const cardRect = sourceEl.getBoundingClientRect();
        const cx = cardRect.left - canvasRect.left + cardRect.width * 0.5;
        const cy = cardRect.top - canvasRect.top + cardRect.height * 0.5;

        const targetCount = Math.min(limitRef.current, Math.max(8, count));
        for (let i = 0; i < targetCount; i++) {
          const angle = (i / targetCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
          const speed = 110 + Math.random() * 240;
          const spawnR = Math.min(cardRect.width, cardRect.height) * (0.22 + Math.random() * 0.25);

          let kind: ParticleKind = 'ember';
          if (i % 6 === 0 && spritesRef.current.length > 0) kind = 'bat';
          else if (i % 3 === 1) kind = 'wisp';

          pushParticle({
            kind,
            x: cx + Math.cos(angle) * spawnR * 0.85,
            y: cy + Math.sin(angle) * spawnR * 1.15,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 35,
            size: kind === 'wisp' ? 24 + Math.random() * 34 : kind === 'bat' ? 20 + Math.random() * 14 : 2.5 + Math.random() * 3.5,
            alpha: 0,
            maxAlpha: kind === 'wisp' ? 0.28 + Math.random() * 0.16 : kind === 'bat' ? 0.88 : 0.78 + Math.random() * 0.22,
            age: 0,
            life: kind === 'wisp' ? 0.95 + Math.random() * 0.45 : kind === 'bat' ? 0.85 + Math.random() * 0.45 : 0.75 + Math.random() * 0.55,
            rot: angle,
            vRot: (Math.random() - 0.5) * 2.4,
            flapHz: 8 + Math.random() * 5,
            phase: Math.random() * Math.PI * 2,
            spriteIdx: i,
            color: i % 2 === 0 ? '#e0182d' : '#ff8a3d',
          });
        }
        wakeRef.current();
      },

      setHoverTarget(sourceEl: HTMLElement | null) {
        hoverTargetRef.current = reducedMotion ? null : sourceEl;
        if (sourceEl && !reducedMotion) {
          wakeRef.current();
        }
      },

      triggerDistantBats() {
        if (reducedMotion || !canvasRef.current || spritesRef.current.length === 0) return;
        const w = canvasRef.current.clientWidth || window.innerWidth;
        const h = canvasRef.current.clientHeight || window.innerHeight;
        for (let i = 0; i < DISTANT_BAT_COUNT; i++) {
          const fromLeft = i % 2 === 0;
          pushParticle({
            kind: 'distant-bat',
            x: fromLeft ? -40 - i * 45 : w + 40 + i * 45,
            y: h * (0.09 + (i % 4) * 0.065),
            vx: (fromLeft ? 1 : -1) * (130 + Math.random() * 90),
            vy: -14 + (Math.random() - 0.5) * 18,
            size: 22 + Math.random() * 16,
            alpha: 0,
            maxAlpha: 0.42 + Math.random() * 0.24,
            age: 0,
            life: 2.6 + Math.random() * 1.2,
            rot: 0,
            vRot: 0,
            flapHz: 7 + Math.random() * 4,
            phase: Math.random() * Math.PI * 2,
            spriteIdx: i + 3,
            color: '#12090d',
          });
        }
        wakeRef.current();
      },
    }),
    [reducedMotion]
  );

  useEffect(() => {
    const canvas = canvasRef.current;
    const section = sectionRef.current;
    if (!canvas || !section || reducedMotion) return;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d', { alpha: true });
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    let disposed = false;
    let rafId = 0;
    let lastTs = performance.now();
    let dpr = 1;
    let viewW = 0;
    let viewH = 0;

    const syncSize = () => {
      const rect = section.getBoundingClientRect();
      dpr = Math.min(window.devicePixelRatio || 1, MAX_DPR);
      viewW = Math.max(1, Math.round(rect.width));
      viewH = Math.max(1, Math.round(rect.height));
      canvas.width = Math.max(1, Math.round(viewW * dpr));
      canvas.height = Math.max(1, Math.round(viewH * dpr));
    };
    syncSize();

    const loadSprites = async () => {
      try {
        const res = await fetch(withBase('/img/bats/manifest.json'));
        if (!res.ok || disposed) return;
        const manifest = (await res.json()) as BatManifestEntry[];
        const pick = manifest.slice(0, 8);
        const decoded: DecodedBatSprite[] = [];
        for (const item of pick) {
          if (disposed) break;
          const imgRes = await fetch(withBase(`/img/bats/${item.file}`));
          if (!imgRes.ok) continue;
          const main = await createImageBitmap(await imgRes.blob());
          const maxSide = Math.max(main.width, main.height, 1);
          decoded.push({ main, normScale: 1 / maxSide });
        }
        if (disposed) {
          decoded.forEach((s) => s.main.close());
          return;
        }
        spritesRef.current = decoded;
      } catch {
        // Optional distant/flip bat sprites: fail silently to embers & wisps
      }
    };
    loadSprites();

    const drawFrame = (nowMs: number) => {
      if (disposed || !ctx) {
        rafId = 0;
        return;
      }

      if (!inViewRef.current || document.hidden) {
        rafId = 0;
        return;
      }

      const dt = Math.min(0.05, Math.max(0.001, (nowMs - lastTs) / 1000));
      lastTs = nowMs;

      // Subtle rising base embers when pointer hovers a coffin card
      const hoverEl = hoverTargetRef.current;
      if (hoverEl) {
        hoverAccumRef.current += dt;
        if (hoverAccumRef.current >= 0.09) {
          hoverAccumRef.current = 0;
          const cRect = canvas.getBoundingClientRect();
          const bRect = hoverEl.getBoundingClientRect();
          const baseX = bRect.left - cRect.left + bRect.width * (0.2 + Math.random() * 0.6);
          const baseY = bRect.bottom - cRect.top - 12;
          pushParticle({
            kind: 'ember',
            x: baseX,
            y: baseY,
            vx: (Math.random() - 0.5) * 32,
            vy: -(48 + Math.random() * 64),
            size: 2 + Math.random() * 2.5,
            alpha: 0,
            maxAlpha: 0.62 + Math.random() * 0.25,
            age: 0,
            life: 0.9 + Math.random() * 0.5,
            rot: 0,
            vRot: 0,
            flapHz: 0,
            phase: Math.random() * Math.PI * 2,
            spriteIdx: 0,
            color: Math.random() < 0.65 ? '#e0182d' : '#ff7b3b',
          });
        }
      }

      const list = particlesRef.current;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, viewW, viewH);

      for (let i = list.length - 1; i >= 0; i--) {
        const p = list[i];
        p.age += dt;
        if (p.age >= p.life) {
          list.splice(i, 1);
          continue;
        }

        const t = p.age / p.life;
        const fade = t < 0.16 ? t / 0.16 : 1 - (t - 0.16) / 0.84;
        p.alpha = p.maxAlpha * Math.max(0, Math.min(1, fade));

        if (p.kind === 'ember') {
          p.vx *= 0.985;
          p.vy -= 18 * dt;
        } else if (p.kind === 'wisp') {
          p.vx *= 0.96;
          p.vy *= 0.96;
          p.size += 18 * dt;
        } else if (p.kind === 'bat') {
          p.vy -= 22 * dt;
        }

        p.x += p.vx * dt;
        p.y += p.vy * dt;
        p.rot += p.vRot * dt;

        if (p.kind === 'ember') {
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.fillStyle = p.color;
          ctx.shadowColor = p.color;
          ctx.shadowBlur = 10;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (p.kind === 'wisp') {
          ctx.save();
          ctx.globalAlpha = p.alpha;
          const grad = ctx.createRadialGradient(p.x, p.y, 1, p.x, p.y, p.size);
          grad.addColorStop(0, 'rgba(239, 228, 230, 0.35)');
          grad.addColorStop(0.45, 'rgba(194, 163, 167, 0.16)');
          grad.addColorStop(1, 'rgba(194, 163, 167, 0)');
          ctx.fillStyle = grad;
          ctx.beginPath();
          ctx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
          ctx.fill();
          ctx.restore();
        } else if (spritesRef.current.length > 0) {
          const sp = spritesRef.current[p.spriteIdx % spritesRef.current.length];
          const flap = Math.sin((nowMs / 1000) * p.flapHz * Math.PI * 2 + p.phase);
          const scaleX = p.size * sp.normScale * (p.vx >= 0 ? 1 : -1) * (0.78 + 0.24 * Math.abs(flap));
          const scaleY = p.size * sp.normScale * (0.68 + 0.34 * flap);
          ctx.save();
          ctx.globalAlpha = p.alpha;
          ctx.translate(p.x, p.y);
          ctx.rotate(p.rot * 0.2);
          ctx.scale(scaleX, scaleY);
          ctx.drawImage(sp.main, -sp.main.width * 0.5, -sp.main.height * 0.5);
          ctx.restore();
        }
      }

      if (list.length > 0 || hoverTargetRef.current) {
        rafId = window.requestAnimationFrame(drawFrame);
      } else {
        rafId = 0;
      }
    };

    const ensureRunning = () => {
      if (disposed || rafId !== 0 || !inViewRef.current || document.hidden) return;
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(drawFrame);
    };
    wakeRef.current = ensureRunning;

    const io =
      typeof IntersectionObserver !== 'undefined'
        ? new IntersectionObserver(
            (entries) => {
              const visible = entries.some((entry) => entry.isIntersecting);
              inViewRef.current = visible;
              if (visible && (particlesRef.current.length > 0 || hoverTargetRef.current)) {
                ensureRunning();
              } else if (!visible && rafId !== 0) {
                window.cancelAnimationFrame(rafId);
                rafId = 0;
              }
            },
            { threshold: 0.01 }
          )
        : null;
    io?.observe(section);

    const onVisibility = () => {
      if (!document.hidden && inViewRef.current && (particlesRef.current.length > 0 || hoverTargetRef.current)) {
        ensureRunning();
      }
    };

    window.addEventListener('resize', syncSize, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      wakeRef.current = () => {};
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      io?.disconnect();
      window.removeEventListener('resize', syncSize);
      document.removeEventListener('visibilitychange', onVisibility);
      spritesRef.current.forEach((s) => s.main.close());
      spritesRef.current = [];
      particlesRef.current = [];
    };
  }, [sectionRef, reducedMotion]);

  if (reducedMotion) return null;

  return (
    <canvas
      ref={canvasRef}
      className="rules-particles-canvas"
      aria-hidden="true"
    />
  );
});
