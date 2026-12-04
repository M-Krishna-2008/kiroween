import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const WIDTH = 3200;
const HEIGHT = 192;
const ROOT_COUNT = 82; // 70-90 recursive branching veins
const END_BAND_FRAC = 0.18; // outer 18% on each end (~3x denser)
const BRANCH_PROB = 0.18;
const MAX_DEPTH = 4;

function createRng(seed) {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

export async function generateNavVeinsTexture(
  outPath = path.join(process.cwd(), 'public', 'img', 'nav-veins.webp')
) {
  const rand = createRng(0x8b0d1a42);
  const paths = [];

  const pickRootX = () => {
    const r = rand();
    if (r < 0.32) {
      return rand() * (WIDTH * END_BAND_FRAC);
    }
    if (r < 0.64) {
      return WIDTH * (1 - END_BAND_FRAC) + rand() * (WIDTH * END_BAND_FRAC);
    }
    return WIDTH * END_BAND_FRAC + rand() * (WIDTH * (1 - 2 * END_BAND_FRAC));
  };

  const walkBranch = (
    x,
    y,
    angleRad,
    steps,
    widthStart,
    widthEnd,
    opacityStart,
    opacityEnd,
    depth,
    color,
    edgeAtten
  ) => {
    const pts = [[x, y]];
    let curX = x;
    let curY = y;
    let curAngle = angleRad;

    for (let s = 0; s < steps; s++) {
      const jitter = ((rand() - 0.5) * 50 * Math.PI) / 180; // +/-25 deg random walk
      curAngle += jitter;
      const stepLen = 11 + rand() * 11;
      curX += Math.cos(curAngle) * stepLen;
      curY += Math.sin(curAngle) * stepLen;
      pts.push([curX, curY]);

      if (depth < MAX_DEPTH && rand() < BRANCH_PROB && s > 0 && s < steps - 1) {
        const forkSign = rand() < 0.5 ? -1 : 1;
        const forkAngle = curAngle + forkSign * ((24 + rand() * 28) * Math.PI) / 180;
        const t = (s + 1) / steps;
        const childW = widthStart + (widthEnd - widthStart) * t;
        const childOp = opacityStart + (opacityEnd - opacityStart) * t;
        walkBranch(
          curX,
          curY,
          forkAngle,
          Math.max(4, Math.round(steps * (0.58 + rand() * 0.22))),
          Math.max(0.65, childW * 0.78),
          0.65,
          Math.max(0.18, childOp * 0.85),
          0.16,
          depth + 1,
          rand() < 0.25 ? '#e0182d' : '#8b0d1a',
          edgeAtten
        );
      }

      if (curX < -40 || curX > WIDTH + 40 || curY < -20 || curY > HEIGHT + 20) {
        break;
      }
    }

    if (pts.length < 2) return;
    // Split into small quadratic segments so width & opacity taper cleanly 1.6 -> 0.4 and 0.5 -> 0.15
    const segs = Math.max(1, pts.length - 1);
    for (let i = 0; i < segs; i++) {
      const t = i / Math.max(1, segs - 1);
      const sw = widthStart + (widthEnd - widthStart) * t;
      const op = (opacityStart + (opacityEnd - opacityStart) * t) * edgeAtten;
      const p0 = pts[i];
      const p1 = pts[i + 1];
      paths.push(
        `<line x1="${p0[0].toFixed(1)}" y1="${p0[1].toFixed(1)}" x2="${p1[0].toFixed(1)}" y2="${p1[1].toFixed(1)}" stroke="${color}" stroke-width="${sw.toFixed(2)}" stroke-opacity="${op.toFixed(3)}" stroke-linecap="round" />`
      );
    }
  };

  for (let i = 0; i < ROOT_COUNT; i++) {
    const rx = pickRootX();
    const ry = rand() * HEIGHT;
    // Outer regions have stronger crimson intensity; center is quieter behind labels
    const xNorm = rx / WIDTH;
    const isEnd = xNorm <= END_BAND_FRAC || xNorm >= 1 - END_BAND_FRAC;
    const edgeAtten = isEnd ? 1.05 + rand() * 0.2 : 0.34 + rand() * 0.2;

    // Aim inward from left/right ends, varied organic diagonals across capsule
    const baseAngle =
      xNorm < 0.22
        ? ((rand() - 0.5) * 110 * Math.PI) / 180
        : xNorm > 0.78
          ? Math.PI + ((rand() - 0.5) * 110 * Math.PI) / 180
          : rand() * Math.PI * 2;

    const useHighlight = rand() < 0.22;
    walkBranch(
      rx,
      ry,
      baseAngle,
      11 + Math.floor(rand() * 11),
      2.3,
      0.65,
      useHighlight ? 0.44 : 0.56,
      0.16,
      0,
      useHighlight ? '#e0182d' : '#8b0d1a',
      edgeAtten
    );
  }

  const sharpSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
      ${paths.join('\n')}
    </svg>`
  );

  // Under-glow layer: blur sigma=2.5 at 60% opacity underneath sharp crisp veins
  const glowSvg = Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${WIDTH}" height="${HEIGHT}" viewBox="0 0 ${WIDTH} ${HEIGHT}">
      <g opacity="0.60">${paths.join('\n')}</g>
    </svg>`
  );

  const sharpLayer = await sharp(sharpSvg).png().toBuffer();
  const glowLayer = await sharp(glowSvg).blur(2.5).png().toBuffer();

  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  await sharp({
    create: {
      width: WIDTH,
      height: HEIGHT,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: glowLayer, left: 0, top: 0 },
      { input: sharpLayer, left: 0, top: 0 },
    ])
    .webp({ quality: 90, alphaQuality: 100 })
    .toFile(outPath);

  const sizeKB = (fs.statSync(outPath).size / 1024).toFixed(1);
  console.log(`Wrote ${path.relative(process.cwd(), outPath)} (${WIDTH}x${HEIGHT}, ${sizeKB} KB)`);
}

if (import.meta.url === `file:///${process.argv[1].replace(/\\/g, '/')}`) {
  await generateNavVeinsTexture();
}
