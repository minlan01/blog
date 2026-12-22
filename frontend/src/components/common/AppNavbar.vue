<template>
  <header class="navbar" @keydown.esc="closeMenu" :class="{ 'navbar--scrolled': scrolled }">
    <div class="container navbar__inner">
      <RouterLink class="navbar__brand" to="/" @click="mobileOpen = false">
        <svg width="29" height="29" viewBox="0 0 40 40" aria-hidden="true"><circle cx="25" cy="13" r="10" fill="#ed582b"/><path d="M1 34 14 12l8 13 5-7 12 16z" fill="currentColor"/><path stroke="var(--color-bg-deep)" stroke-width="2" d="m9 31 5-9 5 9m2 0 6-7 5 7" fill="none"/></svg>
        <span>赤夜冥岚的编程小屋</span>
      </RouterLink>

      <!-- Desktop nav -->
      <nav class="navbar__nav">
        <RouterLink to="/" class="navbar__link" @mouseenter="prefetch('/')">首页</RouterLink>
        <a href="/cabin/" class="navbar__link">小屋</a>
        <RouterLink to="/archive" class="navbar__link" @mouseenter="prefetch('/archive')">归档</RouterLink>
        <RouterLink to="/posts" class="navbar__link" @mouseenter="prefetch('/posts')">文章</RouterLink>
        <RouterLink to="/link" class="navbar__link" @mouseenter="prefetch('/link')">友链</RouterLink>
        <RouterLink to="/message-board" class="navbar__link" @mouseenter="prefetch('/message-board')">留言板</RouterLink>
        <RouterLink v-if="isAdmin" to="/ai-chat" class="navbar__link" @mouseenter="prefetch('/ai-chat')">AI</RouterLink>
        <RouterLink to="/about" class="navbar__link" @mouseenter="prefetch('/about')">关于</RouterLink>
      </nav>

      <div class="navbar__actions">
        <button v-if="showMusic" class="navbar__music" aria-label="打开音乐播放器" title="音乐" @click="emit('music')">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" aria-hidden="true"><path d="M9 18V5l12-2v13"/><circle cx="6" cy="18" r="3"/><circle cx="18" cy="16" r="3"/></svg>
        </button>
        <CommandPalette :is-admin="isAdmin" />
        <button class="navbar__theme-btn" @click="toggleTheme" :title="mode === 'dark' ? '暗色模式 → 亮色模式' : mode === 'light' ? '亮色模式 → 自动模式' : '自动模式 → 暗色模式'">
          <!-- Dark mode: moon -->
          <svg v-if="mode === 'dark'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
          <!-- Light mode: sun -->
          <svg v-else-if="mode === 'light'" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
          <!-- Auto mode: sun-half -->
          <svg v-else width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 3v1m0 16v1m8.66-13.5l-.87.5M4.21 17l-.87.5M20.66 17.5l-.87-.5M4.21 7l-.87-.5M21 12h-1M4 12H3"/><circle cx="12" cy="12" r="4"/><path d="M12 8a4 4 0 0 1 0 8z"/></svg>
        </button>

        <!-- Always-visible search with autocomplete -->
        <NavSearch ref="search" />
        <button class="navbar__find" type="button" aria-label="搜索文章" @click="focusSearch"><svg width="19" height="19" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="10" cy="10" r="7"/><path d="m16 16 5 5"/></svg></button>

        <RouterLink v-if="!isLoggedIn" to="/login" class="navbar__login-btn">登录</RouterLink>
        <div v-else class="navbar__user-menu">
          <RouterLink to="/profile" class="navbar__user-avatar-link" :title="username">
            <img
              v-if="userAvatar"
              :src="userAvatar"
              :alt="username"
              class="navbar__user-avatar"
            />
            <span v-else class="navbar__user-avatar navbar__user-avatar--fallback">
              {{ (username || '?').charAt(0).toUpperCase() }}
            </span>
          </RouterLink>
          <RouterLink v-if="isAdmin" to="/admin" class="navbar__admin-btn">管理</RouterLink>
          <button class="navbar__logout-btn" @click="handleLogout">退出</button>
        </div>
        <button ref="menuBtn" :aria-expanded="mobileOpen" aria-controls="mobile-menu" class="navbar__hamburger" :class="{ 'navbar__hamburger--active': mobileOpen }" @click="mobileOpen = !mobileOpen" aria-label="菜单">
          <span></span><span></span><span></span>
        </button>
      </div>
    </div>

    <!-- Mobile menu -->
    <Transition name="mobile-menu">
      <div v-if="mobileOpen" id="mobile-menu" class="navbar__mobile-menu">
        <div class="navbar__mobile-search">
          <svg class="navbar__mobile-search-icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
          <input
            ref="mobileInput" v-model="searchQuery"
            maxlength="100"
            placeholder="搜索文章…"
            aria-label="搜索文章"
            @keydown.enter="!$event.isComposing && doSearch()"
          />
        </div>
        <RouterLink to="/" class="navbar__mobile-link" @click="mobileOpen = false">首页</RouterLink>
        <a href="/cabin/" class="navbar__mobile-link" @click="mobileOpen = false">小屋</a>
        <RouterLink to="/archive" class="navbar__mobile-link" @click="mobileOpen = false">归档</RouterLink>
        <RouterLink to="/posts" class="navbar__mobile-link" @click="mobileOpen = false">文章</RouterLink>
        <RouterLink to="/link" class="navbar__mobile-link" @click="mobileOpen = false">友链</RouterLink>
        <RouterLink to="/message-board" class="navbar__mobile-link" @click="mobileOpen = false">留言板</RouterLink>
        <RouterLink v-if="isAdmin" to="/ai-chat" class="navbar__mobile-link" @click="mobileOpen = false">AI</RouterLink>
        <RouterLink to="/about" class="navbar__mobile-link" @click="mobileOpen = false">关于</RouterLink>

        <div class="navbar__mobile-divider"></div>
        <button v-if="showMusic" class="navbar__mobile-link" type="button" @click="mobileOpen = false; emit('music')">打开音乐播放器</button>
        <button class="navbar__mobile-link" @click="toggleTheme">
          {{ mode === 'dark' ? '暗色模式' : mode === 'light' ? '亮色模式' : '自动模式' }} — 点击切换
        </button>
        <RouterLink v-if="!isLoggedIn" to="/login" class="navbar__mobile-link" @click="mobileOpen = false">登录</RouterLink>
        <RouterLink v-if="isLoggedIn" to="/profile" class="navbar__mobile-link" @click="mobileOpen = false">个人资料</RouterLink>
        <RouterLink v-if="isAdmin" to="/admin" class="navbar__mobile-link" @click="mobileOpen = false">后台管理</RouterLink>
        <button v-if="isLoggedIn" class="navbar__mobile-link navbar__mobile-logout" @click="handleLogout">退出登录</button>
      </div>
    </Transition>
  </header>
</template>

<script setup lang="ts">
import { computed, nextTick, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import CommandPalette from './CommandPalette.vue'
import { useTheme } from '@/composables/useTheme'
import NavSearch from './NavSearch.vue'

const props = defineProps<{
  showMusic?: boolean
  isLoggedIn?: boolean
  username?: string
  isAdmin?: boolean
  avatar?: string
}>()

const emit = defineEmits<{
  (e: 'logout'): void
  (e: 'music'): void
}>()

const search = ref<InstanceType<typeof NavSearch>>()
const mobileInput = ref<HTMLInputElement>()
const menuBtn = ref<HTMLButtonElement>()
const router = useRouter()

// User avatar: no fallback to site owner avatar — use first-letter placeholder instead
const userAvatar = computed(() => props.avatar || '')
const { mode, toggle } = useTheme()

const scrolled = ref(false)
const mobileOpen = ref(false)
const searchQuery = ref('')

// ── 路由预加载：hover 链接时提前解析路由，触发 JS chunk 下载 ──
const prefetched = new Set<string>()
function prefetch(path: string) {
  if (prefetched.has(path)) return
  prefetched.add(path)
  const route = router.resolve(path)
  route.matched.forEach((r) => {
    const comp = r.components?.default as any
    if (typeof comp === 'function') {
      comp()
    }
  })
}

function toggleTheme(event: MouseEvent) {
  toggle(event)
}

function handleScroll() {
  scrolled.value = window.scrollY > 10
}

function doSearch() {
  if (searchQuery.value.trim()) {
    router.push({ path: '/search', query: { q: searchQuery.value.trim() } })
    mobileOpen.value = false
  }
}

function handleLogout() {
  mobileOpen.value = false
  emit('logout')
}

function closeMenu() {
  if (!mobileOpen.value) return
  mobileOpen.value = false
  menuBtn.value?.focus()
}
async function focusSearch() {
  if (!menuBtn.value?.offsetWidth) {
    search.value?.focus()
    return
  }
  mobileOpen.value = true
  await nextTick()
  mobileInput.value?.focus()
  mobileInput.value?.select()
}
defineExpose({ focusSearch })

onMounted(() => {
  window.addEventListener('scroll', handleScroll, { passive: true })
  document.addEventListener('click', handleOutsideClick)
})
onUnmounted(() => {
  window.removeEventListener('scroll', handleScroll)
  document.removeEventListener('click', handleOutsideClick)
})

function handleOutsideClick(e: MouseEvent) {
  const target = e.target as HTMLElement
  if (mobileOpen.value && !target.closest('.navbar')) {
    mobileOpen.value = false
  }
}
</script>

<style scoped>
.navbar {
  position: sticky;
  top: 0;
  z-index: 50;
  height: var(--header-height);
  background: var(--color-bg-deep);
  backdrop-filter: var(--glass-blur) saturate(1.6);
  -webkit-backdrop-filter: var(--glass-blur) saturate(1.6);
  border-bottom: 1px solid var(--glass-border);
  transition: all var(--duration-fast) ease;
  box-shadow: var(--glass-highlight);
}

.navbar--scrolled {
  box-shadow: 0 4px 20px rgba(0, 0, 0, 0.2);
  border-bottom-color: var(--glass-border-highlight);
}

.navbar__inner {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 100%;
  gap: clamp(10px, 1.2vw, var(--space-lg));
  max-width: 100%;
  min-width: 0;
}

.navbar__brand {
  display: flex;
  align-items: center;
  gap: 8px;
  font-family: var(--font-display);
  font-size: 1.05rem;
  font-weight: 700;
  letter-spacing: 0.02em;
  color: var(--color-text-heading);
  transition: opacity var(--duration-fast) ease;
  text-decoration: none;
  flex-shrink: 0;
  min-width: 0;
  white-space: nowrap;
}

.navbar__brand:hover {
  opacity: 0.85;
}

.navbar__brand svg {
  opacity: 0.8;
}

/* Nav links */
.navbar__nav {
  display: flex;
  align-items: center;
  gap: 3px;
  flex: 1 1 auto;
  justify-content: center;
  min-width: 0;
}

.navbar__link {
  font-size: 0.92rem;
  font-weight: 500;
  color: var(--color-text-soft);
  padding: 8px 13px;
  border-radius: var(--radius-sm);
  position: relative;
  transition: all var(--duration-fast) ease;
  text-decoration: none;
  white-space: nowrap;
}

.navbar__link:hover,
.navbar__link.router-link-exact-active {
  color: var(--color-text-heading);
  background: var(--color-surface-hover);
}

.navbar__link.router-link-exact-active {
  color: var(--color-accent);
}

.navbar__find { display: none; }
.navbar__music { display: grid; place-items: center; width: 44px; height: 44px; color: var(--color-text); flex-shrink: 0; }
.navbar__music:hover { color: var(--color-accent); }
.navbar__actions {
  display: flex;
  align-items: center;
  gap: 7px;
  flex: 1 1 360px;
  justify-content: flex-end;
  min-width: 0;
}

.navbar__theme-btn {
  display: flex;
  align-items: center;
  justify-content: center;
  width: 32px;
  height: 32px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-full);
  background: var(--color-surface);
  color: var(--color-text-muted);
  cursor: pointer;
  transition: all var(--duration-fast) ease;
}

.navbar__theme-btn:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.navbar__login-btn {
  font-size: 0.85rem;
  font-weight: 500;
  padding: 8px 16px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  color: var(--color-text-soft);
  text-decoration: none;
  transition: all var(--duration-fast) ease;
}

.navbar__login-btn:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
  background: var(--accent-tint-06);
}

.navbar__user-menu {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  flex-shrink: 0;
  min-width: 0;
}

.navbar__user-link {
  font-size: 0.88rem;
  font-weight: 500;
  color: var(--color-accent);
  text-decoration: none;
  max-width: 110px;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.navbar__user-avatar-link {
  display: flex;
  align-items: center;
  flex-shrink: 0;
}

.navbar__user-avatar {
  width: 32px;
  height: 32px;
  border-radius: 50%;
  object-fit: cover;
  border: 2px solid var(--glass-border);
  transition: all var(--duration-fast) ease;
}

.navbar__user-avatar-link:hover .navbar__user-avatar {
  border-color: var(--color-accent);
  transform: scale(1.08);
}

.navbar__user-avatar--fallback {
  display: flex;
  align-items: center;
  justify-content: center;
  background: var(--accent-tint-15);
  color: var(--color-accent);
  font-size: 0.85rem;
  font-weight: 700;
  font-family: var(--font-mono);
}

.navbar__admin-btn {
  font-size: 0.8rem;
  font-weight: 500;
  padding: 7px 16px;
  border: 1px solid var(--color-border-strong);
  border-radius: var(--radius-full);
  color: var(--color-accent);
  text-decoration: none;
  transition: all var(--duration-fast) ease;
}

.navbar__admin-btn:hover {
  background: var(--accent-tint-10);
  border-color: var(--color-accent);
}

.navbar__logout-btn {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  transition: color var(--duration-fast) ease;
  white-space: nowrap;
}

.navbar__logout-btn:hover {
  color: var(--color-ochre);
}

.navbar__hamburger {
  display: none;
  flex-direction: column;
  gap: 5px;
  width: 44px;
  height: 44px;
  justify-content: center;
  padding: 0 11px;
}

.navbar__hamburger span {
  display: block;
  width: 100%;
  height: 2px;
  background: var(--color-text);
  border-radius: 1px;
  transition: transform var(--duration-fast) ease, opacity var(--duration-fast) ease;
  transform-origin: center;
}

/* 汉堡按钮变 X 动画 */
.navbar__hamburger--active span:nth-child(1) {
  transform: translateY(7px) rotate(45deg);
}
.navbar__hamburger--active span:nth-child(2) {
  opacity: 0;
  transform: scaleX(0);
}
.navbar__hamburger--active span:nth-child(3) {
  transform: translateY(-7px) rotate(-45deg);
}

/* Mobile menu */
.navbar__mobile-menu {
  display: none;
  flex-direction: column;
  padding: var(--space-md);
  background: var(--color-bg-deep);
  max-height: calc(100vh - var(--header-height));
  overflow: auto;
  backdrop-filter: var(--glass-toolbar-blur) saturate(var(--glass-toolbar-saturate));
  -webkit-backdrop-filter: var(--glass-toolbar-blur) saturate(var(--glass-toolbar-saturate));
  border-bottom: 1px solid var(--color-border);
}

[data-theme="light"] .navbar__mobile-menu {
  background: rgba(255, 255, 255, 0.92);
}

.navbar__mobile-search {
  display: flex;
  align-items: center;
  gap: 8px;
  padding: var(--space-sm) var(--space-md);
  margin-bottom: var(--space-xs);
}

.navbar__mobile-search-icon {
  color: var(--color-text-muted);
  flex-shrink: 0;
}

.navbar__mobile-search input {
  flex: 1;
  padding: 10px 16px;
  border: 1px solid var(--color-border);
  border-radius: var(--radius-full);
  background: var(--color-surface);
  color: var(--color-text);
  font-size: 0.9rem;
  font-family: inherit;
  outline: none;
  transition: border-color var(--duration-fast) ease;
}

.navbar__mobile-search input:focus {
  border-color: var(--color-accent);
}

.navbar__mobile-link {
  display: block;
  padding: var(--space-sm) var(--space-md);
  font-size: 0.92rem;
  color: var(--color-text-soft);
  text-align: left;
  border-radius: var(--radius-sm);
  transition: all var(--duration-fast) ease;
  text-decoration: none;
}

.navbar__mobile-link:hover {
  background: var(--color-surface-hover);
  color: var(--color-text-heading);
}

.navbar__mobile-logout {
  background: none;
  border: none;
  width: 100%;
  cursor: pointer;
  color: var(--color-text-muted);
}

.navbar__mobile-divider {
  height: 1px;
  background: var(--color-border);
  margin: var(--space-sm) 0;
}

.mobile-menu-enter-active,
.mobile-menu-leave-active {
  transition: opacity 0.25s ease, transform 0.25s ease;
}
.mobile-menu-enter-from,
.mobile-menu-leave-to {
  opacity: 0;
  transform: translateY(-8px);
}

/* ========================================
   Responsive breakpoints
   ======================================== */

/* Tablet — compact but still visible nav */
@media (max-width: 1160px) {
  .navbar__link { padding: 8px; font-size: .86rem; }
  .navbar__actions { gap: 4px; }
  .navbar__nav { gap: 0; }
}
@media (max-width: 980px) {
  .navbar__music, .navbar__nav, .navbar__user-menu, .navbar__login-btn { display: none; }
  .navbar__hamburger, .navbar__mobile-menu { display: flex; }
  .navbar__inner { gap: 0; }
  .navbar__actions { flex: none; gap: 0; }
  .navbar__brand { font-size: .9rem; gap: 5px; }
  .navbar__find, .navbar__theme-btn { color: var(--color-text); display: grid; place-items: center; width: 44px; height: 44px; background: none; border: none; }
  .navbar__hamburger span { background: var(--color-text); }
  .navbar__mobile-search input { min-width: 0; font-size: 16px; }
  .navbar__mobile-link { min-height: 44px; }
}
@media (max-width: 373px) {
  .navbar__brand svg { display: none; }
  .navbar__theme-btn { display: none; }
}
</style>
