import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

export default defineConfig({
  // Relative base: the same build works at a domain root (Cloudflare Pages)
  // or under a subpath (GitHub Pages /audio-converter/).
  base: './',
  plugins: [tailwindcss(), svelte()],
  resolve: {
    alias: {
      $lib: fileURLToPath(new URL('./src/lib', import.meta.url)),
    },
  },
  worker: {
    format: 'es',
  },
  build: {
    outDir: 'dist',
    // Hashed build output lives apart from public/assets so it can be cached forever
    assetsDir: '_app',
    emptyOutDir: true,
    sourcemap: true,
  },
});
