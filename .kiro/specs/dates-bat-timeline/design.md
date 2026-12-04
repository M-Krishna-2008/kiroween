# Design Document: Dates, bat swarm and timeline

## Overview

`Dates.tsx` owns the clocks and the swarm state. `Timeline.tsx` draws the milestones. `useDatesTimeline.ts` turns scroll into the swarm value `s` and, on desktop, into a pinned horizontal move. `BatSwarm.tsx` paints the transition and the ambient bats from that value.

## Architecture

```mermaid
flowchart LR
  ST1["approach ST: top bottom to top top, scrub 0.9"] -->|"s = progress x 0.55"| REF
  ST2["dates-pin-st: pin, scrub 1.0"] -->|"first 20%: s 0.55 to 1; after: ambientActive"| REF
  ST3["mobile ST: top bottom to bottom 20%"] -->|"0 to 0.32 approach, 0.32 to 0.56 reveal"| REF
  REF["swarmStateRef: targetS, inTransitionBand, ambientActive"] -->|"event kiroween-swarm-wake"| LOOP["BatSwarm rAF loop"]
  LOOP -->|"currentS eases to targetS (speed 11.5)"| DRAW["blackout alpha, transition bats or ambient bats"]
```

The loop stops itself when the tab is hidden or nothing needs drawing (`s` near 0 or 1 and not ambient). Scroll updates dispatch `kiroween-swarm-wake` to restart it.

Pinned timeline (desktop): a normalised timeline of length 10. The header, countdown and viewport reveal at 0.06 + 0.25 x index (scale 1.6 and blur 14 px to 1). The rail draws at 1.0. Nodes pop at 1.25 (`back.out(1.6)`). Track `x` and rail progress scrub from 2 to 10. `calcMaxTravel = max(320, track.scrollWidth - viewport.clientWidth + 48)` and `calcPinDistance = round(maxTravel / (1 - 0.2) x getScrollLengthScale())`. `refreshPriority` is 1.

## Components and Interfaces

- `Dates.tsx`: owns `nowMs` (1 s tick while visible), `markerNowMs` (60 s tick), the reduced-motion flag, the sprite-failure flag and `swarmStateRef`. Builds the countdown with `formatCountdownText()`. Renders `BatSwarm` and the section.
- `Timeline.tsx`: the rail and milestone list. Exports `computeMarkerFraction()`. Private helpers: `getMilestoneStatus()`, `formatVisitorLocalTime()`.
- `useDatesTimeline.ts`: ScrollTriggers and the pinned timeline, scoped with `gsap.matchMedia()`.
- `BatSwarm.tsx`: canvas renderer. Props: `swarmStateRef`, `reducedMotion`, `onNearPass`, `onSpritesFailed`.
- `Dates.css`: `.dates` is `100dvh` with `overflow: clip`. Below 1024 px it becomes auto height with a snap-scrolling strip. Below 640 px the track is a vertical list with the rail on the left. The blackout is `z-index: 48` and the canvas `z-index: 50`.

## Data Models

```ts
interface DateMilestone {
  id: DateMilestoneId; iso: string; endIso?: string; pt: string;
  title: string; text: string; highlight?: boolean;
}
interface BatSwarmState { targetS: number; inTransitionBand: boolean; ambientActive: boolean }
interface BatManifestEntry { file: string; w: number; h: number; source: string }
```

| Constant | File | Value |
|---|---|---|
| `SWARM_APPROACH_END_S` | useDatesTimeline | 0.55 |
| `SWARM_PIN_REVEAL_FRAC` | useDatesTimeline | 0.2 |
| `TIMELINE_ACTIVE_SCREEN_RATIO` | useDatesTimeline | 0.6 |
| `REVEAL_STAGGER_S`, `REVEAL_DURATION_S` | useDatesTimeline | 0.25, 0.9 |
| `SWARM_BLACKOUT_PEAK_S`, `SWARM_BLACKOUT_MAX_ALPHA` | BatSwarm | 0.55, 0.92 |
| `SWARM_LERP_SPEED`, `SWARM_CAMERA_SHAKE_PX` | BatSwarm | 11.5, 3.5 |
| `BAT_COUNT_DESKTOP / TABLET / MOBILE` | BatSwarm | 140 / 60 / 30 |
| `AMBIENT_BAT_COUNT`, near-pass interval | BatSwarm | 10, 12 to 20 s |
| `MAX_DPR` | BatSwarm | 1.5 |
| `COUNTDOWN_TICK_MS`, `MARKER_UPDATE_MS`, `NEAR_PASS_FLICKER_MS` | Dates | 1000, 60000, 500 |

Bat layout is deterministic: an LCG seeded with `0x5a17b2c1 ^ count`. Each bat follows a quadratic Bezier from the bottom centre outward with perspective acceleration, flap, jink and bank. Lane 0 draws the blur sprite. Lanes 1 and 2 add the rim sprite. Sprites are `ImageBitmap`s, closed on cleanup. Status rule: with `endIso`, Completed when now is at or past the end and Live now between start and end; without it, Completed when now is at or past `iso`.

## Correctness Properties

### Property 1: The marker never moves backwards

*For any* times t1 <= t2, `computeMarkerFraction(t1) <= computeMarkerFraction(t2)`. The result is 0 up to the first milestone and 1 from the last.

**Validates: Requirements 3.4**

### Property 2: Status follows the clock

*For any* now and milestone without `endIso`, the status is Completed exactly when now >= `iso`. With `endIso`, it is Completed when now >= end, Live now when start <= now < end, and Upcoming before start.

**Validates: Requirements 1.2**

### Property 3: The countdown targets the next milestone and is never negative

*For any* now before winners and outside the closed window, the countdown counts to the first milestone whose `iso` is greater than now, and the remaining time is clamped at 0.

**Validates: Requirements 3.1, 3.3**

### Property 4: Blackout alpha has one peak

*For any* s in [0, 1], the blackout alpha is at most 0.92, equals 0 at s = 0 and s = 1, and reaches 0.92 at s = 0.55.

**Validates: Requirements 4.2**

### Property 5: Pin length scales with the length scale

*For any* positive `SCROLL_LENGTH_SCALE`, the pin distance is `round(maxTravel / 0.8 x scale)`. It is read from `getScrollLengthScale()` at each refresh.

**Validates: Requirements 5.1**

## Error Handling

| Failure | Behaviour |
|---|---|
| Reduced motion | `BatSwarm` renders nothing, no pin, fade-in only, swipe layout |
| Sprite manifest or sprite load fails | Canvas and curtain hidden, `onSpritesFailed` sets the same fallback as reduced motion |
| `Intl` formatting throws | The Pacific string is shown |
| `dates-pin-st` not found on nav click | Normal anchor scroll |
| Tab hidden | Swarm loop and countdown stop |

## Testing Strategy

- Today: no test renders `<Dates>`. `computeMarkerFraction` is exported. `formatCountdownText`, `formatVisitorLocalTime` and `getMilestoneStatus` are private, so Properties 2 and 3 are checked by reading the code.
- To cover them: export those three functions and test Properties 1 to 3 with `Date.now()` mocked at milestone boundaries (a property-based test would need `fast-check`, which is not a dependency today). Test Property 4 by exporting `computeBlackoutAlpha`.
- Manual: pin length and landing point at 1280, 1440, 1920 and 2560 px wide, and the swipe strip at 1024 px.
