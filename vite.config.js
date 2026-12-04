import { defineConfig } from 'vite';

export default defineConfig({
  build: {
    target: 'es2022',
    // Pas de polyfill modulepreload : navigateurs modernes uniquement, moins d'octets.
    modulePreload: { polyfill: false },
    // Pas d'inlining automatique d'assets : chaque ressource reste une requête mesurable.
    assetsInlineLimit: 0,
    reportCompressedSize: true,
    // Manifeste lu par scripts/budget.mjs ; déplacé hors de dist/ par scripts/postbuild.mjs.
    manifest: true,
  },
  preview: { port: 4173 },
});
