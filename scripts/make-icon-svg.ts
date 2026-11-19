/**
 * Builds assets/icons/icon.svg and icon-maskable.svg: dark gray square with
 * "mp3" in JetBrains Mono, outlined as paths (no font needed to render).
 *
 * Run `bun run make-icon-svg`, then `bun run generate-icons` for the PNGs.
 */
import * as fontkit from 'fontkit';
import { join } from 'node:path';

const ROOT_DIR = join(import.meta.dir, '..');
const fontPath = join(
  ROOT_DIR,
  'node_modules/@fontsource-variable/jetbrains-mono/files/jetbrains-mono-latin-wght-normal.woff2',
);
const outDir = join(ROOT_DIR, 'assets', 'icons');
const base = fontkit.openSync(fontPath) as any;
const font = base.getVariation ? base.getVariation({ wght: 750 }) : base;

const BG = '#27272a'; // zinc-800
const FG = '#fafafa'; // zinc-50

function textPath(text: string, targetWidth: number, cx: number, cy: number) {
  const run = font.layout(text);
  let x = 0;
  const parts: string[] = [];
  let minY = Infinity,
    maxY = -Infinity;
  run.glyphs.forEach((g: any, i: number) => {
    const p = g.path.translate(x, 0);
    parts.push(p.toSVG());
    const bb = g.bbox;
    minY = Math.min(minY, bb.minY);
    maxY = Math.max(maxY, bb.maxY);
    x += run.positions[i].xAdvance;
  });
  // horizontal extent from first glyph's left bearing to last glyph's right edge
  const first = run.glyphs[0].bbox.minX;
  const last = x - run.positions.at(-1).xAdvance + run.glyphs.at(-1).bbox.maxX;
  const width = last - first;
  const s = targetWidth / width;
  // font units are y-up: flip, then center the ink box
  const tx = cx - (first + width / 2) * s;
  const ty = cy + ((minY + maxY) / 2) * s;
  return `<path fill="${FG}" transform="translate(${tx.toFixed(2)} ${ty.toFixed(2)}) scale(${s.toFixed(5)} ${(-s).toFixed(5)})" d="${parts.join(' ')}"/>`;
}

const wrap = (body: string) =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512" role="img" aria-label="mp3">\n${body}\n</svg>\n`;

// Favicon / "any": rounded square, text ~62% wide
await Bun.write(
  `${outDir}/icon.svg`,
  wrap(`<rect width="512" height="512" rx="104" fill="${BG}"/>\n${textPath('mp3', 380, 256, 256)}`),
);
// Maskable: full bleed, text inside the 80% safe zone
await Bun.write(
  `${outDir}/icon-maskable.svg`,
  wrap(`<rect width="512" height="512" fill="${BG}"/>\n${textPath('mp3', 250, 256, 256)}`),
);
console.log('ok');
