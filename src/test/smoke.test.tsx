import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import gsap from 'gsap';
import type { ReactElement } from 'react';

// Mock GSAP, ScrollTrigger, and Lenis cleanly for fast deterministic jsdom render tests
vi.mock('gsap', () => {
  const createTimeline = (cfg?: { onStart?: () => void; onComplete?: () => void }) => {
    const tl: Record<string, any> = {
      scrollTrigger: { kill: vi.fn(), end: 500, start: 0, progress: 1, isActive: false },
      to: vi.fn(() => tl),
      from: vi.fn(() => tl),
      fromTo: vi.fn(() => tl),
      set: vi.fn(() => tl),
      call: vi.fn(() => tl),
      add: vi.fn(() => tl),
      pause: vi.fn(() => tl),
      play: vi.fn(() => tl),
      resume: vi.fn(() => tl),
      kill: vi.fn(),
      progress: vi.fn(() => 1),
      eventCallback: vi.fn(() => tl),
    };
    if (cfg?.onStart) cfg.onStart();
    return tl;
  };

  const tickerListeners = new Set<() => void>();

  const gsapMock: Record<string, any> = {
    registerPlugin: vi.fn(),
    timeline: vi.fn((cfg?: { onStart?: () => void; onComplete?: () => void }) =>
      createTimeline(cfg)
    ),
    to: vi.fn(() => ({ kill: vi.fn(), pause: vi.fn(), resume: vi.fn() })),
    from: vi.fn(() => ({ kill: vi.fn() })),
    fromTo: vi.fn(() => ({ kill: vi.fn() })),
    set: vi.fn(),
    killTweensOf: vi.fn(),
    getProperty: vi.fn(() => 0),
    quickTo: vi.fn(() => vi.fn()),
    ticker: {
      add: vi.fn((cb: () => void) => {
        tickerListeners.add(cb);
      }),
      remove: vi.fn((cb: () => void) => {
        tickerListeners.delete(cb);
      }),
      lagSmoothing: vi.fn(),
      time: 0,
      deltaRatio: vi.fn(() => 1),
      __step: (dtSec: number) => {
        gsapMock.ticker.time += dtSec;
        for (const cb of tickerListeners) {
          cb();
        }
      },
    },
    matchMedia: vi.fn(() => ({
      add: vi.fn((_q: string, cb: () => void) => {
        cb();
      }),
      revert: vi.fn(),
    })),
  };

  return { default: gsapMock, gsap: gsapMock };
});

vi.mock('gsap/ScrollTrigger', () => ({
  ScrollTrigger: {
    create: vi.fn(() => ({ kill: vi.fn(), end: 500 })),
    refresh: vi.fn(),
    update: vi.fn(),
    getById: vi.fn(() => undefined),
    getAll: vi.fn(() => []),
  },
}));

vi.mock('lenis', () => ({
  default: class MockLenis {
    on = vi.fn();
    off = vi.fn();
    raf = vi.fn();
    resize = vi.fn();
    destroy = vi.fn();
    stop = vi.fn();
    start = vi.fn();
    scrollTo = vi.fn();
  },
}));

import App from '../App';
import { Button } from '../components/Button';
import { normalizeBasePath, stripBase, toAppPath } from '../config/paths';
import { EVENT, FEED_POSTER, FEED_SRC } from '../content/event';
import { NotFound } from '../pages/NotFound';
import {
  applyPlayerDeathLives,
  CHERRY_BONUS_POINTS,
  computeFrightenedGhostScore,
  computeGhostLevelSpeedMult,
  GHOST_MAX_LEVEL_CAP,
} from '../sections/Footer/arcadeLogic';
import {
  GHOST_DOOR_TILE,
  isWalkableForPlayer,
  MAZE_COLS,
  MAZE_ROWS,
  RAW_MAZE_TEMPLATE,
  verifyMazeReachability,
  WRAP_TUNNEL_ROW,
} from '../sections/Footer/arcadeMaze';
import { Footer } from '../sections/Footer/Footer';
import { Registration } from '../sections/Registration/Registration';
import {
  validateEmail,
  validateName,
  validateTeamName,
  validateTeamSize,
  validateTrack,
} from '../sections/Registration/validation';
import { Rules } from '../sections/Rules/Rules';

describe('Kiroween 2026 smoke suite', () => {
  let errSpy: ReturnType<typeof vi.spyOn>;

  beforeEach(() => {
    errSpy = vi.spyOn(console, 'error').mockImplementation(() => {});
  });

  afterEach(() => {
    cleanup();
    errSpy.mockRestore();
  });

  it('validates registration fields according to spec', () => {
    // Name: >= 3 letters, allows ' - .
    expect(validateName("Ada O'Neil-St. John")).toBe(true);
    expect(validateName('Ana')).toBe(true);
    expect(validateName('Al')).toBe(false);
    expect(validateName('A123')).toBe(false);
    expect(validateName("'.-")).toBe(false);

    // Email
    expect(validateEmail('a')).toBe(false);
    expect(validateEmail('a@gmail')).toBe(false);
    expect(validateEmail('a@gmail.com')).toBe(true);
    expect(validateEmail('a@b.co')).toBe(true);

    // Team name: >= 2 trimmed chars
    expect(validateTeamName(' X ')).toBe(false);
    expect(validateTeamName(' Crypt ')).toBe(true);

    // Team size: 1..3 only
    expect(validateTeamSize(null)).toBe(false);
    expect(validateTeamSize(0)).toBe(false);
    expect(validateTeamSize(1)).toBe(true);
    expect(validateTeamSize(2)).toBe(true);
    expect(validateTeamSize(3)).toBe(true);
    expect(validateTeamSize(4)).toBe(false);

    // Track: must match one of the 4 tracks
    expect(validateTrack(null)).toBe(false);
    expect(validateTrack('unknown-track')).toBe(false);
    for (const t of EVENT.registration.tracks) {
      expect(validateTrack(t.id)).toBe(true);
    }
  });

  it('verifies arcade maze geometry, symmetry, door, tunnel wrap, and BFS reachability', () => {
    expect(RAW_MAZE_TEMPLATE).toHaveLength(MAZE_ROWS);
    for (const row of RAW_MAZE_TEMPLATE) {
      expect(row).toHaveLength(MAZE_COLS);
      for (let c = 0; c < Math.floor(MAZE_COLS / 2); c++) {
        expect(row[c]).toBe(row[MAZE_COLS - 1 - c]);
      }
    }

    expect(RAW_MAZE_TEMPLATE[GHOST_DOOR_TILE.row][GHOST_DOOR_TILE.col]).toBe('D');
    expect(isWalkableForPlayer(RAW_MAZE_TEMPLATE[WRAP_TUNNEL_ROW][0])).toBe(true);
    expect(isWalkableForPlayer(RAW_MAZE_TEMPLATE[WRAP_TUNNEL_ROW][MAZE_COLS - 1])).toBe(true);
    expect(verifyMazeReachability()).toBe(true);
  });

  it('computes arcade scoring, ghost speed cap, cherries, and life depletion', () => {
    expect(computeFrightenedGhostScore(1)).toBe(200);
    expect(computeFrightenedGhostScore(2)).toBe(400);
    expect(computeFrightenedGhostScore(3)).toBe(800);
    expect(computeFrightenedGhostScore(4)).toBe(1600);
    expect(CHERRY_BONUS_POINTS).toBe(500);

    expect(computeGhostLevelSpeedMult(1)).toBe(1);
    expect(computeGhostLevelSpeedMult(50)).toBe(GHOST_MAX_LEVEL_CAP);

    expect(applyPlayerDeathLives(3)).toEqual({ nextLives: 2, isGameOver: false });
    expect(applyPlayerDeathLives(1)).toEqual({ nextLives: 0, isGameOver: true });
  });

  it('validates event.ts dates, URLs, team limits, and monitor feed constants', () => {
    expect(EVENT.dates).toHaveLength(6);
    const parsedTimes = EVENT.dates.map((m) => Date.parse(m.iso));
    for (let i = 0; i < parsedTimes.length; i++) {
      expect(Number.isNaN(parsedTimes[i])).toBe(false);
      if (i > 0) expect(parsedTimes[i]).toBeGreaterThan(parsedTimes[i - 1]);
    }

    expect(EVENT.meta.teamMax).toBe(3);
    expect(EVENT.registration.maxTeamSize).toBe(3);

    const externalUrls = [
      EVENT.links.hackathon,
      EVENT.links.dates,
      EVENT.links.rules,
      EVENT.links.resources,
      EVENT.links.discord,
      EVENT.registration.devpostUrl,
      EVENT.rules.noteHref,
    ];
    for (const url of externalUrls) {
      expect(url.startsWith('https://')).toBe(true);
    }

    expect(typeof FEED_SRC).toBe('string');
    expect(FEED_POSTER.length).toBeGreaterThan(0);
  });

  it('renders Button and Registration without throwing or logging console errors', () => {
    const assertCleanRender = (ui: ReactElement) => {
      render(ui);
      expect(errSpy).not.toHaveBeenCalled();
    };

    assertCleanRender(<Button>Enter Crypt</Button>);
    expect(screen.getByRole('button', { name: 'Enter Crypt' })).toBeInTheDocument();

    cleanup();
    assertCleanRender(<Registration />);
    expect(screen.getByRole('heading', { name: EVENT.registration.title })).toBeInTheDocument();
  });

  it('renders Rules and toggles aria-pressed when a coffin card is clicked', () => {
    render(<Rules />);
    expect(errSpy).not.toHaveBeenCalled();

    const firstCard = screen.getByRole('button', {
      name: new RegExp(EVENT.rules.cards[0].title, 'i'),
    });
    expect(firstCard).toHaveAttribute('aria-pressed', 'false');

    fireEvent.click(firstCard);
    expect(firstCard).toHaveAttribute('aria-pressed', 'true');
  });

  it('renders Footer and hydrates lazy arcade and monitor panels cleanly', async () => {
    const onNavigate404 = vi.fn();
    render(<Footer onNavigate404={onNavigate404} />);

    await waitFor(() => {
      expect(screen.getByText(EVENT.footer.arcade.marquee)).toBeInTheDocument();
      expect(screen.getByText(EVENT.footer.monitor.headerId)).toBeInTheDocument();
    });
    expect(errSpy).not.toHaveBeenCalled();
  });

  it('renders NotFound and shows "Wrong click, mortal." on first skull click', () => {
    const onNavigateHome = vi.fn();
    render(<NotFound onNavigateHome={onNavigateHome} />);
    expect(errSpy).not.toHaveBeenCalled();

    const skullBtn = screen.getByRole('button', {
      name: EVENT.notFound.skullAriaLabel,
    });
    fireEvent.click(skullBtn);

    expect(screen.getByRole('status')).toHaveTextContent('Wrong click, mortal.');
  });

  it('renders 404 crypt background and runs Hand Brain patrol, sprite frames, flee, and catch click', () => {
    const onNavigateHome = vi.fn();
    const { container } = render(<NotFound onNavigateHome={onNavigateHome} />);
    expect(errSpy).not.toHaveBeenCalled();

    const bgImg = container.querySelector<HTMLImageElement>('img.nf-bg-img');
    expect(bgImg).not.toBeNull();
    expect(bgImg?.getAttribute('src')).toBe('/img/crypt-bg.webp');

    const runner = container.querySelector<HTMLDivElement>('.nf-hand-runner');
    const track = container.querySelector<HTMLDivElement>('.nf-hand-track');
    const flip = container.querySelector<HTMLDivElement>('.nf-hand-flip');
    const sprite = container.querySelector<HTMLDivElement>('.nf-hand-sprite--atlas');
    const handBtn = screen.getByRole('button', { name: EVENT.notFound.handAriaLabel });
    expect(runner).not.toBeNull();
    expect(track).not.toBeNull();
    expect(flip).not.toBeNull();
    expect(sprite).not.toBeNull();

    // Provide realistic 1440x900 track & runner geometry for syncLayoutCache in jsdom
    track!.getBoundingClientRect = () =>
      ({ left: 0, top: 720, width: 1440, height: 130, right: 1440, bottom: 850, x: 0, y: 720, toJSON: () => ({}) }) as DOMRect;
    runner!.getBoundingClientRect = () =>
      ({ left: 16, top: 730, width: 108, height: 120, right: 124, bottom: 850, x: 16, y: 730, toJSON: () => ({}) }) as DOMRect;
    fireEvent(window, new Event('resize'));

    const step = (gsap.ticker as unknown as { __step: (dt: number) => void }).__step;
    const parseX = (transform: string) => {
      const m = /translate3d\((-?\d+(?:\.\d+)?)px/.exec(transform);
      return m ? Number(m[1]) : NaN;
    };

    // Patrol rightward across ~0.32s: X increases and sprite atlas advances past frame 0
    for (let i = 0; i < 10; i++) step(0.032);
    const xAfterPatrol = parseX(runner!.style.transform);
    expect(xAfterPatrol).toBeGreaterThan(70);
    expect(flip!.style.transform).toBe('scaleX(1)');
    expect(sprite!.style.backgroundPositionX).not.toBe('');

    // Approach closely ahead (to the right) of the hand -> flips left and flees left immediately
    const handCenterX = xAfterPatrol + 54;
    const pointerEvt = new MouseEvent('pointermove', {
      bubbles: true,
      clientX: handCenterX + 45,
      clientY: 790,
    });
    window.dispatchEvent(pointerEvt);
    for (let i = 0; i < 5; i++) step(0.02);
    const xAfterFlee = parseX(runner!.style.transform);
    expect(flip!.style.transform).toBe('scaleX(-1)');
    expect(xAfterFlee).toBeLessThan(xAfterPatrol);

    // Clicking the hand immediately while fleeing registers CAUGHT taunt (no cooldown deadlock)
    fireEvent.click(handBtn);
    const statusText = screen.getByRole('status').textContent ?? '';
    expect(EVENT.notFound.handLines).toContain(statusText);
  });

  it('renders the 404 page on any unknown route via App router and handles GitHub Pages base paths', async () => {
    expect(normalizeBasePath('/kiroween')).toBe('/kiroween/');
    expect(normalizeBasePath('/')).toBe('/');
    expect(stripBase('/kiroween/', '/kiroween/')).toBe('/');
    expect(stripBase('/kiroween', '/kiroween/')).toBe('/');
    expect(stripBase('/kiroween/index.html', '/kiroween/')).toBe('/');
    expect(stripBase('/kiroween/404', '/kiroween/')).toBe('/404');
    expect(toAppPath('/', '/kiroween/')).toBe('/kiroween/');
    expect(toAppPath('/404', '/kiroween/')).toBe('/kiroween/404');

    window.history.pushState(null, '', '/nonexistent-crypt-chamber');
    render(<App />);

    await waitFor(() => {
      expect(screen.getByRole('heading', { name: EVENT.notFound.heading })).toBeInTheDocument();
    });
    expect(errSpy).not.toHaveBeenCalled();

    window.history.pushState(null, '', '/');
  });
});
