import { defineConfig } from 'vite';

export default defineConfig({
  assetsInclude: ['**/*.mind', '**/*.glb', '**/*.gltf'],
  build: {
    outDir: 'dist',
  },
  server: {
    host: true,
  },
});
