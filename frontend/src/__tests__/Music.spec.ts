import { afterEach, expect, it, vi } from 'vitest'
import { enableAutoUnmount, flushPromises, mount } from '@vue/test-utils'
import { getMusicTracks } from '@/api/admin'
import MusicWidget from '@/components/sidebar/MusicWidget.vue'

vi.mock('@/api/admin', () => ({ getMusicTracks: vi.fn() }))
enableAutoUnmount(afterEach)
afterEach(() => vi.restoreAllMocks())

it('只在展开后拉取歌单，切歌不等 canplay，播放失败可重试，空闲不显示浮球', async () => {
  vi.mocked(getMusicTracks).mockResolvedValue([
    { id: 1, filename: 'A', url: '/a.mp3' }, { id: 2, filename: 'B', url: '/b.mp3' },
  ])
  vi.spyOn(HTMLMediaElement.prototype, 'pause').mockImplementation(() => {})
  const play = vi.spyOn(HTMLMediaElement.prototype, 'play').mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined)
  const wrapper = mount(MusicWidget)
  expect(getMusicTracks).not.toHaveBeenCalled()
  expect(wrapper.find('.music-widget__fab-group').exists()).toBe(false)
  wrapper.vm.expand()
  await flushPromises()
  expect(getMusicTracks).toHaveBeenCalledOnce()
  expect(wrapper.get('audio').attributes('preload')).toBe('metadata')
  await wrapper.findAll('.music-widget__track')[1].trigger('click')
  await flushPromises()
  expect(wrapper.get('audio').attributes('src')).toBe('/b.mp3')
  expect(play).toHaveBeenCalledOnce()
  expect(wrapper.get('[role=alert]').text()).toContain('重试')
  await wrapper.get('.music-widget__btn--play').trigger('click')
  await wrapper.get('audio').trigger('playing')
  expect(play).toHaveBeenCalledTimes(2)
  await wrapper.get('.music-widget__close').trigger('click')
  expect(wrapper.find('.music-widget__fab-group').exists()).toBe(true)
  await wrapper.get('audio').trigger('pause')
  expect(wrapper.find('.music-widget__fab-group').exists()).toBe(false)
})
