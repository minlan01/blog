<template>
  <section class="stats-page">
    <div class="container">
      <header class="stats-page__header">
        <button class="stats-page__back" @click="$router.push('/admin')">&larr; 返回管理</button>
        <span class="stats-page__label">STATISTICS</span>
        <h1 class="stats-page__title">站点统计</h1>
      </header>

      <div v-if="loadError" class="stats-page__error">{{ loadError }}</div>

      <!-- Overview cards -->
      <div class="stats-page__overview" v-if="!loadError">
        <div class="stats-page__stat-card" v-for="stat in overviewStats" :key="stat.label">
          <div class="stats-page__stat-icon" v-html="stat.icon"></div>
          <div class="stats-page__stat-info">
            <span class="stats-page__stat-value">{{ stat.value }}</span>
            <span class="stats-page__stat-label">{{ stat.label }}</span>
          </div>
        </div>
      </div>

      <!-- Content breakdown -->
      <div class="stats-page__content-stats" v-if="stats">
        <h2 class="stats-page__section-title">内容概况</h2>
        <div class="stats-page__content-grid">
          <div class="stats-page__content-item" v-for="item in contentStats" :key="item.label">
            <span class="stats-page__content-value">{{ item.value }}</span>
            <span class="stats-page__content-label">{{ item.label }}</span>
          </div>
        </div>
      </div>

      <!-- Trend chart -->
      <section class="stats-page__chart-section" aria-labelledby="trend-title">
        <div class="stats-page__section-head">
          <h2 id="trend-title" class="stats-page__section-title">访问趋势</h2>
          <div class="stats-page__range" role="group" aria-label="选择统计区间">
            <button
              v-for="opt in RANGE_OPTIONS"
              :key="opt.days"
              type="button"
              class="stats-page__range-btn"
              :class="{ 'stats-page__range-btn--active': days === opt.days }"
              :aria-pressed="days === opt.days"
              @click="setRange(opt.days)"
            >{{ opt.label }}</button>
          </div>
        </div>

        <div v-if="trendLoading" class="stats-page__chart-skeleton skeleton-shimmer"></div>

        <template v-else-if="trend.length">
          <div class="stats-page__chart">
            <div class="stats-page__axis" aria-hidden="true">
              <span v-for="tick in axisTicks" :key="tick" class="stats-page__axis-tick">{{ tick }}</span>
            </div>
            <div class="stats-page__plot">
              <div class="stats-page__gridlines" aria-hidden="true">
                <span v-for="i in 3" :key="i" class="stats-page__gridline"></span>
              </div>
              <div class="stats-page__plot-bars">
                <div
                  v-for="(day, i) in trend"
                  :key="day.date"
                  class="stats-page__trend-bar"
                  :class="{ 'stats-page__trend-bar--hover': hoverIdx === i }"
                  @mouseenter="hoverIdx = i"
                  @mouseleave="hoverIdx = -1"
                  @focus="hoverIdx = i"
                  @blur="hoverIdx = -1"
                  tabindex="0"
                  :aria-label="`${day.date} 访问 ${day.count} 次`"
                >
                  <span class="stats-page__trend-fill" :style="{ height: barPct(day.count) + '%' }"></span>
                  <span v-if="hoverIdx === i" class="stats-page__tip">
                    <b>{{ day.count }}</b> 次
                    <em>{{ day.date.slice(5) }}</em>
                  </span>
                </div>
              </div>
            </div>
          </div>
          <div class="stats-page__xaxis" aria-hidden="true">
            <span
              v-for="(day, i) in trend"
              :key="'x' + day.date"
              class="stats-page__xlabel"
              :class="{ 'stats-page__xlabel--show': showXLabel(i) }"
            >{{ day.date.slice(5) }}</span>
          </div>

          <div class="stats-page__trend-summary">
            <div class="stats-page__summary-item">
              <span class="stats-page__summary-value">{{ formatNumber(rangeTotals.views) }}</span>
              <span class="stats-page__summary-label">近 {{ days }} 天访问</span>
            </div>
            <div class="stats-page__summary-item">
              <span class="stats-page__summary-value">{{ formatNumber(uniqueVisitors) }}</span>
              <span class="stats-page__summary-label">独立访客</span>
            </div>
            <div class="stats-page__summary-item">
              <span class="stats-page__summary-value">{{ rangeTotals.perDay }}</span>
              <span class="stats-page__summary-label">日均访问</span>
            </div>
            <div class="stats-page__summary-item">
              <span class="stats-page__summary-value">{{ rangeTotals.peak }}</span>
              <span class="stats-page__summary-label">单日峰值</span>
            </div>
          </div>
        </template>

        <div v-else class="stats-page__chart-placeholder">
          <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="22 12 18 12 15 21 9 3 6 12 2 12"/></svg>
          <span>近 {{ days }} 天还没有访问记录，有访客后这里会显示趋势</span>
        </div>
      </section>

      <div class="stats-page__grid">
        <!-- Top Pages -->
        <section class="stats-page__panel" aria-labelledby="pages-title">
          <div class="stats-page__section-head">
            <h2 id="pages-title" class="stats-page__section-title">页面排行</h2>
            <span class="stats-page__section-sub">近 {{ days }} 天 · 前 10</span>
          </div>
          <ul v-if="topPages.length" class="stats-page__pages">
            <li v-for="(page, i) in topPages" :key="page.path" class="stats-page__page">
              <span class="stats-page__page-no">{{ String(i + 1).padStart(2, '0') }}</span>
              <div class="stats-page__page-main">
                <RouterLink v-if="page.internal" :to="page.path" class="stats-page__page-label">{{ page.label }}</RouterLink>
                <a v-else :href="page.path" class="stats-page__page-label" target="_blank" rel="noopener">{{ page.label }}</a>
                <span class="stats-page__page-path">{{ page.path }}</span>
              </div>
              <span class="stats-page__page-bar" aria-hidden="true">
                <span class="stats-page__page-fill" :style="{ width: pagePct(page.count) + '%' }"></span>
              </span>
              <span class="stats-page__page-count">{{ page.count }}</span>
            </li>
          </ul>
          <p v-else class="stats-page__empty-note">还没有页面访问记录</p>
        </section>

        <!-- Device breakdown -->
        <section class="stats-page__panel" aria-labelledby="device-title">
          <h2 id="device-title" class="stats-page__section-title">设备分布</h2>
          <div class="stats-page__bars">
            <div v-for="device in devices" :key="device.name" class="stats-page__bar-item">
              <div class="stats-page__bar-header">
                <span class="stats-page__bar-name">{{ device.name }}</span>
                <span class="stats-page__bar-pct">{{ device.pct }}%<span v-if="device.count !== null" class="stats-page__bar-count"> · {{ device.count }}</span></span>
              </div>
              <div class="stats-page__bar-track">
                <div class="stats-page__bar-fill" :style="{ width: device.pct + '%' }"></div>
              </div>
            </div>
          </div>
        </section>

        <!-- Browser breakdown -->
        <section class="stats-page__panel" aria-labelledby="browser-title">
          <h2 id="browser-title" class="stats-page__section-title">浏览器分布</h2>
          <div class="stats-page__bars">
            <div v-for="br in browsers" :key="br.name" class="stats-page__bar-item">
              <div class="stats-page__bar-header">
                <span class="stats-page__bar-name">{{ br.name }}</span>
                <span class="stats-page__bar-pct">{{ br.pct }}%<span v-if="br.count !== null" class="stats-page__bar-count"> · {{ br.count }}</span></span>
              </div>
              <div class="stats-page__bar-track">
                <div class="stats-page__bar-fill" :style="{ width: br.pct + '%' }"></div>
              </div>
            </div>
          </div>
        </section>

        <!-- Referrer sources -->
        <section class="stats-page__panel" aria-labelledby="ref-title">
          <h2 id="ref-title" class="stats-page__section-title">来源分布</h2>
          <ul v-if="referrers.length" class="stats-page__refs">
            <li v-for="ref in referrers" :key="ref.source" class="stats-page__ref">
              <span class="stats-page__ref-source" :title="ref.source">{{ ref.source }}</span>
              <span class="stats-page__ref-bar" aria-hidden="true">
                <span class="stats-page__ref-fill" :style="{ width: refPct(ref.visitors) + '%' }"></span>
              </span>
              <span class="stats-page__ref-count">{{ ref.visitors }}</span>
            </li>
          </ul>
          <p v-else class="stats-page__empty-note">还没有来源数据</p>
        </section>
      </div>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getStats, type SiteStats } from '@/api/blog'
import { http } from '@/api/http'

interface TrendDay { date: string; count: number }

const stats = ref<SiteStats | null>(null)
const loading = ref(true)
const loadError = ref('')

const days = ref(30)
const RANGE_OPTIONS = [
  { days: 7, label: '7 天' },
  { days: 30, label: '30 天' },
  { days: 90, label: '90 天' },
]

const trackStats = ref<any>(null)
const trendLoading = ref(true)
const hoverIdx = ref(-1)

function formatNumber(n: number): string {
  if (n >= 10000) return (n / 10000).toFixed(1) + 'w'
  if (n >= 1000) return n.toLocaleString()
  return String(n)
}

function formatWords(n: number): string {
  if (n >= 10000) return (n / 10000).toFixed(1) + ' 万字'
  if (n >= 1000) return (n / 1000).toFixed(1) + 'k 字'
  return n + ' 字'
}

const overviewStats = computed(() => {
  if (!stats.value) return []
  const s = stats.value
  return [
    { label: '文章', value: formatNumber(s.posts), icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/><line x1="16" y1="13" x2="8" y2="13"/><line x1="16" y1="17" x2="8" y2="17"/></svg>' },
    { label: '总浏览', value: formatNumber(s.total_views), icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>' },
    { label: '评论', value: formatNumber(s.comments), icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><path d="M21 15a2 2 0 0 1-2 2H7l-4 4V5a2 2 0 0 1 2-2h14a2 2 0 0 1 2 2z"/></svg>' },
    { label: '总字数', value: formatWords(s.total_words), icon: '<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5"><polyline points="23 6 13.5 15.5 8.5 10.5 1 18"/><polyline points="17 6 23 6 23 12"/></svg>' },
  ]
})

const contentStats = computed(() => {
  if (!stats.value) return []
  const s = stats.value
  return [
    { label: '分类', value: s.categories },
    { label: '标签', value: s.tags },
    { label: '留言', value: s.messages },
    { label: '友链', value: s.friend_links },
    { label: '用户', value: s.users },
  ]
})

/* 后端 trend 只返回有数据的日期，这里补零成连续区间 */
const trend = computed<TrendDay[]>(() => {
  const raw: TrendDay[] = Array.isArray(trackStats.value?.trend) ? trackStats.value.trend : []
  const byDate = new Map<string, number>()
  for (const d of raw) byDate.set(String(d.date).slice(0, 10), Number(d.count) || 0)

  const out: TrendDay[] = []
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  for (let i = days.value - 1; i >= 0; i--) {
    const d = new Date(today.getTime() - i * 86400000)
    const key = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`
    out.push({ date: key, count: byDate.get(key) ?? 0 })
  }
  return out
})

const maxTrend = computed(() => Math.max(1, ...trend.value.map(d => d.count)))

const axisTicks = computed(() => {
  const max = maxTrend.value
  return [max, Math.round(max / 2), 0].map(n => String(n))
})

const rangeTotals = computed(() => {
  const views = trend.value.reduce((s, d) => s + d.count, 0)
  const peak = trend.value.reduce((m, d) => Math.max(m, d.count), 0)
  return { views, peak, perDay: (views / Math.max(days.value, 1)).toFixed(1) }
})

const uniqueVisitors = computed(() => Number(trackStats.value?.unique_visitors) || 0)

function barPct(count: number): number {
  if (!count) return 0
  return Math.max(2, Math.round((count / maxTrend.value) * 100))
}

function showXLabel(i: number): boolean {
  const n = trend.value.length
  if (!n) return false
  if (i === n - 1) return true
  const step = Math.ceil(n / 6)
  return i % step === 0
}

const _pageLabels: Record<string, string> = {
  '/': '首页', '/posts': '文章列表', '/about': '关于', '/archive': '归档',
  '/link': '友链', '/tags': '标签', '/message-board': '留言板', '/search': '搜索',
  '/category': '分类', '/admin': '后台', '/profile': '个人中心', '/ai-chat': 'AI 对话',
}

function pageLabel(path: string): string {
  if (_pageLabels[path]) return _pageLabels[path]
  if (path.startsWith('/posts/')) return '文章详情'
  if (path.startsWith('/category/')) return '分类页'
  return path
}

const topPages = computed(() => {
  const rows: any[] = Array.isArray(trackStats.value?.top_pages) ? trackStats.value.top_pages : []
  return rows.map((p) => ({
    path: String(p.path),
    label: pageLabel(String(p.path)),
    count: Number(p.count) || 0,
    internal: String(p.path).startsWith('/') && !String(p.path).startsWith('/admin'),
  }))
})

const maxPageCount = computed(() => Math.max(1, ...topPages.value.map(p => p.count)))

function pagePct(count: number): number {
  return Math.max(4, Math.round((count / maxPageCount.value) * 100))
}

const devices = computed(() => {
  const rows: any[] = Array.isArray(trackStats.value?.devices) ? trackStats.value.devices : []
  if (!rows.length) return [{ name: '暂无数据', pct: 0, count: null }]
  return rows.map(d => ({ name: d.name, pct: d.pct, count: d.count ?? null }))
})

const browsers = computed(() => {
  const rows: any[] = Array.isArray(trackStats.value?.browsers) ? trackStats.value.browsers : []
  if (!rows.length) return [{ name: '暂无数据', pct: 0, count: null }]
  return rows.map(b => ({ name: b.name, pct: b.pct, count: b.count ?? null }))
})

const referrers = computed(() => {
  const rows: any[] = Array.isArray(trackStats.value?.referrers) ? trackStats.value.referrers : []
  if (!rows.length) return []
  return rows.map(r => ({ source: r.source || '直接访问', visitors: r.count }))
})

const maxRef = computed(() => Math.max(1, ...referrers.value.map(r => r.visitors)))

function refPct(v: number): number {
  return Math.max(4, Math.round((v / maxRef.value) * 100))
}

async function loadTrackStats() {
  trendLoading.value = true
  try {
    const { data } = await http.get(`/track/stats?days=${days.value}`)
    trackStats.value = data
  } catch {
    // 非致命
  } finally {
    trendLoading.value = false
  }
}

function setRange(n: number) {
  if (days.value === n) return
  days.value = n
  hoverIdx.value = -1
  loadTrackStats()
}

onMounted(async () => {
  try {
    stats.value = await getStats()
  } catch {
    loadError.value = '统计加载失败，请刷新页面重试'
  } finally {
    loading.value = false
  }
  loadTrackStats()
})
</script>

<style scoped>
.stats-page {
  padding: var(--space-3xl) 0;
}

.stats-page__error {
  text-align: center;
  padding: var(--space-xl);
  color: var(--error-main, #e74c3c);
  font-size: 0.92rem;
  background: var(--glass-bg-strong);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  margin-bottom: var(--space-xl);
}

.stats-page__header {
  margin-bottom: var(--space-xl);
}

.stats-page__back {
  display: inline-block;
  font-size: 0.82rem;
  font-weight: 500;
  color: var(--color-text-muted);
  background: none;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  padding: 6px 14px;
  cursor: pointer;
  margin-bottom: var(--space-md);
  transition: all var(--duration-fast) ease;
}

.stats-page__back:hover {
  color: var(--color-accent);
  border-color: var(--color-accent);
}

.stats-page__label {
  font-size: 0.72rem;
  font-weight: 500;
  letter-spacing: 0.15em;
  text-transform: uppercase;
  color: var(--color-accent);
}

.stats-page__title {
  font-size: clamp(1.6rem, 3.5vw, 2.2rem);
  margin: var(--space-xs) 0;
}

/* Overview cards */
.stats-page__overview {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-md);
  margin-bottom: var(--space-xl);
}

.stats-page__stat-card {
  display: flex;
  align-items: center;
  gap: 14px;
  padding: var(--space-lg);
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  transition: border-color var(--duration-fast) ease;
}

.stats-page__stat-card:hover {
  border-color: var(--accent-tint-30);
}

.stats-page__stat-icon {
  width: 44px;
  height: 44px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--radius-md);
  background: var(--accent-tint-10);
  color: var(--color-accent);
  flex-shrink: 0;
}

.stats-page__stat-info {
  display: flex;
  flex-direction: column;
}

.stats-page__stat-value {
  font-size: 1.3rem;
  font-weight: 700;
  color: var(--color-text-heading);
  font-family: var(--font-mono);
}

.stats-page__stat-label {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

/* Sections */
.stats-page__chart-section {
  margin-bottom: var(--space-xl);
}

.stats-page__content-stats {
  margin-bottom: var(--space-xl);
}

.stats-page__section-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: var(--space-md);
  margin-bottom: var(--space-md);
}

.stats-page__section-title {
  font-size: 0.95rem;
  font-weight: 600;
  color: var(--color-text-heading);
  margin-bottom: var(--space-md);
}

.stats-page__section-head .stats-page__section-title {
  margin-bottom: 0;
}

.stats-page__section-sub {
  font-size: 0.74rem;
  color: var(--color-text-muted);
}

.stats-page__content-grid {
  display: grid;
  grid-template-columns: repeat(5, 1fr);
  gap: var(--space-md);
}

.stats-page__content-item {
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 4px;
  padding: var(--space-md);
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
}

.stats-page__content-value {
  font-size: 1.2rem;
  font-weight: 700;
  color: var(--color-text-heading);
  font-family: var(--font-mono);
}

.stats-page__content-label {
  font-size: 0.75rem;
  color: var(--color-text-muted);
}

/* Range switcher */
.stats-page__range {
  display: inline-flex;
  padding: 3px;
  gap: 2px;
  border: 1px solid var(--glass-border);
  border-radius: 999px;
  background: var(--glass-surface-bg);
}

.stats-page__range-btn {
  border: 0;
  background: none;
  color: var(--color-text-muted);
  font: inherit;
  font-size: 0.78rem;
  padding: 0.28rem 0.7rem;
  border-radius: 999px;
  cursor: pointer;
  transition: all 0.16s ease;
}

.stats-page__range-btn:hover {
  color: var(--color-accent);
}

.stats-page__range-btn--active {
  background: var(--color-accent);
  color: var(--color-accent-ink, #fff);
}

/* Chart */
.stats-page__chart {
  display: flex;
  gap: 0.6rem;
  padding: var(--space-md) var(--space-md) 0.25rem;
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg) var(--radius-lg) 0 0;
  border-bottom: 0;
}

.stats-page__axis {
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  align-items: flex-end;
  width: 2.6rem;
  flex-shrink: 0;
  height: 160px;
  padding-bottom: 0;
  font-family: var(--font-mono);
  font-size: 0.62rem;
  color: var(--color-text-muted);
}

.stats-page__plot {
  position: relative;
  flex: 1;
  min-width: 0;
  height: 160px;
}

.stats-page__gridlines {
  position: absolute;
  inset: 0;
  display: flex;
  flex-direction: column;
  justify-content: space-between;
  pointer-events: none;
}

.stats-page__gridline {
  display: block;
  height: 1px;
  background: var(--color-border);
  opacity: 0.55;
}

.stats-page__plot-bars {
  position: absolute;
  inset: 0;
  display: flex;
  align-items: flex-end;
  gap: 2px;
}

.stats-page__trend-bar {
  position: relative;
  flex: 1;
  min-width: 2px;
  height: 100%;
  display: flex;
  align-items: flex-end;
  border-radius: 2px;
  outline: none;
}

.stats-page__trend-bar:focus-visible {
  box-shadow: 0 0 0 2px var(--color-accent);
}

.stats-page__trend-fill {
  width: 100%;
  min-height: 2px;
  background: linear-gradient(180deg, var(--color-accent), color-mix(in srgb, var(--color-accent) 55%, transparent));
  border-radius: 2px 2px 0 0;
  opacity: 0.85;
  transition: opacity 0.15s ease;
}

.stats-page__trend-bar--hover .stats-page__trend-fill,
.stats-page__trend-bar:focus-visible .stats-page__trend-fill {
  opacity: 1;
  background: var(--color-accent-2, var(--color-accent));
}

.stats-page__tip {
  position: absolute;
  bottom: calc(100% + 6px);
  left: 50%;
  transform: translateX(-50%);
  white-space: nowrap;
  background: var(--color-bg-deep, #14142b);
  color: var(--color-text);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-sm);
  padding: 3px 8px;
  font-size: 0.68rem;
  line-height: 1.5;
  display: flex;
  align-items: baseline;
  gap: 4px;
  z-index: 3;
  box-shadow: 0 6px 18px rgba(0, 0, 0, 0.18);
}

.stats-page__tip b {
  color: var(--color-accent);
  font-family: var(--font-mono);
}

.stats-page__tip em {
  font-style: normal;
  color: var(--color-text-muted);
}

.stats-page__xaxis {
  display: flex;
  gap: 2px;
  padding: 0.3rem var(--space-md) 0.4rem calc(2.6rem + 0.6rem + var(--space-md));
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur);
  border: 1px solid var(--glass-border);
  border-top: 0;
  border-radius: 0 0 var(--radius-lg) var(--radius-lg);
}

.stats-page__xlabel {
  flex: 1;
  min-width: 0;
  font-family: var(--font-mono);
  font-size: 0.6rem;
  color: var(--color-text-muted);
  text-align: center;
  overflow: hidden;
  white-space: nowrap;
  visibility: hidden;
}

.stats-page__xlabel--show {
  visibility: visible;
}

.stats-page__trend-summary {
  display: grid;
  grid-template-columns: repeat(4, 1fr);
  gap: var(--space-md);
  margin-top: var(--space-md);
}

.stats-page__summary-item {
  display: flex;
  flex-direction: column;
  gap: 2px;
  padding: 0.7rem var(--space-md);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-md);
  background: var(--glass-surface-bg);
}

.stats-page__summary-value {
  font-family: var(--font-mono);
  font-size: 1.05rem;
  font-weight: 700;
  color: var(--color-text-heading);
}

.stats-page__summary-label {
  font-size: 0.72rem;
  color: var(--color-text-muted);
}

.stats-page__chart-skeleton {
  height: 220px;
  border-radius: var(--radius-lg);
}

.stats-page__chart-placeholder {
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: var(--space-sm);
  height: 200px;
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur);
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  color: var(--color-text-muted);
  font-size: 0.85rem;
  text-align: center;
  padding: 0 var(--space-lg);
}

.stats-page__chart-placeholder svg {
  opacity: 0.3;
}

/* Panels */
.stats-page__grid {
  display: grid;
  grid-template-columns: 1fr 1fr;
  gap: var(--space-lg);
}

.stats-page__panel {
  padding: var(--space-lg);
  background: var(--glass-bg-strong);
  backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
}

.stats-page__empty-note {
  font-size: 0.82rem;
  color: var(--color-text-muted);
  padding: 0.5rem 0 0.2rem;
}

/* Page ranking */
.stats-page__pages {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.2rem;
}

.stats-page__page {
  display: grid;
  grid-template-columns: 1.5rem minmax(0, 1fr) minmax(40px, 30%) 2rem;
  align-items: center;
  gap: 0.6rem;
  padding: 0.4rem 0.35rem;
  border-radius: var(--radius-sm);
  transition: background 0.15s ease;
}

.stats-page__page:hover {
  background: var(--glass-surface-bg);
}

.stats-page__page-no {
  font-family: var(--font-mono);
  font-size: 0.66rem;
  color: var(--color-text-muted);
}

.stats-page__page-main {
  display: flex;
  flex-direction: column;
  min-width: 0;
}

.stats-page__page-label {
  font-size: 0.83rem;
  color: var(--color-text);
  text-decoration: none;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-page__page-label:hover {
  color: var(--color-accent);
}

.stats-page__page-path {
  font-family: var(--font-mono);
  font-size: 0.64rem;
  color: var(--color-text-muted);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-page__page-bar {
  height: 5px;
  border-radius: 999px;
  background: var(--color-surface);
  overflow: hidden;
}

.stats-page__page-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--color-accent-gradient, var(--color-accent));
  opacity: 0.85;
}

.stats-page__page-count {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--color-text-muted);
  text-align: right;
}

/* Bars */
.stats-page__bars {
  display: flex;
  flex-direction: column;
  gap: var(--space-md);
}

.stats-page__bar-item {
  display: flex;
  flex-direction: column;
  gap: 6px;
}

.stats-page__bar-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 0.5rem;
}

.stats-page__bar-name {
  font-size: 0.85rem;
  color: var(--color-text);
}

.stats-page__bar-pct {
  font-size: 0.78rem;
  color: var(--color-text-muted);
  font-family: var(--font-mono);
  white-space: nowrap;
}

.stats-page__bar-count {
  color: var(--color-text-muted);
  opacity: 0.75;
}

.stats-page__bar-track {
  height: 8px;
  background: var(--color-surface);
  border-radius: var(--radius-full);
  overflow: hidden;
}

.stats-page__bar-fill {
  height: 100%;
  background: var(--color-accent-gradient);
  border-radius: var(--radius-full);
  transition: width 0.6s var(--ease-out);
}

/* Referrers */
.stats-page__refs {
  list-style: none;
  margin: 0;
  padding: 0;
  display: grid;
  gap: 0.55rem;
}

.stats-page__ref {
  display: grid;
  grid-template-columns: minmax(5rem, 34%) minmax(0, 1fr) 2rem;
  align-items: center;
  gap: 0.6rem;
}

.stats-page__ref-source {
  font-size: 0.8rem;
  color: var(--color-text-soft);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.stats-page__ref-bar {
  height: 5px;
  border-radius: 999px;
  background: var(--color-surface);
  overflow: hidden;
}

.stats-page__ref-fill {
  display: block;
  height: 100%;
  border-radius: inherit;
  background: var(--color-accent);
  opacity: 0.75;
}

.stats-page__ref-count {
  font-family: var(--font-mono);
  font-size: 0.72rem;
  color: var(--color-text-muted);
  text-align: right;
}

@media (max-width: 768px) {
  .stats-page {
    padding: var(--space-xl) 0;
  }

  .stats-page__overview {
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-sm);
  }

  .stats-page__content-grid {
    grid-template-columns: repeat(3, 1fr);
  }

  .stats-page__stat-card {
    padding: var(--space-md);
    gap: 10px;
  }

  .stats-page__stat-icon {
    width: 36px;
    height: 36px;
  }

  .stats-page__stat-value {
    font-size: 1.1rem;
  }

  .stats-page__grid {
    grid-template-columns: 1fr;
  }

  .stats-page__trend-summary {
    grid-template-columns: repeat(2, 1fr);
    gap: var(--space-sm);
  }

  .stats-page__chart {
    padding: var(--space-sm) var(--space-sm) 0.25rem;
  }

  .stats-page__axis {
    height: 130px;
    width: 2rem;
    font-size: 0.58rem;
  }

  .stats-page__plot {
    height: 130px;
  }

  .stats-page__xaxis {
    padding: 0.3rem var(--space-sm) 0.4rem calc(2rem + 0.6rem + var(--space-sm));
  }

  .stats-page__page {
    grid-template-columns: 1.2rem minmax(0, 1fr) 1.6rem;
  }

  .stats-page__page-bar {
    display: none;
  }
}

@media (max-width: 480px) {
  .stats-page__overview {
    grid-template-columns: 1fr;
  }

  .stats-page__chart-placeholder {
    height: 160px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .stats-page__bar-fill,
  .stats-page__trend-fill,
  .stats-page__page,
  .stats-page__range-btn {
    transition: none;
  }
}
</style>
