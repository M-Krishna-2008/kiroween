# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

`#hero` plays a one-time intro of about 12 seconds. The camera pulls back from a moon close-up to a graveyard scene. A 3D hand crawls in from the right edge and drags the content card into place. The title, tagline, chips, CTA and navbar then reveal in sequence. Code: `src/sections/Hero/`.

## Glossary

- **Hero**: the `#hero` section and everything in `src/sections/Hero/`.
- **Master timeline**: the one GSAP timeline built in `useHeroTimeline.ts`. It runs the whole intro.
- **Camera**: the `.scene-camera` wrapper. It is scaled and moved to fake a camera move.
- **Poster loader**: the `hero-master.webp` layer with the "Awakening the Haunt..." pill, shown until assets are ready.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.
- **Debug mode**: the page is opened with `?debug` in the URL.

## Requirements

### Requirement 1: Loader handoff

**User Story:** As a visitor, I want a loading state that hands off cleanly to the intro, so that I never see half-built layers.

#### Acceptance Criteria

1. WHEN the Hero mounts, THE SYSTEM SHALL show a poster layer (`hero-master.webp` with the pill "Awakening the Haunt...") above the scene.
2. WHEN sky-moon, scene-main, hero-master, foreground-fog, arcade-sprites and both fonts have settled AND the hand model reports ready, THE SYSTEM SHALL hide the poster and start the master timeline.
3. WHEN the viewport is wider than 1920 px, THE SYSTEM SHALL preload `scene-main@2x.webp` instead of `scene-main.webp`.
4. IF assets are still pending after 6000 ms, THEN THE SYSTEM SHALL start the intro anyway.
5. IF fonts are still loading after 3000 ms, THEN THE SYSTEM SHALL stop waiting for them.
6. IF sky-moon fails, THEN THE SYSTEM SHALL skip the moon layer. IF hero-master fails, THEN THE SYSTEM SHALL skip the finale crossfade. IF scene-main fails, THEN THE SYSTEM SHALL use hero-master as the scene image.

### Requirement 2: Camera pull-back

**User Story:** As a visitor, I want a slow cinematic reveal, so that the page feels like a scene and not a banner.

#### Acceptance Criteria

1. WHEN the intro starts, THE SYSTEM SHALL fade in from black over 0.8 s on a moon close-up at camera scale 3.2 (2.4 at max-width 640 px).
2. THE SYSTEM SHALL run four camera phases on the master timeline: moon (0 to 2.8 s, scale to 2.8), castle and fence (2.2 to 3.6 s, scale 2.3), pull-back (3.6 to 7.0 s, scale 1.15), settle (7.0 to 9.0 s, scale 1.0).
3. WHILE the camera scale changes, THE SYSTEM SHALL move the sky layer at 0.85x, the ground layer at 1.15x and the foreground fog at 1.35x of the camera delta.
4. WHEN time reaches 7.8 s, THE SYSTEM SHALL crossfade to `hero-master.webp` over 1.2 s.
5. THE SYSTEM SHALL fly seven inline SVG bats across the moon during phases 1 and 2, except in reduced motion.
6. WHEN the intro completes, THE SYSTEM SHALL run a breathing zoom (1.0 to 1.02, 6 s half-cycle), a finger twitch every 4 to 6 s and a solo bat every 8 to 14 s. WHILE the Hero is offscreen, THE SYSTEM SHALL pause them.
7. THE SYSTEM SHALL end the master timeline at 12.2 s (`INTRO_TOTAL_DURATION`).

### Requirement 3: 3D hand

**User Story:** As a visitor, I want a real 3D hand to pull the card in, so that the reveal has physical weight.

#### Acceptance Criteria

1. THE SYSTEM SHALL lazy-load the React Three Fiber canvas and `public/models/hand.glb` (meshopt, no Draco).
2. WHEN the intro runs, THE SYSTEM SHALL move the hand from 1.12 viewport widths (1.18 on mobile) to 0.22 (0.20 tablet, 0.50 mobile) between 5.6 s and 9.2 s.
3. WHILE the hand moves, THE SYSTEM SHALL add bob, roll and pitch proportional to crawl velocity and play the baked animation clip.
4. WHEN the intro is complete, THE SYSTEM SHALL tilt the hand toward the pointer, except in reduced motion and debug mode.
5. WHEN the Hero is offscreen or the tab is hidden, THE SYSTEM SHALL switch the canvas `frameloop` to `demand`.
6. IF WebGL is unavailable or the canvas throws, THEN THE SYSTEM SHALL remove the canvas and continue with the 2D intro.

### Requirement 4: Card drag and choreography

**User Story:** As a visitor, I want the card to arrive with the hand, so that content appears as part of the story.

#### Acceptance Criteria

1. WHEN the hand starts crawling, THE SYSTEM SHALL slide the card from about 0.9 viewport widths to the right of its rest position to x = 0, trailing the hand by 0.14 s, with a rotation and skew wobble and a `back.out(2.1)` settle. On mobile the card stays at x = 0.
2. WHEN time reaches 7.55 s, THE SYSTEM SHALL reveal the eyebrow, title letters (0.06 s apart), tagline, chips and CTA in 0.3 s steps, each from scale 1.6 and 14 px blur.
3. THE SYSTEM SHALL then reveal the navbar (scale 1.2, 12 px blur), flicker the nav lamp three times and fade in its light cone.

### Requirement 5: Skip, reduced motion and exit scroll

**User Story:** As a visitor who prefers less motion or wants the content now, I want to skip or avoid the intro, so that I can reach the page quickly.

#### Acceptance Criteria

1. WHEN the visitor presses Escape or Space (outside inputs, links and buttons) or clicks "Skip intro", THE SYSTEM SHALL dim through a dark veil (0.22 s in, 0.34 s out) and jump to the final state.
2. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL skip the camera and hand animation, show the final scene and fade the content in over 0.5 s.
3. WHEN the visitor scrolls through the first viewport (scaled by `SCROLL_LENGTH_SCALE`), THE SYSTEM SHALL move the hero stage up 48 px and fade it to 0.32 with scrub.

### Requirement 6: Debug mode

**User Story:** As a developer, I want live tuning controls behind `?debug`, so that I can adjust the hand and the timeline without editing code.

#### Acceptance Criteria

1. WHEN the URL has `?debug`, THE SYSTEM SHALL load leva controls for hand position, rotation, scale, animation speed, scrub mode and timeline progress, enable OrbitControls, and turn off ambient loops and pointer follow.
