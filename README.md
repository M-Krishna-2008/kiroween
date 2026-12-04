# Kiroween 2026 — The Haunted Hackathon Landing Experience

A gothic interactive web experience for **Kiroween 2026** (organized by Kiro / AWS, managed on Devpost — **$100,000 prize pool**, **Oct 30 – Dec 4, 2026**). Built completely offline-ready with zero external runtime network requests.

## Features

- **Hero Reveal & 3D WebGL Hand**: Multi-plane atmospheric parallax scene with an animated GLTF crawling hand (`Three.js` / `@react-three/fiber`) loaded lazily with full fallback support.
- **Floating Capsule Navigation**: Procedural vein-textured navbar with sliding spotlight lamp, scroll-spy, and accessible keyboard focus-trapped mobile drawer.
- **About Section**: Real-time chroma-keyed WebGL canvas video overlay with trick/treat feature plaque and live stat counters.
- **Dates & Bat-Swarm Timeline**: Pinned interactive timeline with real-time countdown and procedural bat swarm / crimson tide canvas transitions.
- **Registration Card**: Validated interactive registration form (`1–3` builders, 4 haunted hackathon tracks) paired with reactive pumpkin mascot expressions and masked portrait video.
- **3D Coffin Rules Deck**: Three interactive 3D flipping coffin cards detailing entry rules, judging criteria, and submission requirements with pooled canvas embers/bats.
- **Footer Arcade & Security Terminal**: Symmetric 3-column crypt footer housing playable retro **KIRO-MAN** arcade cabinet (customizable skins, local high scores, mobile touch D-pad), **SEC-TERM 09** CRT security monitor (camera switcher, glitch trigger, procedural static + fallback poster), and event directory.
- **Interactive 404 Crypt (`/404` & unknown paths)**: Cursor-tracking skull `4 [0] 4`, multi-state fleeing/cornered/caught crawling hand state machine, taunt speech bubbles, and keyboard shortcuts.

## Tech Stack

- React 18 + TypeScript + Vite
- GSAP + ScrollTrigger (single scrub timeline per transition, `prefers-reduced-motion` support)
- Lenis smooth scrolling
- Three.js + React Three Fiber + Drei (lazy-loaded)
- Plain CSS with custom tokens (`--void`, `--ink`, `--oxblood`, `--wine`, `--rose`, `--blood`, `--blood-glow`, `--text`) and self-hosted WOFF2 fonts
- Vitest + Testing Library + jsdom (smoke tests) & ESLint (`@typescript-eslint`, `react-hooks`)

## Getting Started

```bash
# 1. Install dependencies
npm i

# 2. (Optional) Re-generate optimized /public assets from /assets sources
npm run assets

# 3. Start local dev server
npm run dev

# 4. Run typecheck, lint & smoke tests
npx tsc --noEmit
npm run lint
npm test

# 5. Build production bundle & preview locally
npm run build
npm run preview
```

### Deploying to GitHub Pages

1. Push this repository to GitHub (default branch `main`).
2. Open **Settings → Pages** in your GitHub repository and set **Source** to **GitHub Actions**.
3. The workflow in [.github/workflows/deploy.yml](.github/workflows/deploy.yml) detects the repository subpath automatically via `VITE_BASE_PATH`, builds the bundle with a matching `404.html` SPA fallback + `.nojekyll`, and publishes `dist/` on every push to `main`.

### Debug Mode (`?debug`)

Append `?debug` to the URL (e.g. `http://localhost:5173/?debug`) to lazy-load live Leva controls for tuning hero 3D positioning, scroll easing/length, canvas keying thresholds, bat counts, coffin flip physics, and arcade/CRT monitor parameters. Debug dependencies are excluded from standard user sessions.

## Folder Structure

```text
.
├── assets/                  # Raw source artwork, fonts, video, GLB (not shipped directly)
├── public/                  # Optimized runtime assets served from /fonts, /img, /models, /video
├── scripts/                 # Asset optimization & procedural texture generators
├── src/
│   ├── components/          # Shared UI (<Button>, <Navbar>, <SectionErrorBoundary>)
│   ├── config/              # Lenis smooth scroll configuration & hook
│   ├── content/             # Single source of truth (event.ts, sprite/frame manifests)
│   ├── pages/               # Interactive 404 crypt view (<NotFound>, <SkullZero>, <TauntBubble>)
│   ├── sections/            # Hero, About, Dates, Registration, Rules, Footer
│   └── test/                # Vitest smoke tests
├── CREDITS.md
└── LICENSE
```

## How Kiro Was Used

- Specs and steering were written in Kiro, and this landing experience was built from them in Antigravity and tested in Kiro. [EDIT: add link to final Kiro workspace artifacts/screenshots and confirm `.kiro/` directory contents before hackathon submission]

## Credits, License & Social

- Asset provenance and third-party notices: [CREDITS.md](./CREDITS.md)
- Code license: [MIT](./LICENSE)
- Hashtag: `#KiroweenHackathon26`
