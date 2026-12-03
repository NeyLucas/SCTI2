import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import path from 'path';
import {defineConfig} from 'vite';

export default defineConfig(() => {
  return {
    plugins: [react(), tailwindcss()],
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
      },
    },
    build: {
      rollupOptions: {
        output: {
          manualChunks(id) {
            const normalized = id.replace(/\\/g, '/');
            if (!normalized.includes('/node_modules/')) return;
            if (
              normalized.includes('/node_modules/react/') ||
              normalized.includes('/node_modules/react-dom/') ||
              normalized.includes('/node_modules/react-router-dom/') ||
              normalized.includes('/node_modules/react-router/') ||
              normalized.includes('/node_modules/scheduler/')
            ) {
              return 'react-vendor';
            }
            if (normalized.includes('/node_modules/@radix-ui/')) {
              return 'radix-ui';
            }
            if (
              normalized.includes('/node_modules/@tanstack/react-query/') ||
              normalized.includes('/node_modules/zustand/') ||
              normalized.includes('/node_modules/axios/')
            ) {
              return 'query-state';
            }
            if (normalized.includes('/node_modules/motion/') || normalized.includes('/node_modules/motion-dom/') || normalized.includes('/node_modules/motion-utils/')) {
              return 'motion-vendor';
            }
            if (normalized.includes('/node_modules/@tiptap/') || normalized.includes('/node_modules/prosemirror-')) {
              return 'tiptap-vendor';
            }
            if (normalized.includes('/node_modules/@dnd-kit/')) {
              return 'dnd-vendor';
            }
            if (normalized.includes('/node_modules/jspdf/') || normalized.includes('/node_modules/jspdf-autotable/')) {
              return 'pdf-vendor';
            }
            if (normalized.includes('/node_modules/exceljs/')) {
              return 'excel-vendor';
            }
            if (normalized.includes('/node_modules/socket.io-client/') || normalized.includes('/node_modules/engine.io-client/')) {
              return 'socket-vendor';
            }
            if (normalized.includes('/node_modules/lucide-react/')) {
              return 'icons-vendor';
            }
            if (normalized.includes('/node_modules/date-fns/')) {
              return 'date-vendor';
            }
            if (
              normalized.includes('/node_modules/react-hook-form/') ||
              normalized.includes('/node_modules/zod/') ||
              normalized.includes('/node_modules/@hookform/resolvers/')
            ) {
              return 'forms-vendor';
            }
          },
        },
      },
    },
    server: {
      host: true,
      // HMR is disabled in AI Studio via DISABLE_HMR env var.
      // Do not modifyâfile watching is disabled to prevent flickering during agent edits.
      hmr: process.env.DISABLE_HMR !== 'true',
      // Disable file watching when DISABLE_HMR is true to save CPU during agent edits.
      watch: process.env.DISABLE_HMR === 'true' ? null : {},
    },
  };
});
