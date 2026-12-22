<template>
  <button class="launch" type="button" aria-label="打开终端导航" title="终端导航" aria-haspopup="dialog" @click="launch">&gt;_</button>
  <Teleport to="body">
    <dialog ref="panel" aria-label="终端导航" @keydown.esc="close" @click.self="close">
      <div class="panel">
        <div class="bar">minlan01@blog:~$ <button aria-label="关闭终端" type="button" @click="close">×</button></div>
        <input ref="field" v-model="query" type="search" placeholder="输入页面或命令…" aria-label="筛选导航命令" autocomplete="off" @keydown="onKey" />
        <nav aria-label="站内命令">
          <RouterLink v-for="([path, label, cmd], i) in results" :key="path" :to="path" :class="{ active: i === selected }" @click="close">
            <code>{{ cmd }}</code>{{ label }}
          </RouterLink>
          <p v-if="!results.length" role="status">没有匹配的页面，试试「文章」。</p>
        </nav>
      </div>
    </dialog>
  </Teleport>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'

const props = defineProps<{ isAdmin?: boolean }>()
const router = useRouter()
const panel = ref<HTMLDialogElement>()
const field = ref<HTMLInputElement>()
const query = ref('')
const selected = ref(0)
const results = computed(() => {
  const pages = [
    ['/', '首页', 'cd ~'], ['/posts', '文章', 'ls posts/'], ['/tags', '标签', 'ls tags/'],
    ['/archive', '归档', 'git log'], ['/about', '关于我', 'whoami'],
    ['/link', '友链', 'ls links/'], ['/message-board', '留言板', 'cat messages'],
  ]
  if (props.isAdmin) pages.push(['/admin', '管理后台', 'admin'], ['/create-post', '写文章', 'new post'])
  return pages.filter(page => page.join(' ').includes(query.value.trim().toLowerCase()))
})
watch(results, () => { selected.value = 0 })
function launch() {
  query.value = ''
  selected.value = 0
  const el = panel.value!
  if (typeof el.showModal === 'function') el.showModal()
  else el.setAttribute('open', '')
  field.value?.focus()
}
function close() {
  const el = panel.value!
  if (typeof el.close === 'function') el.close()
  else el.removeAttribute('open')
}
function onKey(e: KeyboardEvent) {
  const n = results.value.length
  if (e.isComposing || !n) return
  if (e.key === 'Enter') {
    e.preventDefault()
    close()
    router.push(results.value[selected.value][0])
  } else if (e.key === 'ArrowUp' || e.key === 'ArrowDown') {
    e.preventDefault()
    selected.value = (selected.value + n + (e.key === 'ArrowUp' ? -1 : 1)) % n
    panel.value?.querySelectorAll('a')[selected.value]?.scrollIntoView({ block: 'nearest' })
  }
}
</script>

<style scoped>
.launch { color: var(--color-text-heading); font: 700 17px var(--font-mono); min-width: 44px; height: 44px; border-radius: 8px; }
.launch:hover { background: var(--color-surface-hover); }
dialog { position: fixed; inset: 0; z-index: 1001; margin: auto; background: #102428; color: #ecf8ef; border: 1px solid #486c63; border-radius: 14px; width: min(470px, 92vw); height: fit-content; max-height: 85vh; overflow: auto; }
dialog:not([open]) { display: none; }
dialog::backdrop { background: rgba(5, 13, 18, .65); }
.panel { padding: 10px 18px 18px; }
.bar, a { display: flex; align-items: center; min-height: 46px; }
.bar { font-family: var(--font-mono); color: #8eefbe; justify-content: space-between; }
.bar button { width: 44px; height: 44px; color: inherit; font-size: 24px; }
input { width: 100%; padding: 10px; color: white; background: #071a1d; border: 1px solid #4d736c; font-size: 16px; border-radius: 6px; margin: 8px 0; }
input::placeholder { color: #abc6be; }
dialog :focus-visible { outline-color: #ffb18d; }
a { color: inherit; padding: 0 12px; border-radius: 6px; }
a.active, a:hover { background: #284744; }
code { color: #98edc9; width: 55%; }
</style>
