import MarkdownIt, { type Token } from 'markdown-it'
import footnote from 'markdown-it-footnote'
import hljs from 'highlight.js/lib/core'

// 按需注册常用语言（控制包体积）
import python from 'highlight.js/lib/languages/python'
import javascript from 'highlight.js/lib/languages/javascript'
import typescript from 'highlight.js/lib/languages/typescript'
import css from 'highlight.js/lib/languages/css'
import bash from 'highlight.js/lib/languages/bash'
import json from 'highlight.js/lib/languages/json'
import xml from 'highlight.js/lib/languages/xml'
import sql from 'highlight.js/lib/languages/sql'

hljs.registerLanguage('python', python)
hljs.registerLanguage('javascript', javascript)
hljs.registerLanguage('typescript', typescript)
hljs.registerLanguage('css', css)
hljs.registerLanguage('bash', bash)
hljs.registerLanguage('shell', bash)
hljs.registerLanguage('json', json)
hljs.registerLanguage('html', xml)
hljs.registerLanguage('xml', xml)
hljs.registerLanguage('sql', sql)

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/\"/g, '&quot;')
    .replace(/'/g, '&#39;')
}

const slugify = (s: string) =>
  encodeURIComponent(String(s).trim().toLowerCase().replace(/\s+/g, '-'))

const md = new MarkdownIt({
  html: false,
  linkify: true,
  typographer: true,
  highlight(str: string, lang: string) {
    if (lang && hljs.getLanguage(lang)) {
      try {
        const result = hljs.highlight(str, { language: lang, ignoreIllegals: true })
        return `<pre class="hljs-pre"><code class="hljs language-${lang}">${result.value}</code></pre>`
      } catch {
        // 降级到普通代码块渲染
      }
    }

    return `<pre class="hljs-pre"><code class="hljs">${escapeHtml(str)}</code></pre>`
  },
})

// Footnotes support: enables [^1] and [^1]: footnote text syntax
md.use(footnote)

const defaultLinkOpen = md.renderer.rules.link_open || function (tokens: any, idx: number, options: any, env: any, self: any) {
  return self.renderToken(tokens, idx, options)
}

md.renderer.rules.link_open = function (tokens: any, idx: number, options: any, env: any, self: any) {
  const href = tokens[idx].attrGet('href')
  if (href && (href.toLowerCase().startsWith('javascript:') || href.toLowerCase().startsWith('data:'))) {
    tokens[idx].attrSet('href', '#')
    tokens[idx].attrSet('rel', 'nofollow noopener')
  } else if (href && /^https?:\/\//i.test(href)) {
    tokens[idx].attrSet('rel', 'noopener noreferrer')
    tokens[idx].attrSet('target', '_blank')
  }
  return defaultLinkOpen(tokens, idx, options, env, self)
}

// 先保留本文所有原始锚点，避免重名标题占用后文已有的 “-2” 等链接。
function assignHeadingIds({ tokens }: { tokens: Token[] }) {
  const groups = new Map<string, Token[]>()
  for (const [index, token] of tokens.entries()) {
    if (token.type !== 'heading_open' || !/^h[234]$/.test(token.tag)) continue
    const content = tokens[index + 1]?.content
    if (!content) continue
    const id = slugify(content)
    const group = groups.get(id)
    if (group) group.push(token)
    else groups.set(id, [token])
  }

  for (const [id, headings] of groups) {
    headings[0].attrSet('id', id)
    let suffix = 2
    for (let i = 1; i < headings.length; i++) {
      while (groups.has(`${id}-${suffix}`)) suffix++
      headings[i].attrSet('id', `${id}-${suffix}`)
      suffix++
    }
  }
}
md.use((parser: any) => parser.core.ruler.push('heading_ids', assignHeadingIds))

// 为图片添加 lazy loading，减少首屏加载
const defaultImage = md.renderer.rules.image || function (tokens: any, idx: number, options: any, env: any, self: any) {
  return self.renderToken(tokens, idx, options)
}
md.renderer.rules.image = function (tokens: any, idx: number, options: any, env: any, self: any) {
  const token = tokens[idx]
  token.attrSet('loading', 'lazy')
  token.attrSet('decoding', 'async')
  return defaultImage(tokens, idx, options, env, self)
}

export function renderMarkdown(source: string): string {
  return md.render(source)
}
