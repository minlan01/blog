<template>
  <div class="sk-card" aria-hidden="true">
    <div class="sk-card__cover skeleton-shimmer"></div>
    <div class="sk-card__body">
      <div class="sk-card__line sk-card__line--meta skeleton-shimmer"></div>
      <div class="sk-card__line sk-card__line--title skeleton-shimmer"></div>
      <div class="sk-card__line sk-card__line--title sk-card__line--short skeleton-shimmer"></div>
      <div class="sk-card__line sk-card__line--summary skeleton-shimmer"></div>
    </div>
  </div>
</template>

<script setup lang="ts">
// 文章卡骨架：形状对齐 PostCard（封面 16/9 + meta + 两行标题 + 摘要），
// 加载完成替换成真卡片时高度不跳。首页 / 文章列表 / 分类页共用。
</script>

<style scoped>
.sk-card {
  display: flex;
  flex-direction: column;
  border: 1px solid var(--glass-surface-border);
  border-radius: var(--radius-lg);
  background: var(--glass-surface-bg);
  overflow: hidden;
}

.sk-card__cover {
  aspect-ratio: 16 / 9;
  border-radius: 0;
}

.sk-card__body {
  display: flex;
  flex-direction: column;
  gap: 9px;
  padding: 12px 14px 14px;
}

.sk-card__line {
  height: 10px;
  border-radius: 6px;
}

.sk-card__line--meta {
  width: 38%;
  height: 8px;
}

.sk-card__line--title {
  height: 15px;
  width: 92%;
}

.sk-card__line--short {
  width: 64%;
}

.sk-card__line--summary {
  width: 78%;
  height: 9px;
  margin-top: 2px;
}
</style>
