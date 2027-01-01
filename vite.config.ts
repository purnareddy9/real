import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';
import path from 'path';

export default defineConfig({
  plugins: [react(), tailwindcss()],
  resolve: {
    alias: {
      '@': path.resolve(import.meta.dirname, './src'),
    },
  },
  build: {
    chunkSizeWarningLimit: 900,
    rolldownOptions: {
      output: {
        manualChunks(id) {
          if (
            id.includes('lightweight-charts') ||
            id.includes('recharts') ||
            id.includes('d3-')
          ) {
            return 'vendor-charts';
          }
          if (id.includes('maplibre-gl') || id.includes('topojson-client') || id.includes('world-atlas')) return 'vendor-maps';
          if (id.includes('jspdf') || id.includes('html2canvas')) return 'vendor-pdf';
          if (id.includes('xlsx')) return 'vendor-excel';
          if (id.includes('node_modules')) return 'vendor-ui';
        },
      },
    },
  },
});
