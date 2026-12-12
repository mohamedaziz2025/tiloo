import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

// Servi sous /admin/ ; en local, /api est relayé vers l'API (TILOO_API pour viser un autre serveur).
export default defineConfig({
  base: '/admin/',
  plugins: [react()],
  server: {
    port: 5174,
    proxy: { '/api': { target: process.env.TILOO_API || 'http://localhost:4000', changeOrigin: true } },
  },
});
