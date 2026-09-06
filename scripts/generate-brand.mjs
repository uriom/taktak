/**
 * Генератор брендовых ассетов для @capacitor/assets.
 * Рисует иконку (глиф `</>` на тёмном фоне с неоновыми подсветками
 * в палитре игры) и сплэш-экран с вордмарком, без внешних картинок.
 *   node scripts/generate-brand.mjs
 */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const OUT = 'assets';
const BG = '#0b1020';
const GREEN = '#4ade80';
const CYAN = '#22d3ee';
const PURPLE = '#a78bfa';
const TEXT = '#e8edfb';

// Глиф "</>" в системе координат 1024×1024 с центром (512,512).
// Возвращает группу с трансформом; stroke задаётся снаружи.
function glyph(cx, cy, scale, stroke) {
  const p = (x, y) => `${(cx + (x - 512) * scale).toFixed(1)} ${(cy + (y - 512) * scale).toFixed(1)}`;
  const sw = (stroke * scale).toFixed(1);
  return `<g fill="none" stroke="url(#grad)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="${p(415, 372)} ${p(285, 512)} ${p(415, 652)}"/>
    <polyline points="${p(609, 372)} ${p(739, 512)} ${p(609, 652)}"/>
    <line x1="${p(576, 340).split(' ')[0]}" y1="${p(576, 340).split(' ')[1]}" x2="${p(448, 684).split(' ')[0]}" y2="${p(448, 684).split(' ')[1]}"/>
  </g>`;
}

const defs = `
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${GREEN}"/>
      <stop offset="100%" stop-color="${CYAN}"/>
    </linearGradient>
    <radialGradient id="glowCyan" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${CYAN}" stop-opacity="0.20"/>
      <stop offset="100%" stop-color="${CYAN}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowPurple" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${PURPLE}" stop-opacity="0.18"/>
      <stop offset="100%" stop-color="${PURPLE}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowGreen" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${GREEN}" stop-opacity="0.14"/>
      <stop offset="100%" stop-color="${GREEN}" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

// Фон иконки/сплэша: тёмная база + две неоновые подсветки по краям.
function backdrop(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}
    <rect width="1024" height="1024" fill="${BG}"/>
    <circle cx="512" cy="40" r="640" fill="url(#glowCyan)"/>
    <circle cx="512" cy="1024" r="640" fill="url(#glowPurple)"/>
  </svg>`;
}

function icon(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}
    <rect width="1024" height="1024" fill="${BG}"/>
    <circle cx="512" cy="40" r="640" fill="url(#glowCyan)"/>
    <circle cx="512" cy="1024" r="640" fill="url(#glowPurple)"/>
    <circle cx="512" cy="512" r="400" fill="url(#glowGreen)"/>
    ${glyph(512, 512, 1, 58)}
  </svg>`;
}

// Слой адаптивной иконки Android: глиф сжат в безопасную зону (~66%).
function foreground(size) {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}
    <circle cx="512" cy="512" r="360" fill="url(#glowGreen)"/>
    ${glyph(512, 512, 0.62, 58)}
  </svg>`;
}

function splash(size) {
  const c = size / 2;
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${size}" height="${size}" viewBox="0 0 1024 1024">${defs}
    <rect width="1024" height="1024" fill="${BG}"/>
    <circle cx="512" cy="40" r="640" fill="url(#glowCyan)"/>
    <circle cx="512" cy="1024" r="640" fill="url(#glowPurple)"/>
    <circle cx="512" cy="470" r="400" fill="url(#glowGreen)"/>
    ${glyph(512, 470, 1.05, 58)}
    <text x="512" y="736" text-anchor="middle" font-family="Consolas, 'Cascadia Code', monospace" font-size="86" font-weight="700" letter-spacing="14" fill="${TEXT}">ВАЙБКОДЕР</text>
    <text x="512" y="806" text-anchor="middle" font-family="Consolas, 'Cascadia Code', monospace" font-size="34" letter-spacing="8" fill="#7c8db5">ПУТЬ К УСПЕХУ</text>
  </svg>`;
}

await mkdir(OUT, { recursive: true });
await sharp(Buffer.from(backdrop(1024))).png().toFile(`${OUT}/icon-background.png`);
await sharp(Buffer.from(foreground(1024))).png().toFile(`${OUT}/icon-foreground.png`);
await sharp(Buffer.from(icon(1024))).png().toFile(`${OUT}/icon-only.png`);
await sharp(Buffer.from(splash(2732))).png().toFile(`${OUT}/splash.png`);
await sharp(Buffer.from(splash(2732))).png().toFile(`${OUT}/splash-dark.png`);
// Превью в корне для быстрого просмотра человеком.
await sharp(Buffer.from(icon(256))).png().toFile(`${OUT}/preview-icon.png`);
await sharp(Buffer.from(splash(1024))).png().resize(512).png().toFile(`${OUT}/preview-splash.png`);
console.log('brand assets generated into ./assets');
