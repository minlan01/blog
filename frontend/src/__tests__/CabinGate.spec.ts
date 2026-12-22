import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { mount, RouterLinkStub } from '@vue/test-utils'
import CabinGate from '@/views/CabinGate.vue'

const KEY = 'cabin-gate'
let replace: ReturnType<typeof vi.spyOn>

function visit() {
  return mount(CabinGate, { global: { stubs: { RouterLink: RouterLinkStub } } })
}

beforeEach(() => {
  sessionStorage.clear()
  replace = vi.spyOn(window.location, 'replace').mockImplementation(() => {})
})
afterEach(() => vi.restoreAllMocks())

it('落到首页就整页跳到根路径的小屋，并记下时间戳', () => {
  const wrapper = visit()
  expect(replace).toHaveBeenCalledOnce()
  expect(replace).toHaveBeenCalledWith('/')
  expect(Number(sessionStorage.getItem(KEY))).toBeGreaterThan(Date.now() - 5000)
  expect(wrapper.find('a[href="/"]').exists()).toBe(false)
})

it('4 秒内被送回来第二次就不再跳转，改为给出入口链接', () => {
  sessionStorage.setItem(KEY, String(Date.now()))
  const wrapper = visit()
  expect(replace).not.toHaveBeenCalled()
  expect(wrapper.get('a[href="/"]').text()).toBe('进入小屋')
  expect(wrapper.findComponent(RouterLinkStub).props('to')).toBe('/posts')
})
