import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import tailwindcss from '@tailwindcss/vite';

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vendor-react': ['react', 'react-dom', 'react-dom/client', 'react/jsx-runtime'],
          'vendor-motion': ['framer-motion', 'lucide-react'],
          'knowledge-base': [
            './src/data/rumorKnowledgeBase.ts',
            './src/data/extendedKnowledgeBase.ts',
          ],
        },
      },
    },
  },
});
