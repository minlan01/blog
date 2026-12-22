# 小屋（窗前四时）

博客的沉浸式入口页：五个地点（阅读角、工作台、生活角、玄关、窗外山谷），点物件进入博客对应页面。

- 源码在本目录：`src/world.js`（物件与面板）、`almanac.js`（时段与天气）、`cabin-engine.js`（运镜）、`parallax.js`（鼠标视差）、`effects.js`（动效与启动）、`skin.css` + `integrated.css`、`panel.html`（骨架）。
- 素材在 `src/assets/`：固定机位原画、过场板，以及 `depth/` 里的分层图（清单 `depth/manifest.json`）。
- `data.json` 是文章与友链的内嵌快照，仅在博客接口不可达时兜底。
- `node cabin/pack.mjs`（`npm run cabin`）把以上内容打包成单文件 `public/cabin/index.html`；该文件是生成物，不进版本库。`npm run dev` / `npm run build` 会自动先打包。

## 与博客的接缝

- 文章：`GET /api/v1/posts?page=1&per_page=50`，再按 `total_pages` 取后续页（接口上限 `per_page=50`，最多再取 9 页）；友链：`GET /api/v1/friend-links`（只收 `is_active !== false`）。接口地址在 `panel.html` 的 `window.CABIN.api`。任一失败时在控制台告警并沿用内嵌快照。
- 指向 `chiyeblog.cn` 的链接会改写为站内路径并在当前标签页打开；其它站点仍开新标签页。
- 身份：`sessionStorage.token` 存在即为已登录，`localStorage.user.role === "super_admin"` 为屋主；决定初始陈设，不代表权限校验。

## 入口

- 导航栏（桌面与移动菜单）与首页首屏的「小屋」都指向 `/cabin/`。它是独立页面，不经过 vue-router；地址务必带尾斜杠（Vite 预览下 `/cabin` 会回退到 SPA，线上 nginx 会 301 到 `/cabin/`）。
- 小屋里的文章、登录、友链等站内链接走当前标签页，由 SPA 接管；外部站点开新标签页（`rel="noopener noreferrer"`）。

## 来源

迁自 `D:/blog-audit/folio-1217/cabin-interior-boards/integrated-v1`（2026-12-22，候选包 SHA-256 `39bcb56b7cd1bb4dce110956872bef1f8e065aed43848d8ec29fb3a610e29344`）。分层图由原画绘制过程重放生成，生成脚本与验收报告留在上述目录。
