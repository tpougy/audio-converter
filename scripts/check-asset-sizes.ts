/**
 * Cloudflare Pages serves at most 25 MiB per file. The ONNX Runtime wasm is
 * close to it (~24.9 MB), so fail the build instead of a broken deploy.
 */

import { Glob } from 'bun';
import { join } from 'node:path';

const DIST = join(import.meta.dir, '..', 'dist');
const LIMIT = Number(process.env.MAX_ASSET_BYTES ?? 25 * 2 ** 20);

const tooBig: string[] = [];
for await (const path of new Glob('**/*').scan(DIST)) {
  const size = Bun.file(join(DIST, path)).size;
  if (size > LIMIT) tooBig.push(`${path} (${(size / 2 ** 20).toFixed(1)} MiB)`);
}

if (tooBig.length) {
  console.error(`Arquivos acima do limite de ${(LIMIT / 2 ** 20).toFixed(1)} MiB do Cloudflare Pages:`);
  for (const f of tooBig) console.error(`  - ${f}`);
  process.exit(1);
}
console.log(`Tamanho dos arquivos ok (limite ${(LIMIT / 2 ** 20).toFixed(1)} MiB).`);
