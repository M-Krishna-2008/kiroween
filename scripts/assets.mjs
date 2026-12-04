import fs from 'node:fs';
import path from 'node:path';
import { execFileSync, spawnSync } from 'node:child_process';
import ffmpegPath from 'ffmpeg-static';
import sharp from 'sharp';
import { generateNavVeinsTexture } from './make-nav-texture.mjs';

const ROOT = process.cwd();
const ASSETS_DIR = path.join(ROOT, 'assets');
const PUBLIC_IMG_DIR = path.join(ROOT, 'public', 'img');
const PUBLIC_MODELS_DIR = path.join(ROOT, 'public', 'models');
const PUBLIC_VIDEO_DIR = path.join(ROOT, 'public', 'video');
const PUBLIC_FONTS_DIR = path.join(ROOT, 'public', 'fonts');
const PUBLIC_BATS_DIR = path.join(ROOT, 'public', 'img', 'bats');

const MODEL_GLB_PATTERN = /hand.*\.glb$/i;
const BANNER_SOURCE = 'Glossy_Halloween_Skull_and_Cat_Banner.png';
const VIDEO_PATTERN = /trick.*treat/i;
const PUMPKIN_VIDEO_PATTERN = /lively\s*pumpkin/i;
const FNAF_VIDEO_PATTERN = /^fnaf.*\.mp4$/i;
const COFFIN_IMAGE_PATTERN = /coffin/i;
const COFFIN_BG_TOLERANCE = 26;
const FONT_EXT_PATTERN = /\.(ttf|otf|woff2?)$/i;
const BAT_SOURCE_PATTERNS = [/19\.54\.43\.jpe?g$/i, /19\.54\.44\.jpe?g$/i];
const BAT_LUM_WHITE = 170;
const BAT_LUM_BLACK = 90;
const BAT_PADDING_PX = 8;
const BAT_MAX_SIDE_PX = 512;
const BAT_BLUR_SIGMA = 5;
const BAT_RIM_SIGMA = 3;
const BAT_HALO_MARGIN_PX = 14;
const BAT_MIN_AREA_DEFAULT = 1500;
const BAT_MIN_AREA_FALLBACK = 500;
const BAT_MAX_AREA_FRACTION = 0.4;
const BAT_RIM_RGB = [0xe0, 0x18, 0x2d];

function smoothstep01(t) {
  const c = t < 0 ? 0 : t > 1 ? 1 : t;
  return c * c * (3 - 2 * c);
}

function extractConnectedBats(alphaGrid, w, h, minAreaPx, maxAreaPx) {
  const total = w * h;
  const labels = new Int32Array(total);
  const queue = new Int32Array(total);
  const components = [];
  let currentLabel = 0;

  for (let startIdx = 0; startIdx < total; startIdx++) {
    if (alphaGrid[startIdx] <= 128 || labels[startIdx] !== 0) continue;
    currentLabel++;
    let head = 0;
    let tail = 0;
    queue[tail++] = startIdx;
    labels[startIdx] = currentLabel;

    let minX = w;
    let minY = h;
    let maxX = 0;
    let maxY = 0;
    let count = 0;

    while (head < tail) {
      const idx = queue[head++];
      const x = idx % w;
      const y = (idx - x) / w;
      count++;
      if (x < minX) minX = x;
      if (x > maxX) maxX = x;
      if (y < minY) minY = y;
      if (y > maxY) maxY = y;

      for (let dy = -1; dy <= 1; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= h) continue;
        const rowOff = ny * w;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= w) continue;
          const nIdx = rowOff + nx;
          if (alphaGrid[nIdx] > 128 && labels[nIdx] === 0) {
            labels[nIdx] = currentLabel;
            queue[tail++] = nIdx;
          }
        }
      }
    }

    if (count >= minAreaPx && count <= maxAreaPx) {
      components.push({
        label: currentLabel,
        count,
        minX,
        minY,
        maxX,
        maxY,
      });
    }
  }

  return { labels, components };
}

function readSfntInfo(fontBuffer) {
  const info = { family: null, subfamily: null, weight: 400, italic: false, license: null };
  try {
    const numTables = fontBuffer.readUInt16BE(4);
    for (let i = 0; i < numTables; i++) {
      const off = 12 + i * 16;
      const tag = fontBuffer.toString('ascii', off, off + 4);
      const tOff = fontBuffer.readUInt32BE(off + 8);
      if (tag === 'OS/2' && tOff + 64 <= fontBuffer.length) {
        const w = fontBuffer.readUInt16BE(tOff + 4);
        if (w >= 100 && w <= 1000) info.weight = w;
        const fsSelection = fontBuffer.readUInt16BE(tOff + 62);
        if (fsSelection & 1) info.italic = true;
      } else if (tag === 'name') {
        const count = fontBuffer.readUInt16BE(tOff + 2);
        const strOff = tOff + fontBuffer.readUInt16BE(tOff + 4);
        let fallbackFamily = null;
        let fallbackSubfamily = null;
        for (let j = 0; j < count; j++) {
          const rec = tOff + 6 + j * 12;
          const plat = fontBuffer.readUInt16BE(rec);
          const nameId = fontBuffer.readUInt16BE(rec + 6);
          const len = fontBuffer.readUInt16BE(rec + 8);
          const offset = strOff + fontBuffer.readUInt16BE(rec + 10);
          if (offset + len > fontBuffer.length) continue;
          const val = (
            plat === 3 || plat === 0
              ? Buffer.from(fontBuffer.subarray(offset, offset + len)).swap16().toString('utf16le')
              : fontBuffer.toString('latin1', offset, offset + len)
          ).trim();
          if (!val) continue;
          if (nameId === 16) info.family = val;
          else if (nameId === 1 && !fallbackFamily) fallbackFamily = val;
          else if (nameId === 17) info.subfamily = val;
          else if (nameId === 2 && !fallbackSubfamily) fallbackSubfamily = val;
          else if (nameId === 13 && !info.license) info.license = val;
        }
        info.family ??= fallbackFamily;
        info.subfamily ??= fallbackSubfamily;
      }
    }
  } catch {
    return info;
  }
  return info;
}

function findExistingWordmarkSource(candidates) {
  if (!fs.existsSync(PUBLIC_FONTS_DIR)) return null;
  const existingDisplay = fs
    .readdirSync(PUBLIC_FONTS_DIR)
    .find((name) => /^kiroween-display\.(ttf|otf|woff2?)$/i.test(name) && !name.endsWith('.woff2'));
  if (existingDisplay) {
    const targetBytes = fs.readFileSync(path.join(PUBLIC_FONTS_DIR, existingDisplay));
    for (const candidate of candidates) {
      const candBytes = fs.readFileSync(path.join(ASSETS_DIR, candidate));
      if (candBytes.equals(targetBytes)) return candidate;
    }
  }
  return candidates.find((name) => /needleteeth|kiroween|display/i.test(name)) ?? candidates[0] ?? null;
}

async function copyAndConvertFont(srcName, outBaseName) {
  const fontInputPath = path.join(ASSETS_DIR, srcName);
  const ext = path.extname(srcName).toLowerCase();
  const fontBytes = fs.readFileSync(fontInputPath);
  const info = ext === '.ttf' || ext === '.otf' ? readSfntInfo(fontBytes) : { family: null, subfamily: null, weight: 400, italic: false, license: null };
  const fontOutputName = `${outBaseName}${ext}`;
  const fontOutputPath = path.join(PUBLIC_FONTS_DIR, fontOutputName);
  fs.copyFileSync(fontInputPath, fontOutputPath);
  console.log(
    `Copied ${srcName} -> public/fonts/${fontOutputName} (${(fontBytes.length / 1024).toFixed(1)} KB${info.family ? `, family: "${info.family}", weight: ${info.weight}` : ''})`
  );

  if (ext === '.ttf' || ext === '.otf') {
    try {
      const ttf2woff2Mod = await import('ttf2woff2');
      const toWoff2 = ttf2woff2Mod.default ?? ttf2woff2Mod;
      const woff2Buffer = toWoff2(fontBytes);
      const woff2Path = path.join(PUBLIC_FONTS_DIR, `${outBaseName}.woff2`);
      fs.writeFileSync(woff2Path, woff2Buffer);
      console.log(`Wrote public/fonts/${outBaseName}.woff2 (${(woff2Buffer.length / 1024).toFixed(1)} KB)`);
    } catch (err) {
      console.warn(
        `WARNING: Failed to convert ${srcName} to woff2 (${err instanceof Error ? err.message : String(err)}); serving ${fontOutputName}.`
      );
    }
  }
  return info;
}

const IMAGE_JOBS = [
  { src: 'unnamed_erasio (4).png', out: 'scene-main.webp', width: 1920 },
  { src: 'unnamed_erasio (4).png', out: 'scene-main@2x.webp', width: 2560 },
  { src: 'unnamed_erasio (5).png', out: 'foreground-fog.webp', width: 1920 },
  { src: 'unnamed_erasio (1).png', out: 'sky-moon.webp', width: 1920 },
  { src: 'unnamed_erasio (3).png', out: 'sky-forest.webp', width: 1920 },
  { src: 'unnamed_erasio.png', out: 'sky-webs.webp', width: 1920 },
  {
    src: 'WhatsApp_Image_2026-12-02_at_8.17.23_b73d02b5_2K.png',
    out: 'hero-master.webp',
    width: 1920,
  },
];

// 1. Verify all source assets exist before writing anything
const assetEntries = fs.existsSync(ASSETS_DIR) ? fs.readdirSync(ASSETS_DIR) : [];
const modelSource = assetEntries.find((name) => MODEL_GLB_PATTERN.test(name));
const videoSource = assetEntries.find((name) => VIDEO_PATTERN.test(name));
const fontCandidates = assetEntries.filter((name) => FONT_EXT_PATTERN.test(name));
const wordmarkFontSource = findExistingWordmarkSource(fontCandidates);
const textFontSources = fontCandidates.filter((name) => name !== wordmarkFontSource);

const requiredSources = [
  ...new Set(IMAGE_JOBS.map((job) => job.src)),
];

const missing = requiredSources.filter(
  (filename) => !fs.existsSync(path.join(ASSETS_DIR, filename))
);
if (!modelSource) {
  missing.push('hand*.glb (matching /hand.*\\.glb$/i)');
}
if (!videoSource) {
  missing.push('trick*treat* (matching /trick.*treat/i)');
}

if (missing.length > 0) {
  console.error('Missing required source asset(s) in /assets:');
  for (const name of missing) {
    console.error(`  - ${name}`);
  }
  process.exit(1);
}

// Create output directories only after validation passes
fs.mkdirSync(PUBLIC_IMG_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_MODELS_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_VIDEO_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_FONTS_DIR, { recursive: true });
fs.mkdirSync(PUBLIC_BATS_DIR, { recursive: true });

// 2. Optimize hand GLB via gltf-transform CLI (meshopt, no Draco, WebP <= 1024px, no simplification)
const modelInputPath = path.join(ASSETS_DIR, modelSource);
const modelOutputPath = path.join(PUBLIC_MODELS_DIR, 'hand.glb');
const gltfTransformCli = path.join(
  ROOT,
  'node_modules',
  '@gltf-transform',
  'cli',
  'bin',
  'cli.js'
);

console.log(`Optimizing ${modelSource} -> public/models/hand.glb ...`);
execFileSync(
  process.execPath,
  [
    gltfTransformCli,
    'optimize',
    modelInputPath,
    modelOutputPath,
    '--compress',
    'meshopt',
    '--texture-compress',
    'webp',
    '--texture-size',
    '1024',
    '--simplify',
    'false',
  ],
  {
    stdio: 'inherit',
  }
);

const modelBytes = fs.statSync(modelOutputPath).size;
const modelMB = modelBytes / (1024 * 1024);
console.log(
  `Output model size: ${(modelBytes / 1024).toFixed(1)} KB (${modelMB.toFixed(2)} MB)`
);
if (modelBytes >= 2 * 1024 * 1024) {
  console.warn(
    `WARNING: public/models/hand.glb is ${modelMB.toFixed(2)} MB (>= 2 MB threshold).`
  );
}

// 3. Convert opaque PNGs to WebP
for (const job of IMAGE_JOBS) {
  const inputPath = path.join(ASSETS_DIR, job.src);
  const outputPath = path.join(PUBLIC_IMG_DIR, job.out);
  await sharp(inputPath)
    .removeAlpha()
    .resize({ width: job.width })
    .webp({ quality: 84, effort: 5 })
    .toFile(outputPath);

  const outSizeKB = (fs.statSync(outputPath).size / 1024).toFixed(1);
  console.log(`Wrote public/img/${job.out} (${job.width}w, ${outSizeKB} KB)`);
}

// 4. Crop and convert RGBA banner PNG to 1200w button-frame.webp if present in /assets
const bannerInputPath = path.join(ASSETS_DIR, BANNER_SOURCE);
const bannerOutputPath = path.join(PUBLIC_IMG_DIR, 'button-frame.webp');
if (fs.existsSync(bannerInputPath)) {
  const bannerMeta = await sharp(bannerInputPath).metadata();
  let bannerPipeline = sharp(bannerInputPath).ensureAlpha();

  if (bannerMeta.width === 2172 && bannerMeta.height === 724) {
    bannerPipeline = bannerPipeline.extract({
      left: 20,
      top: 15,
      width: 2137,
      height: 604,
    });
  } else {
    console.warn(
      `WARNING: ${BANNER_SOURCE} is ${bannerMeta.width}x${bannerMeta.height} (expected 2172x724); using sharp trim() instead.`
    );
    bannerPipeline = bannerPipeline.trim();
  }

  await bannerPipeline
    .resize({ width: 1200 })
    .webp({ quality: 92, alphaQuality: 100 })
    .toFile(bannerOutputPath);

  const bannerOutKB = (fs.statSync(bannerOutputPath).size / 1024).toFixed(1);
  console.log(`Wrote public/img/button-frame.webp (1200w, ${bannerOutKB} KB)`);
} else {
  console.log(
    `Skipping ${BANNER_SOURCE} (not in /assets; keeping existing public/img/button-frame.webp if present).`
  );
}

// 5. Copy Trick or Treat video to public/video/trick-or-treat.mp4
const videoInputPath = path.join(ASSETS_DIR, videoSource);
const videoOutputPath = path.join(PUBLIC_VIDEO_DIR, 'trick-or-treat.mp4');
fs.copyFileSync(videoInputPath, videoOutputPath);
const videoSizeKB = (fs.statSync(videoOutputPath).size / 1024).toFixed(1);
console.log(
  `Copied ${videoSource} -> public/video/trick-or-treat.mp4 (${videoSizeKB} KB)`
);

// 6. Copy custom wordmark font and text font faces to public/fonts/ (+ .woff2 conversion)
if (fontCandidates.length > 1) {
  console.log(`Found font files in /assets: ${fontCandidates.join(', ')}`);
}
if (wordmarkFontSource) {
  await copyAndConvertFont(wordmarkFontSource, 'kiroween-display');
} else {
  console.log('No wordmark font file (.ttf/.otf/.woff/.woff2) found in /assets.');
}

if (textFontSources.length > 0) {
  for (const textSrc of textFontSources) {
    const ext = path.extname(textSrc).toLowerCase();
    const rawBytes = fs.readFileSync(path.join(ASSETS_DIR, textSrc));
    const info =
      ext === '.ttf' || ext === '.otf'
        ? readSfntInfo(rawBytes)
        : { family: null, subfamily: null, weight: 400, italic: false, license: null };
    const weightTag = `${info.weight}${info.italic ? '-italic' : ''}`;
    const exportedInfo = await copyAndConvertFont(textSrc, `kiroween-text-${weightTag}`);
    if (exportedInfo.license) {
      const firstLine = exportedInfo.license.split(/\r?\n/)[0].trim();
      console.log(`License for "${exportedInfo.family ?? textSrc}": ${firstLine}`);
    }
  }
} else {
  console.log('No additional text font file found in /assets.');
}

// 7. Extract transparent bat sprites (+ blur, + red rim, manifest.json, _contact.png)
const batSources = BAT_SOURCE_PATTERNS.map((pat) =>
  assetEntries.find((name) => pat.test(name))
).filter((name) => Boolean(name));

if (batSources.length < 2) {
  const jpegFallback = assetEntries.filter(
    (name) => /\.(jpe?g)$/i.test(name) && !batSources.includes(name)
  );
  console.log(
    `Bat image exact names missing; JPEG candidates in /assets: ${jpegFallback.join(', ')}`
  );
  for (const name of jpegFallback) {
    if (batSources.length < 2) batSources.push(name);
  }
}

if (batSources.length > 0) {
  // Clean stale generated bat files before writing new set
  for (const existing of fs.readdirSync(PUBLIC_BATS_DIR)) {
    fs.unlinkSync(path.join(PUBLIC_BATS_DIR, existing));
  }

  const runBatExtraction = async (minAreaPx) => {
    const sheets = [];
    for (const srcName of batSources) {
      const srcPath = path.join(ASSETS_DIR, srcName);
      const { data: gray, info } = await sharp(srcPath)
        .greyscale()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const w = info.width;
      const h = info.height;
      const alphaGrid = new Uint8Array(w * h);
      for (let i = 0; i < gray.length; i++) {
        const t = (BAT_LUM_WHITE - gray[i]) / (BAT_LUM_WHITE - BAT_LUM_BLACK);
        alphaGrid[i] = Math.round(smoothstep01(t) * 255);
      }

      const maxAreaPx = Math.floor(w * h * BAT_MAX_AREA_FRACTION);
      const { labels, components } = extractConnectedBats(
        alphaGrid,
        w,
        h,
        minAreaPx,
        maxAreaPx
      );
      sheets.push({ srcName, w, h, alphaGrid, labels, components });
    }
    return sheets;
  };

  let sheets = await runBatExtraction(BAT_MIN_AREA_DEFAULT);
  let totalCount = sheets.reduce((sum, s) => sum + s.components.length, 0);

  if (totalCount < 18) {
    console.warn(
      `WARNING: Extracted only ${totalCount} bat sprites with minArea=${BAT_MIN_AREA_DEFAULT}; lowering threshold to ${BAT_MIN_AREA_FALLBACK}px.`
    );
    sheets = await runBatExtraction(BAT_MIN_AREA_FALLBACK);
    totalCount = sheets.reduce((sum, s) => sum + s.components.length, 0);
  }

  const manifest = [];
  const contactEntries = [];
  let batIndex = 0;

  for (const sheet of sheets) {
    const { srcName, w, h, alphaGrid, labels, components } = sheet;
    console.log(`Extracted ${components.length} bat sprite(s) from ${srcName} (${w}x${h})`);

    for (const comp of components) {
      batIndex++;
      const tag = `bat-${String(batIndex).padStart(2, '0')}`;
      const x0 = Math.max(0, comp.minX - BAT_PADDING_PX);
      const y0 = Math.max(0, comp.minY - BAT_PADDING_PX);
      const x1 = Math.min(w - 1, comp.maxX + BAT_PADDING_PX);
      const y1 = Math.min(h - 1, comp.maxY + BAT_PADDING_PX);
      const cw = x1 - x0 + 1;
      const ch = y1 - y0 + 1;

      const mainRaw = Buffer.alloc(cw * ch * 4);
      const rimRaw = Buffer.alloc(cw * ch * 4);

      for (let py = 0; py < ch; py++) {
        const sy = y0 + py;
        const rowBase = sy * w;
        for (let px = 0; px < cw; px++) {
          const sx = x0 + px;
          const idx = rowBase + sx;
          let a = 0;
          if (labels[idx] === comp.label) {
            a = alphaGrid[idx];
          } else if (alphaGrid[idx] > 0 && alphaGrid[idx] <= 128) {
            // Retain smooth anti-aliased edge adjacent (<=2px) only to THIS bat component
            let nearOwn = false;
            for (let dy = -2; dy <= 2 && !nearOwn; dy++) {
              const ny = sy + dy;
              if (ny < 0 || ny >= h) continue;
              for (let dx = -2; dx <= 2; dx++) {
                const nx = sx + dx;
                if (nx < 0 || nx >= w) continue;
                if (labels[ny * w + nx] === comp.label) {
                  nearOwn = true;
                  break;
                }
              }
            }
            if (nearOwn) a = alphaGrid[idx];
          }

          const outOff = (py * cw + px) * 4;
          mainRaw[outOff] = 0;
          mainRaw[outOff + 1] = 0;
          mainRaw[outOff + 2] = 0;
          mainRaw[outOff + 3] = a;

          rimRaw[outOff] = BAT_RIM_RGB[0];
          rimRaw[outOff + 1] = BAT_RIM_RGB[1];
          rimRaw[outOff + 2] = BAT_RIM_RGB[2];
          rimRaw[outOff + 3] = a;
        }
      }

      const scaleFactor = Math.max(cw, ch) > BAT_MAX_SIDE_PX
        ? BAT_MAX_SIDE_PX / Math.max(cw, ch)
        : 1;
      const outW = Math.max(1, Math.round(cw * scaleFactor));
      const outH = Math.max(1, Math.round(ch * scaleFactor));

      const mainFile = `${tag}.webp`;
      const blurFile = `${tag}-blur.webp`;
      const rimFile = `${tag}-rim.webp`;

      const mainPng = await sharp(mainRaw, { raw: { width: cw, height: ch, channels: 4 } })
        .resize(outW, outH, { fit: 'fill' })
        .png()
        .toBuffer();

      await sharp(mainPng)
        .webp({ quality: 90, alphaQuality: 100 })
        .toFile(path.join(PUBLIC_BATS_DIR, mainFile));

      const transparentExtend = {
        top: BAT_HALO_MARGIN_PX,
        bottom: BAT_HALO_MARGIN_PX,
        left: BAT_HALO_MARGIN_PX,
        right: BAT_HALO_MARGIN_PX,
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      };

      await sharp(mainPng)
        .extend(transparentExtend)
        .blur(BAT_BLUR_SIGMA)
        .webp({ quality: 90, alphaQuality: 100 })
        .toFile(path.join(PUBLIC_BATS_DIR, blurFile));

      const rimPng = await sharp(rimRaw, { raw: { width: cw, height: ch, channels: 4 } })
        .resize(outW, outH, { fit: 'fill' })
        .extend(transparentExtend)
        .blur(BAT_RIM_SIGMA)
        .png()
        .toBuffer();

      await sharp(rimPng)
        .webp({ quality: 90, alphaQuality: 100 })
        .toFile(path.join(PUBLIC_BATS_DIR, rimFile));

      manifest.push({
        file: mainFile,
        w: outW,
        h: outH,
        source: srcName,
      });

      contactEntries.push({ tag, mainPng, rimPng, outW, outH });
    }
  }

  fs.writeFileSync(
    path.join(PUBLIC_BATS_DIR, 'manifest.json'),
    JSON.stringify(manifest, null, 2)
  );

  console.log(
    `Wrote ${manifest.length} bat sprite sets + manifest.json in public/img/bats/`
  );
  if (manifest.length < 18) {
    console.warn(`WARNING: Total extracted bat sprites is ${manifest.length} (< 18).`);
  }
} else {
  console.warn('WARNING: No bat images found in /assets.');
}

// 8. Generate navbar vein texture (public/img/nav-veins.webp, 3200x192)
await generateNavVeinsTexture(path.join(PUBLIC_IMG_DIR, 'nav-veins.webp'));

// 9. Process Registration pumpkin portrait video + poster frame
const pumpkinVideoSource = assetEntries.find((name) => PUMPKIN_VIDEO_PATTERN.test(name));
if (pumpkinVideoSource && ffmpegPath) {
  const srcVideoPath = path.join(ASSETS_DIR, pumpkinVideoSource);
  const outMp4Path = path.join(PUBLIC_VIDEO_DIR, 'pumpkins.mp4');
  const outWebmPath = path.join(PUBLIC_VIDEO_DIR, 'pumpkins.webm');
  const outPosterPath = path.join(PUBLIC_IMG_DIR, 'pumpkins-poster.webp');

  console.log(`Transcoding ${pumpkinVideoSource} -> public/video/pumpkins.{mp4,webm} ...`);
  execFileSync(
    ffmpegPath,
    [
      '-y',
      '-i',
      srcVideoPath,
      '-an',
      '-vf',
      'scale=540:960:flags=lanczos',
      '-c:v',
      'libx264',
      '-pix_fmt',
      'yuv420p',
      '-crf',
      '23',
      '-preset',
      'medium',
      '-movflags',
      '+faststart',
      outMp4Path,
    ],
    { stdio: 'inherit' }
  );

  try {
    execFileSync(
      ffmpegPath,
      [
        '-y',
        '-i',
        srcVideoPath,
        '-an',
        '-vf',
        'scale=540:960:flags=lanczos',
        '-c:v',
        'libvpx-vp9',
        '-crf',
        '32',
        '-b:v',
        '0',
        '-deadline',
        'good',
        '-row-mt',
        '1',
        outWebmPath,
      ],
      { stdio: 'inherit' }
    );
  } catch (err) {
    console.warn(
      `WARNING: Optional pumpkins.webm encode failed (${err instanceof Error ? err.message : String(err)}); pumpkins.mp4 ready.`
    );
  }

  // Extract poster frame at ~1s with near-black crushed cleanly to pure #000
  const posterProbe = spawnSync(
    ffmpegPath,
    [
      '-y',
      '-ss',
      '1.0',
      '-i',
      srcVideoPath,
      '-an',
      '-frames:v',
      '1',
      '-vf',
      'scale=540:960:flags=lanczos',
      '-f',
      'image2pipe',
      '-vcodec',
      'png',
      'pipe:1',
    ],
    { maxBuffer: 10 * 1024 * 1024 }
  );
  if (posterProbe.status === 0 && posterProbe.stdout?.length > 0) {
    const { data: pRaw, info: pInfo } = await sharp(posterProbe.stdout)
      .removeAlpha()
      .raw()
      .toBuffer({ resolveWithObject: true });
    for (let i = 0; i < pRaw.length; i += 3) {
      if (pRaw[i] <= 10 && pRaw[i + 1] <= 10 && pRaw[i + 2] <= 10) {
        pRaw[i] = 0;
        pRaw[i + 1] = 0;
        pRaw[i + 2] = 0;
      }
    }
    await sharp(pRaw, { raw: { width: pInfo.width, height: pInfo.height, channels: 3 } })
      .webp({ quality: 88 })
      .toFile(outPosterPath);
  }

  const mp4KB = (fs.statSync(outMp4Path).size / 1024).toFixed(1);
  console.log(`Wrote public/video/pumpkins.mp4 (${mp4KB} KB, 540x960, no audio)`);
} else {
  console.warn('WARNING: lively pumpkin video or ffmpeg binary missing; skipped pumpkins video.');
}

// 10. Cut out and resize pumpkin expression mascots (happy, angry, thinking) + contact sheet
const jpegCandidates = assetEntries.filter((name) => /\.(jpe?g|png|webp)$/i.test(name));
let dualPumpkinSrc = null;
let thinkingPumpkinSrc = null;

for (const name of jpegCandidates) {
  try {
    const meta = await sharp(path.join(ASSETS_DIR, name)).metadata();
    if (meta.width === 1600 && meta.height === 800) dualPumpkinSrc = name;
    else if (meta.width === 1281 && meta.height === 1228) thinkingPumpkinSrc = name;
  } catch {
    // skip unreadable
  }
}

async function processPumpkinCutout(pipeline, outName, fadeInnerR, fadeOuterR) {
  // Pass 1: Key out neutral light/mid-grey background & outer smudge haze without touching warm hues
  const { data: raw1, info: info1 } = await pipeline
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const w1 = info1.width;
  const h1 = info1.height;
  for (let i = 0; i < raw1.length; i += 4) {
    const r = raw1[i];
    const g = raw1[i + 1];
    const b = raw1[i + 2];
    const max = Math.max(r, g, b);
    const min = Math.min(r, g, b);
    const sat = max > 0 ? (max - min) / max : 0;
    const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;

    if (sat < 0.22 && lum > 85) {
      const t = (lum - 85) / (195 - 85);
      const keep = 1 - smoothstep01(t);
      raw1[i + 3] = Math.round(raw1[i + 3] * keep);
      const colorScale = Math.pow(keep, 1.8);
      raw1[i] = Math.round(r * colorScale);
      raw1[i + 1] = Math.round(g * colorScale);
      raw1[i + 2] = Math.round(b * colorScale);
    }
  }

  // Pass 2: Trim transparent perimeter to active smudge/pumpkin bounds
  const trimmedPng = await sharp(raw1, { raw: { width: w1, height: h1, channels: 4 } })
    .trim({ threshold: 10 })
    .png()
    .toBuffer();

  // Pass 3: Soft elliptical outer edge fade so dark smudge melts seamlessly into #191216
  const { data: raw2, info: info2 } = await sharp(trimmedPng)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const w2 = info2.width;
  const h2 = info2.height;
  const cx = w2 * 0.5;
  const cy = h2 * 0.5;
  const rx = w2 * 0.5;
  const ry = h2 * 0.5;

  for (let y = 0; y < h2; y++) {
    const dy = (y - cy) / ry;
    for (let x = 0; x < w2; x++) {
      const dx = (x - cx) / rx;
      const dist = Math.hypot(dx, dy);
      if (dist > fadeInnerR) {
        const idx = (y * w2 + x) * 4;
        const r = raw2[idx];
        const g = raw2[idx + 1];
        const b = raw2[idx + 2];
        const max = Math.max(r, g, b);
        const sat = max > 0 ? (max - Math.min(r, g, b)) / max : 0;
        const lum = 0.2126 * r + 0.7152 * g + 0.0722 * b;
        // Preserve bright sparkles / ? tips inside outer fade while melting dim neutral smudge
        if (sat < 0.45 || lum < 130) {
          const edgeFade = 1 - smoothstep01((dist - fadeInnerR) / Math.max(0.01, fadeOuterR - fadeInnerR));
          raw2[idx + 3] = Math.round(raw2[idx + 3] * edgeFade);
        }
      }
    }
  }

  const outPng = await sharp(raw2, { raw: { width: w2, height: h2, channels: 4 } })
    .resize({ height: 256, fit: 'contain', background: { r: 0, g: 0, b: 0, alpha: 0 } })
    .png()
    .toBuffer();

  const outPath = path.join(PUBLIC_IMG_DIR, outName);
  await sharp(outPng)
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(outPath);

  const meta = await sharp(outPath).metadata();
  const kb = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Wrote public/img/${outName} (${meta.width}x${meta.height}, ${kb} KB)`);
  return { outPng, w: meta.width ?? 256, h: meta.height ?? 256 };
}

if (dualPumpkinSrc && thinkingPumpkinSrc) {
  const dualPath = path.join(ASSETS_DIR, dualPumpkinSrc);
  const thinkPath = path.join(ASSETS_DIR, thinkingPumpkinSrc);

  await processPumpkinCutout(
    sharp(dualPath).extract({ left: 0, top: 0, width: 800, height: 800 }),
    'pumpkin-happy.webp',
    0.58,
    0.88
  );
  await processPumpkinCutout(
    sharp(dualPath).extract({ left: 800, top: 0, width: 800, height: 800 }),
    'pumpkin-angry.webp',
    0.56,
    0.86
  );
  await processPumpkinCutout(
    sharp(thinkPath),
    'pumpkin-thinking.webp',
    0.82,
    1.04
  );
} else {
  console.warn('WARNING: Missing 1600x800 or 1281x1228 pumpkin mascot images in /assets.');
}

// 11. Extract Coffin card front illustration (flood-fill corners + 1px feather + trim)
const coffinSource = assetEntries.find(
  (name) => COFFIN_IMAGE_PATTERN.test(name) && /\.(png|jpe?g|webp)$/i.test(name)
);
if (coffinSource) {
  const { data: cRaw, info: cInfo } = await sharp(path.join(ASSETS_DIR, coffinSource))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const cw = cInfo.width;
  const ch = cInfo.height;
  const totalPx = cw * ch;
  const visited = new Uint8Array(totalPx);
  const isBg = new Uint8Array(totalPx);
  const queue = new Int32Array(totalPx);

  // Average the 4 corner pixels as flat background sample (~#E4E1DE)
  const cornerCoords = [
    [0, 0],
    [cw - 1, 0],
    [0, ch - 1],
    [cw - 1, ch - 1],
  ];
  let refR = 0;
  let refG = 0;
  let refB = 0;
  for (const [cx, cy] of cornerCoords) {
    const off = (cy * cw + cx) * 4;
    refR += cRaw[off];
    refG += cRaw[off + 1];
    refB += cRaw[off + 2];
  }
  refR /= 4;
  refG /= 4;
  refB /= 4;

  const isBgMatch = (idx) => {
    const off = idx * 4;
    const dr = cRaw[off] - refR;
    const dg = cRaw[off + 1] - refG;
    const db = cRaw[off + 2] - refB;
    return Math.hypot(dr, dg, db) <= COFFIN_BG_TOLERANCE;
  };

  let qHead = 0;
  let qTail = 0;
  for (const [cx, cy] of cornerCoords) {
    const idx = cy * cw + cx;
    if (!visited[idx] && isBgMatch(idx)) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % cw;
    const y = (idx - x) / cw;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < cw ? idx + 1 : -1,
      y > 0 ? idx - cw : -1,
      y + 1 < ch ? idx + cw : -1,
    ];
    for (const nIdx of neighbors) {
      if (nIdx >= 0 && !visited[nIdx]) {
        visited[nIdx] = 1;
        if (isBgMatch(nIdx)) {
          isBg[nIdx] = 1;
          queue[qTail++] = nIdx;
        }
      }
    }
  }

  // Compute 1px boundary feather + de-fringe bright grey anti-aliased edge pixels
  for (let y = 0; y < ch; y++) {
    for (let x = 0; x < cw; x++) {
      const idx = y * cw + x;
      const off = idx * 4;
      if (isBg[idx]) {
        cRaw[off] = 0;
        cRaw[off + 1] = 0;
        cRaw[off + 2] = 0;
        cRaw[off + 3] = 0;
        continue;
      }

      // Check 8-neighborhood for exterior background adjacency
      let touchesBg = false;
      for (let dy = -1; dy <= 1 && !touchesBg; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= ch) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= cw) continue;
          if (isBg[ny * cw + nx]) {
            touchesBg = true;
            break;
          }
        }
      }

      if (touchesBg) {
        const r = cRaw[off];
        const g = cRaw[off + 1];
        const b = cRaw[off + 2];
        const distToBg = Math.hypot(r - refR, g - refG, b - refB);
        // Smooth 1px feather based on how close the perimeter AA pixel still is to background grey
        const featherT = smoothstep01((distToBg - 14) / 110);
        // Slightly dampen edge alpha for a clean 1px melt while preserving black outline solidity
        const alphaScale = 0.25 + 0.75 * featherT;
        cRaw[off + 3] = Math.round(255 * Math.min(1, alphaScale));
        // Decontaminate pale grey spill so #000 background never shows a grey halo
        if (r > 55 && g > 50 && b > 48 && Math.max(r, g, b) - Math.min(r, g, b) < 24) {
          cRaw[off] = Math.round(r * 0.2);
          cRaw[off + 1] = Math.round(g * 0.16);
          cRaw[off + 2] = Math.round(b * 0.16);
        }
      }
    }
  }

  const trimmedBuf = await sharp(cRaw, { raw: { width: cw, height: ch, channels: 4 } })
    .trim({ threshold: 2 })
    .png()
    .toBuffer();

  // Measure trimmed hexagon vertices in % of trimmed box so --coffin-clip matches 1:1
  const { data: tRaw, info: tInfo } = await sharp(trimmedBuf)
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  const tw = tInfo.width;
  const th = tInfo.height;
  const scanRowSpan = (yFrac) => {
    const ry = Math.min(th - 1, Math.max(0, Math.round(yFrac * (th - 1))));
    let minX = tw;
    let maxX = -1;
    for (let x = 0; x < tw; x++) {
      if (tRaw[(ry * tw + x) * 4 + 3] > 90) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    return {
      minPct: ((minX / (tw - 1)) * 100).toFixed(2),
      maxPct: ((maxX / (tw - 1)) * 100).toFixed(2),
    };
  };
  let wingY = 0;
  let widestSpan = -1;
  for (let y = 0; y < Math.round(th * 0.45); y++) {
    let minX = tw;
    let maxX = -1;
    for (let x = 0; x < tw; x++) {
      if (tRaw[(y * tw + x) * 4 + 3] > 90) {
        if (x < minX) minX = x;
        if (x > maxX) maxX = x;
      }
    }
    if (maxX - minX > widestSpan) {
      widestSpan = maxX - minX;
      wingY = y;
    }
  }
  const topSpan = scanRowSpan(0.005);
  const botSpan = scanRowSpan(0.995);
  const wingPctY = ((wingY / (th - 1)) * 100).toFixed(2);
  const wingSpan = scanRowSpan(wingY / (th - 1));
  console.log(
    `Coffin trimmed ${tw}x${th} | measured polygon: (${topSpan.minPct}% 0.3%, ${topSpan.maxPct}% 0.3%, ${wingSpan.maxPct}% ${wingPctY}%, ${botSpan.maxPct}% 99.7%, ${botSpan.minPct}% 99.7%, ${wingSpan.minPct}% ${wingPctY}%)`
  );

  const out1xPath = path.join(PUBLIC_IMG_DIR, 'coffin-front.webp');
  const out2xPath = path.join(PUBLIC_IMG_DIR, 'coffin-front@2x.webp');

  await sharp(trimmedBuf)
    .resize({ width: 768 })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(out1xPath);

  await sharp(trimmedBuf)
    .resize({ width: 1280 })
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(out2xPath);

  const c1KB = (fs.statSync(out1xPath).size / 1024).toFixed(1);
  const c2KB = (fs.statSync(out2xPath).size / 1024).toFixed(1);
  console.log(
    `Wrote public/img/coffin-front.webp (${c1KB} KB) and coffin-front@2x.webp (${c2KB} KB)`
  );
} else {
  console.warn('WARNING: Coffin image not found in /assets.');
}

// 12. Extract 4x4 Pixel Arcade Sprite Atlas + arcadeSprites.json + _sprites-contact.png
const ARCADE_SPRITE_NAMES = [
  'pac-orange',
  'pac-bone',
  'pac-witch',
  'pac-pumpkin',
  'ghost-orange',
  'ghost-purple',
  'ghost-bone',
  'ghost-frank',
  'ghost-vamp',
  'ghost-scream',
  'ghost-devil',
  'ghost-mummy',
  'cherries',
  'potion',
  'spider',
  'web',
];
const SPRITE_BG_MAX_CHANNEL = 28;
const ATLAS_CELL_SIZE = 64;

let spriteSheetSrc = null;
for (const name of assetEntries) {
  if (!/\.png$/i.test(name)) continue;
  try {
    const meta = await sharp(path.join(ASSETS_DIR, name)).metadata();
    if (meta.width === 1254 && meta.height === 1254) {
      spriteSheetSrc = name;
      break;
    }
  } catch {
    // skip unreadable png
  }
}

function detectLogicalBlockSize(raw, w, h) {
  // Collect run lengths of consistent pixel color across center scanlines
  const runCounts = new Map();
  const sampleStep = 3;
  const recordRun = (len) => {
    if (len >= 5 && len <= 14) {
      runCounts.set(len, (runCounts.get(len) ?? 0) + 1);
    }
  };

  for (let y = 0; y < h; y += sampleStep) {
    let runLen = 0;
    let pr = -1;
    let pg = -1;
    let pb = -1;
    let pa = 0;
    for (let x = 0; x < w; x++) {
      const off = (y * w + x) * 4;
      const a = raw[off + 3];
      const r = raw[off];
      const g = raw[off + 1];
      const b = raw[off + 2];
      const same =
        pa === (a > 128 ? 1 : 0) &&
        Math.abs(r - pr) + Math.abs(g - pg) + Math.abs(b - pb) < 28;
      if (same) {
        runLen++;
      } else {
        if (pa === 1) recordRun(runLen);
        runLen = 1;
        pr = r;
        pg = g;
        pb = b;
        pa = a > 128 ? 1 : 0;
      }
    }
    if (pa === 1) recordRun(runLen);
  }

  let bestBlock = 0;
  let bestScore = 0;
  for (let candidate = 7; candidate <= 11; candidate += 0.5) {
    let score = 0;
    for (const [len, count] of runCounts.entries()) {
      const ratio = len / candidate;
      const nearestMult = Math.round(ratio);
      if (nearestMult >= 1 && Math.abs(ratio - nearestMult) <= 0.16) {
        score += count;
      }
    }
    if (score > bestScore) {
      bestScore = score;
      bestBlock = candidate;
    }
  }

  return bestScore > 15 ? bestBlock : 0;
}

if (spriteSheetSrc) {
  const sheetBuf = sharp(path.join(ASSETS_DIR, spriteSheetSrc)).ensureAlpha();
  const { data: sRaw, info: sInfo } = await sheetBuf
    .raw()
    .toBuffer({ resolveWithObject: true });

  const sw = sInfo.width;
  const sh = sInfo.height;
  const cellBuffers = [];
  const manifestSprites = {};
  const trimmedCells = [];

  for (let i = 0; i < ARCADE_SPRITE_NAMES.length; i++) {
    const name = ARCADE_SPRITE_NAMES[i];
    const col = i % 4;
    const row = Math.floor(i / 4);
    const x0 = Math.round((col * sw) / 4);
    const x1 = Math.round(((col + 1) * sw) / 4);
    const y0 = Math.round((row * sh) / 4);
    const y1 = Math.round(((row + 1) * sh) / 4);
    const cw = x1 - x0;
    const ch = y1 - y0;

    const cRaw = Buffer.alloc(cw * ch * 4);
    for (let y = 0; y < ch; y++) {
      for (let x = 0; x < cw; x++) {
        const srcOff = ((y0 + y) * sw + (x0 + x)) * 4;
        const dstOff = (y * cw + x) * 4;
        cRaw[dstOff] = sRaw[srcOff];
        cRaw[dstOff + 1] = sRaw[srcOff + 1];
        cRaw[dstOff + 2] = sRaw[srcOff + 2];
        cRaw[dstOff + 3] = 255;
      }
    }

    const totalCell = cw * ch;
    const isNearBlack = (idx) => {
      const off = idx * 4;
      return (
        Math.max(cRaw[off], cRaw[off + 1], cRaw[off + 2]) < SPRITE_BG_MAX_CHANNEL
      );
    };

    if (name === 'web') {
      for (let idx = 0; idx < totalCell; idx++) {
        if (isNearBlack(idx)) {
          const off = idx * 4;
          cRaw[off] = 0;
          cRaw[off + 1] = 0;
          cRaw[off + 2] = 0;
          cRaw[off + 3] = 0;
        }
      }
    } else {
      const visited = new Uint8Array(totalCell);
      const isBg = new Uint8Array(totalCell);
      const queue = new Int32Array(totalCell);
      let qHead = 0;
      let qTail = 0;

      const pushBorder = (idx) => {
        if (!visited[idx] && isNearBlack(idx)) {
          visited[idx] = 1;
          isBg[idx] = 1;
          queue[qTail++] = idx;
        }
      };

      for (let x = 0; x < cw; x++) {
        pushBorder(x);
        pushBorder((ch - 1) * cw + x);
      }
      for (let y = 1; y < ch - 1; y++) {
        pushBorder(y * cw);
        pushBorder(y * cw + (cw - 1));
      }

      while (qHead < qTail) {
        const idx = queue[qHead++];
        const x = idx % cw;
        const y = (idx - x) / cw;
        const neighbors = [
          x > 0 ? idx - 1 : -1,
          x + 1 < cw ? idx + 1 : -1,
          y > 0 ? idx - cw : -1,
          y + 1 < ch ? idx + cw : -1,
        ];
        for (const nIdx of neighbors) {
          if (nIdx >= 0 && !visited[nIdx]) {
            visited[nIdx] = 1;
            if (isNearBlack(nIdx)) {
              isBg[nIdx] = 1;
              queue[qTail++] = nIdx;
            }
          }
        }
      }

      for (let idx = 0; idx < totalCell; idx++) {
        if (isBg[idx]) {
          const off = idx * 4;
          cRaw[off] = 0;
          cRaw[off + 1] = 0;
          cRaw[off + 2] = 0;
          cRaw[off + 3] = 0;
        }
      }
    }

    const trimmedInfo = await sharp(cRaw, {
      raw: { width: cw, height: ch, channels: 4 },
    })
      .trim({ threshold: 1 })
      .raw()
      .toBuffer({ resolveWithObject: true });

    const tw = trimmedInfo.info.width;
    const th = trimmedInfo.info.height;
    const tRaw = trimmedInfo.data;
    const detectedBlock = detectLogicalBlockSize(tRaw, tw, th);
    trimmedCells.push({ name, index: i, col, row, tw, th, tRaw, detectedBlock });
  }

  // Derive consistent logical pixel block size across all sheet cells (~8-9px)
  const validBlocks = trimmedCells
    .map((c) => c.detectedBlock)
    .filter((b) => b > 0)
    .sort((a, b) => a - b);
  const sharedBlockPx =
    validBlocks.length > 0 ? validBlocks[Math.floor(validBlocks.length / 2)] : 8.5;

  const nativeCells = trimmedCells.map((c) => {
    const nativeW = Math.max(8, Math.round(c.tw / sharedBlockPx));
    const nativeH = Math.max(8, Math.round(c.th / sharedBlockPx));
    return { ...c, nativeW, nativeH };
  });

  const maxNativeSide = Math.max(
    1,
    ...nativeCells.map((c) => Math.max(c.nativeW, c.nativeH))
  );
  const uniformAtlasScale = (ATLAS_CELL_SIZE - 4) / maxNativeSide;

  for (const c of nativeCells) {
    const nRaw = Buffer.alloc(c.nativeW * c.nativeH * 4);
    for (let ny = 0; ny < c.nativeH; ny++) {
      const sampleY = Math.min(
        c.th - 1,
        Math.floor(((ny + 0.5) / c.nativeH) * c.th)
      );
      for (let nx = 0; nx < c.nativeW; nx++) {
        const sampleX = Math.min(
          c.tw - 1,
          Math.floor(((nx + 0.5) / c.nativeW) * c.tw)
        );
        const srcOff = (sampleY * c.tw + sampleX) * 4;
        const dstOff = (ny * c.nativeW + nx) * 4;
        nRaw[dstOff] = c.tRaw[srcOff];
        nRaw[dstOff + 1] = c.tRaw[srcOff + 1];
        nRaw[dstOff + 2] = c.tRaw[srcOff + 2];
        nRaw[dstOff + 3] = c.tRaw[srcOff + 3] > 128 ? 255 : 0;
      }
    }

    const downsampledPng = await sharp(nRaw, {
      raw: { width: c.nativeW, height: c.nativeH, channels: 4 },
    })
      .png()
      .toBuffer();

    const drawW = Math.min(
      ATLAS_CELL_SIZE,
      Math.max(1, Math.round(c.nativeW * uniformAtlasScale))
    );
    const drawH = Math.min(
      ATLAS_CELL_SIZE,
      Math.max(1, Math.round(c.nativeH * uniformAtlasScale))
    );
    const spriteCellBuf = await sharp(downsampledPng)
      .resize(drawW, drawH, { kernel: sharp.kernel.nearest })
      .extend({
        top: Math.floor((ATLAS_CELL_SIZE - drawH) / 2),
        bottom: Math.ceil((ATLAS_CELL_SIZE - drawH) / 2),
        left: Math.floor((ATLAS_CELL_SIZE - drawW) / 2),
        right: Math.ceil((ATLAS_CELL_SIZE - drawW) / 2),
        background: { r: 0, g: 0, b: 0, alpha: 0 },
      })
      .png()
      .toBuffer();

    const cellLeft = c.col * ATLAS_CELL_SIZE;
    const cellTop = c.row * ATLAS_CELL_SIZE;
    cellBuffers.push({ input: spriteCellBuf, left: cellLeft, top: cellTop });

    manifestSprites[c.name] = {
      name: c.name,
      index: c.index,
      col: c.col,
      row: c.row,
      x: cellLeft,
      y: cellTop,
      w: ATLAS_CELL_SIZE,
      h: ATLAS_CELL_SIZE,
      drawX: cellLeft + Math.floor((ATLAS_CELL_SIZE - drawW) / 2),
      drawY: cellTop + Math.floor((ATLAS_CELL_SIZE - drawH) / 2),
      drawW,
      drawH,
      nativeW: c.nativeW,
      nativeH: c.nativeH,
    };
  }

  const atlasSize = ATLAS_CELL_SIZE * 4;
  const atlasOutPath = path.join(PUBLIC_IMG_DIR, 'arcade-sprites.png');
  await sharp({
    create: {
      width: atlasSize,
      height: atlasSize,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(cellBuffers)
    .png()
    .toFile(atlasOutPath);

  const jsonOutPath = path.join(ROOT, 'src', 'content', 'arcadeSprites.json');
  fs.writeFileSync(
    jsonOutPath,
    JSON.stringify(
      {
        atlas: '/img/arcade-sprites.png',
        width: atlasSize,
        height: atlasSize,
        cellSize: ATLAS_CELL_SIZE,
        cols: 4,
        rows: 4,
        sprites: manifestSprites,
      },
      null,
      2
    )
  );

  console.log(
    `Wrote public/img/arcade-sprites.png (${atlasSize}x${atlasSize}) and src/content/arcadeSprites.json`
  );
} else {
  console.warn('WARNING: 1254x1254 pixel sprite sheet not found in /assets.');
}

// 13. Process Security Monitor FNAF portrait feed -> public/video/fnaf.mp4 + public/img/fnaf-poster.webp
const fnafVideoSource = assetEntries.find((name) => FNAF_VIDEO_PATTERN.test(name));
if (fnafVideoSource) {
  const srcFnafPath = path.join(ASSETS_DIR, fnafVideoSource);
  const outFnafMp4Path = path.join(PUBLIC_VIDEO_DIR, 'fnaf.mp4');
  const outFnafPosterPath = path.join(PUBLIC_IMG_DIR, 'fnaf-poster.webp');

  if (ffmpegPath) {
    execFileSync(
      ffmpegPath,
      [
        '-y',
        '-i',
        srcFnafPath,
        '-c',
        'copy',
        '-movflags',
        '+faststart',
        outFnafMp4Path,
      ],
      { stdio: 'inherit' }
    );

    const fnafPosterProbe = spawnSync(
      ffmpegPath,
      [
        '-y',
        '-ss',
        '1.5',
        '-i',
        srcFnafPath,
        '-an',
        '-frames:v',
        '1',
        '-f',
        'image2pipe',
        '-vcodec',
        'png',
        'pipe:1',
      ],
      { maxBuffer: 10 * 1024 * 1024 }
    );
    if (fnafPosterProbe.status === 0 && fnafPosterProbe.stdout?.length > 0) {
      await sharp(fnafPosterProbe.stdout)
        .webp({ quality: 88 })
        .toFile(outFnafPosterPath);
    }
  } else {
    fs.copyFileSync(srcFnafPath, outFnafMp4Path);
  }

  const fnafKB = (fs.statSync(outFnafMp4Path).size / 1024).toFixed(1);
  console.log(`Wrote public/video/fnaf.mp4 (${fnafKB} KB)`);
} else {
  console.warn('WARNING: fnaf*.mp4 not found in /assets; skipped security monitor feed video.');
}

// 14. Process 404 crawling hand run cycle -> public/img/hand-run.webp + handFrames.json + _hand-contact.png
const HAND_RUN_TARGET_H = 256;
const HAND_WHITE_TOLERANCE = 22;
const handRunSource = assetEntries.find(
  (name) => /hand.*run/i.test(name) && /\.(png|jpe?g|webp)$/i.test(name)
);

if (handRunSource) {
  const { data: hRaw, info: hInfo } = await sharp(path.join(ASSETS_DIR, handRunSource))
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const hw = hInfo.width;
  const hh = hInfo.height;
  const totalPx = hw * hh;
  const visited = new Uint8Array(totalPx);
  const isBg = new Uint8Array(totalPx);
  const queue = new Int32Array(totalPx);

  // Sample average border white (~#FFFFFF) cleanly
  let refR = 0;
  let refG = 0;
  let refB = 0;
  const samplePts = [
    [0, 0],
    [hw - 1, 0],
    [0, hh - 1],
    [hw - 1, hh - 1],
  ];
  for (const [sx, sy] of samplePts) {
    const off = (sy * hw + sx) * 4;
    refR += hRaw[off];
    refG += hRaw[off + 1];
    refB += hRaw[off + 2];
  }
  refR /= 4;
  refG /= 4;
  refB /= 4;

  const isWhiteBgMatch = (idx) => {
    const off = idx * 4;
    return (
      Math.hypot(hRaw[off] - refR, hRaw[off + 1] - refG, hRaw[off + 2] - refB) <=
      HAND_WHITE_TOLERANCE
    );
  };

  let qHead = 0;
  let qTail = 0;
  const pushBorder = (idx) => {
    if (!visited[idx] && isWhiteBgMatch(idx)) {
      visited[idx] = 1;
      isBg[idx] = 1;
      queue[qTail++] = idx;
    }
  };
  for (let x = 0; x < hw; x++) {
    pushBorder(x);
    pushBorder((hh - 1) * hw + x);
  }
  for (let y = 1; y < hh - 1; y++) {
    pushBorder(y * hw);
    pushBorder(y * hw + (hw - 1));
  }

  while (qHead < qTail) {
    const idx = queue[qHead++];
    const x = idx % hw;
    const y = (idx - x) / hw;
    const neighbors = [
      x > 0 ? idx - 1 : -1,
      x + 1 < hw ? idx + 1 : -1,
      y > 0 ? idx - hw : -1,
      y + 1 < hh ? idx + hw : -1,
    ];
    for (const nIdx of neighbors) {
      if (nIdx >= 0 && !visited[nIdx]) {
        visited[nIdx] = 1;
        if (isWhiteBgMatch(nIdx)) {
          isBg[nIdx] = 1;
          queue[qTail++] = nIdx;
        }
      }
    }
  }

  // Clear background + 1px anti-white-fringe feather on perimeter touching exterior white
  for (let y = 0; y < hh; y++) {
    for (let x = 0; x < hw; x++) {
      const idx = y * hw + x;
      const off = idx * 4;
      if (isBg[idx]) {
        hRaw[off] = 0;
        hRaw[off + 1] = 0;
        hRaw[off + 2] = 0;
        hRaw[off + 3] = 0;
        continue;
      }

      let touchesBg = false;
      for (let dy = -1; dy <= 1 && !touchesBg; dy++) {
        const ny = y + dy;
        if (ny < 0 || ny >= hh) continue;
        for (let dx = -1; dx <= 1; dx++) {
          if (dx === 0 && dy === 0) continue;
          const nx = x + dx;
          if (nx < 0 || nx >= hw) continue;
          if (isBg[ny * hw + nx]) {
            touchesBg = true;
            break;
          }
        }
      }

      if (touchesBg) {
        const r = hRaw[off];
        const g = hRaw[off + 1];
        const b = hRaw[off + 2];
        const distToWhite = Math.hypot(r - refR, g - refG, b - refB);
        const featherT = smoothstep01((distToWhite - 16) / 96);
        hRaw[off + 3] = Math.round(255 * (0.2 + 0.8 * featherT));
        // Decontaminate pale bright grey/white spill along the 1px cut edge
        if (r > 175 && g > 175 && b > 175 && Math.max(r, g, b) - Math.min(r, g, b) < 25) {
          hRaw[off] = Math.round(r * 0.45);
          hRaw[off + 1] = Math.round(g * 0.42);
          hRaw[off + 2] = Math.round(b * 0.4);
        }
      }
    }
  }

  // Detect discrete horizontal frame islands separated by blank transparent columns
  const colHasInk = new Uint8Array(hw);
  for (let x = 0; x < hw; x++) {
    for (let y = 0; y < hh; y++) {
      if (hRaw[(y * hw + x) * 4 + 3] > 24) {
        colHasInk[x] = 1;
        break;
      }
    }
  }

  const colSpans = [];
  let inSpan = false;
  let spanStart = 0;
  for (let x = 0; x < hw; x++) {
    if (colHasInk[x] && !inSpan) {
      inSpan = true;
      spanStart = x;
    } else if (!colHasInk[x] && inSpan) {
      inSpan = false;
      if (x - spanStart >= 24) {
        colSpans.push({ x0: spanStart, x1: x });
      }
    }
  }
  if (inSpan && hw - spanStart >= 24) {
    colSpans.push({ x0: spanStart, x1: hw });
  }

  const ratio = hw / Math.max(1, hh);
  let frameBoxes = [];
  if (colSpans.length === 4) {
    frameBoxes = colSpans.map((s) => ({ left: s.x0, width: s.x1 - s.x0 }));
  } else if (ratio >= 1.8) {
    const step = hw / 4;
    for (let k = 0; k < 4; k++) {
      const l = Math.round(k * step);
      const r = Math.round((k + 1) * step);
      frameBoxes.push({ left: l, width: r - l });
    }
  } else {
    frameBoxes = [{ left: 0, width: hw }];
  }

  const cleanFullPng = await sharp(hRaw, {
    raw: { width: hw, height: hh, channels: 4 },
  })
    .png()
    .toBuffer();

  const trimmedFrames = [];
  for (const box of frameBoxes) {
    const cellBuf = await sharp(cleanFullPng)
      .extract({ left: box.left, top: 0, width: box.width, height: hh })
      .png()
      .toBuffer();
    const cropped = await sharp(cellBuf)
      .trim({ threshold: 2 })
      .png()
      .toBuffer({ resolveWithObject: true });
    trimmedFrames.push({
      buf: cropped.data,
      w: cropped.info.width,
      h: cropped.info.height,
    });
  }

  // Scale uniformly so common frame height is 256px and align frames at floor bottom edge
  const maxTrimH = Math.max(...trimmedFrames.map((f) => f.h));
  const targetScale = HAND_RUN_TARGET_H / Math.max(1, maxTrimH);
  const scaledFrames = [];
  for (const tf of trimmedFrames) {
    const sw = Math.max(1, Math.round(tf.w * targetScale));
    const sh = Math.min(HAND_RUN_TARGET_H, Math.max(1, Math.round(tf.h * targetScale)));
    const buf = await sharp(tf.buf)
      .resize(sw, sh, { fit: 'fill' })
      .png()
      .toBuffer();
    scaledFrames.push({ buf, w: sw, h: sh });
  }

  const commonW = Math.max(...scaledFrames.map((f) => f.w)) + 8;
  const commonH = HAND_RUN_TARGET_H;
  const atlasW = commonW * scaledFrames.length;

  const atlasComposites = [];
  for (let i = 0; i < scaledFrames.length; i++) {
    const sf = scaledFrames[i];
    const left = i * commonW + Math.round((commonW - sf.w) / 2);
    const top = commonH - sf.h;
    atlasComposites.push({ input: sf.buf, left, top });
  }

  const outHandWebp = path.join(PUBLIC_IMG_DIR, 'hand-run.webp');
  const atlasPng = await sharp({
    create: {
      width: atlasW,
      height: commonH,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite(atlasComposites)
    .png()
    .toBuffer();

  await sharp(atlasPng)
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(outHandWebp);

  const handJsonPath = path.join(ROOT, 'src', 'content', 'handFrames.json');
  fs.writeFileSync(
    handJsonPath,
    JSON.stringify({ frames: scaledFrames.length, w: commonW, h: commonH }, null, 2)
  );

  const handKB = (fs.statSync(outHandWebp).size / 1024).toFixed(1);
  console.log(
    `Wrote public/img/hand-run.webp (${scaledFrames.length} frames, ${commonW}x${commonH}, ${handKB} KB) and handFrames.json`
  );
} else {
  const handJsonPath = path.join(ROOT, 'src', 'content', 'handFrames.json');
  fs.writeFileSync(
    handJsonPath,
    JSON.stringify({ frames: 0, w: 220, h: 256 }, null, 2)
  );
  console.warn('WARNING: Hand run-cycle image not found in /assets; wrote fallback handFrames.json.');
}

console.log('Asset pipeline complete.');
