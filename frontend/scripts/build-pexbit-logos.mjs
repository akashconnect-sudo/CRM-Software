/**
 * Build Pexbit logos + favicon from official art.
 * Source: purple "pex" + black "bit" on black — extract "pex", append visible "bit".
 */
import fs from 'fs';
import path from 'path';
import sharp from 'sharp';
import { fileURLToPath } from 'url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const publicDir = path.join(__dirname, '..', 'public');
const src = path.join(
  'C:/Users/akash/.cursor/projects/e-CRM/assets/pexbit_LOGO-dfd2975c-5a7c-43ed-8578-d9b0ed93a9c7.webp'
);

async function extractPurpleLayer() {
  const { data, info } = await sharp(src).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  const out = Buffer.from(data);
  let minX = info.width;
  let minY = info.height;
  let maxX = 0;
  let maxY = 0;

  for (let y = 0; y < info.height; y++) {
    for (let x = 0; x < info.width; x++) {
      const i = (y * info.width + x) * 4;
      const r = out[i];
      const g = out[i + 1];
      const b = out[i + 2];
      const isPurple = r > 100 && b > 180 && g < 140 && r >= g;
      if (isPurple) {
        if (x < minX) minX = x;
        if (y < minY) minY = y;
        if (x > maxX) maxX = x;
        if (y > maxY) maxY = y;
      } else {
        out[i] = 0;
        out[i + 1] = 0;
        out[i + 2] = 0;
        out[i + 3] = 0;
      }
    }
  }

  const pad = 8;
  minX = Math.max(0, minX - pad);
  minY = Math.max(0, minY - pad);
  maxX = Math.min(info.width - 1, maxX + pad);
  maxY = Math.min(info.height - 1, maxY + pad);

  return sharp(out, { raw: { width: info.width, height: info.height, channels: 4 } })
    .extract({ left: minX, top: minY, width: maxX - minX + 1, height: maxY - minY + 1 })
    .png()
    .toBuffer({ resolveWithObject: true });
}

function bitSvg(fill, height) {
  const fontSize = Math.round(height * 0.92);
  const width = Math.round(height * 2.05);
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">
  <text
    x="0"
    y="${Math.round(height * 0.82)}"
    font-family="Arial Black, Impact, Haettenschweiler, sans-serif"
    font-size="${fontSize}"
    font-weight="900"
    letter-spacing="-4"
    fill="${fill}"
  >bit</text>
</svg>`);
}

function faviconSvg() {
  return Buffer.from(`<?xml version="1.0" encoding="UTF-8"?>
<svg xmlns="http://www.w3.org/2000/svg" width="512" height="512" viewBox="0 0 512 512">
  <rect width="512" height="512" rx="108" fill="#ad00ff"/>
  <text x="256" y="345" text-anchor="middle"
    font-family="Arial Black, Impact, sans-serif"
    font-size="300" font-weight="900" fill="#ffffff">p</text>
</svg>`);
}

async function composeWordmark(bitFill, outName) {
  const { data: pexBuf, info: pexInfo } = await extractPurpleLayer();
  const targetH = 220;
  const pex = await sharp(pexBuf)
    .resize({ height: targetH, fit: 'inside' })
    .png()
    .toBuffer({ resolveWithObject: true });

  const bitH = pex.info.height;
  const bit = await sharp(bitSvg(bitFill, bitH)).png().toBuffer({ resolveWithObject: true });

  const gap = Math.round(bitH * 0.02);
  const width = pex.info.width + gap + bit.info.width;
  const height = Math.max(pex.info.height, bit.info.height);
  const padX = Math.round(height * 0.12);
  const padY = Math.round(height * 0.2);

  await sharp({
    create: {
      width: width + padX * 2,
      height: height + padY * 2,
      channels: 4,
      background: { r: 0, g: 0, b: 0, alpha: 0 },
    },
  })
    .composite([
      { input: pex.data, left: padX, top: padY + Math.round((height - pex.info.height) / 2) },
      {
        input: bit.data,
        left: padX + pex.info.width + gap,
        top: padY + Math.round((height - bit.info.height) / 2),
      },
    ])
    .png()
    .toFile(path.join(publicDir, outName));
}

async function main() {
  fs.mkdirSync(publicDir, { recursive: true });

  await composeWordmark('#111111', 'pexbit-logo.png');
  await composeWordmark('#ffffff', 'pexbit-logo-dark.png');

  // Transparent webp for marketing
  await sharp(path.join(publicDir, 'pexbit-logo.png')).webp({ quality: 95 })
    .toFile(path.join(publicDir, 'pexbit-logo.webp'));

  const fav = faviconSvg();
  await sharp(fav).png().toFile(path.join(publicDir, 'favicon.png'));
  await sharp(fav).resize(180, 180).png().toFile(path.join(publicDir, 'apple-touch-icon.png'));
  await sharp(fav).resize(32, 32).png().toFile(path.join(publicDir, 'favicon-32.png'));

  // Keep original for archive
  fs.copyFileSync(src, path.join(publicDir, 'pexbit-logo-source.webp'));

  console.log('Logos written:', [
    'pexbit-logo.png',
    'pexbit-logo-dark.png',
    'pexbit-logo.webp',
    'favicon.png',
    'apple-touch-icon.png',
  ].join(', '));
}

main().catch((e) => {
  console.error(e);
  process.exit(1);
});
