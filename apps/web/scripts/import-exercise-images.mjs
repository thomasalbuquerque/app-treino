// Converts identified exercise photos to public/exercises/<slug>.webp (max 1200 px wide, quality 80).
// Usage: node scripts/import-exercise-images.mjs <mapping.json>
// mapping.json: { "<slug>": "/path/to/original.jpg", ... }
import { readFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'public', 'exercises');
const mappingPath = process.argv[2];
if (!mappingPath) {
  console.error('Usage: node scripts/import-exercise-images.mjs <mapping.json>');
  process.exit(1);
}
const mapping = JSON.parse(await readFile(mappingPath, 'utf8'));
for (const [slug, src] of Object.entries(mapping)) {
  const out = join(outDir, `${slug}.webp`);
  await sharp(src)
    .rotate()
    .resize({ width: 1200, withoutEnlargement: true })
    .webp({ quality: 80 })
    .toFile(out);
  console.log(`✔ ${slug}`);
}
