<template>
  <!-- Lucian UX/UI Prompt #089 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#089 -->
  <section class="nf">
    <div
      ref="rootEl"
      class="ux u089"
      :class="{ trk, found, fixing, swap }"
      @pointermove="onMove"
      @pointerleave="onLeave"
      @focusout="onFocusOut"
    >
      <div class="u089-url">
        <svg viewBox="0 0 14 14" aria-hidden="true">
          <circle cx="7" cy="7" r="5.6" />
          <path d="M1.6 7h10.8M7 1.4c1.8 1.6 1.8 9.6 0 11.2M7 1.4c-1.8 1.6-1.8 9.6 0 11.2" />
        </svg>
        <span>chiyeblog.cn<b ref="pathEl">{{ typedPath }}</b></span>
      </div>

      <div class="u089-num" role="img" :aria-label="numLabel">
        <span class="u089-d" aria-hidden="true">
          <span class="u089-col" :style="{ '--v': digits[0] }">
            <span v-for="n in 5" :key="'a' + n">{{ n - 1 }}</span>
          </span>
        </span>
        <span class="u089-cp" aria-hidden="true">
          <svg viewBox="0 0 72 72">
            <circle class="u089-ring" cx="36" cy="36" r="30.5" />
            <path class="u089-tk" d="M36 14v3M36 55v3M14 36h3M55 36h3" />
            <g class="u089-wob">
              <g ref="ndEl" class="u089-nd">
                <path d="M36 15.5l5.5 20.5h-11z" fill="#E5484D" />
                <path d="M36 56.5l-5.5-20.5h11z" fill="var(--ux-ink-3)" />
              </g>
            </g>
            <circle class="u089-hub" cx="36" cy="36" r="3.4" />
          </svg>
        </span>
        <span class="u089-d" aria-hidden="true">
          <span class="u089-col" :style="{ '--v': digits[1] }">
            <span v-for="n in 5" :key="'b' + n">{{ n - 1 }}</span>
          </span>
        </span>
      </div>

      <p class="u089-t" aria-live="polite">{{ title }}</p>
      <p class="u089-s">{{ sub }}</p>

      <div class="u089-lab">
        <span>最接近的页面</span>
        <button class="u089-re" type="button" @click="reset">撤销</button>
      </div>

      <ul class="u089-sug">
        <li v-for="(s, i) in suggestions" :key="s.path">
          <button
            class="u089-row"
            :class="{ on: picked === i }"
            type="button"
            :disabled="busy && picked !== i"
            :aria-label="'前往 ' + s.path + ' ' + s.label + '，相似度 ' + Math.round(s.score * 100) + '%'"
            @click="go(i)"
            @focus="aimAt($event)"
          >
            <code>{{ s.path }}</code>
            <small>{{ s.label }}</small>
            <span class="u089-m" aria-hidden="true"><i :style="{ '--m': s.score }"></i></span>
            <svg viewBox="0 0 16 16" aria-hidden="true" v-html="picked === i ? CHECK : ARROW"></svg>
          </button>
        </li>
      </ul>
    </div>

    <RouterLink to="/" class="nf__home">返回首页</RouterLink>
  </section>
</template>

<script setup lang="ts">
// Lucian UX/UI Prompt #089 · MIT License (c) 2026 Seokwoooo · https://lucianlabs.dev/uxui-prompt/#089
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRoute, useRouter } from 'vue-router'

interface Suggestion {
  path: string
  label: string
  score: number
}

const ARROW = '<path d="M3 8h10M9 4l4 4-4 4"/>'
const CHECK = '<path d="M3.2 8.4l3 3L12.8 4.8"/>'
const PAGES: Array<{ path: string; label: string }> = [
  { path: '/', label: '首页' },
  { path: '/posts', label: '文章列表' },
  { path: '/archive', label: '归档' },
  { path: '/tags', label: '标签' },
  { path: '/about', label: '关于' },
  { path: '/message-board', label: '留言板' },
]

const route = useRoute()
const router = useRouter()
const rm = typeof window !== 'undefined' && window.matchMedia('(prefers-reduced-motion: reduce)').matches

const rootEl = ref<HTMLElement | null>(null)
const ndEl = ref<SVGGElement | null>(null)
const pathEl = ref<HTMLElement | null>(null)

const originalPath = route.fullPath || '/missing'
const typedPath = ref(originalPath)
const title = ref('似乎走错路了')
const sub = ref('地址可能有拼写错误，或页面已被移动')
const numLabel = ref('404 错误')
const swap = ref(false)
const trk = ref(false)
const found = ref(false)
const fixing = ref(false)
const busy = ref(false)
const picked = ref(-1)
const digits = ref<[number, number]>([4, 4])

function levenshtein(a: string, b: string): number {
  const m = a.length
  const n = b.length
  if (!m) return n
  if (!n) return m
  let prev = Array.from({ length: n + 1 }, (_, j) => j)
  for (let i = 1; i <= m; i++) {
    const cur = [i]
    for (let j = 1; j <= n; j++) {
      cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1))
    }
    prev = cur
  }
  return prev[n]
}

const suggestions = computed<Suggestion[]>(() => {
  const base = originalPath.split('?')[0].replace(/\/+$/, '') || '/'
  const scored = PAGES.filter((p) => p.path !== base).map((p) => {
    const a = base.toLowerCase().replace(/^\//, '')
    const b = p.path.toLowerCase().replace(/^\//, '')
    const dist = levenshtein(a, b)
    const len = Math.max(a.length, b.length, 1)
    const score = Math.max(0.18, Math.min(0.97, 1 - dist / (len + 1)))
    return { path: p.path, label: p.label, score: Number(score.toFixed(2)) }
  })
  return scored
    .sort((x, y) => y.score - x.score)
    .slice(0, 3)
    .map((s, i) => ({ ...s, score: Number((0.9 - i * 0.22).toFixed(2)) }))
})

let a = 0
let v = 0
let tgt = 0
let raf = 0
let last = 0
const timers: number[] = []

function later(fn: () => void, ms: number) {
  timers.push(window.setTimeout(fn, ms))
}

function kick(now?: number) {
  if (raf) return
  last = now ?? performance.now()
  raf = requestAnimationFrame(step)
}

function step(now: number) {
  raf = 0
  const dt = Math.min(0.032, (now - last) / 1000)
  last = now
  if (rm) {
    a = tgt
    v = 0
  } else {
    v += (220 * (tgt - a) - 17 * v) * dt
    a += v * dt
  }
  if (ndEl.value) ndEl.value.style.transform = 'rotate(' + a.toFixed(2) + 'deg)'
  if (Math.abs(v) > 0.05 || Math.abs(tgt - a) > 0.05) raf = requestAnimationFrame(step)
}

function aim(deg: number) {
  tgt = a + ((((deg - a) % 360) + 540) % 360) - 180
  kick()
}

function toward(x: number, y: number) {
  const cp = rootEl.value?.querySelector('.u089-cp')
  if (!cp || !rootEl.value) return
  const r = cp.getBoundingClientRect()
  const dx = x - (r.left + r.width / 2)
  const dy = y - (r.top + r.height / 2)
  aim((Math.atan2(dx, -dy) * 180) / Math.PI)
  const w = rootEl.value.getBoundingClientRect().width / 2
  rootEl.value.style.setProperty('--r', Math.max(-1, Math.min(1, dx / w)).toFixed(3))
}

function onMove(e: PointerEvent) {
  if (busy.value || found.value) return
  trk.value = true
  toward(e.clientX, e.clientY)
}

function onLeave() {
  if (rootEl.value?.contains(document.activeElement)) return
  trk.value = false
  rootEl.value?.style.setProperty('--r', '0')
  aim(0)
}

function onFocusOut(e: FocusEvent) {
  const next = e.relatedTarget as Node | null
  if (rootEl.value?.contains(next) || rootEl.value?.matches(':hover')) return
  trk.value = false
  rootEl.value?.style.setProperty('--r', '0')
  aim(0)
}

function aimAt(e: FocusEvent) {
  if (busy.value || found.value) return
  const el = e.target as HTMLElement
  const r = el.getBoundingClientRect()
  trk.value = true
  toward(r.left + r.width / 2, r.top + r.height / 2)
}

function swapText(t: string, s: string) {
  swap.value = true
  later(() => {
    title.value = t
    sub.value = s
    swap.value = false
  }, rm ? 0 : 250)
}

function go(i: number) {
  if (busy.value || found.value) return
  const target = suggestions.value[i]
  if (!target) return
  busy.value = true
  picked.value = i
  found.value === false && (fixing.value = true)
  const from = typedPath.value
  const to = target.path
  let k = from.length
  const del = () => {
    if (k > 1) {
      k -= 1
      typedPath.value = from.slice(0, k)
      later(del, rm ? 0 : 34)
      return
    }
    let j = 1
    const type = () => {
      j += 1
      typedPath.value = to.slice(0, j)
      if (j < to.length) {
        later(type, rm ? 0 : 55)
        return
      }
      fixing.value = false
      trk.value = false
      found.value = true
      rootEl.value?.style.setProperty('--r', '0')
      digits.value = [2, 0]
      numLabel.value = '200 正常'
      tgt = a - (((a % 360) + 360) % 360) + 720
      kick()
      swapText('找到了', '正在打开「' + target.label + '」')
      later(() => router.push(to), rm ? 250 : 900)
    }
    type()
  }
  del()
}

function reset() {
  timers.forEach((t) => clearTimeout(t))
  timers.length = 0
  found.value = false
  fixing.value = false
  busy.value = false
  picked.value = -1
  typedPath.value = originalPath
  digits.value = [4, 4]
  numLabel.value = '404 错误'
  swapText('似乎走错路了', '地址可能有拼写错误，或页面已被移动')
}

onMounted(() => {
  // 起始指针轻微扫动，让页面显得“在找路”
  aim(0)
})

onBeforeUnmount(() => {
  if (raf) cancelAnimationFrame(raf)
  timers.forEach((t) => clearTimeout(t))
  timers.length = 0
})
</script>

<style scoped>
.nf {
  min-height: 70vh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-md);
  padding: var(--space-2xl) var(--space-md);
}

.nf__home {
  color: var(--color-text-muted);
  font-size: 0.85rem;
  text-decoration: none;
  border-bottom: 1px solid transparent;
  transition: color var(--duration-fast) ease, border-color var(--duration-fast) ease;
}

.nf__home:hover {
  color: var(--color-accent);
  border-color: currentColor;
}

/* ── Element #089 ─────────────────────────────── */
.u089 {
  position: relative;
  width: min(92vw, 380px);
  min-height: 420px;
  display: flex;
  flex-direction: column;
  padding: 18px;
  border-radius: 30px;
  background: var(--ux-surface);
  box-shadow: 0 0 0 1px var(--ux-line), 0 30px 60px -36px var(--ux-shadow-strong);
  overflow: hidden;
  text-align: center;
}

.u089-url {
  display: flex;
  align-items: center;
  gap: 8px;
  height: 40px;
  padding: 0 14px;
  border-radius: 14px;
  background: var(--ux-surface-2);
  font-size: 13.5px;
  font-weight: 650;
  color: var(--ux-ink-3);
  text-align: left;
}

.u089-url svg {
  width: 14px;
  height: 14px;
  flex: none;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.8;
  stroke-linecap: round;
}

.u089-url b {
  font-weight: 750;
  color: var(--ux-ink);
  text-decoration: underline wavy var(--ux-danger);
  text-decoration-thickness: 1.5px;
  text-underline-offset: 4px;
  text-decoration-skip-ink: none;
  transition: color 0.3s;
  word-break: break-all;
}

.u089.fixing .u089-url b { text-decoration-color: transparent; }
.u089.found .u089-url b { color: var(--ux-mint); text-decoration-color: transparent; }

.u089-url b::after {
  content: "";
  display: inline-block;
  width: 1.5px;
  height: 15px;
  margin-left: 1px;
  vertical-align: -2px;
  background: var(--ux-accent);
  opacity: 0;
}

.u089.fixing .u089-url b::after { opacity: 1; animation: u089-c 0.8s steps(1) infinite; }
@keyframes u089-c { 50% { opacity: 0; } }

.u089-num {
  display: flex;
  justify-content: center;
  align-items: center;
  gap: 4px;
  height: 96px;
  margin-top: 20px;
  font-size: 86px;
  font-weight: 850;
  letter-spacing: -0.05em;
  line-height: 96px;
  font-variant-numeric: tabular-nums;
}

.u089-d { height: 96px; overflow: hidden; transition: transform 0.5s var(--ux-spring); }
.u089-d:first-child { transform: rotate(calc(var(--r, 0) * -7deg)); }
.u089-d:last-child { transform: rotate(calc(var(--r, 0) * 7deg)); }

.u089-col {
  display: flex;
  flex-direction: column;
  transform: translateY(calc(var(--v) * -96px));
  transition: transform 1s cubic-bezier(0.6, -0.15, 0.25, 1.2);
}

.u089-d:last-child .u089-col { transition-delay: 0.12s; }
.u089-col span { height: 96px; }

.u089-cp { width: 72px; height: 72px; margin: 0 2px; }
.u089-cp svg { display: block; width: 72px; height: 72px; overflow: visible; }

.u089-ring { fill: none; stroke: var(--ux-ink); stroke-width: 11; transition: stroke 0.5s; }
.u089.found .u089-ring { stroke: var(--ux-mint); }

.u089-tk { stroke: var(--ux-ink-3); stroke-width: 2; stroke-linecap: round; }
.u089-wob { transform-origin: 36px 36px; }
.u089:not(.trk):not(.found) .u089-wob { animation: u089-w 3.4s ease-in-out infinite; }
@keyframes u089-w { 0%, 100% { transform: rotate(-16deg); } 50% { transform: rotate(18deg); } }

.u089-nd { transform-origin: 36px 36px; }
.u089-hub { fill: var(--ux-surface); stroke: var(--ux-ink); stroke-width: 2; }

.u089-t { margin: 16px 0 0; font-size: 19px; font-weight: 850; letter-spacing: -0.04em; }
.u089-s { margin: 4px 0 0; font-size: 13px; font-weight: 600; color: var(--ux-ink-3); }
.u089-t, .u089-s { transition: opacity 0.25s, transform 0.35s var(--ux-ease); }
.u089.swap .u089-t, .u089.swap .u089-s { opacity: 0; transform: translateY(6px); }

.u089-lab {
  display: flex;
  align-items: center;
  justify-content: space-between;
  height: 28px;
  margin-top: auto;
  padding: 0 4px;
  font-size: 12px;
  font-weight: 750;
  color: var(--ux-ink-3);
}

.u089-re {
  height: 28px;
  padding: 0 10px;
  border: 0;
  border-radius: 999px;
  background: var(--ux-surface-2);
  font-size: 12px;
  font-weight: 750;
  color: var(--ux-ink-2);
  opacity: 0;
  visibility: hidden;
  transition: opacity 0.3s, visibility 0s 0.3s;
}

.u089.found .u089-re { opacity: 1; visibility: visible; transition: opacity 0.3s; }
.u089-re:hover { color: var(--ux-ink); background: var(--ux-surface-3); }

.u089-sug { margin: 4px 0 0; padding: 0; list-style: none; }

.u089-row {
  display: flex;
  align-items: center;
  gap: 10px;
  width: 100%;
  height: 44px;
  padding: 0 12px;
  border: 0;
  border-radius: 14px;
  background: transparent;
  text-align: left;
  transition: background-color 0.2s, opacity 0.3s;
}

.u089-row:hover { background: var(--ux-surface-2); }
.u089-row:active { transform: scale(0.98); }
.u089-row code { font: 750 13.5px ui-monospace, SFMono-Regular, Menlo, monospace; color: var(--ux-ink); }
.u089-row small { flex: 1; font-size: 12px; font-weight: 650; color: var(--ux-ink-3); }

.u089-m { width: 44px; height: 4px; border-radius: 2px; background: var(--ux-surface-3); overflow: hidden; }
.u089-m i { display: block; height: 100%; width: calc(var(--m) * 100%); border-radius: inherit; background: var(--ux-accent); }

.u089-row svg {
  width: 16px;
  height: 16px;
  flex: none;
  fill: none;
  stroke: var(--ux-ink-3);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.3s var(--ux-spring);
}

.u089-row:hover svg { transform: translateX(3px); }
.u089-row:disabled { opacity: 0.35; cursor: default; }
.u089-row:disabled:hover { background: transparent; }
.u089-row.on { background: color-mix(in srgb, var(--ux-mint) 16%, transparent); opacity: 1; }
.u089-row.on .u089-m i { background: var(--ux-mint); }
.u089-row.on svg { stroke: var(--ux-mint); transform: none; }
</style>
