/**
 * 路由切换编排用的「新页面已就绪」信号。
 *
 * 异步取数的页面（目前是文章详情）在数据落地、共享元素（封面 / 标题）渲染出来后调用
 * markPageReady()，router.beforeEach 里的 View Transition 会据此再拍新页面快照；
 * 超时（默认 420ms）则直接放行，降级成整页过渡 —— 宁可少一次 morph，也不让页面卡在半空。
 */
let armed = false
let ready = false
let pendingResolve: (() => void) | null = null

/** 一次导航开始时由路由守卫调用，重置本次信号。 */
export function armPageReady(): void {
  armed = true
  ready = false
}

/** 导航结束（无论成败）时清理，避免信号串到下一次导航。 */
export function disarmPageReady(): void {
  armed = false
  ready = false
  pendingResolve = null
}

/** 页面数据已就绪：共享元素可以进快照了。 */
export function markPageReady(): void {
  ready = true
  const resolve = pendingResolve
  pendingResolve = null
  resolve?.()
}

/** 等待页面就绪，最多 timeout 毫秒；未 arm 或已就绪时立即返回。 */
export function waitPageReady(timeout = 420): Promise<void> {
  if (!armed || ready) return Promise.resolve()
  return new Promise<void>((resolve) => {
    pendingResolve = resolve
    setTimeout(() => {
      if (pendingResolve === resolve) {
        pendingResolve = null
        resolve()
      }
    }, timeout)
  })
}
