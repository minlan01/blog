<template>
  <AnimatedBackground />
  <a href="#main-content" class="skip-link">跳到主要内容</a>
  <div class="shell">
    <AppNavbar ref="navbar"
      :is-logged-in="authStore.isLoggedIn"
      :username="authStore.username"
      :is-admin="authStore.isAdmin"
      :avatar="(authStore.user as any)?.avatar"
      :show-music="showMusic"
      @music="music?.expand()"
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
    <MusicWidget v-if="showMusic" ref="music" />
    <ShortcutHelp :open="shortcutHelpOpen" @close="shortcutHelpOpen = false" />
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import MusicWidget from '@/components/sidebar/MusicWidget.vue'
import AppNavbar from '@/components/common/AppNavbar.vue'
import AppFooter from '@/components/common/AppFooter.vue'
import AnimatedBackground from '@/components/common/AnimatedBackground.vue'
import RocketBackToTop from '@/components/common/RocketBackToTop.vue'
import ShortcutHelp from '@/components/common/ShortcutHelp.vue'
import { useSiteStore } from '@/stores/site'
import { useAuthStore } from '@/stores/auth'
import { trackPage } from '@/api/analytics'

// 与 router 的 View Transition 守卫保持一致：支持时不用 page-fade，否则两套动画会叠加
const supportsViewTransition =
  typeof document !== 'undefined' && typeof document.startViewTransition === 'function'

const siteStore = useSiteStore()
const authStore = useAuthStore()
const router = useRouter()
const showMusic = computed(() => !['admin', 'create-post', 'edit-post', 'login'].includes(String(router.currentRoute.value.name)))
const music = ref<InstanceType<typeof MusicWidget>>()
const shortcutHelpOpen = ref(false)
const navbar = ref<InstanceType<typeof AppNavbar>>()
let stopTracking: (() => void) | undefined

function handleLogout() {
  authStore.logout()
}


function onKeydown(e: KeyboardEvent) {
  if (e.defaultPrevented || e.isComposing || document.querySelector('dialog[open]')) return
  // 忽略输入框内的按键
  const tag = (e.target as HTMLElement)?.tagName
  const typing = tag === 'INPUT' || tag === 'TEXTAREA' || (e.target as HTMLElement)?.isContentEditable

  // Esc 关闭快捷键帮助
  if (e.key === 'Escape' && shortcutHelpOpen.value) {
    e.preventDefault()
    shortcutHelpOpen.value = false
    return
  }

  if (!shortcutHelpOpen.value && (e.ctrlKey || e.metaKey) && !e.altKey && !e.shiftKey && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    navbar.value?.focusSearch()
    return
  }
  if (typing) return

  // ? 打开快捷键帮助（Shift+/）
  if (e.key === '?' || (e.key === '/' && e.shiftKey)) {
    e.preventDefault()
    shortcutHelpOpen.value = !shortcutHelpOpen.value
    return
  }

  if (shortcutHelpOpen.value) return
  if (e.key === '/' && !e.ctrlKey && !e.metaKey) {
    e.preventDefault()
    navbar.value?.focusSearch()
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
  stopTracking = router.afterEach((to, from, failure) => {
    if (!failure && to.path !== from.path) trackPage(to.path)
  })
})

onUnmounted(() => {
  stopTracking?.()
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
