import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount, enableAutoUnmount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { http } from '@/api/http'
import { metricHeaders, trackPage } from '@/api/analytics'
import { useAuthStore } from '@/stores/auth'
import StatsView from '@/views/StatsView.vue'
vi.mock('@/api/blog', () => ({ getStats: async () => ({ posts: 10, total_views: 126, total_words: 17671, comments: 3 }) }))
vi.mock('@/api/http', () => ({ http: { get: vi.fn(), post: vi.fn() } }))
enableAutoUnmount(afterEach)
beforeEach(() => {
  vi.resetAllMocks()
  localStorage.clear()
  sessionStorage.clear()
  setActivePinia(createPinia())
  vi.stubGlobal('location', { hostname: 'blog.example' })
  vi.stubGlobal('navigator', { userAgent: 'Mozilla/5.0 Chrome/120', webdriver: false })
})
afterEach(() => { vi.unstubAllGlobals() })
it('公开浏览复用匿名标识，管理、自动化和预览不报送', async () => {
  await trackPage('/tags')
  expect(http.post).toHaveBeenCalledOnce()
  const first = metricHeaders()['X-Blog-Visitor']
  expect(first).toMatch(/^[a-f0-9]{32}$/)
  expect(vi.mocked(http.post).mock.calls[0][2]?.headers?.['X-Blog-Visitor']).toBe(first)
  await trackPage('/stats')
  sessionStorage.setItem('blog-qa', '1')
  await trackPage('/')
  sessionStorage.removeItem('blog-qa')
  useAuthStore().$patch({ user: { role: 'super_admin' } })
  await trackPage('/')
  expect(metricHeaders()).toEqual({})
  useAuthStore().$patch({ user: null })
  vi.stubGlobal('navigator', { webdriver: true })
  await trackPage('/')
  expect(http.post).toHaveBeenCalledOnce()
})
const view = () => mount(StatsView, { global: { stubs: { RouterLink: true } } })
function response(days: number, count: number | null) {
  const stamp = count === null ? null : '2026-12-17T09:15:00+08:00'
  return { data: { timezone: 'Asia/Shanghai', first_seen: stamp, last_seen: stamp, legacy_views: 505, unique_visitors: count, total_views: count ?? 0,
    trend: Array.from({ length: days }, (_, i) => ({ date: `day-${i}`, count: i === days - 1 ? count : null })),
    top_pages: [], referrers: [], browsers: [], devices: [] } }
}
it('历史访客未知、加载错误和有效记录分开展示', async () => {
  vi.mocked(http.get).mockResolvedValueOnce(response(30, null)).mockRejectedValueOnce(new Error()).mockResolvedValueOnce(response(7, 3))
  const wrapper = view()
  await flushPromises()
  expect(wrapper.text()).toContain('505 条旧记录')
  expect(wrapper.text()).toContain('新口径暂无有效上报')
  expect(wrapper.find('.stats-page__trend-summary').exists()).toBe(false)
  await wrapper.get('.stats-page__range-btn').trigger('click')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('加载失败')
  await wrapper.get('[role=alert] button').trigger('click')
  await flushPromises()
  expect(wrapper.findAll('.stats-page__trend-bar')).toHaveLength(7)
  expect(wrapper.findAll('.stats-page__summary-value').map(n => n.text())).toEqual(['3','3','3.0','3'])
})
it('快速切换区间时旧请求不覆盖新结果', async () => {
  let finish!: (v: ReturnType<typeof response>) => void
  vi.mocked(http.get).mockReturnValueOnce(new Promise(resolve => { finish = resolve })).mockResolvedValueOnce(response(90, 2))
  const wrapper = view()
  await flushPromises()
  await wrapper.findAll('.stats-page__range-btn')[2].trigger('click')
  await flushPromises()
  finish(response(30, 1))
  await flushPromises()
  expect(wrapper.findAll('.stats-page__trend-bar')).toHaveLength(90)
})
