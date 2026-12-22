<template>
  <section class="posts-page">
    <div class="container posts-page__wrap">
      <header class="posts-page__header">
        <h1 class="posts-page__title">文章列表</h1>
        <SearchBar @search="handleSearch" />
      </header>

      <div v-if="categories.length" class="posts-page__filters" role="group" aria-label="按分类筛选">
        <button
          type="button"
          class="posts-page__filter-btn"
          :aria-pressed="!activeCategory"
          @click="navigate({ category: undefined })"
        >全部分类</button>
        <button
          v-for="cat in categories"
          :key="cat.id"
          type="button"
          class="posts-page__filter-btn"
          :aria-pressed="activeCategory === cat.slug"
          @click="navigate({ category: cat.slug })"
        >{{ cat.name }}</button>
      </div>
      <ErrorBanner
        v-else-if="categoryError"
        visible
        role="alert"
        title="分类加载失败"
        description="可以继续浏览文章，或重试加载分类。"
        @retry="loadCategories"
      />

      <div class="posts-page__summary">
        <span v-if="activeTag">标签：{{ tagName }}</span>
        <span v-if="activeCategory">分类：{{ categoryName }}</span>
        <button
          v-if="activeTag || activeCategory"
          type="button"
          class="posts-page__reset"
          @click="navigate({ tag: undefined, category: undefined })"
        >清除筛选</button>
        <span class="posts-page__count" role="status">
          <template v-if="result">共 {{ result.total }} 篇文章</template>
          <template v-else-if="!loadError">正在加载文章…</template>
        </span>
      </div>

      <ErrorBanner
        v-if="loadError"
        visible
        role="alert"
        title="文章加载失败"
        description="请检查网络连接后重试。"
        @retry="retry++"
      />
      <div v-else-if="!result" class="posts-page__grid" aria-hidden="true">
        <SkeletonCard v-for="n in 6" :key="n" />
      </div>
      <EmptyState
        v-else-if="!result.items.length"
        icon="archive"
        :title="activeTag || activeCategory ? '没有找到匹配的文章' : '还没有发布文章'"
      />
      <template v-else>
        <div class="posts-page__grid">
          <PostCard
            v-for="(post, idx) in result.items"
            :key="post.id"
            :post="post"
            :index="idx"
          />
        </div>
        <Pagination
          :page="currentPage"
          :total-pages="result.total_pages"
          @change="navigate({ page: $event })"
        />
      </template>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref, watch } from 'vue'
import { useRoute, useRouter, type LocationQuery, type LocationQueryRaw } from 'vue-router'
import { markPageReady } from '@/composables/usePageReady'
import PostCard from '@/components/blog/PostCard.vue'
import SearchBar from '@/components/blog/SearchBar.vue'
import EmptyState from '@/components/common/EmptyState.vue'
import ErrorBanner from '@/components/common/ErrorBanner.vue'
import SkeletonCard from '@/components/common/SkeletonCard.vue'
import Pagination from '@/components/common/Pagination.vue'
import { getPosts, getCategories } from '@/api/blog'
import type { Category, PaginatedResponse, PostSummary } from '@/types/blog'

const route = useRoute()
const router = useRouter()
const categories = ref<Category[]>([])
const categoryError = ref(false)
const result = ref<PaginatedResponse<PostSummary>>()
const loadError = ref(false)
const retry = ref(0)

function queryText(value: LocationQuery[string]) {
  return (Array.isArray(value) ? value[0] : value)?.trim() || undefined
}

const activeTag = computed(() => queryText(route.query.tag))
const activeCategory = computed(() => queryText(route.query.category))
const currentPage = computed(() => {
  const raw = queryText(route.query.page)
  const page = Number(raw)
  return raw && /^[0-9]+$/.test(raw) && Number.isSafeInteger(page) && page > 0 ? page : 1
})
const categoryName = computed(() =>
  categories.value.find(cat => cat.slug === activeCategory.value)?.name || activeCategory.value,
)
const tagName = computed(() =>
  result.value?.items[0]?.tags.find(tag => tag.slug === activeTag.value)?.name || activeTag.value,
)

function handleSearch(query: string) {
  if (query.trim()) router.push({ path: '/search', query: { q: query.trim() } })
}

// 切换条件时回到首页；翻页时只覆盖页码，保留其它查询参数。
function navigate(changes: LocationQueryRaw) {
  router.push({ query: { ...route.query, page: undefined, ...changes } })
}

async function loadCategories() {
  categoryError.value = false
  try {
    categories.value = await getCategories()
  } catch {
    categoryError.value = true
  }
}

onMounted(loadCategories)

watch([activeTag, activeCategory, currentPage, retry], async ([tag, category, page], _, onCleanup) => {
  let stale = false
  onCleanup(() => { stale = true })
  result.value = undefined
  loadError.value = false
  try {
    const data = await getPosts({ tag, category, page, per_page: 12 })
    if (stale) return
    const lastPage = Math.max(1, data.total_pages)
    if (page > lastPage) {
      // 删除文章后旧链接可能越界，替换失效页而不增加一条历史。
      await router.replace({ query: { ...route.query, page: lastPage > 1 ? lastPage : undefined } })
      return
    }
    result.value = data
  } catch {
    if (stale) return
    loadError.value = true
  }
  markPageReady()
}, { immediate: true })
</script>

<style scoped>
.posts-page {
  padding: var(--space-xl) 0;
}

@media (min-width: 769px) {
  .posts-page__wrap {
    width: min(1600px, calc(100% - 48px));
  }

  .posts-page__header {
    grid-template-columns: 1fr minmax(280px, 38%);
  }
}

.posts-page__wrap > .posts-page__header {
  position: relative;
  display: grid;
  align-items: center;
  gap: var(--space-md);
  margin-bottom: var(--space-lg);
  z-index: 2; /* 搜索建议位于筛选和卡片上方 */
}

.posts-page__title {
  font-family: var(--font-display);
  font-size: var(--fs-h1);
  color: var(--color-text-heading);
  margin: 0;
}

.posts-page__filters,
.posts-page__summary {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: var(--space-sm) var(--space-md);
  overflow-wrap: anywhere;
}

.posts-page__filters {
  border-bottom: 1px solid var(--color-border);
}

.posts-page__filter-btn,
.posts-page__reset {
  min-height: 44px;
  min-width: 44px;
  padding: 0;
  background: none;
  border: 0;
  color: var(--color-text);
  cursor: pointer;
  font-size: 0.9rem;
}

.posts-page__filter-btn:hover,
.posts-page__filter-btn[aria-pressed="true"] {
  color: var(--color-accent);
  box-shadow: inset 0 -2px currentColor;
}

.posts-page__summary {
  min-height: 44px;
  margin: var(--space-sm) 0 var(--space-md);
  font-size: 0.875rem;
  color: var(--color-text);
}

.posts-page__reset {
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

.posts-page__count {
  color: var(--color-text-muted);
  margin-left: auto;
}

.posts-page__grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(min(260px, 100%), 1fr));
  gap: var(--space-md);
}

@media (max-width: 640px) {
  .posts-page {
    padding: var(--space-lg) 0;
  }

  .posts-page__header {
    margin-bottom: var(--space-md);
  }
}
</style>
