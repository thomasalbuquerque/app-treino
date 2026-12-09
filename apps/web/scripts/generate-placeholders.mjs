// Generates placeholder exercise images (public/exercises/<slug>.webp) for slugs without a real photo.
// Usage: node scripts/generate-placeholders.mjs [--force]
import { existsSync } from 'node:fs';
import { mkdir } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const here = dirname(fileURLToPath(import.meta.url));
const outDir = join(here, '..', 'public', 'exercises');
const force = process.argv.includes('--force');

const exercises = {
  'supino-reto-halteres': 'Supino reto com halteres',
  'supino-pegada-neutra': 'Supino reto pegada neutra',
  'flexao-pes-elevados': 'Flexão com pés elevados',
  'flexao-fechada': 'Flexão fechada',
  'crucifixo-halteres': 'Crucifixo com halteres',
  'crucifixo-polia-baixa': 'Crucifixo unilateral na polia baixa',
  'puxada-frontal-aberta': 'Puxada frontal pegada aberta',
  'puxada-fechada-supinada': 'Puxada pegada fechada supinada',
  'remada-baixa-polia': 'Remada baixa na polia',
  'remada-unilateral-halter': 'Remada unilateral com halter',
  'pulldown-braco-estendido': 'Pulldown com braço estendido',
  'face-pull': 'Face pull',
  'crucifixo-invertido': 'Crucifixo invertido',
  'encolhimento-halteres': 'Encolhimento com halteres',
  'desenvolvimento-sentado': 'Desenvolvimento com halteres sentado',
  'elevacao-lateral-halteres': 'Elevação lateral com halteres',
  'elevacao-lateral-polia': 'Elevação lateral unilateral na polia',
  'rosca-direta-halteres': 'Rosca direta com halteres',
  'rosca-martelo': 'Rosca martelo',
  'rosca-polia-costas': 'Rosca na polia de costas',
  'triceps-corda': 'Tríceps corda na polia alta',
  'triceps-frances-polia': 'Tríceps francês na polia',
  'triceps-testa-halteres': 'Tríceps testa com halteres',
  'agachamento-goblet': 'Agachamento goblet',
  'agachamento-bulgaro': 'Agachamento búlgaro',
  'stiff-halteres': 'Stiff com halteres',
  'extensao-joelho-caneleira': 'Extensão de joelho com caneleira',
  'elevacao-pelvica': 'Elevação pélvica',
  'avanco-caminhando': 'Avanço caminhando',
  'flexora-halter': 'Flexora com halter no banco',
  'panturrilha-em-pe': 'Panturrilha em pé unilateral',
  'panturrilha-sentado': 'Panturrilha sentado',
  'abdominal-colchonete': 'Abdominal no colchonete',
  prancha: 'Prancha',
};

const esc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;');

function wrap(text, max = 22) {
  const lines = [];
  let line = '';
  for (const word of text.split(' ')) {
    if ((line + ' ' + word).trim().length > max) {
      lines.push(line.trim());
      line = word;
    } else line += ' ' + word;
  }
  lines.push(line.trim());
  return lines;
}

await mkdir(outDir, { recursive: true });
let created = 0;
for (const [slug, name] of Object.entries(exercises)) {
  const file = join(outDir, `${slug}.webp`);
  if (existsSync(file) && !force) continue;
  const lines = wrap(name.toUpperCase());
  const text = lines
    .map(
      (l, i) =>
        `<text x="600" y="${470 + (i - (lines.length - 1) / 2) * 70}" text-anchor="middle" font-family="Arial, sans-serif" font-size="56" font-weight="700" fill="#f2f4f7">${esc(l)}</text>`,
    )
    .join('');
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="900">
    <rect width="1200" height="900" fill="#15181d"/>
    <g transform="translate(600 250)" fill="none" stroke="#4ade80" stroke-width="22" stroke-linecap="round">
      <line x1="-130" y1="0" x2="130" y2="0"/>
      <rect x="-190" y="-60" width="50" height="120" rx="10" fill="#4ade80"/>
      <rect x="140" y="-60" width="50" height="120" rx="10" fill="#4ade80"/>
    </g>
    ${text}
    <text x="600" y="800" text-anchor="middle" font-family="Arial, sans-serif" font-size="30" fill="#9aa3b2">imagem provisória</text>
  </svg>`;
  await sharp(Buffer.from(svg)).webp({ quality: 80 }).toFile(file);
  created++;
}
console.log(`${created} placeholder(s) created in ${outDir}`);
