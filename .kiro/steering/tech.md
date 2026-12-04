---
inclusion: always
---

# Tech stack and engineering rules

## Stack (versions from `package.json`)
| Area | Choice |
|---|---|
| UI | React ^18.3.1, TypeScript ^5.6.3 (strict, noUnusedLocals, noUnusedParameters), Vite ^5.4.11, @vitejs/plugin-react ^4.3.4 |
| Motion | gsap ^3.12.5 with ScrollTrigger, lenis ^1.3.30 |
| 3D | three ^0.169.0, @react-three/fiber ^8.17.10, @react-three/drei ^9.114.3 |
| Styling | Plain CSS with variables. No CSS-in-JS, no Tailwind. |
| Debug | leva ^0.9.35 (devDependency, loaded only with `?debug`) |
| Asset pipeline | sharp ^0.33.5, ffmpeg-static ^5.3.0, ttf2woff2 ^8.0.1, @gltf-transform/cli ^4.0.0 |
| Quality | vitest ^2.1.9, @testing-library/react ^16.3.3, jsdom ^25.0.1, eslint ^10, typescript-eslint ^8, eslint-plugin-react-hooks ^7 |

## Scripts
- `npm run dev`: Vite dev server. Add `?debug` to the URL for leva controls.
- `npm run build`: `tsc -b && vite build`. `npm run preview` serves `dist/`.
- `npm run assets`: `node scripts/assets.mjs`. Regenerates optimised files in `public/` and two JSON files in `src/content/` from `assets/`.
- `npm run lint`: `eslint src` (`no-console` and `no-explicit-any` are errors). `npm test`: `vitest run`. `npx tsc --noEmit` for a type-only check.

## Rules
1. One GSAP master timeline per section or transition, in a `use*Timeline.ts` hook. Small helper tweens or ScrollTriggers are fine if they live in the same hook and the same cleanup.
2. Named constants at the top of each file for timings, distances, counts and thresholds. No magic numbers in the body.
3. Clean up on unmount: tweens, timelines, ScrollTriggers, `gsap.matchMedia`, listeners, observers, timers, rAF, `ImageBitmap.close()`, WebGL context, Three.js geometry, materials and textures.
4. Respect `prefers-reduced-motion` in every animated section: read it with `matchMedia`, listen for `change`, and provide an opacity-only or static path.
5. No runtime calls to external origins. Same-origin static files (bat sprites, GLB) load through `withBase()`. Outbound links are plain anchors.
6. Never reference `/assets` from code. Use the optimised copies in `public/` through `withBase('/img/...')`.
7. Lenis tuning constants live in `src/config/scroll.ts`. The Lenis instance is created in `src/config/useLenis.ts` and driven by `gsap.ticker`.
8. Anything that needs a URL base uses `withBase`, `toAppPath` or `stripBase` from `src/config/paths.ts` (GitHub Pages sub-path support through `VITE_BASE_PATH`).
9. Lazy-load heavy or debug-only code: `HeroCanvas3D`, `ArcadeCabinet`, `SecurityMonitor`, `NotFound`, every `*Debug.tsx`.
10. Wrap each section and each risky panel in `SectionErrorBoundary`.
11. Tests mock gsap, ScrollTrigger and lenis (`src/test/smoke.test.tsx`). Put new logic in pure functions so it can be tested without them.

## Responsive targets
Desktop-first at 1440x900 and 1920x1080. Tablet is max-width 1024px. Mobile is max-width 640px. Other breakpoints in use: navbar drawer at 820px, Rules at 360px, footer at min-width 2200px. No horizontal scroll from 320px to 2560px (`body { overflow-x: clip }`).

## Deployment
GitHub Pages through `.github/workflows/deploy.yml` (Node 20, sets `VITE_BASE_PATH`, the Vite build copies `index.html` to `404.html`). SPA rewrites also exist for Vercel (`vercel.json`) and Netlify (`public/_redirects`).
