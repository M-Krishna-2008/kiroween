# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

`#footer` is a three-column crypt: a playable arcade cabinet (KIRO-MAN) on the left, the event plaque and links in the centre, and a CRT security terminal (SEC-TERM 09) on the right. The Rules scene powers down and the two screens switch on as the footer scrolls into view. Code: `src/sections/Footer/`.

## Glossary

- **Cabinet**: the `ArcadeCabinet` panel with the KIRO-MAN game.
- **Monitor**: the `SecurityMonitor` panel (SEC-TERM 09).
- **Power-on timeline**: the scrubbed `footer-poweron-st` timeline that boots both screens.
- **Boot ready**: a flag set when power-on progress reaches 0.45. The game and the grain wait for it.
- **Potion**: a power pellet. Eating one frightens the ghosts.
- **Skin**: one of four player sprites chosen with the skin chips.
- **Feed**: the optional CAM 04 video, set by `FEED_SRC` in `event.ts`. It is empty today.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.

## Requirements

### Requirement 1: Power-on transition

**User Story:** As a visitor, I want the footer to switch on like old hardware, so that the end of the page feels like a new room.

#### Acceptance Criteria

1. WHILE the footer scrolls from `top 92%` to `bottom bottom`, THE SYSTEM SHALL scrub one timeline (`footer-poweron-st`) that dims the Rules backdrop to 8%, draws the crimson ground line from the centre, and boots the cabinet and then the monitor with a CRT line flash and a vertical screen expansion (0.6 s each, 0.2 s apart).
2. THE SYSTEM SHALL flicker the marquee, fade in the monitor status, fade the centre info items up (opacity and 16 px) and fade in the embers.
3. WHEN timeline progress reaches 0.45, THE SYSTEM SHALL mark the panels "boot ready" so the game and the grain can run.
4. THE SYSTEM SHALL animate only `transform` and `opacity` in this timeline.
5. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL skip the boot effects and fade the footer in over 0.3 s.

### Requirement 2: Info plaque and links

**User Story:** As a visitor, I want the key links and facts in one place, so that I can find the official pages quickly.

#### Acceptance Criteria

1. THE SYSTEM SHALL show the organiser and hashtag, the "Kiroween" wordmark, the lead line, the event chips, an "Explore" list that scrolls to each section, and a "Resources" list: Devpost hub, Official Rules, Starter Resources, Discord (new tabs) and a mailto link.
2. THE SYSTEM SHALL show a "Verify final rules on Devpost." link, the credits line pointing to `CREDITS.md` and the copyright line, all from `EVENT.footer.info`.
3. WHEN the visitor activates the `404` button, THE SYSTEM SHALL navigate to the base-aware `/404` route without a page reload.

### Requirement 3: KIRO-MAN arcade game

**User Story:** As a visitor, I want a small game in the footer, so that the end of the page is playful.

#### Acceptance Criteria

1. THE SYSTEM SHALL draw a symmetric 19 x 17 maze with pellets (10 points), four power potions (50 points), a ghost house with a spider-web door, a side wrap tunnel and bonus cherries (500 points, 9 s, shown after 28% and 68% of pellets are eaten).
2. THE SYSTEM SHALL give the player 3 lives, 5 levels and three ghosts: a chaser, an ambusher that aims 3 tiles ahead, and a wanderer.
3. WHEN the player eats a power potion, THE SYSTEM SHALL frighten the ghosts for 7 s (shortened by 10% per level, minimum 3.2 s) and score 200, 400, 800 and 1600 for consecutive ghosts.
4. THE SYSTEM SHALL raise ghost speed 6% per level, capped at 1.5x.
5. WHEN all pellets are eaten on level 5, THE SYSTEM SHALL show "YOU SURVIVED THE NIGHT".
6. THE SYSTEM SHALL accept arrow keys and WASD, Enter and Space to start and pause, Escape to release focus, swipes of at least 18 px on the canvas and an on-screen D-pad with START.
7. THE SYSTEM SHALL offer four player skins and remember the choice and the high score in `localStorage` (`kiroween_arcade_skin_v1`, `kiroween_arcade_hi_v1`), ignoring storage errors.
8. THE SYSTEM SHALL call `preventDefault` on arrow keys only while the canvas is focused and the game is playing.
9. WHEN the footer is offscreen, the tab is hidden or the canvas loses focus, THE SYSTEM SHALL pause a running game and stop the render loop.

### Requirement 4: Security monitor

**User Story:** As a visitor, I want a creepy security terminal I can poke at, so that the footer has a second thing to explore.

#### Acceptance Criteria

1. THE SYSTEM SHALL show "SEC-TERM 09 / WATCHING", a REC dot, a live `HH:MM:SS` clock, captions, scanlines, a vignette and a rolling bar.
2. THE SYSTEM SHALL offer three camera buttons. CAM 04 (LIVE) is the default. CAM 01 and CAM 02 show procedural static with a colour tint and a slow scan band. A switch triggers a 250 ms static burst.
3. WHEN `FEED_SRC` is empty, THE SYSTEM SHALL show the pumpkin poster, a "NO SIGNAL" card and procedural grain (120 x 190 pixels, 15 fps by default) on CAM 04.
4. WHERE a feed source is set, THE SYSTEM SHALL play it only while the footer is visible and the tab is active, muted by default, with a mute button that is disabled when there is no live feed.
5. WHEN the visitor presses "Glitch", THE SYSTEM SHALL glitch the screen for 600 ms. The button is disabled in reduced motion.
6. THE SYSTEM SHALL tick the clock and draw grain only while the footer is visible.
7. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL draw one static noise frame instead of animated grain.

### Requirement 5: Isolation

**User Story:** As a visitor, I want a failing footer panel to leave the rest of the page working, so that one broken widget does not blank the site.

#### Acceptance Criteria

1. THE SYSTEM SHALL lazy-load the arcade and the monitor as separate chunks, each inside `SectionErrorBoundary` with an empty cabinet or card as fallback.
