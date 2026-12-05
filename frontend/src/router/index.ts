import { nextTick } from 'vue'
import { createRouter, createWebHistory } from 'vue-router'
import DefaultLayout from '@/layouts/DefaultLayout.vue'
import { armPageReady, disarmPageReady, waitPageReady } from '@/composables/usePageReady'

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
          component: () => import('@/views/HomeView.vue'),
          meta: { title: '首页', description: '赤夜冥岚的编程小屋 — 分享编程技术、项目经验与开发心得', vtReady: true },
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
          meta: { title: '关于', description: '了解赤夜冥岚 — 一个热爱技术的开发者' },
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
    if (to.hash) return { el: to.hash, behavior: 'smooth' }
    // out-in 动画期间不 smooth，避免视觉冲突
    return { top: 0 }
  },
})

// ── 路由预加载：hover 导航链接时预取目标页面 JS chunk ──
// 让点击后几乎零延迟渲染，不需要等下载
router.afterEach((to) => {
  const route = to.matched[0]
  const comp = route?.components?.default as any
  if (typeof comp === 'function') {
    comp()
  }
})

// Auth guard
let cachedUserRole: string | null = null

router.beforeEach(async (to, _from, next) => {
  const token = sessionStorage.getItem('token')

  if (to.meta.requiresAuth && !token) {
    next({ name: 'login', query: { redirect: to.fullPath } })
    return
  }

  if (to.meta.requiresAdmin) {
    if (!token) {
      next({ name: 'login', query: { redirect: to.fullPath } })
      return
    }
    // 如果已缓存角色是 admin，直接放行（避免每次跳转都请求）
    if (cachedUserRole === 'super_admin') {
      next()
      return
    }
    try {
      const { getProfile } = await import('@/api/auth')
      const user = await getProfile()
      cachedUserRole = user.role
      if (user.role !== 'super_admin') {
        next({ name: 'home' })
        return
      }
    } catch {
      sessionStorage.removeItem('token')
      localStorage.removeItem('refresh_token')  // 清理旧版残留
      cachedUserRole = null
      next({ name: 'login', query: { redirect: to.fullPath } })
      return
    }
  }

  next()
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

// 动态更新页面标题 + SEO meta tags
router.afterEach((to) => {
  const base = '赤夜冥岚的编程小屋'
  const pageTitle = to.meta.title as string | undefined
  const fullTitle = pageTitle ? `${pageTitle} — ${base}` : base
  document.title = fullTitle

  // Update meta tags
  const defaultDescription = '赤夜冥岚的编程小屋 — 基于代码与文字构建的个人技术空间'
  const description = to.meta.description as string | undefined
  setMeta('name', 'description', description || defaultDescription)
  setMeta('property', 'og:title', fullTitle)
  setMeta('property', 'og:description', description || defaultDescription)
  setMeta('property', 'og:url', `${window.location.origin}${to.path}`)
  setMeta('property', 'og:type', 'website')
  setMeta('property', 'og:site_name', base)
  setMeta('name', 'twitter:card', 'summary_large_image')
  setMeta('name', 'twitter:title', fullTitle)
  setMeta('name', 'twitter:description', description || defaultDescription)
})

function setMeta(attr: string, key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

export default router
