# Design Document: Asset pipeline

## Overview

`scripts/assets.mjs` is one linear Node script of 14 numbered steps. Each step finds its source in `assets/`, transforms it with sharp, ffmpeg or gltf-transform, and writes the result into `public/`. Two steps also write a JSON file into `src/content/`. Required sources are checked once at the start. Optional steps skip with a message.

## Architecture

```mermaid
flowchart LR
  IN["assets/ (raw, not shipped)"] --> P["scripts/assets.mjs (sharp, ffmpeg-static, gltf-transform, ttf2woff2)"]
  P --> O1["public/img, public/img/bats, public/models, public/video, public/fonts"]
  P --> O2["src/content/arcadeSprites.json, handFrames.json"]
  O1 --> C1[Hero, About, Dates, Registration, Rules, Footer, 404]
  O2 --> C2[ArcadeCabinet, NotFound]
```

Cutouts use flood-fill from the border or corners, a one-pixel alpha feather and colour de-fringing, then `trim()`. Bat extraction labels pixels above half alpha (8-neighbour search) and keeps each bat's own anti-aliased edge within 2 px. The arcade step estimates the pixel-art block size from colour run lengths, samples each sprite to native resolution, then scales it up with nearest-neighbour into a 64 px cell. The hand step finds frames from empty columns, and splits into four equal columns when it finds a different count and the width is at least 1.8 times the height.

CI (`deploy.yml`) does not run the pipeline. Generated files are committed. Vite's dev watcher ignores `**/assets/**`.

## Components and Interfaces

| Step | Input match | Output |
|---|---|---|
| 1 | Required sources exist | Exit 1 with a list if not |
| 2 | `/hand.*\.glb$/i` | `models/hand.glb` (`gltf-transform optimize --compress meshopt --texture-compress webp --texture-size 1024 --simplify false`) |
| 3 | `IMAGE_JOBS` (7 jobs) | `scene-main`, `scene-main@2x`, `foreground-fog`, `sky-moon`, `sky-forest`, `sky-webs`, `hero-master` (`.webp`, quality 84) |
| 4 | `BANNER_SOURCE` | `button-frame.webp` (1200 px, quality 92, lossless alpha) |
| 5 | `/trick.*treat/i` | `video/trick-or-treat.mp4` (copy) |
| 6 | `.ttf/.otf/.woff/.woff2` | `fonts/kiroween-display.*`, `fonts/kiroween-text-<weight>.*` (+ woff2) |
| 7 | `*19.54.43*.jpeg`, `*19.54.44*.jpeg` (fallback: any JPEG) | `img/bats/bat-NN*.webp`, `manifest.json` |
| 8 | none | `img/nav-veins.webp` via `make-nav-texture.mjs` |
| 9 | `/lively\s*pumpkin/i` | `video/pumpkins.mp4`, `pumpkins.webm`, `img/pumpkins-poster.webp` |
| 10 | Images of 1600 x 800 and 1281 x 1228 | `pumpkin-happy`, `pumpkin-angry`, `pumpkin-thinking` (256 px tall) |
| 11 | `/coffin/i` | `coffin-front.webp`, `coffin-front@2x.webp` |
| 12 | PNG of 1254 x 1254 | `img/arcade-sprites.png`, `src/content/arcadeSprites.json` |
| 13 | none | Comment only: no monitor feed clip is produced |
| 14 | `/hand.*run/i` image | `img/hand-run.webp`, `src/content/handFrames.json` |

Helpers in `assets.mjs`: `extractConnectedBats`, `readSfntInfo`, `findExistingWordmarkSource`, `copyAndConvertFont`, `processPumpkinCutout`, `detectLogicalBlockSize`, `smoothstep01`. `make-nav-texture.mjs` exports `generateNavVeinsTexture(outPath)`. It draws about 82 branching veins as SVG from a seeded generator and rasterises it with sharp.

Consumers: `withBase('/img/...')` in components, `url('/img/...')` and `url('/fonts/...')` in CSS (Vite adds the base path), `arcadeSprites.json` in `ArcadeCabinet`, `handFrames.json` in `NotFound`, and `/img/bats/manifest.json` fetched by `BatSwarm`, `BatTide` and `RulesParticlesCanvas`. The output names `kiroween-display` and `kiroween-text-400` are what `index.css` and `index.html` reference.

## Data Models

```ts
interface BatManifestEntry { file: string; w: number; h: number; source: string }
interface HandFrames { frames: number; w: number; h: number }
interface ArcadeAtlas { atlas: string; width: number; height: number; cellSize: number;
  cols: number; rows: number; sprites: Record<string, { name: string; index: number; col: number;
  row: number; x: number; y: number; w: number; h: number; drawX: number; drawY: number;
  drawW: number; drawH: number; nativeW: number; nativeH: number }> }
```

| Constant (top of `assets.mjs`) | Value |
|---|---|
| `BAT_LUM_WHITE`, `BAT_LUM_BLACK` | 170, 90 |
| `BAT_MIN_AREA_DEFAULT`, `BAT_MIN_AREA_FALLBACK`, `BAT_MAX_AREA_FRACTION` | 1500, 500, 0.4 |
| `BAT_PADDING_PX`, `BAT_MAX_SIDE_PX`, `BAT_HALO_MARGIN_PX` | 8, 512, 14 |
| `BAT_BLUR_SIGMA`, `BAT_RIM_SIGMA`, `BAT_RIM_RGB` | 5, 3, `#E0182D` |
| `COFFIN_BG_TOLERANCE`, `HAND_WHITE_TOLERANCE`, `HAND_RUN_TARGET_H` | 26, 22, 256 |
| `ATLAS_CELL_SIZE`, `SPRITE_BG_MAX_CHANNEL` | 64, 28 |
| Pumpkin video, model size warning | 540 x 960, H.264 CRF 23 and VP9 CRF 32, 2 MB |

## Correctness Properties

### Property 1: Fail before writing

*For any* set of missing required sources, the script prints the missing names and exits with code 1 before it creates any output folder.

**Validates: Requirements 1.1, 1.2**

### Property 2: Missing optional sources change nothing

*For any* missing optional source, its step prints a message and the existing outputs stay untouched. The bat folder is cleared only when a bat sheet exists.

**Validates: Requirements 1.3**

### Property 3: Bat sprites

*For any* connected component of a bat sheet, it becomes a sprite exactly when its pixel count lies between the minimum area (1500, or 500 on retry) and 40% of the sheet. *For any* manifest entry `bat-NN.webp`, the `-blur` and `-rim` files exist and no side exceeds 512 px.

**Validates: Requirements 4.1**

### Property 4: Atlas geometry

*For any* run that finds the 1254 x 1254 sheet, the atlas is 256 x 256, made of 4 x 4 cells of 64 px, and the JSON lists exactly 16 sprites.

**Validates: Requirements 4.5**

### Property 5: Writes stay inside two places

*For any* run, files are written only under `public/` and to `src/content/arcadeSprites.json` and `src/content/handFrames.json`.

**Validates: Requirements 5.2**

## Error Handling

| Condition | Behaviour |
|---|---|
| Required source missing | Names listed, exit 1, nothing written |
| Optional source missing | Message or warning, step skipped |
| woff2 or webm step fails | Warning, `.ttf` or `pumpkins.mp4` kept |
| Fewer than 18 bats | Retry at 500 px minimum, then warning |
| GLB at 2 MB or more, banner not 2172 x 724 | Warning (`trim()` for the banner) |
| Hand run cycle not found | `handFrames.json` set to zero frames |

## Testing Strategy

- Today: no test or CI job runs the pipeline, and `npm run assets` was not run for this spec.
- To cover it: spawn `node scripts/assets.mjs` with `cwd` set to a temp folder whose `assets/` lacks the GLB, and assert exit code 1 and no new folders (Properties 1 and 2). Export `extractConnectedBats` and test it on a synthetic grid (Property 3). Property-based tests would need `fast-check`, which is not a dependency today.
- Manual: run `npm run assets` on a clean tree, read the output for `WARNING` and `Missing` lines, and diff `public/` and `src/content/`.
