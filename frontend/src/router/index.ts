import { useSeo } from '@/composables/useSeo'
import { useAuthStore } from '@/stores/auth'
import { nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import { armPageReady, disarmPageReady, waitPageReady } from '@/composables/usePageReady'
import { isCabinPage } from '@/router/cabinPages'

const router = createRouter({
  history: createWebHistory(),
  routes: [
    {
      path: '/',
      component: DefaultLayout,
      children: [
        {
          path: '',
          name: 'home',
          // 站点根路径是小屋（public/cabin 的独立文档）；这一路只负责把 SPA 送过去
          component: () => import('@/views/CabinGate.vue'),
          meta: { title: '首页', description: '赤夜冥岚的编程小屋 — AI Agent 全栈开发工程师的个人博客，记录智能体开发、前后端工程与技术复盘。', vtReady: true },
        },
        {
          path: 'posts',
          name: 'posts',
          component: () => import('@/views/PostsView.vue'),
          meta: { title: '文章', description: '浏览所有技术文章，涵盖前后端开发、系统设计等领域', vtReady: true },
        },
        {
          path: 'posts/:slug',
          name: 'post-detail',
          component: () => import('@/views/PostDetailView.vue'),
          // vtReady：详情页数据异步，换页时要等标题/封面渲染出来再拍新快照
          meta: { title: '文章详情', vtReady: true },
        },
        {
          path: 'about',
          name: 'about',
          component: () => import('@/views/AboutView.vue'),
          meta: { title: '关于', description: '了解赤夜冥岚 — AI Agent 全栈开发工程师' },
        },
        {
          path: 'login',
          name: 'login',
          component: () => import('@/views/LoginView.vue'),
          meta: { title: '登录', description: '登录赤夜冥岚的编程小屋账号' },
        },
        {
          path: 'register',
          name: 'register',
          component: () => import('@/views/RegisterView.vue'),
          meta: { title: '注册', description: '注册赤夜冥岚的编程小屋账号' },
        },
        {
          path: 'forgot-password',
          name: 'forgot-password',
          component: () => import('@/views/ForgotPasswordView.vue'),
          meta: { title: '忘记密码', description: '重置你的博客密码' },
        },
        {
          path: 'reset-password',
          name: 'reset-password',
          component: () => import('@/views/ResetPasswordView.vue'),
          meta: { title: '重置密码', description: '设置新密码' },
        },
        {
          path: 'verify-email',
          name: 'verify-email',
          component: () => import('@/views/VerifyEmailView.vue'),
          meta: { title: '验证邮箱', description: '验证你的邮箱地址' },
        },
        {
          path: 'profile',
          name: 'profile',
          component: () => import('@/views/ProfileView.vue'),
          meta: { title: '个人资料', requiresAuth: true, description: '管理你的个人资料' },
        },
        {
          path: 'admin',
          name: 'admin',
          component: () => import('@/views/AdminView.vue'),
          meta: { title: '后台管理', requiresAuth: true, requiresAdmin: true, description: '博客后台管理面板' },
        },
        {
          path: 'create-post',
          name: 'create-post',
          component: () => import('@/views/CreatePostView.vue'),
          meta: { title: '写文章', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'edit-post/:id',
          name: 'edit-post',
          component: () => import('@/views/EditPostView.vue'),
          meta: { title: '编辑文章', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: 'search',
          name: 'search',
          component: () => import('@/views/SearchResultsView.vue'),
          meta: { title: '搜索', description: '搜索博客文章' },
        },
        {
          path: 'category/:slug',
          name: 'category-posts',
          component: () => import('@/views/CategoryPostsView.vue'),
          meta: { title: '分类文章', vtReady: true },
        },
        {
          path: 'archive',
          name: 'archive',
          component: () => import('@/views/ArchiveView.vue'),
          meta: { title: '归档', description: '按时间归档浏览所有文章' },
        },
        {
          path: 'link',
          name: 'friend-links',
          component: () => import('@/views/FriendLinksView.vue'),
          meta: { title: '友链', description: '友情链接 — 与优秀的技术博客互链' },
        },
        {
          path: 'tags',
          name: 'tags',
          component: () => import('@/views/TagsView.vue'),
          meta: { title: '标签', description: '按标签浏览全部文章' },
        },
        {
          path: 'message-board',
          name: 'message-board',
          component: () => import('@/views/MessageBoardView.vue'),
          meta: { title: '留言板', description: '欢迎留言交流，分享你的想法和建议' },
        },
        {
          path: 'ai-chat',
          name: 'ai-chat',
          component: () => import('@/views/ChatView.vue'),
          meta: { title: 'AI 对话', requiresAuth: true, requiresAdmin: true, description: '与 AI 助手进行技术对话' },
        },
        {
          path: 'stats',
          name: 'stats',
          component: () => import('@/views/StatsView.vue'),
          meta: { title: '站点统计', requiresAuth: true, requiresAdmin: true },
        },
        {
          path: ':pathMatch(.*)*',
          name: 'not-found',
          component: () => import('@/views/NotFoundView.vue'),
          meta: { title: '页面不存在' },
        },
      ],
    },
  ],
  scrollBehavior(to, _from, savedPosition) {
    if (savedPosition) return savedPosition
    if (to.hash && to.name === 'post-detail') return false
    if (to.hash) return { el: to.hash, behavior: prefersReducedMotion() ? 'instant' : 'smooth' }
    // out-in 动画期间不 smooth，避免视觉冲突
    return { top: 0 }
  },
})

// 小屋内页（/posts、/posts/<slug>、/about、/link、/message-board）由 public/cabin 的独立文档承担：
// nginx 与 vite 把这些地址直接交给它，SPA 里指向它们的 router.push / RouterLink 在这里整页交接。
// 若交接后又落回 SPA（服务器没有把这些地址交给小屋），4 秒内不再重复跳转，仍由原有视图渲染。
const CABIN_HANDOFF = 'cabin-page-handoff'
router.beforeEach((to) => {
  if (!isCabinPage(to.fullPath)) return
  let last = 0
  try { last = Number(sessionStorage.getItem(CABIN_HANDOFF) || 0) } catch { /* 存储被禁用时照常交接 */ }
  if (Date.now() - last < 4000) return
  try { sessionStorage.setItem(CABIN_HANDOFF, String(Date.now())) } catch { /* 同上 */ }
  window.location.assign(to.fullPath)
  return false
})

// 权限只读当前会话，复用首屏恢复请求；退出或切换用户后不保留路由级角色缓存。
router.beforeEach(async (to) => {
  if (!to.meta.requiresAuth && !to.meta.requiresAdmin) return
  const auth = useAuthStore()
  const login = { name: 'login', query: { redirect: to.fullPath } }
  if (!auth.isLoggedIn) return login
  if (!to.meta.requiresAdmin) return
  await auth.ensureUser()
  if (!auth.isLoggedIn) return login
  if (!auth.isAdmin) return { name: 'home' }
})

// ── 路由切换编排（View Transitions，渐进增强）──
// 必须在旧页面 DOM 被替换「之前」开始过渡，所以放在导航守卫里：
// 过渡开始时浏览器先拍摄旧快照，随后放行导航，等新页面渲染完成再拍新快照。
// 不支持的浏览器 / 减少动效偏好 / meta.noTransition 都直接放行，由 DefaultLayout 的 page-fade 兜底。
const vtSupported =
  typeof document !== 'undefined' && typeof document.startViewTransition === 'function'

function prefersReducedMotion(): boolean {
  return typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
}

router.beforeEach((to, from) => {
  if (!vtSupported) return true
  if (to.path === from.path) return true
  if (to.meta.noTransition || from.meta.noTransition) return true
  if (prefersReducedMotion()) return true

  // 目标页需要在数据落地后再拍快照（否则共享元素还不存在，morph 会静默失效）
  const needsPageReady = to.meta.vtReady === true
  if (needsPageReady) armPageReady()

  return new Promise<boolean>((resolve) => {
    document.startViewTransition!(() => {
      resolve(true)
      return new Promise<void>((done) => {
        let settled = false
        const finish = () => {
          if (settled) return
          settled = true
          stop()
          if (needsPageReady) disarmPageReady()
          nextTick(() => done())
        }
        const stop = router.afterEach(async () => {
          if (needsPageReady) await waitPageReady()
          finish()
        })
        // 兜底：导航异常时不要让过渡一直挂着
        setTimeout(finish, 1500)
      })
    })
  })
})

// 详情正文加载后由页面补齐元数据，章节跳转不必重设。
router.afterEach((to, from, failure) => {
  if (failure || (to.name === 'post-detail' && to.path === from.path)) return
  useSeo({
    title: to.meta.title as string | undefined,
    description: to.meta.description as string | undefined,
    url: window.location.origin + to.path,
  })
})

export default router
