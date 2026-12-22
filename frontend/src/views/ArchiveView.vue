<template>
  <section class="archive-page">
    <div class="container">
      <header class="archive-page__header">
        <span class="archive-page__label">ARCHIVE</span>
        <h1 class="archive-page__title">归档</h1>
        <p v-if="!loading && !loadError" class="archive-page__count">共 {{ allPosts.length }} 篇文章</p>
      </header>

      <div v-if="loading" class="archive-page__loading">
        <div class="archive-page__skeleton skeleton-shimmer" v-for="n in 4" :key="n"></div>
      </div>

      <div v-else-if="loadError" class="archive-page__error">{{ loadError }}</div>
      <div v-else-if="allPosts.length" class="archive-page__timeline">
        <div
          v-for="year in groupedPosts"
          :key="year.year"
          class="archive-page__year-group"
        >
          <div class="archive-page__year-marker">
            <div class="archive-page__year-dot"></div>
            <h2 class="archive-page__year">{{ year.year }}</h2>
            <span class="archive-page__year-count">{{ String(year.count).padStart(2, '0') }} POSTS</span>
          </div>

          <div
            v-for="month in year.months"
            :key="month.key"
            class="archive-page__month-group"
          >
            <div class="archive-page__month-header">
              <span class="archive-page__month">{{ month.label }}</span>
              <span class="archive-page__month-count">{{ month.posts.length }}</span>
            </div>

            <div class="archive-page__posts">
              <RouterLink
                v-for="post in month.posts"
                :key="post.id"
                :to="`/posts/${post.slug}`"
                class="archive-page__post"
              >
                <span class="archive-page__post-date">{{ formatDate(post.published_at) }}</span>
                <span class="archive-page__post-title">{{ post.title }}</span>
                <span v-if="post.category" class="archive-page__post-cat">{{ post.category.name }}</span>
                <img
                  v-if="post.cover_image"
                  :src="post.cover_image"
                  alt=""
                  class="archive-page__post-thumb"
                  loading="lazy"
                />
              </RouterLink>
            </div>
          </div>
        </div>
      </div>

      <EmptyState
        v-else
        icon="archive"
        title="归档还是空的"
        description="发布第一篇文章后，时间轴会按年月自动攒起来。"
      >
        <RouterLink to="/posts" class="archive-page__empty-link">去文章列表</RouterLink>
      </EmptyState>
    </div>
  </section>
</template>

<script setup lang="ts">
import EmptyState from '@/components/common/EmptyState.vue'
import { computed, onMounted, onUnmounted, ref } from 'vue'
import { getPosts } from '@/api/blog'
import type { PostSummary } from '@/types/blog'

const allPosts = ref<PostSummary[]>([])
const loading = ref(true)
const loadError = ref('')

interface MonthGroup {
  key: string
  label: string
  posts: PostSummary[]
}

interface YearGroup {
  year: number
  count: number
  months: MonthGroup[]
}

const groupedPosts = computed<YearGroup[]>(() => {
  const yearMap = new Map<number, Map<string, MonthGroup>>()

  for (const post of allPosts.value) {
    const d = new Date(post.published_at)
    const y = d.getFullYear()
    const mKey = `${y}-${String(d.getMonth() + 1).padStart(2, '0')}`
    const mLabel = `${d.getMonth() + 1}月`

    if (!yearMap.has(y)) yearMap.set(y, new Map())
    const months = yearMap.get(y)!
    if (!months.has(mKey)) months.set(mKey, { key: mKey, label: mLabel, posts: [] })
    months.get(mKey)!.posts.push(post)
  }

  return Array.from(yearMap.entries())
    .sort((a, b) => b[0] - a[0])
    .map(([year, months]) => {
      const monthArr = Array.from(months.values())
        .sort((a, b) => b.key.localeCompare(a.key))
      // 列表接口优先返回置顶文章，归档只按发布时间排序。
      for (const month of monthArr) {
        month.posts.sort((a, b) => Date.parse(b.published_at) - Date.parse(a.published_at))
      }
      return {
        year,
        count: monthArr.reduce((s, m) => s + m.posts.length, 0),
        months: monthArr,
      }
    })
})

function formatDate(dateStr: string) {
  const d = new Date(dateStr)
  return `${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
}

const perPage = 50
let disposed = false
onUnmounted(() => { disposed = true })

onMounted(async () => {
  try {
    const first = await getPosts({ page: 1, per_page: perPage })
    const posts = [...first.items]
    // 固定首屏的页数上限；分页异常时不把部分结果当成完整归档。
    if (!Number.isSafeInteger(first.total_pages) || first.total_pages !== Math.ceil(first.total / perPage)) {
      throw new Error('归档页数异常')
    }
    for (let page = 2; page <= first.total_pages; page++) {
      if (disposed) return
      const next = await getPosts({ page, per_page: perPage })
      if (next.page !== page || !next.items.length) throw new Error('归档分页异常')
      posts.push(...next.items)
    }
    if (posts.length !== first.total) throw new Error('归档条数异常')
    if (new Set(posts.map(post => post.id)).size !== posts.length) throw new Error('归档文章重复')
    allPosts.value = posts
  } catch {
    loadError.value = '文章加载失败，请刷新页面重试'
  } finally {
    loading.value = false
  }
})
</script>

<style scoped>
.archive-page {
  padding: var(--space-3xl) 0;
}

.archive-page__header {
  margin-bottom: var(--space-xl);
}

.archive-page__label {
  font-size: 0.72rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--color-accent);
}

.archive-page__title {
  font-size: var(--fs-h1);
  margin: var(--space-xs) 0;
}

.archive-page__count {
  color: var(--color-text-muted);
  font-size: 0.85rem;
}

/* Loading */
.archive-page__loading {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.archive-page__skeleton {
  height: 48px;
  border-radius: var(--radius-md);
  border: 1px solid var(--glass-border);
}

/* Timeline */
.archive-page__timeline {
  position: relative;
  padding-left: 24px;
  border-left: 2px solid var(--color-border);
}

.archive-page__year-group {
  position: relative;
  margin-bottom: var(--space-xl);
}

.archive-page__year-group:last-child {
  margin-bottom: 0;
}

.archive-page__year-marker {
  display: flex;
  align-items: baseline;
  gap: var(--space-sm);
  margin-bottom: var(--space-lg);
  margin-left: -25px;
  position: sticky;
  top: calc(var(--header-height, 64px) + var(--space-sm));
  z-index: 5;
  padding: var(--space-sm) var(--space-md);
  background: var(--glass-card-bg, rgba(20, 20, 35, 0.8));
  backdrop-filter: blur(12px) saturate(1.5);
  -webkit-backdrop-filter: blur(12px) saturate(1.5);
  border-radius: var(--radius-full);
  border: 1px solid var(--glass-border);
  width: fit-content;
  transition: all var(--duration-fast) ease;
}

.archive-page__year-dot {
  width: 12px;
  height: 12px;
  border-radius: 50%;
  background: var(--color-accent);
  box-shadow: 0 0 12px var(--accent-tint-40);
  flex-shrink: 0;
}

.archive-page__year {
  font-family: var(--font-display);
  font-size: 2rem;
  font-weight: 700;
  letter-spacing: -0.02em;
  line-height: 1;
  color: var(--color-text-heading);
}

.archive-page__year-count {
  font-size: 0.66rem;
  letter-spacing: 0.14em;
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  opacity: 0.8;
}

.archive-page__month-group {
  margin-bottom: var(--space-lg);
}

.archive-page__month-header {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-bottom: var(--space-xs);
}

.archive-page__month-header::after {
  content: '';
  flex: 1;
  height: 1px;
  background: linear-gradient(90deg, var(--glass-border), transparent 85%);
}

.archive-page__month {
  font-size: 0.92rem;
  font-weight: 600;
  color: var(--color-text-heading);
  letter-spacing: 0.01em;
}

.archive-page__month-count {
  font-size: 0.72rem;
  color: var(--color-text-muted);
  background: var(--color-surface);
  padding: 2px 8px;
  border-radius: var(--radius-full);
  font-family: var(--font-mono);
}

.archive-page__posts {
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.archive-page__post {
  position: relative;
  display: flex;
  align-items: center;
  gap: var(--space-md);
  padding: 10px 14px 10px 12px;
  padding-right: 118px;
  border-radius: var(--radius-sm);
  text-decoration: none;
  color: var(--color-text);
  transition: all var(--duration-fast) ease;
  /* Scroll-triggered fade-in (browser supports animation-timeline: view()) */
  animation: archive-fade-in both;
  animation-timeline: view();
  animation-range: entry 0% cover 22%;
}

@keyframes archive-fade-in {
  from {
    opacity: 0;
    transform: translateX(-12px);
  }
  to {
    opacity: 1;
    transform: translateX(0);
  }
}

.archive-page__post::before {
  content: '';
  position: absolute;
  left: 0;
  top: 50%;
  width: 2px;
  height: 0;
  border-radius: 2px;
  background: var(--color-accent);
  transform: translateY(-50%);
  transition: height 0.25s var(--ease-out, ease);
}

.archive-page__post:hover {
  background: var(--color-surface-hover);
}

.archive-page__post:hover::before {
  height: 60%;
}

/* 悬停时右侧浮现封面缩略图，替代分类胶囊的位置 */
.archive-page__post-thumb {
  position: absolute;
  right: 12px;
  top: 50%;
  width: 96px;
  height: 54px;
  border-radius: 6px;
  object-fit: cover;
  pointer-events: none;
  opacity: 0;
  transform: translateY(-50%) translateX(6px) scale(0.94);
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.28);
  transition: opacity 0.25s ease, transform 0.35s var(--ease-out, ease);
  z-index: 2;
}

.archive-page__post:hover .archive-page__post-thumb {
  opacity: 1;
  transform: translateY(-50%) translateX(0) scale(1);
}

.archive-page__post:hover .archive-page__post-cat {
  opacity: 0;
}

.archive-page__post:hover .archive-page__post-title {
  color: var(--color-accent);
}

.archive-page__post-date {
  font-size: 0.78rem;
  font-family: var(--font-mono);
  color: var(--color-text-muted);
  flex-shrink: 0;
  min-width: 40px;
}

.archive-page__post-title {
  font-size: 0.9rem;
  color: var(--color-text);
  transition: color var(--duration-fast) ease;
  flex: 1;
  min-width: 0;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.archive-page__post-cat {
  font-size: 0.72rem;
  color: var(--color-accent);
  background: var(--accent-tint-10);
  padding: 2px 10px;
  border-radius: var(--radius-full);
  flex-shrink: 0;
  transition: opacity 0.2s ease;
}

.archive-page__empty {
  text-align: center;
  padding: var(--space-3xl);
  color: var(--color-text-muted);
}

.archive-page__empty-link {
  display: inline-flex;
  align-items: center;
  padding: 0.4rem 0.9rem;
  border: 1px solid var(--glass-border);
  border-radius: 999px;
  color: var(--color-accent);
  text-decoration: none;
  font-size: 0.85rem;
  transition: background 0.18s ease, border-color 0.18s ease;
}

.archive-page__empty-link:hover {
  background: var(--glass-card-bg);
  border-color: var(--color-accent);
}

.archive-page__error {
  text-align: center;
  padding: var(--space-3xl);
  color: #ef4444;
  font-size: 0.88rem;
}

@media (max-width: 768px) {
  .archive-page {
    padding: var(--space-xl) 0;
  }

  .archive-page__post {
    flex-wrap: wrap;
    gap: var(--space-xs);
    padding: 8px 10px;
  }

  .archive-page__post-thumb {
    display: none;
  }

  .archive-page__post-title {
    font-size: 0.85rem;
  }

  .archive-page__post-cat {
    margin-left: 44px;
  }
}

@media (max-width: 480px) {
  .archive-page__post-cat {
    margin-left: 0;
  }

  .archive-page__year-marker {
    gap: var(--space-sm);
    margin-left: -17px;
  }

  .archive-page__year {
    font-size: 1.5rem;
  }
}
</style>
