# Design Document: 404 crypt page

## Overview

`App.tsx` switches between the landing page and the lazy 404 view from the URL path. The 404 view is one component, `NotFound.tsx`, with a skull (`SkullZero.tsx`), a speech bubble (`TauntBubble.tsx`) and a hand that is driven by a small state machine on `gsap.ticker`.

## Architecture

The hand brain is one `gsap.ticker` callback that updates a plain object (`brainRef`) and writes transforms straight to the DOM (`translate3d` on the runner, `scaleX` on the flip wrapper, a pose transform). React state is touched only for dust, dizzy, taunt and reduced-motion flags. Geometry is cached in `layoutRef` on resize, scroll and `ResizeObserver`. Pointer speed is an exponential moving average of pointer and touch moves.

```mermaid
stateDiagram-v2
  [*] --> PATROL
  PATROL --> ALERT: pointer within 240 px
  PATROL --> FLEE: within 170 px or rushing
  ALERT --> FLEE: still near or rushing
  ALERT --> PATROL: pointer left
  FLEE --> CORNERED: pinned at a wall 700 ms
  FLEE --> RECOVER: pointer far away
  CORNERED --> FLEE: jump landed or dash done
  CORNERED --> RECOVER: played dead 1.2 s
  PATROL --> CAUGHT: click
  ALERT --> CAUGHT: click
  FLEE --> CAUGHT: click
  CORNERED --> CAUGHT: click
  CAUGHT --> RECOVER: hold ends
  RECOVER --> FLEE: pointer within 170 px
  RECOVER --> PATROL: 2.5 s calm
```

The brain shares `handNormXRef`, `handRunningRef` and `skullTrackingHandRef` with `SkullZero`. In `FLEE` and `CORNERED` it calls `lookAtPoint` with the hand centre. On leaving those states it calls `resumeCursor`. A catch calls `flinch`.

## Components and Interfaces

- `App.tsx`: keeps `pathname = stripBase(location.pathname)` in state, listens to `popstate` and navigates with `history.pushState` in `navigateTo()`. Home renders `LandingPage` (which calls `useLenis`). Anything else renders the lazy `NotFound` in `SectionErrorBoundary` and `Suspense`.
- `NotFound.tsx`: props `{ onNavigateHome }`. Layout, hand brain, skull click logic, taunt state. Exports its tuning constants.
- `SkullZero.tsx`: SVG skull. Imperative handle `SkullHandle { lookAtPoint, resumeCursor, flinch, triggerAngry }`.
- `TauntBubble.tsx`: one shared bubble for skull, hand and angry variants. `role="status"`, `aria-live="polite"`.
- `NotFound.css`: layout, floor, embers, cobwebs, hand sprite atlas, reduced-motion and forced-colors rules.
- Hosting: `vite.config.ts` copies `dist/index.html` to `dist/404.html` for GitHub Pages. `vercel.json` rewrites every path to `/index.html`. `public/_redirects` does the same for Netlify. `public/.nojekyll` disables Jekyll.

## Data Models

`EVENT.notFound` (`NotFoundData`): `code`, `routeAriaLabel`, `heading`, `body`, `ctaLabel`, `skullAriaLabel`, `skullLines` (5), `skullAngryLine`, `handAriaLabel`, `handLines` (5), `handJumpLine`, `handFiveCatchesLine`. Sprite metadata `src/content/handFrames.json` is `{ "frames": 4, "w": 228, "h": 256 }`.

| Constant (`NotFound.tsx`) | Value |
|---|---|
| `HAND_FPS`, `HAND_FPS_FLEE_MAX` | 10, 18 |
| `PATROL_SPEED_PX_S`, `PATROL_PAUSE_S`, `LANE_PAD_PX` | 185, 0.6, 16 |
| `ALERT_RADIUS_PX`, `FLEE_RADIUS_PX`, `CHASE_SPEED_PX_S`, `FLEE_SPEED_MIN/MAX_PX_S` | 240, 170, 600, 260 and 720 |
| `CORNER_PANIC_MS`, `CORNER_JUMP_S`, `CORNER_JUMP_PEAK_PX` | 700, 0.6, 145 |
| `CORNER_FREEZE_S`, `CORNER_THREATEN_S`, `CORNER_DASH_S` | 1.2, 0.6, 0.45 |
| `CAUGHT_HOLD_S`, `EASTER_EGG_CATCHES`, `EASTER_EGG_SIT_S` | 1.2, 5, 3.0 |
| `RECOVER_DIZZY_CHANCE`, `RECOVER_RUN_SPEED_PX_S`, `RECOVER_CALM_S` | 0.2, 440, 2.5 |
| `SKULL_ANGRY_CLICKS`, `SKULL_ANGRY_WINDOW_MS`, `SKULL_ANGRY_HOLD_MS` | 5, 4000, 1800 |
| `TOUCH_DIRECT_SUPPRESS_MS`, `FRAME_DT_MAX_S` | 220, 0.05 |

Skull constants in `SkullZero.tsx`: `EYE_QUICK_TO_DURATION_S` 0.25, `SOCKET_RADIUS_X/Y` 11 and 8.5, `HEAD_TILT_MAX_DEG` 4, `HEAD_SHIFT_MAX_PX` 6, blink 3000 to 6000 ms for 120 ms, `IDLE_AFTER_MS` 3000, `FLARE_DURATION_MS` 520. Taunt bubble: pop 0.28 s, hold 1.6 s, fade 0.24 s.

## Correctness Properties

### Property 1: Unknown paths show the 404

*For any* path that `stripBase` does not map to `/`, `App` renders the 404 view. `/index.html` maps to `/`.

**Validates: Requirements 1.1**

### Property 2: Base-path helpers agree

*For any* base b and route r in `/` and `/404`, `stripBase(toAppPath(r, b), b)` equals r.

**Validates: Requirements 1.1, 1.3**

### Property 3: The hand stays on its floor

*For any* time, the hand's x position lies between `minX` and `maxX` of the floor strip in every state.

**Validates: Requirements 3.1, 3.2, 3.3**

### Property 4: Corner reactions do not repeat

*For any* previous reaction, `pickNonRepeatingCornerOption` returns jump, dead or threaten, and never the previous one.

**Validates: Requirements 3.4**

### Property 5: Every fifth catch is special

*For any* catch number k >= 1, the special fifth-catch behaviour happens exactly when k is a multiple of 5: the closing line, plus the sitting pose and the longer 3 s hold when motion is allowed.

**Validates: Requirements 3.5**

### Property 6: The angry skull needs five clicks in four seconds

*For any* click sequence, the skull turns angry exactly when five clicks fall inside a 4000 ms window. The click list is cleared afterwards.

**Validates: Requirements 2.5**

### Property 7: The document is restored

*For any* visit to the 404 view, the previous `document.title` and robots meta are restored on unmount.

**Validates: Requirements 1.4**

## Error Handling

| Condition | Behaviour |
|---|---|
| Hand image error or `frames = 0` | Hand track not rendered |
| Reduced motion | No ticker loop, CSS poses (`is-scared-pose`, `is-caught-static`) |
| Tab hidden or page offscreen | Ticker callback and pointer listeners removed, page gets `is-tab-hidden` |
| Pointer leaves the window | Pointer cache cleared, a fleeing hand moves to RECOVER, then PATROL |
| 404 view throws | `SectionErrorBoundary` shows a short message |
| Unmount | `gsap.ticker.remove`, corner and caught timelines killed, CTA wiggle tween killed, timeouts cleared, `document.title` and robots meta restored |

## Testing Strategy

- Today: the smoke suite renders `<NotFound>` and checks the first skull taunt, hand patrol, flee and catch, renders `<App>` on an unknown path and checks the base-path helpers (Properties 1 and 2). Properties 3 to 7 are checked by reading the code.
- To cover them: export `pickNonRepeatingCornerOption` and test all three previous values (Property 4), step the ticker through ten catches (Property 5) and five fast clicks (Property 6). Property-based tests would need `fast-check`, which is not a dependency today.
- Manual: a tap on a fleeing hand on a real touch device, and reduced-motion mode with a screen reader.
