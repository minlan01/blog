<template>
  <div class="empty-state" :class="[`empty-state--${size}`, `empty-state--${tone}`]" role="status">
    <svg
      class="empty-state__art"
      viewBox="0 0 120 120"
      fill="none"
      stroke="currentColor"
      stroke-width="1.5"
      stroke-linecap="round"
      stroke-linejoin="round"
      aria-hidden="true"
    >
      <!-- 标签 -->
      <g v-if="icon === 'tag'">
        <path d="M54 30h24a6 6 0 0 1 6 6v24l-25 25a6 6 0 0 1-8.5 0L34 68.5a6 6 0 0 1 0-8.5z" />
        <circle cx="70" cy="46" r="4" />
        <path d="M44 62l10 10" />
        <path class="empty-state__accent" d="M78 22v-6M96 34h6M92 18l4-4" />
      </g>

      <!-- 归档 / 分类 -->
      <g v-else-if="icon === 'archive'">
        <rect x="30" y="38" width="60" height="48" rx="5" />
        <path d="M30 54h60" />
        <path d="M48 38V28h24v10" />
        <path d="M52 68h16" />
        <path class="empty-state__accent" d="M34 86h52" />
      </g>

      <!-- 评论 -->
      <g v-else-if="icon === 'comment'">
        <path d="M34 34h52a6 6 0 0 1 6 6v32a6 6 0 0 1-6 6H60l-16 12V78H34a6 6 0 0 1-6-6V40a6 6 0 0 1 6-6z" />
        <circle cx="48" cy="56" r="2.5" />
        <circle cx="60" cy="56" r="2.5" />
        <circle cx="72" cy="56" r="2.5" />
        <path class="empty-state__accent" d="M86 26l3-5M96 40h6" />
      </g>

      <!-- 搜索 -->
      <g v-else-if="icon === 'search'">
        <circle cx="54" cy="52" r="18" />
        <path d="M67 65l14 14" />
        <path d="M40 46h20M40 56h14" />
        <path class="empty-state__accent" d="M92 32l3-5M100 46h6M86 22h4" />
      </g>

      <!-- 收件箱 / 留言 -->
      <g v-else>
        <path d="M30 64l10-30h40l10 30" />
        <path d="M30 64h18l4 9h16l4-9h18v20a5 5 0 0 1-5 5H35a5 5 0 0 1-5-5z" />
        <path class="empty-state__accent" d="M52 44h16" />
      </g>
    </svg>

    <div class="empty-state__body">
      <p class="empty-state__title">{{ title }}</p>
      <p v-if="description" class="empty-state__desc">{{ description }}</p>
      <div v-if="$slots.default" class="empty-state__actions">
        <slot />
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
/**
 * 统一空态：120×120 单线插画（1.5px stroke，仅 currentColor + 强调色两色）+ 两行文案 + 出口。
 * 与 404 页的指南针、搜索页的扫描镜头保持同一套线条语言；页面仍可在插画上方/下方自行加内容。
 */
withDefaults(
  defineProps<{
    icon?: 'tag' | 'archive' | 'comment' | 'search' | 'inbox'
    title: string
    description?: string
    size?: 'md' | 'sm'
    tone?: 'plain' | 'card'
  }>(),
  { icon: 'inbox', size: 'md', tone: 'plain' }
)
</script>

<style scoped>
.empty-state {
  display: flex;
  flex-direction: column;
  align-items: center;
  text-align: center;
  gap: 1rem;
  color: var(--color-text-muted);
}

.empty-state--card {
  padding: 2.5rem 1.5rem;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg);
  background: var(--glass-surface-bg);
}

.empty-state__art {
  width: 120px;
  height: 120px;
  color: color-mix(in srgb, var(--color-text-muted) 78%, transparent);
  flex: none;
}

.empty-state__accent {
  color: var(--color-accent);
  stroke: var(--color-accent);
}

.empty-state__body {
  display: flex;
  flex-direction: column;
  gap: 0.35rem;
  align-items: center;
}

.empty-state__title {
  margin: 0;
  font-size: 1rem;
  font-weight: 700;
  color: var(--color-text-heading);
  letter-spacing: 0.01em;
}

.empty-state__desc {
  margin: 0;
  font-size: 0.875rem;
  line-height: 1.7;
  max-width: 26em;
}

.empty-state__actions {
  display: flex;
  flex-wrap: wrap;
  justify-content: center;
  gap: 0.5rem;
  margin-top: 0.4rem;
}

/* 小号：嵌在评论区这类窄容器里，插画与文案并排 */
.empty-state--sm {
  flex-direction: row;
  text-align: left;
  gap: 0.85rem;
  align-items: center;
}

.empty-state--sm .empty-state__art {
  width: 56px;
  height: 56px;
}

.empty-state--sm .empty-state__body {
  align-items: flex-start;
  gap: 0.15rem;
}

.empty-state--sm .empty-state__title {
  font-size: 0.9rem;
}

.empty-state--sm .empty-state__desc {
  font-size: 0.8125rem;
}

@media (max-width: 640px) {
  .empty-state__art {
    width: 96px;
    height: 96px;
  }
}
</style>
