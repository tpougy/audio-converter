/**
 * Generate PWA icons from the source SVGs in assets/icons (run with `bun run generate-icons`).
 *
 * - icon.svg          → favicon + "any" icons (rounded square)
 * - icon-maskable.svg → "maskable" icon (full bleed, content inside the 80% safe zone)
 *
 * The "mp3" text in the SVGs is already outlined as paths, so rendering
 * doesn't depend on installed fonts.
 */

import sharp from 'sharp';
import { copyFile, mkdir } from 'node:fs/promises';
import { join } from 'node:path';

const ROOT_DIR = join(import.meta.dir, '..');
const SRC_DIR = join(ROOT_DIR, 'assets', 'icons');
const OUT_DIR = join(ROOT_DIR, 'public', 'assets', 'icons');

const OUTPUTS: { source: string; size: number; name: string }[] = [
  { source: 'icon.svg', size: 192, name: 'icon-192.png' },
  { source: 'icon.svg', size: 512, name: 'icon-512.png' },
  { source: 'icon.svg', size: 180, name: 'apple-touch-icon.png' },
  { source: 'icon-maskable.svg', size: 512, name: 'icon-maskable-512.png' },
];

await mkdir(OUT_DIR, { recursive: true });

for (const { source, size, name } of OUTPUTS) {
  const svg = await Bun.file(join(SRC_DIR, source)).bytes();
  await sharp(svg, { density: 300 }).resize(size, size).png().toFile(join(OUT_DIR, name));
  console.log(`Generated: ${name}`);
}

await copyFile(join(SRC_DIR, 'icon.svg'), join(OUT_DIR, 'icon.svg'));
console.log('Copied: icon.svg');
