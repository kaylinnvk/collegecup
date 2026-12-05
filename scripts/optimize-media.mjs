/**
 * Generates web-sized derivatives for the public site. Originals are never modified or deleted.
 *
 *   npm install --no-save sharp@0.34 && node scripts/optimize-media.mjs
 *
 * `sharp` is intentionally not a project dependency: derivatives are committed, so CI and
 * contributors never need it. Run this script only when a source image changes.
 *
 * Outputs
 *   public/images/highlights/<slug>-<width>.webp       responsive photo variants
 *   public/images/logo/icon-{64.png,96.webp,640.webp}  favicon, navbar/footer and intro emblem
 *   public/images/colleges/<slug>.webp                 crests capped at 480px
 *   src/features/public/data/highlight-media.json      intrinsic sizes used to reserve layout
 */
import { mkdir, stat, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

let sharp;
try {
  ({ default: sharp } = await import('sharp'));
} catch {
  console.error('sharp is missing. Run: npm install --no-save sharp@0.34');
  process.exit(1);
}

const root =
  process.env.COLLEGE_CUP_ROOT ?? path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const pub = (...parts) => path.join(root, 'public', ...parts);
const WIDTHS = [480, 960, 1600];

/** slug -> source photo. Slugs are referenced by src/features/public/data/highlights.ts. */
const highlights = {
  'badminton-rally': 'photography/badminton/羽毛球2_0.jpg',
  'basketball-contest': 'photography/basketball/1127书院杯祥波vs学勤_0_0.jpg',
  'basketball-jump': 'photography/basketball/5T7A3904.jpg',
  'basketball-court': 'photography/basketball/lanqiu3.jpg',
  'billiards-shot': 'photography/billiard/3_4.jpg',
  'color-run-crowd': 'photography/color-run/2.jpg',
  'color-run-pool': 'photography/color-run/3.jpg',
  'illumi-run': 'photography/illumi-run.jpg',
  'table-tennis-focus': 'photography/pingpong/WeChat Image_20210928152559.jpg',
  'soccer-duel':
    'photography/soccer/5.-第二屆中大與中大（深圳）校際學生友誼賽成功舉辦-2-scaled-1.jpg',
  'soccer-pitch': 'photography/soccer/tianjingchang.png',
  'soccer-team': 'photography/soccer/足球2 第七届.jpeg',
  'swimming-stroke': 'photography/swimming/6I6A4733.jpg',
  'tennis-handshake': 'photography/tennis/中大伍宜孫書院及思廷書院友誼賽-2-1-scaled-1.jpg',
};
// minerva.png and eighth.png are already smaller than their WebP encodings, so they stay PNG.
const crests = ['shaw', 'diligentia', 'muse', 'harmonia', 'ling', 'duan'];

const clear = { r: 0, g: 0, b: 0, alpha: 0 };
const kb = (bytes) => `${(bytes / 1024).toFixed(1)} KB`;
const written = [];

async function emit(label, source, output, pipeline) {
  await mkdir(path.dirname(output), { recursive: true });
  const info = await pipeline.toFile(output);
  const before = (await stat(source)).size;
  written.push({ before, after: info.size });
  console.log(`${label.padEnd(36)} ${kb(before).padStart(11)} -> ${kb(info.size).padStart(9)}`);
  return info;
}

const media = {};
for (const [slug, relative] of Object.entries(highlights)) {
  const source = pub('images', relative);
  const meta = await sharp(source).rotate().metadata();
  const turned = (meta.orientation ?? 1) >= 5;
  const width = turned ? meta.height : meta.width;
  const height = turned ? meta.width : meta.height;
  const largest = Math.min(width, WIDTHS.at(-1));
  const targets = [...new Set([...WIDTHS.filter((w) => w < width), largest])];
  const variants = [];
  for (const w of targets) {
    const pipeline = sharp(source)
      .rotate()
      .resize({ width: w, withoutEnlargement: true })
      .webp({ quality: 74, effort: 5 });
    const output = pub('images', 'highlights', `${slug}-${w}.webp`);
    const info = await emit(`highlight ${slug} @${w}`, source, output, pipeline);
    variants.push({ width: info.width, bytes: info.size });
  }
  media[slug] = { width, height, variants };
}
const manifest = path.join(root, 'src/features/public/data/highlight-media.json');
await mkdir(path.dirname(manifest), { recursive: true });
await writeFile(manifest, JSON.stringify(media, null, 2) + '\n');

const icon = pub('images/logo/icon.png');
const square = (size) => sharp(icon).resize(size, size, { fit: 'contain', background: clear });
const lossy = { alphaQuality: 95, effort: 6 };
const logos = [
  ['icon-96.webp', square(96).webp({ quality: 90, ...lossy })],
  ['icon-640.webp', square(640).webp({ quality: 88, ...lossy })],
  ['icon-64.png', square(64).png({ palette: true })],
];
for (const [name, pipeline] of logos) {
  await emit(`logo ${name}`, icon, pub('images/logo', name), pipeline);
}

for (const crest of crests) {
  const source = pub('images/colleges', `${crest}.png`);
  const pipeline = sharp(source)
    .resize({ width: 480, height: 480, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: 88, ...lossy });
  await emit(`crest ${crest}`, source, pub('images/colleges', `${crest}.webp`), pipeline);
}

const sum = (key) => written.reduce((total, row) => total + row[key], 0);
console.log(`\n${written.length} files written (${kb(sum('after'))} total)`);
