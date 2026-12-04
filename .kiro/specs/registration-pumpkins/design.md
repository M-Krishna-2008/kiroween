# Design Document: Registration card and pumpkin mascots

## Overview

`RegistrationForm.tsx` keeps the form state in React and derives one state per field. `PumpkinMascot.tsx` turns that state into a face. `useDatesToRegTransition.ts` scrubs one timeline over the junction with the Dates section. `BatTide.tsx` paints the tide on a canvas from that timeline's progress.

## Architecture

```mermaid
stateDiagram-v2
  [*] --> idle
  idle --> typing: characters entered, invalid
  typing --> happy: value valid
  typing --> angry: blurred and no keystroke for 150 ms
  idle --> angry: blur or submit while empty
  angry --> typing: keystroke
  angry --> happy: value valid
  happy --> typing: edited to invalid
```

Team Size and Track skip `typing`: valid is `happy`, touched and empty is `angry`, otherwise `idle`.

```mermaid
flowchart LR
  A["0.00 to 0.42: Dates content opacity 0.15, y -40, bg 0.12"] --> B["0.00 to 0.44: curtain translateY 104% to -20%, bats rise"]
  B --> C["0.44 to 0.59: blackout hold, opacity 0.96 to 1"]
  C --> D["0.59 to about 0.73: curtain fades out"]
  C --> E["0.59 plus: lantern video opacity flicker, glow, caption"]
```

`dates-to-reg-st` starts at `datesPin.end + 2` on desktop, otherwise at `top 95%`. Its length is `round(innerHeight x 1.2 x getScrollLengthScale())` and `refreshPriority` is -1. It writes `tideStateRef` and dispatches `kiroween-tide-wake`. The `BatTide` loop stops when progress is near 0 or 1 and the trigger is inactive.

## Components and Interfaces

- `Registration.tsx`: layout (video column about 42%, form column about 58%), 14 CSS embers, video playback control, `tideStateRef`, debug config, `BatTide`.
- `RegistrationForm.tsx` (`forwardRef` to the card): values, touched, debounced typing flags, submit state, shake animation, success panel.
- `validation.ts`: `validateName`, `validateEmail`, `validateTeamName`, `validateTeamSize`, `validateTrack`, `resolveTextFieldState`, `getHelperCopy`.
- `PumpkinMascot.tsx`: three stacked `<img>` (happy, angry, thinking), a "?" and five sparkles, preloaded once.
- `BatTide.tsx`: fixed canvas and curtain with an SVG ragged edge. `RegistrationDebug.tsx`: leva "Dates -> Registration".
- Accessibility: labels bound to inputs, `aria-invalid`, `aria-describedby`, `aria-live="polite"` helpers, `role="group"` with `aria-pressed` buttons, `aria-valuenow` on the progress bar, `forced-colors` styles.

## Data Models

```ts
interface RegistrationValues {
  name: string; email: string; teamName: string;
  teamSize: number | null; track: string | null;
}
type PumpkinState = 'idle' | 'typing' | 'angry' | 'happy';
interface BatTideState { progress: number; active: boolean }
```

| Constant | Value |
|---|---|
| `TRANSITION_ZONE_VH`, `DEFAULT_RAGGED_EDGE_PX` | 120, 96 |
| `BAT_COUNT_DESKTOP / TABLET / MOBILE` | 98 / 40 / 20 |
| `BLACKOUT_HOLD`, `IGNITE_DURATION` | 0.15 (blackout 0.44 to 0.59), 0.9 s |
| `FLICKER_STEPS` (opacity) | 0, 0.6, 0.2, 0.9, 0.5, 1 |
| `TYPING_DEBOUNCE_MS`, `SUBMIT_LOADING_MS` | 150, 900 |
| Pumpkin timings | out 0.2 s, in 0.35 s `back.out(2)`, 5 sparkles at 72 degree steps |
| BatTide guardrail | 20 ms frame budget, throttle after 6 frames, x0.72, floor 20, `MAX_DPR` 1.5 |

Media: `pumpkins.webm` then `pumpkins.mp4` (540 x 960, no audio), poster `pumpkins-poster.webp`, mascots `pumpkin-happy.webp`, `pumpkin-angry.webp`, `pumpkin-thinking.webp`. The card reuses `nav-veins.webp`.

## Correctness Properties

### Property 1: Validator rules

*For any* string s, `validateName(s)` is true exactly when the trimmed string has at least 3 characters, matches `^[A-Za-zÀ-ÿ\s'.-]+$` and has at least 3 letters. `validateEmail(s)` is true exactly when the trimmed string matches `^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$`. `validateTeamSize(n)` is true exactly when 1 <= n <= 3, and `validateTrack(t)` exactly when t is one of the four track ids.

**Validates: Requirements 1.2, 1.3, 1.4, 1.5**

### Property 2: Valid and empty text fields

*For any* text, a valid value resolves to `happy`. An empty untouched value resolves to `idle`, and an empty touched value to `angry`.

**Validates: Requirements 2.2, 2.3**

### Property 3: Success needs five valid fields

*For any* form values, the success panel appears only when all five validators pass, and an invalid submit never starts the 900 ms loading state.

**Validates: Requirements 3.2, 3.3**

### Property 4: Curtain position

*For any* progress p in [0, 1], the curtain's `translateY` is `104 - 124 x min(1, p / 0.44)` percent up to p = 0.44 and -20 percent from there on.

**Validates: Requirements 4.2, 4.3**

### Property 5: No data leaves the page

*For any* submission, the form makes no network request and writes no storage.

**Validates: Requirements 3.5**

## Error Handling

| Failure | Behaviour |
|---|---|
| `BatTide` has no 2D context, or sprites fail | `onFallback` adds `registration--fallback-seam` and a `reg-fallback-gradient` |
| Video error | `videoError` shows the poster image |
| Reduced motion | No `BatTide`, poster image, 0.4 s crossfade, instant mascot swap, no shake |
| Invalid submit | Fields marked touched, first invalid control focused |
| Tab hidden or section offscreen | Video paused, tide loop stopped |

## Testing Strategy

- Today: the smoke suite covers Property 1 with example values and renders `<Registration>`. Properties 2 to 5 are checked by reading the code.
- To cover them: add table tests for `resolveTextFieldState`, a submit test with the gsap mocks (Property 3), and export the curtain position as a pure function (Property 4). Property-based tests would need `fast-check`, which is not a dependency today.
- Manual: keyboard-only completion, screen reader announcements (each row has its own live region), and the Dates to Registration landing at 1440x900.
