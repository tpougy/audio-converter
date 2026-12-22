import { defineConfig } from 'vite';
import { svelte } from '@sveltejs/vite-plugin-svelte';
import tailwindcss from '@tailwindcss/vite';
import { fileURLToPath } from 'node:url';

// Cross-origin isolation (SharedArrayBuffer) for multi-threaded transcription.
// Production gets the same headers from public/_headers.
const isolationHeaders = {
  'Cross-Origin-Opener-Policy': 'same-origin',
  'Cross-Origin-Embedder-Policy': 'require-corp',
};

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
  server: { headers: isolationHeaders },
  preview: { headers: isolationHeaders },
  // onnxruntime-web ships prebuilt bundles + wasm; pre-bundling breaks its asset URLs
  optimizeDeps: { exclude: ['onnxruntime-web'] },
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
