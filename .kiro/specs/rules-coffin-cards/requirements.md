# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

`#rules` ("The Rules of the Crypt") follows the Registration blackout with a lightning strike, drifting fog and a graveyard. Three hexagonal coffin cards (BUILD, SHIP, SHOW) rise out of the mist. Clicking a card flips it in 3D to show its rules. Code: `src/sections/Rules/`.

## Glossary

- **Coffin card**: one of the three `CoffinCard` buttons. Front face is the coffin illustration, back face is the engraved rules panel.
- **Flip**: the 3D turn from front to back, or back to front.
- **Pin progress**: the 0 to 1 progress of the `rules-transition-st` ScrollTrigger.
- **Atmosphere**: the graveyard image, lightning overlay, three fog bands, moon glow, ground mist and cobwebs behind the cards.
- **Particle canvas**: the single 2D canvas for embers, wisps and bats.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.

## Requirements

### Requirement 1: Content

**User Story:** As a participant, I want the key rules on three cards, so that I know what to build, ship and show.

#### Acceptance Criteria

1. THE SYSTEM SHALL render the title, subtitle ("Three cards. Break none.") and three cards from `EVENT.rules`: I BUILD (hammer, 1 / 3), II SHIP (anchor, 2 / 3), III SHOW (eye, 3 / 3), each with four rule lines.
2. THE SYSTEM SHALL show the note "Verify final rules on" with a link to `kiroween.devpost.com` that opens in a new tab with `rel="noopener noreferrer"`.
3. THE SYSTEM SHALL show each card front as the coffin illustration with its numeral and title, and each back as an engraved panel clipped to the same hexagon.

### Requirement 2: Lightning, fog and coffin entrance

**User Story:** As a visitor, I want the section to arrive as a scene, so that the rules feel like a ritual and not a list.

#### Acceptance Criteria

1. WHERE the viewport is wider than 1024 px, THE SYSTEM SHALL pin the section (`rules-transition-st`) for 110vh times `SCROLL_LENGTH_SCALE`, starting no earlier than 12 px after the Dates to Registration transition ends.
2. WHILE the pin scrubs, THE SYSTEM SHALL: flash the graveyard silhouette twice with a lightning overlay and settle it at 35% opacity (0.02 to 0.3); drift three fog layers in alternating directions and raise a red moon glow and ground mist (0.2 to 0.68); fade in corner cobwebs (0.55 to 0.96).
3. WHEN pin progress reaches 0.5, THE SYSTEM SHALL send six distant bats across the top of the section.
4. WHEN pin progress reaches 0.56, THE SYSTEM SHALL play the coffin entrance once: the header fades down into place, and the cards rise 120 px from 18 degrees tilt and 10 px blur, 0.18 s apart over 0.92 s.
5. WHERE the viewport is 1024 px or narrower, THE SYSTEM SHALL not pin. It scrubs the same atmosphere from `top 68%` over 0.82 viewport heights (times the scale) and triggers bats at 0.42 and coffins at 0.45.
6. WHEN the visitor navigates to Rules from the navbar on desktop, THE SYSTEM SHALL land at 72% of the pin, after the coffins have risen.

### Requirement 3: Flip interaction

**User Story:** As a participant, I want to open a card and read its rules, so that I can check each requirement.

#### Acceptance Criteria

1. WHEN the visitor clicks or presses Enter or Space on a card, THE SYSTEM SHALL flip it. WHILE a flip animation runs, THE SYSTEM SHALL ignore further clicks.
2. THE SYSTEM SHALL keep at most one card open. Opening a card dims the others to 55% brightness and pushes them 60 px back.
3. THE SYSTEM SHALL play the flip in about 1.3 s: anticipation squash (0.12 s), launch toward the camera with a 180 degree turn and a wobble (0.78 s), a settle thud (0.40 s).
4. WHEN the flip reaches 0.36 s, THE SYSTEM SHALL emit a burst of 26 particles from the card, flash a crimson overlay (peak opacity 0.25), squeeze a vignette and nudge the background.
5. THE SYSTEM SHALL reveal the rule lines one by one, 0.1 s apart, with an underline sweep and a glowing numeral.
6. WHEN the visitor clicks an open card or presses Escape while no animation runs, THE SYSTEM SHALL flip it back in about 0.65 s.
7. THE SYSTEM SHALL expose each card as a button with `aria-pressed` and the label "Flip card: Build", "Flip card: Ship" or "Flip card: Show".

### Requirement 4: Hover and particles

**User Story:** As a visitor with a mouse, I want the cards to respond to my cursor, so that they feel like physical objects.

#### Acceptance Criteria

1. WHERE the pointer is fine, THE SYSTEM SHALL tilt a hovered card up to 10 degrees toward the pointer, lift it 40 px toward the camera and 10 px up, move a glow with the pointer and shift the card shadow.
2. WHILE a card is hovered, THE SYSTEM SHALL emit rising embers from its base.
3. THE SYSTEM SHALL draw all particles on one 2D canvas capped at 60 particles and a device pixel ratio of 1.5, and pause it while the section is offscreen or the tab is hidden.

### Requirement 5: Reduced motion and fallbacks

**User Story:** As a visitor with reduced motion or an older browser, I want the cards to work without the 3D effects, so that I can still read the rules.

#### Acceptance Criteria

1. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL fade the graveyard to 35%, the header and the cards in over 0.4 s, and skip the pin, the fog, the particles and the tilt.
2. IF `prefers-reduced-motion` is set OR 3D transforms (`preserve-3d`, `perspective`) are unsupported, THEN THE SYSTEM SHALL crossfade between card faces over 0.3 s instead of flipping.
3. IF the bat manifest or sprites fail to load, THEN THE SYSTEM SHALL keep embers and wisps and skip bats.
4. WHEN the URL has `?debug`, THE SYSTEM SHALL load leva controls "Rules & Cards": fog speed, flash intensity, max tilt, flip duration and particle count.
