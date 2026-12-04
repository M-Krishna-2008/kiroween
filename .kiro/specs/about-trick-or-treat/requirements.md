# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

`#about` explains the hackathon in two columns. The left column has the pitch, two mini-cards ("The Trick", "The Treat"), four counting stats, three chips and a CTA. The right column shows a hand holding a "Trick or Treat" card. The hand is a video whose white background is removed in real time. Code: `src/sections/About/`.

## Glossary

- **Keying**: turning the white video background into transparency, per pixel, on a canvas.
- **Keyed canvas**: the 720 x 900 canvas that shows the keyed video.
- **Entrance**: the one-shot reveal that plays when the section top reaches 70% of the viewport.
- **Fine pointer**: a primary pointer with hover and precision (`pointer: fine`), usually a mouse.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.

## Requirements

### Requirement 1: Content

**User Story:** As a visitor, I want a short, accurate summary of the event, so that I know what Kiroween is and what I can win.

#### Acceptance Criteria

1. THE SYSTEM SHALL render the eyebrow, title, lead, both mini-cards, stats, chips and CTA from `EVENT.about` in `src/content/event.ts`.
2. THE SYSTEM SHALL show four stats: prize pool `$100K`, `4` categories, `35` days to build, `3` max team size.
3. WHEN the visitor clicks the CTA ("Claim your spot"), THE SYSTEM SHALL scroll to `#register` through the shared `<Button>`.
4. THE SYSTEM SHALL use the `sky-moon.webp` image, graded with the wine palette and faded into `--void`, as a lazy-loaded background.

### Requirement 2: Entrance sequence

**User Story:** As a visitor, I want the section to arrive in order, so that my eye is led from the hand to the text.

#### Acceptance Criteria

1. WHEN the section top reaches 70% of the viewport, THE SYSTEM SHALL play the entrance once.
2. THE SYSTEM SHALL bring the hand in over 1.4 s (`power3.out`) from 18% to the right, rotated 6 degrees, at scale 1.35 and 12 px blur.
3. THE SYSTEM SHALL reveal eight left-column items starting at 0.25 s, 0.25 s apart, each over 0.9 s from scale 1.6 and 14 px blur.
4. WHEN the stats row appears, THE SYSTEM SHALL count each stat from 0 to its value over 1.3 s (`power2.out`).
5. WHEN the entrance completes, THE SYSTEM SHALL float the hand 10 px up and down with a 3 s half-cycle.

### Requirement 3: Keyed video

**User Story:** As a visitor, I want the hand to sit directly on the dark page, so that it looks like a real object and not a video box.

#### Acceptance Criteria

1. THE SYSTEM SHALL play `/video/trick-or-treat.mp4` (muted, looped, inline) in a hidden `<video>` and draw each frame to a 720 x 900 canvas.
2. THE SYSTEM SHALL compute alpha from the lightness of each pixel (white becomes transparent) with a saturation-based boost (defaults: boost 2.2, saturation range 0.08 to 0.25) in a WebGL fragment shader.
3. IF WebGL, shader compilation or the draw call fails, THEN THE SYSTEM SHALL switch to a CPU keying path on a 2D canvas.
4. IF the video fails to load, THEN THE SYSTEM SHALL show a static fallback card titled "TRICK OR TREAT" with an accessible name.
5. WHEN the section is offscreen or the tab is hidden, THE SYSTEM SHALL pause the video and cancel its frame callbacks.

### Requirement 4: Parallax and tilt

**User Story:** As a visitor with a mouse, I want the hand to react to scroll and cursor, so that it feels solid and alive.

#### Acceptance Criteria

1. WHERE CSS `animation-timeline: view()` is supported, THE SYSTEM SHALL move the hand wrapper 20 px up and down with a CSS scroll animation.
2. WHERE it is not supported, THE SYSTEM SHALL do the same with a scrubbed GSAP tween (+/- 20 px).
3. WHERE the primary pointer is fine, THE SYSTEM SHALL tilt the hand up to 4 degrees toward the cursor (perspective 1000 px, eased at 0.1 per frame) and level it when the pointer leaves.

### Requirement 5: Reduced motion

**User Story:** As a visitor who prefers less motion, I want the section to appear without movement, so that I can read it comfortably.

#### Acceptance Criteria

1. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL show final stat values at once, fade the content in over 0.5 s with opacity only, and skip float, tilt and CSS parallax.
2. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL pause the video on a still frame at 2 s.

### Requirement 6: Debug mode

**User Story:** As a developer, I want live keying controls behind `?debug`, so that I can tune the cut-out without editing code.

#### Acceptance Criteria

1. WHEN the URL has `?debug`, THE SYSTEM SHALL lazy-load a leva folder "About Keying" with `uBoost`, `uSatMin` and `uSatMax`, and redraw the canvas every 100 ms.
