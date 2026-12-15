// Frames each game screenshot from shots/ as a phone (rounded screen, dark bezel) and writes img/phone-<name>.png.
// The screenshots come from the Synergy repository (docs/screenshots); re-run after replacing them.
const sharp = require('sharp');
const fs = require('fs');
const path = require('path');

const SHOTS = path.join(__dirname, 'shots');
const OUT = path.join(__dirname, 'img');
const K = 2;                      // draw at 2x so the bezel stays crisp when the slide is zoomed
const W = 390 * K, H = 844 * K;   // the screen, as captured
const B = 12 * K;                 // bezel
const RIN = 34 * K, ROUT = RIN + B;

async function frame(file) {
  const src = sharp(path.join(SHOTS, file));
  const meta = await src.metadata();
  // long captures (scrolling pages) keep only their first screen
  const screen = await src.extract({ left: 0, top: 0, width: meta.width, height: Math.min(meta.height, Math.round(meta.width * 844 / 390)) })
    .resize(W, H, { kernel: 'lanczos3' }).png().toBuffer();
  const mask = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${W}" height="${H}"><rect width="${W}" height="${H}" rx="${RIN}" ry="${RIN}" fill="#fff"/></svg>`);
  const rounded = await sharp(screen).composite([{ input: mask, blend: 'dest-in' }]).png().toBuffer();
  const TW = W + 2 * B, TH = H + 2 * B;
  const body = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${TW}" height="${TH}">
    <rect x="1.5" y="1.5" width="${TW - 3}" height="${TH - 3}" rx="${ROUT}" ry="${ROUT}" fill="#101214" stroke="#4B5358" stroke-width="3"/></svg>`);
  const out = path.join(OUT, 'phone-' + file.replace(/\.(jpg|png)$/, '.png'));
  await sharp(body).composite([{ input: rounded, left: B, top: B }]).png({ compressionLevel: 9 }).toFile(out);
  return out;
}

(async () => {
  const files = fs.readdirSync(SHOTS).filter((f) => /\.(jpg|png)$/.test(f)).sort();
  for (const f of files) console.log('framed', path.basename(await frame(f)));
})().catch((e) => { console.error(e); process.exit(1); });
