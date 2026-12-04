# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

`#register` ("Claim Your Coffin") has a dark glass card with a five-field form. Each field has a pumpkin mascot whose face reacts to the input. A portrait lantern video sits on the left. The section is entered through a bat-tide blackout that ignites the lanterns. The form is a front-end demo: it sends nothing and stores nothing, and the success panel links to Devpost for the real sign-up. Code: `src/sections/Registration/`.

## Glossary

- **Field state**: one of `idle`, `typing`, `angry` or `happy`. It decides which pumpkin face shows.
- **Touched**: a field has been blurred, or the form was submitted.
- **Mascot**: the `PumpkinMascot` next to each field.
- **Bat tide**: the black curtain with a ragged bat-shaped top edge, plus flying bats, that rises over the Dates section.
- **Progress `p`**: the 0 to 1 scroll progress of the Dates to Registration transition (`dates-to-reg-st`).
- **Ignite**: the lantern video flicker and glow that follows the blackout.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.

## Requirements

### Requirement 1: Fields and validation

**User Story:** As a visitor, I want clear feedback while I fill in the form, so that I can fix mistakes quickly.

#### Acceptance Criteria

1. THE SYSTEM SHALL provide: Name, Email Address, Team Name, Team Size (1, 2 or 3 as segmented buttons) and Preferred Haunted Track (four chips from `EVENT.registration.tracks`).
2. THE SYSTEM SHALL accept a Name that, trimmed, has at least 3 characters, only letters (including accented), spaces, apostrophes, dots and hyphens, and at least 3 letters.
3. THE SYSTEM SHALL accept an Email that matches `^[^\s@]+@[^\s@]+\.[A-Za-z]{2,}$` after trimming.
4. THE SYSTEM SHALL accept a Team Name of at least 2 trimmed characters.
5. THE SYSTEM SHALL accept a Team Size from 1 to `maxTeamSize` (3) and a Track that matches a known track id.
6. THE SYSTEM SHALL show helper text per field and state from `EVENT.registration.fields` in a polite live region.

### Requirement 2: Pumpkin state machine

**User Story:** As a visitor, I want a friendly character to react to my input, so that validation feels playful and not punishing.

#### Acceptance Criteria

1. THE SYSTEM SHALL give each field one state: `idle`, `typing`, `angry` or `happy`.
2. WHEN a text field is valid, THE SYSTEM SHALL set `happy`.
3. WHEN a text field is empty, THE SYSTEM SHALL set `idle` before it is touched and `angry` after.
4. WHEN a text field is non-empty and invalid, THE SYSTEM SHALL set `typing` while a keystroke happened in the last 150 ms or the field was never blurred, and `angry` otherwise.
5. WHEN Team Size or Track has a valid value, THE SYSTEM SHALL set `happy`. WHEN it is empty and touched, THE SYSTEM SHALL set `angry`. Otherwise `idle`.
6. WHEN a field enters `angry`, THE SYSTEM SHALL shake its control horizontally (about 0.28 s), except in reduced motion.
7. THE SYSTEM SHALL swap mascot faces with a 0.2 s shrink-out and a 0.35 s `back.out(2)` pop-in, bob a "?" for `typing`, and burst five sparkles when entering `happy`.
8. THE SYSTEM SHALL expose each mascot state to screen readers as hidden text ("Name valid", "Checking Email Address", "Team Size needs attention").

### Requirement 3: Submit and success

**User Story:** As a visitor, I want to see my answers confirmed and know where to finish signing up, so that I do not think I registered when I did not.

#### Acceptance Criteria

1. THE SYSTEM SHALL show a five-segment progress bar (`role="progressbar"`, 0 to 5) of valid fields.
2. WHEN the visitor submits with any invalid field, THE SYSTEM SHALL mark every field touched, focus the first invalid control (order: name, email, team name, size, track) and not submit.
3. WHEN all five fields are valid, THE SYSTEM SHALL show "Summoning coven..." for 900 ms and then the success panel.
4. THE SYSTEM SHALL show in the success panel a heading with the trimmed name, a summary of email, team, size and track, the button "Complete registration on Devpost" (new tab), the note "Official submission happens on Devpost." and an "Edit details" action that returns to the form.
5. THE SYSTEM SHALL NOT send form data over the network or store it.

### Requirement 4: Dates to Registration transition

**User Story:** As a visitor, I want the schedule to give way to the registration scene with a single scroll gesture, so that the page feels continuous.

#### Acceptance Criteria

1. WHILE the visitor scrolls the 120vh zone after the Dates pin ends (or from 95% of the viewport below desktop), THE SYSTEM SHALL scrub one timeline whose progress drives the bat tide.
2. THE SYSTEM SHALL dim and lift the Dates content and background during the first 0.42 of progress while a black curtain with a ragged bat-shaped edge rises from the bottom.
3. THE SYSTEM SHALL hold full black from 0.44 to 0.59 with a faint flicker, then fade the curtain out by about 0.73.
4. WHEN the blackout ends, THE SYSTEM SHALL ignite the lantern video by flickering its opacity through 0, 0.6, 0.2, 0.9, 0.5 and 1, raise the orange glow and fade in the caption.
5. THE SYSTEM SHALL use 98 bats on desktop, 40 on tablet and 20 on mobile, and drop the active count by 28% (minimum 20) after six frames over a 20 ms budget.
6. WHEN the visitor navigates to Register from the navbar, THE SYSTEM SHALL land after the blackout so the card is lit.

### Requirement 5: Fallbacks and reduced motion

**User Story:** As a visitor with reduced motion, a browser that cannot draw the canvas, or a failing video, I want the section to still work, so that I can fill in the form without the effects.

#### Acceptance Criteria

1. IF the 2D context or the bat sprites fail, THEN THE SYSTEM SHALL hide the tide and add a static gradient seam (`registration--fallback-seam`).
2. IF the video fails, THEN THE SYSTEM SHALL show the poster image.
3. IF `prefers-reduced-motion` is set, THEN THE SYSTEM SHALL skip the bat tide, show the poster image instead of video, crossfade the lantern stage over 0.4 s and swap mascot faces instantly.
4. THE SYSTEM SHALL play the video only while the section is at least 5% visible and the tab is active.
