import { afterEach, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'
import { useAuthStore } from '@/stores/auth'
import router from '@/router'

vi.mock('@/layouts/DefaultLayout.vue', () => ({ default: {} }))
vi.mock('@/views/AdminView.vue', () => ({ default: {} }))
vi.mock('@/views/LoginView.vue', () => ({ default: {} }))
vi.mock('@/views/CabinGate.vue', () => ({ default: {} }))
vi.mock('@/views/CreatePostView.vue', () => ({ default: {} }))

afterEach(() => vi.restoreAllMocks())

it('管理导航等待恢复；切换为普通读者时不复用此前管理员角色', async () => {
  setActivePinia(createPinia())
  vi.spyOn(window, 'scrollTo').mockImplementation(() => {})
  const auth = useAuthStore()
  await router.push('/admin')
  expect(router.currentRoute.value.name).toBe('login')
  expect(router.currentRoute.value.query.redirect).toBe('/admin')
  auth.$patch({ token: 'fixture' })
  const ready = vi.spyOn(auth, 'ensureUser').mockImplementationOnce(async () => {
    auth.$patch({ user: { role: 'super_admin' } })
    return true
  })
  await router.push('/admin')
  expect(ready).toHaveBeenCalledOnce()
  expect(router.currentRoute.value.name).toBe('admin')
  auth.$patch({ user: { role: 'user' } })
  await router.push('/create-post')
  expect(router.currentRoute.value.name).toBe('home')
})
