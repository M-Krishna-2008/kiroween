# Design Document: Global scroll, performance and debug

## Overview

`useLenis.ts` creates and drives Lenis from `gsap.ticker` for the landing page. `scroll.ts` holds the shared constants, the live runtime state and the scroll helpers. Each section registers ScrollTriggers with stable ids and reads the length scale through a function. Every animated part pauses when it is not visible, and reduced motion removes Lenis and the heavy effects.

## Architecture

```mermaid
sequenceDiagram
  participant T as gsap.ticker
  participant L as Lenis
  participant S as ScrollTrigger
  participant A as Sections
  T->>L: raf(time x 1000)
  L->>S: scroll event, ScrollTrigger.update()
  S->>A: onUpdate, scrub progress
  A->>A: write refs or transforms (no per-frame setState)
  Note over A: kiroween-swarm-wake and kiroween-tide-wake events restart idle canvas loops
```

| Id | Section | Pin | Priority | Length |
|---|---|---|---|---|
| `hero-exit-st` | Hero | no | default | `innerHeight x scale` |
| `dates-pin-st` | Dates | desktop | 1 | `maxTravel / 0.8 x scale` |
| `dates-to-reg-st` | Registration | no | -1 | `1.2 x innerHeight x scale`, starts at Dates pin end + 2 px |
| `rules-transition-st` | Rules | desktop | -2 | `1.1 x innerHeight x scale` (tablet 0.82), starts after `dates-to-reg-st` end + 12 px |
| `footer-poweron-st` | Footer | no | -3 | `top 92%` to `bottom bottom` |

One-shot ScrollTriggers (`once: true`) without ids drive About, Dates on tablet and mobile, and the reduced-motion fades.

Offscreen pausing: Hero uses an `IntersectionObserver` (`heroInView`) for the R3F `frameloop` and the ambient tween. About and Registration pause their video from an observer plus `visibilitychange`. Dates ticks its countdown only while `datesInView`, and the swarm and tide loops stop themselves when idle. Rules pauses its particle canvas from an observer. Footer passes `inView` (threshold 0.02) to the arcade and the monitor. The 404 gates its ticker on `pageActive = !tabHidden && inView`.

Reduced motion: no Lenis (native instant scroll, `registerLenisInstance(null, true)`), a static or 0.3 to 0.5 s opacity path in every section, no canvases, and `@media (prefers-reduced-motion: no-preference)` around CSS hover lifts, embers, fog drift and parallax.

## Components and Interfaces

- `src/config/scroll.ts`: constants, the `runtime` state, `registerLenisInstance`, `getLenis`, `getScrollLengthScale`, `updateLenisLiveConfig`, `stopLenis`, `startLenis`, `scrollToPosition`, `scrollToTarget`, `easeInOutCubic`.
- `src/config/useLenis.ts`: hook used by `LandingPage` only. Creates and destroys Lenis, wires the ticker, refreshes on load and fonts, handles the initial hash (`HASH_SCROLL_DELAY_MS` 120).
- `src/components/Navbar/useScrollSpy.ts`: `scrollToSectionById(id, navHeightPx, reducedMotion)` and `useScrollSpy(ids)`. Constants: `VIEWPORT_TRIGGER_RATIO` 0.45, `NAV_OFFSET_EXTRA_PX` 12, `DATES_PIN_REVEAL_TARGET_PROGRESS` 0.22, `RULES_PIN_REVEAL_TARGET_PROGRESS` 0.72.
- `src/config/paths.ts`: `normalizeBasePath`, `BASE_PATH`, `withBase`, `stripBase`, `toAppPath`. `vite.config.ts` reads `VITE_BASE_PATH` and normalises it to `/name/`.
- `src/config/ScrollDebugControls.tsx`: leva folder "Global Scroll", mounted by `HeroDebugPanel`.
- `src/components/SectionErrorBoundary.tsx`: class boundary with an optional `fallback`.
- Debug: `isDebug = new URLSearchParams(location.search).has("debug")` is evaluated in Hero, KeyedVideo, Registration, Rules and Footer. Each lazily imports its `*Debug.tsx`. `HeroDebugPanel` renders the one `<Leva>` root. `leva` is a devDependency, but the dynamic imports become separate chunks that normal sessions never request.

## Data Models

```ts
interface ScrollRuntimeState {
  lenis: Lenis | null; lerp: number; wheelMultiplier: number;
  lengthScale: number; stopLocks: number; reducedMotion: boolean;
}
```

Constants in `scroll.ts`: `SCROLL_LERP` 0.075, `WHEEL_MULTIPLIER` 0.7, `TOUCH_MULTIPLIER` 1, `SMOOTH_TOUCH` false, `DURATION_ANCHOR` 1.8 s, `SCROLL_LENGTH_SCALE` 1.35, `SCROLL_SCRUB_SMOOTH` 1.0.

## Correctness Properties

### Property 1: Lock counting

*For any* sequence of `stopLenis` and `startLenis` calls, the lock count never goes below 0, and Lenis is running exactly when the count is 0.

**Validates: Requirements 2.3**

### Property 2: Reduced motion means no Lenis

*For any* state where reduced motion is on, `useLenis` creates no Lenis instance and the scroll helpers scroll natively and instantly.

**Validates: Requirements 1.1, 2.4, 6.1**

### Property 3: Distances use the live length scale

*For any* value of the length scale, every distance-based ScrollTrigger reads `getScrollLengthScale()` inside its `end` function, so a refresh picks up the new value.

**Validates: Requirements 2.2, 4.1**

### Property 4: Base-path helpers agree

*For any* base string, `normalizeBasePath` returns `/` or a value that starts and ends with `/`, and normalising twice gives the same value. `withBase` leaves absolute URLs and `data:` URIs unchanged.

**Validates: Requirements 9.1, 9.2, 9.3**

### Property 5: One failure stays local

*For any* section that throws while rendering, its `SectionErrorBoundary` shows its message and the sibling sections stay mounted.

**Validates: Requirements 7.1**

## Error Handling

| Condition | Behaviour |
|---|---|
| Lenis stopped while a lock is held | `registerLenisInstance` stops a new instance if locks exist |
| Section id not found | `scrollToSectionById` returns false |
| Pinned trigger not found on nav click | Plain anchor scroll |
| Render, WebGL or media failure | `SectionErrorBoundary` shows a short message in that area |
| `document.fonts` missing | Refresh still runs on `load` |

## Testing Strategy

- Today: the smoke suite covers the base-path helpers (Property 4) and the 404 route, with gsap, ScrollTrigger and lenis mocked. Properties 1 to 3 and 5 are checked by reading the code.
- To cover them: unit-test `stopLenis` and `startLenis` with a mock instance (Property 1), render `LandingPage` with `matchMedia` set to reduced motion (Property 2), and throw from a child inside a boundary (Property 5). Property-based tests would need `fast-check`, which is not a dependency today.
- Manual: no horizontal scroll at 320, 390, 640, 820, 1024, 1440, 1920 and 2560 px, and a frame-rate profile of the heaviest sections.
