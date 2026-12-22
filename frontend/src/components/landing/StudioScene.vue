<template>
  <figure ref="device" class="console" aria-label="文章掌机，左右切换主题，按 A 阅读首篇">
    <div class="screen">
      <img src="@/assets/illustrations/studio.svg" alt="" width="192" height="92" />
      <div class="rain" aria-hidden="true" :class="{ paused: paused || offscreen }">
        <span v-for="(line, i) in lines" :key="i" :style="{ animationDelay: `${-i * 3.13}s`, animationDuration: `${8 + i % 6}s` }">{{ line }}</span>
      </div>
      <svg class="sprite" viewBox="0 0 48 44" shape-rendering="crispEdges" aria-hidden="true">
        <path fill="#081c29" d="M12 41h23v1h4v1H8v-1h4zM21 1h6v5h-2v3h8V6h2V4h4v11h3v2h2v10h-3v2h-5v3h3v5h-5v3h-9v-5h-4v5h-9v-3H8v-5h3v-3H6v-2H3V17h2v-2h3V4h4v2h2v3h9V6h-2z"/>
        <path fill="#ff7653" d="M22 2h4v3h-4zM10 7h2v3h-2zM35 8h2v3h-2zM4 19h3v6H4zM40 19h3v6h-3z"/>
        <path fill="#79bfbb" d="M10 11h26v2h3v14h-3v2H11v-2H8V13h2zM13 35h6v3h-6zM27 35h6v3h-6z"/>
        <path fill="#fff5ce" d="M11 10h24v2h2v13h-2v2H11v-2H9V13h2zM10 32h4v4h-4zM33 32h4v4h-4zM16 31h15v4H16z"/>
        <path fill="#122839" d="M14 14h19v2h2v7h-2v2H14v-2h-2v-7h2zM21 31h5v3h-5z"/>
        <path fill="#87ffcc" d="M18 17h3v5h-3zM27 17h3v5h-3zM22 32h3v1h-3z"/>
        <path fill="#ff7041" d="M12 28h23v3H12zM9 27h7v3H9v2H5v2H0v-3h3v-2h6z"/>
        <path fill="#ffbf65" d="M14 28h20v1H14zM3 31h4v1H3zM15 22h2v1h-2zM31 22h2v1h-2z"/>
      </svg>
      <span class="id" aria-hidden="true">MINLAN <b>//</b> 01</span>
      <button class="pause" type="button" @click="paused = !paused" :aria-label="paused ? '继续代码雨' : '暂停代码雨'">
        <svg width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">
          <path v-if="paused" d="M4 2l10 6-10 6z"/><path v-else d="M4 2h3v12H4zm5 0h3v12H9z"/>
        </svg>
      </button>
    </div>
    <figcaption @keydown.left.prevent="emit('step', -1)" @keydown.right.prevent="emit('step', 1)">
      <div class="pad">
        <button type="button" aria-label="上一个阅读主题" @click="emit('step', -1)"><i></i></button>
        <button type="button" aria-label="下一个阅读主题" @click="emit('step', 1)"><i></i></button>
      </div>
      <div class="cartridge" aria-live="polite" aria-atomic="true">
        <span>{{ label }}<template v-if="count !== null"> · {{ count }} 篇</template></span>
        <small>左右切换 · A 阅读</small>
      </div>
      <RouterLink v-if="post" class="action" :to="{ name: 'post-detail', params: { slug: post.slug } }" :aria-label="`阅读：${post.title}`" :title="post.title">A</RouterLink>
      <button v-else class="action" type="button" aria-label="暂无可读文章" disabled>A</button>
    </figcaption>
  </figure>
</template>

<script setup lang="ts">
import { onMounted, onUnmounted, ref } from 'vue'
import type { PostSummary } from '@/types/blog'

defineProps<{ label: string; count: number | null; post?: PostSummary }>()
const emit = defineEmits<{ step: [direction: -1 | 1] }>()
const device = ref<HTMLElement>()
const paused = ref(false)
const offscreen = ref(false)
const code = '01{}agent=>run()10110<>tool.call()//0101async{}λ_01'
const lines = Array.from({ length: 16 }, (_, i) => code.slice(i * 2, i * 2 + 14))
let observer: IntersectionObserver | undefined
onMounted(() => {
  if (typeof IntersectionObserver === 'undefined' || !device.value) return
  observer = new IntersectionObserver(([entry]) => { offscreen.value = !entry.isIntersecting })
  observer.observe(device.value)
})
onUnmounted(() => observer?.disconnect())
</script>

<style scoped>
.console {
  color: #192f36; background: #e6e1cc; border: 3px solid #182c33; border-radius: 24px 24px 42px 24px;
  padding: 3% 3% 0; min-width: 0; width: 100%; margin: 0 0 7px;
  box-shadow: inset 0 3px #fff9e2, inset 0 -4px #b7b9a1, 0 5px #142d32, 0 15px 24px -15px #07171e91;
}
[data-theme="dark"] .console { background: #374858; border-color: #101d25; color: #f4e8c8; box-shadow: inset 0 3px #5b7380, inset 0 -4px #243342, 0 5px #070d14, 0 0 0 1px #4c6271; }
.screen { position: relative; overflow: hidden; border-radius: 12px; border: 8px solid #162932; box-shadow: 0 2px #fff6, 0 -2px #0003; background: #162932; }
.screen img { width: 100%; height: auto; }
.sprite { position: absolute; width: 24%; bottom: 5%; left: 33%; }
.id, .pause { position: absolute; color: #fff3cb; }
.id { left: 4%; top: 6%; font: 700 clamp(11px, 1vw, 14px)/1.4 var(--font-mono); letter-spacing: .09em; text-shadow: 1px 1px #101b2f; }
.id b { color: #ff9965; }
.pause { top: 0; right: 0; display: grid; place-items: center; width: 44px; height: 44px; background: #0d243966; border-bottom-left-radius: 10px; }
.pause:hover { background: #091c31; }
.pause:focus-visible { outline: 2px solid white; outline-offset: -3px; }
.rain { position: absolute; inset: 0; display: flex; justify-content: space-around; pointer-events: none; mask-image: linear-gradient(90deg, black, transparent 41%, transparent 68%, black); }
.rain span { writing-mode: vertical-rl; text-orientation: upright; height: max-content; font: 600 11px/1 var(--font-mono); color: #98ffd9; letter-spacing: 3px; opacity: .6; white-space: nowrap; animation: rain 9s linear infinite; mask-image: linear-gradient(transparent, black); }
.rain.paused span { animation-play-state: paused; }
@keyframes rain { from { transform: translateY(-100%); } to { transform: translateY(260px); } }
figcaption { display: flex; align-items: center; justify-content: space-between; gap: 4px; padding: 16px 5% 20px 2%; }
.cartridge { text-align: center; font-size: .94rem; font-weight: 700; line-height: 1.4; }
small { display: block; font-size: .76rem; font-weight: 500; margin-top: 3px; }
.pad { display: flex; border-radius: 10px; background: #162932; box-shadow: 0 3px #071821, 0 5px #fff5; }
.pad button, .action { display: grid; place-items: center; width: 44px; height: 44px; color: #fffbdb; }
.pad button { background: #344750; border-radius: 8px; box-shadow: inset 0 2px #52656b; }
.pad button + button { border-left: 2px solid #12232c; }
.pad i { border: 7px solid transparent; border-right: 9px solid currentColor; margin-right: 8px; }
.pad button + button i { transform: rotate(180deg); margin: 0 0 0 8px; }
.console .action { color: #fff6e0; width: 49px; height: 49px; background: #c73b22; box-shadow: inset 0 3px #ff8857, 0 4px #75261e, 0 0 0 3px #16293244; font: 800 21px var(--font-mono); border-radius: 50%; }
.pad button:hover, .console .action:hover { filter: brightness(1.12); }
.pad button:active, .console .action:active { transform: translateY(2px); }
.action:disabled { filter: grayscale(1); cursor: default; }
@media (max-width: 480px) {
  figcaption { padding: 10px 3% 15px 0; }
  .screen { border-width: 5px; }
  .cartridge { font-size: .82rem; }
  small { font-size: .72rem; }
  .console .action { width: 44px; height: 44px; }
}
@media (prefers-reduced-motion: reduce) { .rain span { animation: none; opacity: .25; } .pause { display: none; } }
</style>
