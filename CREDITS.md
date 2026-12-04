# Kiroween 2026 — Asset Credits & Licenses

Art, video, 3D assets, and sprites for Kiroween 2026 are AI-generated or supplied by the hackathon project team, paired with open-source libraries listed below.

## Fonts
- **Wordmark font (`Needleteeth Regular` -> `public/fonts/kiroween-display.*`)**
  - Source: `/assets/Needleteeth Regular.ttf`
  - License: Copyright (c) Chad Savage / SinisterFonts.com 2011. All Rights Reserved.
  - TODO: confirm web redistribution / embedding license before redistribution.
- **UI & Body font (`Metal Mania` -> `public/fonts/kiroween-text-400.*`)**
  - Source: `/assets/MetalMania-Regular.ttf`
  - License: SIL Open Font License, Version 1.1 (`OFL-1.1`).

## 3D Model
- **Interactive Hand (`public/models/hand.glb`)**
  - License: TODO: specify creator attribution and license terms.

## Videos
- **Hero / About Hand Sequence (`public/video/trick-or-treat.mp4`)**
  - License: TODO: specify video generation provenance and team license.
- **Registration Pumpkin Sequence (`public/video/pumpkins.mp4`, `public/video/pumpkins.webm`)**
  - License: TODO: specify video generation provenance and team license.
- **Footer Monitor Feed (`public/video/fnaf.mp4`, `public/img/fnaf-poster.webp`, `src/content/event.ts`: `FEED_SRC` / `FEED_POSTER`)**
  - Source: `/assets/fnaf.mp4`, paired with procedural CRT static overlay on offline channels (`CAM 01`, `CAM 02`).
  - License: TODO: specify video generation provenance and team license.

## Images & Artwork
- **Scene Background Layers (`scene-main.webp`, `scene-main@2x.webp`, `sky-moon.webp`, `sky-forest.webp`, `sky-webs.webp`, `foreground-fog.webp`, `hero-master.webp`)**
  - License: TODO: document generation tool terms / artwork license.
- **Button Banner & Coffin Card Illustration (`button-frame.webp`, `coffin-front.webp`, `coffin-front@2x.webp`)**
  - License: TODO: document artwork provenance and license.
- **Pumpkin Mascot, Poster & 404 Crypt Background (`pumpkin-happy.webp`, `pumpkin-angry.webp`, `pumpkin-thinking.webp`, `pumpkins-poster.webp`, `crypt-bg.webp`)**
  - License: TODO: document artwork provenance and license.
- **Procedural Navbar Vein Texture (`nav-veins.webp`)**
  - Generated locally by `scripts/make-nav-texture.mjs` — MIT / project-owned.

## Sprites
- **Arcade Sprite Atlas (`public/img/arcade-sprites.png`, `src/content/arcadeSprites.json`)**
  - License: TODO: document sprite sheet provenance and license.
- **Crawling Hand Sprite Atlas (`public/img/hand-run.webp`, `src/content/handFrames.json`)**
  - License: TODO: document sprite sheet provenance and license.
- **Bat Flight Silhouettes (`public/img/bats/bat-01..23*.webp`)**
  - License: TODO: document silhouette sheet provenance and license.

## Libraries & Tooling
- **React / React DOM (`18.x`)** — MIT License
- **Vite (`5.x`) & TypeScript (`5.x`)** — MIT / Apache-2.0 License
- **GSAP & ScrollTrigger (`3.x`)** — Standard "No Charge" GreenSock License
- **Lenis (`1.x`)** — MIT License
- **Three.js / @react-three/fiber / @react-three/drei** — MIT License
- **leva (lazy debug-only UI)** — MIT License
- **Vitest / Testing Library / jsdom** — MIT License
- **Sharp / @gltf-transform/cli / ffmpeg-static / ttf2woff2** — Apache-2.0 / MIT / LGPL/GPL-compat build-time pipeline only (check `ffmpeg-static` redistribution terms if redistributing binary)
