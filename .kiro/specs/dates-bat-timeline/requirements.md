# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

`#dates` shows the six hackathon milestones on a horizontal timeline. Visitors enter it through a bat swarm that blacks out the screen. On desktop the section is pinned and the scroll wheel moves the timeline sideways. A live countdown and a "you are here" marker show where the visitor is in the schedule. Code: `src/sections/Dates/`.

## Glossary

- **Milestone**: one entry of `EVENT.dates` (opens, session, credits, deadline, judging, winners).
- **Swarm**: the fixed full-viewport 2D canvas of bat sprites in `BatSwarm.tsx`.
- **Swarm value `s`**: a number from 0 to 1 that drives the transition. 0 is before the approach, 0.55 is peak blackout, 1 is cleared.
- **Blackout curtain**: the fixed `--void` layer whose opacity follows `s`.
- **Pin**: GSAP ScrollTrigger pinning (`dates-pin-st`) that holds the section while the timeline moves sideways.
- **Reduced motion**: the `prefers-reduced-motion: reduce` media query.

## Requirements

### Requirement 1: Milestones and status

**User Story:** As a visitor, I want to see every key date and which ones have passed, so that I know what to do next.

#### Acceptance Criteria

1. THE SYSTEM SHALL render the six milestones in `EVENT.dates`, alternating above and below the rail.
2. THE SYSTEM SHALL label each card "Completed", "Live now" or "Upcoming" from `Date.now()`. Only the judging range can be "Live now".
3. THE SYSTEM SHALL show the official Pacific time string in a `<time dateTime>` element.
4. THE SYSTEM SHALL highlight the deadline card with a "Final deadline" ribbon and an "Open Devpost" button that opens in a new tab.
5. THE SYSTEM SHALL fill a progress bar on the judging card from Dec 16 to Jan 29.

### Requirement 2: Visitor-local time

**User Story:** As a visitor in any time zone, I want each date in my own time, so that I do not miss a deadline.

#### Acceptance Criteria

1. THE SYSTEM SHALL show "Your time:" on each card, converted with `Intl.DateTimeFormat("en-US")` into the visitor's time zone with the short zone name.
2. THE SYSTEM SHALL show the judging range in one line, such as "Dec 16 – Jan 29, 2027, 1:00 PM PST": start day, end day with year, start time and zone name.
3. IF formatting throws, THEN THE SYSTEM SHALL show the official Pacific string instead.

### Requirement 3: Countdown and marker

**User Story:** As a visitor, I want a live countdown and a marker on the timeline, so that I can see how much time is left.

#### Acceptance Criteria

1. THE SYSTEM SHALL show a polite live region with the time until the next milestone as `Nd HH:MM:SS`, or `HH:MM:SS` on the last day.
2. WHEN the next milestone is the deadline and less than a day remains, THE SYSTEM SHALL use the urgent style.
3. WHEN the deadline has passed and judging has not started, THE SYSTEM SHALL show "Submissions closed. Judging begins Dec 16". WHEN winners are announced, THE SYSTEM SHALL show "Winners announced".
4. THE SYSTEM SHALL place a "You are here" lantern on the rail at a fraction that rises linearly between consecutive milestone times, from 0 before the first milestone to 1 after the last.
5. WHILE the section is visible and the tab is active, THE SYSTEM SHALL update the countdown every second and the marker position every 60 s.

### Requirement 4: Bat swarm transition

**User Story:** As a visitor, I want a dramatic entry into the schedule, so that the page keeps its horror-film pacing.

#### Acceptance Criteria

1. THE SYSTEM SHALL draw the swarm on one fixed full-viewport 2D canvas plus a blackout curtain, driven by the swarm value `s`.
2. THE SYSTEM SHALL reach peak blackout (alpha 0.92) at `s = 0.55`, add a red flash and a 3.5 px camera shake, and clear the screen by `s = 1`.
3. THE SYSTEM SHALL use 140 bats on desktop, 60 on tablet and 30 on mobile, in three depth lanes with blur and red-rim sprite variants from `/img/bats/manifest.json`.
4. WHEN the transition is finished and the section is active, THE SYSTEM SHALL fly 10 ambient bats and, every 12 to 20 s, one near pass that flickers the timeline glow for 500 ms.
5. IF the sprite manifest or any sprite fails to load, THEN THE SYSTEM SHALL hide the swarm and use the simple fallback in Requirement 6.

### Requirement 5: Layouts

**User Story:** As a visitor on any device, I want the timeline to fit my screen, so that I can read every milestone.

#### Acceptance Criteria

1. WHERE the viewport is wider than 1024 px, THE SYSTEM SHALL pin the section (`dates-pin-st`). The first 20% of the pin reveals the header, countdown and timeline. The remaining 80% moves the track left by its overflow. The pin length is the travel divided by 0.8, times `SCROLL_LENGTH_SCALE`.
2. WHERE the viewport is 1024 px or narrower, THE SYSTEM SHALL not pin. It shows a horizontal swipe strip with scroll snapping, and a vertical list at 640 px or narrower. The swarm follows the section's own scroll progress.
3. WHEN the visitor navigates to Dates from the navbar on desktop, THE SYSTEM SHALL land at 22% of the pin, just after the blackout clears.
4. THE SYSTEM SHALL mark the card nearest 60% of the viewport width as active.

### Requirement 6: Reduced motion and failure

**User Story:** As a visitor who prefers less motion, or whose browser cannot load the sprites, I want a plain schedule, so that I can still read the dates.

#### Acceptance Criteria

1. IF `prefers-reduced-motion` is set OR the swarm failed, THEN THE SYSTEM SHALL skip the swarm and the pin, fade the content in (0.5 s, 0.12 s apart) when the section reaches 78% of the viewport, and use the swipe layout.
