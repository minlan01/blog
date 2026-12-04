import { onUnmounted, ref, watch, type Ref } from 'vue'

export type SaveStatus = 'idle' | 'saving' | 'saved' | 'error'

interface AutoSaveData {
  title?: string
  content_markdown?: string
  summary?: string
  [key: string]: any
}

interface AutoSaveOptions {
  /** 内容变化后多久写入本地草稿 */
  debounceMs?: number
  /** 无改动时的兜底定时保存间隔 */
  intervalMs?: number
  /** 草稿最长保留时间，超时不再提示恢复 */
  maxAgeMs?: number
}

const DEFAULTS: Required<AutoSaveOptions> = {
  debounceMs: 2000,
  intervalMs: 30000,
  maxAgeMs: 24 * 3600 * 1000,
}

/**
 * 编辑器本地草稿自动保存。
 *
 * - 内容变化后 debounceMs 写入 localStorage，并对外暴露 saveStatus / lastSavedAt 供状态条展示
 * - dirty 表示「与上次发布/加载的基线不同」，供离开拦截使用（本地草稿不算已发布）
 * - 草稿带 __savedAt，超过 maxAgeMs 视为过期
 */
export function useAutoSave(key: string, form: Ref<AutoSaveData>, options: AutoSaveOptions = {}) {
  const opts = { ...DEFAULTS, ...options }
  const storageKey = `draft:${key}`

  const saveStatus = ref<SaveStatus>('idle')
  const lastSavedAt = ref<number | null>(null)
  const dirty = ref(false)

  let baseline = JSON.stringify(form.value)
  let debounceTimer: ReturnType<typeof setTimeout> | null = null
  let intervalTimer: ReturnType<typeof setInterval> | null = null

  function loadDraft(): AutoSaveData | null {
    try {
      const raw = localStorage.getItem(storageKey)
      if (!raw) return null
      const data = JSON.parse(raw)
      if (Date.now() - (data.__savedAt || 0) > opts.maxAgeMs) {
        localStorage.removeItem(storageKey)
        return null
      }
      return data
    } catch {
      return null
    }
  }

  function saveDraft(force = false): boolean {
    if (!force && !dirty.value) return true
    saveStatus.value = 'saving'
    try {
      localStorage.setItem(storageKey, JSON.stringify({ ...form.value, __savedAt: Date.now() }))
      lastSavedAt.value = Date.now()
      saveStatus.value = 'saved'
      return true
    } catch {
      // localStorage 满或被禁用
      saveStatus.value = 'error'
      return false
    }
  }

  function clearDraft() {
    try {
      localStorage.removeItem(storageKey)
    } catch {
      /* ignore */
    }
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = null
  }

  /** 把当前表单设为干净基线（发布成功、或编辑页加载完服务端数据后调用） */
  function markClean() {
    baseline = JSON.stringify(form.value)
    dirty.value = false
    saveStatus.value = 'idle'
    if (debounceTimer) {
      clearTimeout(debounceTimer)
      debounceTimer = null
    }
  }

  function scheduleSave() {
    if (debounceTimer) clearTimeout(debounceTimer)
    debounceTimer = setTimeout(() => {
      debounceTimer = null
      saveDraft()
    }, opts.debounceMs)
  }

  watch(
    () => form.value,
    () => {
      const snapshot = JSON.stringify(form.value)
      const changed = snapshot !== baseline
      if (changed && !dirty.value) dirty.value = true
      if (!changed && dirty.value) dirty.value = false
      if (dirty.value) {
        saveStatus.value = 'saving'
        scheduleSave()
      }
    },
    { deep: true }
  )

  const onVisibilityChange = () => {
    if (document.visibilityState === 'hidden' && dirty.value) saveDraft()
  }

  if (typeof document !== 'undefined') {
    document.addEventListener('visibilitychange', onVisibilityChange)
    intervalTimer = setInterval(() => {
      if (dirty.value) saveDraft()
    }, opts.intervalMs)
  }

  onUnmounted(() => {
    if (dirty.value) saveDraft()
    if (debounceTimer) clearTimeout(debounceTimer)
    if (intervalTimer) clearInterval(intervalTimer)
    if (typeof document !== 'undefined') document.removeEventListener('visibilitychange', onVisibilityChange)
  })

  return {
    loadDraft,
    saveDraft,
    clearDraft,
    markClean,
    dirty,
    saveStatus,
    lastSavedAt,
  }
}
