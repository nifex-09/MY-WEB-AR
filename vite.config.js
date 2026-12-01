import { defineConfig } from 'vite';

export default defineConfig({
  assetsInclude: ['**/*.mind', '**/*.glb', '**/*.gltf'],
  build: {
    outDir: 'dist',
    rollupOptions: {
      output: {
        manualChunks(id) {
          if (id.includes('node_modules/three')) {
            return 'three';
          }
          if (id.includes('node_modules/@mediapipe/tasks-vision')) {
            return 'mediapipe';
          }
          if (id.includes('node_modules/mind-ar')) {
            return 'mindar';
          }
        },
      },
    },
  },
  server: {
    host: true,
  },
});
