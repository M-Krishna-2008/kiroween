# Implementation Plan: Registration card and pumpkin mascots

## Overview

This plan records the Registration section as built. Tasks 1 to 7 are implemented and marked done. Tasks 8 to 13, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Form (`RegistrationForm.tsx`, `validation.ts`)
  - [x] 1.1 Three text fields, segmented team size, four track chips
  - [x] 1.2 Validators and state resolver as pure functions
  - [x] 1.3 Helper copy per state from `EVENT.registration.fields`
  - [x] 1.4 150 ms typing debounce, touched tracking, shake on entering `angry`
  - [x] 1.5 Five-segment progress bar
  - [x] 1.6 Submit: validate all, focus first invalid, 900 ms loading state
  - [x] 1.7 Success panel with summary, Devpost button, note and edit action
  - _Requirements: 1.1, 1.2, 1.3, 1.4, 1.5, 1.6, 2.6, 3.1, 3.2, 3.3, 3.4, 3.5_
- [x] 2. Pumpkin mascots (`PumpkinMascot.tsx`)
  - [x] 2.1 Stacked preloaded faces, swap animations, "?" bob, sparkle burst
  - [x] 2.2 Screen-reader status text and reduced-motion swap
  - _Requirements: 2.1, 2.2, 2.3, 2.4, 2.5, 2.7, 2.8_
- [x] 3. Section (`Registration.tsx`)
  - [x] 3.1 Portrait video with webm and mp4 sources, poster, play only when visible
  - [x] 3.2 Embers, orange glow, caption
  - _Requirements: 5.2, 5.4_
- [x] 4. Transition
  - [x] 4.1 `dates-to-reg-st` scrubbed timeline after the Dates pin (`useDatesToRegTransition.ts`)
  - [x] 4.2 `BatTide` canvas, ragged-edge curtain, frame-budget throttle
  - [x] 4.3 Ignite sequence and caption
  - [x] 4.4 Nav landing point (`useScrollSpy.ts`)
  - _Requirements: 4.1, 4.2, 4.3, 4.4, 4.5, 4.6_
- [x] 5. Fallbacks: seam gradient, poster, reduced motion
  - _Requirements: 5.1, 5.2, 5.3_
- [x] 6. Debug: leva "Dates -> Registration"
- [x] 7. Tests: validators and render in `smoke.test.tsx`
  - _Requirements: 1.2, 1.3, 1.4, 1.5_

## Notes

- Tasks 1 to 7 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- The dependency graph lists every task that has no subtasks. Waves follow the order of the groups above, and the open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1.1", "1.2", "1.3", "1.4", "1.5", "1.6", "1.7"] },
    { "id": 1, "tasks": ["2.1", "2.2"] },
    { "id": 2, "tasks": ["3.1", "3.2"] },
    { "id": 3, "tasks": ["4.1", "4.2", "4.3", "4.4"] },
    { "id": 4, "tasks": ["5", "6", "7"] },
    { "id": 5, "tasks": ["8", "9", "10", "11", "12", "13"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 8. Review the success panel wording. The heading "You're in the crypt, ..." can read as a finished registration, but nothing is sent. The Devpost note below it is easy to miss. If a real endpoint is ever added, it needs server-side validation, a privacy note and error states.
- [ ] 9. Move the success panel labels ("Email", "Team", "Team Size", "Haunted Track") into `event.ts`.
- [ ] 10. Remove the `brightness` values in `FLICKER_STEPS`. They are never applied. Only `opacity` is animated.
- [ ] 11. Add tests for the state machine, the shake and the transition. Only the validators and a render check exist.
- [ ] 12. Record provenance and licence for `public/video/pumpkins.*` and the mascot images (TODO in `CREDITS.md`).
- [ ] 13. Manual check: keyboard-only completion, screen reader announcements, and the Dates to Registration landing at 1440x900.
