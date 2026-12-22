# 小屋（窗前四时）

博客的首页和五个内页（文章列表、文章、关于、友链、留言板）。五个地点（阅读角、工作台、生活角、玄关、窗外山谷），点物件在原地打开纸页；文章会先走到阅读角。登录、后台、搜索、标签等其余页面仍是 SPA 的路由，由小屋链接过去。

- 源码在本目录：`src/world.js`（物件与面板）、`almanac.js`（时段与天气）、`cabin-engine.js`（运镜）、`parallax.js`（鼠标视差）、`effects.js`（动效与启动）、`pages.js`（五个内页：取数、地址、渲染、留言表单）、`skin.css` + `integrated.css` + `pages.css`、`panel.html`（骨架，含两个 `<dialog>`：`#sheet` 纸页与 `#nook` 阅读角里的文章）。
- 素材在 `src/assets/`：固定机位原画、过场板，以及 `depth/` 里的分层图（清单 `depth/manifest.json`）。
- `data.json` 是文章、友链与「关于 / 申请友链」兜底文案的内嵌快照，仅在博客接口不可达时使用。
- `markdown-entry.ts` 只有一行 `export { renderMarkdown } from "../src/utils/markdown"`：文章正文和 SPA 用同一套 Markdown 渲染（markdown-it + highlight.js）。
- `node cabin/pack.mjs`（`npm run cabin`）把以上内容打包到 `public/cabin/`：一个 5 KB 左右的 `index.html`，加上带内容哈希的 `skin.*.css` 与 `art` / `depth` / `data` / `app` / `markdown` 五个 `.js`。脚本必须外置，因为线上 nginx 的 CSP 是 `script-src 'self'`，内联脚本会被拦掉；小屋代码不用内联事件、`eval` 或外站请求，外置后即可通过。该目录是生成物，不进版本库。`npm run dev` / `npm run build` 会自动先打包；改了 `src/` 要重跑一次再刷新。
- `markdown.*.js`（约 190 KB）只在打开第一篇文章时 `import()`，列表、关于、友链、留言板都不加载；加载失败时正文退回 `<pre>` 纯文本。
- 视差：房间平面（地板、墙、家具）共享同一位移，只按深度留少量差异，家具相对地板的滑动满偏转时横向不超过 4px、竖向不超过 1px；透过窗和门看到的远景仍按纯深度移动，滞后形成纵深感。四个常数在 `src/parallax.js` 第一行。

## 与博客的接缝

- 取数（`pages.js` 的 `init()`）：`GET /api/v1/posts?page=1&per_page=50`，再按 `total_pages` 取后续页（接口上限 `per_page=50`，最多再取 9 页）；`GET /api/v1/categories`、`/site/profile`、`/friend-links`（只收 `is_active !== false`）、`/messages`。任一失败时在控制台告警，房间沿用内嵌快照，页面给「小屋暂时连不上博客。」和「再试一次」。接口地址在 `panel.html` 生成的 `window.CABIN.api`。
- 文章：`GET /posts/{slug}`（带 `X-Blog-Visitor`，计阅读数）、`/posts/{slug}/adjacent`、`/posts/{slug}/related?limit=4`。接口只给 Markdown，HTML 由 `markdown.*.js` 在浏览器里渲染，代码高亮与 SPA 一致。
- 留言：`POST /messages`，与 SPA 同一套规则——游客填昵称和邮箱（都必填），登录用户以 `GET /auth/me` 返回的账号身份提交、不填表单；新留言一律待审核。429 提示「发送得太频繁了，歇一分钟再试」，422 把字段名翻成中文。
- 身份：`sessionStorage.token` 存在即为已登录，`/auth/me` 的 `role === "super_admin"` 为屋主；决定初始陈设与留言表单的样子，不代表权限校验。
- 访客统计与 SPA 共用同一套存储（`localStorage` 的 `blog-visitor-v2`，90 天）：打开五个页面之一时 `POST /track {path, referrer}`；无头浏览器、机器人 UA、本机 localhost、管理员不计入。
- 每个页面会写 `title`、`description`、canonical、Open Graph 与 Twitter 卡片，文章另加 JSON-LD `Article`；合上纸页回到首页时这些标签全部撤掉，恢复小屋自己的标题与描述。

## 入口与地址

五个内页沿用博客一直以来的地址，旧链接与搜索引擎收录不受影响：`/posts`、`/posts/<slug>`（可带 `#标题id`）、`/about`、`/link`、`/message-board`。

- 线上：`nginx.conf` 里 `location = /` 和一条正则 `location`（匹配上述五类地址，不分大小写、容忍结尾斜杠）都用 `try_files /cabin/index.html` 交给小屋文档（每次 revalidate）；`/cabin/` 下带哈希的脚本与样式缓存一年；其余路径照旧回退到 SPA 的 `index.html`。
- 本地：`vite.config.ts` 的 `cabin-root` 插件在 dev 与 preview 下用同一条规则改写请求，行为与线上一致。
- SPA 侧：`src/router/cabinPages.ts` 是同一条规则的唯一来源，`router/index.ts` 最前面的守卫在 `router.push` / `RouterLink` 指向这五类地址时整页交接过去；若交接后又落回 SPA（服务器没有把这些地址交给小屋），4 秒内不再重复跳转，仍由原有视图渲染。`/` 路由只剩一个 `CabinGate.vue`：一落到就 `location.replace('/')`，同样有防循环。
- 小屋里：站内打开页面用 `history.pushState({pg:1})`，地址栏随之变化，后退 / 前进照常工作；「← 回到小屋」就是后退一步；标题锚点用 `replaceState`，不占历史记录。指向其它站内地址（`/search`、`/tags`、`/login`、`/admin`…）的链接照常整页跳到 SPA；外部站点开新标签页（`rel="noopener noreferrer"`）。

## 还没做的

- 文章页还缺 SPA 原有的评论、喜欢与收藏、分享、字号与专注模式；留言板还缺回复与管理员删除（后台仍可审核）。这些补齐之前，SPA 里原来的五个视图保留在仓库里，只是正常情况下到不了。
- 夜间、雨天等时段与减小动效下的内页外观沿用原型验收，这次接入没有重拍。

## 来源

迁自 `D:/blog-audit/folio-1217/cabin-interior-boards/integrated-v1`（2026-12-22，候选包 SHA-256 `39bcb56b7cd1bb4dce110956872bef1f8e065aed43848d8ec29fb3a610e29344`）。分层图由原画绘制过程重放生成，生成脚本与验收报告留在上述目录。五个内页与视差修正来自 `D:/blog-audit/folio-1217/cabin-pages-v1`（2026-12-22，候选包 SHA-256 `d30735d221293fc2c255316eb7506c9d405472e1973bc9407d58281026e09146`）。
