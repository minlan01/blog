import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { isCabinPage } from '@/router/cabinPages'
import router from '@/router'

vi.mock('@/layouts/DefaultLayout.vue', () => ({ default: {} }))
vi.mock('@/views/AboutView.vue', () => ({ default: {} }))

const KEY = 'cabin-page-handoff'
let assign: ReturnType<typeof vi.spyOn>

beforeEach(() => {
  setActivePinia(createPinia())
  sessionStorage.clear()
  assign = vi.spyOn(window.location, 'assign').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

it('五个内页的地址交给小屋，其余仍由 SPA 承担', () => {
  for (const p of ['/posts', '/posts/', '/posts/abc', '/posts/abc#heading', '/posts?tag=web', '/about', '/link', '/message-board', '/Posts/Abc']) {
    expect(isCabinPage(p), p).toBe(true)
  }
  for (const p of ['/', '', '/posts/abc/extra', '/search', '/tags', '/login', '/links', '/about-me', '/category/web', '/archive']) {
    expect(isCabinPage(p), p).toBe(false)
  }
})

it('SPA 里去这五类地址时整页交接，本次导航不落地', async () => {
  await router.push('/about')
  expect(assign).toHaveBeenCalledOnce()
  expect(assign).toHaveBeenCalledWith('/about')
  expect(router.currentRoute.value.name).not.toBe('about')
})

it('交接后 4 秒内又被送回 SPA 就不再跳，交给原有视图，避免来回刷新', async () => {
  sessionStorage.setItem(KEY, String(Date.now()))
  await router.push('/about')
  expect(assign).not.toHaveBeenCalled()
  expect(router.currentRoute.value.name).toBe('about')
})
