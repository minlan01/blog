import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { getSiteProfile } from '@/api/blog'
import type { SiteProfile } from '@/types/blog'

export const useSiteStore = defineStore('site', () => {
  const profile = ref<SiteProfile | null>(null)
  const loading = ref(false)
  const error = ref(false)

  // 旧档案沿用最初的职业描述；后台设置新称谓后优先使用新值。
  const role = computed(() => {
    const value = profile.value?.about_role?.trim()
    return !value || value === '菜鸟AI全栈工程师' ? 'AI Agent 全栈开发工程师' : value
  })

  async function loadProfile(force = false) {
    if (profile.value && !force) return
    loading.value = true
    error.value = false
    try {
      profile.value = await getSiteProfile()
    } catch {
      error.value = true
      console.warn('[SiteStore] 站点信息加载失败，后端可能未启动')
    } finally {
      loading.value = false
    }
  }

  return { profile, loading, error, loadProfile, role }
})
