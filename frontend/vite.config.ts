/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath, URL } from 'node:url'

// 站点根路径是小屋：public/cabin/index.html，一份独立于 SPA 的静态文档（`npm run cabin` 生成）。
// 本地 dev / preview 把 "/" 改写到该文件；线上由 nginx.conf 的 `location = /` 承担同一职责。
function cabinRoot(): Plugin {
  const rewrite = (req: IncomingMessage, _res: ServerResponse, next: (err?: Error) => void) => {
    if (req.url === '/' || req.url?.startsWith('/?')) req.url = '/cabin/index.html'
    next()
  }
  return {
    name: 'cabin-root',
    configureServer(server) {
      server.middlewares.use(rewrite)
    },
    configurePreviewServer(server) {
      server.middlewares.use(rewrite)
    },
  }
}

export default defineConfig({
  plugins: [vue(), cabinRoot()],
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
