/// <reference types="vitest/config" />
import { defineConfig } from 'vite'
import type { Plugin } from 'vite'
import vue from '@vitejs/plugin-vue'
import type { IncomingMessage, ServerResponse } from 'node:http'
import { fileURLToPath, URL } from 'node:url'
import { CABIN_PAGE } from './src/router/cabinPages'

// 站点根路径是小屋：public/cabin/index.html，一份独立于 SPA 的静态文档（`npm run cabin` 生成）。
// 本地 dev / preview 把 "/" 改写到该文件；线上由 nginx.conf 的 `location = /` 承担同一职责。
// 小屋的五个内页也交给同一份文档，用的是与 SPA 路由守卫相同的同一条规则（CABIN_PAGE）。
function cabinRoot(): Plugin {
  const rewrite = (req: IncomingMessage, _res: ServerResponse, next: (err?: Error) => void) => {
    if (req.url === '/' || req.url?.startsWith('/?') || (req.url && CABIN_PAGE.test(req.url))) req.url = '/cabin/index.html'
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
