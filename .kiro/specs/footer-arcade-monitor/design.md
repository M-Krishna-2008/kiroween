# Design Document: Footer, arcade cabinet and security monitor

## Overview

`Footer.tsx` lays out three columns and tells the two lazy panels whether the footer is in view. `useFooterTimeline.ts` scrubs the power-on effect. `ArcadeCabinet.tsx` runs a canvas game from a ref-held state object. `SecurityMonitor.tsx` renders the CRT terminal with its own small state.

## Architecture

Game loop: a fixed 60 Hz step (`FIXED_STEP_S = 1/60`, frame delta clamped to 50 ms) and a separate render pass. The loop runs only while the footer is in view and the tab is visible. The `ATTRACT` demo moves the ghosts without a player. The canvas is 399 x 357 CSS pixels (21 px cells), DPR capped at 2, image smoothing off.

```mermaid
stateDiagram-v2
  [*] --> ATTRACT
  ATTRACT --> READY: Enter, Space, direction or START
  READY --> PLAYING: 1.05 s
  PLAYING --> PAUSED: Space, blur, tab hidden, footer offscreen
  PAUSED --> PLAYING: Space or direction
  PLAYING --> DYING: active ghost contact
  DYING --> READY: lives left, 0.9 s
  DYING --> GAME_OVER: no lives
  PLAYING --> LEVEL_UP: last pellet, 1.15 s
  LEVEL_UP --> READY: level below 5
  LEVEL_UP --> SURVIVED: level 5 cleared
  GAME_OVER --> READY: start
  SURVIVED --> READY: start
```

Power-on: `footer-poweron-st` (`refreshPriority` -3, no pin) runs from `top 92%` to `bottom bottom`. It re-runs when `panelsReady` changes, because the lazy panels mount after the first render.

## Components and Interfaces

- `Footer.tsx`: three-column grid, centre plaque from `EVENT.footer.info`, `inView` observer (threshold 0.02), `bootReady` and `panelsReady` state, lazy `ArcadeCabinet`, `SecurityMonitor` and `FooterDebugControls`. The 404 button is `<Button size="sm" className="footer-404-btn">` with `href={toAppPath("/404")}`.
- `useFooterTimeline.ts`: the scrubbed ScrollTrigger and its constants.
- `ArcadeCabinet.tsx`: props `inView`, `bootReady`, `reducedMotion`, `ghostSpeedMult`, `frightenedTimeS` and refs for the boot animation. The engine state lives in `gameRef`. React state holds only HUD values and overlays.
- `arcadeLogic.ts` (scoring, speed cap, lives) and `arcadeMaze.ts` (maze template, tiles, spawns, BFS check): pure functions.
- `SecurityMonitor.tsx`: props `inView`, `reducedMotion`, `glitchIntensity`, `scanlineOpacity`, `noiseFps` and boot refs. Owns camera, mute, burst and clock state.
- `FooterDebug.tsx`: leva "Footer · Arcade & Monitor".
- Sprites: `src/content/arcadeSprites.json` (generated) maps 16 names to cells of a 256 x 256 atlas (`public/img/arcade-sprites.png`, 64 px cells). The canvas draws from the atlas image. HUD life icons and skin chips use CSS background offsets from the same JSON. The Hero loader preloads the atlas.

## Data Models

```ts
type GamePhase = 'ATTRACT' | 'READY' | 'PLAYING' | 'PAUSED' | 'DYING' | 'LEVEL_UP' | 'GAME_OVER' | 'SURVIVED';
type Dir = 0 | 1 | 2 | 3 | 4; // none, right, down, left, up
type CameraId = 'cam01' | 'cam02' | 'cam04';
```

| Constant | Value |
|---|---|
| `PLAYER_TILES_PER_SEC`, `GHOST_BASE_TILES_PER_SEC` | 5.6, 4.65 (frightened ghosts x0.62) |
| `MAX_LEVELS`, lives | 5, 3 |
| `SCATTER_DURATION_S`, `CHASE_DURATION_S` | 6.5, 18 |
| `CHERRY_DURATION_S`, `CHERRY_BONUS_POINTS` | 9, 500 |
| `FRIGHTENED_GHOST_POINTS` | 200, 400, 800, 1600 |
| `GHOST_LEVEL_SPEED_MULT`, `GHOST_MAX_LEVEL_CAP` | 1.06, 1.5 |
| `GLITCH_INTERVAL_S`, `GLITCH_DURATION_MS` (arcade chromatic glitch) | 12, 280 |
| `STATIC_BURST_MS`, `GLITCH_BURST_MS` (monitor) | 250, 600 |
| `DEFAULT_NOISE_FPS`, noise grid | 15, 120 x 190 |
| `CRT_BOOT_DURATION_S`, `CRT_STAGGER_S`, `CENTER_INFO_STAGGER_S` | 0.6, 0.2, 0.08 |
| `REDUCED_MOTION_FADE_S` | 0.3 |

Feed logic: `isFeedLive = hasFeedVideo && activeCam === "cam04" && !videoFailed`, and `effectiveMuted = muted || !inView || !isFeedLive`. Grain alpha is low over live video and high on offline cameras.

## Correctness Properties

### Property 1: The maze is symmetric and fully reachable

*For any* row of the maze template, the row equals its mirror image, and every pellet, potion and cherry tile can be reached from the player spawn (`verifyMazeReachability()` returns true).

**Validates: Requirements 3.1**

### Property 2: Frightened ghost scores

*For any* eat streak n >= 1, the score is 200, 400, 800 or 1600 for n = 1, 2, 3 and 4 or more.

**Validates: Requirements 3.3**

### Property 3: Ghost speed is capped

*For any* level L >= 1, the ghost speed multiplier is `min(1.5, 1.06^(L - 1))`.

**Validates: Requirements 3.4**

### Property 4: Lives only go down by one

*For any* lives value n >= 1, a death leaves `max(0, n - 1)` lives and the game is over exactly when none are left.

**Validates: Requirements 3.2**

### Property 5: No running game offscreen

*For any* moment when the footer is offscreen, the tab is hidden or the canvas is blurred, the game phase is not `PLAYING`.

**Validates: Requirements 3.9**

### Property 6: No feed means no live camera

*For any* camera selection, when `FEED_SRC` is empty, `isFeedLive` is false and the "NO SIGNAL" card is shown.

**Validates: Requirements 4.3**

## Error Handling

| Failure | Behaviour |
|---|---|
| Lazy chunk error | `SectionErrorBoundary` renders an empty cabinet or card |
| `FEED_SRC` empty or video error | Poster, NO SIGNAL and grain on every camera |
| `localStorage` blocked | Defaults used, writes ignored |
| Reduced motion | No boot effects, static noise frame, glitch disabled, game still playable |
| Touch device | D-pad and swipe controls |
| Tab hidden or footer offscreen | Game, grain, clock and video stop |

Cleanup: the game loop, grain loop, clock interval, video and timers stop on unmount or when `inView` is false. `SecurityMonitor` pauses and mutes the video. `ArcadeCabinet` clears its spider-drop and shake timers.

## Testing Strategy

- Today: the smoke suite checks maze geometry and reachability (Property 1), scoring (Property 2), the speed cap (Property 3), lives (Property 4) and renders the footer with both lazy panels. Properties 5 and 6 are checked by reading the code.
- To cover them: render `<ArcadeCabinet>` with `inView` false and assert the phase, and render `<SecurityMonitor>` with the default empty feed. Property-based tests would need `fast-check`, which is not a dependency today.
- Manual: play a level on desktop and on touch, and check that keyboard focus does not trap page scroll after Escape.
