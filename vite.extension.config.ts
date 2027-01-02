import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

export default defineConfig({
  base: './',
  plugins: [react(), tailwindcss()],
  define: {
    'import.meta.env.VITE_EXTENSION': JSON.stringify('true'),
  },
  build: {
    outDir: 'dist-extension',
    emptyOutDir: true,
    rollupOptions: {
      input: {
        extension: 'extension.html',
        panel: 'panel.html',
        offscreen: 'offscreen.html',
        background: 'src/extension/background.ts',
      },
      output: {
        // The manifest loads background.js from the package root.
        entryFileNames: (chunk) => (chunk.name === 'background' ? 'background.js' : 'assets/[name]-[hash].js'),
      },
    },
  },
})
