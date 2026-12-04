<template>
  <div class="admin-page__panel">
    <div class="apss-toolbar">
      <div class="apss-search">
        <svg class="apss-search__icon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg>
        <input
          v-model="query"
          class="apss-search__input"
          type="search"
          placeholder="搜索标题或分类…"
          aria-label="搜索文章"
          @keydown.esc="query = ''"
        />
        <button v-if="query" class="apss-search__clear" type="button" aria-label="清空搜索" @click="query = ''">&times;</button>
      </div>

      <div class="apss-seg" role="group" aria-label="按发布状态筛选">
        <button
          v-for="f in STATUS_FILTERS"
          :key="f.value"
          type="button"
          class="apss-seg__btn"
          :class="{ 'apss-seg__btn--active': statusFilter === f.value }"
          :aria-pressed="statusFilter === f.value"
          @click="statusFilter = f.value"
        >
          {{ f.label }}<span class="apss-seg__count">{{ filterCount(f.value) }}</span>
        </button>
      </div>

      <div class="apss-toolbar__right">
        <button class="admin-btn admin-btn--edit" @click="handleExportPosts">导出全部</button>
        <label class="admin-btn admin-btn--edit apss-import">
          导入
          <input type="file" accept=".zip" @change="handleImportPosts" />
        </label>
      </div>
    </div>

    <div v-if="selectedPostIds.size" class="apss-batch" role="status">
      <span class="apss-batch__count">已选 <strong>{{ selectedPostIds.size }}</strong> 篇</span>
      <button class="apss-batch__link" type="button" @click="clearSelection">取消选择</button>
      <span class="apss-batch__spacer" />
      <button class="admin-btn admin-btn--delete" type="button" @click="handleBatchDeletePosts">批量删除</button>
    </div>

    <div v-if="!postsLoaded" class="admin-page__loading">加载中...</div>
    <div v-else-if="postsError" class="admin-page__error">
      <p>加载失败</p>
      <button class="admin-page__retry" @click="loadPosts">重试</button>
    </div>
    <template v-else>
      <div class="admin-table-wrap">
        <table v-if="visiblePosts.length" class="admin-table apss-table">
          <thead>
            <tr>
              <th class="apss-th-check">
                <input
                  type="checkbox"
                  :checked="allVisibleSelected"
                  :indeterminate="someVisibleSelected && !allVisibleSelected"
                  aria-label="全选当前列表"
                  @change="toggleAllPosts"
                />
              </th>
              <th :aria-sort="ariaSort('title')">
                <button class="apss-sort" type="button" @click="toggleSort('title')">
                  标题<span class="apss-sort__arrow" :class="{ 'is-on': sortKey === 'title' }" aria-hidden="true">{{ arrowFor('title') }}</span>
                </button>
              </th>
              <th>分类</th>
              <th :aria-sort="ariaSort('status')">
                <button class="apss-sort" type="button" @click="toggleSort('status')">
                  状态<span class="apss-sort__arrow" :class="{ 'is-on': sortKey === 'status' }" aria-hidden="true">{{ arrowFor('status') }}</span>
                </button>
              </th>
              <th>精选</th>
              <th>首页排序</th>
              <th :aria-sort="ariaSort('published_at')">
                <button class="apss-sort" type="button" @click="toggleSort('published_at')">
                  发布日期<span class="apss-sort__arrow" :class="{ 'is-on': sortKey === 'published_at' }" aria-hidden="true">{{ arrowFor('published_at') }}</span>
                </button>
              </th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            <tr v-for="post in visiblePosts" :key="post.id" :class="{ 'apss-row--selected': selectedPostIds.has(post.id) }">
              <td class="apss-td-check">
                <input type="checkbox" :checked="selectedPostIds.has(post.id)" :aria-label="'选择「' + post.title + '」'" @change="togglePostSelect(post.id)" />
              </td>
              <td class="admin-table__title" :title="post.title">
                <RouterLink class="apss-title-link" :to="'/posts/' + post.slug"><span class="apss-title-clamp">{{ post.title }}</span></RouterLink>
              </td>
              <td data-label="分类">{{ post.category?.name ?? '-' }}</td>
              <td data-label="状态">
                <span class="admin-page__badge" :class="post.status === 'published' ? 'admin-page__badge--approved' : 'admin-page__badge--draft'">
                  {{ post.status === 'published' ? '已发布' : '草稿' }}
                </span>
              </td>
              <td data-label="精选">
                <label class="admin-toggle" :title="post.is_featured ? '取消精选' : '设为精选（显示在首页）'">
                  <input type="checkbox" :checked="post.is_featured" :aria-label="'精选：' + post.title" @change="toggleFeatured(post)" />
                  <span class="admin-toggle__track"><span class="admin-toggle__thumb"></span></span>
                </label>
              </td>
              <td data-label="首页排序">
                <input
                  class="apss-order"
                  type="number"
                  :value="post.featured_order || 0"
                  :disabled="!post.is_featured"
                  :title="post.is_featured ? '首页排序，数字越大越靠前' : '设为精选后可调整首页排序'"
                  :aria-label="'「' + post.title + '」首页排序'"
                  min="0"
                  max="999"
                  @change="updateFeaturedOrder(post, $event)"
                />
              </td>
              <td class="admin-table__date" data-label="发布日期">{{ formatDate(post.published_at) }}</td>
              <td class="admin-table__actions">
                <button class="admin-btn admin-btn--edit" @click="goEdit(post)">编辑</button>
                <button class="admin-btn admin-btn--delete" @click="emit('delete', 'post', post.id, post.title)">删除</button>
              </td>
            </tr>
          </tbody>
        </table>

        <div v-else class="apss-empty">
          <svg class="apss-empty__art" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.2" aria-hidden="true">
            <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/>
            <path d="M14 2v6h6"/>
            <path v-if="hasFilter" d="M9 13.5 11 16l4.5-5" />
            <path v-else d="M9 12h6M9 16h4" />
          </svg>
          <p class="apss-empty__title">{{ hasFilter ? '没有匹配的文章' : '还没有文章' }}</p>
          <p class="apss-empty__sub">{{ hasFilter ? '试试换个关键词，或把状态切回「全部」。' : '写一篇，让这个博客开张。' }}</p>
          <button v-if="hasFilter" class="admin-btn admin-btn--edit" type="button" @click="resetFilters">清空筛选</button>
          <button v-else class="admin-btn admin-btn--primary" type="button" @click="$router.push('/create-post')">写第一篇</button>
        </div>
      </div>

      <p v-if="visiblePosts.length" class="apss-foot">
        共 {{ posts.length }} 篇<template v-if="hasFilter">，筛选后 {{ visiblePosts.length }} 篇</template>
        <button v-if="hasFilter" class="apss-foot__reset" type="button" @click="resetFilters">清空筛选</button>
      </p>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { useRouter } from 'vue-router'
import { getAdminPosts, updatePost, batchDeletePosts, exportPosts, importPosts } from '@/api/admin'
import { safeCall } from '@/api/http'
import { useToastStore } from '@/stores/toast'
import type { PostSummary } from '@/types/blog'

const toast = useToastStore()
const router = useRouter()

const emit = defineEmits<{
  delete: [type: string, id: number, name: string]
}>()

const posts = ref<PostSummary[]>([])
const postsLoaded = ref(false)
const postsError = ref(false)

const query = ref('')
const statusFilter = ref<'all' | 'published' | 'draft'>('all')
const STATUS_FILTERS = [
  { value: 'all', label: '全部' },
  { value: 'published', label: '已发布' },
  { value: 'draft', label: '草稿' },
] as const

const sortKey = ref<'published_at' | 'title' | 'status'>('published_at')
const sortDir = ref<'asc' | 'desc'>('desc')

const selectedPostIds = ref<Set<number>>(new Set())

const hasFilter = computed(() => query.value.trim() !== '' || statusFilter.value !== 'all')

/** 时间戳，缺失时退化为 0（草稿没有发布时间） */
function timeOf(post: PostSummary) {
  const raw = post.published_at || post.updated_at
  if (!raw) return 0
  const t = Date.parse(raw)
  return Number.isNaN(t) ? 0 : t
}

function filterCount(value: 'all' | 'published' | 'draft') {
  if (value === 'all') return posts.value.length
  return posts.value.filter(p => p.status === value).length
}

const visiblePosts = computed(() => {
  const q = query.value.trim().toLowerCase()
  const dir = sortDir.value === 'asc' ? 1 : -1
  const list = posts.value.filter(post => {
    if (statusFilter.value !== 'all' && post.status !== statusFilter.value) return false
    if (!q) return true
    const haystack = (post.title + ' ' + (post.category?.name ?? '')).toLowerCase()
    return haystack.includes(q)
  })
  return list.slice().sort((a, b) => {
    if (sortKey.value === 'title') return a.title.localeCompare(b.title, 'zh-CN') * dir
    if (sortKey.value === 'status') {
      const rank = (s: string) => (s === 'published' ? 0 : 1)
      return (rank(a.status) - rank(b.status) || a.title.localeCompare(b.title, 'zh-CN')) * dir
    }
    return (timeOf(a) - timeOf(b) || a.title.localeCompare(b.title, 'zh-CN')) * dir
  })
})

function ariaSort(key: typeof sortKey.value) {
  if (sortKey.value !== key) return 'none'
  return sortDir.value === 'asc' ? 'ascending' : 'descending'
}

function arrowFor(key: typeof sortKey.value) {
  if (sortKey.value !== key) return '↕'
  return sortDir.value === 'asc' ? '↑' : '↓'
}

function toggleSort(key: typeof sortKey.value) {
  if (sortKey.value === key) {
    sortDir.value = sortDir.value === 'asc' ? 'desc' : 'asc'
    return
  }
  sortKey.value = key
  sortDir.value = key === 'published_at' ? 'desc' : 'asc'
}

function resetFilters() {
  query.value = ''
  statusFilter.value = 'all'
}

const allVisibleSelected = computed(
  () => visiblePosts.value.length > 0 && visiblePosts.value.every(p => selectedPostIds.value.has(p.id))
)
const someVisibleSelected = computed(() => visiblePosts.value.some(p => selectedPostIds.value.has(p.id)))

function togglePostSelect(id: number) {
  const next = new Set(selectedPostIds.value)
  if (next.has(id)) next.delete(id)
  else next.add(id)
  selectedPostIds.value = next
}

function toggleAllPosts() {
  const next = new Set(selectedPostIds.value)
  if (allVisibleSelected.value) visiblePosts.value.forEach(p => next.delete(p.id))
  else visiblePosts.value.forEach(p => next.add(p.id))
  selectedPostIds.value = next
}

function clearSelection() {
  selectedPostIds.value = new Set()
}

function onGlobalKeydown(e: KeyboardEvent) {
  if (e.key === 'Escape' && selectedPostIds.value.size) clearSelection()
}

onMounted(() => window.addEventListener('keydown', onGlobalKeydown))
onBeforeUnmount(() => window.removeEventListener('keydown', onGlobalKeydown))

async function loadPosts() {
  postsLoaded.value = false
  postsError.value = false
  const result = await safeCall(() => getAdminPosts(), [] as PostSummary[])
  posts.value = result
  postsLoaded.value = true
}

async function toggleFeatured(post: PostSummary) {
  try {
    await updatePost(post.id, { is_featured: !post.is_featured })
    post.is_featured = !post.is_featured
    if (post.is_featured && !post.featured_order) {
      post.featured_order = 0
    }
  } catch {
    toast.error('切换精选状态失败，请稍后重试')
  }
}

async function updateFeaturedOrder(post: PostSummary, e: Event) {
  const order = parseInt((e.target as HTMLInputElement).value, 10) || 0
  try {
    await updatePost(post.id, { featured_order: order })
    post.featured_order = order
    toast.success('首页排序已更新')
  } catch {
    toast.error('排序更新失败')
  }
}

async function handleBatchDeletePosts() {
  const ids = [...selectedPostIds.value]
  if (!ids.length) return
  try {
    await batchDeletePosts(ids)
    clearSelection()
    await loadPosts()
  } catch {
    toast.error('批量删除失败，请稍后重试')
  }
}

function goEdit(post: PostSummary) {
  router.push('/edit-post/' + post.slug)
}

async function handleExportPosts() {
  try {
    const blob = await exportPosts()
    const url = URL.createObjectURL(blob)
    const a = document.createElement('a')
    a.href = url
    a.download = 'blog_posts.zip'
    a.click()
    URL.revokeObjectURL(url)
  } catch {
    toast.error('导出失败，请稍后重试')
  }
}

async function handleImportPosts(event: Event) {
  const target = event.target as HTMLInputElement
  const file = target.files?.[0]
  if (!file) return
  try {
    await importPosts(file)
    await loadPosts()
  } catch {
    toast.error('导入失败，请检查文件格式是否正确')
  } finally {
    target.value = ''
  }
}

function formatDate(dateStr: string) {
  if (!dateStr) return '—'
  const d = new Date(dateStr)
  if (Number.isNaN(d.getTime())) return '—'
  return d.toLocaleDateString('zh-CN', { year: 'numeric', month: '2-digit', day: '2-digit' })
}

loadPosts()
</script>

<style scoped>
.apss-toolbar {
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
  margin-bottom: var(--space-lg);
}

.apss-toolbar__right {
  display: flex;
  align-items: center;
  gap: var(--space-sm);
  margin-left: auto;
}

.apss-import input {
  display: none;
}

/* 搜索框 */
.apss-search {
  position: relative;
  display: flex;
  align-items: center;
  flex: 0 1 260px;
  min-width: 170px;
  height: 36px;
  padding: 0 30px 0 32px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  background: var(--glass-bg-08);
  transition: border-color var(--duration-fast) ease, box-shadow var(--duration-fast) ease;
}

.apss-search:focus-within {
  border-color: var(--color-accent);
  box-shadow: 0 0 0 3px var(--accent-tint-12);
}

.apss-search__icon {
  position: absolute;
  left: 10px;
  color: var(--color-text-muted);
  pointer-events: none;
}

.apss-search__input {
  width: 100%;
  border: none;
  outline: none;
  background: none;
  font: inherit;
  font-size: 0.85rem;
  color: var(--color-text);
}

.apss-search__input::placeholder {
  color: var(--color-text-muted);
}

.apss-search__input::-webkit-search-cancel-button {
  display: none;
}

.apss-search__clear {
  position: absolute;
  right: 5px;
  width: 20px;
  height: 20px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border: none;
  border-radius: 50%;
  background: none;
  color: var(--color-text-muted);
  font-size: 1rem;
  line-height: 1;
  cursor: pointer;
  transition: background var(--duration-fast) ease, color var(--duration-fast) ease;
}

.apss-search__clear:hover {
  background: var(--glass-bg-12);
  color: var(--color-text);
}

/* 状态分段筛选 */
.apss-seg {
  display: inline-flex;
  align-items: center;
  gap: 2px;
  padding: 3px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  background: var(--glass-bg-03);
}

.apss-seg__btn {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  padding: 5px 10px;
  border: none;
  border-radius: calc(var(--radius-sm) - 2px);
  background: none;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 0.8rem;
  font-weight: 500;
  white-space: nowrap;
  cursor: pointer;
  transition: background var(--duration-fast) ease, color var(--duration-fast) ease;
}

.apss-seg__btn:hover {
  color: var(--color-text);
  background: var(--glass-bg-08);
}

.apss-seg__btn--active,
.apss-seg__btn--active:hover {
  color: var(--color-accent);
  background: var(--accent-tint-12);
}

.apss-seg__count {
  min-width: 16px;
  padding: 0 5px;
  border-radius: 99px;
  background: var(--glass-bg-08);
  font-size: 0.68rem;
  font-variant-numeric: tabular-nums;
  text-align: center;
}

.apss-seg__btn--active .apss-seg__count {
  background: var(--accent-tint-20);
}

/* 批量操作条 */
.apss-batch {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
  margin-bottom: var(--space-md);
  padding: 8px 12px;
  border: 1px solid var(--accent-tint-25);
  border-left: 3px solid var(--color-accent);
  border-radius: var(--radius-sm);
  background: var(--accent-tint-06);
  color: var(--color-text-soft);
  font-size: 0.82rem;
}

.apss-batch__count strong {
  color: var(--color-accent);
  font-variant-numeric: tabular-nums;
}

.apss-batch__link {
  padding: 0;
  border: none;
  background: none;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 0.78rem;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
  transition: color var(--duration-fast) ease;
}

.apss-batch__link:hover {
  color: var(--color-text);
}

.apss-batch__spacer {
  flex: 1;
}

/* 表头排序 */
.apss-sort {
  display: inline-flex;
  align-items: center;
  gap: 4px;
  padding: 0;
  border: none;
  background: none;
  color: inherit;
  font: inherit;
  font-weight: 600;
  cursor: pointer;
  transition: color var(--duration-fast) ease;
}

.apss-sort:hover {
  color: var(--color-accent);
}

.apss-sort__arrow {
  font-size: 0.72em;
  line-height: 1;
  opacity: 0.45;
}

.apss-sort__arrow.is-on {
  color: var(--color-accent);
  opacity: 1;
}

/* 首页排序输入 */
.apss-order {
  width: 52px;
  padding: 4px 6px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  background: var(--glass-bg-12);
  color: var(--color-text);
  font: inherit;
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
  transition: border-color var(--duration-fast) ease, opacity var(--duration-fast) ease;
}

.apss-order:focus {
  outline: none;
  border-color: var(--color-accent);
}

.apss-order:disabled {
  opacity: 0.35;
  cursor: not-allowed;
}

/* 8 列比原 7 列更挤，收紧单元格内边距让 1280 宽屏不出现横向滚动 */
.admin-table.apss-table th,
.admin-table.apss-table td {
  padding: 11px 12px;
}

.admin-table.apss-table .admin-table__title {
  max-width: 320px;
}

/* 标题最多两行，超出省略；配合 title 属性做悬停提示 */
.apss-title-clamp {
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
  white-space: normal;
  line-height: 1.45;
}

.apss-th-check,
.apss-td-check {
  width: 38px;
  padding-right: 0 !important;
}

.apss-row--selected td {
  background: var(--accent-tint-06);
}

.apss-title-link {
  color: inherit;
  text-decoration: none;
  transition: color var(--duration-fast) ease;
}

.apss-title-link:hover {
  color: var(--color-accent);
  text-decoration: underline;
  text-underline-offset: 3px;
}

/* 空态 */
.apss-empty {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: 44px 20px 40px;
  text-align: center;
}

.apss-empty__art {
  color: var(--color-text-muted);
  opacity: 0.5;
  margin-bottom: 6px;
}

.apss-empty__title {
  margin: 0;
  color: var(--color-text-heading);
  font-size: 0.95rem;
  font-weight: 600;
}

.apss-empty__sub {
  margin: 0;
  color: var(--color-text-muted);
  font-size: 0.8rem;
}

.apss-empty .admin-btn {
  margin-top: 10px;
}

/* 底部统计 */
.apss-foot {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
  margin: var(--space-sm) 0 0;
  color: var(--color-text-muted);
  font-size: 0.78rem;
  font-variant-numeric: tabular-nums;
}

.apss-foot__reset {
  padding: 0;
  border: none;
  background: none;
  color: var(--color-accent);
  font: inherit;
  font-size: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
  cursor: pointer;
}

@media (max-width: 768px) {
  .apss-toolbar {
    flex-direction: column;
    align-items: stretch;
    gap: 10px;
  }

  .apss-search {
    flex: 1 1 auto;
    min-width: 0;
  }

  .apss-seg {
    justify-content: space-between;
  }

  .apss-seg__btn {
    flex: 1;
    justify-content: center;
  }

  .apss-toolbar__right {
    margin-left: 0;
    justify-content: flex-end;
  }

  .apss-order {
    width: 64px;
  }

  /* 勾选框挪到卡片右上角，标题占满整行 */
  .apss-table tbody tr {
    position: relative;
  }

  .apss-td-check {
    position: absolute;
    top: 11px;
    right: 12px;
    width: auto;
    padding: 0 !important;
    z-index: 1;
  }

  .apss-td-check input {
    width: 18px;
    height: 18px;
  }

  .admin-page .admin-table.apss-table td.admin-table__title {
    padding-right: 30px;
  }

  /* 窄屏卡片模式下标题完整换行显示，不要两行截断 */
  .admin-table.apss-table .admin-table__title {
    max-width: none;
    white-space: normal;
    overflow: visible;
    text-overflow: clip;
    word-break: break-word;
  }

  .apss-title-clamp {
    display: block;
    -webkit-line-clamp: unset;
    overflow: visible;
  }

  .apss-foot {
    justify-content: flex-start;
  }
}

@media (prefers-reduced-motion: reduce) {
  .apss-search,
  .apss-seg__btn,
  .apss-search__clear,
  .apss-sort,
  .apss-order,
  .apss-title-link {
    transition: none;
  }
}
</style>
