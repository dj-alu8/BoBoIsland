import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  // a new id for every build: the game asks for the asset list of exactly this build
  define: { __BUILD_ID__: JSON.stringify(Date.now().toString(36)) },
  server: { host: true, port: 5180 },
  preview: { host: true, port: 5181 },
  build: { chunkSizeWarningLimit: 2000 },
});
