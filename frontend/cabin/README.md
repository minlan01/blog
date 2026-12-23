# 小屋（窗前四时）

博客的首页和五个内页（文章列表、文章、关于、友链、留言板）。五个地点（阅读角、工作台、生活角、玄关、窗外山谷），点物件在原地打开纸页；文章会先走到阅读角。文章页上的批注（评论）、喜欢与收藏、分享、字号、专注阅读，以及留言板的回复与屋主撤下留言，都在小屋里完成。登录、后台、搜索、标签等其余页面仍是 SPA 的路由，由小屋链接过去。

- 源码在本目录：`src/world.js`（物件与面板）、`almanac.js`（时段与天气）、`cabin-engine.js`（运镜）、`parallax.js`（鼠标视差）、`effects.js`（窗外景、猫、蒸汽、灯晕、唱片与山谷的动效，以及启动）、`pages.js`（五个内页：取数、地址、渲染，以及文章页的批注、喜欢 / 收藏、分享、字号、专注阅读和留言板的回复 / 撤下）、`skin.css` + `integrated.css` + `pages.css`、`panel.html`（骨架，含三个 `<dialog>`：`#sheet` 纸页、`#nook` 阅读角里的文章、`#zoom` 放大的图片）。
- 素材在 `src/assets/`：固定机位原画、过场板，以及 `depth/` 里的分层图（清单 `depth/manifest.json`）。
- `data.json` 是文章、友链与「关于 / 申请友链」兜底文案的内嵌快照，仅在博客接口不可达时使用。
- `markdown-entry.ts` 只有一行 `export { renderMarkdown } from "../src/utils/markdown"`：文章正文和 SPA 用同一套 Markdown 渲染（markdown-it + highlight.js）。
- `node cabin/pack.mjs`（`npm run cabin`）把以上内容打包到 `public/cabin/`：一个 5 KB 左右的 `index.html`，加上带内容哈希的 `skin.*.css` 与 `art` / `depth` / `data` / `app` / `markdown` 五个 `.js`。脚本必须外置，因为线上 nginx 的 CSP 是 `script-src 'self'`，内联脚本会被拦掉；小屋代码不用内联事件、`eval` 或外站请求，外置后即可通过。该目录是生成物，不进版本库。`npm run dev` / `npm run build` 会自动先打包；改了 `src/` 要重跑一次再刷新。
- `markdown.*.js`（约 190 KB）只在打开第一篇文章时 `import()`，列表、关于、友链、留言板都不加载；加载失败时正文退回 `<pre>` 纯文本。
- 视差：房间平面（地板、墙、家具）共享同一位移，只按深度留少量差异，家具相对地板的滑动满偏转时横向不超过 4px、竖向不超过 1px；透过窗和门看到的远景仍按纯深度移动，滞后形成纵深感。四个常数在 `src/parallax.js` 第一行。

## 与博客的接缝

- 取数（`pages.js` 的 `init()`）：`GET /api/v1/posts?page=1&per_page=50`，再按 `total_pages` 取后续页（接口上限 `per_page=50`，最多再取 9 页）；`GET /api/v1/categories`、`/site/profile`、`/friend-links`（只收 `is_active !== false`）、`/messages`。任一失败时在控制台告警，房间沿用内嵌快照，页面给「小屋暂时连不上博客。」和「再试一次」。接口地址在 `panel.html` 生成的 `window.CABIN.api`。
- 文章：`GET /posts/{slug}`（带 `X-Blog-Visitor`，计阅读数）、`/posts/{slug}/adjacent`、`/posts/{slug}/related?limit=4`。接口只给 Markdown，HTML 由 `markdown.*.js` 在浏览器里渲染，代码高亮与 SPA 一致。正文里的每个代码块右上角有「复制」按钮、左下角标出语言（剪贴板不可用时提示「复制失败，请选中后复制」）；正文图片可以点开放大（聚焦后按 Enter 或空格也行），Esc、× 或点暗处只收起图片，文章不受影响。
- 批注（即评论）：`GET /comments?post_id=`、`POST /comments`（登录，10 次 / 分钟，最多嵌套三层，父评论须在同一篇文章下）、`DELETE /comments/{id}`（本人或屋主）。批注里的 Markdown 与正文用同一套渲染；回复在原批注下面就地展开。
- 喜欢与收藏：`GET /posts/{id}/reactions`（公开计数）、`POST /posts/{id}/reactions`（登录，`{type: like | bookmark}`，30 次 / 分钟）、`GET /posts/me/bookmarks`（登录后找回自己的收藏）。本机在 `localStorage.cabin-likes` 另记一份按用户 id 分的喜欢与收藏，按钮状态不必等接口；接口保存失败时按钮弹回并提示「没记上，网络不顺，再试一次」。收藏后文章页的右上角出现一条书签带。
- 分享：复制链接、QQ / X / 微博的分享地址、微信二维码图片（`api.qrserver.com`，与 SPA 文章页同一个来源）。剪贴板不可用时（例如非安全上下文的 http）提示从地址栏复制。
- 字号与专注阅读：沿用 SPA 的 `localStorage` 键 `blog-font-scale`（85%–135%）与 `blog-focus-mode`；小屋里叫「拉上窗帘 / 拉开窗帘」，拉上后只留正文，Esc 拉开。文章默认用纸页打开，工具条上保留「阅读角」切换；选择记在 `localStorage.cabin-article-mode`。
- 留言：`POST /messages`，与 SPA 同一套规则——游客填昵称和邮箱（都必填），登录用户以 `GET /auth/me` 返回的账号身份提交、不填表单；新留言一律待审核。429 提示「发送得太频繁了，歇一分钟再试」，422 把字段名翻成中文。回信带 `parent_id`（游客回信与 SPA 一样记作「匿名用户」）；屋主可「撤下」已公开的留言（`DELETE /messages/{id}`，两步确认）。
- 登录门：未登录时点喜欢、收藏或写批注，先去 `/login?redirect=<当前小屋地址>`；SPA 登录后 `router.push` 回这个地址，路由守卫再整页交回小屋。
- 身份：右上角的标签就是登录入口。未登录显示「访客 · 登录」，点击去 `/login?redirect=/`，登录后回到小屋；`sessionStorage.token` 存在即为已登录，再用 `GET /auth/me` 的 `role` 定身份——`super_admin` 是屋主，其余是朋友，401 / 403 时清掉 token 回到访客；已登录时点标签打开账号弹层（个人中心、退出登录 = `POST /auth/logout`）。身份决定陈设与留言表单的样子，不代表权限校验。
- 时段与天气：窗外景默认跟随时钟（清晨 / 白天 / 黄昏 / 深夜四幅山谷图，按房间的窗口裁剪：工作台的六格窗、阅读角的圆窗、玄关的门上窗与右窗；窗外山谷整幅替换），手动选时段立即生效，「跟随时间」回到自动。天气每次来访随机一种，之后每 20 分钟随机换一种；雨只落在窗外，雷雨带闪电。
- 唱片机：`GET /upload/music`（公开，不用登录）列出博客音乐库，在小屋里用 `Audio` 播放，上一首 / 播放暂停 / 下一首、进度与曲目都在生活角的弹层里；合上弹层继续播，底部的「唱片机」按钮显示播放状态。浏览器不允许未经点击就出声，所以不会自动播放。
- 访客统计与 SPA 共用同一套存储（`localStorage` 的 `blog-visitor-v2`，90 天）：打开五个页面之一时 `POST /track {path, referrer}`；无头浏览器、机器人 UA、本机 localhost、管理员不计入。
- 每个页面会写 `title`、`description`、canonical、Open Graph 与 Twitter 卡片，文章另加 JSON-LD `Article`；合上纸页回到首页时这些标签全部撤掉，恢复小屋自己的标题与描述。

## 入口与地址

五个内页沿用博客一直以来的地址，旧链接与搜索引擎收录不受影响：`/posts`、`/posts/<slug>`（可带 `#标题id`）、`/about`、`/link`、`/message-board`。

- 线上：`nginx.conf` 里 `location = /` 和一条正则 `location`（匹配上述五类地址，不分大小写、容忍结尾斜杠）都用 `try_files /cabin/index.html` 交给小屋文档（每次 revalidate）；`/cabin/` 下带哈希的脚本与样式缓存一年；其余路径照旧回退到 SPA 的 `index.html`。
- 本地：`vite.config.ts` 的 `cabin-root` 插件在 dev 与 preview 下用同一条规则改写请求，行为与线上一致。
- SPA 侧：`src/router/cabinPages.ts` 是同一条规则的唯一来源，`router/index.ts` 最前面的守卫在 `router.push` / `RouterLink` 指向这五类地址时整页交接过去；若交接后又落回 SPA（服务器没有把这些地址交给小屋），4 秒内不再重复跳转，仍由原有视图渲染。`/` 路由只剩一个 `CabinGate.vue`：一落到就 `location.replace('/')`，同样有防循环。
- 小屋里：站内打开页面用 `history.pushState({pg:1})`，地址栏随之变化，后退 / 前进照常工作；「← 回到小屋」就是后退一步；标题锚点用 `replaceState`，不占历史记录。指向其它站内地址（`/search`、`/tags`、`/login`、`/admin`…）的链接照常整页跳到 SPA；外部站点开新标签页（`rel="noopener noreferrer"`）。

## 还没做的

- SPA 里原来的五个视图（`PostsView`、`PostDetailView`、`AboutView`、`FriendLinksView`、`MessageBoardView`）仍保留在仓库里，正常情况下到不了；确认小屋这五个页面不再需要回退后再删。
- 陈设按身份只有三套（访客 / 朋友 / 屋主），由账号角色决定，没有每个用户自选样式；分类书架每层木板最多放 12 本，超出时给出全部文章的入口。
- 留言板一次列出 `GET /messages` 返回的全部留言，没有分页。
- 微信二维码来自外部服务 `api.qrserver.com`，在本机测试环境（无外网）没有加载出来，线上未实测。
- 代码块的「复制」在无头测试环境里被浏览器拒绝写剪贴板：成功分支（「已复制」、送进剪贴板的文本与代码一致、两秒后复原）是用替身的 `writeText` 验的，失败分支走的是真实拒绝；真实浏览器里的系统剪贴板未实测。
- 内页在夜间、雨天下的外观沿用原型验收，这次没有重拍（时段、天气、减弱动态与 375px 宽度下的小屋场景已重拍）。

## 来源

迁自 `D:/blog-audit/folio-1217/cabin-interior-boards/integrated-v1`（2026-12-22，候选包 SHA-256 `39bcb56b7cd1bb4dce110956872bef1f8e065aed43848d8ec29fb3a610e29344`）。分层图由原画绘制过程重放生成，生成脚本与验收报告留在上述目录。五个内页与视差修正来自 `D:/blog-audit/folio-1217/cabin-pages-v1`（2026-12-22，候选包 SHA-256 `d30735d221293fc2c255316eb7506c9d405472e1973bc9407d58281026e09146`）。
