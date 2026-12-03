<template>
  <section class="search-results ux">
    <div class="container">
      <header class="search-results__header">
        <p class="search-results__eyebrow">SEARCH</p>
        <h1 class="search-results__title">
          {{ query ? `搜索 “${query}”` : '搜索' }}
        </h1>
        <SearchBar @search="handleSearch" />
        <p v-if="loaded && !searchError && query" class="search-results__stat" role="status">
          共 <b>{{ results.length }}</b> 条结果
        </p>
      </header>

      <div v-if="searchError" class="search-results__error">{{ searchError }}</div>

      <div v-else-if="loading" class="search-results__loading" aria-hidden="true">
        <div v-for="n in 3" :key="n" class="search-results__skeleton"></div>
      </div>

      <div v-else-if="results.length" class="search-results__list">
        <RouterLink
          v-for="(post, i) in results"
          :key="post.id"
          :to="`/posts/${post.slug}`"
          class="search-results__item"
          :style="{ '--i': i }"
        >
          <span class="search-results__meta">
            {{ post.category?.name || '未分类' }} · {{ post.reading_time }}
          </span>
          <h3 class="search-results__item-title">{{ post.title }}</h3>
          <p class="search-results__item-summary">{{ post.summary }}</p>
        </RouterLink>
      </div>

      <!-- 空结果：#092 会自己放宽的搜索 -->
      <div v-else-if="loaded && query" class="sr-empty">
        <div class="sr-empty__art" aria-hidden="true">
          <svg viewBox="0 0 150 96">
            <path class="sr-shelf" d="M10 34h130M10 60h130M10 86h130" />
            <rect class="sr-book" x="20" y="18" width="9" height="16" rx="2" />
            <rect class="sr-book" x="32" y="13" width="7" height="21" rx="2" />
            <rect class="sr-book" x="96" y="16" width="8" height="18" rx="2" />
            <rect class="sr-book" x="107" y="21" width="10" height="13" rx="2" />
            <rect class="sr-book" x="26" y="46" width="8" height="14" rx="2" />
            <rect class="sr-book" x="104" y="44" width="9" height="16" rx="2" />
            <rect class="sr-book" x="116" y="49" width="7" height="11" rx="2" />
            <g class="sr-lens">
              <circle cx="66" cy="46" r="21" />
              <path class="sr-lens__gl" d="M55 37a13 13 0 0 1 9-5" />
              <path class="sr-lens__handle" d="M82 62l15 15" />
            </g>
          </svg>
        </div>

        <h2 class="sr-empty__title">没有找到与「{{ query }}」相关的文章</h2>
        <p class="sr-empty__sub">{{ emptySub }}</p>

        <div v-if="suggestions.length" class="sr-sug" role="group" aria-label="放宽搜索条件">
          <button
            v-for="(s, i) in suggestions"
            :key="s.kind + s.value + i"
            type="button"
            class="sr-sug__btn"
            :style="{ '--i': i }"
            @click="apply(s)"
          >
            <span class="sr-sug__token" :class="{ 'sr-sug__token--tag': s.kind === 'tag' }">{{ s.token }}</span>
            <span class="sr-sug__label">{{ s.label }}</span>
            <b class="sr-sug__count">{{ s.count }} 篇</b>
            <svg viewBox="0 0 15 15" aria-hidden="true"><path d="M3 7.5h9M8.5 4l3.5 3.5L8.5 11" /></svg>
          </button>
        </div>

        <div v-if="popularTags.length" class="sr-pop">
          <span class="sr-pop__label">热门标签</span>
          <div class="sr-pop__row">
            <RouterLink
              v-for="tag in popularTags"
              :key="tag.id"
              :to="`/posts?tag=${tag.slug}`"
              class="sr-pop__chip"
            >
              {{ tag.name }} <b>{{ tag.post_count }}</b>
            </RouterLink>
          </div>
        </div>

        <div class="sr-empty__actions">
          <button type="button" class="sr-clear" @click="resetSearch">清空，重新搜索</button>
          <RouterLink to="/tags" class="sr-archive">按标签浏览 →</RouterLink>
          <RouterLink to="/archive" class="sr-archive">或者去归档页翻一翻 →</RouterLink>
        </div>
      </div>

      <div v-else class="search-results__hint">
        <p>输入关键词，开始搜索文章</p>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { onMounted, ref, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import SearchBar from '@/components/blog/SearchBar.vue'
import { getPosts, getTags, getTagsCloud, type TagWithCount } from '@/api/blog'
import type { PostSummary, Tag } from '@/types/blog'

interface Suggestion {
  kind: 'search' | 'tag'
  token: string
  label: string
  count: number
  value: string
}

const route = useRoute()
const router = useRouter()

const query = ref('')
const results = ref<PostSummary[]>([])
const loaded = ref(false)
const loading = ref(false)
const searchError = ref('')
const suggestions = ref<Suggestion[]>([])
const popularTags = ref<TagWithCount[]>([])
const emptySub = ref('换个词试试，或者从下面挑一个更宽的搜索方式')
let _searchGeneration = 0
let _tagsPromise: Promise<Tag[]> | null = null
let _cloudPromise: Promise<TagWithCount[]> | null = null

function fetchTags(): Promise<Tag[]> {
  if (!_tagsPromise) {
    _tagsPromise = getTags().catch(() => [] as Tag[])
  }
  return _tagsPromise
}

function fetchCloud(): Promise<TagWithCount[]> {
  if (!_cloudPromise) {
    _cloudPromise = getTagsCloud().catch(() => [] as TagWithCount[])
  }
  return _cloudPromise
}

function handleSearch(q: string) {
  if (q.trim()) {
    router.push({ path: '/search', query: { q: q.trim() } })
  }
}

function resetSearch() {
  router.push({ path: '/search' })
}

function apply(s: Suggestion) {
  if (s.kind === 'tag') {
    router.push(`/posts?tag=${s.value}`)
  } else {
    router.push({ path: '/search', query: { q: s.value } })
  }
}

/** 编辑距离，用于「你是不是想搜这个」 */
function distance(a: string, b: string): number {
  if (a === b) return 0
  const m = a.length
  const n = b.length
  const row = Array.from({ length: n + 1 }, (_, i) => i)
  for (let i = 1; i <= m; i++) {
    let prev = row[0]
    row[0] = i
    for (let j = 1; j <= n; j++) {
      const tmp = row[j]
      row[j] = Math.min(
        row[j] + 1,
        row[j - 1] + 1,
        prev + (a[i - 1] === b[j - 1] ? 0 : 1),
      )
      prev = tmp
    }
  }
  return row[n]
}

async function countFor(term: string): Promise<number> {
  try {
    const data = await getPosts({ search: term, per_page: 1 })
    if (Array.isArray(data)) return data.length
    return (data as any)?.total ?? (data as any)?.items?.length ?? 0
  } catch {
    return 0
  }
}

async function buildEmptySuggestions(term: string) {
  suggestions.value = []
  const raw = term.trim()
  const lower = raw.toLowerCase()

  const [tags, cloudAll] = await Promise.all([fetchTags(), fetchCloud()])
  popularTags.value = cloudAll.slice().sort((a, b) => b.post_count - a.post_count).slice(0, 6)

  // 搜索走 FTS/jieba 的 OR 匹配，命中不了任何词元才会到空结果页；
  // 所以真正有效的「放宽」不是删词，而是把查询接到标签这条另一维度的浏览路径上。
  const exactTag = tags.find((t) => t.name.toLowerCase() === lower)

  // 近似标签：包含关系或编辑距离 ≤ 2
  let nearTag: { tag: Tag; d: number } | null = null
  if (!exactTag && lower.length >= 3) {
    for (const t of tags) {
      const name = t.name.toLowerCase()
      if (name.length < 3) continue
      if (name.includes(lower) || (lower.length >= 3 && lower.includes(name))) {
        nearTag = { tag: t, d: 0 }
        break
      }
      if (Math.abs(name.length - lower.length) > 2) continue
      const d = distance(lower, name)
      if (d <= (lower.length <= 4 ? 1 : 2) && (!nearTag || d < nearTag.d)) nearTag = { tag: t, d }
    }
  }

  const hit = exactTag ?? nearTag?.tag
  if (hit) {
    const count = cloudAll.find((t) => t.id === hit.id)?.post_count ?? 0
    suggestions.value.push({
      kind: 'tag',
      token: '#' + hit.name,
      label: exactTag ? '这是文章标签，去标签页浏览全部' : `和这个标签很像，去标签页看看`,
      count,
      value: hit.slug,
    })
    emptySub.value = exactTag
      ? '标签名不在正文索引里，换成按标签浏览就能看到全部文章'
      : '没搜到这个词，但有个标签和它很接近'
    return
  }

  emptySub.value = '搜索会按词元匹配标题、摘要和正文；换个更短或更常见的词试试'
}

async function doSearch(q: string) {
  const term = q.trim()
  if (!term) {
    results.value = []
    loaded.value = true
    loading.value = false
    searchError.value = ''
    suggestions.value = []
    return
  }
  const generation = ++_searchGeneration
  loading.value = true
  loaded.value = false
  searchError.value = ''
  results.value = []
  suggestions.value = []
  try {
    const data = await getPosts({ search: term })
    if (generation !== _searchGeneration) return
    results.value = Array.isArray(data) ? data : ((data as any)?.items || [])
  } catch {
    if (generation !== _searchGeneration) return
    results.value = []
    searchError.value = '搜索失败，请稍后重试'
  }
  if (generation !== _searchGeneration) return
  loaded.value = true
  loading.value = false

  if (!results.value.length && !searchError.value) {
    emptySub.value = '换个词试试，或者从下面挑一个更宽的搜索方式'
    buildEmptySuggestions(term)
  }
}

onMounted(() => {
  // 提前拉标签，空结果出现时建议可以立刻渲染
  fetchTags()
  fetchCloud()
  const q = route.query.q as string
  query.value = q || ''
  if (q) doSearch(q)
  else loaded.value = true
})

watch(
  () => route.query.q,
  (newQ) => {
    const q = (newQ as string) || ''
    query.value = q
    if (q) {
      doSearch(q)
    } else {
      results.value = []
      loaded.value = true
      loading.value = false
      suggestions.value = []
    }
  },
)
</script>

<style scoped>
.search-results {
  padding: var(--space-3xl) 0;
}

.search-results__header {
  margin-bottom: var(--space-xl);
}

.search-results__eyebrow {
  margin: 0 0 6px;
  font-size: 0.68rem;
  letter-spacing: 0.22em;
  color: var(--color-accent);
  font-weight: 700;
}

.search-results__title {
  font-size: clamp(1.4rem, 3vw, 1.8rem);
  margin: 0 0 var(--space-lg);
  color: var(--color-text-heading);
  word-break: break-word;
}

.search-results__stat {
  margin: 12px 0 0;
  font-size: 0.78rem;
  color: var(--color-text-muted);
}

.search-results__stat b {
  color: var(--color-text);
  font-variant-numeric: tabular-nums;
}

.search-results__list {
  display: grid;
  gap: 0;
}

.search-results__item {
  display: block;
  padding: var(--space-lg) 0;
  border-bottom: 1px solid var(--color-border);
  color: inherit;
  animation: sr-rise 0.55s var(--ux-spring, cubic-bezier(0.22, 1.2, 0.36, 1)) backwards;
  animation-delay: calc(var(--i, 0) * 45ms);
  transition: background var(--duration-fast) ease;
}

@keyframes sr-rise {
  from {
    opacity: 0;
    transform: translateY(14px);
  }
}

.search-results__item:first-child {
  border-top: 1px solid var(--color-border);
}

.search-results__item:hover {
  background: var(--accent-tint-04);
}

.search-results__meta {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

.search-results__item-title {
  font-size: 1.05rem;
  margin: 4px 0;
  transition: color var(--duration-fast) ease;
}

.search-results__item:hover .search-results__item-title {
  color: var(--color-accent);
}

.search-results__item-summary {
  font-size: 0.85rem;
  color: var(--color-text-soft);
  margin: 0;
  line-height: 1.6;
}

.search-results__hint,
.search-results__error {
  text-align: center;
  padding: var(--space-3xl);
  font-size: 0.88rem;
  color: var(--color-text-muted);
}

.search-results__error {
  color: #ef4444;
}

.search-results__loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.search-results__skeleton {
  height: 84px;
  border-radius: var(--radius-md);
  background: var(--color-surface);
  border: 1px solid var(--glass-border);
  overflow: hidden;
  position: relative;
}

.search-results__skeleton::after {
  content: '';
  position: absolute;
  inset: 0;
  background: linear-gradient(90deg, transparent, var(--accent-tint-04, rgba(217, 119, 6, 0.06)), transparent);
  animation: sr-shimmer 1.3s infinite;
}

@keyframes sr-shimmer {
  from { transform: translateX(-100%); }
  to { transform: translateX(100%); }
}

/* ---------- empty state (#092) ---------- */
.sr-empty {
  max-width: 460px;
  margin: 8px auto 0;
  padding: 26px 20px 20px;
  border-radius: 26px;
  background: var(--color-surface);
  border: 1px solid var(--glass-border);
  box-shadow: 0 30px 60px -44px rgba(0, 0, 0, 0.4);
  text-align: center;
}

.sr-empty__art {
  width: 150px;
  height: 96px;
  margin: 0 auto;
}

.sr-empty__art svg {
  width: 100%;
  height: 100%;
  overflow: visible;
}

.sr-shelf {
  fill: none;
  stroke: var(--color-border);
  stroke-width: 3;
  stroke-linecap: round;
  stroke-dasharray: 2 9;
}

.sr-book {
  fill: var(--accent-tint-15, rgba(217, 119, 6, 0.15));
  stroke: var(--color-border);
  stroke-width: 1;
}

.sr-lens {
  animation: sr-scan 4.2s ease-in-out infinite;
  transform-origin: 66px 46px;
}

@keyframes sr-scan {
  0%, 100% { transform: translate(0, 0) rotate(0); }
  25% { transform: translate(-26px, 12px) rotate(-6deg); }
  50% { transform: translate(22px, -10px) rotate(5deg); }
  75% { transform: translate(-12px, -14px) rotate(-3deg); }
}

.sr-lens circle {
  fill: color-mix(in srgb, var(--color-accent) 10%, transparent);
  stroke: var(--color-text);
  stroke-width: 4.4;
}

.sr-lens__handle {
  fill: none;
  stroke: var(--color-text);
  stroke-width: 6;
  stroke-linecap: round;
}

.sr-lens__gl {
  fill: none;
  stroke: var(--color-surface);
  stroke-width: 3;
  stroke-linecap: round;
  opacity: 0.85;
}

.sr-empty__title {
  margin: 14px 0 0;
  font-size: 1.02rem;
  line-height: 1.45;
  color: var(--color-text-heading);
  word-break: break-word;
}

.sr-empty__sub {
  margin: 6px 0 0;
  font-size: 0.8rem;
  color: var(--color-text-muted);
}

.sr-sug {
  display: flex;
  flex-direction: column;
  gap: 7px;
  margin-top: 18px;
}

.sr-sug__btn {
  display: flex;
  align-items: center;
  gap: 9px;
  width: 100%;
  min-height: 48px;
  padding: 7px 12px 7px 9px;
  border: 1px solid transparent;
  border-radius: 14px;
  background: var(--color-surface-hover, rgba(128, 128, 128, 0.08));
  color: var(--color-text-soft);
  font-family: inherit;
  font-size: 0.82rem;
  text-align: left;
  cursor: pointer;
  animation: sr-rise 0.45s var(--ux-spring, cubic-bezier(0.22, 1.2, 0.36, 1)) backwards;
  animation-delay: calc(var(--i, 0) * 80ms + 0.1s);
  transition: background var(--duration-fast) ease, border-color var(--duration-fast) ease, transform 0.3s var(--ux-spring, ease);
}

.sr-sug__btn:hover {
  background: var(--color-surface);
  border-color: var(--color-border);
  color: var(--color-text);
}

.sr-sug__btn:active {
  transform: scale(0.98);
}

.sr-sug__btn svg {
  flex: none;
  width: 15px;
  height: 15px;
  margin-left: auto;
  fill: none;
  stroke: var(--color-text-muted);
  stroke-width: 2;
  stroke-linecap: round;
  stroke-linejoin: round;
  transition: transform 0.3s var(--ux-spring, ease);
}

.sr-sug__btn:hover svg {
  transform: translateX(3px);
  stroke: var(--color-accent);
}

.sr-sug__token {
  flex: none;
  max-width: 46%;
  padding: 5px 9px;
  border-radius: 999px;
  background: var(--color-surface);
  border: 1px solid var(--color-border);
  font-size: 0.76rem;
  color: var(--color-text-muted);
  text-decoration: line-through;
  text-decoration-color: #ef4444;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.sr-sug__token--tag {
  text-decoration: none;
  color: var(--color-accent);
  border-color: color-mix(in srgb, var(--color-accent) 35%, transparent);
  background: var(--accent-tint-08, rgba(217, 119, 6, 0.08));
  font-weight: 650;
}

.sr-sug__label {
  flex: 1;
  min-width: 0;
}

.sr-sug__count {
  flex: none;
  font-size: 0.75rem;
  color: var(--color-accent);
  font-variant-numeric: tabular-nums;
}

.sr-pop {
  margin-top: 20px;
  padding-top: 16px;
  border-top: 1px dashed var(--color-border);
}

.sr-pop__label {
  display: block;
  margin-bottom: 9px;
  font-size: 0.72rem;
  letter-spacing: 0.08em;
  color: var(--color-text-muted);
}

.sr-pop__row {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 7px;
}

.sr-pop__chip {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 6px 11px;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--color-surface);
  color: var(--color-text-soft);
  font-size: 0.76rem;
  text-decoration: none;
  transition: border-color var(--duration-fast) ease, color var(--duration-fast) ease, transform 0.3s var(--ux-spring, ease);
}

.sr-pop__chip b {
  color: var(--color-text-muted);
  font-variant-numeric: tabular-nums;
  font-weight: 600;
}

.sr-pop__chip:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
  transform: translateY(-1px);
}

.sr-empty__actions {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 8px;
  margin-top: 22px;
}

.sr-clear {
  padding: 9px 20px;
  border: 1px solid var(--color-border);
  border-radius: 999px;
  background: var(--color-surface);
  color: var(--color-text);
  font-family: inherit;
  font-size: 0.8rem;
  cursor: pointer;
  transition: border-color var(--duration-fast) ease, background var(--duration-fast) ease;
}

.sr-clear:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
}

.sr-archive {
  font-size: 0.76rem;
  color: var(--color-text-muted);
  text-decoration: none;
}

.sr-archive:hover {
  color: var(--color-accent);
}

@media (max-width: 768px) {
  .search-results {
    padding: var(--space-xl) 0;
  }

  .search-results__item {
    padding: var(--space-md) 0;
  }

  .sr-empty {
    border-radius: 22px;
    padding: 20px 14px 16px;
  }

  .sr-sug__token {
    max-width: 40%;
  }
}

@media (max-width: 480px) {
  .search-results {
    padding: var(--space-lg) 0;
  }

  .search-results__title {
    font-size: 1.25rem;
  }

  .search-results__item-summary {
    font-size: 0.8rem;
    display: -webkit-box;
    -webkit-line-clamp: 2;
    -webkit-box-orient: vertical;
    overflow: hidden;
  }

  .sr-sug__btn {
    flex-wrap: wrap;
    gap: 6px 8px;
  }

  .sr-sug__count {
    margin-left: auto;
  }
}

@media (prefers-reduced-motion: reduce) {
  .search-results__item,
  .sr-sug__btn,
  .sr-lens,
  .search-results__skeleton::after {
    animation: none;
  }
}
</style>
