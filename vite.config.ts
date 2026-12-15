import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vitest/config';

export default defineConfig({
  // Every admin URL lives under /admin/ (/admin/dashboard …).
  base: '/admin/',
  // Build id sent with crash reports (which deploy a crash came from).
  define: { __BUILD_ID__: JSON.stringify(new Date().toISOString().slice(0, 16)) },
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) },
  },
  server: {
    port: 5374,
    strictPort: true,
    // Same-origin API, as Nginx provides in production (/api -> API), so the
    // `__Host-` session cookie and SameSite=Strict behave identically.
    proxy: {
      '/api': { target: 'http://127.0.0.1:5300', changeOrigin: false },
      '/socket.io': { target: 'http://127.0.0.1:5300', changeOrigin: false, ws: true },
      '/media-files': { target: 'http://127.0.0.1:5300', changeOrigin: false },
    },
  },
  // Never ship source maps to production.
  // Built into dist/admin so Nginx serves the files at the same paths as the URLs.
  build: { sourcemap: false, outDir: 'dist/admin', emptyOutDir: true },
  test: { environment: 'jsdom', setupFiles: ['./src/test-setup.ts'], css: false },
});
