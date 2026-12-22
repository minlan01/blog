/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'
import { fileURLToPath, URL } from 'node:url'

export default defineConfig({
  plugins: [vue()],
  resolve: {
    alias: {
      '@': fileURLToPath(new URL('./src', import.meta.url))
    }
  },
  build: {
    rollupOptions: {
      output: {
        manualChunks: {
          'vue-vendor': ['vue', 'vue-router', 'pinia'],
          'markdown-vendor': ['markdown-it', 'highlight.js'],
          // 编辑器交给异步路由自动拆包，避免手动分组把入口共用的 Vite 预载函数一并收进来。
        },
      },
    },
  },
  server: {
    host: '127.0.0.1',
    port: 3710,
    proxy: {
      '/api': {
        target: 'http://127.0.0.1:6965',
        changeOrigin: true
      }
    }
  },
  test: {
    environment: 'happy-dom',
    globals: true,
  }
})
