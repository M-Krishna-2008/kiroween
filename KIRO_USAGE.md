# How Kiro was used in this project

> **Provenance, stated plainly.** The website code was generated in Antigravity from detailed section prompts. The Kiro specs and steering files in `.kiro/` were generated afterwards, in Kiro, by analysing the finished code. They are "as-built" documents. They did not come before the code and the site was not built from them.

## What Kiro was used for
- **Steering files** (`.kiro/steering/`, 6 files). Five are always loaded: `product.md`, `tech.md`, `structure.md`, `design-system.md`, `content-and-ip-rules.md`. One, `motion-performance.md`, loads only when TypeScript files under `src/` are in play. They record the stack, folder layout, colour and font tokens, the shared button, motion rules and IP rules, each checked against the real code and CSS.
- **As-built specs** (`.kiro/specs/`, 9 specs, each with `requirements.md`, `design.md` and `tasks.md`): hero-cinematic, about-trick-or-treat, dates-bat-timeline, registration-pumpkins, rules-coffin-cards, footer-arcade-monitor, page-404, global-scroll-and-perf and asset-pipeline. Requirements use EARS ("WHEN ... THE SYSTEM SHALL ..."). The files use the section layout Kiro's spec-format check expects (requirements with glossary and numbered acceptance criteria, designs with correctness properties and a testing strategy, tasks with a dependency graph). As-built tasks are marked done because the code already exists. Each `tasks.md` ends with a "Known gaps / manual TODO" section of open, numbered tasks for real problems found while reading the code. The correctness properties in the designs come from reading the code. No property-based tests exist and `fast-check` is not a dependency.
- **Agent hooks** (`.kiro/hooks/`, 4 files in the IDE 1.x v1 JSON format): re-run `npm run assets` when a source file in `assets/` changes, run `npx tsc --noEmit` after a TypeScript file in `src/` is saved, scan saved files in `src/` and `public/` for third-party franchise names and obvious secrets, and check reduced-motion handling and cleanup in section components. They were added after the site was built, so they guard future changes. They have not shaped the build so far.
- **Reading and checking the code in Kiro.** Writing the specs meant checking claims against the repository. That turned up mismatches, now listed in the gap sections: a banner source name that the asset script never matches, inline copy outside `event.ts`, a scrubbed blur filter that breaks the motion rule, a README that says the opposite of this file, and file names that break the IP rule. At the time of writing, `tsc --noEmit`, ESLint and the 10 smoke tests pass.

## What was built outside Kiro
- The site code in `src/` (React, TypeScript, GSAP, Lenis, React Three Fiber, plain CSS). It was generated in Antigravity from detailed section prompts, then reviewed and documented in Kiro.
- Art, video, the 3D hand model, sprites and fonts. They are AI-generated or supplied by the team. See `CREDITS.md`, which still has open licence items.

## How the specs, steering and hooks are used from here
- **Steering** is context for every Kiro session in this repo. Change a rule in the steering file first, then change the code.
- **Specs** describe current behaviour. To change a section, edit its `requirements.md` and `design.md`, then update `tasks.md` and implement. The open tasks under "Known gaps / manual TODO" are the backlog.
- **Hooks** run in the Kiro IDE (1.0 or later). The Kiro docs describe the file hooks as firing when the agent creates or saves a matching file, so do not count on them for edits made by hand. Check the "Agent Hooks" panel to see or disable them.
- Facts about the event are checked against kiroween.devpost.com. Devpost wins on any difference.

## How to reproduce
1. Install Node 20 or later, then run `npm ci`.
2. `npm run dev` and open the printed URL. Add `?debug` for live tuning panels.
3. Optional: `npm run assets` rebuilds `public/` from `assets/` (needs the source files in `assets/`).
4. Checks: `npx tsc --noEmit`, `npm run lint`, `npm test`.
5. `npm run build`, then `npm run preview`.
6. Open the folder in Kiro IDE 1.x. Steering loads automatically, specs appear in the Specs panel, hooks appear under Agent Hooks.
