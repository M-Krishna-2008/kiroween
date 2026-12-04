import { useCallback, useEffect, useRef, useState } from 'react';
import { withBase } from '../../config/paths';
import { EVENT, type FooterSkinMeta } from '../../content/event';
import arcadeAtlasJson from '../../content/arcadeSprites.json';
import {
  applyPlayerDeathLives,
  CHERRY_BONUS_POINTS,
  computeFrightenedGhostScore,
  computeGhostLevelSpeedMult,
} from './arcadeLogic';
import {
  CHERRY_SPAWN,
  GHOST_EXIT_TILE,
  GHOST_HOUSE_SPAWNS,
  isWalkableForGhost,
  isWalkableForPlayer,
  MAZE_COLS,
  MAZE_ROWS,
  PLAYER_SPAWN,
  RAW_MAZE_TEMPLATE,
  verifyMazeReachability,
  WRAP_TUNNEL_ROW,
} from './arcadeMaze';

// ============================================================================
// Named Arcade Gameplay & Timing Constants
// ============================================================================
const FIXED_STEP_S = 1 / 60;
const CHOMP_TOGGLE_MS = 120;
const GHOST_BOB_TOGGLE_MS = 140;
const GLITCH_INTERVAL_S = 12;
const GLITCH_DURATION_MS = 280;
const READY_BEAT_S = 1.05;
const DEATH_ANIM_S = 0.9;
const LEVEL_CLEAR_ANIM_S = 1.15;
const CHERRY_DURATION_S = 9.0;
const GHOST_RESPAWN_HOUSE_S = 3.0;
const SCATTER_DURATION_S = 6.5;
const CHASE_DURATION_S = 18.0;
const FRIGHTENED_BLINK_LAST_S = 2.0;
const PLAYER_TILES_PER_SEC = 5.6;
const GHOST_BASE_TILES_PER_SEC = 4.65;
const MAX_LEVELS = 5;
const CANVAS_CSS_W = 399; // 19 cols * 21px integer cell
const CANVAS_CSS_H = 357; // 17 rows * 21px integer cell (crisp aspect)
const CELL_PX = 21;

const STORAGE_SKIN_KEY = 'kiroween_arcade_skin_v1';
const STORAGE_HI_KEY = 'kiroween_arcade_hi_v1';

type SkinId = FooterSkinMeta['id'];
type Dir = 0 | 1 | 2 | 3 | 4; // 0: none, 1: right, 2: down, 3: left, 4: up
type GamePhase =
  | 'ATTRACT'
  | 'READY'
  | 'PLAYING'
  | 'PAUSED'
  | 'DYING'
  | 'LEVEL_UP'
  | 'GAME_OVER'
  | 'SURVIVED';

const DIR_DX: readonly number[] = [0, 1, 0, -1, 0];
const DIR_DY: readonly number[] = [0, 0, 1, 0, -1];
const OPPOSITE_DIR: readonly Dir[] = [0, 3, 4, 1, 2];

interface SpriteMetaEntry {
  readonly x: number;
  readonly y: number;
  readonly w: number;
  readonly h: number;
}

const SPRITE_ATLAS = arcadeAtlasJson.sprites as Record<string, SpriteMetaEntry>;

function getSpriteMeta(name: string): SpriteMetaEntry {
  return SPRITE_ATLAS[name] ?? { x: 0, y: 0, w: 64, h: 64 };
}

function spriteCssBackgroundStyle(name: string): React.CSSProperties {
  const m = getSpriteMeta(name);
  const colPct = (m.x / Math.max(1, arcadeAtlasJson.width - m.w)) * 100;
  const rowPct = (m.y / Math.max(1, arcadeAtlasJson.height - m.h)) * 100;
  return {
    backgroundImage: `url('${withBase(arcadeAtlasJson.atlas)}')`,
    backgroundSize: `${arcadeAtlasJson.cols * 100}% ${arcadeAtlasJson.rows * 100}%`,
    backgroundPosition: `${colPct.toFixed(2)}% ${rowPct.toFixed(2)}%`,
  };
}

interface GhostEntity {
  spriteName: 'ghost-orange' | 'ghost-purple' | 'ghost-frank';
  role: 'chaser' | 'ambush' | 'wander';
  spawnIdx: number;
  x: number;
  y: number;
  dir: Dir;
  mode: 'house' | 'active' | 'frightened' | 'eaten';
  houseTimerS: number;
}

interface DustDot {
  active: boolean;
  x: number;
  y: number;
  life: number;
  maxLife: number;
}

interface PixelBurst {
  active: boolean;
  x: number;
  y: number;
  vx: number;
  vy: number;
  size: number;
  life: number;
  maxLife: number;
  color: string;
}

interface ScorePopup {
  active: boolean;
  x: number;
  y: number;
  text: string;
  life: number;
  maxLife: number;
  color: string;
}

interface ArcadeCabinetProps {
  inView: boolean;
  bootReady: boolean;
  reducedMotion: boolean;
  ghostSpeedMult: number;
  frightenedTimeS: number;
  shellRef?: React.RefObject<HTMLDivElement>;
  screenStageRef?: React.RefObject<HTMLDivElement>;
  crtLineRef?: React.RefObject<HTMLDivElement>;
  marqueeRef?: React.RefObject<HTMLDivElement>;
  onMounted?: () => void;
}

const TILE_EMPTY = 0;
const TILE_WALL = 1;
const TILE_PELLET = 2;
const TILE_POTION = 3;
const TILE_DOOR = 4;
const TILE_HOUSE = 5;

function parseTileCode(ch: string): number {
  if (ch === '#') return TILE_WALL;
  if (ch === '.') return TILE_PELLET;
  if (ch === 'o') return TILE_POTION;
  if (ch === 'D') return TILE_DOOR;
  if (ch === 'H') return TILE_HOUSE;
  return TILE_EMPTY;
}

function tileCodeToWalkChar(code: number): string {
  if (code === TILE_WALL) return '#';
  if (code === TILE_DOOR) return 'D';
  if (code === TILE_HOUSE) return 'H';
  return ' ';
}

function readStoredSkin(): SkinId {
  try {
    const val = window.localStorage.getItem(STORAGE_SKIN_KEY);
    if (
      val === 'pac-orange' ||
      val === 'pac-bone' ||
      val === 'pac-witch' ||
      val === 'pac-pumpkin'
    ) {
      return val;
    }
  } catch {
    // storage disabled
  }
  return 'pac-orange';
}

function readStoredHighScore(): number {
  try {
    const raw = Number(window.localStorage.getItem(STORAGE_HI_KEY));
    if (Number.isFinite(raw) && raw > 0) return Math.floor(raw);
  } catch {
    // storage disabled
  }
  return 0;
}

export function ArcadeCabinet({
  inView,
  bootReady,
  reducedMotion,
  ghostSpeedMult,
  frightenedTimeS,
  shellRef,
  screenStageRef,
  crtLineRef,
  marqueeRef,
  onMounted,
}: ArcadeCabinetProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const atlasImgRef = useRef<HTMLImageElement | null>(null);
  const spiderDropTimerRef = useRef<number | null>(null);
  const shakeTimerRef = useRef<number | null>(null);

  const [skin, setSkin] = useState<SkinId>(() => readStoredSkin());
  const skinRef = useRef<SkinId>(skin);

  const [hudScore, setHudScore] = useState(0);
  const [hudHiScore, setHudHiScore] = useState(() => readStoredHighScore());
  const [hudLives, setHudLives] = useState(3);
  const [hudLevel, setHudLevel] = useState(1);
  const [phaseUi, setPhaseUi] = useState<GamePhase>('ATTRACT');
  const [isArmed, setIsArmed] = useState(false);
  const [screenShake, setScreenShake] = useState(false);
  const [chromaticGlitch, setChromaticGlitch] = useState(false);
  const [spiderDropActive, setSpiderDropActive] = useState(false);

  const propsRef = useRef({
    inView,
    bootReady,
    reducedMotion,
    ghostSpeedMult,
    frightenedTimeS,
  });

  useEffect(() => {
    skinRef.current = skin;
  }, [skin]);

  useEffect(() => {
    propsRef.current = {
      inView,
      bootReady,
      reducedMotion,
      ghostSpeedMult,
      frightenedTimeS,
    };
  }, [inView, bootReady, reducedMotion, ghostSpeedMult, frightenedTimeS]);

  useEffect(() => {
    onMounted?.();
  }, [onMounted]);

  // Pre-verify BFS maze integrity cleanly during development
  useEffect(() => {
    const isDev = (import.meta as unknown as { env?: { DEV?: boolean } }).env?.DEV;
    if (isDev) {
      verifyMazeReachability();
    }
  }, []);

  // Preload & decode arcade sprite atlas once
  useEffect(() => {
    const img = new Image();
    img.src = withBase(arcadeAtlasJson.atlas);
    img.decode?.().catch(() => {});
    atlasImgRef.current = img;
    return () => {
      atlasImgRef.current = null;
    };
  }, []);

  // Subtle periodic chromatic glitch on screen overlay (~12s)
  useEffect(() => {
    if (!inView || !bootReady || reducedMotion) return;
    let glitchTimeout: number | null = null;
    const interval = window.setInterval(() => {
      if (document.hidden) return;
      setChromaticGlitch(true);
      if (glitchTimeout !== null) window.clearTimeout(glitchTimeout);
      glitchTimeout = window.setTimeout(() => {
        setChromaticGlitch(false);
        glitchTimeout = null;
      }, GLITCH_DURATION_MS);
    }, GLITCH_INTERVAL_S * 1000);

    return () => {
      window.clearInterval(interval);
      if (glitchTimeout !== null) window.clearTimeout(glitchTimeout);
    };
  }, [inView, bootReady, reducedMotion]);

  const handleSelectSkin = useCallback((nextSkin: SkinId) => {
    setSkin(nextSkin);
    skinRef.current = nextSkin;
    try {
      window.localStorage.setItem(STORAGE_SKIN_KEY, nextSkin);
    } catch {
      // ignore storage quota
    }
  }, []);

  // Mutable game engine state ref (zero per-frame heap churn)
  const gameRef = useRef<{
    grid: Uint8Array;
    phase: GamePhase;
    score: number;
    hiScore: number;
    lives: number;
    level: number;
    totalPellets: number;
    pelletsLeft: number;
    cherry1Done: boolean;
    cherry2Done: boolean;
    cherryTimerS: number;
    phaseTimerS: number;
    frightTimerS: number;
    eatStreak: number;
    modeCycleS: number;
    animClockMs: number;
    px: number;
    py: number;
    pDir: Dir;
    pNextDir: Dir;
    ghosts: [GhostEntity, GhostEntity, GhostEntity];
    dust: DustDot[];
    dustIdx: number;
    dustCooldown: number;
    bursts: PixelBurst[];
    popups: ScorePopup[];
    touchStartX: number;
    touchStartY: number;
    wake: () => void;
    actionStartPause: () => void;
    queueDir: (d: Dir) => void;
  } | null>(null);

  // Main 60Hz Fixed-Timestep Engine + Pixel-Crisp Canvas Renderer
  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    if (!gameRef.current) {
      const grid = new Uint8Array(MAZE_COLS * MAZE_ROWS);
      let totalPellets = 0;
      for (let r = 0; r < MAZE_ROWS; r++) {
        for (let c = 0; c < MAZE_COLS; c++) {
          const code = parseTileCode(RAW_MAZE_TEMPLATE[r][c]);
          grid[r * MAZE_COLS + c] = code;
          if (code === TILE_PELLET || code === TILE_POTION) totalPellets++;
        }
      }

      gameRef.current = {
        grid,
        phase: 'ATTRACT',
        score: 0,
        hiScore: readStoredHighScore(),
        lives: 3,
        level: 1,
        totalPellets,
        pelletsLeft: totalPellets,
        cherry1Done: false,
        cherry2Done: false,
        cherryTimerS: 0,
        phaseTimerS: 0,
        frightTimerS: 0,
        eatStreak: 0,
        modeCycleS: 0,
        animClockMs: 0,
        px: PLAYER_SPAWN.col,
        py: PLAYER_SPAWN.row,
        pDir: 3,
        pNextDir: 3,
        ghosts: [
          {
            spriteName: 'ghost-orange',
            role: 'chaser',
            spawnIdx: 0,
            x: GHOST_HOUSE_SPAWNS[0].col,
            y: GHOST_HOUSE_SPAWNS[0].row,
            dir: 4,
            mode: 'house',
            houseTimerS: 0.4,
          },
          {
            spriteName: 'ghost-purple',
            role: 'ambush',
            spawnIdx: 1,
            x: GHOST_HOUSE_SPAWNS[1].col,
            y: GHOST_HOUSE_SPAWNS[1].row,
            dir: 4,
            mode: 'house',
            houseTimerS: 1.6,
          },
          {
            spriteName: 'ghost-frank',
            role: 'wander',
            spawnIdx: 2,
            x: GHOST_HOUSE_SPAWNS[2].col,
            y: GHOST_HOUSE_SPAWNS[2].row,
            dir: 4,
            mode: 'house',
            houseTimerS: 2.8,
          },
        ],
        dust: Array.from({ length: 16 }, () => ({
          active: false,
          x: 0,
          y: 0,
          life: 0,
          maxLife: 0.28,
        })),
        dustIdx: 0,
        dustCooldown: 0,
        bursts: Array.from({ length: 48 }, () => ({
          active: false,
          x: 0,
          y: 0,
          vx: 0,
          vy: 0,
          size: 3,
          life: 0,
          maxLife: 0.6,
          color: '#e0182d',
        })),
        popups: Array.from({ length: 8 }, () => ({
          active: false,
          x: 0,
          y: 0,
          text: '',
          life: 0,
          maxLife: 0.9,
          color: '#efe4e6',
        })),
        touchStartX: 0,
        touchStartY: 0,
        wake: () => {},
        actionStartPause: () => {},
        queueDir: () => {},
      };
    }

    const g = gameRef.current;

    let ctx: CanvasRenderingContext2D | null = null;
    try {
      ctx = canvas.getContext('2d', { alpha: false });
    } catch {
      ctx = null;
    }
    if (!ctx) return;

    let disposed = false;
    let rafId = 0;
    let accumS = 0;
    let lastTs = performance.now();

    const syncCanvasDpr = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = Math.round(CANVAS_CSS_W * dpr);
      canvas.height = Math.round(CANVAS_CSS_H * dpr);
      if (ctx) {
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        ctx.imageSmoothingEnabled = false;
      }
    };
    syncCanvasDpr();

    const syncHud = () => {
      setHudScore(g.score);
      setHudHiScore(g.hiScore);
      setHudLives(g.lives);
      setHudLevel(g.level);
      setPhaseUi(g.phase);
    };

    const addScore = (pts: number) => {
      g.score += pts;
      if (g.score > g.hiScore) {
        g.hiScore = g.score;
        try {
          window.localStorage.setItem(STORAGE_HI_KEY, String(g.hiScore));
        } catch {
          // ignore storage fail
        }
      }
      setHudScore(g.score);
      setHudHiScore(g.hiScore);
    };

    const spawnPopup = (gx: number, gy: number, text: string, color: string) => {
      for (let i = 0; i < g.popups.length; i++) {
        const p = g.popups[i];
        if (!p.active) {
          p.active = true;
          p.x = (gx + 0.5) * CELL_PX;
          p.y = (gy + 0.35) * CELL_PX;
          p.text = text;
          p.life = 0;
          p.maxLife = 0.85;
          p.color = color;
          return;
        }
      }
    };

    const spawnBurst = (cx: number, cy: number, confetti: boolean) => {
      const colors = confetti
        ? ['#e0182d', '#ff9b42', '#7be86d', '#efe4e6']
        : ['#e0182d', '#ff6d3b', '#efe4e6'];
      for (let i = 0; i < g.bursts.length; i++) {
        const b = g.bursts[i];
        const a = (i / g.bursts.length) * Math.PI * 2 + Math.random() * 0.3;
        const spd = (confetti ? 65 : 42) + Math.random() * 95;
        b.active = true;
        b.x = cx;
        b.y = cy;
        b.vx = Math.cos(a) * spd;
        b.vy = Math.sin(a) * spd;
        b.size = confetti ? 3 + (i % 3) : 2 + (i % 2);
        b.life = 0;
        b.maxLife = confetti ? 0.95 : 0.75;
        b.color = colors[i % colors.length];
      }
    };

    const triggerSpiderDrop = () => {
      setSpiderDropActive(false);
      window.requestAnimationFrame(() => setSpiderDropActive(true));
      if (spiderDropTimerRef.current !== null) window.clearTimeout(spiderDropTimerRef.current);
      spiderDropTimerRef.current = window.setTimeout(() => {
        setSpiderDropActive(false);
        spiderDropTimerRef.current = null;
      }, 1450);
    };

    const refillGrid = () => {
      let pellets = 0;
      for (let r = 0; r < MAZE_ROWS; r++) {
        for (let c = 0; c < MAZE_COLS; c++) {
          const code = parseTileCode(RAW_MAZE_TEMPLATE[r][c]);
          g.grid[r * MAZE_COLS + c] = code;
          if (code === TILE_PELLET || code === TILE_POTION) pellets++;
        }
      }
      g.totalPellets = pellets;
      g.pelletsLeft = pellets;
      g.cherry1Done = false;
      g.cherry2Done = false;
      g.cherryTimerS = 0;
    };

    const resetActorPositions = () => {
      g.px = PLAYER_SPAWN.col;
      g.py = PLAYER_SPAWN.row;
      g.pDir = 3;
      g.pNextDir = 3;
      g.frightTimerS = 0;
      g.eatStreak = 0;
      g.modeCycleS = 0;
      g.ghosts.forEach((gh, idx) => {
        const sp = GHOST_HOUSE_SPAWNS[idx];
        gh.x = sp.col;
        gh.y = sp.row;
        gh.dir = 4;
        gh.mode = 'house';
        gh.houseTimerS = 0.5 + idx * 1.1;
      });
    };

    const startNewGame = () => {
      g.score = 0;
      g.lives = 3;
      g.level = 1;
      refillGrid();
      resetActorPositions();
      g.phase = 'READY';
      g.phaseTimerS = READY_BEAT_S;
      syncHud();
      g.wake();
    };

    g.actionStartPause = () => {
      if (
        g.phase === 'ATTRACT' ||
        g.phase === 'GAME_OVER' ||
        g.phase === 'SURVIVED'
      ) {
        startNewGame();
      } else if (g.phase === 'PLAYING') {
        g.phase = 'PAUSED';
        syncHud();
      } else if (g.phase === 'PAUSED') {
        g.phase = 'PLAYING';
        syncHud();
        g.wake();
      }
    };

    g.queueDir = (d: Dir) => {
      g.pNextDir = d;
      if (g.phase === 'ATTRACT') {
        startNewGame();
      } else if (g.phase === 'PAUSED') {
        g.phase = 'PLAYING';
        syncHud();
      }
    };

    const canStepPlayer = (col: number, row: number, dir: Dir): boolean => {
      if (dir === 0) return false;
      const nc = col + DIR_DX[dir];
      const nr = row + DIR_DY[dir];
      if (nr < 0 || nr >= MAZE_ROWS) return false;
      if (nc < 0 || nc >= MAZE_COLS) return row === WRAP_TUNNEL_ROW;
      return isWalkableForPlayer(tileCodeToWalkChar(g.grid[nr * MAZE_COLS + nc]));
    };

    const canStepGhost = (col: number, row: number, dir: Dir, gh: GhostEntity): boolean => {
      if (dir === 0) return false;
      const nc = col + DIR_DX[dir];
      const nr = row + DIR_DY[dir];
      if (nr < 0 || nr >= MAZE_ROWS) return false;
      if (nc < 0 || nc >= MAZE_COLS) return row === WRAP_TUNNEL_ROW;
      const allowHouse = gh.mode === 'house' || gh.mode === 'eaten';
      return isWalkableForGhost(tileCodeToWalkChar(g.grid[nr * MAZE_COLS + nc]), allowHouse);
    };

    const chooseGhostDir = (gh: GhostEntity, c: number, r: number): Dir => {
      const opp = OPPOSITE_DIR[gh.dir];
      const validDirs: Dir[] = [];
      for (let d = 1 as Dir; d <= 4; d = (d + 1) as Dir) {
        if (d === opp) continue;
        if (canStepGhost(c, r, d, gh)) validDirs.push(d);
      }
      if (validDirs.length === 0 && opp !== 0 && canStepGhost(c, r, opp, gh)) {
        validDirs.push(opp);
      }
      if (validDirs.length === 0) return gh.dir;
      if (validDirs.length === 1) return validDirs[0];

      // Determine target tile based on house exit, frightened flee, scatter, or chase AI
      let tx = Math.round(g.px);
      let ty = Math.round(g.py);

      if (gh.mode === 'house') {
        tx = GHOST_EXIT_TILE.col;
        ty = GHOST_EXIT_TILE.row;
      } else if (gh.mode === 'frightened') {
        return validDirs[(Math.random() * validDirs.length) | 0];
      } else {
        const cycle = g.modeCycleS % (SCATTER_DURATION_S + CHASE_DURATION_S);
        const isScatter = cycle < SCATTER_DURATION_S;
        if (isScatter) {
          tx = gh.role === 'chaser' ? 17 : gh.role === 'ambush' ? 1 : 17;
          ty = gh.role === 'wander' ? 15 : 1;
        } else if (gh.role === 'ambush') {
          tx = Math.max(1, Math.min(MAZE_COLS - 2, Math.round(g.px) + DIR_DX[g.pDir] * 3));
          ty = Math.max(1, Math.min(MAZE_ROWS - 2, Math.round(g.py) + DIR_DY[g.pDir] * 3));
        } else if (gh.role === 'wander') {
          return validDirs[(Math.random() * validDirs.length) | 0];
        }
      }

      let bestDir = validDirs[0];
      let bestDist = Infinity;
      for (let i = 0; i < validDirs.length; i++) {
        const d = validDirs[i];
        const nx = c + DIR_DX[d];
        const ny = r + DIR_DY[d];
        const dist = (nx - tx) * (nx - tx) + (ny - ty) * (ny - ty);
        if (dist < bestDist) {
          bestDist = dist;
          bestDir = d;
        }
      }
      return bestDir;
    };

    const stepSimulation = (dt: number) => {
      g.animClockMs += dt * 1000;

      // Update floating popups, dust & pixel bursts across all visible states
      for (let i = 0; i < g.dust.length; i++) {
        const d = g.dust[i];
        if (d.active) {
          d.life += dt;
          if (d.life >= d.maxLife) d.active = false;
        }
      }
      for (let i = 0; i < g.popups.length; i++) {
        const p = g.popups[i];
        if (p.active) {
          p.life += dt;
          p.y -= 22 * dt;
          if (p.life >= p.maxLife) p.active = false;
        }
      }
      for (let i = 0; i < g.bursts.length; i++) {
        const b = g.bursts[i];
        if (b.active) {
          b.life += dt;
          b.x += b.vx * dt;
          b.y += b.vy * dt;
          b.vx *= 0.96;
          b.vy *= 0.96;
          if (b.life >= b.maxLife) b.active = false;
        }
      }

      if (g.phase === 'READY') {
        g.phaseTimerS -= dt;
        if (g.phaseTimerS <= 0) {
          g.phase = 'PLAYING';
          syncHud();
        }
        return;
      }

      if (g.phase === 'DYING') {
        g.phaseTimerS -= dt;
        if (g.phaseTimerS <= 0) {
          const outcome = applyPlayerDeathLives(g.lives);
          g.lives = outcome.nextLives;
          if (outcome.isGameOver) {
            g.phase = 'GAME_OVER';
          } else {
            resetActorPositions();
            g.phase = 'READY';
            g.phaseTimerS = READY_BEAT_S;
          }
          syncHud();
        }
        return;
      }

      if (g.phase === 'LEVEL_UP') {
        g.phaseTimerS -= dt;
        if (g.phaseTimerS <= 0) {
          if (g.level >= MAX_LEVELS) {
            g.phase = 'SURVIVED';
          } else {
            g.level += 1;
            refillGrid();
            resetActorPositions();
            g.phase = 'READY';
            g.phaseTimerS = READY_BEAT_S;
          }
          syncHud();
        }
        return;
      }

      const isPlaying = g.phase === 'PLAYING';
      const isAttractDemo = g.phase === 'ATTRACT';
      if (!isPlaying && !isAttractDemo) return;

      if (isPlaying) {
        g.modeCycleS += dt;
        if (g.frightTimerS > 0) {
          g.frightTimerS = Math.max(0, g.frightTimerS - dt);
          if (g.frightTimerS === 0) {
            g.eatStreak = 0;
            for (const gh of g.ghosts) {
              if (gh.mode === 'frightened') gh.mode = 'active';
            }
          }
        }
        if (g.cherryTimerS > 0) {
          g.cherryTimerS = Math.max(0, g.cherryTimerS - dt);
        }

        // 1) Move Player smoothly across tile grid with buffered turning
        const pStep = PLAYER_TILES_PER_SEC * dt;
        const curCol = Math.max(0, Math.min(MAZE_COLS - 1, Math.round(g.px)));
        const curRow = Math.max(0, Math.min(MAZE_ROWS - 1, Math.round(g.py)));
        const distToCenter = Math.hypot(g.px - curCol, g.py - curRow);

        if (g.pNextDir !== 0 && g.pNextDir !== g.pDir) {
          if (g.pNextDir === OPPOSITE_DIR[g.pDir]) {
            g.pDir = g.pNextDir;
          } else if (distToCenter <= pStep + 0.14 && canStepPlayer(curCol, curRow, g.pNextDir)) {
            g.px = curCol;
            g.py = curRow;
            g.pDir = g.pNextDir;
          }
        }

        if (g.pDir !== 0) {
          if (distToCenter <= pStep && !canStepPlayer(curCol, curRow, g.pDir)) {
            g.px = curCol;
            g.py = curRow;
          } else {
            g.px += DIR_DX[g.pDir] * pStep;
            g.py += DIR_DY[g.pDir] * pStep;
            // Keep aligned cleanly on minor axis
            if (DIR_DX[g.pDir] !== 0) g.py += (curRow - g.py) * 0.45;
            if (DIR_DY[g.pDir] !== 0) g.px += (curCol - g.px) * 0.45;

            // Tunnel wrap cleanly across side exits
            if (g.px < -0.49) g.px = MAZE_COLS - 0.51;
            else if (g.px > MAZE_COLS - 0.51) g.px = -0.49;

            g.dustCooldown -= dt;
            if (g.dustCooldown <= 0) {
              g.dustCooldown = 0.08;
              const dDot = g.dust[g.dustIdx];
              g.dustIdx = (g.dustIdx + 1) % g.dust.length;
              dDot.active = true;
              dDot.x = (g.px + 0.5) * CELL_PX;
              dDot.y = (g.py + 0.55) * CELL_PX;
              dDot.life = 0;
              dDot.maxLife = 0.25;
            }
          }
        }

        // 2) Eat Pellet / Power Potion / Bonus Cherries
        const eatC = Math.max(0, Math.min(MAZE_COLS - 1, Math.round(g.px)));
        const eatR = Math.max(0, Math.min(MAZE_ROWS - 1, Math.round(g.py)));
        const cellIdx = eatR * MAZE_COLS + eatC;
        const cellVal = g.grid[cellIdx];
        if (cellVal === TILE_PELLET || cellVal === TILE_POTION) {
          g.grid[cellIdx] = TILE_EMPTY;
          g.pelletsLeft -= 1;

          if (cellVal === TILE_POTION) {
            addScore(50);
            const frightDur = Math.max(
              3.2,
              propsRef.current.frightenedTimeS * Math.pow(0.9, g.level - 1)
            );
            g.frightTimerS = frightDur;
            g.eatStreak = 0;
            for (const gh of g.ghosts) {
              if (gh.mode === 'active') {
                gh.mode = 'frightened';
                gh.dir = OPPOSITE_DIR[gh.dir] || gh.dir;
              }
            }
          } else {
            addScore(10);
          }

          const eatenCount = g.totalPellets - g.pelletsLeft;
          if (!g.cherry1Done && eatenCount >= Math.floor(g.totalPellets * 0.28)) {
            g.cherry1Done = true;
            g.cherryTimerS = CHERRY_DURATION_S;
          } else if (!g.cherry2Done && eatenCount >= Math.floor(g.totalPellets * 0.68)) {
            g.cherry2Done = true;
            g.cherryTimerS = CHERRY_DURATION_S;
          }

          if (g.pelletsLeft <= 0) {
            g.phase = 'LEVEL_UP';
            g.phaseTimerS = LEVEL_CLEAR_ANIM_S;
            spawnBurst(CANVAS_CSS_W * 0.5, CANVAS_CSS_H * 0.5, true);
            syncHud();
            return;
          }
        }

        if (
          g.cherryTimerS > 0 &&
          Math.hypot(g.px - CHERRY_SPAWN.col, g.py - CHERRY_SPAWN.row) < 0.65
        ) {
          g.cherryTimerS = 0;
          addScore(CHERRY_BONUS_POINTS);
          spawnPopup(CHERRY_SPAWN.col, CHERRY_SPAWN.row, `+${CHERRY_BONUS_POINTS}`, '#ff8c42');
        }
      }

      // 3) Update Ghosts (active patrol in both ATTRACT demo and PLAYING)
      const levelCapMult = computeGhostLevelSpeedMult(g.level);
      const baseSpd =
        GHOST_BASE_TILES_PER_SEC * levelCapMult * propsRef.current.ghostSpeedMult;

      for (const gh of g.ghosts) {
        if (gh.mode === 'house') {
          gh.houseTimerS -= dt;
          if (gh.houseTimerS > 0) continue;
        }

        const spd = gh.mode === 'frightened' ? baseSpd * 0.62 : baseSpd;
        const step = spd * dt;
        const startC = Math.max(0, Math.min(MAZE_COLS - 1, Math.round(gh.x)));
        const startR = Math.max(0, Math.min(MAZE_ROWS - 1, Math.round(gh.y)));

        // If starting right on a tile center facing a blocked tile, immediately pick a valid exit
        if (
          Math.abs(gh.x - startC) <= 0.02 &&
          Math.abs(gh.y - startR) <= 0.02 &&
          !canStepGhost(startC, startR, gh.dir, gh)
        ) {
          gh.x = startC;
          gh.y = startR;
          gh.dir = chooseGhostDir(gh, startC, startR);
        }

        const prevX = gh.x;
        const prevY = gh.y;
        const nextX = prevX + DIR_DX[gh.dir] * step;
        const nextY = prevY + DIR_DY[gh.dir] * step;
        const destC = Math.max(0, Math.min(MAZE_COLS - 1, Math.round(nextX)));
        const destR = Math.max(0, Math.min(MAZE_ROWS - 1, Math.round(nextY)));

        // Strictly < before and >= after (for positive) prevents re-snapping at the departed tile center
        const crossedCenter =
          (DIR_DX[gh.dir] > 0 && prevX < destC && nextX >= destC) ||
          (DIR_DX[gh.dir] < 0 && prevX > destC && nextX <= destC) ||
          (DIR_DY[gh.dir] > 0 && prevY < destR && nextY >= destR) ||
          (DIR_DY[gh.dir] < 0 && prevY > destR && nextY <= destR);

        if (crossedCenter) {
          gh.x = destC;
          gh.y = destR;
          if (gh.mode === 'house' && destC === GHOST_EXIT_TILE.col && destR === GHOST_EXIT_TILE.row) {
            gh.mode = g.frightTimerS > 0 ? 'frightened' : 'active';
          }
          gh.dir = chooseGhostDir(gh, destC, destR);
        } else {
          gh.x = nextX;
          gh.y = nextY;
          if (DIR_DX[gh.dir] !== 0) gh.y += (startR - gh.y) * 0.45;
          if (DIR_DY[gh.dir] !== 0) gh.x += (startC - gh.x) * 0.45;
        }

        if (gh.x < -0.49) gh.x = MAZE_COLS - 0.51;
        else if (gh.x > MAZE_COLS - 0.51) gh.x = -0.49;

        // Player-Ghost encounter (strictly when PLAYING)
        if (isPlaying && Math.hypot(gh.x - g.px, gh.y - g.py) < 0.64) {
          if (gh.mode === 'frightened') {
            g.eatStreak += 1;
            const pts = computeFrightenedGhostScore(g.eatStreak);
            addScore(pts);
            spawnPopup(gh.x, gh.y, `${pts}`, '#efe4e6');
            triggerSpiderDrop();
            const sp = GHOST_HOUSE_SPAWNS[gh.spawnIdx];
            gh.x = sp.col;
            gh.y = sp.row;
            gh.dir = 4;
            gh.mode = 'house';
            gh.houseTimerS = GHOST_RESPAWN_HOUSE_S;
          } else if (gh.mode === 'active') {
            g.phase = 'DYING';
            g.phaseTimerS = DEATH_ANIM_S;
            spawnBurst((g.px + 0.5) * CELL_PX, (g.py + 0.5) * CELL_PX, false);
            if (!propsRef.current.reducedMotion) {
              setScreenShake(true);
              if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
              shakeTimerRef.current = window.setTimeout(() => {
                setScreenShake(false);
                shakeTimerRef.current = null;
              }, 340);
            }
            syncHud();
            return;
          }
        }
      }
    };

    const drawAtlasSprite = (
      name: string,
      cx: number,
      cy: number,
      drawSize: number,
      rotRad = 0,
      flipX = false,
      scaleX = 1,
      scaleY = 1
    ) => {
      const atlasImg = atlasImgRef.current;
      if (!ctx || !atlasImg || !atlasImg.complete || atlasImg.naturalWidth === 0) return;
      const m = getSpriteMeta(name);
      ctx.save();
      ctx.translate(cx, cy);
      if (rotRad !== 0) ctx.rotate(rotRad);
      ctx.scale((flipX ? -1 : 1) * scaleX, scaleY);
      ctx.drawImage(
        atlasImg,
        m.x,
        m.y,
        m.w,
        m.h,
        -drawSize * 0.5,
        -drawSize * 0.5,
        drawSize,
        drawSize
      );
      ctx.restore();
    };

    const renderScene = () => {
      if (!ctx) return;

      // Clear pure deep ink playfield
      ctx.fillStyle = '#070507';
      ctx.fillRect(0, 0, CANVAS_CSS_W, CANVAS_CSS_H);

      // Draw neon --blood-glow maze walls + pellets + potions + web house door
      const pulse = 0.72 + 0.28 * Math.sin((g.animClockMs / 1000) * 4.5);
      for (let r = 0; r < MAZE_ROWS; r++) {
        for (let c = 0; c < MAZE_COLS; c++) {
          const val = g.grid[r * MAZE_COLS + c];
          const x = c * CELL_PX;
          const y = r * CELL_PX;

          if (val === TILE_WALL) {
            ctx.fillStyle = '#1d070e';
            ctx.fillRect(x + 2, y + 2, CELL_PX - 4, CELL_PX - 4);
            ctx.strokeStyle = '#e0182d';
            ctx.lineWidth = 1.5;
            ctx.strokeRect(x + 2.5, y + 2.5, CELL_PX - 5, CELL_PX - 5);
          } else if (val === TILE_DOOR) {
            drawAtlasSprite('web', x + CELL_PX * 0.5, y + CELL_PX * 0.5, CELL_PX * 1.12);
          } else if (val === TILE_PELLET) {
            ctx.fillStyle = `rgba(232, 165, 146, ${pulse.toFixed(2)})`;
            ctx.beginPath();
            ctx.arc(x + CELL_PX * 0.5, y + CELL_PX * 0.5, 2.4, 0, Math.PI * 2);
            ctx.fill();
          } else if (val === TILE_POTION) {
            ctx.save();
            ctx.shadowColor = '#7cf052';
            ctx.shadowBlur = 8;
            drawAtlasSprite('potion', x + CELL_PX * 0.5, y + CELL_PX * 0.5, CELL_PX * 0.96);
            ctx.restore();
          }
        }
      }

      // Bonus cherries
      if (g.cherryTimerS > 0) {
        drawAtlasSprite(
          'cherries',
          (CHERRY_SPAWN.col + 0.5) * CELL_PX,
          (CHERRY_SPAWN.row + 0.5) * CELL_PX,
          CELL_PX * 1.05
        );
      }

      // Subtle dust trail behind moving player
      for (let i = 0; i < g.dust.length; i++) {
        const d = g.dust[i];
        if (!d.active) continue;
        const a = 0.35 * (1 - d.life / d.maxLife);
        ctx.fillStyle = `rgba(224, 24, 45, ${a.toFixed(2)})`;
        ctx.fillRect(d.x - 1.5, d.y - 1.5, 3, 3);
      }

      // Draw Player
      const playerCx = (g.px + 0.5) * CELL_PX;
      const playerCy = (g.py + 0.5) * CELL_PX;
      if (g.phase === 'DYING') {
        const t = Math.max(0, g.phaseTimerS / DEATH_ANIM_S);
        drawAtlasSprite(
          skinRef.current,
          playerCx,
          playerCy,
          CELL_PX * 1.15,
          (1 - t) * Math.PI * 3.5,
          false,
          t,
          t
        );
      } else {
        const chompFrame = Math.floor(g.animClockMs / CHOMP_TOGGLE_MS) % 2;
        const chompSquashY = g.phase === 'PLAYING' && chompFrame === 1 ? 0.86 : 1;
        let rot = 0;
        let flipX = false;
        if (g.pDir === 3) flipX = true;
        else if (g.pDir === 2) rot = Math.PI * 0.5;
        else if (g.pDir === 4) rot = -Math.PI * 0.5;
        drawAtlasSprite(
          skinRef.current,
          playerCx,
          playerCy,
          CELL_PX * 1.15,
          rot,
          flipX,
          1,
          chompSquashY
        );
      }

      // Draw 3 Ghosts with directional 2-frame vertical bob
      const bobFrame = Math.floor(g.animClockMs / GHOST_BOB_TOGGLE_MS) % 2;
      const blinkFright =
        g.frightTimerS > 0 &&
        g.frightTimerS <= FRIGHTENED_BLINK_LAST_S &&
        Math.floor(g.animClockMs / 160) % 2 === 1;

      for (const gh of g.ghosts) {
        const gcx = (gh.x + 0.5) * CELL_PX;
        const gcy = (gh.y + 0.5) * CELL_PX + (bobFrame === 0 ? -1 : 1);
        const spriteKey =
          gh.mode === 'frightened' && !blinkFright ? 'ghost-scream' : gh.spriteName;
        const ghFlipX = gh.dir === 3;
        drawAtlasSprite(spriteKey, gcx, gcy, CELL_PX * 1.15, 0, ghFlipX);
      }

      // Draw pixel bursts & level-up confetti flash
      if (g.phase === 'LEVEL_UP' && !propsRef.current.reducedMotion && Math.floor(g.animClockMs / 120) % 2 === 0) {
        ctx.fillStyle = 'rgba(224, 24, 45, 0.16)';
        ctx.fillRect(0, 0, CANVAS_CSS_W, CANVAS_CSS_H);
      }
      for (let i = 0; i < g.bursts.length; i++) {
        const b = g.bursts[i];
        if (!b.active) continue;
        ctx.fillStyle = b.color;
        ctx.globalAlpha = Math.max(0, 1 - b.life / b.maxLife);
        ctx.fillRect(Math.round(b.x), Math.round(b.y), b.size, b.size);
        ctx.globalAlpha = 1;
      }

      // Score popups in --f-main with crisp dark outline
      ctx.font = '15px "Kiroween Text", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      for (let i = 0; i < g.popups.length; i++) {
        const p = g.popups[i];
        if (!p.active) continue;
        ctx.globalAlpha = Math.max(0, 1 - p.life / p.maxLife);
        ctx.lineWidth = 3;
        ctx.strokeStyle = '#090909';
        ctx.strokeText(p.text, p.x, p.y);
        ctx.fillStyle = p.color;
        ctx.fillText(p.text, p.x, p.y);
        ctx.globalAlpha = 1;
      }
    };

    const tickLoop = (nowMs: number) => {
      if (disposed) {
        rafId = 0;
        return;
      }
      if (!propsRef.current.inView || document.hidden) {
        rafId = 0;
        return;
      }

      const rawDt = Math.min(0.05, Math.max(0, (nowMs - lastTs) / 1000));
      lastTs = nowMs;
      accumS += rawDt;

      while (accumS >= FIXED_STEP_S) {
        stepSimulation(FIXED_STEP_S);
        accumS -= FIXED_STEP_S;
      }

      renderScene();
      rafId = window.requestAnimationFrame(tickLoop);
    };

    const wakeLoop = () => {
      if (disposed || rafId !== 0 || !propsRef.current.inView || document.hidden) return;
      lastTs = performance.now();
      rafId = window.requestAnimationFrame(tickLoop);
    };
    g.wake = wakeLoop;

    if (inView && !document.hidden) {
      wakeLoop();
    } else {
      renderScene();
    }

    const onVisibility = () => {
      if (document.hidden && g.phase === 'PLAYING') {
        g.phase = 'PAUSED';
        syncHud();
      } else if (!document.hidden && propsRef.current.inView) {
        wakeLoop();
      }
    };

    window.addEventListener('resize', syncCanvasDpr, { passive: true });
    document.addEventListener('visibilitychange', onVisibility);

    return () => {
      disposed = true;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
      if (spiderDropTimerRef.current !== null) window.clearTimeout(spiderDropTimerRef.current);
      if (shakeTimerRef.current !== null) window.clearTimeout(shakeTimerRef.current);
      window.removeEventListener('resize', syncCanvasDpr);
      document.removeEventListener('visibilitychange', onVisibility);
    };
  }, [inView]);

  // Pause gameplay automatically when footer scrolls out of view
  useEffect(() => {
    const g = gameRef.current;
    if (!inView && g && g.phase === 'PLAYING') {
      g.phase = 'PAUSED';
      setPhaseUi('PAUSED');
    }
  }, [inView]);

  const handleCanvasKeyDown = useCallback(
    (e: React.KeyboardEvent<HTMLCanvasElement>) => {
      const g = gameRef.current;
      if (!g) return;

      if (e.key === 'Escape') {
        if (g.phase === 'PLAYING') {
          g.phase = 'PAUSED';
          setPhaseUi('PAUSED');
        }
        setIsArmed(false);
        canvasRef.current?.blur();
        return;
      }

      if (e.key === 'Enter' || e.key === ' ') {
        // Only intercept Space when actively focused & playing or arming arcade
        if (e.key === ' ' || e.key === 'Enter') {
          e.preventDefault();
          g.actionStartPause();
        }
        return;
      }

      const keyLower = e.key.toLowerCase();
      let dir: Dir = 0;
      if (e.key === 'ArrowRight' || keyLower === 'd') dir = 1;
      else if (e.key === 'ArrowDown' || keyLower === 's') dir = 2;
      else if (e.key === 'ArrowLeft' || keyLower === 'a') dir = 3;
      else if (e.key === 'ArrowUp' || keyLower === 'w') dir = 4;

      if (dir !== 0) {
        // Strictly preventDefault on arrow keys ONLY while canvas is armed/focused AND game is playing
        if (document.activeElement === canvasRef.current && g.phase === 'PLAYING') {
          e.preventDefault();
        }
        if (g.phase === 'PLAYING' || g.phase === 'PAUSED') {
          g.queueDir(dir);
        }
      }
    },
    []
  );

  const handleTouchStart = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g || e.touches.length === 0) return;
    g.touchStartX = e.touches[0].clientX;
    g.touchStartY = e.touches[0].clientY;
  }, []);

  const handleTouchEnd = useCallback((e: React.TouchEvent<HTMLCanvasElement>) => {
    const g = gameRef.current;
    if (!g || e.changedTouches.length === 0) return;
    const dx = e.changedTouches[0].clientX - g.touchStartX;
    const dy = e.changedTouches[0].clientY - g.touchStartY;
    if (Math.hypot(dx, dy) < 18) return;
    if (Math.abs(dx) > Math.abs(dy)) g.queueDir(dx > 0 ? 1 : 3);
    else g.queueDir(dy > 0 ? 2 : 4);
  }, []);

  const handleDpadPress = useCallback((dir: Dir) => {
    canvasRef.current?.focus({ preventScroll: true });
    setIsArmed(true);
    gameRef.current?.queueDir(dir);
  }, []);

  const showOverlayBanner =
    phaseUi === 'ATTRACT' ||
    phaseUi === 'READY' ||
    phaseUi === 'PAUSED' ||
    phaseUi === 'GAME_OVER' ||
    phaseUi === 'SURVIVED';

  return (
    <aside
      ref={shellRef}
      className={`arcade-cabinet${screenShake ? ' is-shaking' : ''}`}
      aria-label="Playable mini arcade cabinet"
    >
      {/* Marquee Crown + Crawling Spider + Thread-Dropping Spider + Web Corner */}
      <div ref={marqueeRef} className="arcade-marquee">
        <span
          className="arcade-corner-web arcade-sprite"
          style={spriteCssBackgroundStyle('web')}
          aria-hidden="true"
        />
        <span className="arcade-marquee-title">{EVENT.footer.arcade.marquee}</span>
        <span
          className={`arcade-marquee-crawler arcade-sprite${
            inView && !reducedMotion ? ' is-crawling' : ''
          }`}
          style={spriteCssBackgroundStyle('spider')}
          aria-hidden="true"
        />
        {spiderDropActive && !reducedMotion && (
          <div className="arcade-spider-drop" aria-hidden="true">
            <span className="arcade-spider-thread" />
            <span
              className="arcade-spider-drop-sprite arcade-sprite"
              style={spriteCssBackgroundStyle('spider')}
            />
          </div>
        )}
      </div>

      {/* HUD Row */}
      <div className="arcade-hud" aria-live="polite">
        <div className="arcade-hud-cell">
          <span className="arcade-hud-label">SCORE</span>
          <span className="arcade-hud-value">{String(hudScore).padStart(5, '0')}</span>
        </div>
        <div className="arcade-hud-cell">
          <span className="arcade-hud-label">HI</span>
          <span className="arcade-hud-value">{String(hudHiScore).padStart(5, '0')}</span>
        </div>
        <div className="arcade-hud-cell">
          <span className="arcade-hud-label">LVL</span>
          <span className="arcade-hud-value">{hudLevel}</span>
        </div>
        <div className="arcade-hud-cell">
          <span className="arcade-hud-label">LIVES</span>
          <span className="arcade-hud-lives" aria-label={`${hudLives} lives remaining`}>
            {Array.from({ length: Math.max(0, hudLives) }, (_, i) => (
              <span
                key={i}
                className="arcade-life-icon arcade-sprite"
                style={spriteCssBackgroundStyle(skin)}
              />
            ))}
          </span>
        </div>
      </div>

      {/* Screen Frame with CRT Power-On, Scanlines & Focusable Canvas */}
      <div className={`arcade-screen-bezel${isArmed ? ' is-armed' : ''}`}>
        <div ref={crtLineRef} className="crt-boot-line" aria-hidden="true" />

        <div
          ref={screenStageRef}
          className={`arcade-screen-stage${
            chromaticGlitch ? ' is-chromatic-glitch' : ''
          }`}
        >
          <canvas
            ref={canvasRef}
            className="arcade-canvas"
            tabIndex={0}
            aria-label="Kiro-Man arcade game canvas. Click or focus and press Enter to start."
            onFocus={() => setIsArmed(true)}
            onBlur={() => {
              setIsArmed(false);
              if (gameRef.current?.phase === 'PLAYING') {
                gameRef.current.phase = 'PAUSED';
                setPhaseUi('PAUSED');
              }
            }}
            onClick={() => {
              canvasRef.current?.focus({ preventScroll: true });
              setIsArmed(true);
              if (
                gameRef.current?.phase === 'ATTRACT' ||
                gameRef.current?.phase === 'GAME_OVER' ||
                gameRef.current?.phase === 'SURVIVED'
              ) {
                gameRef.current.actionStartPause();
              }
            }}
            onKeyDown={handleCanvasKeyDown}
            onTouchStart={handleTouchStart}
            onTouchEnd={handleTouchEnd}
          />

          <div className="arcade-crt-scanlines" aria-hidden="true" />
          <div className="arcade-crt-curvature" aria-hidden="true" />

          {/* State overlays */}
          {showOverlayBanner && (
            <div className="arcade-overlay" aria-hidden="true">
              {phaseUi === 'ATTRACT' && (
                <>
                  <p className="arcade-overlay-blink">{EVENT.footer.arcade.attractPrompt}</p>
                  <p className="arcade-overlay-sub">{EVENT.footer.arcade.armHint}</p>
                </>
              )}
              {phaseUi === 'READY' && (
                <p className="arcade-overlay-ready">{EVENT.footer.arcade.readyText}</p>
              )}
              {phaseUi === 'PAUSED' && (
                <p className="arcade-overlay-ready">{EVENT.footer.arcade.pausedText}</p>
              )}
              {phaseUi === 'GAME_OVER' && (
                <>
                  <p className="arcade-overlay-gameover">SCORE: {hudScore}</p>
                  <p className="arcade-overlay-blink">{EVENT.footer.arcade.gameOverText}</p>
                </>
              )}
              {phaseUi === 'SURVIVED' && (
                <>
                  <p className="arcade-overlay-win">{EVENT.footer.arcade.winText}</p>
                  <p className="arcade-overlay-gameover">FINAL SCORE: {hudScore}</p>
                  <p className="arcade-overlay-blink">{EVENT.footer.arcade.gameOverText}</p>
                </>
              )}
            </div>
          )}
        </div>
      </div>

      {/* Controls hint + Skin Picker Chips */}
      <p className="arcade-controls-hint">{EVENT.footer.arcade.controlsHint}</p>

      <div className="arcade-skins" role="group" aria-label="Choose arcade player skin">
        {EVENT.footer.arcade.skins.map((s) => {
          const selected = skin === s.id;
          return (
            <button
              key={s.id}
              type="button"
              className={`arcade-skin-chip${selected ? ' is-selected' : ''}`}
              aria-pressed={selected}
              aria-label={`Select ${s.label} skin`}
              onClick={() => handleSelectSkin(s.id)}
            >
              <span
                className="arcade-skin-sprite arcade-sprite"
                style={spriteCssBackgroundStyle(s.id)}
                aria-hidden="true"
              />
              <span className="arcade-skin-label">{s.label}</span>
            </button>
          );
        })}
      </div>

      {/* Touch-only / Mobile D-Pad */}
      <div className="arcade-dpad" aria-label="Touch arcade controls">
        <button
          type="button"
          className="arcade-dpad-btn arcade-dpad-up"
          aria-label="Move Up"
          onClick={() => handleDpadPress(4)}
        >
          ▲
        </button>
        <div className="arcade-dpad-mid">
          <button
            type="button"
            className="arcade-dpad-btn"
            aria-label="Move Left"
            onClick={() => handleDpadPress(3)}
          >
            ◀
          </button>
          <button
            type="button"
            className="arcade-dpad-btn arcade-dpad-start"
            onClick={() => {
              canvasRef.current?.focus({ preventScroll: true });
              setIsArmed(true);
              gameRef.current?.actionStartPause();
            }}
          >
            START
          </button>
          <button
            type="button"
            className="arcade-dpad-btn"
            aria-label="Move Right"
            onClick={() => handleDpadPress(1)}
          >
            ▶
          </button>
        </div>
        <button
          type="button"
          className="arcade-dpad-btn arcade-dpad-down"
          aria-label="Move Down"
          onClick={() => handleDpadPress(2)}
        >
          ▼
        </button>
      </div>
    </aside>
  );
}
