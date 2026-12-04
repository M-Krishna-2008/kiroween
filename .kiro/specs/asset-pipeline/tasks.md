# Implementation Plan: Asset pipeline

## Overview

This plan records the asset pipeline as built. Tasks 1 to 13 are implemented and marked done. Tasks 14 to 21, under "Known gaps / manual TODO" at the end of the file, are open gaps found while reading the code.

## Tasks

- [x] 1. Preconditions and exit behaviour (required source check, exit code 1)
  - _Requirements: 1.1, 1.2, 1.3_
- [x] 2. GLB optimisation with meshopt and 2 MB warning (current output is about 0.4 MB)
  - _Requirements: 2.1, 2.2_
- [x] 3. Scene images to WebP (7 jobs, `@2x` variant)
  - _Requirements: 2.3_
- [x] 4. Fonts: copy, OS/2 weight detection, woff2 conversion with ttf fallback
  - _Requirements: 3.1, 3.2_
- [x] 5. Video: straight copy of Trick or Treat, pumpkin mp4 and webm transcode, poster frame with black crush
  - _Requirements: 3.3, 3.4, 3.5_
- [x] 6. Bat sprites: threshold, labelling, main, blur and rim variants, manifest (23 bats from 2 sheets today)
  - _Requirements: 4.1_
- [x] 7. Procedural navbar vein texture (`make-nav-texture.mjs`)
  - _Requirements: 4.2_
- [x] 8. Pumpkin mascot cutouts (happy, angry, thinking)
  - _Requirements: 4.3_
- [x] 9. Coffin art: flood-fill, feather, trim, 1x and 2x, polygon measurement log
  - _Requirements: 4.4_
- [x] 10. Arcade sprite atlas and `arcadeSprites.json` (16 sprites, 64 px cells)
  - _Requirements: 4.5_
- [x] 11. Hand run-cycle atlas and `handFrames.json` (4 frames), with fallback JSON when missing
  - _Requirements: 1.4, 4.6_
- [x] 12. Banner crop to `button-frame.webp` (conditional)
  - _Requirements: 4.7_
- [x] 13. Wiring: `npm run assets` script, Vite dev watcher ignores `assets/`
  - _Requirements: 5.1, 5.2, 5.3_

## Notes

- Tasks 1 to 13 are marked done because this spec was written from the finished code.
- A line such as `_Requirements: 1.2_` points to requirement 1, acceptance criterion 2 in `requirements.md`.
- Every task here is a single step with no subtasks. Waves put the precondition check first, then the independent conversions, then the cutouts and atlases, then the wiring. The open gap tasks form the last wave.

## Task Dependency Graph

```json
{
  "waves": [
    { "id": 0, "tasks": ["1"] },
    { "id": 1, "tasks": ["2", "3", "4", "5", "6", "7"] },
    { "id": 2, "tasks": ["8", "9", "10", "11", "12"] },
    { "id": 3, "tasks": ["13"] },
    { "id": 4, "tasks": ["14", "15", "16", "17", "18", "19", "20", "21"] }
  ]
}
```

## Known gaps / manual TODO

- [ ] 14. Fix `BANNER_SOURCE`. It is `Glossy_Halloween_Skull_and_Cat_Banner.png` (underscores), but the file in `assets/` has spaces in its name. Step 4 is skipped on every run and the committed `button-frame.webp` is kept. Fix the constant or the file name.
- [ ] 15. Remove the comments that promise contact sheets (`_contact.png`, `_sprites-contact.png`, `_hand-contact.png`). The script never writes them.
- [ ] 16. Rename the source files whose names contain franchise or character names, and the four `pac-*` ids in `ARCADE_SPRITE_NAMES`. See `content-and-ip-rules.md`. Update `MODEL_GLB_PATTERN` and the sheet detection when files are renamed.
- [ ] 17. Move or delete the files in `assets/` that no step uses (an unused third-party clip and a "zoom out" clip).
- [ ] 18. Add a size, codec and duration check for the Trick or Treat video. It is copied as-is today.
- [ ] 19. Make the bat step safer. It deletes everything in `public/img/bats/` before it writes, so a failure in the middle leaves the folder empty. Write to a temp folder first, or run it on a clean git tree.
- [ ] 20. Add a test or CI job for the pipeline. Today the `public/` outputs and the two JSON files are committed by hand.
- [ ] 21. Close the open licence items in `CREDITS.md`: the wordmark font (copied into `public/fonts` as `.ttf` and `.woff2`), the GLB, all images, videos and sprite sheets, and the `ffmpeg-static` redistribution terms.
