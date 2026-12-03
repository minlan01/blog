<template>
  <!-- Lucian UX/UI Prompt #343 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#343 -->
  <div class="ux u343" :class="{ show: shown, fly: flying }">
    <button class="u343-up" type="button" aria-label="回到顶部" title="回到顶部" @click="backToTop">
      <svg viewBox="0 0 52 52" aria-hidden="true">
        <circle ref="ringEl" class="u343-ring" cx="26" cy="26" r="24" />
        <path class="u343-ar" d="M26 34V18M19 25l7-7 7 7" />
        <g class="u343-rk">
          <path class="f" d="M23 33h6l-3 7z" />
          <path class="b" d="M26 13c4 3 5 9 4 16h-8c-1-7 0-13 4-16z" />
          <circle class="w" cx="26" cy="22" r="2.2" />
          <path class="b" d="M22 26l-3 6h4zM30 26l3 6h-4z" />
        </g>
      </svg>
    </button>
  </div>
</template>

<script setup lang="ts">
// Lucian UX/UI Prompt #343 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#343
import { onBeforeUnmount, onMounted, ref } from 'vue'

const C = 2 * Math.PI * 24
const SHOW_AFTER = 320

const shown = ref(false)
const flying = ref(false)
const ringEl = ref<SVGCircleElement | null>(null)

const rm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches
let scrollRaf = 0
let flyTimer: number | undefined

function draw() {
  scrollRaf = 0
  const doc = document.documentElement
  const max = doc.scrollHeight - window.innerHeight
  const p = max > 0 ? Math.min(1, Math.max(0, window.scrollY / max)) : 0
  if (ringEl.value) ringEl.value.style.strokeDashoffset = (C * (1 - p)).toFixed(1)
  if (!flying.value) shown.value = window.scrollY > SHOW_AFTER
}

function onScroll() {
  if (!scrollRaf) scrollRaf = requestAnimationFrame(draw)
}

function backToTop() {
  if (flying.value) return
  flying.value = true
  const from = window.scrollY
  const t0 = performance.now()
  const D = rm ? 1 : 900
  const rocketEl = document.querySelector('.u343-rk')
  if (!rm && rocketEl && 'animate' in rocketEl) {
    rocketEl.animate(
      [
        { transform: 'none' },
        { transform: 'translateY(4px)', offset: 0.15 },
        { transform: 'translateY(-260px)' },
      ],
      { duration: 900, easing: 'cubic-bezier(.6,0,.8,.4)' },
    )
  }
  const step = (now: number) => {
    const k = Math.min(1, Math.max(0, (now - t0) / D))
    const e = k < 0.5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2
    window.scrollTo(0, from * (1 - e))
    if (k < 1) {
      requestAnimationFrame(step)
      return
    }
    flyTimer = window.setTimeout(() => {
      flying.value = false
      draw()
    }, 200)
  }
  step(t0)
}

onMounted(() => {
  if (ringEl.value) {
    ringEl.value.style.strokeDasharray = C.toFixed(1)
    ringEl.value.style.strokeDashoffset = C.toFixed(1)
  }
  window.addEventListener('scroll', onScroll, { passive: true })
  window.addEventListener('resize', onScroll, { passive: true })
  draw()
})

onBeforeUnmount(() => {
  window.removeEventListener('scroll', onScroll)
  window.removeEventListener('resize', onScroll)
  if (scrollRaf) cancelAnimationFrame(scrollRaf)
  if (flyTimer) clearTimeout(flyTimer)
})
</script>

<style scoped>
.u343 {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 60;
  width: 52px;
  height: 52px;
}

.u343-up {
  position: absolute;
  inset: 0;
  width: 52px;
  height: 52px;
  border: 0;
  padding: 0;
  border-radius: 50%;
  background: var(--ux-ink);
  color: var(--ux-page);
  box-shadow: 0 0 0 1px var(--ux-line), 0 12px 24px -10px var(--ux-shadow-strong);
  opacity: 0;
  transform: translateY(20px) scale(0.6);
  pointer-events: none;
  transition: opacity 0.3s, transform 0.5s var(--ux-spring), background-color 0.3s;
}

.u343.show .u343-up { opacity: 1; transform: none; pointer-events: auto; }
.u343-up:hover { background: var(--ux-accent); color: var(--ux-accent-ink); }

.u343-up svg { position: absolute; inset: 0; width: 100%; height: 100%; overflow: visible; }

.u343-ring {
  fill: none;
  stroke: var(--ux-accent);
  stroke-width: 3;
  stroke-linecap: round;
  transform: rotate(-90deg);
  transform-origin: 26px 26px;
}

.u343-ar {
  fill: none;
  stroke: currentColor;
  stroke-width: 2.4;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: opacity 0.2s;
}

.u343-rk { opacity: 0; }
.u343-rk .b { fill: currentColor; }
.u343-rk .w { fill: var(--ux-accent); }
.u343-rk .f { fill: #ff922b; transform-box: fill-box; transform-origin: 50% 0; }

.u343.fly .u343-ar { opacity: 0; }
.u343.fly .u343-rk { opacity: 1; }
.u343.fly .u343-rk .f { animation: u343-fl 0.12s linear infinite alternate; }

@keyframes u343-fl { to { transform: scaleY(1.6); } }

@media (max-width: 640px) {
  .u343 { right: 16px; bottom: 16px; }
}
</style>
