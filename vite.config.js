// vite.config.js
import { defineConfig } from 'vite';

export default defineConfig({
  // Path aset relatif → hasil build bisa dibuka dari subfolder mana pun
  // (GitHub Pages: https://<user>.github.io/<repo>/, Netlify, Vercel, itch.io).
  base: './',
  build: {
    rollupOptions: {
      output: {
        // Pustaka dipisah dari kode game: saat game diperbarui, browser pemain
        // cukup mengunduh ulang chunk game; three.js & three-vrm tetap dari cache.
        manualChunks(id) {
          if (!id.includes('node_modules')) return undefined;
          if (id.includes('@pixiv/three-vrm')) return 'three-vrm';
          if (/[\\/]node_modules[\\/]three[\\/]/.test(id)) return 'three';
          return 'vendor';
        },
      },
    },
    // three.js sendiri ±700 kB (±180 kB gzip) dalam satu chunk — bukan masalah
    chunkSizeWarningLimit: 800,
  },
});
