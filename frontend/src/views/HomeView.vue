<template>
  <div class="studio">
    <header class="hero">
      <div class="bio">
        <p class="prompt"><span aria-hidden="true">&gt;_</span> minlan01 <b>/</b> whoami</p>
        <h1>赤夜冥岚<span>的编程小屋</span></h1>
        <p class="role">{{ site.role }}</p>
        <p class="intro">我在云南写代码，给自己的 AI 智能体做了个像素风界面。这里写模型怎么选、Vue 和 Python 怎么配合，也复盘那些真实发生的故障。</p>
        <div class="links">
          <RouterLink class="read" to="/posts">全部文章 <span v-if="total !== null">{{ total }}</span> <span aria-hidden="true">→</span></RouterLink>
          <a href="/cabin/">小屋 <span aria-hidden="true">→</span></a>
          <RouterLink to="/about">关于我</RouterLink>
          <a :href="github" target="_blank" rel="noopener noreferrer">GitHub <span aria-hidden="true">↗</span></a>
        </div>
      </div>
      <StudioScene :label="tasks[active].name" :post="first" :count="total === null ? null : selection.length" @step="step" />
    </header>

    <section class="index" aria-labelledby="index-title">
      <div class="heading">
        <h2 id="index-title">开发手记</h2>
        <div class="browse"><RouterLink to="/tags">标签</RouterLink><RouterLink to="/archive">时间归档</RouterLink></div>
      </div>
      <ErrorBanner v-if="failed" visible title="文章暂时没有加载出来" description="请检查网络连接后重试。" @retry="load" />
      <div v-else-if="total === null" role="status" aria-label="正在加载文章">
        <div v-for="i in 3" :key="i" class="skeleton-shimmer placeholder"></div>
      </div>
      <EmptyState v-else-if="!posts.length" icon="archive" title="还没有发布文章" />
      <template v-else>
        <div class="runner">
          <div class="tasks" role="group" aria-label="按阅读任务挑选文章">
            <button v-for="(item, i) in tasks" :key="item.name" :aria-pressed="active === i" @click="active = i">{{ item.name }}</button>
          </div>
          <p class="trace" role="status">
            <span class="terminal" aria-hidden="true">&gt;_</span>
            <span v-if="!active">{{ posts.length }} 篇手记，按主题挑一篇读。也可以用掌机左右键切换。</span>
            <span v-else>在本页 {{ posts.length }} 篇中查找「{{ tasks[active].hint }}」 · 命中 {{ selection.length }} 篇</span>
          </p>
        </div>
        <article v-if="first" class="lead">
          <RouterLink :to="postLink(first)" class="lead-link">
            <img v-if="first.cover_image" :src="first.cover_image" width="360" height="206" loading="lazy" alt="" :style="{ viewTransitionName: `post-cover-${first.id}` }" />
            <div class="lead-copy">
              <p class="label">{{ active ? tasks[active].name : first.is_featured ? '精选文章' : '推荐阅读' }} <span> / </span> {{ date(first) }} · {{ duration(first) }}</p>
              <h3 :style="{ viewTransitionName: `post-title-${first.id}` }">{{ first.title }}</h3>
              <p class="summary">{{ first.summary }}</p>
            </div>
          </RouterLink>
        </article>
        <ul v-if="selection.length > 1">
          <li v-for="post in selection.slice(1)" :key="post.id">
            <RouterLink :to="postLink(post)" class="row">
              <time :datetime="post.published_at">{{ date(post) }}</time>
              <strong :style="{ viewTransitionName: `post-title-${post.id}` }">{{ post.title }}</strong>
              <span class="duration">{{ duration(post) }}</span><span class="arrow" aria-hidden="true">↗</span>
            </RouterLink>
          </li>
        </ul>
        <EmptyState v-else-if="!first" icon="search" title="这一组暂时没有文章"><button class="reset" @click="active = 0">清除筛选</button></EmptyState>
        <div class="end"><RouterLink to="/posts">浏览全部 {{ total }} 篇文章 →</RouterLink><RouterLink to="/message-board">给我留言</RouterLink></div>
      </template>
    </section>
  </div>
</template>

<script setup lang="ts">
import { computed, onMounted, ref } from 'vue'
import { getPosts } from '@/api/blog'
import { markPageReady } from '@/composables/usePageReady'
import { useSiteStore } from '@/stores/site'
import type { PostSummary } from '@/types/blog'
import StudioScene from '@/components/landing/StudioScene.vue'
import ErrorBanner from '@/components/common/ErrorBanner.vue'
import EmptyState from '@/components/common/EmptyState.vue'

const site = useSiteStore()
const github = computed(() => {
  const url = site.profile?.github_url
  return url?.startsWith('https://github.com/') ? url : 'https://github.com/minlan01'
})
const posts = ref<PostSummary[]>([])
const total = ref<number | null>(null)
const failed = ref(false)
const active = ref(0)

// 只检索已经下载的公开摘要，不发送用户输入，也不执行模型指令。
const tasks = [
  { name: '本页全部', hint: '', match: null },
  { name: '选 AI 模型', hint: '模型、Agent、AI', match: /模型|agent|\bAI\b/i },
  { name: '复盘事故', hint: '事件、勒索、自查', match: /事件|勒索|自查|故障/ },
  { name: '搭建博客', hint: '博客、Vue、CSS', match: /博客|Vue|CSS|FastAPI|首屏/i },
  { name: '管理知识', hint: '知识库、写作', match: /知识库|写作|Anytype/i },
]
function step(direction: number) {
  active.value = (active.value + direction + tasks.length) % tasks.length
}
const selection = computed(() => {
  const { match } = tasks[active.value]
  if (!match) return posts.value
  return posts.value.filter(p => match.test([p.title, ...p.tags.map(t => t.name)].join(' ')))
})
const first = computed(() => selection.value[0])
const postLink = (post: PostSummary) => ({ name: 'post-detail', params: { slug: post.slug } })
const date = (post: PostSummary) => post.published_at.slice(0, 10).replace(/-/g, '.')
const duration = (post: PostSummary) => post.reading_time.replace(/\s*min$/i, ' 分钟')

async function load() {
  failed.value = false
  try {
    const data = await getPosts({ per_page: 12 })
    posts.value = data.items
    total.value = data.total
  } catch {
    failed.value = true
  } finally {
    markPageReady()
  }
}
onMounted(load)
</script>

<style scoped>
.studio {
  --ink: #f3ede0; --sub: #b3c6c7; --accent: #ff9c70; --pine: #91e2c6;
  --rule: #37484d; --panel: #14262c; --on: #13252a;
  width: min(var(--content-width), calc(100% - 48px)); margin: auto; color: var(--ink);
}
[data-theme="light"] .studio {
  --ink: #142f32; --sub: #4c6260; --accent: #ac381c; --pine: #135946;
  --rule: #ccd2c8; --panel: #efece2; --on: #fffaf1;
}
.studio a { color: inherit; text-decoration: none; }
.studio a:hover, .reset { color: var(--accent); }
.hero { display: grid; grid-template-columns: 1.05fr 1fr; gap: 5%; align-items: center; padding: clamp(36px, 4vw, 64px) 0 44px; }
.bio { min-width: 0; }
.prompt, .label, time, .duration, .trace { font: 13px/1.6 var(--font-mono); }
.prompt { display: flex; align-items: center; gap: 12px; color: var(--pine); }
.prompt span, .terminal { font-weight: 750; font-size: 17px; }
.prompt b, .label span { color: var(--accent); }
.studio h1, .studio h2, .studio h3 { color: inherit; }
.studio h1 { font: 850 clamp(2.45rem, 4.7vw, 3.9rem)/1.2 "Songti SC", STSong, SimSun, serif; letter-spacing: -.05em; margin: 20px 0 12px; }
.studio h1 span { display: inline-block; font-size: .64em; letter-spacing: -.045em; margin-left: .1em; }
.role { color: var(--accent); font-size: clamp(1.15rem, 1.65vw, 1.45rem); font-weight: 700; }
.intro { max-width: 30em; font-size: 1rem; line-height: 1.9; margin: 18px 0 23px; color: var(--sub); text-wrap: pretty; }
.links, .browse, .heading, .end, .tasks, .trace { display: flex; align-items: center; gap: 22px; flex-wrap: wrap; }
.links a, .browse a, .end a, .tasks button, .reset { display: inline-flex; align-items: center; min-height: 44px; gap: 8px; font-weight: 600; font-size: .92rem; }
.links .read { gap: 13px; padding: 0 18px; min-height: 48px; color: var(--on); background: var(--ink); border-radius: 7px; box-shadow: 0 3px var(--pine); }
.links .read:hover { color: var(--on); background: var(--pine); }
.read span:last-child { font-size: 19px; }
.index { border-top: 2px solid var(--ink); padding-top: 18px; }
.heading, .end { justify-content: space-between; gap: 10px; }
.heading h2 { font-size: 1.55rem; font-weight: 760; }
.browse { color: var(--sub); }
.runner { margin: 15px 0 4px; }
.tasks { gap: 8px; }
.tasks button { padding: 0 17px; color: var(--sub); border: 1px solid var(--rule); border-radius: 6px; transition: background .18s, color .18s; }
.tasks button:hover { border-color: var(--pine); }
.tasks button[aria-pressed="true"] { background: var(--ink); color: var(--on); border-color: var(--ink); }
.trace { flex-wrap: nowrap; color: var(--pine); gap: 10px; margin-top: 14px; padding: 11px 16px; border-radius: 6px; background: var(--panel); }
.lead-link { display: flex; gap: 28px; align-items: center; padding: 24px 0; }
.lead img { width: 30%; flex-shrink: 0; height: auto; aspect-ratio: 16 / 9; object-fit: cover; border-radius: 8px; }
.label { color: var(--accent); }
.studio .lead h3 { margin: 10px 0; font-size: clamp(1.2rem, 2vw, 1.7rem); line-height: 1.5; }
.summary { color: var(--sub); line-height: 1.8; display: -webkit-box; -webkit-line-clamp: 3; -webkit-box-orient: vertical; overflow: hidden; }
.index ul { list-style: none; }
.row { display: grid; grid-template-columns: 110px minmax(0, 1fr) auto 24px; gap: 18px; align-items: center; padding: 20px 0; border-top: 1px solid var(--rule); }
.row strong { font-size: 1.08rem; font-weight: 650; }
.row strong, .lead-copy { overflow-wrap: anywhere; min-width: 0; }
time, .duration { color: var(--sub); }
.arrow { font-size: 18px; }
.end { padding: 18px 0 62px; border-top: 1px solid var(--rule); color: var(--pine); }
.placeholder { height: 78px; border-radius: 8px; margin: 20px 0; }
@media (max-width: 760px) {
  .studio { width: calc(100% - 36px); }
  .hero { grid-template-columns: minmax(0, 1fr); gap: 22px; padding: 24px 0; }
  .hero figure { max-width: 500px; justify-self: center; }
  .studio h1 { --mobile-h1: clamp(2.15rem, 11vw, 3.4rem); font-size: var(--mobile-h1); margin: 12px 0 8px; }
  .intro { margin: 12px 0 16px; font-size: .94rem; line-height: 1.75; }
  .links { gap: 15px; }
  .links .read { padding: 0 12px; gap: 8px; }
  .heading h2 { font-size: 1.25rem; }
  .browse { gap: 14px; }
  .tasks { gap: 6px; }
  .tasks button { font-size: .84rem; padding: 0 10px; }
  .trace { padding: 9px 12px; font-size: .8rem; }
  .lead-link { flex-direction: column; align-items: start; gap: 14px; }
  .lead img { width: 100%; }
  .row { grid-template-columns: auto 1fr auto; gap: 6px 12px; padding: 16px 0; }
  .row strong { grid-area: 1 / 1 / 2 / 3; font-size: 1rem; text-wrap: balance; }
  .row .arrow { grid-area: 1 / 3 / 3 / 4; }
}
@media (max-width: 360px) {
  .links { gap: 10px; }
  .links a { font-size: .84rem; }
  .links .read { padding: 0 9px; gap: 6px; }
}
</style>
