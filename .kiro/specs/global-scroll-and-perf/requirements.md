# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

One smooth-scroll engine (Lenis) drives every ScrollTrigger on the landing page. Shared constants set the feel and the length of pinned sections. Every animated part pauses when it is not visible and has a reduced-motion path. A `?debug` mode exposes live tuning. Code: `src/config/`, `src/components/Navbar/useScrollSpy.ts`, `src/App.tsx`.

## Glossary

- **Lenis**: the smooth-scroll library. One instance exists while the landing page is mounted and motion is allowed.
- **Ticker**: `gsap.ticker`, the single animation clock that also advances Lenis.
- **Length scale**: `SCROLL_LENGTH_SCALE` (1.35). Every ScrollTrigger distance is multiplied by it through `getScrollLengthScale()`.
- **Scrub smoothing**: `SCROLL_SCRUB_SMOOTH` (1.0), the scrub trail used by every scrubbed trigger.
- **Pinned trigger**: a ScrollTrigger with a stable id: `dates-pin-st`, `rules-transition-st`.
- **Base path**: the URL prefix from `VITE_BASE_PATH`, for example `/kiroween/` on GitHub Pages.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.
- **Debug mode**: the page is opened with `?debug` in the URL.

## Requirements

### Requirement 1: Lenis and GSAP integration

**User Story:** As a visitor, I want smooth, weighty scrolling that stays in sync with the animations, so that the page feels like one continuous scene.

#### Acceptance Criteria

1. WHILE the landing page is mounted and reduced motion is off, THE SYSTEM SHALL create one Lenis instance with `lerp 0.075`, `wheelMultiplier 0.7`, `touchMultiplier 1`, `syncTouch false`, `smoothWheel true`, `anchors false` and `autoRaf false`.
2. THE SYSTEM SHALL advance Lenis from `gsap.ticker` (`lenis.raf(time x 1000)`), set `gsap.ticker.lagSmoothing(0)` and call `ScrollTrigger.update()` on every Lenis scroll event.
3. WHEN the window loads or fonts are ready, THE SYSTEM SHALL call `ScrollTrigger.refresh()` and `lenis.resize()`.
4. WHEN the URL has a hash on load, THE SYSTEM SHALL scroll to that section 120 ms after fonts are ready, offset by an 84 px navbar.
5. WHEN the landing page unmounts (for example on the 404 route), THE SYSTEM SHALL remove the ticker callback and listeners, destroy Lenis and clear its `html` classes.

### Requirement 2: Shared constants and helpers

**User Story:** As a developer, I want the scroll feel defined in one file, so that I can tune it in one place.

#### Acceptance Criteria

1. THE SYSTEM SHALL export `SCROLL_LERP`, `WHEEL_MULTIPLIER`, `TOUCH_MULTIPLIER`, `SMOOTH_TOUCH`, `DURATION_ANCHOR` (1.8 s), `SCROLL_LENGTH_SCALE` (1.35) and `SCROLL_SCRUB_SMOOTH` (1.0) from `src/config/scroll.ts`.
2. THE SYSTEM SHALL expose `getScrollLengthScale()` for all ScrollTrigger distances, and `updateLenisLiveConfig()` so debug controls can change lerp, wheel multiplier and length scale at runtime (a length change refreshes ScrollTrigger).
3. THE SYSTEM SHALL provide `scrollToPosition`, `scrollToTarget` and ref-counted `stopLenis` and `startLenis` (the mobile menu uses them to lock scroll).
4. WHERE reduced motion is on, THE SYSTEM SHALL scroll natively and instantly instead of through Lenis.

### Requirement 3: Navigation

**User Story:** As a visitor, I want the navbar and buttons to land me on the right spot, so that I never end up in the middle of a transition.

#### Acceptance Criteria

1. THE SYSTEM SHALL scroll to a section with the navbar offset plus 12 px, update the hash with `replaceState` and glide for 1.8 s with `easeInOutCubic`.
2. WHEN the target is `hero`, THE SYSTEM SHALL scroll to 0.
3. WHEN the target is `dates` on desktop with motion, THE SYSTEM SHALL land at 22% of `dates-pin-st`. WHEN it is `rules`, at 72% of `rules-transition-st`. WHEN it is `register`, after `dates-to-reg-st` ends (minus 8% of the viewport height).
4. THE SYSTEM SHALL mark the active nav item from the section crossing 45% of the viewport height. WHEN `rules-transition-st` or `dates-pin-st` is active, THE SYSTEM SHALL mark Rules or Dates directly.
5. THE SYSTEM SHALL provide a skip link to `#main-content`.

### Requirement 4: ScrollTrigger order

**User Story:** As a developer, I want pinned sections to measure in page order, so that pin lengths and landing points stay correct.

#### Acceptance Criteria

1. THE SYSTEM SHALL create these triggers with stable ids and refresh priorities so measurements resolve in page order: `hero-exit-st`, `dates-pin-st` (1), `dates-to-reg-st` (-1), `rules-transition-st` (-2), `footer-poweron-st` (-3). Every `+=` distance SHALL use `getScrollLengthScale()`.

### Requirement 5: Offscreen pausing

**User Story:** As a visitor on a laptop or phone, I want hidden parts of the page to stop working, so that scrolling stays smooth and the battery lasts.

#### Acceptance Criteria

1. WHEN a section is offscreen or the tab is hidden, THE SYSTEM SHALL pause or stop: the Hero 3D `frameloop` and ambient tweens; the About video and its frame callbacks; the Dates countdown interval and swarm loop; the Registration video and bat tide loop; the Rules particle loop; the arcade game loop and the monitor video, clock and grain; the 404 hand loop.

### Requirement 6: Reduced motion

**User Story:** As a visitor who prefers less motion, I want the whole page to respect that, so that I can use it comfortably.

#### Acceptance Criteria

1. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL turn Lenis off and give every section a static or opacity-only path. The Hero skips its intro, Dates and Rules skip their pins, Registration and Dates skip their bat canvases, and the 404 hand stops running.

### Requirement 7: Error isolation

**User Story:** As a visitor, I want a broken effect to affect only its own area, so that the rest of the site still works.

#### Acceptance Criteria

1. THE SYSTEM SHALL wrap the app root, each section, the footer panels and the 404 view in `SectionErrorBoundary`, so a WebGL, media or render failure shows a short message in that area only.

### Requirement 8: Debug mode

**User Story:** As a developer, I want live tuning panels behind a URL flag, so that normal visitors never download them.

#### Acceptance Criteria

1. WHEN the URL has `?debug`, THE SYSTEM SHALL lazy-load leva panels: Hero (hand and timeline), Global Scroll (`SCROLL_LERP`, `WHEEL_MULTIPLIER`, `SCROLL_LENGTH_SCALE`), About Keying, Dates -> Registration, Rules & Cards, and Footer. Standard sessions SHALL NOT load leva.

### Requirement 9: Base path and routing helpers

**User Story:** As a maintainer, I want the site to work under a sub-path such as `/kiroween/`, so that GitHub Pages project sites work.

#### Acceptance Criteria

1. THE SYSTEM SHALL prefix root-relative public URLs with the base path in `withBase()` and leave absolute URLs and `data:` URIs unchanged.
2. THE SYSTEM SHALL remove the base path in `stripBase()` so route checks see `/` and `/404`, and treat `/index.html` as `/`.
3. THE SYSTEM SHALL build browser URLs under the base path in `toAppPath()`, with the base normalised to start and end with `/`.
