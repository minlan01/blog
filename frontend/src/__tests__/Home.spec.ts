import { afterEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount, RouterLinkStub } from '@vue/test-utils'
import { createPinia } from 'pinia'
import HomeView from '@/views/HomeView.vue'
import { getPosts } from '@/api/blog'
import { useSiteStore } from '@/stores/site'
import type { PostSummary } from '@/types/blog'

vi.mock('@/api/blog', () => ({ getPosts: vi.fn() }))
enableAutoUnmount(afterEach)

function visit() {
  return mount(HomeView, { global: { plugins: [createPinia()], stubs: { RouterLink: RouterLinkStub } } })
}

const post: PostSummary = { id: 1, title: '模型选型', summary: '测试', slug: 'llm', tags: [],
  published_at: '2026-11-01', reading_time: '3 min', is_featured: true, status: 'published', view_count: 0 }
const page = { page: 1, total: 42, items: [post], per_page: 12, total_pages: 4 }

describe('作者工作台', () => {
  it('首屏显示完整身份，使用接口总数而不是本页长度，检索不发新请求', async () => {
    vi.mocked(getPosts).mockClear().mockResolvedValueOnce(page)
    const wrapper = visit()
    expect(wrapper.get('h1').text()).toBe('赤夜冥岚的编程小屋')
    expect(wrapper.get('.role').text()).toBe('AI Agent 全栈开发工程师')
    await flushPromises()
    expect(wrapper.get('.read').text()).toContain('42')
    await wrapper.findAll('.tasks button')[1].trigger('click')
    expect(wrapper.get('.trace').text()).toContain('命中 1 篇')
    await wrapper.findAll('.tasks button')[2].trigger('click')
    expect(wrapper.find('.lead').exists()).toBe(false)
    await wrapper.get('.reset').trigger('click')
    expect(wrapper.get('.lead h3').text()).toBe(post.title)
    expect(getPosts).toHaveBeenCalledTimes(1)
  })
  it('区分失败和空态，重试后正确显示，支持关闭和恢复动效', async () => {
    vi.mocked(getPosts).mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ ...page, items: [], total: 0, total_pages: 0 })
    const wrapper = visit()
    await flushPromises()
    expect(wrapper.text()).not.toContain('还没有发布文章')
    await wrapper.get('.error-banner__retry').trigger('click')
    await flushPromises()
    expect(wrapper.text()).toContain('还没有发布文章')
    for (const expected of [true, false]) {
      await wrapper.get('.pause').trigger('click')
      expect(wrapper.get('.rain').classes('paused')).toBe(expected)
    }
  })
  it('掌机与主题共用筛选，支持键盘、循环和无命中时禁用阅读', async () => {
    vi.mocked(getPosts).mockResolvedValueOnce(page)
    const wrapper = visit()
    await flushPromises()
    const [prev, next] = wrapper.findAll('.pad button')
    await prev.trigger('click')
    expect(wrapper.get('.cartridge').text()).toContain('管理知识 · 0 篇')
    expect(wrapper.get('.action').attributes('disabled')).toBeDefined()
    await next.trigger('click')
    await next.trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.get('.tasks [aria-pressed=true]').text()).toBe('选 AI 模型')
    const action = wrapper.findAllComponents(RouterLinkStub).find(link => link.classes('action'))
    expect(action?.props('to')).toEqual({ name: 'post-detail', params: { slug: 'llm' } })
    await wrapper.findAll('.tasks button')[2].trigger('click')
    expect(wrapper.get('.cartridge').text()).toContain('复盘事故 · 0 篇')
  })
  it('保留后台自定义的职业信息', async () => {
    vi.mocked(getPosts).mockResolvedValueOnce(page)
    const wrapper = visit()
    const site = useSiteStore()
    site.$patch({ profile: { about_role: '开源开发者' } })
    await flushPromises()
    expect(wrapper.get('.role').text()).toBe('开源开发者')
  })
})
