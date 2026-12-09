// Exports PWA icons from public/icons/icon.svg. Usage: node scripts/generate-icons.mjs
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const dir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'icons');
const svg = await readFile(join(dir, 'icon.svg'));
const BG = '#0b0d10';

const square = (size) =>
  sharp(svg, { density: 384 }).resize(size, size).flatten({ background: BG }).png();

await square(192).toFile(join(dir, 'icon-192.png'));
await square(512).toFile(join(dir, 'icon-512.png'));
// iOS uses apple-touch-icon (180×180, opaque; iOS rounds the corners itself)
await square(180).toFile(join(dir, 'apple-touch-icon.png'));
// Maskable: full-bleed background, artwork inside the 80% safe zone
const inner = await sharp(svg, { density: 384 }).resize(360, 360).png().toBuffer();
await sharp({ create: { width: 512, height: 512, channels: 4, background: BG } })
  .composite([{ input: inner, left: 76, top: 76 }])
  .png()
  .toFile(join(dir, 'icon-maskable-512.png'));
await square(32).toFile(join(dir, 'favicon-32.png'));
console.log('icons generated');
