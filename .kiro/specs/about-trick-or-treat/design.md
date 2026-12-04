# Design Document: About and Trick or Treat hand

## Overview

`About.tsx` renders the content from `EVENT.about`. `useAboutTimeline.ts` plays a one-shot entrance. `KeyedVideo.tsx` turns a white-background video into a transparent canvas, with a WebGL path and a CPU path.

## Architecture

```mermaid
flowchart LR
  V["video frame (mp4)"] --> U["texImage2D (flip Y)"]
  U --> S["fragment shader: alpha = 1 - min(r,g,b), boosted by saturation"]
  S --> C[Canvas with premultiplied alpha]
  V -.->|WebGL or shader fails| P["CPU loop on 2D canvas (same math)"]
  P --> C
  V -.->|video error| F["Static fallback card"]
```

Shader math: `at = 1 - min(c)`, `k = smoothstep(uSat.x, uSat.y, sat)`, `a = mix(at, clamp(at * uBoost, 0, 1), k) * smoothstep(0.02, 0.08, at)`. The shader source is ASCII only, because non-ASCII comments broke compilation on ANGLE.

Frame scheduling uses `requestVideoFrameCallback` when available, otherwise `requestAnimationFrame` that skips frames whose `currentTime` has not changed. `shouldKeepRunning = !disposed && !reducedMotion && inView && !document.hidden`, where `inView` comes from an `IntersectionObserver` (threshold 0.01) on the section.

## Components and Interfaces

- `About.tsx`: layout (grid about 1.22fr / 1fr), copy from `EVENT.about`, 18 CSS embers from a deterministic array, ref wiring. Reads `prefers-reduced-motion` and `pointer: fine`.
- `useAboutTimeline.ts`: one ScrollTrigger timeline (`start: "top 70%"`, `once: true`), an optional scrubbed parallax tween and a pointer tilt loop. Exports the timing constants.
- `KeyedVideo.tsx`: hidden `<video>` plus a visible `<canvas>` (720 x 900). Props: `sectionRef`, `reducedMotion`.
- `KeyedVideoDebug.tsx`: leva "About Keying" (`uBoost`, `uSatMin`, `uSatMax`), lazy-loaded.
- `About.css`: layout, ember animation, CSS `view-timeline` parallax inside `@supports`.
- Assets: `public/video/trick-or-treat.mp4` (a straight copy of the source clip) and `public/img/sky-moon.webp`.

## Data Models

`EVENT.about` (`AboutData`) holds `eyebrow`, `title`, `lead`, `cards.trick`, `cards.treat`, `stats` (`to`, `prefix`, `suffix`, `label`), `chips`, `cta` and `fallbackCardTitle`. `KeyingParams` is `{ uBoost, uSatMin, uSatMax }`.

| Constant | Value |
|---|---|
| `ABOUT_TRIGGER_START` | `top 70%` |
| `HAND_ENTRANCE_*` | 1.4 s, `power3.out`, xPercent 18, 6 deg, scale 1.35, blur 12 px |
| `CONTENT_REVEAL_DELAY`, `CONTENT_STAGGER`, `CONTENT_REVEAL_DURATION` | 0.25, 0.25, 0.9 s |
| `CONTENT_START_SCALE`, `CONTENT_START_BLUR_PX` | 1.6, 14 |
| `STAT_COUNT_DURATION` | 1.3 s |
| `HAND_IDLE_FLOAT_Y`, `HAND_IDLE_FLOAT_HALF_DURATION` | 10 px, 3 s |
| `HAND_PARALLAX_DISTANCE` | 40 (+/- 20 px) |
| `HAND_TILT_MAX_DEG` | 4 |
| `KEYED_VIDEO_DEFAULTS` | `uBoost` 2.2, `uSatMin` 0.08, `uSatMax` 0.25 |

The timeline writes stat text straight into the DOM nodes (`textContent`) during the count-up, so counting causes no React renders. Pointer tilt uses a rAF loop that stops itself when the eased value reaches its target.

## Correctness Properties

### Property 1: Stats end on their exact value

*For any* stat in `EVENT.about.stats`, the text shown after the count-up, and in reduced motion from the start, equals `prefix + to + suffix`.

**Validates: Requirements 2.4, 5.1**

### Property 2: White is transparent

*For any* pixel with r = g = b = 1, the keying alpha is 0. `at = 1 - min(c) = 0`, and `smoothstep(0.02, 0.08, 0)` is 0, in both the shader and the CPU path.

**Validates: Requirements 3.2, 3.3**

### Property 3: Playback follows visibility

*For any* moment when the section is offscreen, the tab is hidden or reduced motion is on, the video is paused and no frame callback is pending.

**Validates: Requirements 3.5, 5.2**

### Property 4: Tilt stays within bounds

*For any* pointer position, the target tilt on each axis lies within +/- `HAND_TILT_MAX_DEG` (4 degrees).

**Validates: Requirements 4.3**

## Error Handling

| Failure | Behaviour |
|---|---|
| `animation-timeline` unsupported | GSAP scrub parallax |
| WebGL context, shader or draw error | 2D CPU keying (`renderMode` flips to `2d` and the canvas remounts) |
| Video error | Fallback card, `role="img"`, label "Trick or Treat card" |
| Autoplay blocked | The first keyed frame stays on the canvas |
| Reduced motion | Still frame at 2 s, opacity-only reveal |

Cleanup on unmount: cancel frame callbacks, disconnect the observer, remove listeners, pause the video, then delete the GL texture, buffer, shaders and program and call `WEBGL_lose_context`. The timeline effect kills the timeline, its ScrollTrigger, the float tween and the tilt loop.

## Testing Strategy

- Today: no test renders `<About>` or `<KeyedVideo>`. Properties 1 to 4 are checked by reading the code.
- To cover them: export the keying math as a pure function and unit-test Property 2 on sample pixels; render `<About>` with the gsap mocks and assert Property 1 in reduced motion.
- Manual: keyed edges on Chrome, Firefox and Safari (the shader uses `mediump` precision), and the CPU fallback by forcing `renderMode` to `2d`.
