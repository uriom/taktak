import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

export default defineConfig({
  plugins: [react()],
  resolve: {
    alias: { '@': path.resolve(__dirname, 'src') },
  },
  server: {
    host: '0.0.0.0',
    port: 5173,
    strictPort: true,
    allowedHosts: true,
    proxy: {
      // Live-режим: реальный search-api Куфара через локальный прокси (обходим CORS).
      '/kufar-api': {
        target: 'https://api.kufar.by',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/kufar-api/, ''),
      },
    },
  },
});
