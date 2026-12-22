interface SeoParams {
  title?: string
  description?: string
  image?: string
  url?: string
  type?: string
}

const SITE_NAME = '赤夜冥岚的编程小屋'
const DEFAULT_DESCRIPTION = '赤夜冥岚的编程小屋 — AI Agent 全栈开发工程师的个人博客，记录智能体开发、前后端工程与技术复盘。'
const DEFAULT_IMAGE = '/images/about-avatar.png'

function setMeta(attr: string, key: string, content: string) {
  let el = document.querySelector(`meta[${attr}="${key}"]`)
  if (!el) {
    el = document.createElement('meta')
    el.setAttribute(attr, key)
    document.head.appendChild(el)
  }
  el.setAttribute('content', content)
}

export function useSeo(params: SeoParams = {}) {
  const baseUrl = window.location.origin

  const title = params.title ? `${params.title} — ${SITE_NAME}` : SITE_NAME
  const description = params.description || DEFAULT_DESCRIPTION
  let image = baseUrl + DEFAULT_IMAGE
  if (params.image) {
    try {
      const cover = new URL(params.image, baseUrl)
      if (cover.protocol === 'https:' || cover.protocol === 'http:') image = cover.href
    } catch {
      // 编辑时填错封面地址不应中断正文和上下篇加载。
    }
  }
  const url = params.url || `${baseUrl}${window.location.pathname}`
  const type = params.type || 'website'

  document.title = title

  setMeta('name', 'description', description)

  setMeta('property', 'og:title', title)
  setMeta('property', 'og:description', description)
  setMeta('property', 'og:image', image)
  setMeta('property', 'og:url', url)
  setMeta('property', 'og:type', type)
  setMeta('property', 'og:site_name', SITE_NAME)

  setMeta('name', 'twitter:card', 'summary_large_image')
  setMeta('name', 'twitter:title', title)
  setMeta('name', 'twitter:description', description)
  setMeta('name', 'twitter:image', image)
}
