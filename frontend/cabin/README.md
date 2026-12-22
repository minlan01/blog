# 小屋（窗前四时）

博客的首页：五个地点（阅读角、工作台、生活角、玄关、窗外山谷），点物件进入博客对应页面。文章、登录、后台等仍是 SPA 的独立路由，由小屋链接过去。

- 源码在本目录：`src/world.js`（物件与面板）、`almanac.js`（时段与天气）、`cabin-engine.js`（运镜）、`parallax.js`（鼠标视差）、`effects.js`（动效与启动）、`skin.css` + `integrated.css`、`panel.html`（骨架）。
- 素材在 `src/assets/`：固定机位原画、过场板，以及 `depth/` 里的分层图（清单 `depth/manifest.json`）。
- `data.json` 是文章与友链的内嵌快照，仅在博客接口不可达时兜底。
- `node cabin/pack.mjs`（`npm run cabin`）把以上内容打包到 `public/cabin/`：一个 4 KB 左右的 `index.html`，加上带内容哈希的 `skin.*.css` 与 `art` / `depth` / `data` / `app` 四个 `.js`。脚本必须外置，因为线上 nginx 的 CSP 是 `script-src 'self'`，内联脚本会被拦掉；小屋代码不用内联事件、`eval` 或外站请求，外置后即可通过。该目录是生成物，不进版本库。`npm run dev` / `npm run build` 会自动先打包；改了 `src/` 要重跑一次再刷新。

## 与博客的接缝

- 文章：`GET /api/v1/posts?page=1&per_page=50`，再按 `total_pages` 取后续页（接口上限 `per_page=50`，最多再取 9 页）；友链：`GET /api/v1/friend-links`（只收 `is_active !== false`）。接口地址在 `panel.html` 的 `window.CABIN.api`。任一失败时在控制台告警并沿用内嵌快照。
- 指向 `chiyeblog.cn` 的链接会改写为站内路径并在当前标签页打开；其它站点仍开新标签页。
- 身份：`sessionStorage.token` 存在即为已登录，`localStorage.user.role === "super_admin"` 为屋主；决定初始陈设，不代表权限校验。

## 入口：小屋就是站点根路径

- 线上：`nginx.conf` 的 `location = /` 用 `try_files /cabin/index.html` 把 `/` 指到小屋文档（每次 revalidate）；`/cabin/` 下带哈希的脚本与样式缓存一年；其余路径照旧回退到 SPA 的 `index.html`。
- 本地：`vite.config.ts` 的 `cabin-root` 插件在 dev 与 preview 下把 `/` 改写到 `/cabin/index.html`，行为与线上一致。
- SPA 里的 `/` 路由只剩一个 `CabinGate.vue`：一落到就 `location.replace('/')` 整页去小屋；4 秒内被送回来第二次则不再跳转，直接给出「进入小屋」链接（防循环刷新）。导航栏的品牌与「首页」是普通 `<a href="/">`，不经过它。
- 小屋里的文章、登录、友链等站内链接走当前标签页，由 SPA 接管；外部站点开新标签页（`rel="noopener noreferrer"`）。

## 还没做的

- SPA 内页（文章、归档、登录、后台、404 等）仍是原来的样式，没有换成小屋的皮肤；小屋文档自身也还没有 canonical / Open Graph 标签。
- `nginx.conf` 的根路径规则还没在真实 nginx 上跑过（本机没有 nginx 与 Docker），首次部署时按健康检查与公网首页内容核对。

## 来源

迁自 `D:/blog-audit/folio-1217/cabin-interior-boards/integrated-v1`（2026-12-22，候选包 SHA-256 `39bcb56b7cd1bb4dce110956872bef1f8e065aed43848d8ec29fb3a610e29344`）。分层图由原画绘制过程重放生成，生成脚本与验收报告留在上述目录。
