import { defineConfig } from 'vite'
import { resolve } from 'path'

import glsl from 'vite-plugin-glsl'
import injectHTML from 'vite-plugin-html-inject'

export default defineConfig({
  root: './',
  publicDir: 'public',
  plugins: [
    glsl(),
    injectHTML()
  ],
  resolve: {
    alias: {
      '@': resolve(__dirname, 'src'),
    },
  },
  server: {
    host: true,
    open: true,
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: true,
  },
  css: {
    preprocessorOptions: {
      scss: {
        quietDeps: true,
      },
    },
  },
})
