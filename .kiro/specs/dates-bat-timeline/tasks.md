# Implementation Plan: Dates, bat swarm and timeline

## Overview

This plan records the Dates section as built. Tasks 1 to 6 are implemented and marked done. Tasks 7 to 12, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Milestones (`Timeline.tsx`)
  - [x] 1.1 Six cards from `EVENT.dates`, alternating above and below the rail
  - [x] 1.2 Status chips from `Date.now()`, judging range progress bar
  - [x] 1.3 Deadline ribbon and Open Devpost button
  - [x] 1.4 Visitor-local time with `Intl` and Pacific fallback
  - [x] 1.5 "You are here" marker (`computeMarkerFraction`)
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 2.1, 2.2, 2.3, 3.4_
- [x] 2. Countdown (`Dates.tsx`)
  - [x] 2.1 Next-milestone countdown with urgent style and closed and winners states
  - [x] 2.2 1 s and 60 s ticks only while visible and tab active
  - _Requirements: 3.1, 3.2, 3.3, 3.5_
- [x] 3. Bat swarm (`BatSwarm.tsx`)
  - [x] 3.1 Manifest and sprite loading as `ImageBitmap` (main, blur, rim)
  - [x] 3.2 Transition swarm with blackout curtain, flash and camera shake
  - [x] 3.3 Ambient swarm and near-pass glow flicker
  - [x] 3.4 Self-stopping loop woken by `kiroween-swarm-wake`
  - [x] 3.5 Sprite failure callback
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5_
- [x] 4. Scroll choreography (`useDatesTimeline.ts`)
  - [x] 4.1 Desktop pin with reveal and horizontal scrub (`dates-pin-st`)
  - [x] 4.2 Approach trigger and tablet and mobile triggers without pin
  - [x] 4.3 Active card tracking and nav landing at 22% of the pin (`useScrollSpy.ts`)
  - _Requirements: 5.1, 5.2, 5.3, 5.4_
- [x] 5. Layouts: swipe strip at 1024 px, vertical list at 640 px
  - _Requirements: 5.2_
- [x] 6. Reduced motion and failure fallback
  - _Requirements: 6.1_

## Notes

- Tasks 1 to 6 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3"] },
    { "id": 4, "tasks": ["5", "6"] },
    { "id": 5, "tasks": ["7", "8", "9", "10", "11", "12"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 7. Stop scrubbing `filter: blur()` in the pinned reveal (`useDatesTimeline.ts`). It breaks the transform and opacity-only rule in `motion-performance.md`.
- [ ] 8. Move UI strings that bypass `event.ts` into it: "Submissions closed. Judging begins Dec 16" and "Winners announced" (`Dates.tsx`); "Completed", "Live now", "Upcoming", "Your time:", "You are here" and the judging range dates and aria-label (`Timeline.tsx`).
- [ ] 9. Remove the unused export `SWARM_REVEAL_END_FACTOR`.
- [ ] 10. Use `SCROLL_SCRUB_SMOOTH` instead of the literal `scrub: 0.9` in the approach and mobile swarm triggers.
- [ ] 11. Add tests for `formatCountdownText`, `formatVisitorLocalTime` and `getMilestoneStatus`. They are private today, so export them first. Only `computeMarkerFraction` is exported.
- [ ] 12. Manual check: pin length and landing point at 1280, 1440, 1920 and 2560 px wide, and the swipe strip at 1024 px.
