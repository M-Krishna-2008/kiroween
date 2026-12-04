# Implementation Plan: Rules and coffin cards

## Overview

This plan records the Rules section as built. Tasks 1 to 8 are implemented and marked done. Tasks 9 to 13, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Content and layout (`Rules.tsx`)
  - [x] 1.1 Header, note link and three cards from `EVENT.rules`
  - [x] 1.2 Backdrop layers: graveyard, moon glow, three fog bands, ground mist, cobwebs
  - _Requirements: 1.1, 1.2, 1.3_
- [x] 2. Scroll transition (`useRulesTimeline.ts`)
  - [x] 2.1 Desktop pin `rules-transition-st` after the Registration transition
  - [x] 2.2 Lightning, fog, moon glow, ground mist, cobwebs
  - [x] 2.3 Distant bats and play-once coffin entrance
  - [x] 2.4 Tablet and mobile variant without pin
  - [x] 2.5 Nav landing point at 72% of the pin (`useScrollSpy.ts`)
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.6_
- [x] 3. Coffin card (`CoffinCard.tsx`)
  - [x] 3.1 Front and back faces clipped to `--coffin-clip`
  - [x] 3.2 3D flip timeline, reverse flip, one card open at a time, others dimmed
  - [x] 3.3 Rule line reveal and numeral glow
  - [x] 3.4 Pointer tilt, hover lift, glow
  - [x] 3.5 `aria-pressed` and labels, Escape to close
  - _Requirements: 3.1, 3.2, 3.3, 3.5, 3.6, 3.7, 4.1_
- [x] 4. Particles (`RulesParticlesCanvas.tsx`)
  - [x] 4.1 Capped pool, flip bursts, hover embers, distant bats
  - [x] 4.2 Pause offscreen and on hidden tab
  - _Requirements: 4.2, 4.3, 5.3_
- [x] 5. Mid-flip screen flash, vignette squeeze and background nudge (`Rules.tsx`)
  - _Requirements: 3.4_
- [x] 6. Reduced motion and no-3D crossfade
  - _Requirements: 5.1, 5.2_
- [x] 7. Debug: leva "Rules & Cards"
  - _Requirements: 5.4_
- [x] 8. Test: card renders and toggles `aria-pressed` (`smoke.test.tsx`)
  - _Requirements: 3.7_

## Notes

- Tasks 1 to 8 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2"] },
    { "id": 1, "tasks": ["2.1", "2.2", "2.3", "2.4", "2.5"] },
    { "id": 2, "tasks": ["3.1", "3.2", "3.3", "3.4", "3.5"] },
    { "id": 3, "tasks": ["4.1", "4.2"] },
    { "id": 4, "tasks": ["5", "6", "7", "8"] },
    { "id": 5, "tasks": ["9", "10", "11", "12", "13"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 9. Check screen reader access to the back-face rule text. It sits inside a `<button aria-label="Flip card: ...">`, and ARIA treats button content as presentational, so the rules may not be read. Test with NVDA or VoiceOver and consider a visible text alternative.
- [ ] 10. Add tests for the flip timeline, Escape handling and the scroll transition. The smoke test checks only the `aria-pressed` toggle.
- [ ] 11. Manual check: compare the rule text in `event.ts` with kiroween.devpost.com/rules before Dec 4, 2026. The text is a paraphrase and Devpost wins on any difference.
- [ ] 12. Manual check: the flip on Safari and Firefox (3D transforms with clip-path) and on touch devices where hover does not exist.
- [ ] 13. Record provenance and licence for `coffin-front.webp` and the section backdrops (TODO in `CREDITS.md`).
