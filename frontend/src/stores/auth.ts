import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { http } from '@/api/http'
import { login as apiLogin, register as apiRegister, getProfile } from '@/api/auth'
import type { User } from '@/types/blog'

export const useAuthStore = defineStore('auth', () => {
  const token = ref<string | null>(null)
  const user = ref<User | null>(null)

  const isLoggedIn = computed(() => !!token.value)
  const isAdmin = computed(() => user.value?.role === 'super_admin')
  const username = computed(() => user.value?.username ?? '')

  async function login(usernameInput: string, password: string, hcaptchaToken?: string) {
    const data = await apiLogin(usernameInput, password, hcaptchaToken)
    token.value = data.access_token
    sessionStorage.setItem('token', data.access_token)
    // refresh_token 现在由后端通过 httpOnly cookie 设置，前端不再持有
    await fetchProfile()
  }

  async function register(payload: {
    username: string
    password: string
    confirm_password: string
    email?: string
    captcha_answer: number
    captcha_token: string
    captcha_ts: number
  }) {
    await apiRegister(payload)
    await login(payload.username, payload.password)
  }

  // 首屏会话恢复是异步的：视图必须 await ready / ensureUser() 再判定角色，
  // 否则刷新 /create-post、/edit-post 时 user 仍为 null，会被误判成无权限而弹回首页。
  let settleReady: () => void = () => {}
  let readySettled = false
  const ready = new Promise<void>((resolve) => {
    settleReady = resolve
  })

  function markReady() {
    if (readySettled) return
    readySettled = true
    settleReady()
  }

  let profileInflight: Promise<void> | null = null

  async function fetchProfile() {
    if (!token.value) {
      markReady()
      return
    }
    if (!profileInflight) {
      profileInflight = (async () => {
        try {
          user.value = await getProfile()
        } catch (e: any) {
          // 只有明确的鉴权失败才清会话；网络抖动不应把用户踢下线
          const status = e?.response?.status
          if (status === 401 || status === 403) clearLocal()
        } finally {
          profileInflight = null
          markReady()
        }
      })()
    }
    await profileInflight
  }

  // 等待会话就绪并尽量拿到用户信息；返回是否已拿到用户
  async function ensureUser(): Promise<boolean> {
    await ready
    if (!token.value) return false
    if (user.value) return true
    await fetchProfile()
    return !!user.value
  }

  function setUser(updated: User) {
    user.value = updated
  }

  // 仅清理前端状态（不调用后端）
  function clearLocal() {
    token.value = null
    user.value = null
    sessionStorage.removeItem('token')
    localStorage.removeItem('user')
  }

  // 完整登出：调用后端清除 cookie + 服务端 token，再清理前端状态
  async function logout() {
    try {
      await http.post('/auth/logout', {}, { withCredentials: true })
    } catch {
      // 后端调用失败也继续清理前端状态
    }
    clearLocal()
  }

  // Auto-restore session from sessionStorage on init
  const stored = sessionStorage.getItem('token')
  if (stored) {
    token.value = stored
    void fetchProfile()
  } else {
    markReady()
  }

  return { token, user, isLoggedIn, isAdmin, username, ready, ensureUser, login, register, logout, fetchProfile, setUser }
})
