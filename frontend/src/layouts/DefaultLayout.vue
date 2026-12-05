<template>
  <AnimatedBackground />
  <a href="#main-content" class="skip-link">跳到主要内容</a>
  <div class="shell">
    <AppNavbar
      :is-logged-in="authStore.isLoggedIn"
      :username="authStore.username"
      :is-admin="authStore.isAdmin"
      :avatar="(authStore.user as any)?.avatar"
      @logout="handleLogout"
    />

    <main id="main-content" class="shell__main">
      <RouterView v-slot="{ Component, route }">
        <!-- 支持 View Transitions 时由浏览器接手换页编排，避免两套动画叠加；否则退回 page-fade -->
        <Transition v-if="!supportsViewTransition" name="page-fade" mode="out-in">
          <component :is="Component" :key="route.path" />
        </Transition>
        <component v-else :is="Component" :key="route.path" />
      </RouterView>
    </main>

    <AppFooter />
    <RocketBackToTop />
    <ShortcutHelp :open="shortcutHelpOpen" @close="shortcutHelpOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import AppNavbar from '@/components/common/AppNavbar.vue'
import AppFooter from '@/components/common/AppFooter.vue'
import AnimatedBackground from '@/components/common/AnimatedBackground.vue'
import RocketBackToTop from '@/components/common/RocketBackToTop.vue'
import ShortcutHelp from '@/components/common/ShortcutHelp.vue'
import { useSiteStore } from '@/stores/site'
import { useAuthStore } from '@/stores/auth'
import { http } from '@/api/http'

// 与 router 的 View Transition 守卫保持一致：支持时不用 page-fade，否则两套动画会叠加
const supportsViewTransition =
  typeof document !== 'undefined' && typeof document.startViewTransition === 'function'

const siteStore = useSiteStore()
const authStore = useAuthStore()
const router = useRouter()
const shortcutHelpOpen = ref(false)

function handleLogout() {
  authStore.logout()
}

// 访问统计：路由切换后静默上报
function trackPage(path: string) {
  // 忽略管理后台页面（不统计自己人的操作）
  if (path.startsWith('/admin') || path.startsWith('/login') || path.startsWith('/register')) return
  // navigator.sendBeacon 静默发送，不阻塞、不等待
  const payload = JSON.stringify({ path, referrer: document.referrer || '' })
  try {
    navigator.sendBeacon('/api/v1/track', new Blob([payload], { type: 'application/json' }))
  } catch {
    // fallback：sendBeacon 不可用时用 fetch fire-and-forget
    http.post('/track', { path, referrer: document.referrer || '' }).catch(() => {})
  }
}

function onKeydown(e: KeyboardEvent) {
  // 忽略输入框内的按键
  const tag = (e.target as HTMLElement)?.tagName
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable

  // Esc 关闭快捷键帮助
  if (e.key === 'Escape' && shortcutHelpOpen.value) {
    e.preventDefault()
    shortcutHelpOpen.value = false
    return
  }

  if (typing) return

  // ? 打开快捷键帮助（Shift+/）
  if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
    e.preventDefault()
    shortcutHelpOpen.value = !shortcutHelpOpen.value
    return
  }

  // / 聚焦搜索
  if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    const searchInput = document.querySelector<HTMLInputElement>('.navbar__search-input')
    if (searchInput) {
      searchInput.focus()
    } else {
      // 移动端：打开汉堡菜单后聚焦
      const mobileInput = document.querySelector<HTMLInputElement>('.navbar__mobile-search input')
      mobileInput?.focus()
    }
  }
  // g 回首页
  if (e.key === 'g' && !e.ctrlKey && !e.metaKey) {
    router.push('/')
  }
}

onMounted(() => {
  siteStore.loadProfile()
  document.addEventListener('keydown', onKeydown)
  // 首次加载上报
  trackPage(router.currentRoute.value.path)
  // 路由切换上报
  router.afterEach((to) => {
    trackPage(to.path)
  })
})

onUnmounted(() => {
  document.removeEventListener('keydown', onKeydown)
})
</script>

<style scoped>
.shell {
  min-height: 100vh;
}

.shell__main {
  position: relative;
  min-height: calc(100vh - var(--header-height) - 80px);
}

.skip-link {
  position: absolute;
  top: -100%;
  left: 50%;
  transform: translateX(-50%);
  padding: 8px 20px;
  background: var(--color-accent);
  color: #fff;
  border-radius: 0 0 var(--radius-sm) var(--radius-sm);
  font-size: 0.85rem;
  font-weight: 500;
  z-index: 9999;
  text-decoration: none;
  transition: top 0.2s ease;
}

.skip-link:focus {
  top: 0;
}
</style>
