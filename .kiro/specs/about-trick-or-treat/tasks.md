# Implementation Plan: About and Trick or Treat hand

## Overview

This plan records the About section as built. Tasks 1 to 6 are implemented and marked done. Tasks 7 to 10, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Content and layout
  - [x] 1.1 Two-column layout, copy from `EVENT.about`, stats, chips, CTA
  - [x] 1.2 Graded `sky-moon.webp` background with void fades
  - [x] 1.3 18 CSS embers
  - _Requirements: 1.1, 1.2, 1.3, 1.4_
- [x] 2. Entrance (`useAboutTimeline.ts`)
  - [x] 2.1 One-shot ScrollTrigger at `top 70%`
  - [x] 2.2 Hand entrance and eight-item staggered reveal
  - [x] 2.3 Stat count-up written straight to the DOM
  - [x] 2.4 Idle float after the entrance
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5_
- [x] 3. Keyed video (`KeyedVideo.tsx`)
  - [x] 3.1 WebGL keying shader and premultiplied-alpha canvas
  - [x] 3.2 2D CPU fallback
  - [x] 3.3 Video error fallback card
  - [x] 3.4 `requestVideoFrameCallback` with rAF fallback
  - [x] 3.5 Pause offscreen and on hidden tab; full GL cleanup
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
- [x] 4. Parallax and tilt
  - [x] 4.1 CSS view-timeline parallax inside `@supports`
  - [x] 4.2 GSAP scrub fallback
  - [x] 4.3 Fine-pointer tilt of +/- 4 degrees
  - _Requirements: 4.1, 4.2, 4.3_
- [x] 5. Reduced motion: final stats, opacity-only fade, still video frame at 2 s
  - _Requirements: 5.1, 5.2_
- [x] 6. Debug mode: leva "About Keying" controls
  - _Requirements: 6.1_

## Notes

- Tasks 1 to 6 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3", "5", "6"] },
    { "id": 4, "tasks": ["7", "8", "9", "10"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 7. Add automated tests for `<About>` and `<KeyedVideo>`. Export the keying math as a pure function so it can be tested without a canvas.
- [ ] 8. Record provenance and licence for `public/video/trick-or-treat.mp4` (TODO in `CREDITS.md`).
- [ ] 9. The keyed canvas is a fixed 720 x 900 and ignores device pixel ratio. Check edge softness on a 2x display.
- [ ] 10. Manual check: keyed edges on Chrome, Firefox and Safari (the shader uses `mediump` precision), and the 2D fallback by forcing `renderMode`.
