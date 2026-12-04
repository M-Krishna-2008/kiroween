# Requirements Document

> **Provenance: as-built spec.** The site code was generated in Antigravity from detailed section prompts. This spec was written afterwards in Kiro by analysing the finished code. It did not precede the code. Every criterion below describes behaviour that already exists in the repository.

## Introduction

`npm run assets` runs `scripts/assets.mjs` from the repo root. It turns the raw files in `assets/` into the optimised files the site loads from `public/`, and writes two JSON metadata files into `src/content/`. Code and data never reference `assets/` directly.

## Glossary

- **Source asset**: a raw file in `assets/`. It is found by name pattern or by pixel size, not always by exact name.
- **Required source**: a source whose absence stops the script: the six scene PNGs, the hand GLB and the Trick or Treat video.
- **Optional source**: any other source. A missing one skips its step.
- **Output**: a file written to `public/` or to `src/content/`.
- **Atlas**: one image holding several sprites, plus a JSON file with their positions.
- **Manifest**: `public/img/bats/manifest.json`, the list of bat sprites the canvases load.
- **Cutout**: an image whose background was removed to transparency.

## Requirements

### Requirement 1: Preconditions and failure behaviour

**User Story:** As a developer, I want the pipeline to fail early and loudly when a required source is missing, so that I never ship a half-generated `public/` folder.

#### Acceptance Criteria

1. WHEN the script starts, THE SYSTEM SHALL check the required sources before writing anything: the six PNG files behind the seven scene-image jobs, a GLB whose name matches `/hand.*\.glb$/i` and a video whose name matches `/trick.*treat/i`.
2. IF any required source is missing, THEN THE SYSTEM SHALL list the missing names and exit with code 1 without creating output folders.
3. IF an optional source is missing (banner, fonts, bat sheets, pumpkin video, pumpkin art, coffin art, arcade sheet, hand run cycle), THEN THE SYSTEM SHALL print a message, skip that step and keep the existing output.
4. WHEN the hand run-cycle image is missing, THE SYSTEM SHALL write `src/content/handFrames.json` as `{ "frames": 0, "w": 220, "h": 256 }` so the 404 page hides the hand.

### Requirement 2: 3D model and scene images

**User Story:** As a visitor on a slow connection, I want small image and model files, so that the page loads quickly.

#### Acceptance Criteria

1. THE SYSTEM SHALL optimise the hand GLB into `public/models/hand.glb` with meshopt compression, WebP textures of at most 1024 px and no mesh simplification.
2. WHEN the output is 2 MB or larger, THE SYSTEM SHALL print a size warning.
3. THE SYSTEM SHALL convert the scene PNGs to WebP at quality 84 with alpha removed: `scene-main` (1920 px wide) and `scene-main@2x` (2560), `foreground-fog`, `sky-moon`, `sky-forest`, `sky-webs` and `hero-master` (1920).

### Requirement 3: Fonts and video

**User Story:** As a visitor, I want fonts and video in web formats, so that text and clips load fast and play everywhere.

#### Acceptance Criteria

1. THE SYSTEM SHALL copy the wordmark font to `public/fonts/kiroween-display.ttf` and every other font to `kiroween-text-<weight>[-italic].ttf`, reading weight and italic from the font's OS/2 table, and convert each to `.woff2` with `ttf2woff2`.
2. IF a woff2 conversion fails, THEN THE SYSTEM SHALL warn and keep the `.ttf`.
3. THE SYSTEM SHALL copy the Trick or Treat video unchanged to `public/video/trick-or-treat.mp4`.
4. THE SYSTEM SHALL transcode the pumpkin video with `ffmpeg-static` to `pumpkins.mp4` (H.264, CRF 23, 540 x 960, no audio, fast start) and `pumpkins.webm` (VP9, CRF 32). A webm failure SHALL only warn.
5. THE SYSTEM SHALL extract a poster frame at 1.0 s, force near-black pixels (all channels 10 or less) to pure black and write `pumpkins-poster.webp`.

### Requirement 4: Cutouts and sprite atlases

**User Story:** As a developer, I want sprites and cutouts generated from the raw art, so that the canvases and the 404 page have ready-to-use, transparent images.

#### Acceptance Criteria

1. THE SYSTEM SHALL extract bat silhouettes from two JPEG sheets by luminance threshold and connected components (minimum area 1500 px, retried at 500 px when fewer than 18 bats are found, maximum 40% of the image) and write for each bat `bat-NN.webp`, `bat-NN-blur.webp` and `bat-NN-rim.webp` (rim colour `#E0182D`), maximum side 512 px, plus `public/img/bats/manifest.json`. It SHALL clear the folder first and warn when fewer than 18 bats result.
2. THE SYSTEM SHALL generate `public/img/nav-veins.webp` (3200 x 192) through `scripts/make-nav-texture.mjs` with a fixed random seed.
3. THE SYSTEM SHALL cut the pumpkin mascots (`pumpkin-happy`, `pumpkin-angry`, `pumpkin-thinking`) out of grey backgrounds, fade their outer edge and resize them to 256 px tall. Sources are found by pixel size (1600 x 800 and 1281 x 1228).
4. THE SYSTEM SHALL remove the background of the coffin image by flood-fill from the corners (tolerance 26), feather one pixel, trim it, print the measured hexagon polygon for `--coffin-clip` and write `coffin-front.webp` (768 px) and `coffin-front@2x.webp` (1280 px).
5. THE SYSTEM SHALL slice a 1254 x 1254 sheet into 16 named sprites, key out the black background, restore the logical pixel size, and write a 256 x 256 atlas `arcade-sprites.png` plus `src/content/arcadeSprites.json`.
6. THE SYSTEM SHALL cut the hand run cycle into four frames, scale them to 256 px tall, align them to the floor, and write `hand-run.webp` plus `src/content/handFrames.json`.
7. WHEN the banner PNG named in `BANNER_SOURCE` exists, THE SYSTEM SHALL crop it (or trim it if the size is not 2172 x 724) and write `button-frame.webp` at 1200 px wide with lossless alpha.

### Requirement 5: Constraints

**User Story:** As a maintainer, I want the pipeline to be predictable and contained, so that I can run it safely.

#### Acceptance Criteria

1. THE SYSTEM SHALL run with `node scripts/assets.mjs` and need no network.
2. THE SYSTEM SHALL write only into `public/` and the two `src/content/*.json` files.
3. THE SYSTEM SHALL log every output with its size.
