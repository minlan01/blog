<template>
  <div class="save-badge" :class="['save-badge--' + status]" role="status" aria-live="polite">
    <span class="save-badge__icon" aria-hidden="true">
      <svg v-if="status === 'saving'" class="save-badge__spin" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <path d="M21 12a9 9 0 1 1-3.2-6.9" />
      </svg>
      <svg v-else-if="status === 'error'" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round">
        <circle cx="12" cy="12" r="9" /><path d="M12 8v5M12 16h.01" />
      </svg>
      <svg v-else width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
        <path d="M17.5 19a4.5 4.5 0 0 0 .5-8.97A6 6 0 0 0 6.3 8.4A4.5 4.5 0 0 0 6.5 19z" />
        <path d="m9.5 14 2 2 3.5-4" />
      </svg>
    </span>
    <span class="save-badge__text">{{ text }}</span>
    <button v-if="status === 'error'" type="button" class="save-badge__retry" @click="$emit('retry')">重试</button>
  </div>
</template>

<script setup lang="ts">
import { computed, onUnmounted, ref } from 'vue'
import type { SaveStatus } from '@/composables/useAutoSave'

const props = defineProps<{ status: SaveStatus; lastSavedAt: number | null }>()
defineEmits<{ (e: 'retry'): void }>()

const now = ref(Date.now())
const ticker = setInterval(() => { now.value = Date.now() }, 20000)
onUnmounted(() => clearInterval(ticker))

function relative(ts: number): string {
  const diff = Math.max(0, now.value - ts)
  if (diff < 45000) return '刚刚'
  const mins = Math.floor(diff / 60000)
  if (mins < 60) return `${mins} 分钟前`
  const hours = Math.floor(mins / 60)
  return `${hours} 小时前`
}

const text = computed(() => {
  if (props.status === 'saving') return '保存中…'
  if (props.status === 'error') return '本地保存失败'
  if (props.status === 'saved' && props.lastSavedAt) return `已保存 ${relative(props.lastSavedAt)}`
  return '本地草稿随输入自动保存'
})
</script>

<style scoped>
.save-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--color-border);
  background: var(--glass-card-bg);
  color: var(--color-text-muted);
  font-size: 0.75rem;
  white-space: nowrap;
  transition: color var(--duration-fast) ease, border-color var(--duration-fast) ease;
}

.save-badge__icon {
  display: inline-flex;
  align-items: center;
}

.save-badge--saving {
  color: var(--color-text-soft);
  border-color: var(--accent-tint-35);
}

.save-badge--saved {
  color: var(--color-accent);
  border-color: var(--accent-tint-25);
}

.save-badge--error {
  color: var(--color-danger, #dc2626);
  border-color: currentColor;
}

.save-badge__spin {
  animation: save-badge-spin 0.9s linear infinite;
}

.save-badge__retry {
  border: none;
  background: transparent;
  color: inherit;
  font-size: 0.75rem;
  text-decoration: underline;
  cursor: pointer;
  padding: 0;
}

@keyframes save-badge-spin {
  to { transform: rotate(360deg); }
}

@media (prefers-reduced-motion: reduce) {
  .save-badge__spin { animation-duration: 2.4s; }
}

@media (max-width: 640px) {
  .save-badge__text { display: none; }
}
</style>
