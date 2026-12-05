<template>
  <article
    class="card"
    ref="cardRef"
    :style="{
      'view-transition-name': `post-card-${post.id}`,
      '--mx': mx + 'px',
      '--my': my + 'px',
      '--rx': rx + 'deg',
      '--ry': ry + 'deg',
    }"
    @mousemove="onMouseMove"
    @mouseenter="onMouseEnter"
    @mouseleave="onMouseLeave"
  >
    <RouterLink :to="`/posts/${post.slug}`" class="card__link">
      <!-- Cover image -->
      <div class="card__cover" v-if="post.cover_image">
        <img
          :src="post.cover_image"
          alt=""
          class="card__cover-img"
          loading="lazy"
          :style="{ 'view-transition-name': `post-cover-${post.id}` }"
        />
        <div class="card__cover-scrim" aria-hidden="true"></div>
        <span class="card__cover-num" aria-hidden="true">{{ coverIndex }}</span>
        <span class="card__cover-cat">{{ post.category?.name || 'note' }}</span>
      </div>

      <!-- No-cover placeholder：无封面时用铅格纸 + 标题首字做视觉锚点 -->
      <div v-else class="card__no-cover" aria-hidden="true">
        <span class="card__no-cover-kicker">{{ post.category?.name || 'note' }}</span>
        <span class="card__no-cover-num">{{ coverIndex }}</span>
        <svg class="card__no-cover-icon" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>
        <span class="card__no-cover-mark">{{ coverMark }}</span>
      </div>

      <!-- Content -->
      <div class="card__body">
        <div class="card__meta">
          <span class="card__category">{{ post.category?.name || 'uncategorized' }}</span>
          <span class="card__dot"></span>
          <span>{{ formatDate(post.published_at) }}</span>
        </div>

        <h3
          class="card__title"
          :style="{ 'view-transition-name': `post-title-${post.id}` }"
        >{{ post.title }}</h3>
        <p class="card__summary">{{ post.summary }}</p>

        <div class="card__tags" v-if="post.tags.length">
          <span v-for="tag in post.tags" :key="tag.id" class="card__tag">{{ tag.name }}</span>
        </div>
      </div>
    </RouterLink>
  </article>
</template>

<script setup lang="ts">
import { computed, ref } from 'vue'
import type { PostSummary } from '@/types/blog'

const props = defineProps<{
  post: PostSummary
  index?: number
}>()

// 封面角标：两位序号，贯穿首页与分类页的同一套编号
const coverIndex = computed(() => String((props.index ?? 0) + 1).padStart(2, '0'))

// 无封面时取标题首两个字做版式锚点
const coverMark = computed(() => {
  const title = (props.post.title || '').trim()
  if (!title) return '//'
  const chars = Array.from(title.replace(/\s+/g, ''))
  return chars.slice(0, 2).join('')
})

const cardRef = ref<HTMLElement | null>(null)
const mx = ref(0)
const my = ref(0)
const rx = ref(0)
const ry = ref(0)

function onMouseEnter() {
  if (cardRef.value) {
    cardRef.value.style.transition = 'transform 0.1s ease-out'
  }
}

function onMouseMove(e: MouseEvent) {
  if (!cardRef.value) return
  const rect = cardRef.value.getBoundingClientRect()
  const x = e.clientX - rect.left
  const y = e.clientY - rect.top
  mx.value = x
  my.value = y
  // 3D 倾斜：鼠标偏离中心的比例 × 最大角度
  const maxTilt = 6
  rx.value = -(y / rect.height - 0.5) * maxTilt * 2
  ry.value = (x / rect.width - 0.5) * maxTilt * 2
}

function onMouseLeave() {
  if (cardRef.value) {
    cardRef.value.style.transition = 'transform 0.5s cubic-bezier(0.34, 1.56, 0.64, 1), box-shadow 0.3s ease'
  }
  mx.value = -300
  my.value = -300
  rx.value = 0
  ry.value = 0
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString('zh-CN', {
    year: 'numeric', month: 'short', day: 'numeric'
  })
}
</script>

<style scoped>
@property --border-angle {
  syntax: '<angle>';
  inherits: false;
  initial-value: 0deg;
}

.card {
  position: relative;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  background: var(--glass-card-bg);
  backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  -webkit-backdrop-filter: var(--glass-card-blur) saturate(var(--glass-card-saturate));
  overflow: hidden;
  transition: all var(--duration-fast) ease;
  box-shadow: var(--shadow-card), var(--glass-highlight);
  display: flex;
  flex-direction: column;
  /* 3D 透视 */
  transform-style: preserve-3d;
  transform: perspective(800px) rotateX(var(--rx, 0)) rotateY(var(--ry, 0)) translateY(0);
  isolation: isolate;
}

/* Spotlight 光标跟随：::before 做柔光 */
.card::before {
  content: '';
  position: absolute;
  inset: 0;
  background: radial-gradient(
    350px circle at var(--mx, -300px) var(--my, -300px),
    rgba(129, 140, 248, 0.12),
    transparent 70%
  );
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
  z-index: 2;
}

/* Gradient Border Draw：::after 做通电边框 */
.card::after {
  content: '';
  position: absolute;
  inset: 0;
  border-radius: var(--radius-lg);
  padding: 1px;
  background: conic-gradient(
    from var(--border-angle),
    transparent 0%,
    var(--color-accent) 15%,
    var(--color-accent-2) 30%,
    transparent 45%
  );
  -webkit-mask:
    linear-gradient(#000 0 0) content-box,
    linear-gradient(#000 0 0);
  -webkit-mask-composite: xor;
  mask-composite: exclude;
  opacity: 0;
  transition: opacity 0.3s ease;
  pointer-events: none;
  z-index: 3;
  animation: border-rotate 3s linear infinite paused;
}

@keyframes border-rotate {
  to { --border-angle: 360deg; }
}

/* Hover 状态：激活所有效果 */
.card:hover {
  border-color: transparent;
  box-shadow: var(--shadow-elevated), 0 0 30px rgba(129, 140, 248, 0.08);
  transform: perspective(800px) rotateX(var(--rx, 0)) rotateY(var(--ry, 0)) translateY(-3px);
}

.card:hover::before {
  opacity: 1;
}

.card:hover::after {
  opacity: 1;
  animation-play-state: running;
}

.card:hover .card__title {
  color: var(--color-accent);
}

.card:hover .card__tag {
  border-color: var(--accent-tint-15);
  color: var(--color-accent);
}

.card:hover .card__cover-img {
  transform: scale(1.06);
}

.card__link {
  display: flex;
  flex-direction: column;
  flex: 1;
  color: inherit;
  text-decoration: none;
  position: relative;
  z-index: 1;
}

/* ── Cover ── */
.card__cover {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  overflow: hidden;
}

.card__cover-img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  /* 统一的图像质感：略降饱和 + 微提对比，避免截图/照片风格撕裂版式 */
  filter: saturate(0.94) contrast(1.03);
  transition: transform 0.5s var(--ease-out), filter 0.5s var(--ease-out);
}

.card:hover .card__cover-img {
  filter: saturate(1.02) contrast(1.04);
}

/* 底部压暗，保证角标在任意封面上都可读 */
.card__cover-scrim {
  position: absolute;
  inset: 0;
  background: linear-gradient(180deg, rgba(10, 10, 18, 0) 42%, rgba(10, 10, 18, 0.28) 68%, rgba(10, 10, 18, 0.66) 100%);
  pointer-events: none;
}

.card__cover-num {
  position: absolute;
  left: 12px;
  bottom: 10px;
  font-family: var(--font-mono);
  font-size: 0.6875rem;
  font-weight: 600;
  letter-spacing: 0.12em;
  color: rgba(255, 255, 255, 0.92);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
  transition: transform 0.35s var(--ease-out, ease), opacity 0.35s ease;
}

.card:hover .card__cover-num {
  transform: translateY(-2px);
}

.card__cover-cat {
  position: absolute;
  left: 34px;
  bottom: 10px;
  max-width: calc(100% - 56px);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
  font-size: 0.6875rem;
  letter-spacing: 0.06em;
  color: rgba(255, 255, 255, 0.82);
  text-shadow: 0 1px 6px rgba(0, 0, 0, 0.5);
  opacity: 0.88;
  transition: opacity 0.35s ease;
}

.card:hover .card__cover-cat {
  opacity: 1;
}

/* ── No-cover ── */
.card__no-cover {
  position: relative;
  width: 100%;
  aspect-ratio: 16 / 9;
  display: flex;
  align-items: flex-end;
  padding: 12px 16px 14px;
  overflow: hidden;
  color: var(--color-text-muted);
  background-color: var(--color-bg-soft);
  background-image:
    radial-gradient(circle at 18% 12%, var(--accent-tint-10, rgba(217, 119, 6, 0.10)) 0%, transparent 55%),
    linear-gradient(135deg, rgba(128, 128, 128, 0.06), transparent 65%),
    repeating-linear-gradient(0deg, var(--color-border) 0 1px, transparent 1px 26px),
    repeating-linear-gradient(90deg, var(--color-border) 0 1px, transparent 1px 26px);
  background-size: auto, auto, auto, auto;
}

.card__no-cover-kicker {
  position: absolute;
  top: 10px;
  left: 16px;
  font-family: var(--font-mono);
  font-size: 0.6rem;
  letter-spacing: 0.16em;
  text-transform: uppercase;
  color: var(--color-text-muted);
  opacity: 0.75;
  max-width: 60%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.card__no-cover-num {
  position: absolute;
  top: 8px;
  left: 16px;
  font-family: var(--font-mono);
  font-size: 0.6rem;
  font-weight: 600;
  letter-spacing: 0.14em;
  color: var(--color-accent);
  opacity: 0.6;
}

.card__no-cover-kicker {
  padding-left: 26px;
}

.card__no-cover-icon {
  position: absolute;
  top: 8px;
  right: 12px;
  opacity: 0.28;
}

.card__no-cover-mark {
  font-family: var(--font-mono);
  font-size: clamp(2rem, 5.2vw, 2.75rem);
  font-weight: 700;
  line-height: 1;
  letter-spacing: -0.04em;
  color: var(--color-accent);
  opacity: 0.22;
  transition: opacity 0.4s ease, transform 0.5s var(--ease-out, ease);
}

.card:hover .card__no-cover-mark {
  opacity: 0.34;
  transform: translateY(-2px);
}

/* ── Body ── */
.card__body {
  flex: 1;
  display: flex;
  flex-direction: column;
  padding: 12px 14px 14px;
  gap: 6px;
}

.card__meta {
  display: flex;
  align-items: center;
  flex-wrap: wrap;
  gap: 6px;
  font-size: var(--fs-meta);
  letter-spacing: 0.01em;
  color: var(--color-text-muted);
}

.card__category {
  color: var(--color-accent);
  font-weight: 500;
}

.card__dot {
  width: 3px;
  height: 3px;
  border-radius: 50%;
  background: var(--color-text-muted);
  opacity: 0.4;
}

.card__title {
  font-family: var(--font-display);
  font-size: 1.0625rem;
  font-weight: 600;
  line-height: 1.35;
  letter-spacing: -0.008em;
  margin: 0;
  color: var(--color-text-heading);
  transition: color var(--duration-fast) ease;
  display: -webkit-box;
  -webkit-line-clamp: 3;
  -webkit-box-orient: vertical;
  overflow: hidden;
  text-wrap: balance;
}

.card__summary {
  margin: 2px 0 0;
  font-size: 0.9375rem;
  color: var(--color-text-soft);
  line-height: 1.65;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
  overflow: hidden;
}

.card__tags {
  display: flex;
  flex-wrap: wrap;
  gap: 4px;
  margin-top: auto;
  padding-top: var(--space-xs);
}

.card__tag {
  font-size: var(--fs-micro);
  color: var(--color-text-muted);
  background: var(--glass-bg-12);
  border: 1px solid var(--border-default);
  padding: 3px 9px;
  border-radius: var(--radius-full);
  transition: all var(--duration-fast) ease;
}

.card__tag::before {
  content: '# ';
  opacity: 0.4;
}

/* Sibling De-emphasis：hover 一张卡片时其他卡片模糊后退 */
.home__posts:has(.card:hover) .card:not(:hover) {
  opacity: 0.5;
  filter: blur(2px);
  transform: scale(0.98);
}

@media (max-width: 640px) {
  .card__body {
    padding: 12px 14px 14px;
  }

  .card__title {
    font-size: 1rem;
  }

  /* 移动端关闭 3D 倾斜（触屏无 mousemove） */
  .card {
    transform: none !important;
  }
}

/* prefers-reduced-motion 尊重用户偏好 */
@media (prefers-reduced-motion: reduce) {
  .card {
    transform: none !important;
  }
  .card::after {
    animation: none !important;
  }
}
</style>
