import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { flushPromises, mount, type VueWrapper } from '@vue/test-utils'
import { nextTick } from 'vue'
import { createMemoryHistory, createRouter } from 'vue-router'
import { getPostBySlug } from '@/api/blog'
import PostDetailView from '@/views/PostDetailView.vue'

vi.mock('@/api/blog', () => ({
  getPostBySlug: vi.fn(),
  getRelatedPosts: async () => [],
  getAdjacentPosts: async () => ({ prev: null, next: null }),
}))
vi.mock('@/stores/auth', () => ({ useAuthStore: () => ({ isLoggedIn: false }) }))
vi.mock('@/composables/useSeo', () => ({ useSeo: vi.fn() }))

const detail = {
  id: 1, slug: 'demo', title: '示例', summary: '', tags: [], status: 'published',
  reading_time: '3 分钟', published_at: '2026-01-01', is_featured: false, view_count: 0,
  content_markdown: '## Start\n\n正文\n\n### 第二节\n\n![图片](/example.png)',
}
let wrapper: VueWrapper
let top: number
let height: number
let notifyResize: () => void
const disconnect = vi.fn()

async function openArticle(url = '/posts/demo', back?: string) {
  const history = createMemoryHistory()
  const router = createRouter({ history, routes: [
    { path: '/posts', component: {} },
    { path: '/posts/:slug', component: PostDetailView },
  ] })
  await router.push(url)
  history.replace(history.location, { back })
  wrapper = mount(PostDetailView, {
    attachTo: document.body,
    global: { plugins: [router], stubs: { CommentSection: true, PostReactions: true } },
  })
  await flushPromises()
  return router
}

async function progress(event?: 'scroll' | 'resize') {
  if (event) window.dispatchEvent(new Event(event))
  vi.advanceTimersToNextFrame()
  await nextTick()
  return Number(wrapper.get('[role="progressbar"]').attributes('aria-valuenow'))
}

beforeEach(() => {
  top = 320
  height = 1720
  vi.useFakeTimers({ toFake: ['requestAnimationFrame', 'cancelAnimationFrame'] })
  vi.stubGlobal('innerHeight', 800)
  vi.stubGlobal('ResizeObserver', class {
    constructor(notify: () => void) { notifyResize = notify }
    observe() {}
    disconnect = disconnect
  })
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(function (this: HTMLElement) {
    return new DOMRect(0, this.tagName === 'H3' ? top + 400 : top, 640, height)
  })
  vi.mocked(getPostBySlug).mockResolvedValue(detail)
})

afterEach(() => {
  wrapper.unmount()
  localStorage.removeItem('blog-font-scale')
  vi.useRealTimers()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
  vi.clearAllMocks()
})

describe('文章阅读定位', () => {
  it('高亮命中时仍按正文计算，正文底部进入视口即达到 100%', async () => {
    await openArticle()
    expect(await progress()).toBe(0)
    top = -420
    expect(await progress('scroll')).toBe(50)
    expect(wrapper.get('[aria-current="location"]').text()).toBe('第二节')
    top = -920
    expect(await progress('scroll')).toBe(100)
    top = -2000
    expect(await progress('scroll')).toBe(100)
  })

  it('无目录的短文可读完，改变字号、图片加载和窗口变化后重新计算', async () => {
    vi.mocked(getPostBySlug).mockResolvedValueOnce({ ...detail, content_markdown: '![图片](/example.png)' })
    height = 200
    await openArticle()
    expect(wrapper.find('.detail__toc-list').exists()).toBe(false)
    expect(await progress()).toBe(100)
    top = -420
    height = 1720
    await wrapper.get('[aria-label="放大字号"]').trigger('click')
    expect(await progress()).toBe(50)
    height = 2720
    await wrapper.get('.detail__content img').trigger('load')
    expect(await progress()).toBe(25)
    vi.stubGlobal('innerHeight', 300)
    expect(await progress('resize')).toBe(20)
    height = 1220
    notifyResize()
    expect(await progress()).toBe(50)
  })

  it('直达中文锚点等正文就绪再定位，目录切换保留查询与返回条件', async () => {
    let resolve!: (data: typeof detail) => void
    vi.mocked(getPostBySlug).mockReturnValueOnce(new Promise(done => { resolve = done }))
    vi.stubGlobal('matchMedia', () => ({ matches: true }))
    const back = '/posts?tag=vue&page=2'
    const router = await openArticle('/posts/demo?ref=feed#' + encodeURIComponent('第二节'), back)
    expect(wrapper.find('.detail__content').exists()).toBe(false)
    expect(window.scrollTo).toHaveBeenCalledTimes(1)
    resolve(detail)
    await flushPromises()
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 640, behavior: 'instant' })
    expect(document.activeElement?.textContent).toBe('第二节')
    expect(wrapper.get('.detail__category').text()).toBe('未分类')
    vi.stubGlobal('matchMedia', () => ({ matches: false }))
    await wrapper.get('.detail__toc-item').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/posts/demo?ref=feed#start')
    expect(window.scrollTo).toHaveBeenLastCalledWith({ top: 240, behavior: 'smooth' })
    await wrapper.findAll('.detail__toc-item')[1].trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/posts/demo?ref=feed#' + encodeURIComponent('第二节'))
    expect(wrapper.findAll('.detail__back').map(link => link.attributes('href'))).toEqual([back, back])
    expect(getPostBySlug).toHaveBeenCalledTimes(1)
  })

  it('切换文章停止旧观察和待执行测量，拒绝非文章列表的返回地址', async () => {
    const router = await openArticle('/posts/demo', '//outside.test/posts?tag=vue')
    expect(wrapper.get('.detail__back').attributes('href')).toBe('/posts')
    let resolve!: (data: typeof detail) => void
    vi.mocked(getPostBySlug).mockReturnValueOnce(new Promise(done => { resolve = done }))
    window.dispatchEvent(new Event('scroll'))
    await router.push('/posts/next')
    await nextTick()
    expect(disconnect).toHaveBeenCalledOnce()
    window.dispatchEvent(new Event('scroll'))
    expect(vi.getTimerCount()).toBe(0)
    await router.push('/posts/latest')
    await flushPromises()
    resolve({ ...detail, title: '过期响应' })
    await flushPromises()
    expect(wrapper.get('.detail__title').text()).toBe(detail.title)
  })
})
