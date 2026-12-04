# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

Any path other than the home path shows a playful dead-end page: a giant `4 [skull] 4`, a heading, a "Back home" button and a small hand that runs along the floor and runs away from the cursor. Code: `src/pages/` and the routing in `src/App.tsx`.

## Glossary

- **404 view**: the lazy-loaded `NotFound` page.
- **Skull zero**: the SVG skull that is the middle "0" of the 404. It is a button.
- **Hand brain**: the state machine that moves the running hand (PATROL, ALERT, FLEE, CORNERED, CAUGHT, RECOVER).
- **Taunt**: a line of speech shown in the shared speech bubble.
- **Catch**: a click or tap on the hand.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.

## Requirements

### Requirement 1: Routing and document

**User Story:** As a visitor who follows a broken link, I want a clear way back, so that I do not leave the site.

#### Acceptance Criteria

1. WHEN the path (after removing the configured base) is not `/` and not `/index.html`, THE SYSTEM SHALL render the lazy-loaded 404 view in its own error boundary.
2. THE SYSTEM SHALL handle `popstate` so browser back and forward switch between the landing page and the 404 view.
3. WHEN the visitor activates "Back home" or the top-left wordmark, THE SYSTEM SHALL `pushState` to the base path, scroll to the top and refresh ScrollTrigger on the next frame.
4. WHILE the 404 view is mounted, THE SYSTEM SHALL set `document.title` to "404 | Lost in the crypt" and `<meta name="robots" content="noindex">`, and restore the previous values on unmount.
5. THE SYSTEM SHALL provide a skip link to the main content and a `h1` with the 404 heading.
6. WHERE the site is hosted on GitHub Pages, Vercel or Netlify, THE SYSTEM SHALL serve `index.html` for unknown paths (`404.html` copy, `vercel.json` rewrite, `public/_redirects`).

### Requirement 2: Skull zero

**User Story:** As a visitor, I want the skull to watch me and react when I poke it, so that the error page has personality.

#### Acceptance Criteria

1. THE SYSTEM SHALL draw an SVG skull as the middle "0", exposed as a button labelled "Poke the skull".
2. WHILE the pointer moves, THE SYSTEM SHALL move both pupils toward it (eased 0.25 s, radius 11 x 8.5 units), tilt the head up to 4 degrees and shift it up to 6 px.
3. THE SYSTEM SHALL blink every 3 to 6 s for 120 ms. WHEN there has been no input for 3 s, THE SYSTEM SHALL let the eyes wander every 1.5 s.
4. WHEN the visitor clicks the skull, THE SYSTEM SHALL show the next of five taunt lines in order, clatter the jaw, shake the head and flare the eyes for 520 ms.
5. WHEN the visitor clicks the skull 5 times within 4 s, THE SYSTEM SHALL turn it angry for 1.8 s, say "ENOUGH.", flash the page and wiggle the "Back home" button (0.48 s).
6. WHILE the hand is fleeing or cornered, THE SYSTEM SHALL make the skull watch the hand. WHEN the hand is caught, THE SYSTEM SHALL make the skull flinch and look back at the cursor.

### Requirement 3: Running hand

**User Story:** As a visitor, I want something to play with on an error page, so that a dead end is fun.

#### Acceptance Criteria

1. THE SYSTEM SHALL animate a four-frame run cycle (`hand-run.webp`) at 10 fps (up to 18 fps while fleeing) along a floor strip, flipping to face its direction.
2. WHILE nothing is near, THE SYSTEM SHALL patrol at 185 px/s and pause 0.6 s at each end.
3. WHEN the pointer comes within 240 px, THE SYSTEM SHALL hop and turn to face it. WHEN the pointer is within 170 px or rushes at 600 px/s or more, THE SYSTEM SHALL flee away from it at 260 to 720 px/s depending on urgency.
4. WHEN the hand is pinned against an end for 700 ms, THE SYSTEM SHALL pick one of three reactions, never the same twice in a row: jump over the cursor (saying "Not today!"), play dead, or threaten and then dash away.
5. WHEN the visitor clicks or taps the hand, THE SYSTEM SHALL squash it, show a random taunt (not the same twice in a row) and hold it for 1.2 s. WHEN it is the fifth catch, THE SYSTEM SHALL seat it next to the CTA for 3 s and say "Fine. You win. Now go home."
6. WHEN a catch ends, THE SYSTEM SHALL brush the hand off, with a 20% chance of 0.8 s dizzy stars, run at 440 px/s and settle back into patrol after 2.5 s without the cursor within 240 px.
7. THE SYSTEM SHALL show every taunt in one viewport-clamped bubble (pop 0.28 s, hold 1.6 s, fade 0.24 s) inside a polite live region.
8. IF the hand image fails to load, THEN THE SYSTEM SHALL hide the hand track and keep the rest of the page working.

### Requirement 4: Reduced motion, touch and pausing

**User Story:** As a visitor on a touch device or with reduced motion, I want the page to stay usable and calm, so that it works for me too.

#### Acceptance Criteria

1. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL not run the hand loop. The hand stays still, shows a "scared" pose when the pointer is within 240 px and a "caught" pose for 1.2 s after a click. The skull eyes follow with a 0.08 s ease and the head stays still.
2. WHEN a touch starts on the hand, THE SYSTEM SHALL ignore pointer-based fleeing for 220 ms so a tap counts as a catch. Touch moves feed the same pointer model.
3. WHILE the tab is hidden or the page is offscreen, THE SYSTEM SHALL stop the hand loop and the pointer listeners.
4. THE SYSTEM SHALL support keyboard play through the native skull and hand buttons (Tab, Enter, Space). There are no custom shortcuts.
