# Implementation Plan: 404 crypt page

## Overview

This plan records the 404 page as built. Tasks 1 to 7 are implemented and marked done. Tasks 8 to 12, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Routing (`App.tsx`, `config/paths.ts`)
  - [x] 1.1 Base-aware `stripBase`, `toAppPath`, `withBase`
  - [x] 1.2 `popstate`, `pushState` navigation, scroll reset and ScrollTrigger refresh
  - [x] 1.3 Lazy `NotFound` chunk with error boundary
  - [x] 1.4 Hosting fallbacks: `404.html` copy, `vercel.json`, `_redirects`, `.nojekyll`
  - _Requirements: 1.1, 1.2, 1.3, 1.6_
- [x] 2. Page shell (`NotFound.tsx`)
  - [x] 2.1 Crypt background, embers, cobwebs, heading, body, "Back home" button, wordmark link
  - [x] 2.2 Document title and `noindex` meta set and restored
  - [x] 2.3 Skip link and `h1`
  - _Requirements: 1.3, 1.4, 1.5_
- [x] 3. Skull zero (`SkullZero.tsx`)
  - [x] 3.1 Eye tracking with `quickTo`, head tilt and shift
  - [x] 3.2 Blink, idle wander, jaw clatter, flinch, flare
  - [x] 3.3 Ordered taunts and five-click angry state
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
- [x] 4. Hand brain
  - [x] 4.1 Sprite atlas loader and frame stepping
  - [x] 4.2 PATROL, ALERT, FLEE, CORNERED (jump, dead, threaten, dash), CAUGHT, RECOVER
  - [x] 4.3 Fifth-catch easter egg beside the CTA
  - [x] 4.4 Skull and hand gaze coupling
  - _Requirements: 3.1, 3.2, 3.3, 3.4, 3.5, 3.6, 3.8_
- [x] 5. Taunt bubble (`TauntBubble.tsx`): viewport clamp, tail, live region
  - _Requirements: 3.7_
- [x] 6. Reduced motion, touch handling, tab and offscreen pausing, image failure fallback
  - _Requirements: 3.8, 4.1, 4.2, 4.3, 4.4_
- [x] 7. Tests: skull click taunt, hand patrol, flee, catch, router fallback for unknown paths and base path helpers (`smoke.test.tsx`)
  - _Requirements: 1.1, 2.4, 3.5_

## Notes

- Tasks 1 to 7 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3", "4.4"] },
    { "id": 4, "tasks": ["5", "6", "7"] },
    { "id": 5, "tasks": ["8", "9", "10", "11", "12"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 8. Fix the README. It says the 404 has "keyboard shortcuts". The code has none beyond native button activation. Either correct the README or add shortcuts.
- [ ] 9. Remove the redundant `role="button"` on the `<button>` in `SkullZero.tsx`.
- [ ] 10. Move the 404 strings that sit in `NotFound.tsx` ("404 | Lost in the crypt", "Skip to content") into `event.ts`.
- [ ] 11. Record provenance and licence for `public/img/crypt-bg.webp` and `hand-run.webp` (TODO in `CREDITS.md`).
- [ ] 12. Manual check: a tap on a fleeing hand on a real touch device, and reduced-motion mode with a screen reader.
