import { expect, it } from 'vitest'
import { useSeo } from '@/composables/useSeo'

it('分享图支持相对路径和 HTTPS，缺失或无效时不保留上篇封面', () => {
  const image = () => document.querySelector<HTMLMetaElement>('meta[property="og:image"]')?.content
  useSeo({ image: '/a.jpg' })
  expect(image()).toBe(location.origin + '/a.jpg')
  useSeo({ image: 'https://example.org/a.jpg' })
  expect(image()).toBe('https://example.org/a.jpg')
  for (const value of [undefined, 'https://', 'file:///a.jpg']) {
    useSeo({ image: value, title: '测试' })
    expect(image()).toBe(location.origin + '/images/about-avatar.png')
    expect(document.title).toContain('测试')
  }
})
