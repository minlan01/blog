// 小屋内页的地址：/posts、/posts/<slug>、/about、/link、/message-board（不分大小写，容忍结尾斜杠）。
// 这五类地址由 public/cabin 的独立文档承担；nginx.conf 与 vite.config.ts 把它们直接交给那份文档，
// SPA 的路由守卫（router/index.ts）用同一条规则把 router.push / RouterLink 整页交接过去。
export const CABIN_PAGE = /^\/(?:posts(?:\/[^/?#]+)?|about|link|message-board)\/?(?:[?#]|$)/i

export const isCabinPage = (path: string) => CABIN_PAGE.test(path)
