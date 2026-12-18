import { defineConfig, type Plugin } from 'vite';
import react from '@vitejs/plugin-react';
import path from 'node:path';

/**
 * Chromium and Firefox treat TCP port 6000 (X11) as unsafe and refuse to open
 * it (`ERR_UNSAFE_PORT`). The project is pinned to 6000 as requested, so we
 * print an actionable hint at startup instead of letting the error look like a
 * broken build.
 */
function unsafePortHint(): Plugin {
  return {
    name: 'betaswap-unsafe-port-hint',
    configureServer(server) {
      const port = server.config.server.port;
      if (port === 6000) {
        server.httpServer?.once('listening', () => {
          console.log(
            [
              '',
              '⚠  พอร์ต 6000 ถูกบล็อกโดย Chrome/Edge/Firefox (ERR_UNSAFE_PORT — พอร์ต X11)',
              '   เปิดได้ด้วยหนึ่งในวิธีนี้:',
              '   • Chrome/Edge:  chrome.exe --explicitly-allowed-ports=6000',
              '   • Firefox:     about:config → network.security.ports.banned.override = 6000',
              '   • หรือใช้  npm run dev:6001  (พอร์ตสำรองสำหรับทดสอบบนเบราว์เซอร์)',
              '',
            ].join('\n'),
          );
        });
      }
    },
  };
}

export default defineConfig({
  plugins: [react(), unsafePortHint()],
  resolve: {
    alias: {
      '@': path.resolve(__dirname, './src'),
    },
  },
  server: {
    port: 6000,
    strictPort: true,
    host: '127.0.0.1',
    watch: {
      // Some Windows editors/write paths use atomic temp dirs; watching them
      // can throw EBUSY and kill the dev server. Ignore them explicitly.
      ignored: [
        '**/node_modules/**',
        '**/.git/**',
        '**/dist/**',
        '**/qa-screens/**',
        '**/*.tmp',
        '**/.*.tmpdir/**',
        '**/.*.tmpdir',
      ],
    },
  },
  preview: {
    port: 6000,
    strictPort: true,
  },
  build: {
    outDir: 'dist',
    sourcemap: false,
    rollupOptions: {
      output: {
        // Split the framework and icon/date libraries out of the app bundle so
        // the first paint does not wait on the whole feature set.
        manualChunks: {
          react: ['react', 'react-dom', 'react-router-dom'],
          libs: ['zustand', 'date-fns'],
          icons: ['lucide-react'],
        },
      },
    },
  },
});
