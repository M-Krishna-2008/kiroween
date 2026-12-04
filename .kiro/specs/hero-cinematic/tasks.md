# Implementation Plan: Hero cinematic

## Overview

This plan records the Hero as built. Tasks 1 to 6 are implemented and marked done. Tasks 7 to 10, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Loader handoff
  - [x] 1.1 Poster layer with status pill (`Hero.tsx`)
  - [x] 1.2 Preload sky-moon, scene-main (2x above 1920 px), hero-master, foreground-fog, arcade-sprites
  - [x] 1.3 Font preload with 3000 ms cap and 6000 ms global fallback
  - [x] 1.4 Per-layer failure fallbacks (`skyMoonOk`, `sceneMainOk`, `heroMasterOk`)
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6_
- [x] 2. Camera timeline (`useHeroTimeline.ts`)
  - [x] 2.1 Four camera phases driven by a proxy object
  - [x] 2.2 Multi-plane parallax (sky 0.85x, ground 1.15x, fog 1.35x)
  - [x] 2.3 Moon-to-finale crossfade and vignette settle
  - [x] 2.4 Seven-bat SVG flock (`BatFlock.tsx`)
  - [x] 2.5 Ambient loops after the intro: breathing zoom, finger twitch, solo bat
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6, 2.7_
- [x] 3. 3D hand
  - [x] 3.1 Lazy `HeroCanvas3D` with WebGL detection and error boundary
  - [x] 3.2 `Hand.tsx`: GLB with meshopt, baked clip, responsive position and scale, velocity bob
  - [x] 3.3 Pointer tilt after the intro (off in reduced motion and debug)
  - [x] 3.4 `frameloop` demand while offscreen or tab hidden
  - [x] 3.5 Renderer, geometry, material and texture disposal
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6_
- [x] 4. Card drag and reveals
  - [x] 4.1 Card x from 0.9 viewport widths to 0 with wobble and settle (desktop and tablet)
  - [x] 4.2 Title letters, tagline, chips and CTA stagger
  - [x] 4.3 Navbar reveal and lamp flicker (shares refs with `Navbar` and `Lamp`)
  - _Requirements: 4.1, 4.2, 4.3_
- [x] 5. Skip, reduced motion, exit
  - [x] 5.1 Escape, Space and "Skip intro" button with veil dissolve
  - [x] 5.2 Reduced-motion path
  - [x] 5.3 Scrubbed exit tween `hero-exit-st` (length uses `getScrollLengthScale()`)
  - _Requirements: 5.1, 5.2, 5.3_
- [x] 6. Debug mode: `HeroDebugPanel` (leva, scrub mode, timeline progress), OrbitControls
  - _Requirements: 6.1_

## Notes

- Tasks 1 to 6 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3"] },
    { "id": 4, "tasks": ["5.1", "5.2", "5.3", "6"] },
    { "id": 5, "tasks": ["7", "8", "9", "10"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 7. Add an automated test that renders `<Hero>`. The smoke suite covers Registration, Rules, Footer, NotFound and App routing only.
- [ ] 8. Manual check: intro timing, card drag and hand framing at 1440x900, 1920x1080, 1024 px and 390 px, plus the reduced-motion path. There is no visual regression test.
- [ ] 9. Fix the comment in `useHeroTimeline.ts` that says the intro is padded to 12.0 s. `INTRO_TOTAL_DURATION` is 12.2.
- [ ] 10. Record creator and licence for `public/models/hand.glb` (TODO in `CREDITS.md`). Rename its source file in `assets/` as described in `content-and-ip-rules.md`.
