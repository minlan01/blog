/**
 * 轻量 Markdown 渲染（AI 对话气泡专用）
 * 只支持大模型常输出的子集：围栏代码块、行内代码、粗体、链接、无序列表、段落换行。
 * 全部先转义再拼标签，避免 XSS；不引入第三方依赖。
 */

const ESC: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
}

function escapeHtml(s: string): string {
  return s.replace(/[&<>"']/g, (c) => ESC[c] ?? c)
}

function inline(raw: string): string {
  let s = escapeHtml(raw)
  // 行内代码
  s = s.replace(/`([^`\n]+)`/g, '<code class="md-inline-code">$1</code>')
  // 粗体
  s = s.replace(/\*\*([^*\n]+)\*\*/g, '<strong>$1</strong>')
  // 链接（只放行 http/https/站内相对路径，且不允许 javascript:）
  s = s.replace(/\[([^\]\n]+)\]\((https?:\/\/[^\s)]+|\/[^\s)]*)\)/g, (_m, text: string, href: string) => {
    return '<a class="md-link" href="' + href + '" target="_blank" rel="noopener noreferrer">' + text + '</a>'
  })
  return s
}

function renderParagraph(text: string): string {
  const lines = text.split('\n')
  const out: string[] = []
  let listBuf: string[] = []

  const flushList = () => {
    if (!listBuf.length) return
    out.push('<ul class="md-ul">' + listBuf.map((li) => '<li>' + inline(li) + '</li>').join('') + '</ul>')
    listBuf = []
  }

  for (const line of lines) {
    const trimmed = line.trim()
    if (/^[-*+]\s+/.test(trimmed)) {
      listBuf.push(trimmed.replace(/^[-*+]\s+/, ''))
      continue
    }
    flushList()
    if (!trimmed) continue
    if (/^#{1,6}\s+/.test(trimmed)) {
      out.push('<p class="md-h">' + inline(trimmed.replace(/^#{1,6}\s+/, '')) + '</p>')
      continue
    }
    if (/^>\s?/.test(trimmed)) {
      out.push('<blockquote class="md-quote">' + inline(trimmed.replace(/^>\s?/, '')) + '</blockquote>')
      continue
    }
    out.push('<p class="md-p">' + inline(trimmed) + '</p>')
  }
  flushList()
  return out.join('')
}

export function renderMdLite(source: string): string {
  if (!source) return ''
  const src = source.replace(/\r\n/g, '\n')
  const parts: string[] = []
  const fence = /^```([\w+-]*)[ \t]*$/gm
  let lastIndex = 0
  let match: RegExpExecArray | null

  while ((match = fence.exec(src))) {
    const start = match.index
    const lang = match[1] || ''
    const bodyStart = start + match[0].length + 1
    const rest = src.slice(bodyStart)
    const closeIdx = rest.search(/^```[ \t]*$/m)
    if (closeIdx === -1) break
    // 段落部分
    if (start > lastIndex) parts.push(renderParagraph(src.slice(lastIndex, start)))
    const code = rest.slice(0, closeIdx).replace(/\n$/, '')
    const langLabel = lang.trim() || 'code'
    parts.push(
      '<div class="md-code">' +
        '<div class="md-code__bar"><span class="md-code__lang">' + escapeHtml(langLabel) + '</span>' +
        '<button class="md-code__copy" type="button">复制</button></div>' +
        '<pre class="md-code__pre"><code>' + escapeHtml(code) + '</code></pre>' +
      '</div>'
    )
    lastIndex = bodyStart + closeIdx + rest.slice(closeIdx).indexOf('\n') + 1
    if (lastIndex <= 0) lastIndex = src.length
    fence.lastIndex = lastIndex
  }

  if (lastIndex < src.length) parts.push(renderParagraph(src.slice(lastIndex)))
  return parts.join('')
}
