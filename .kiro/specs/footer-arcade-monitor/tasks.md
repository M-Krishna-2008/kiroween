# Implementation Plan: Footer, arcade cabinet and security monitor

## Overview

This plan records the Footer as built. Tasks 1 to 6 are implemented and marked done. Tasks 7 to 13, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Footer shell (`Footer.tsx`)
  - [x] 1.1 Three-column grid, plaque, links, chips, credits, copyright
  - [x] 1.2 Explore links through `scrollToSectionById`
  - [x] 1.3 404 button with base-aware href and client-side navigation
  - [x] 1.4 Lazy panels with `SectionErrorBoundary` and `inView` observer
  - _Requirements: 2.1, 2.2, 2.3, 5.1_
- [x] 2. Power-on transition (`useFooterTimeline.ts`)
  - [x] 2.1 Ground line, CRT boot for cabinet and monitor, marquee flicker, info fade-up
  - [x] 2.2 `bootReady` handshake with the panels
  - [x] 2.3 Reduced-motion fade
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5_
- [x] 3. Arcade (`ArcadeCabinet.tsx`, `arcadeLogic.ts`, `arcadeMaze.ts`)
  - [x] 3.1 Maze, pellets, potions, cherries, wrap tunnel, ghost house
  - [x] 3.2 Three ghost behaviours, levels, lives, scoring
  - [x] 3.3 Keyboard, swipe and D-pad controls
  - [x] 3.4 Skins and high score in `localStorage`
  - [x] 3.5 Pause on blur, offscreen and hidden tab
  - [x] 3.6 Dev-only BFS check of maze reachability
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.7, 3.8, 3.9_
- [x] 4. Monitor (`SecurityMonitor.tsx`)
  - [x] 4.1 Camera switching, static bursts, glitch button, mute logic
  - [x] 4.2 Procedural grain canvas and live clock
  - [x] 4.3 Poster and NO SIGNAL fallback when `FEED_SRC` is empty
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6, 4.7_
- [x] 5. Debug: leva "Footer · Arcade & Monitor"
- [x] 6. Tests: maze geometry and reachability, scoring, lives, footer render with lazy panels
  - _Requirements: 3.1, 3.2, 3.3, 3.4_

## Notes

- Tasks 1 to 6 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5", "3.6"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3"] },
    { "id": 4, "tasks": ["5", "6"] },
    { "id": 5, "tasks": ["7", "8", "9", "10", "11", "12", "13"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 7. Add an original team-owned clip as `FEED_SRC`, or relabel the camera. It is empty, so CAM 04 (LIVE) shows the poster and "NO SIGNAL". TODO in `event.ts` and `CREDITS.md`.
- [ ] 8. Rename the arcade skin ids that use a franchise-derived `pac-` prefix (`event.ts`, `ArcadeCabinet.tsx`, `arcadeSprites.json`, `scripts/assets.mjs`) and map old `localStorage` values. See `content-and-ip-rules.md`.
- [ ] 9. Decide whether the monitor keeps its system monospace font. It is an exception to `--f-main` in `design-system.md`.
- [ ] 10. Remove the unused export `FOOTER_TRANSITION_ZONE_VH`. The trigger ends at `bottom bottom`.
- [ ] 11. Move inline strings into `event.ts`: footer link labels ("Explore", "Resources", "Devpost Hub", "Official Rules", "Starter Resources", "Discord"), arcade HUD labels and a few monitor tooltips.
- [ ] 12. Add tests that run the game loop and the monitor controls. Only pure logic and a render check exist.
- [ ] 13. Manual check: play through a level on desktop and on touch, and check that keyboard focus does not trap page scroll after Escape.
