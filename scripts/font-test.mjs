import sharp from 'sharp';

const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="200" height="80">
  <rect width="200" height="80" fill="black"/>
  <text x="10" y="60" font-family="Consolas, Arial" font-size="50" fill="white" font-weight="700">ВАЙБ</text>
</svg>`;
const { data } = await sharp(Buffer.from(svg)).raw().toBuffer({ resolveWithObject: true });
let lit = 0;
for (let i = 0; i < data.length; i += 4) if (data[i] > 100) lit++;
console.log('lit_pixels', lit, '=> fonts', lit > 50 ? 'WORK' : 'MISSING');
