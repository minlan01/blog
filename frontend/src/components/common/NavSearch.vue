<template>
  <div ref="rootEl" class="nav-search">
    <label class="nav-search__field" :class="{ 'is-open': open }">
      <svg class="nav-search__icon" width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg>
      <input
        ref="inputEl"
        v-model="q"
        class="navbar__search-input"
        type="text"
        role="combobox"
        :aria-expanded="open ? 'true' : 'false'"
        aria-autocomplete="list"
        aria-controls="nav-search-listbox"
        :aria-activedescendant="active >= 0 ? 'nav-search-opt-' + active : undefined"
        aria-label="搜索文章"
        placeholder="搜索..."
        autocomplete="off"
        spellcheck="false"
        @focus="onFocus"
        @input="onInput"
        @keydown="onKeydown"
      />
      <button v-if="q" class="nav-search__clear" type="button" aria-label="清除搜索" @mousedown.prevent @click="clear">×</button>
      <kbd v-else class="nav-search__kbd" aria-hidden="true">Ctrl K</kbd>
    </label>

    <Transition name="nav-dd">
      <div v-if="open" class="nav-search__dd">
        <i class="nav-search__pill" :style="{ '--row': active }" aria-hidden="true"></i>
        <ul id="nav-search-listbox" class="nav-search__list" role="listbox" aria-label="搜索建议">
          <li
            v-for="(item, i) in items"
            :id="'nav-search-opt-' + i"
            :key="item.id"
            role="option"
            :aria-selected="i === active ? 'true' : 'false'"
            class="nav-search__opt"
            @mousedown.prevent
            @click="openPost(item)"
            @mouseenter="active = i"
          >
            <span class="nav-search__ic" aria-hidden="true">
              <svg viewBox="0 0 24 24"><path d="M14 3H7.5A2.5 2.5 0 0 0 5 5.5v13A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V8z"/><path d="M14 3v5h5M9 13h6M9 17h4"/></svg>
            </span>
            <span class="nav-search__txt">
              <span class="nav-search__title" v-html="item.html"></span>
              <span class="nav-search__meta">{{ item.category?.name || '未分类' }}<template v-if="item.reading_time"> · {{ item.reading_time }}</template></span>
            </span>
            <kbd v-if="i === active" class="nav-search__enter" aria-hidden="true">↵</kbd>
          </li>
        </ul>

        <div v-if="loading" class="nav-search__loading"><span class="nav-search__spinner"></span> 搜索中</div>
        <p v-else-if="q.trim() && !items.length" class="nav-search__empty">没有匹配的文章，按 Enter 去全文搜索</p>

        <div v-if="q.trim()" class="nav-search__foot">
          <button class="nav-search__all" type="button" @mousedown.prevent @click="searchAll">
            在全部文章中搜索「{{ q.trim() }}」<span aria-hidden="true">→</span>
          </button>
        </div>
      </div>
    </Transition>

    <p class="nav-search__live" role="status">{{ liveMessage }}</p>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { http } from '@/api/http'

interface Suggestion {
  id: number
  title: string
  slug: string
  title_snippet?: string
  content_snippet?: string
  category?: { name?: string } | null
  reading_time?: string
}

const router = useRouter()
const rootEl = ref<HTMLElement | null>(null)
const inputEl = ref<HTMLInputElement | null>(null)
const q = ref('')
const items = ref<(Suggestion & { html: string })[]>([])
const loading = ref(false)
const open = ref(false)
const active = ref(-1)
const liveMessage = ref('')

let timer: ReturnType<typeof setTimeout> | null = null
let generation = 0

const esc = (s: string) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c] as string))

function highlight(text: string, term: string) {
  const t = term.trim()
  if (!t) return esc(text)
  const lower = text.toLowerCase()
  const needle = t.toLowerCase()
  let out = ''
  let i = 0
  let at = lower.indexOf(needle)
  while (at >= 0) {
    out += esc(text.slice(i, at)) + '<mark>' + esc(text.slice(at, at + t.length)) + '</mark>'
    i = at + t.length
    at = lower.indexOf(needle, i)
  }
  return out + esc(text.slice(i))
}

const pillRow = computed(() => Math.max(0, active.value))

function onFocus() {
  if (q.value.trim()) open.value = true
}

function onInput() {
  if (timer) clearTimeout(timer)
  const term = q.value.trim()
  active.value = -1
  if (!term) {
    items.value = []
    open.value = false
    loading.value = false
    liveMessage.value = ''
    return
  }
  open.value = true
  loading.value = true
  timer = setTimeout(() => fetchSuggestions(term), 180)
}

async function fetchSuggestions(term: string) {
  const gen = ++generation
  try {
    const resp = await http.get('/posts', { params: { search: term, per_page: 6 } })
    if (gen !== generation) return
    const raw: Suggestion[] = resp.data?.items || []
    items.value = raw.map((item) => ({
      ...item,
      html: item.title_snippet && /<mark>/.test(item.title_snippet) ? item.title_snippet : highlight(item.title, term),
    }))
    liveMessage.value = items.value.length ? items.value.length + ' 条建议' : '没有匹配的文章'
  } catch {
    if (gen !== generation) return
    items.value = []
    liveMessage.value = '搜索建议加载失败'
  } finally {
    if (gen === generation) loading.value = false
  }
}

function close() {
  open.value = false
  active.value = -1
}

function clear() {
  q.value = ''
  items.value = []
  close()
  loading.value = false
  inputEl.value?.focus()
}

function openPost(item: Suggestion) {
  close()
  q.value = item.title
  router.push('/posts/' + item.slug)
}

function searchAll() {
  const term = q.value.trim()
  if (!term) return
  close()
  router.push({ path: '/search', query: { q: term } })
}

function onKeydown(e: KeyboardEvent) {
  if (e.key === 'ArrowDown') {
    e.preventDefault()
    if (!open.value && q.value.trim()) open.value = true
    if (items.value.length) active.value = (active.value + 1) % items.value.length
    return
  }
  if (e.key === 'ArrowUp') {
    e.preventDefault()
    if (items.value.length) active.value = active.value <= 0 ? items.value.length - 1 : active.value - 1
    return
  }
  if (e.key === 'Enter') {
    e.preventDefault()
    const picked = items.value[active.value]
    if (open.value && picked) openPost(picked)
    else searchAll()
    return
  }
  if (e.key === 'Escape') {
    if (open.value) {
      e.stopPropagation()
      close()
    } else {
      inputEl.value?.blur()
    }
  }
}

function onDocumentPointerDown(e: PointerEvent) {
  if (open.value && rootEl.value && !rootEl.value.contains(e.target as Node)) close()
}

function onGlobalKeydown(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault()
    inputEl.value?.focus()
    inputEl.value?.select()
  }
}

onMounted(() => {
  document.addEventListener('pointerdown', onDocumentPointerDown)
  document.addEventListener('keydown', onGlobalKeydown)
})

onUnmounted(() => {
  document.removeEventListener('pointerdown', onDocumentPointerDown)
  document.removeEventListener('keydown', onGlobalKeydown)
  if (timer) clearTimeout(timer)
})
</script>

<style scoped>
.nav-search {
  position: relative;
  flex: 1 1 220px;
  min-width: 140px;
  max-width: 380px;
}

.nav-search__field {
  position: relative;
  z-index: 2;
  display: flex;
  align-items: center;
  gap: 8px;
  padding: 7px 12px 7px 18px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-full);
  background: var(--color-surface);
  cursor: text;
  transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
}

.nav-search__field:focus-within,
.nav-search__field.is-open {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 3px var(--accent-tint-08, rgba(217, 119, 6, 0.08));
}

.nav-search__icon {
  flex-shrink: 0;
  color: var(--color-text-muted);
}

.navbar__search-input {
  width: 100%;
  min-width: 0;
  border: none;
  background: transparent;
  color: var(--color-text);
  font-size: 0.85rem;
  font-family: inherit;
  outline: none;
}

.navbar__search-input::placeholder {
  color: var(--color-text-muted);
}

.nav-search__kbd {
  flex: none;
  height: 20px;
  padding: 0 6px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  background: var(--color-surface-hover, rgba(128, 128, 128, 0.1));
  font-family: inherit;
  font-size: 0.65rem;
  color: var(--color-text-muted);
  letter-spacing: 0.02em;
}

.nav-search__clear {
  flex: none;
  width: 20px;
  height: 20px;
  border: none;
  border-radius: 50%;
  display: grid;
  place-items: center;
  background: var(--accent-tint-15, rgba(217, 119, 6, 0.15));
  color: var(--color-text-muted);
  font-size: 0.85rem;
  line-height: 1;
  cursor: pointer;
  transition: color var(--duration-fast) ease, background var(--duration-fast) ease;
}

.nav-search__clear:hover {
  color: var(--color-accent);
}

/* dropdown */
.nav-search__dd {
  position: absolute;
  top: calc(100% + 10px);
  left: 50%;
  width: min(400px, calc(100vw - 32px));
  padding: 6px;
  translate: -50% 0;
  border-radius: 16px;
  background: var(--color-bg-deep);
  border: 1px solid var(--glass-border);
  box-shadow: 0 28px 56px -24px rgba(0, 0, 0, 0.5), var(--glass-highlight);
  backdrop-filter: var(--glass-blur) saturate(1.8);
  -webkit-backdrop-filter: var(--glass-blur) saturate(1.8);
  transform-origin: 50% 0;
  overflow: hidden;
}

.nav-search__pill {
  position: absolute;
  left: 6px;
  right: 6px;
  top: 6px;
  height: 46px;
  border-radius: 10px;
  background: var(--accent-tint-08, rgba(217, 119, 6, 0.1));
  opacity: 0;
  transform: translateY(calc(var(--row, 0) * 46px));
  transition: transform 0.42s cubic-bezier(0.3, 1.4, 0.5, 1), opacity 0.15s ease;
  pointer-events: none;
}

.nav-search__dd:has(.nav-search__opt) .nav-search__pill {
  opacity: 1;
}

.nav-search__list {
  position: relative;
  list-style: none;
  margin: 0;
  padding: 0;
}

.nav-search__opt {
  position: relative;
  display: flex;
  align-items: center;
  gap: 10px;
  height: 46px;
  padding: 0 10px;
  border-radius: 10px;
  cursor: pointer;
  color: var(--color-text-soft, var(--color-text));
}

.nav-search__opt[aria-selected='true'] {
  color: var(--color-text);
}

.nav-search__ic {
  flex: none;
  width: 26px;
  height: 26px;
  border-radius: 8px;
  display: grid;
  place-items: center;
  background: var(--color-surface-hover, rgba(128, 128, 128, 0.1));
  color: var(--color-text-muted);
}

.nav-search__ic svg {
  width: 14px;
  height: 14px;
  fill: none;
  stroke: currentColor;
  stroke-width: 1.9;
  stroke-linecap: round;
  stroke-linejoin: round;
}

.nav-search__txt {
  flex: 1;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 1px;
}

.nav-search__title {
  font-size: 0.85rem;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}

.nav-search__title :deep(mark) {
  background: none;
  color: var(--color-accent);
  font-weight: 700;
}

.nav-search__meta {
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.nav-search__enter {
  flex: none;
  width: 20px;
  height: 20px;
  border-radius: 6px;
  display: grid;
  place-items: center;
  border: 1px solid var(--glass-border);
  font-family: inherit;
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.nav-search__loading,
.nav-search__empty {
  margin: 0;
  padding: 12px 10px;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.nav-search__loading {
  display: flex;
  align-items: center;
  gap: 8px;
}

.nav-search__spinner {
  width: 12px;
  height: 12px;
  border: 2px solid var(--glass-border);
  border-top-color: var(--color-accent);
  border-radius: 50%;
  animation: nav-spin 0.6s linear infinite;
}

@keyframes nav-spin {
  to { transform: rotate(360deg); }
}

.nav-search__foot {
  margin-top: 6px;
  padding-top: 6px;
  border-top: 1px solid var(--glass-border);
}

.nav-search__all {
  width: 100%;
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  padding: 8px 10px;
  border: none;
  border-radius: 9px;
  background: transparent;
  color: var(--color-text-muted);
  font-family: inherit;
  font-size: 0.78rem;
  text-align: left;
  cursor: pointer;
  transition: background var(--duration-fast) ease, color var(--duration-fast) ease;
}

.nav-search__all:hover {
  background: var(--accent-tint-08, rgba(217, 119, 6, 0.1));
  color: var(--color-text);
}

.nav-search__live {
  position: absolute;
  width: 1px;
  height: 1px;
  overflow: hidden;
  clip-path: inset(50%);
  white-space: nowrap;
}

.nav-dd-enter-active,
.nav-dd-leave-active {
  transition: opacity 0.16s ease, transform 0.24s cubic-bezier(0.3, 1.35, 0.5, 1), visibility 0s;
}

.nav-dd-enter-from,
.nav-dd-leave-to {
  opacity: 0;
  transform: translate(-50%, -6px) scale(0.97);
}

@media (max-width: 1100px) {
  .nav-search {
    flex-basis: 150px;
    max-width: 190px;
  }
}

/* 与导航栏一致：窄屏收起，改用汉堡菜单里的搜索 */
@media (max-width: 980px) {
  .nav-search {
    display: none;
  }
}

@media (max-width: 768px) {
  .nav-search__kbd {
    display: none;
  }
}

@media (prefers-reduced-motion: reduce) {
  .nav-search__pill,
  .nav-dd-enter-active,
  .nav-dd-leave-active {
    transition-duration: 0.01ms;
  }
}
</style>
