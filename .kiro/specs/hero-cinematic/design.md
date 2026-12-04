# Design Document: Hero cinematic

## Overview

`Hero.tsx` loads the assets, then hands control to one GSAP master timeline in `useHeroTimeline.ts`. The timeline drives DOM layers directly and writes a shared ref that the React Three Fiber hand reads every frame. Nothing in the intro animates through React state.

## Architecture

```mermaid
flowchart LR
  A[Hero mounts] --> B[Poster loader, preload images and fonts]
  B -->|assetsReady or 6 s| C[useHeroTimeline builds master timeline]
  C --> D[camProxy: scale, origin, rotation drive .scene-camera and parallax layers]
  C --> E[handProxy.crawl -> motionRef -> Hand useFrame]
  C --> F[card x, rotation, skew and staggered reveals]
  C --> G[onComplete: breathing zoom, twitch, solo bat, pointer follow]
  H[IntersectionObserver] -->|heroInView| E
  H -->|heroInView| G
```

The timeline writes `motionRef` (`crawlProgress`, `crawlVelocity`, `animTimeScale`, `twitchBoost`, `isComplete`) in `onUpdate`. `Hand` reads it in `useFrame`. `pointerRef` carries pointer position the other way.

## Components and Interfaces

- `Hero.tsx`: loading state, viewport mode (mobile, tablet, reduced motion, fine pointer), refs, and the layer stack inside `.scene-camera` (sky-moon, sky, ground, hero-master, moon glow, `BatFlock`, atmosphere, foreground fog). Outside it: fade veil, pointer flashlight, lazy 3D canvas layer, `ContentCard`, skip button, poster loader.
- `useHeroTimeline.ts`: the master timeline plus one scrubbed exit tween. Exports every timing constant.
- `HeroCanvas3D.tsx`: R3F `<Canvas>` with camera fov 36 at [0, 0.45, 5.6], ACES tone mapping and `dpr` [1, 1.5] ([1, 1.25] on mobile).
- `Hand.tsx`: `useGLTF(url, false, true)`, baked clip mixer, responsive position and scale, bob, tilt, disposal.
- `Lights.tsx`: ambient, hemisphere, two directional lights (cool blue, `#E0182D`), a point light, `ContactShadows`.
- `ContentCard.tsx`: splits `EVENT.title` into `.hero-title-char` spans. `BatFlock.tsx`: `BAT_CONFIGS` (7 bats).
- `WebGLErrorBoundary` and `checkWebGLSupport()` guard the canvas. `HeroDebugPanel.tsx`: leva.

## Data Models

`HandMotionState` and `PointerState` in `handTypes.ts`. `HAND_DEFAULTS`: posY -0.95, posZ 0.2, rotX 14deg, rotY -82deg, scale 0.72, animSpeed 1.0.

| Constant (`useHeroTimeline.ts`) | Value |
|---|---|
| `FADE_IN_DURATION` | 0.8 s |
| `PHASE1_*` | start 0, 2.8 s, scale 3.2 (2.4 mobile) to 2.8, origin 49% 30%, rotation -1.5deg |
| `PHASE2_*` | start 2.2, 1.4 s, scale 2.3, origin 30% 62% |
| `PHASE3_*` | start 3.6, 3.4 s, scale 1.15, origin 50% 55% |
| `PHASE4_*` | start 7.0, 2.0 s, scale 1.0, `power3.out` |
| `HERO_MASTER_FADE_*` | start 7.8, 1.2 s |
| `PARALLAX_SKY/GROUND/FOG_RATE` | 0.85 / 1.15 / 1.35 |
| `HAND_START`, `HAND_CRAWL_DELAY`, `HAND_CRAWL_DURATION` | 5.0, 0.6, 3.6 s |
| `CARD_DRAG_LAG`, `CARD_SETTLE_DURATION` | 0.14, 0.72 s |
| `REVEAL_OFFSET`, `REVEAL_STAGGER`, `REVEAL_DURATION` | 2.55, 0.3, 0.9 s |
| `REVEAL_START_SCALE`, `REVEAL_START_BLUR_PX` | 1.6, 14 |
| `NAVBAR_REVEAL_START_SCALE`, `NAVBAR_REVEAL_START_BLUR_PX` | 1.2, 12 |
| `BREATH_SCALE_MAX`, `BREATH_HALF_DURATION` | 1.02, 6 s |
| `HAND_REST_EASE_DELAY`, `HAND_REST_TIMESCALE` | 4.2 s, 0.15 |
| `INTRO_TOTAL_DURATION` | 12.2 s |

In `Hero.tsx`: `FONT_PRELOAD_TIMEOUT_MS` 3000 and a 6000 ms loader fallback timer.

## Correctness Properties

### Property 1: The intro always starts

*For any* combination of image, font and model load outcomes, the master timeline is created no later than 6000 ms after the Hero mounts, because the fallback timer forces `done` and `modelReady`.

**Validates: Requirements 1.2, 1.4**

### Property 2: Fixed intro length

*For any* viewport size with motion allowed, the master timeline lasts exactly `INTRO_TOTAL_DURATION` (12.2 s). A 0.5 s spacer ends at 12.2 s and every other tween ends before 10.4 s.

**Validates: Requirements 2.2, 2.7**

### Property 3: The hand follows crawl progress

*For any* crawl progress p in [0, 1], the hand's screen-space x fraction is `start + (end - start) x p`. It is monotone in p and equals the end anchor at p = 1.

**Validates: Requirements 3.2**

### Property 4: Reduced motion never animates the camera

*For any* load outcome with reduced motion on, the timeline animates only veil and content opacity, and `motionRef.isComplete` is true from the first frame.

**Validates: Requirements 5.2**

## Error Handling

| Failure | Behaviour |
|---|---|
| No WebGL or canvas error | Canvas removed, `modelReady` forced true, intro continues |
| Model slow | 6 s timer starts the intro |
| `sky-moon` image fails | Moon layer skipped, scene layers shown at t = 0 |
| `hero-master` fails | Finale crossfade skipped |
| `scene-main` fails | `hero-master.webp` used as the scene image |
| Reduced motion | Static final scene, 0.45 s veil fade, 0.5 s content fade, no bats, hand clip at 0.12x |
| Tab hidden or Hero offscreen | R3F `frameloop` set to `demand`, breathing tween paused, twitch and solo bat timers idle |

Cleanup: the timeline effect kills the timeline, the exit tween and its ScrollTrigger (`hero-exit-st`), the skip timeline and all ambient timers. `Hero` disposes the renderer. `Hand` disposes geometries, materials and textures and stops its `AnimationMixer`.

## Testing Strategy

- Today: `tsc --noEmit`, ESLint and the smoke suite. The smoke suite does not render `<Hero>`, so Properties 1 to 4 are checked by reading the code only.
- To cover them: render `<Hero>` with the existing gsap and ScrollTrigger mocks and assert the fallback timer and the reduced-motion path; read `timeline.duration()` from a real GSAP instance for Property 2.
- Property-based testing would need `fast-check`. It is not a dependency today.
- Manual: intro timing, card drag and hand framing at 1440x900, 1920x1080, 1024 px and 390 px, plus the reduced-motion path.
