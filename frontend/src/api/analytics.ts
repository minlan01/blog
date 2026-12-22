import { http } from './http'
import { useAuthStore } from '@/stores/auth'

const STORAGE = 'blog-visitor-v2'
const LIFETIME = 90 * 86400000
let ephemeral: string | undefined
let validUntil = 0

function browserId() {
  const now = Date.now()
  try {
    const [id, expires] = (localStorage.getItem(STORAGE) || '').split(':')
    if (/^[a-f0-9]{32}$/.test(id) && Number(expires) > now) return id
  } catch { /* Storage blocked: use only this document. */ }
  if (ephemeral && validUntil > now) return ephemeral
  validUntil = now + LIFETIME
  if (!globalThis.crypto?.getRandomValues) return
  const bytes = crypto.getRandomValues(new Uint8Array(16))
  ephemeral = Array.from(bytes, n => n.toString(16).padStart(2, '0')).join('')
  try { localStorage.setItem(STORAGE, `${ephemeral}:${validUntil}`) } catch { /* ephemeral */ }
  return ephemeral
}

export function metricHeaders(): Record<string, string> {
  if (navigator.webdriver || /headless|bot|crawler|spider|lighthouse/i.test(navigator.userAgent)) return {}
  if (['localhost', '127.0.0.1', '[::1]'].includes(location.hostname)) return {}
  try { if (sessionStorage.getItem('blog-qa') === '1') return {} } catch { return {} }
  const auth = useAuthStore()
  if (auth.isAdmin || (auth.isLoggedIn && !auth.user)) return {}
  const id = browserId()
  return id ? { 'X-Blog-Visitor': id } : {}
}

export async function trackPage(path: string) {
  if (!/^\/(?:posts(?:\/[^/]+)?|category\/[^/]+|about|link|archive|tags|message-board|search)?$/.test(path) || path.length > 500) return
  const auth = useAuthStore()
  await auth.ready
  const headers = metricHeaders()
  if (!headers['X-Blog-Visitor']) return
  try {
    const referrer = document.referrer ? new URL(document.referrer).origin.slice(0, 500) : ''
    await http.post('/track', { path, referrer }, { headers, timeout: 5000 })
  } catch {
    console.warn('[analytics] 页面上报未完成')
  }
}
