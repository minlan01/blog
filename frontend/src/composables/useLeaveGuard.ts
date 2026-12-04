import { onMounted, onUnmounted } from 'vue'
import { onBeforeRouteLeave } from 'vue-router'

const DEFAULT_MESSAGE = '这篇内容还没有保存到服务器，离开会丢失本次修改（本地草稿会保留），确定离开吗？'

/**
 * 编辑器离开拦截：站内路由跳转弹确认，关标签/刷新走 beforeunload。
 * isDirty 用函数传入，避免捕获到旧值。
 */
export function useLeaveGuard(isDirty: () => boolean, message = DEFAULT_MESSAGE) {
  onBeforeRouteLeave(() => {
    if (!isDirty()) return true
    return window.confirm(message)
  })

  const onBeforeUnload = (event: BeforeUnloadEvent) => {
    if (!isDirty()) return
    event.preventDefault()
    event.returnValue = ''
  }

  onMounted(() => window.addEventListener('beforeunload', onBeforeUnload))
  onUnmounted(() => window.removeEventListener('beforeunload', onBeforeUnload))
}
