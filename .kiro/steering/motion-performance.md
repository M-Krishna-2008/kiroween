---
inclusion: fileMatch
fileMatchPattern: ["src/**/*.ts", "src/**/*.tsx"]
---

# Motion and performance rules

Applies to every `.ts` and `.tsx` file under `src/` (the same files as the glob `src/**/*.{ts,tsx}`).

## Targets
- 60 fps on a mid-range laptop at 1440x900 and 1920x1080. Keep mobile usable at 390px wide.
- Cap canvas device pixel ratio: 1.5 for the 2D canvases (bat swarm, bat tide, rules particles), 1.5 for the hero 3D canvas (1.25 on mobile), 2 for the arcade canvas.

## Rules
1. Animate only `transform` and `opacity` on scroll. Do not scrub `filter`, `width`, `height`, `top`, `left`, `box-shadow` or `clip-path`. Time-based reveals may use `filter: blur()` (hero, about, rules). The Dates pinned reveal currently scrubs `filter: blur()`. Treat that as a bug to fix, not a pattern to copy.
2. Pause everything that is offscreen or in a hidden tab: `<video>`, canvases, `requestAnimationFrame` loops, `setInterval` clocks, R3F `frameloop`. Use `IntersectionObserver` and `visibilitychange`, and let loops stop themselves when there is nothing to draw (see `BatSwarm`, `BatTide`, `RulesParticlesCanvas`, `ArcadeCabinet`).
3. Kill tweens, timelines and ScrollTriggers on unmount. Use `gsap.matchMedia()` for desktop and mobile branches and call `mm.revert()`. Use `clearProps` to remove leftover inline styles.
4. Every ScrollTrigger distance (`end: "+=..."`, pin length) must be multiplied by `getScrollLengthScale()` from `src/config/scroll.ts`, evaluated inside the `end` function so `?debug` tuning and `invalidateOnRefresh` work. Do not read `SCROLL_LENGTH_SCALE` directly. Use `SCROLL_SCRUB_SMOOTH` for scrub.
5. Give pinned ScrollTriggers a stable `id` and a `refreshPriority` so they resolve in page order. Current ids: `hero-exit-st`, `dates-pin-st` (priority 1), `dates-to-reg-st` (-1), `rules-transition-st` (-2), `footer-poweron-st` (-3). Navigation helpers in `useScrollSpy.ts` look these ids up.
6. Do not call `getBoundingClientRect()` per frame in animation loops. Cache geometry on resize and scroll (see `NotFound.tsx`, `SkullZero.tsx`).
7. Mutate refs inside rAF, ticker and `useFrame` loops. Do not call `setState` per frame.
8. Allocate outside the loop: typed arrays, particle pools, decoded `ImageBitmap`s. Close bitmaps on cleanup.
9. Use `will-change` only during an active animation, and remove it afterwards.
10. Every animation has a `prefers-reduced-motion` path (see `tech.md`).
11. Keep payloads small: lazy-load heavy chunks, serve WebP, keep `hand.glb` under 2 MB (the pipeline warns at 2 MB).
