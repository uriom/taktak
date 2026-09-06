/**
 * Feature-графика для страницы Google Play (1024×500).
 *   node scripts/generate-store-assets.mjs
 */
import { mkdir } from 'node:fs/promises';
import sharp from 'sharp';

const BG = '#0b1020';
const GREEN = '#4ade80';
const CYAN = '#22d3ee';
const PURPLE = '#a78bfa';
const TEXT = '#e8edfb';

const defs = `
  <defs>
    <linearGradient id="grad" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${GREEN}"/>
      <stop offset="100%" stop-color="${CYAN}"/>
    </linearGradient>
    <radialGradient id="glowCyan" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${CYAN}" stop-opacity="0.22"/>
      <stop offset="100%" stop-color="${CYAN}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowPurple" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${PURPLE}" stop-opacity="0.2"/>
      <stop offset="100%" stop-color="${PURPLE}" stop-opacity="0"/>
    </radialGradient>
    <radialGradient id="glowGreen" cx="50%" cy="50%" r="50%">
      <stop offset="0%" stop-color="${GREEN}" stop-opacity="0.16"/>
      <stop offset="100%" stop-color="${GREEN}" stop-opacity="0"/>
    </radialGradient>
  </defs>`;

function glyph(cx, cy, scale, stroke) {
  const p = (x, y) => `${(cx + (x - 512) * scale).toFixed(1)} ${(cy + (y - 512) * scale).toFixed(1)}`;
  const sw = (stroke * scale).toFixed(1);
  return `<g fill="none" stroke="url(#grad)" stroke-width="${sw}" stroke-linecap="round" stroke-linejoin="round">
    <polyline points="${p(415, 372)} ${p(285, 512)} ${p(415, 652)}"/>
    <polyline points="${p(609, 372)} ${p(739, 512)} ${p(609, 652)}"/>
    <line x1="${p(576, 340).split(' ')[0]}" y1="${p(576, 340).split(' ')[1]}" x2="${p(448, 684).split(' ')[0]}" y2="${p(448, 684).split(' ')[1]}"/>
  </g>`;
}

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="500" viewBox="0 0 1024 500">${defs}
  <rect width="1024" height="500" fill="${BG}"/>
  <circle cx="512" cy="-40" r="520" fill="url(#glowCyan)"/>
  <circle cx="512" cy="540" r="520" fill="url(#glowPurple)"/>
  <circle cx="240" cy="250" r="240" fill="url(#glowGreen)"/>
  ${glyph(240, 250, 0.72, 58)}
  <text x="600" y="245" text-anchor="middle" font-family="Consolas, 'Cascadia Code', monospace" font-size="92" font-weight="700" letter-spacing="12" fill="${TEXT}">ВАЙБКОДЕР</text>
  <text x="600" y="318" text-anchor="middle" font-family="Consolas, 'Cascadia Code', monospace" font-size="30" letter-spacing="6" fill="#7c8db5">ПУТЬ К УСПЕХУ · IDLE-ИГРА</text>
</svg>`;

await mkdir('assets/store', { recursive: true });
await sharp(Buffer.from(svg)).png().toFile('assets/store/feature-graphic.png');
console.log('assets/store/feature-graphic.png готова');
