import { computed, ref, shallowRef, watch } from 'vue'

// 与吸顶导航（64px）之间留出一行间距，定位和进度使用相同的阅读起点。
const READING_TOP = 80

export function useReadingProgress() {
  const articleBody = ref<HTMLElement | null>(null)
  const readProgress = ref(0)
  const activeHeading = ref('')
  const sections = shallowRef<HTMLElement[]>([])
  const headings = computed(() => sections.value.map(el => ({
    id: el.id,
    text: el.textContent || '',
    level: el.tagName === 'H3' ? 3 : 2,
  })))

  let frame: number | undefined
  function scheduleMeasure() {
    if (frame !== undefined || !articleBody.value) return
    frame = requestAnimationFrame(measure)
  }

  function measure() {
    frame = undefined
    if (!articleBody.value) return
    const { top, height, bottom } = articleBody.value.getBoundingClientRect()
    const distance = height - (window.innerHeight - READING_TOP)
    // 短文无可滚动区间；正文末行进入视口即读完，不计入评论等附加内容。
    if (height <= 0) readProgress.value = 0
    else if (bottom <= window.innerHeight + 1) readProgress.value = 100
    else readProgress.value = distance > 0 ? Math.max(0, (READING_TOP - top) / distance * 100) : 0

    // 按文档顺序二分查找，长目录无需每帧测量所有标题。
    const items = sections.value
    let start = 0
    let end = items.length
    while (start < end) {
      const mid = Math.floor((start + end) / 2)
      if (items[mid].getBoundingClientRect().top <= READING_TOP + 1) start = mid + 1
      else end = mid
    }
    activeHeading.value = items[Math.max(0, start - 1)]?.id || ''
  }

  watch(articleBody, (body, _, onCleanup) => {
    readProgress.value = 0
    activeHeading.value = ''
    sections.value = body ? Array.from(body.querySelectorAll<HTMLElement>('h2[id], h3[id]')) : []
    if (!body) return

    const observer = typeof ResizeObserver === 'undefined' ? null : new ResizeObserver(scheduleMeasure)
    observer?.observe(body)
    body.addEventListener('load', scheduleMeasure, true)
    window.addEventListener('scroll', scheduleMeasure, { passive: true })
    window.addEventListener('resize', scheduleMeasure)
    scheduleMeasure()
    onCleanup(() => {
      observer?.disconnect()
      body.removeEventListener('load', scheduleMeasure, true)
      window.removeEventListener('scroll', scheduleMeasure)
      window.removeEventListener('resize', scheduleMeasure)
      if (frame !== undefined) cancelAnimationFrame(frame)
      frame = undefined
    })
  }, { flush: 'post' })

  function scrollToHash(hash: string) {
    if (!articleBody.value || !hash) return
    // Vue Router 已解码 hash，而 Markdown 渲染器把中文等字符编码后用作 id。
    const id = hash.slice(1)
    const encoded = encodeURIComponent(id)
    const targets = articleBody.value.querySelectorAll<HTMLElement>('[id]')
    const target = Array.from(targets).find(el => el.id === encoded || el.id === id)
    if (!target) return
    if (target.tabIndex < 0) target.tabIndex = -1
    target.focus({ preventScroll: true })
    window.scrollTo({
      top: Math.max(0, target.getBoundingClientRect().top + window.scrollY - READING_TOP),
      behavior: window.matchMedia('(prefers-reduced-motion: reduce)').matches ? 'instant' : 'smooth',
    })
  }

  return { articleBody, readProgress, activeHeading, headings, scheduleMeasure, scrollToHash }
}
