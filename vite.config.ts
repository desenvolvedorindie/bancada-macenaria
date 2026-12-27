import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { edgeTtsDevPlugin } from './viteTtsPlugin';

export default defineConfig({
  plugins: [react(), edgeTtsDevPlugin()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'react-vendor': ['react', 'react-dom'],
          'three-vendor': ['three'],
          'icons-vendor': ['lucide-react']
        }
      }
    }
  },
  server: {
    port: 5174,
    open: false
  }
});
