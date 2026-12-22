import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter, RouterView } from 'vue-router'
import { getCategories, getPosts, getTagsCloud } from '@/api/blog'
import type { PostSummary } from '@/types/blog'
import PostsView from '@/views/PostsView.vue'
import TagsView from '@/views/TagsView.vue'
import ArchiveView from '@/views/ArchiveView.vue'

vi.mock('@/api/blog', () => ({ getPosts: vi.fn(), getCategories: vi.fn(), getTagsCloud: vi.fn() }))
vi.mock('@/api/http', () => ({ http: {} }))
enableAutoUnmount(afterEach)

const category = { id: 1, name: '笔记', slug: 'notes' }
const tag = { id: 1, name: '前端', slug: 'web' }
function article(id: number, published_at = '2026-01-10T10:00:00'): PostSummary {
  return {
    id, title: `文章 ${id}`, slug: `post-${id}`, published_at, category, tags: [tag],
    summary: '', reading_time: '1 分钟', is_featured: false, view_count: 0, status: 'published',
  }
}

function response(items: PostSummary[], total = items.length, page = 1, per_page = 12) {
  return { items, page, per_page, total, total_pages: Math.ceil(total / per_page) }
}

async function visit(url: string) {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [
      { path: '/posts', name: 'posts', component: PostsView },
      { path: '/posts/:slug', component: {} },
      { path: '/tags', component: TagsView },
      { path: '/archive', component: ArchiveView },
    ],
  })
  await router.push(url)
  const wrapper = mount(RouterView, { global: { plugins: [router] } })
  await flushPromises()
  return { router, wrapper }
}

beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getCategories).mockResolvedValue([category])
  vi.mocked(getPosts).mockImplementation(async ({ page = 1 } = {}) => response([article(page)], 26, page))
})

describe('文章筛选', () => {
  it('按链接向服务端同时传递标签、分类和页码，翻页和回退时保留条件', async () => {
    const { router, wrapper } = await visit('/posts?tag=web&category=notes&page=2')
    expect(getPosts).toHaveBeenCalledWith({ tag: 'web', category: 'notes', page: 2, per_page: 12 })
    expect(wrapper.text()).toContain('标签：前端')
    expect(wrapper.text()).toContain('分类：笔记')
    expect(wrapper.text()).toContain('共 26 篇文章')
    await wrapper.get('.pagination__btn:last-child').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tag: 'web', category: 'notes', page: '3' })
    expect(wrapper.text()).toContain('文章 3')
    router.back()
    await flushPromises()
    expect(wrapper.text()).toContain('文章 2')
    expect(getCategories).toHaveBeenCalledTimes(1)
  })

  it('切换分类重置页码，清除时保留无关参数', async () => {
    const { router, wrapper } = await visit('/posts?tag=web&page=2&from=index')
    await wrapper.get('.posts-page__filter-btn:last-child').trigger('click')
    await flushPromises()
    expect(getPosts).toHaveBeenLastCalledWith({ tag: 'web', category: 'notes', page: 1, per_page: 12 })
    await wrapper.get('.posts-page__reset').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ from: 'index' })
    expect(getPosts).toHaveBeenLastCalledWith({ page: 1, per_page: 12 })
  })

  it('文章失败可重试，无分类且无文章不报错', async () => {
    vi.mocked(getCategories).mockResolvedValue([])
    vi.mocked(getPosts).mockRejectedValueOnce(new Error()).mockResolvedValue(response([]))
    const { wrapper } = await visit('/posts?tag=missing&page=-1')
    expect(wrapper.get('[role=alert]').text()).toContain('文章加载失败')
    await wrapper.get('[role=alert] button').trigger('click')
    await flushPromises()
    expect(getPosts).toHaveBeenLastCalledWith({ tag: 'missing', page: 1, per_page: 12 })
    expect(wrapper.find('[role=alert]').exists()).toBe(false)
    expect(wrapper.text()).toContain('没有找到匹配的文章')
  })

  it('分类失败不阻断文章，过期请求不能覆盖新页', async () => {
    vi.mocked(getCategories).mockRejectedValueOnce(new Error())
    let resolve!: (data: ReturnType<typeof response>) => void
    vi.mocked(getPosts).mockReturnValueOnce(new Promise(done => { resolve = done }))
    const { router, wrapper } = await visit('/posts?tag=old')
    await router.push('/posts?tag=web&page=99')
    await flushPromises()
    expect(router.currentRoute.value.query).toEqual({ tag: 'web', page: '3' })
    resolve(response([article(1)]))
    await flushPromises()
    expect(wrapper.text()).toContain('分类加载失败')
    expect(wrapper.text()).toContain('文章 3')
  })
})

it('标签次数不等于文章数，标签链接保留特殊字符', async () => {
  vi.mocked(getTagsCloud).mockResolvedValue([
    { ...tag, slug: 'c++', post_count: 2 },
    { id: 2, slug: 'js', name: '脚本', post_count: 1 },
  ])
  const { router, wrapper } = await visit('/tags')
  expect(wrapper.get('.tags-page__count').text()).toBe('2 个标签 · 最热「前端」2 篇')
  await wrapper.get('.tags-page__rank-name').trigger('click')
  await flushPromises()
  expect(router.currentRoute.value.query.tag).toBe('c++')
})

it('归档取全分页，月内新文章排在更早的置顶文章之前', async () => {
  const first = Array.from({ length: 50 }, (_, i) => article(i + 1))
  first[0].is_featured = true
  vi.mocked(getPosts)
    .mockResolvedValueOnce(response(first, 51, 1, 50))
    .mockResolvedValueOnce(response([article(51, '2026-01-12T10:00:00')], 51, 2, 50))
  const { wrapper } = await visit('/archive')
  expect(getPosts).toHaveBeenCalledTimes(2)
  expect(getPosts).toHaveBeenLastCalledWith({ page: 2, per_page: 50 })
  expect(wrapper.get('.archive-page__post-title').text()).toBe('文章 51')
  expect(wrapper.text()).toContain('共 51 篇文章')
})

it('归档跨页重复时即使条数正确也不展示不完整的时间轴和计数', async () => {
  const first = Array.from({ length: 50 }, (_, i) => article(i + 1))
  vi.mocked(getPosts)
    .mockResolvedValueOnce(response(first, 51, 1, 50))
    .mockResolvedValueOnce(response([article(50)], 51, 2, 50))
  const { wrapper } = await visit('/archive')
  expect(getPosts).toHaveBeenCalledTimes(2)
  expect(wrapper.text()).toContain('文章加载失败')
  expect(wrapper.find('.archive-page__count').exists()).toBe(false)
  expect(wrapper.find('.archive-page__timeline').exists()).toBe(false)
})

it('归档遇到异常页数停止请求，不把首屏数量当成总数', async () => {
  vi.mocked(getPosts).mockResolvedValue({ ...response([article(1)]), total_pages: Infinity })
  const { wrapper } = await visit('/archive')
  expect(getPosts).toHaveBeenCalledTimes(1)
  expect(wrapper.text()).toContain('文章加载失败')
  expect(wrapper.find('.archive-page__count').exists()).toBe(false)
})
