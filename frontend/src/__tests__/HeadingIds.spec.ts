import { expect, it } from 'vitest'
import { renderMarkdown } from '@/utils/markdown'

function headingIds(source: string) {
  const body = document.createElement('article')
  body.innerHTML = renderMarkdown(source)
  return Array.from(body.querySelectorAll('h2, h3, h4'), el => el.id)
}

it('同文各级标题共享编号，保留首个锚点的编码，下一篇重新计数', () => {
  const id = encodeURIComponent('中文-api')
  expect(headingIds('## 中文  API\n### 中文 api\n#### 中文-API')).toEqual([id, `${id}-2`, `${id}-3`])
  expect(headingIds('## 中文 API')).toEqual([id])
})

it('重复标题跳过原文中已有的编号，无论编号标题出现在前还是后', () => {
  expect(headingIds('## A-2\n## A\n### A\n## A-3\n## A\n### A-2')).toEqual([
    'a-2', 'a', 'a-4', 'a-3', 'a-5', 'a-2-2',
  ])
})
