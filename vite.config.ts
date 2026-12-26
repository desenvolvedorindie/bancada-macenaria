import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import { edgeTtsDevPlugin } from './viteTtsPlugin';

export default defineConfig({
  plugins: [react(), edgeTtsDevPlugin()],
  server: {
    port: 5174,
    open: false
  }
});
