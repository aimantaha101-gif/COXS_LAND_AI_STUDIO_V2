import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Relative paths, so the same build works on the web and inside the APK.
export default defineConfig({
  base: './',
  plugins: [react()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          three: ['three'],
        },
      },
    },
  },
  server: {
    host: '0.0.0.0',
    port: 3000,
    allowedHosts: true,
  },
});
