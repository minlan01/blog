<template>
  <Teleport to="body">
    <Transition name="kbd-fade">
      <div v-if="open" class="kbd-overlay" role="dialog" aria-modal="true" aria-label="键盘快捷键" @click.self="close">
        <div class="kbd-card">
          <div class="kbd-card__head">
            <h2 class="kbd-card__title">键盘快捷键</h2>
            <button class="kbd-card__close" type="button" aria-label="关闭" @click="close">
              <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round"><path d="M18 6 6 18M6 6l12 12"/></svg>
            </button>
          </div>
          <dl class="kbd-list">
            <div v-for="item in shortcuts" :key="item.label" class="kbd-list__row">
              <dt class="kbd-list__label">{{ item.label }}</dt>
              <dd class="kbd-list__keys">
                <kbd v-for="k in item.keys" :key="k" class="kbd">{{ k }}</kbd>
              </dd>
            </div>
          </dl>
          <p class="kbd-card__foot">在输入框内不会触发单个字母快捷键。</p>
        </div>
      </div>
    </Transition>
  </Teleport>
</template>

<script setup lang="ts">
const props = defineProps<{ open: boolean }>()
const emit = defineEmits<{ close: [] }>()

const shortcuts = [
  { label: '打开搜索', keys: ['Ctrl/⌘', 'K'] },
  { label: '聚焦搜索框', keys: ['/'] },
  { label: '回到首页', keys: ['g'] },
  { label: '快捷键帮助', keys: ['?'] },
  { label: '关闭浮层 / 取消选中', keys: ['Esc'] },
]

function close() {
  emit('close')
}
</script>

<style scoped>
.kbd-overlay {
  position: fixed;
  inset: 0;
  z-index: 1200;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
  background: rgba(8, 8, 14, 0.42);
  backdrop-filter: blur(3px);
  -webkit-backdrop-filter: blur(3px);
}

.kbd-card {
  width: min(92vw, 420px);
  padding: 18px 20px 14px;
  border: 1px solid var(--glass-border);
  border-radius: var(--radius-lg, 14px);
  background: var(--color-bg-deep, var(--color-bg));
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.28);
}

.kbd-card__head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  margin-bottom: 12px;
}

.kbd-card__title {
  margin: 0;
  font-size: 0.98rem;
  font-weight: 650;
  color: var(--color-text);
}

.kbd-card__close {
  display: flex;
  padding: 4px;
  border: none;
  border-radius: var(--radius-sm);
  background: transparent;
  color: var(--color-text-muted);
  cursor: pointer;
  transition: color var(--duration-fast) ease, background var(--duration-fast) ease;
}

.kbd-card__close:hover {
  color: var(--color-text);
  background: var(--glass-bg-06, rgba(255, 255, 255, 0.06));
}

.kbd-list {
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}

.kbd-list__row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 14px;
  padding: 7px 2px;
  border-bottom: 1px dashed var(--border-subtle);
}

.kbd-list__row:last-child {
  border-bottom: none;
}

.kbd-list__label {
  font-size: 0.84rem;
  color: var(--color-text-soft);
}

.kbd-list__keys {
  margin: 0;
  display: flex;
  gap: 5px;
}

.kbd {
  min-width: 24px;
  padding: 2px 7px;
  border: 1px solid var(--border-subtle);
  border-bottom-width: 2px;
  border-radius: 6px;
  background: var(--glass-bg-06, rgba(255, 255, 255, 0.06));
  color: var(--color-text);
  font-family: var(--font-mono);
  font-size: 0.72rem;
  text-align: center;
}

.kbd-card__foot {
  margin: 12px 0 0;
  font-size: 0.72rem;
  color: var(--color-text-muted);
}

.kbd-fade-enter-active,
.kbd-fade-leave-active {
  transition: opacity 0.18s ease;
}

.kbd-fade-enter-from,
.kbd-fade-leave-to {
  opacity: 0;
}

@media (prefers-reduced-motion: reduce) {
  .kbd-fade-enter-active,
  .kbd-fade-leave-active {
    transition-duration: 0.01ms;
  }
}
</style>
