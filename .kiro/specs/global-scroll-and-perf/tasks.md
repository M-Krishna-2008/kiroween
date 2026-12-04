# Implementation Plan: Global scroll, performance and debug

## Overview

This plan records the shared scroll, performance and debug setup as built. Tasks 1 to 10 are implemented and marked done. Tasks 11 to 17, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Lenis and ticker (`useLenis.ts`)
  - [x] 1.1 Instance creation with named constants, `autoRaf: false`
  - [x] 1.2 `gsap.ticker` integration and `lagSmoothing(0)`
  - [x] 1.3 `ScrollTrigger.update()` on scroll, refresh on load and fonts
  - [x] 1.4 Initial hash scroll
  - [x] 1.5 Reduced-motion branch and `change` listener
  - [x] 1.6 Full cleanup on unmount
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
- [x] 2. Shared config (`scroll.ts`)
  - [x] 2.1 Constants, `getScrollLengthScale`, `updateLenisLiveConfig`
  - [x] 2.2 `scrollToPosition`, `scrollToTarget`, ref-counted `stopLenis` and `startLenis`
  - _Requirements: 2.1, 2.2, 2.3, 2.4_
- [x] 3. Navigation (`useScrollSpy.ts`, `Navbar.tsx`, `Button.tsx`)
  - [x] 3.1 Section landing rules for hero, dates, register and rules
  - [x] 3.2 Scroll spy with pinned-trigger overrides
  - [x] 3.3 Mobile drawer: focus trap, Escape, outside click, Lenis lock
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5_
- [x] 4. ScrollTrigger ids and refresh priorities across all sections
  - _Requirements: 4.1_
- [x] 5. Offscreen pausing in every animated part (see the table in `design.md`)
  - _Requirements: 5.1_
- [x] 6. Reduced-motion paths in every animated part
  - _Requirements: 6.1_
- [x] 7. Error boundaries at root, section, panel and route level
  - _Requirements: 7.1_
- [x] 8. Base-path helpers and SPA hosting fallbacks
  - _Requirements: 9.1, 9.2, 9.3_
- [x] 9. Debug mode: lazy leva panels, live scroll tuning
  - _Requirements: 8.1_
- [x] 10. Quality gates: `tsc --noEmit`, ESLint and the 10 smoke tests all passed when this spec was written

## Notes

- Tasks 1 to 10 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3"] },
    { "id": 3, "tasks": ["4", "5", "6", "7"] },
    { "id": 4, "tasks": ["8", "9", "10"] },
    { "id": 5, "tasks": ["11", "12", "13", "14", "15", "16", "17"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 11. Add tests for `useLenis`, the `scroll.ts` helpers, `useScrollSpy` and the ScrollTrigger timelines. The test setup mocks gsap, ScrollTrigger and lenis, so only render paths are covered.
- [ ] 12. Measure the 60 fps target. Profile Hero, the Dates swarm, the Registration tide, Rules and the arcade on a mid-range laptop and on a phone.
- [ ] 13. Manual check: no horizontal scroll at 320, 390, 640, 820, 1024, 1440, 1920 and 2560 px. Only `body { overflow-x: clip }` guards this.
- [ ] 14. Re-check the landing points in `useScrollSpy.ts` (22%, 72%, minus 8% of the viewport height) whenever a section timeline changes. They depend on its shape.
- [ ] 15. Replace the several `load` listeners that each call `ScrollTrigger.refresh()` (Lenis hook, Dates, Registration, Rules, Footer) with one shared refresh.
- [ ] 16. Stop scrubbing `filter: blur()` in the Dates pinned reveal. See `dates-bat-timeline`.
- [ ] 17. Rewrite the `README.md` section "How Kiro Was Used". It says the specs and steering were written first and the site was built from them in Antigravity. That contradicts the as-built provenance in `.kiro/` and in `KIRO_USAGE.md`. It also still contains an `[EDIT: ...]` placeholder.
