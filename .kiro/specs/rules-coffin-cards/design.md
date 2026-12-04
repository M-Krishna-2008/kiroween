# Design Document: Rules and coffin cards

## Overview

`Rules.tsx` is the section shell. It owns which card is open. `useRulesTimeline.ts` scrubs the atmosphere and plays the coffin entrance. `CoffinCard.tsx` owns the 3D flip. `RulesParticlesCanvas.tsx` draws every particle on one canvas.

## Architecture

```mermaid
flowchart LR
  S["rules-transition-st (pin on desktop, scrub 1.0)"] --> P1["0.02 to 0.30: lightning x2, graveyard to 35%"]
  S --> P2["0.20 to 0.68: fog layers, moon glow, ground mist"]
  S --> P3["0.55 to 0.96: cobwebs"]
  S -->|progress 0.5| B["triggerDistantBats()"]
  S -->|progress 0.56| C["coffin entrance (play once)"]
```

Start on desktop is `max(section top, dates-to-reg-st.end + 12)`. `refreshPriority` is -2. Zone length is `round(innerHeight x 1.10 x getScrollLengthScale())`.

```mermaid
stateDiagram-v2
  [*] --> Closed
  Closed --> Opening: click, Enter or Space
  Opening --> Open: 1.3 s timeline ends
  Open --> Closing: click or Escape
  Closing --> Closed: 0.65 s
```

Opening timeline, scaled by `flipDurationS / 1.3` with a minimum of 0.5: squash to scale 0.97 and z -16 (0.12 s); launch to z 220 and scale 1.06 with `rotationY` 0 to 180 (`back.out(1.4)`) and a `rotationZ` wobble (0.78 s); mid-burst callback at 0.36 s; settle with scale 1.02 then 1 (0.40 s); then the rule lines and numeral. `will-change: transform` is set only during the flip.

## Components and Interfaces

- `Rules.tsx`: layers (graveyard from `scene-main.webp`, moon glow, three fog bands, ground mist, `sky-webs.webp` cobwebs, lightning, flip flash, flip vignette), the particle canvas, header and deck. State: `openCardId`, `isAnimating` (a counter ref avoids races).
- `useRulesTimeline.ts`: scrubbed ScrollTrigger plus a one-shot coffin entrance timeline, scoped with `gsap.matchMedia()`.
- `CoffinCard.tsx`: a `<button>` containing a tilt wrapper, a dim wrapper, a 3D card with front and back faces, a ground shadow and a glow. Props include `isFlipped`, `anyFlipped`, `isAnimating`, `reducedMotion`, `finePointer`, `maxTiltDeg`, `flipDurationS` and callbacks `onRequestToggle`, `onFlipPhaseStart`, `onFlipPhaseEnd`, `onMidFlipBurst`, `onHoverChange`.
- `RulesParticlesCanvas.tsx`: imperative handle `{ emitFlipBurst, setHoverTarget, triggerDistantBats }`. Pool capped by `limitRef`. When full, the oldest ember is evicted first, then the oldest particle. Only the first 8 bat sprites are decoded.
- `RulesDebug.tsx`: leva "Rules & Cards".
- Rendering: the shape is `--coffin-clip` (a 6-point polygon in `index.css`) on both faces. The SVG hex frame on the back uses `viewBox 0 0 846 1489`. The front uses `coffin-front.webp` with a 1280 w `@2x` source in `srcset`, decoded ahead by `preDecodeCoffinFront()`. Pointer tilt uses `gsap.quickTo`. The pointer glow uses CSS variables `--mx` and `--my`.

## Data Models

```ts
interface RuleCard {
  id: 'build' | 'ship' | 'show'; numeral: 'I' | 'II' | 'III';
  title: 'BUILD' | 'SHIP' | 'SHOW'; counter: '1 / 3' | '2 / 3' | '3 / 3';
  icon: 'hammer' | 'anchor' | 'eye'; items: readonly string[];
}
```

| Constant | Value |
|---|---|
| `RULES_TRANSITION_ZONE_VH` | 110 |
| `LIGHTNING_FLASH_S`, `GRAVEYARD_SETTLE_OPACITY` | 0.12, 0.35 |
| `COFFIN_RISE_Y_PX`, `_ROTX_DEG`, `_BLUR_PX` | 120, 18, 10 |
| `COFFIN_RISE_STAGGER_S`, `COFFIN_RISE_DURATION_S` | 0.18, 0.92 |
| `FLIP_ANTICIPATION_S`, `FLIP_LAUNCH_S`, `FLIP_SETTLE_THUD_S` | 0.12, 0.78, 0.40 |
| `FLIP_MID_BURST_AT_S`, `FLIP_REVERSE_S`, `RULE_LINE_STAGGER_S` | 0.36, 0.65, 0.1 |
| `DEFAULT_MAX_TILT_DEG`, `HOVER_LIFT_Z_PX`, `HOVER_LIFT_Y_PX` | 10, 40, -10 |
| `FLIP_CAMERA_PUSH_Z_PX`, `FLIP_CAMERA_SCALE` | 220, 1.06 |
| `OTHER_CARD_DIM_BRIGHTNESS`, `OTHER_CARD_PUSH_Z_PX` | 0.55, -60 |
| `RULES_MAX_PARTICLES`, burst count, distant bats | 60, 26, 6 |
| `REDUCED_MOTION_FADE_S`, `REDUCED_MOTION_CROSSFADE_S` | 0.4, 0.3 |

## Correctness Properties

### Property 1: One card open

*For any* sequence of toggle requests, `openCardId` holds at most one id. Requesting the open card closes it, and requesting another card replaces it.

**Validates: Requirements 3.2, 3.6**

### Property 2: Clicks are ignored mid-flip

*For any* click that arrives while `isAnimating` is true, `onRequestToggle` is not called.

**Validates: Requirements 3.1**

### Property 3: Default flip length

*For any* default configuration, anticipation, launch and settle add up to 1.30 s (0.12 + 0.78 + 0.40). A different `flipDurationS` scales all three by `max(0.5, flipDurationS / 1.3)`.

**Validates: Requirements 3.3**

### Property 4: The entrance and the bats play once

*For any* scroll path across the thresholds, the coffin entrance and the distant bats run at most once per timeline setup, guarded by `coffinsRevealed` and `batsTriggered`. Scrolling back up and down again does not replay them.

**Validates: Requirements 2.3, 2.4**

### Property 5: The particle pool is capped

*For any* number of emitted particles, the pool never holds more than `min(60, max(8, maxParticles))`.

**Validates: Requirements 4.3**

## Error Handling

| Condition | Behaviour |
|---|---|
| `prefers-reduced-motion` | Opacity fades only, no pin, no particles, crossfade flip |
| No `preserve-3d` or `perspective` | Crossfade flip |
| Bat manifest or sprites fail | Bats skipped silently, embers and wisps stay |
| Tablet and mobile | No pin, shorter zone, earlier thresholds |
| Section offscreen or tab hidden | Particle loop stops |

Cleanup: flip timelines killed, `quickTo` tweens killed, `ImageBitmap`s closed, rAF cancelled, observers disconnected, inline styles cleared with `clearProps`.

## Testing Strategy

- Today: the smoke suite renders `<Rules>` and checks that a card toggles `aria-pressed`. Properties 2 to 5 are checked by reading the code.
- To cover them: add a test that clicks during a mocked animation (Property 2), export the particle push as a pure function (Property 5), and test the scale formula (Property 3). Property-based tests would need `fast-check`, which is not a dependency today.
- Manual: the flip on Safari and Firefox (3D transforms with clip-path), touch devices without hover, and a screen reader on the back faces.
