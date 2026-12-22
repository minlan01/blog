<template>
  <section class="tags-page">
    <div class="container narrow-container">
      <header class="tags-page__header">
        <p class="tags-page__eyebrow">TAG INDEX</p>
        <h1 class="tags-page__title">标签</h1>
        <p class="tags-page__count" v-if="tags.length">
          {{ tags.length }} 个标签<span v-if="hottest?.post_count"> · 最热「{{ hottest.name }}」{{ hottest.post_count }} 篇</span>
        </p>
      </header>

      <div v-if="loading" class="tags-page__loading">
        <div v-for="n in 8" :key="n" class="tags-page__skeleton skeleton-shimmer"></div>
      </div>

      <ErrorBanner v-else-if="failed" visible role="alert" title="标签加载失败" description="请检查网络连接后重试。" @retry="loadTags" />
      <EmptyState
        v-else-if="tags.length === 0"
        icon="tag"
        title="还没有标签"
        description="给文章打上标签后，这里会按热度长出一片标签索引。"
      >
        <RouterLink to="/posts" class="tags-page__empty-link">去文章列表</RouterLink>
      </EmptyState>

      <template v-else>
        <div class="tags-page__toolbar">
          <label class="tags-page__search">
            <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><circle cx="11" cy="11" r="7"/><path d="M20 20l-3.5-3.5"/></svg>
            <input
              v-model="query"
              type="search"
              class="tags-page__search-input"
              placeholder="筛选标签…"
              aria-label="按名称筛选标签"
              spellcheck="false"
            />
            <button v-if="query" class="tags-page__search-clear" type="button" aria-label="清除筛选" @click="query = ''">×</button>
          </label>

          <div class="tags-page__views" role="group" aria-label="切换浏览方式">
            <button
              v-for="v in VIEWS"
              :key="v.id"
              type="button"
              class="tags-page__view"
              :class="{ 'tags-page__view--active': view === v.id }"
              :aria-pressed="view === v.id"
              @click="view = v.id"
            >
              <span class="tags-page__view-icon" v-html="v.icon"></span>{{ v.label }}
            </button>
          </div>
        </div>

        <p class="tags-page__filter-note" v-if="query.trim()">
          {{ filtered.length ? `${filtered.length} 个标签匹配「${query.trim()}」` : `没有标签匹配「${query.trim()}」` }}
          <button v-if="!filtered.length" type="button" class="tags-page__filter-reset" @click="query = ''">查看全部标签</button>
        </p>

        <!-- 标签密度：一行一标签，条长 = 文章数；hover / focus 联动词云缩放 -->
        <section class="tags-page__rank" aria-labelledby="tags-rank-title">
          <h2 id="tags-rank-title" class="tags-page__rank-title">
            标签密度
            <span class="tags-page__rank-sub">共 {{ filtered.length }} 个 · 条长 = 文章数</span>
          </h2>
          <ol class="tags-page__rank-list">
            <li
              v-for="(tag, i) in ranked"
              :key="tag.id"
              class="tags-page__rank-item"
              :class="{ 'tags-page__rank-item--active': hoveredId === tag.id }"
              @mouseenter="hoveredId = tag.id"
              @mouseleave="hoveredId = null"
              @focusin="hoveredId = tag.id"
              @focusout="hoveredId = null"
            >
              <span class="tags-page__rank-no">{{ String(i + 1).padStart(2, '0') }}</span>
              <RouterLink :to="{ path: '/posts', query: { tag: tag.slug } }" class="tags-page__rank-name">{{ tag.name }}</RouterLink>
              <span class="tags-page__rank-bar" aria-hidden="true">
                <span class="tags-page__rank-fill" :style="{ width: barWidth(tag.post_count) }"></span>
              </span>
              <span class="tags-page__rank-count">{{ tag.post_count }}</span>
            </li>
          </ol>
        </section>
        <!-- 词云 -->
        <div v-if="view === 'cloud'" class="tags-page__cloud">
          <RouterLink
            v-for="tag in filtered"
            :key="tag.id"
            :to="{ path: '/posts', query: { tag: tag.slug } }"
            class="tags-page__tag"
            :class="{ 'tags-page__tag--hot': tag.post_count === maxCount, 'tags-page__tag--hl': hoveredId === tag.id }"
            :style="{ fontSize: tagFontSize(tag.post_count) + 'rem' }"
          >
            <span class="tags-page__tag-name">{{ tag.name }}</span>
            <span class="tags-page__tag-count">{{ tag.post_count }}</span>
          </RouterLink>
        </div>

        <!-- 图谱 -->
        <div v-else class="tags-page__graph-card">
          <TagGraph v-if="filtered.length" :key="'g' + filtered.length" :tags="filtered" />
          <div v-else class="tags-page__graph-empty">没有可显示的标签</div>
          <p class="tags-page__graph-hint">
            拖拽节点可移动位置，悬停查看篇数，点击节点进入该标签的文章列表。
          </p>
          <ul class="tags-page__graph-list" aria-label="标签链接列表">
            <li v-for="tag in filtered" :key="'l' + tag.id">
              <RouterLink :to="{ path: '/posts', query: { tag: tag.slug } }">{{ tag.name }}（{{ tag.post_count }}）</RouterLink>
            </li>
          </ul>
        </div>

      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import ErrorBanner from '@/components/common/ErrorBanner.vue'
import { getTagsCloud, type TagWithCount } from '@/api/blog'
import TagGraph from '@/components/blog/TagGraph.vue'
import EmptyState from '@/components/common/EmptyState.vue'

type ViewMode = 'cloud' | 'graph'

const VIEWS: { id: ViewMode; label: string; icon: string }[] = [
  { id: 'cloud', label: '词云', icon: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="3"/><circle cx="5" cy="6" r="2"/><circle cx="19" cy="6" r="2"/><circle cx="5" cy="18" r="2"/><circle cx="19" cy="18" r="2"/></svg>' },
  { id: 'graph', label: '图谱', icon: '<svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><circle cx="12" cy="12" r="2"/><path d="M16.24 7.76a6 6 0 0 1 0 8.49m-8.48-.01a6 6 0 0 1 0-8.49m11.31-2.82a10 10 0 0 1 0 14.14m-14.14 0a10 10 0 0 1 0-14.14"/></svg>' },
]

const tags = ref<TagWithCount[]>([])
const loading = ref(true)
const failed = ref(false)
const query = ref('')
const view = ref<ViewMode>('cloud')
// 密度矩阵当前悬停/聚焦的标签：联动词云缩放
const hoveredId = ref<number | null>(null)

const hottest = computed(() =>
  tags.value.reduce((a, b) => (b.post_count > a.post_count ? b : a), tags.value[0]),
)
const maxCount = computed(() => hottest.value?.post_count ?? 0)

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  if (!q) return tags.value
  return tags.value.filter(t => t.name.toLowerCase().includes(q) || t.slug.toLowerCase().includes(q))
})

const ranked = computed(() => [...filtered.value].sort((a, b) => b.post_count - a.post_count || a.name.localeCompare(b.name)))

function barWidth(count: number): string {
  return maxCount.value ? `${(count / maxCount.value) * 100}%` : '0%'
}

function tagFontSize(count: number): number {
  if (!tags.value.length) return 1
  const max = maxCount.value
  const min = Math.min(...tags.value.map(t => t.post_count))
  if (max === min) return 1.1
  const ratio = (count - min) / (max - min)
  return 0.85 + ratio * 0.8 // 0.85rem ~ 1.65rem
}

onMounted(() => {
  try {
    const saved = localStorage.getItem('blog-tags-view')
    if (saved === 'graph' || saved === 'cloud') view.value = saved
  } catch {
    // ignore
  }
  loadTags()
})

async function loadTags() {
  loading.value = true
  failed.value = false
  try {
    tags.value = await getTagsCloud()
  } catch {
    failed.value = true
  } finally {
    loading.value = false
  }
}

watch(view, (v) => {
  try {
    localStorage.setItem('blog-tags-view', v)
  } catch {
    // ignore
  }
})
</script>

<style scoped>
.tags-page {
  padding: var(--space-xl) 0;
  min-height: 60vh;
}

.tags-page__header {
  text-align: center;
  margin-bottom: 1.75rem;
}

.tags-page__eyebrow {
  font-family: var(--font-mono);
  font-size: 0.68rem;
  letter-spacing: 0.22em;
  color: var(--color-accent);
  margin-bottom: 0.5rem;
}

.tags-page__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  font-weight: 800;
  color: var(--color-text-heading);
  letter-spacing: 0.05em;
}

.tags-page__count {
  font-size: 0.85rem;
  color: var(--color-text-muted);
  margin-top: 0.4rem;
}

/* 工具栏 */
.tags-page__toolbar {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  justify-content: space-between;
  gap: 0.75rem;
  margin-bottom: 1.5rem;
}

.tags-page__search {
  display: flex;
  align-items: center;
  gap: 0.5rem;
  flex: 1 1 220px;
  max-width: 320px;
  padding: 0 0.7rem;
  height: 36px;
  border: 1px solid var(--glass-border);
  border-radius: 999px;
  background: var(--glass-card-bg);
  color: var(--color-text-muted);
  transition: border-color 0.18s ease, box-shadow 0.18s ease;
}

.tags-page__search:focus-within {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 3px var(--color-accent-glow);
}

.tags-page__search-input {
  flex: 1;
  min-width: 0;
  border: 0;
  background: none;
  outline: none;
  color: var(--color-text);
  font: inherit;
  font-size: 0.85rem;
}

.tags-page__search-input::-webkit-search-cancel-button {
  display: none;
}

.tags-page__search-clear {
  border: 0;
  background: none;
  color: var(--color-text-muted);
  font-size: 1.05rem;
  line-height: 1;
  padding: 0 0.1rem;
  cursor: pointer;
  border-radius: 4px;
}

.tags-page__search-clear:hover {
  color: var(--color-accent);
}

.tags-page__views {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  border: 1px solid var(--glass-border);
  border-radius: 999px;
  background: var(--glass-surface-bg);
}

.tags-page__view {
  display: inline-flex;
  align-items: center;
  gap: 0.3rem;
  border: 0;
  background: none;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 0.8rem;
  padding: 0.3rem 0.7rem;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.18s ease;
}

.tags-page__view:hover {
  color: var(--color-accent);
}

.tags-page__view--active {
  background: var(--color-accent);
  color: var(--color-accent-ink, #fff);
  box-shadow: 0 2px 8px var(--color-accent-glow);
}

.tags-page__view-icon {
  display: inline-flex;
}

.tags-page__filter-note {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 0.5rem;
  justify-content: center;
  font-size: 0.82rem;
  color: var(--color-text-muted);
  margin-bottom: 1.25rem;
}

.tags-page__filter-reset {
  border: 0;
  background: none;
  color: var(--color-accent);
  font: inherit;
  font-size: 0.82rem;
  cursor: pointer;
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* 词云 */
.tags-page__cloud {
  display: flex;
  flex-wrap: wrap;
  gap: 0.6rem 0.75rem;
  justify-content: center;
  align-items: center;
  max-width: 700px;
  margin: 0 auto;
}

.tags-page__tag {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.35rem 0.9rem;
  background: var(--glass-card-bg);
  border: 1px solid var(--glass-border);
  border-radius: 999px;
  color: var(--color-text);
  text-decoration: none;
  font-weight: 500;
  line-height: 1.4;
  transition: all 0.15s ease;
}

.tags-page__tag:hover {
  border-color: var(--color-accent);
  color: var(--color-accent);
  transform: translateY(-2px);
  box-shadow: 0 4px 12px var(--color-accent-glow);
}

.tags-page__tag {
  transition: transform 0.22s cubic-bezier(0.2, 0.8, 0.2, 1), color 0.18s ease, border-color 0.18s ease;
  transform-origin: center;
}

.tags-page__tag--hot {
  border-color: color-mix(in srgb, var(--color-accent) 45%, transparent);
}

/* 密度矩阵悬停/聚焦时，词云里对应标签放大并换成强调色 */
.tags-page__tag--hl {
  color: var(--color-accent);
  border-color: var(--color-accent);
  transform: scale(1.14);
  z-index: 1;
}

@media (prefers-reduced-motion: reduce) {
  .tags-page__tag {
    transition: none;
  }
  .tags-page__tag--hl {
    transform: none;
  }
}

.tags-page__tag-name {
  white-space: nowrap;
}

.tags-page__tag-count {
  font-size: 0.75em;
  color: var(--color-text-muted);
  background: var(--glass-surface-bg);
  padding: 0.1rem 0.4rem;
  border-radius: 999px;
  min-width: 1.2rem;
  text-align: center;
}

/* 图谱 */
.tags-page__graph-card {
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-xl);
  background: var(--glass-card-bg);
  backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  -webkit-backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  padding: var(--space-md);
  max-width: 700px;
  margin: 0 auto;
}

.tags-page__graph-card :deep(.tag-graph) {
  height: 340px;
}

.tags-page__graph-empty {
  height: 340px;
  display: flex;
  align-items: center;
  justify-content: center;
  color: var(--color-text-muted);
  font-size: 0.85rem;
}

.tags-page__graph-hint {
  font-size: 0.76rem;
  color: var(--color-text-muted);
  text-align: center;
  margin-top: 0.5rem;
}

.tags-page__graph-list {
  display: none;
}

/* 热度排行 */
.tags-page__rank {
  max-width: 700px;
  margin: 0 auto 1.75rem;
  padding: 0.9rem 1rem 1rem;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  background: var(--glass-surface-bg);
}

@media (max-width: 640px) {
  .tags-page__rank {
    padding: 0.75rem 0.6rem 0.85rem;
    margin-bottom: 1.25rem;
  }
}

.tags-page__rank-title {
  display: flex;
  align-items: baseline;
  gap: 0.6rem;
  font-size: 0.95rem;
  font-weight: 700;
  color: var(--color-text-heading);
  margin-bottom: 1rem;
}

.tags-page__rank-sub {
  font-size: 0.75rem;
  font-weight: 500;
  color: var(--color-text-muted);
}

.tags-page__rank-list {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.15rem;
}

.tags-page__rank-item {
  display: grid;
  grid-template-columns: 2rem minmax(4rem, 8rem) 1fr 2.25rem;
  align-items: center;
  gap: 0.75rem;
  padding: 0.5rem 0.6rem;
  border-radius: var(--radius-md);
  transition: background 0.15s ease;
}

.tags-page__rank-item:hover,
.tags-page__rank-item--active {
  background: var(--glass-card-bg);
}

.tags-page__rank-item--active .tags-page__rank-name {
  color: var(--color-accent);
}

.tags-page__rank-item--active .tags-page__rank-fill {
  background: var(--color-accent);
}

.tags-page__rank-no {
  font-family: var(--font-mono);
  font-size: 0.7rem;
  color: var(--color-text-muted);
}

.tags-page__rank-name {
  color: var(--color-text);
  text-decoration: none;
  font-size: 0.86rem;
  font-weight: 500;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.tags-page__rank-name:hover {
  color: var(--color-accent);
}

.tags-page__rank-bar {
  height: 6px;
  border-radius: 999px;
  background: var(--glass-surface-bg);
  overflow: hidden;
}

.tags-page__rank-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: linear-gradient(90deg, var(--color-accent), var(--color-accent-2, var(--color-accent)));
  transition: width 0.5s cubic-bezier(0.22, 1, 0.36, 1);
}

.tags-page__rank-count {
  font-variant-numeric: tabular-nums;
  font-family: var(--font-mono);
  font-size: 0.75rem;
  color: var(--color-text-muted);
  text-align: right;
}

.tags-page__loading {
  display: flex;
  flex-wrap: wrap;
  gap: 0.75rem;
  justify-content: center;
}

.tags-page__skeleton {
  width: 80px;
  height: 36px;
  border-radius: var(--radius-md);
}

.tags-page__empty {
  text-align: center;
  color: var(--color-text-muted);
  padding: 4rem 0;
}

.tags-page__empty-link {
  display: inline-flex;
  align-items: center;
  gap: 0.35rem;
  padding: 0.4rem 0.9rem;
  border: 1px solid var(--glass-border);
  border-radius: 999px;
  color: var(--color-accent);
  text-decoration: none;
  font-size: 0.85rem;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.tags-page__empty-link:hover {
  background: var(--glass-card-bg);
  border-color: var(--color-accent);
}

@media (max-width: 640px) {
  .tags-page__toolbar {
    flex-direction: column;
    align-items: stretch;
  }

  .tags-page__search {
    flex: 0 0 auto;
    height: 36px;
    max-width: none;
  }

  .tags-page__views {
    align-self: center;
  }

  .tags-page__rank-item {
    grid-template-columns: 1.6rem minmax(3.5rem, 6rem) 1fr 1.75rem;
    gap: 0.5rem;
  }

  .tags-page__graph-card :deep(.tag-graph) {
    height: 260px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .tags-page__tag,
  .tags-page__rank-fill,
  .tags-page__view {
    transition: none;
  }

  .tags-page__tag:hover {
    transform: none;
  }
}
</style>
