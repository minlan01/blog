"use strict";
// Blog pages as paper sheets over the cabin.
// The five pages keep the addresses they always had — /posts, /posts/<slug>[#<heading id>], /about, /link and
// /message-board — so links from outside and search engines stay valid. Inside the cabin a page opens as a
// sheet over the room while the address bar follows; closing it walks back through the history.
// world.js asks this file for two things: pageAct(id) takes over the room objects that open a page,
// pageKey(event) owns the keyboard while a page is open.
var PG = (() => {
  const sheet=$("#sheet"),nook=$("#nook"),box=$("#pg-body"),nookBox=$("#nk-body"),head=$("#pg-head"),crumb=$("#pg-crumb"),tools=$("#pg-tools"),nookTools=$("#nk-tools"),nookCrumb=$("#nk-crumb"),bars=[...document.querySelectorAll(".pg-progress i")],zoom=$("#zoom"),zoomImg=$("#zoom-img");
 const ROOM={posts:0,post:0,about:2,links:4,messages:3},TITLE={posts:"文章",post:"文章",about:"关于屋主",links:"友情链接",messages:"留言板"},PLACE={posts:"阅读角",post:"阅读角",about:"生活角",links:"窗外",messages:"玄关"};
 const COLORS={engineering:"var(--pg-c-engineering)",design:"var(--pg-c-design)",essays:"var(--pg-c-essays)"},HUES=["#5163b8","#b8742a","#4f8a5b","#8a6a8f","#b5522a","#3f7f9c"];
 const MODE_KEY="cabin-article-mode",EMAIL=/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/,MAX_CONTENT=2000;
 const SCALE_KEY="blog-font-scale",FOCUS_KEY="blog-focus-mode",ANON={name:"匿名用户",email:"anonymous@guest.local"};
  const api=(window.CABIN&&CABIN.api)||"/api/v1",MARKDOWN=(window.CABIN&&CABIN.markdown)||"";
  const SITE="赤夜冥岚的编程小屋",DEFAULT_IMAGE="/images/about-avatar.png",SEO={posts:["文章","浏览所有技术文章，涵盖前后端开发、系统设计等领域"],about:["关于","了解赤夜冥岚 — AI Agent 全栈开发工程师"],links:["友链","友情链接 — 与优秀的技术博客互链"],messages:["留言板","欢迎留言交流，分享你的想法和建议"]};
  const store={posts:[],bySlug:new Map(),categories:[],profile:{},links:[],messages:[],copy:data.copy||{},avatar:null,error:""};
  let route=null,filter={q:"",cat:""},wantFocus="",keep=0,guard=0,lastFocus=null,frame=0,seq=0,loaded=false,ready=Promise.resolve(),me=null,meTried=false,visitor="",visitorUntil=0;

 // ---- tiny DOM builder: text goes in through textContent, only rendered markdown uses innerHTML ----
 const SVG=new Set(["svg","circle","path"]),h=(tag,attrs,...kids)=>{const e=document.createElementNS(SVG.has(tag)?"http://www.w3.org/2000/svg":"http://www.w3.org/1999/xhtml",tag);if(attrs)for(const k in attrs){const v=attrs[k];if(v===undefined||v===null||v===false)continue;if(k==="class")e.setAttribute("class",v);else if(k==="html")e.innerHTML=v;else if(k.slice(0,2)==="on"&&typeof v==="function")e.addEventListener(k.slice(2),v);else if(v===true)e.setAttribute(k,"");else e.setAttribute(k,v)}for(const kid of kids.flatMap(k=>Array.isArray(k)?k:[k])){if(kid===undefined||kid===null||kid===false||kid==="")continue;e.append(kid.nodeType?kid:document.createTextNode(String(kid)))}return e};
 const esc=s=>String(s).replace(/[&<>"]/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c]));
 const date=s=>String(s||"").slice(0,10).replaceAll("-","."),mins=p=>String(p.reading_time||"").replace(/\s*min\b/," 分钟")||"几分钟",catName=p=>p.category?.name||p.tags?.[0]?.name||"文章",color=p=>COLORS[p.category?.slug]||"var(--pg-c-other)";
 const host=u=>{try{return new URL(u).host.replace(/^www\./,"")}catch(e){return u}};
 const paras=t=>String(t).split("\n").map(s=>s.trim()).filter(Boolean);
 const highlights=t=>String(t).split("\n").filter(Boolean).map(line=>{const [tag="",title="",text=""]=line.split("|");return {tag:tag.trim(),title:title.trim(),text:text.trim()}});
 const tocOf=html=>[...html.matchAll(/<h([23]) id="([^"]*)">([\s\S]*?)<\/h\1>/g)].map(m=>({level:+m[1],id:m[2],text:m[3].replace(/<[^>]+>/g,"").replace(/&amp;/g,"&").replace(/&lt;/g,"<").replace(/&gt;/g,">").replace(/&quot;/g,'"').replace(/&#39;/g,"'")}));

  // ---- data: straight from the blog API, the same endpoints the SPA used. data.json is the packed
  //      snapshot that dresses the shelves until the first answer arrives — or when none does. ----
  function use(d){
   store.posts=d.posts||[];store.bySlug=new Map(store.posts.map(p=>[p.slug,p]));store.categories=d.categories||[];store.profile=d.profile||{};store.links=d.links||[];store.messages=d.messages||[];store.avatar=d.profile?.avatar||null;
   if(store.posts.length)articles=store.posts.map(articleRow);   // the shelf in the reading corner
   if(store.links.length)links=store.links.map(f=>[f.name,f.url,f.description||"",f.category||"朋友"]);   // the cabins outside
   loaded=true;refreshContent();
  }
  const get=(p,headers)=>fetch(api+p,{headers:{Accept:"application/json",...headers}}).then(r=>{if(!r.ok)throw Error(p+" "+r.status);return r.json()}),arr=v=>Array.isArray(v)?v:Array.isArray(v?.items)?v.items:[];
  async function init(){
   store.error="";
   try{
    // The API caps per_page at 50: read the first page, then the remaining pages (at most 9 more).
    const allPosts=async()=>{const one=await get("/posts?page=1&per_page=50"),pages=Math.min(Math.max(0,(one.total_pages||1)-1),9),rest=await Promise.all(Array.from({length:pages},(_,i)=>get("/posts?page="+(i+2)+"&per_page=50")));return [one,...rest].flatMap(p=>Array.isArray(p?.items)?p.items:[])};
    const [posts,categories,profile,pals,mail]=await Promise.all([allPosts(),get("/categories").catch(()=>null),get("/site/profile").catch(()=>null),get("/friend-links").catch(()=>null),get("/messages").catch(()=>null)]);
    use({posts,categories,profile,links:arr(pals).filter(f=>f.is_active!==false),messages:arr(mail)});
   }catch(err){store.error=err.message||String(err);console.warn("cabin pages: live content unavailable, the shelves keep the packed snapshot",err)}
  }
  let renderer=null;
  const markdown=source=>{
   // The blog's renderer (markdown-it + highlight.js, see src/utils/markdown.ts) is a chunk of its own,
   // fetched when the first article is opened. If it cannot be fetched the text still shows, as plain text.
   if(!renderer)renderer=import(MARKDOWN).then(m=>m.renderMarkdown,err=>{console.warn("cabin pages: markdown chunk unavailable",err);renderer=null;return null});
   return renderer.then(render=>render?render(source):"<pre>"+esc(source)+"</pre>");
  };
  async function post(slug){
   const p=store.bySlug.get(slug);
   if(p&&p.html)return p;
   const [d,adj,rel]=await Promise.all([get("/posts/"+slug,await visitorHeaders()),get("/posts/"+slug+"/adjacent").catch(()=>null),get("/posts/"+slug+"/related?limit=4").catch(()=>null)]);
   const marks=await get("/posts/"+d.id+"/reactions").catch(()=>null);   // the public count is keyed by the post id, not its address
   const html=await markdown(String(d.content_markdown||""));
   const full={...d,tags:arr(d.tags),cover:d.cover_image||p?.cover||null,html,reactions:reactionsOf(marks),toc:tocOf(html),adjacent:{prev:adj?.prev?.slug??null,next:adj?.next?.slug??null},related:arr(rel).map(r=>r.slug).filter(Boolean)};
   await markOwn(full);
   store.bySlug.set(slug,full);return full;
  }
 const around=p=>({prev:p.adjacent?.prev?store.bySlug.get(p.adjacent.prev):null,next:p.adjacent?.next?store.bySlug.get(p.adjacent.next):null});

  // ---- visitor bookkeeping, the same rules and the same storage key as the blog's analytics
  //      (src/api/analytics.ts): one reader is one visitor here and in the SPA, and nobody is counted
  //      on a local host, under automation, or as the owner. ----
  let meToken=null;
  function whoAmI(){
    // One profile per token: world.js (resolveIdentity) asks for it too, and a token the blog rejects is dropped here.
    let token=null;try{token=sessionStorage.getItem("token")}catch(e){}
    if(meTried&&meToken===token)return Promise.resolve(me);
    meTried=true;meToken=token;
    if(!token){me=null;return Promise.resolve(null)}
    return fetch(api+"/auth/me",{headers:{Accept:"application/json",Authorization:"Bearer "+token}}).then(r=>{
      if(r.status===401||r.status===403){try{sessionStorage.removeItem("token")}catch(e){/* storage blocked */}return null}
      return r.ok?r.json():null;
    }).then(user=>me=user,()=>me=null);
  }
  async function visitorHeaders(){
   if(navigator.webdriver||/headless|bot|crawler|spider|lighthouse/i.test(navigator.userAgent))return{};
   if(["localhost","127.0.0.1","[::1]"].includes(location.hostname))return{};
   try{if(sessionStorage.getItem("blog-qa")==="1")return{}}catch(e){return{}}
   const account=signedIn()?await whoAmI():null;
   if(owner()||account?.role==="super_admin"||(signedIn()&&!account))return{};
   const now=Date.now();
   try{const [id,expires]=(localStorage.getItem("blog-visitor-v2")||"").split(":");if(/^[a-f0-9]{32}$/.test(id)&&Number(expires)>now){visitor=id;visitorUntil=Number(expires)}}catch(e){/* storage blocked: this document only */}
   if(!visitor||visitorUntil<=now){
    if(!globalThis.crypto?.getRandomValues)return{};
    visitor=Array.from(crypto.getRandomValues(new Uint8Array(16)),n=>n.toString(16).padStart(2,"0")).join("");visitorUntil=now+90*86400000;
    try{localStorage.setItem("blog-visitor-v2",visitor+":"+visitorUntil)}catch(e){/* this document only */}
   }
   return{"X-Blog-Visitor":visitor};
  }
  function track(path){
   if(path.length>500||!/^\/(?:posts(?:\/[^/]+)?|about|link|message-board)$/.test(path))return;
   return visitorHeaders().then(headers=>{
    if(!headers["X-Blog-Visitor"])return;
    const referrer=document.referrer?new URL(document.referrer).origin.slice(0,500):"";
    return fetch(api+"/track",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json",...headers},body:JSON.stringify({path,referrer})});
   }).catch(err=>console.warn("cabin pages: 页面上报未完成"));
  }

  // ---- routing: the address bar is the source of truth. The five pages keep the addresses they always
  //      had (/posts, /posts/<slug>[#<heading id>], /about, /link, /message-board), so links from outside
  //      and search engines keep working. Arriving on one opens it; moving on pushes a history entry;
  //      closing leaves through history.back(), or drops in place an address the reader arrived on. ----
  const AT={posts:"/posts",about:"/about",links:"/link",messages:"/message-board"},decode=s=>{try{return decodeURIComponent(s)}catch(e){return s}};
  const match=(path,anchor)=>{
   const article=/^\/posts\/([^/]+)$/i.exec(path);
   if(article)return{page:"post",slug:decode(article[1]),anchor:decode(anchor||"")};
   for(const page in AT)if(AT[page]===path.toLowerCase())return{page};
   return{page:null};
  };
  const parse=()=>({...match(location.pathname.replace(/\/+$/,"")||"/",location.hash.slice(1)),tag:location.search?new URLSearchParams(location.search).get("tag")||"":""});
  const address=next=>next.page==="post"?"/posts/"+encodeURIComponent(next.slug)+(next.anchor?"#"+next.anchor:""):AT[next.page]||"/";
  const routeOf=raw=>{
   let u;try{u=new URL(raw,location.href)}catch(e){return null}
   if(u.origin!==location.origin||u.search)return null;               // a query string belongs to the blog's own pages (search, filters)
   const next=match(u.pathname.replace(/\/+$/,"")||"/",u.hash.slice(1));
   return next.page?next:null;
  };
  function visit(next){
   const url=address(next);
   if(location.pathname+location.search+location.hash===url){render(next);return}
   history.pushState({pg:1},"",url);render(next);
  }
  const openDialog=()=>nook.open?nook:sheet.open?sheet:null;
  const mode=()=>{try{return localStorage.getItem(MODE_KEY)==="nook"?"nook":"sheet"}catch(e){return "nook"}};
  function gone(){document.body.classList.remove("nook-open");dropAddress();route=null;seo(null);if(lastFocus?.isConnected)lastFocus.focus({preventScroll:true})}
  const dropAddress=()=>{if(parse().page)history.replaceState(null,"","/")};   // an address the reader arrived on has no entry to leave: it is dropped in place
  function closeAll(){if(zoom.open)zoom.close();if(nook.open)nook.close();if(sheet.open)sheet.close();document.body.classList.remove("nook-open")}
  function closePages(){
   if(history.state&&history.state.pg){history.back();return}     // the page was pushed onto the history: leaving it is going back
   dropAddress();closeAll();
  }
  function closed(event){
   if(guard){guard--;return}
   if(event&&event.target.open)return;                                 // closed and opened again before the close event was dispatched
   if(history.state&&history.state.pg){history.back();return}          // closed by the browser itself (back button): the address leaves the same way
   gone();
  }

  // ---- the head, written the way the SPA wrote it for the same addresses (composables/useSeo.ts) ----
  const home={title:document.title,description:$('meta[name="description"]')?.getAttribute("content")||""};
  function setMeta(attr,key,content){
   let el=document.head.querySelector("meta["+attr+"='"+key+"']");
   if(!el){el=document.createElement("meta");el.setAttribute(attr,key);el.dataset.pg="";document.head.appendChild(el)}
   el.setAttribute("content",content);
  }
  function seo(next,p){
   const page=next?.page||null;                                         // gone() passes null: put the cabin's own head back
   for(const el of document.head.querySelectorAll("[data-pg]"))el.remove();
    if(!page){const own=document.head.querySelector("meta[name='description']");if(own)own.setAttribute("content",home.description);document.title=home.title;return}   // back at home: the cabin's own title and description, nothing of ours left in the head
    const site=store.profile.site_name||SITE,fallback=SEO[page]||[TITLE[page]||"",""],image=p?.cover||location.origin+DEFAULT_IMAGE,url=location.origin+location.pathname;
    const title=(p?.title||fallback[0])+" — "+site,description=p?.summary||fallback[1];
   document.title=title;
   for(const [attr,key,content] of [["name","description",description],["property","og:title",title],["property","og:description",description],["property","og:image",image],["property","og:url",url],["property","og:type",page==="post"&&p?"article":"website"],["property","og:site_name",site],["name","twitter:card","summary_large_image"],["name","twitter:title",title],["name","twitter:description",description],["name","twitter:image",image]])setMeta(attr,key,content);
   if(!page)return;
   const canonical=document.createElement("link");canonical.rel="canonical";canonical.href=url;canonical.dataset.pg="";document.head.appendChild(canonical);
   if(page==="post"&&p){
    const article={"@context":"https://schema.org","@type":"Article",headline:p.title,description:p.summary,datePublished:p.published_at,author:{"@type":"Person",name:"赤夜冥岚"},publisher:{"@type":"Person",name:"赤夜冥岚"},mainEntityOfPage:url,image:p.cover||undefined,articleSection:p.category?.name||undefined,keywords:(p.tags||[]).map(t=>t.name).filter(Boolean).join(", ")};
    const script=document.createElement("script");script.type="application/ld+json";script.dataset.pg="";script.textContent=JSON.stringify(article).replace(/<\/script/gi,"<\\/script");document.head.appendChild(script);
   }
  }
 async function camera(dest){
  try{
   await go(dest);
   for(let i=0;i<150&&sceneTransition;i++)await new Promise(r=>setTimeout(r,100));
   if(room!==dest)await go(dest);
  }catch(err){console.warn("cabin pages: camera",err)}
 }
 async function render(next){
  const mine=++seq,kind=next.page==="post"?"post":next.page,same=route&&route.page==="post"&&next.page==="post"&&route.slug===next.slug;
  route=next;
   if(!next.page){closeAll();gone();return}
  if(modal.open)modal.close();                                   // a small paper sheet never sits under a page
  const wantNook=kind==="post"&&mode()==="nook",dlg=wantNook?nook:sheet,body=wantNook?nookBox:box;
  if(same&&next.anchor&&!keep){jump(next.anchor);return}         // only the heading changed
  if(dlg!==sheet&&sheet.open){guard++;sheet.close()}
  if(dlg!==nook&&nook.open){guard++;nook.close()}
  sheet.dataset.kind=kind;nook.dataset.kind=kind;
  dlg.classList.toggle("pg-focus",kind==="post"&&focusOn());
  head.textContent=TITLE[next.page];crumb.textContent=PLACE[next.page];nookCrumb.textContent=PLACE[next.page];
  refreshTools();
  body.replaceChildren(h("p",{class:"pg-loading"},"正在取下这一页…"));
  if(!dlg.open){lastFocus=document.activeElement;if(dlg===nook)document.body.classList.add("nook-open");dlg.showModal()}
  dlg.scrollTop=0;bars.forEach(b=>b.style.width="0");
  camera(ROOM[next.page]);
   let node,shown=true;
   try{node=await build(next,wantNook)}
   catch(err){
    // The blog could not be reached at all (the shelves keep the snapshot): say so, and offer a new attempt.
    console.warn("cabin pages: render",err);shown=false;
    node=next.page==="post"&&/\b404$/.test(err.message)?h("div",{class:"pg-empty"},h("p",null,"小屋里没有这一页：这篇文章不存在，或者还没有发布。"),h("p",null,h("a",{href:"/posts"},"回到文章列表 →"))):h("div",{class:"pg-empty"},h("p",null,loaded?"这一页暂时取不出来。":"小屋暂时连不上博客。"),h("button",{type:"button",class:"pg-btn",onclick:()=>{if(!loaded)ready=init();render(next)}},"再试一次"));
   }
   if(mine!==seq)return;                                          // the reader moved on while the page was loading
   body.replaceChildren(node);
   after(dlg,body,next,same);
   seo(next,next.page==="post"?store.bySlug.get(next.slug):null);
   if(shown&&!same)track(location.pathname);                      // the SPA reported every page view; these pages still do
  }
  // ---- reading tools: the blog's own type size and focus reading (useFontSize.ts, PostDetailView.vue) ----
  const clampScale=v=>Math.min(1.35,Math.max(0.85,Math.round(v*20)/20));
  const scale=()=>{let v=1;try{v=Number(localStorage.getItem(SCALE_KEY))}catch(e){}return v>=0.85&&v<=1.35?Math.round(v*20)/20:1};
  const focusOn=()=>{try{return localStorage.getItem(FOCUS_KEY)==="1"}catch(e){return false}};
  const applyScale=()=>document.documentElement.style.setProperty("--article-font-scale",String(scale()));
  function setScale(v){try{localStorage.setItem(SCALE_KEY,String(v))}catch(e){}applyScale();refreshTools()}
  function fontTools(){
    const g=h("span",{class:"pg-switch pg-type",role:"group","aria-label":"正文字号"}),v=scale();
    const less=btn("A−",()=>setScale(clampScale(scale()-0.05))),more=btn("A+",()=>setScale(clampScale(scale()+0.05))),same=btn("A",()=>setScale(1));
    less.setAttribute("aria-label","缩小字号");more.setAttribute("aria-label","放大字号");same.setAttribute("aria-label","恢复字号");
    same.hidden=v===1;less.disabled=v<=0.85;more.disabled=v>=1.35;
    g.append(less,same,more);return g;
  }
  function setFocus(dlg,on){try{localStorage.setItem(FOCUS_KEY,on?"1":"0")}catch(e){}dlg.classList.toggle("pg-focus",on);refreshTools()}
  function curtains(){
    const on=!!openDialog()?.classList.contains("pg-focus"),t=btn(on?"拉开窗帘":"拉上窗帘",()=>setFocus(openDialog(),!openDialog().classList.contains("pg-focus")));
    t.setAttribute("aria-pressed",String(on));t.title=on?"退出专注阅读（Esc）":"专注阅读：只留正文";
    return h("span",{class:"pg-switch pg-curtain"},t);
  }
  const readingTools=()=>route?.page==="post"?[fontTools(),curtains(),switcher()]:[];
  const refreshTools=()=>{tools.replaceChildren(...readingTools());nookTools.replaceChildren(...readingTools())};

 function switcher(){
  if(route?.page!=="post")return [];
  const m=mode(),a=btn("纸页",()=>setMode("sheet")),b=btn("阅读角",()=>setMode("nook"));
  a.setAttribute("aria-pressed",String(m==="sheet"));b.setAttribute("aria-pressed",String(m==="nook"));
  const g=h("span",{class:"pg-switch",role:"group","aria-label":"文章页的显示方式"},a,b);return g;
 }
 function setMode(m){
  if(m===mode())return;
  try{localStorage.setItem(MODE_KEY,m)}catch(e){}
  const dlg=openDialog();keep=dlg&&dlg.scrollHeight>dlg.clientHeight?dlg.scrollTop/(dlg.scrollHeight-dlg.clientHeight):0;
  render(route);
 }
 function after(dlg,body,next,same){
  if(next.anchor){jump(next.anchor)}
  else if(same&&keep){dlg.scrollTop=keep*Math.max(0,dlg.scrollHeight-dlg.clientHeight)}
  keep=0;
  if(wantFocus){const t=body.querySelector("input[type=search]");wantFocus="";if(t){t.focus();t.select()}}
  else if(!same){const t=dlg.querySelector(".pg-post-head h1")||dlg.querySelector("#pg-head")||head;t.setAttribute("tabindex","-1");t.focus({preventScroll:true})}
  tickScroll(dlg);
 }
  function jump(id){
   const dlg=openDialog(),t=dlg&&dlg.querySelector('[id="'+CSS.escape(id)+'"]');
   if(!t)return;
   if(route&&route.page==="post")history.replaceState(history.state,"",address({...route,anchor:id}));   // the heading can be copied from the address bar
   t.scrollIntoView({block:"start",behavior:reduced.matches?"auto":"smooth"});
  }

 // ---- the pages ----
  async function build(next,inNook){
   await ready;                                                   // the shelves load once; a page waits for them
   if(!loaded)throw Error(store.error||"cabin pages: no content");
   if(next.page==="posts")return postsView(next.tag);
   if(next.page==="post")return whoAmI().then(()=>post(next.slug)).then(p=>postView(p,inNook));
   if(next.page==="about")return aboutView();
   if(next.page==="links")return linksView();
   return whoAmI().then(()=>messagesView());                      // a signed-in reader writes under the account
  }
 const meta=(p,...extra)=>h("span",{class:"pg-meta"},h("span",{class:"pg-cat"},catName(p)),h("time",{datetime:p.published_at||""},date(p.published_at)),h("span",null,mins(p)),extra);
 function card(p){
  const a=h("a",{class:"pg-card",href:"/posts/"+p.slug,style:"--cat:"+color(p)});
  if(p.cover)a.append(h("span",{class:"pg-cover"},h("img",{src:p.cover,alt:"",loading:"lazy",decoding:"async"})));
  a.append(h("span",{class:"pg-card-body"},meta(p),h("span",{class:"pg-title"},p.title),p.summary?h("span",{class:"pg-sum"},p.summary):null,p.tags?.length?h("span",{class:"pg-tags"},p.tags.map(t=>h("i",null,t.name))):null));
  return a;
 }
 function postsView(tag){
  if(tag){const t=store.posts.flatMap(p=>arr(p.tags)).find(x=>x?.slug===tag);filter={q:t?.name||tag,cat:""}}   // arrived from a tag address (/posts?tag=…): the shelf starts on that tag
  const input=h("input",{type:"search",placeholder:"搜标题、标签或摘要…","aria-label":"搜索文章",value:filter.q});
  const chips=h("div",{class:"pg-chips",role:"group","aria-label":"按分类筛选"}),count=h("p",{class:"pg-count",role:"status"}),grid=h("div",{class:"pg-grid"});
  const groups=new Map();
  for(const c of store.categories)groups.set(c.slug,{slug:c.slug,name:c.name,n:0});
  const loose=store.posts.filter(p=>!p.category?.slug).length;
  if(loose)groups.set("none",{slug:"none",name:"未分类",n:loose});
  for(const p of store.posts){const g=groups.get(p.category?.slug);if(g)g.n++}
  const chip=(slug,name)=>{const b=btn(name,()=>{filter.cat=slug;apply()});b.dataset.slug=slug;return b};
  chips.append(chip("","全部 "+store.posts.length),...[...groups.values()].map(g=>chip(g.slug,g.name+" "+g.n)));
  const apply=()=>{
   filter.q=input.value;const terms=filter.q.toLowerCase().trim().split(/\s+/).filter(Boolean);
   [...chips.children].forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.slug===filter.cat)));
   const hits=store.posts.filter(p=>(filter.cat?((filter.cat==="none"?!p.category?.slug:p.category?.slug===filter.cat)):true)&&terms.every(t=>[p.title,p.summary,(p.tags||[]).map(x=>x.name).join(" "),catName(p),date(p.published_at)].join(" ").toLowerCase().includes(t)));
   grid.replaceChildren(...hits.map(card));
   if(!hits.length)grid.append(h("div",{class:"pg-empty",style:"grid-column:1/-1"},h("strong",null,"没找到，换个关键词试试。"),h("p",null,"书架上这 "+store.posts.length+" 篇都可以按标题、标签或日期找。"),h("button",{type:"button",class:"pg-btn",onclick:()=>{input.value="";filter={q:"",cat:""};apply();input.focus()}},"清除筛选")));
   count.textContent=terms.length||filter.cat?"找到 "+hits.length+" 篇":"共 "+store.posts.length+" 篇 · 新的在前";
  };
  input.addEventListener("input",apply);
  const form=h("div",{class:"pg-search",role:"search"},h("svg",{viewBox:"0 0 24 24","aria-hidden":"true"},h("circle",{cx:"10",cy:"10",r:"6.8"}),h("path",{d:"m15 15 6 6"})),input,h("kbd",{class:"pg-key"},"/"));
  apply();
  return h("div",null,form,chips,count,grid);
 }
 function article(p){
  const top=h("header",{class:"pg-post-head"},meta(p,p.view_count!=null?h("span",null,"阅读 "+p.view_count):null),h("h1",null,p.title));
  const ribbon=h("span",{class:"pg-ribbon","aria-hidden":"true",hidden:!p.reactions?.bookmark?.user_reacted});top.append(ribbon);   // a bookmark stuck into the page
  if(p.summary)top.append(h("p",{class:"pg-lead"},p.summary));
  const prose=h("div",{class:"pg-prose"});prose.innerHTML=p.html;enhance(prose);
  const art=h("article",{class:"pg-article"},top);
  if(p.cover)art.append(h("figure",{class:"pg-photo"},h("img",{src:p.cover,alt:""})));
  art.append(prose,tray(p,ribbon));
  const foot=h("footer",{class:"pg-post-foot"});
  if(p.updated_at&&date(p.updated_at)!==date(p.published_at))foot.append(h("p",{class:"pg-updated"},"最后更新 "+date(p.updated_at)));
  const {prev,next}=around(p);
  if(prev||next)foot.append(h("nav",{class:"pg-adj","aria-label":"上一篇下一篇"},prev?h("a",{href:"/posts/"+prev.slug},"← 上一篇",h("b",null,prev.title)):h("span"),next?h("a",{class:"next",href:"/posts/"+next.slug},"下一篇 →",h("b",null,next.title)):h("span")));
  const related=(p.related||[]).map(s=>store.bySlug.get(s)).filter(Boolean);
  if(related.length)foot.append(h("section",{class:"pg-related"},h("h2",null,"相关文章"),h("ul",null,related.map(r=>h("li",null,h("a",{class:"pg-rel",href:"/posts/"+r.slug},h("span",null,r.title),h("small",null,date(r.published_at))))))));
  art.append(foot,notes(p));return art;
 }
  // ---- the page's own marks: like and bookmark (endpoints/reactions.py), and passing the page on ----
  const loginLink=(text,href)=>h("a",{class:"pg-btn",href:(href||"/login")+"?redirect="+encodeURIComponent(location.pathname+location.hash)},text);
  const reactionsOf=r=>({like:{count:r?.likes||0,user_reacted:false},bookmark:{count:r?.bookmarks||0,user_reacted:false}});
  const markText=(state,label)=>label+(state.count>0?" "+state.count:"");
  const authHeaders=()=>({Accept:"application/json","Content-Type":"application/json",Authorization:"Bearer "+sessionStorage.getItem("token")});
  // The blog's public count says how many, not whose: my bookmark stands on the bookmark shelf (/posts/me/bookmarks), my like is remembered on this device.
  const likeMemory=uid=>{try{const m=JSON.parse(localStorage.getItem("cabin-likes")||"{}");return Array.isArray(m[uid])?m[uid].map(Number):[]}catch(e){return[]}};
  const rememberLike=(uid,id,on)=>{try{const m=JSON.parse(localStorage.getItem("cabin-likes")||"{}"),keep=likeMemory(uid).filter(x=>x!==id);if(on)keep.push(id);m[uid]=keep;localStorage.setItem("cabin-likes",JSON.stringify(m))}catch(e){}};
  async function markOwn(p){
   if(!signedIn())return p;
   const account=await whoAmI().catch(()=>null);if(!account)return p;
   const shelf=await get("/posts/me/bookmarks",authHeaders()).catch(()=>null);
   if(Array.isArray(shelf?.items))p.reactions.bookmark.user_reacted=shelf.items.some(x=>x?.id===p.id);
   p.reactions.like.user_reacted=likeMemory(account.id).includes(p.id);return p;
  }
  function tray(p,ribbon){
    const box=h("div",{class:"pg-tray"}),note=h("p",{class:"pg-tray-note",role:"status"});
    let like,mark;
    const paint=(type,state)=>{const el=type==="like"?like:mark;el.setAttribute("aria-pressed",String(state.user_reacted));el.textContent=markText(state,type==="like"?"喜欢":"夹进书里");if(type==="bookmark")ribbon.hidden=!state.user_reacted};
    const react=type=>async()=>{
      const before={...p.reactions[type]},next=!before.user_reacted;                 // the mark shows at once and comes back if the blog did not take it
      paint(type,{count:before.count+(next?1:-1),user_reacted:next});note.textContent="";
      try{const r=await fetch(api+"/posts/"+p.id+"/reactions",{method:"POST",headers:authHeaders(),body:JSON.stringify({type})});answer=r.ok?await r.json():null;if(!r.ok)throw Error(r.status);p.reactions[type]={count:answer.count||0,user_reacted:answer.action!=="removed"};if(type==="like"&&me)rememberLike(me.id,p.id,p.reactions.like.user_reacted);paint(type,p.reactions[type])}
      catch(err){paint(type,before);note.textContent="没记上，网络不顺，再试一次"}
    };
    if(signedIn()){like=btn("",react("like"));mark=btn("",react("bookmark"))}
    else{like=loginLink("喜欢");mark=loginLink("夹进书里");like.title=mark.title="登录后可以喜欢和收藏"}   // the blog's SPA asks for a login first; here the door is one click away
    like.classList.add("pg-btn","pg-like");mark.classList.add("pg-btn","pg-mark");
    const share=btn("递给朋友",()=>{const pop=box.querySelector(".pg-share-pop"),open=pop.hidden;closeShare();pop.hidden=!open;share.setAttribute("aria-expanded",String(open))});
    share.className="pg-btn pg-share";share.setAttribute("aria-haspopup","true");share.setAttribute("aria-expanded","false");
    paint("like",p.reactions.like);paint("bookmark",p.reactions.bookmark);
    box.append(like,mark,share,sharePop(p),note);return box;
  }
  function sharePop(p){
    const url=location.origin+"/posts/"+p.slug,q=(u,params)=>u+"?"+new URLSearchParams(params).toString();
    const copy=btn("复制链接",async()=>{
      let ok=false;
      try{await navigator.clipboard.writeText(url);ok=true}catch(e){const t=h("textarea",{readonly:""});t.value=url;t.style.cssText="position:fixed;left:-9999px;top:0;opacity:0";document.body.append(t);t.select();try{ok=document.execCommand("copy")}catch(e2){}t.remove()}
      copy.textContent=ok?"已复制!":"复制失败，请从地址栏复制";
    });
    copy.className="pg-btn";
    const out=(name,u)=>h("a",{class:"pg-btn",href:u,target:"_blank",rel:"noopener noreferrer"},name);
    return h("div",{class:"pg-share-pop",hidden:true},h("p",{class:"pg-share-url"},url),
     h("div",{class:"pg-share-row"},copy,out("QQ",q("https://connect.qq.com/widget/shareqq/index.html",{url,title:p.title,summary:p.summary||""})),out("X",q("https://twitter.com/intent/tweet",{url,text:p.title})),out("微博",q("https://service.weibo.com/share/share.php",{url,title:p.title}))),
     h("span",{class:"pg-qr"},h("img",{src:"https://api.qrserver.com/v1/create-qr-code/?size=200x200&data="+encodeURIComponent(url),alt:"用微信扫码分享这篇文章",width:"96",height:"96",loading:"lazy",referrerpolicy:"no-referrer"}),h("small",null,"用微信扫码分享")));
  }
  function closeShare(){
    for(const pop of document.querySelectorAll(".pg-share-pop"))if(!pop.hidden){pop.hidden=true;const b=pop.parentElement.querySelector(".pg-share");if(b)b.setAttribute("aria-expanded","false")}
  }
  // ---- margin notes: the blog's comments, pinned beside the text (endpoints/comments.py) ----
  const when=s=>{const d=new Date(s);return isNaN(d)?date(s):d.toLocaleString("zh-CN",{dateStyle:"long",timeStyle:"short"})};
  const inline=async src=>{                                          // a note is one paragraph: bold, italics, code, links; line breaks stay
    const render=await renderer,line=t=>render?render(String(t)).replace(/^<p>|<\/p>\n?$/g,""):esc(t),out=[];
    for(const t of String(src||"").split("\n"))out.push(await line(t));
    return out.join("<br>")||" ";
  };
  function notes(p){
    const sec=h("section",{class:"pg-notes","aria-label":"页边批注"}),num=h("span",{class:"pg-count",role:"status"},""),list=h("div",{class:"pg-note-list"}),notice=h("p",{class:"pg-notice",role:"status",hidden:true});
    const say=t=>{notice.textContent=t;notice.hidden=!t};
    let all=[],shown=5;
    const more=btn("",()=>{shown+=5;paint()});more.className="pg-btn pg-more";more.hidden=true;
    const size=c=>1+(c.replies||[]).reduce((n,r)=>n+size(r),0);
    const paint=()=>{num.textContent="("+all.reduce((n,c)=>n+size(c),0)+")";list.replaceChildren(...all.slice(0,shown).map(c=>card(c,0)));more.hidden=all.length<=shown;more.textContent="翻到更多批注 ("+(all.length-shown)+")"};
    async function load(){
      try{all=arr(await get("/comments?post_id="+p.id));paint()}
      catch(err){const again=btn("再试一次",load);again.className="pg-btn";list.replaceChildren(h("p",{class:"pg-err"},"评论加载失败，请刷新页面重试"),again)}
    }
    const mine=c=>me?.role==="super_admin"||me?.id===c.user_id;
    async function sendNote(body){
     const r=await fetch(api+"/comments",{method:"POST",headers:authHeaders(),body:JSON.stringify(body)}),detail=r.ok?null:await r.json().catch(()=>null)?.detail;
     if(r.ok)return true;
     say(r.status===429?"批注发得太快了，歇一分钟再试":typeof detail==="string"?detail:"评论发表失败，请稍后重试");return false;
    }
    function card(c,depth){
      const body=h("p"),node=h("article",{class:"pg-note"+(depth?" pg-note-child":"")},h("header",null,h("b",null,c.author_name||"匿名"),h("time",null,when(c.created_at))),body);
      inline(c.content).then(html=>body.innerHTML=html);
      const acts=h("div",{class:"pg-msg-acts"});
      if(signedIn()){
        if(depth<2){const reply=btn("回复",()=>{node.querySelector(":scope>.pg-inline")?.remove();const form=replyForm(c);node.append(form);form.querySelector("textarea").focus()});reply.className="pg-act";acts.append(reply)}   // the blog stops a thread at three layers
        if(mine(c))acts.append(withdraw(c));
      }
      node.append(acts);
      const kids=(c.replies||[]).map(r=>card(r,depth+1));
      if(kids.length)node.append(h("div",{class:"pg-note-kids"},kids));
      return node;
    }
    function replyForm(c){
      const box=h("div",{class:"pg-inline pg-field"}),ta=h("textarea",{rows:"3",maxlength:"2000",placeholder:"回复 "+(c.author_name||"匿名")+"..."}),go=btn("回复",send),cancel=btn("取消",()=>box.remove());
      const form=h("form",{class:"pg-inline-row",novalidate:""},go,cancel);
      async function send(event){
       event.preventDefault();const content=ta.value.trim();if(!content){ta.focus();return}
       go.disabled=true;go.textContent="回复中...";
       const ok=await sendNote({content,post_id:p.id,parent_id:c.id});
       go.disabled=false;go.textContent="回复";if(ok){box.remove();say("回复贴上了。");await load()}
      }
      go.className="pg-btn pg-btn-solid";go.type="submit";cancel.className="pg-btn";form.addEventListener("submit",send);
      box.append(ta,form);return box;
    }
    function withdraw(c){
      const b=btn("删除",async()=>{
        if(!b.dataset.arm){b.dataset.arm="1";b.textContent="确认删除";b.classList.add("pg-arm");setTimeout(()=>{if(b.isConnected){delete b.dataset.arm;b.textContent="删除";b.classList.remove("pg-arm")}},4000);return}   // two steps: a note is not taken down by accident
        b.disabled=true;
        try{const r=await fetch(api+"/comments/"+c.id,{method:"DELETE",headers:authHeaders()});if(!r.ok)throw Error(r.status);await load()}
        catch(err){b.disabled=false;delete b.dataset.arm;b.textContent="删除";b.classList.remove("pg-arm");say("删除评论失败，请稍后重试")}
      });
      b.className="pg-act";return b;
    }
    function writeForm(){
      if(!signedIn())return h("div",{class:"pg-note-form"},h("p",{class:"pg-note"},"批注要登录后才能写。"),h("div",{class:"pg-actions"},loginLink("登录"),loginLink("注册","/register")));
      const ta=h("textarea",{id:"pg-note-text",rows:"4",maxlength:"2000",placeholder:"写下你的批注..."}),go=btn("发表批注",send);
      const form=h("form",{class:"pg-note-form",novalidate:""},h("div",{class:"pg-field"},h("label",{for:"pg-note-text"},"写一条批注"),ta),h("p",{class:"pg-hint"},h("span",null,"支持 **粗体**、*斜体*、`代码`、[链接](URL)")),h("div",{class:"pg-actions"},go));
      async function send(event){
       event.preventDefault();const content=ta.value.trim();if(!content){ta.focus();return}
       go.disabled=true;go.textContent="发表中...";
       const ok=await sendNote({content,post_id:p.id});
       go.disabled=false;go.textContent="发表批注";if(ok){ta.value="";say("批注贴上了。");await load()}
      }
      go.className="pg-btn pg-btn-solid";go.type="submit";form.addEventListener("submit",send);return form;
    }
    sec.append(h("h2",null,"页边批注 ",num),writeForm(),list,more,notice);load();return sec;
  }

 // code blocks get their own copy button and language tag; pictures open up close (the SPA does the same in PostDetailView.vue)
 function enhance(root){
  root.querySelectorAll("pre").forEach(pre=>{
   const code=pre.querySelector("code"),b=h("button",{class:"pg-copy",type:"button",onclick:async()=>{
    try{await navigator.clipboard.writeText(code?code.textContent:pre.textContent);b.textContent="已复制"}catch(err){b.textContent="复制失败，请选中后复制"}
    if(b.textContent==="已复制")setTimeout(()=>{b.textContent="复制"},2000)
   }},"复制");
   pre.append(b);
   const m=/language-(\w+)/.exec((code&&code.className)||"");if(m)pre.append(h("span",{class:"pg-lang","aria-hidden":"true"},m[1]));
  });
  root.querySelectorAll("img").forEach(img=>{
   img.loading="lazy";img.tabIndex=0;img.setAttribute("role","button");img.setAttribute("aria-label","放大图片："+(img.alt||""));
   const open=()=>{zoomImg.src=img.currentSrc||img.src;zoomImg.alt=img.alt||"";if(!zoom.open)zoom.showModal()};
   img.onclick=open;img.onkeydown=e=>{if(e.key==="Enter"||e.key===" "){e.preventDefault();open()}};
  });
 }
 const toc=(list,pop)=>h("ol",null,list.map(t=>h("li",null,h("a",{href:"#"+t.id,class:t.level===3?"lv3":""},t.text))));
  // floating buttons used by the reading-corner mode and by the sheet wherever the side column is hidden
  function fabs(p,scroller){
   const box=h("div",{class:"nk-fabs"});
   if(p.toc.length){
    const pop=h("div",{class:"nk-toc-pop",hidden:true}),tog=btn("目录",()=>{pop.hidden=!pop.hidden;tog.setAttribute("aria-expanded",String(!pop.hidden))});
    tog.className="pg-fab";tog.setAttribute("aria-expanded","false");tog.setAttribute("aria-haspopup","true");pop.append(toc(p.toc,true));box.append(pop,tog);
   }
   const up=btn("顶部",()=>{scroller.scrollTo({top:0,behavior:reduced.matches?"auto":"smooth"})});up.className="pg-fab";up.hidden=true;up.dataset.pg="totop";box.append(up);
   return box;
  }
  function postView(p,inNook){
   const art=article(p);
   if(inNook)return h("div",{class:"nk-paper"},art,fabs(p,nook));
  const facts=h("dl",{class:"pg-facts"},h("dt",null,"发布"),h("dd",null,date(p.published_at)),p.updated_at&&date(p.updated_at)!==date(p.published_at)?[h("dt",null,"更新"),h("dd",null,date(p.updated_at))]:null,h("dt",null,"时长"),h("dd",null,mins(p)),p.view_count!=null?[h("dt",null,"阅读"),h("dd",null,String(p.view_count))]:null,p.category?[h("dt",null,"分类"),h("dd",null,p.category.name)]:null,p.tags?.length?[h("dt",null,"标签"),h("dd",null,p.tags.map(t=>t.name).join("、"))]:null);
  return h("div",{class:"pg-article-layout"},art,h("aside",{class:"pg-aside"},p.toc.length?h("nav",{class:"pg-toc","aria-label":"目录"},h("h2",null,"目录"),toc(p.toc)):null,facts),fabs(p,sheet));
 }
 function aboutView(){
  const p=store.profile,c=store.copy,email=p.email||"746408662@qq.com";
  const idcard=h("aside",{class:"pg-idcard"},h("span",{class:"pg-avatar"},store.avatar?h("img",{src:store.avatar,alt:(p.display_name||"屋主")+"的头像"}):null),h("h1",null,p.display_name||p.site_name||"赤夜冥岚"),[p.about_role,p.location].filter(Boolean).join?h("p",{class:"pg-role"},[p.about_role,p.location].filter(Boolean).join(" · ")):null,p.intro_text?h("p",{class:"pg-intro"},p.intro_text):null,h("p",{class:"pg-links"},h("a",{href:"mailto:"+email},"邮件"),p.github_url?h("a",{href:p.github_url,target:"_blank",rel:"noopener noreferrer"},"GitHub ↗"):null));
  const sec=(n,title,...kids)=>h("section",null,h("h2",{class:"pg-sec"},h("i",null,n),title),kids);
  const lic=(label,title,text,url)=>h("article",{class:"pg-feat"},h("span",null,label),h("h3",null,title),text,h("a",{href:url,target:"_blank",rel:"noopener noreferrer"},"查看协议全文 →"));
  const main=h("div",{class:"pg-about-main"},h("p",{class:"pg-lead"},p.about_summary||c.aboutSummary||""),
   sec("01","关于我",...(p.about_me?paras(p.about_me):c.aboutMe||[]).map(t=>h("p",null,t))),
   sec("02","关于项目",...(p.about_project?paras(p.about_project):c.aboutProject||[]).map(t=>h("p",null,t)),h("div",{class:"pg-feats"},(p.project_highlights?highlights(p.project_highlights):c.highlights||[]).map(x=>h("article",{class:"pg-feat"},h("span",null,x.tag),h("h3",null,x.title),h("p",null,x.text))))),
   sec("03","技术栈",h("p",{class:"pg-stack"},(p.tech_stack?p.tech_stack.split(/[,，\n]/).map(s=>s.trim()).filter(Boolean):c.techStack||[]).map(t=>h("span",null,t)))),
   sec("04","授权说明",h("div",{class:"pg-licenses"},lic("CODE","PolyForm Noncommercial 1.0.0",h("p",null,"本站程序代码（Vue 3 前端、FastAPI 后端、脚本与配置）采用非商业许可：可自由阅读、学习、修改与再分发，但",h("strong",null,"任何商业使用均不被许可"),"。"),"https://polyformproject.org/licenses/noncommercial/1.0.0"),lic("CONTENT","CC BY-NC-SA 4.0",h("p",null,"站内原创文章与图片采用「署名—非商业性使用—相同方式共享」协议：转载须署名并保留原文链接，不得用于商业目的，修改后的作品须以相同方式共享。"),"https://creativecommons.org/licenses/by-nc-sa/4.0/deed.zh")),h("p",{class:"pg-note"},"商业使用（含商用部署、二次销售、SaaS 化）需另行取得书面授权，请联系 ",h("a",{href:"mailto:"+email},email),"。"),p.icp_filing?h("p",{class:"pg-note"},h("a",{href:p.icp_link||"https://beian.miit.gov.cn/",target:"_blank",rel:"noopener noreferrer"},p.icp_filing)):null));
  return h("div",{class:"pg-about"},idcard,main);
 }
 function linksView(){
  const p=store.profile,c=store.copy,groups=new Map();
  for(const l of store.links){const k=l.category||"朋友";if(!groups.has(k))groups.set(k,[]);groups.get(k).push(l)}
  const root=h("div",null,h("div",{class:"pg-links-head"},h("p",{class:"pg-lead"},"窗外山谷里的小屋，都是朋友们的站点。点一张卡片就去串门。"),h("button",{type:"button",class:"pg-btn",onclick:()=>{if(store.links.length){const l=store.links[Math.floor(Math.random()*store.links.length)];open(l.url,"_blank","noopener")}}},"随机访问 ↗")));
  let n=0;
  for(const [name,list] of groups)root.append(h("section",{class:"pg-group"},h("h2",null,name),h("div",{class:"pg-link-grid"},list.map(l=>h("a",{class:"pg-link",href:l.url,target:"_blank",rel:"noopener noreferrer"},h("span",{class:"pg-badge",style:"--c:"+HUES[n++%HUES.length]},[...(l.name||"?")][0]),h("span",{class:"pg-link-body"},h("b",null,l.name,l.badge?h("i",null,l.badge):null),l.description?h("span",{class:"pg-desc"},l.description):null,h("small",null,host(l.url)+" ↗")))))));
  const row=(k,v)=>[h("dt",null,k),h("dd",null,v)];
  root.append(h("section",{class:"pg-apply"},h("h2",null,"申请友链"),h("div",{class:"pg-apply-grid"},h("div",null,h("h3",null,"申请要求"),h("ol",null,(c.friendRules||[]).map(r=>h("li",null,r)))),h("div",null,h("h3",null,"本站信息"),h("dl",{class:"pg-info"},row("名称",p.site_name||c.siteName||""),row("描述",p.intro_text||c.siteDesc||""),row("地址",c.siteUrl||""),row("头像",p.avatar||"联系获取")),h("p",{class:"pg-note"},"请在留言板或通过邮件提交您的站点信息"),h("a",{class:"pg-btn",href:"/message-board"},"去留言板 →")))));
  return root;
 }
 function messageList(hooks){
   const list=store.messages||[],block=h("section",{class:"pg-msgs"},h("h2",null,"留言 ",h("span",null,"("+list.length+")")));
   if(!list.length){const b=btn("写第一条留言",()=>{$("#pg-content")?.focus()});b.className="pg-btn";block.append(h("div",{class:"pg-empty"},h("strong",null,"还没有人留言"),h("p",null,"这里还是一张空白明信片，写下第一句，它就属于你了。"),b));return block}
   const admin=me?.role==="super_admin";
   // every letter, also one nested under another, can be answered; only the owner can take one down (endpoints/messages.py)
   const withdraw=m=>{
     const b=h("button",{type:"button",class:"pg-act pg-withdraw"},"撤下");
     b.addEventListener("click",async()=>{
       if(!b.dataset.arm){b.dataset.arm="1";b.textContent="确认撤下？";b.classList.add("pg-arm");setTimeout(()=>{if(b.isConnected){delete b.dataset.arm;b.textContent="撤下";b.classList.remove("pg-arm")}},4000);return}
       b.disabled=true;
       try{const r=await fetch(api+"/messages/"+m.id,{method:"DELETE",headers:{Accept:"application/json",Authorization:"Bearer "+sessionStorage.getItem("token")}});if(!r.ok)throw Error(r.status);await hooks.reload()}
       catch(err){b.disabled=false;delete b.dataset.arm;b.textContent="撤下";b.classList.remove("pg-arm");hooks.say("删除留言失败，请稍后重试")}
     });return b;
   };
   const one=(m,nested)=>{
     const c=h("article",{class:nested?"pg-msg pg-msg-reply":"pg-msg"},h("header",null,h("b",null,m.name),h("time",null,date(m.created_at))),h("p",null,m.content),
      h("div",{class:"pg-msg-acts"},h("button",{type:"button",class:"pg-act",onclick:()=>hooks.reply(m)},"回信"),admin?withdraw(m):null));
     if(m.admin_reply)c.append(h("div",{class:"pg-reply"},h("b",null,"屋主回复："),m.admin_reply));
     for(const r of m.replies||[])c.append(one(r,true));return c;
   };
   block.append(...list.map(m=>one(m,false)));return block;
 }
 function messagesView(){
  const name=h("input",{id:"pg-name",maxlength:"100",placeholder:"你的名字",autocomplete:"nickname"}),mail=h("input",{id:"pg-email",type:"email",placeholder:"your@email.com",autocomplete:"email"}),text=h("textarea",{id:"pg-content",maxlength:String(MAX_CONTENT),rows:"5",placeholder:"写下你想说的..."});
  const err={name:h("p",{class:"pg-err","id":"pg-name-err"}),email:h("p",{class:"pg-err","id":"pg-email-err"}),content:h("p",{class:"pg-err","id":"pg-content-err"})};
  const counter=h("span",{class:"pg-count"},"0 / "+MAX_CONTENT),hint=h("span",{class:"pg-hint"}),notice=h("p",{class:"pg-notice",role:"status",hidden:true}),send=btn("发送留言",()=>{});send.className="pg-btn pg-btn-solid";send.type="submit";
  const touched={name:false,email:false,content:false},fields={name,email:mail,content:text};
  let replyTo=0;
  const say=t=>{notice.textContent=t;notice.hidden=false};
  const field=(label,input,key,extra)=>h("div",{class:"pg-field"},h("label",{for:input.id},label),input,err[key],extra);
   const errors=()=>{const e={};
    if(!me&&!replyTo){                                             // a guest signs the envelope; a signed-in reader is already known; an answer carries no signature
     if(!name.value.trim())e.name="请填写昵称，好让回复时称呼你";else if(name.value.trim().length>100)e.name="昵称最多 100 个字符";
     if(!mail.value.trim())e.email="请填写邮箱，用于接收回复通知";else if(!EMAIL.test(mail.value.trim()))e.email="邮箱格式看起来不对，检查一下？";
    }
    if(!text.value.trim())e.content="留言内容不能为空";return e};
  const paint=()=>{
   const e=errors();counter.textContent=text.value.length+" / "+MAX_CONTENT;counter.style.color=text.value.length>MAX_CONTENT*.9?"#a54228":"";
   for(const k of ["name","email","content"]){const show=touched[k]&&e[k];err[k].textContent=show?e[k]:"";fields[k].setAttribute("aria-invalid",String(!!show));fields[k].setAttribute("aria-describedby",err[k].id)}
   hint.textContent=e.content?"先写点内容再发送":e.name||e.email?"补全昵称和邮箱后即可发送":"提交后需要管理员审核";
  };
  for(const [k,el] of [["name",name],["email",mail],["content",text]]){el.addEventListener("input",()=>{touched[k]=true;paint()});if(k!=="content")el.addEventListener("blur",()=>{touched[k]=true;paint()})}
   const who=me?h("p",{class:"pg-identity"},h("b",null,me.username||"已登录"),me.email?h("span",null,me.email):null):null;
   // an answer: the envelope turns over and is addressed to one letter (parent_id), the way the blog's own board does it
   const title=h("h2",null,"给我留言吧~"),sub=h("span",null,"欢迎交流，留下你的足迹"),chipName=h("b"),chip=h("span",{class:"pg-reply-to",hidden:true},h("span",null,"回信给 "),chipName,h("button",{type:"button",onclick:()=>cancelReply()},"取消"));
   const form=h("form",{class:"pg-envelope",novalidate:""},h("span",{class:"pg-flap","aria-hidden":"true"}),h("div",{class:"pg-env-body"},h("div",{class:"pg-env-head"},title,sub),chip,who||[field("昵称",name,"name"),field("邮箱",mail,"email",h("p",{class:"pg-hint"},h("span",null,"仅用于收到回复通知，不会公开")))],field("留言内容",text,"content",h("p",{class:"pg-hint"},h("span",null,"审核通过后公开展示"),counter)),h("div",{class:"pg-actions"},send,hint),notice));
   const beginReply=m=>{
    replyTo=m.id;title.textContent="回信给 "+m.name;sub.textContent="审核通过后出现在那封信下面";chipName.textContent=m.name;chip.hidden=false;text.placeholder="回复 "+m.name+"...";
    form.scrollIntoView({block:"start",behavior:reduced.matches?"auto":"smooth"});text.focus();
   };
   const cancelReply=()=>{replyTo=0;title.textContent="给我留言吧~";sub.textContent="欢迎交流，留下你的足迹";chip.hidden=true;text.placeholder="写下你想说的..."};
   let list=null;
   const hooks={reply:beginReply,say,reload:async()=>{
    const fresh=await get("/messages").catch(()=>null);                 // the board shows what has been approved since
    if(!fresh)return;store.messages=arr(fresh);const next=messageList(hooks);list.replaceWith(next);list=next;
   }};
   list=messageList(hooks);
   form.addEventListener("submit",async event=>{
    event.preventDefault();touched.name=touched.email=touched.content=true;paint();const e=errors();
    const first=e.name?name:e.email?mail:e.content?text:null;if(first){first.focus();return}
    // A signed-in reader writes under the account, as on the blog's own board; a guest signs by hand. An answer by a guest
    // goes out without a signature, exactly like the blog's board does it.
    const content=text.value.trim();
    const body=replyTo?(me?{name:me.username,email:me.email||"",content,parent_id:replyTo}:{name:ANON.name,email:ANON.email,content,parent_id:replyTo}):me?{name:me.username,email:me.email||"",content}:{name:name.value.trim(),email:mail.value.trim(),content};
    if(!body.email){say("邮箱不能为空");return}
    send.disabled=true;
    try{
     const r=await fetch(api+"/messages",{method:"POST",headers:{"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify(body)}),detail=r.ok?null:await r.json().catch(()=>null).then(d=>d?.detail);
     if(!r.ok)throw Object.assign(Error(r.status),{status:r.status,detail});
     say(replyTo?"回信已送出！审核通过后就会出现在那封信下面。":"留言提交成功！审核通过后就会出现在下面。");text.value="";if(!me&&!replyTo){name.value="";mail.value=""}touched.name=touched.email=touched.content=false;paint();
     if(replyTo)cancelReply();
     await hooks.reload();
    }catch(err2){
     const why=err2.status===429?"发送得太频繁了，歇一分钟再试":Array.isArray(err2.detail)?"内容不合要求："+err2.detail.map(d=>({name:"昵称",email:"邮箱",content:"留言内容"}[Array.isArray(d.loc)?d.loc[d.loc.length-1]:""]||"内容")+"不合要求").join("；"):typeof err2.detail==="string"&&err2.detail?err2.detail:"发送失败，请稍后重试";
     say(why);
    }finally{send.disabled=false}
   });
  paint();
   return h("div",null,form,list);
 }

 // ---- scroll: reading progress, which heading is on the page, the back-to-top button ----
 function tickScroll(dlg){
  const max=dlg.scrollHeight-dlg.clientHeight,ratio=max>0?Math.min(1,dlg.scrollTop/max):0;
  bars.forEach(b=>b.style.width=(dlg===openDialog()?ratio*100:0).toFixed(2)+"%");
  const top=dlg.getBoundingClientRect().top;let current=null;
  for(const t of dlg.querySelectorAll(".pg-prose [id]")){if(t.getBoundingClientRect().top-top<124)current=t.id;else break}
  for(const a of dlg.querySelectorAll(".pg-toc a,.nk-toc-pop a"))a.getAttribute("href")==="#"+current?a.setAttribute("aria-current","location"):a.removeAttribute("aria-current");
  const up=dlg.querySelector('[data-pg=totop]');if(up)up.hidden=dlg.scrollTop<600;
 }

 // ---- world.js hooks ----
  function act(id){
   switch(id){
    case "all":visit({page:"posts"});return true;   // the category shelf stays in the room (world.js shelfView)
    case "search":search();return true;
    case "recent":if(store.posts[0]){visit({page:"post",slug:store.posts[0].slug});return true}return false;
    case "about":visit({page:"about"});return true;
    case "friends":visit({page:"links"});return true;
    case "mail":visit({page:"messages"});return true;
   }
   return false;
  }
  function search(){wantFocus="search";visit({page:"posts"})}
function key(event){
 if(zoom.open)return true;                                   // the browser closes the top-most dialog itself; closing it here would hand the same Escape to the page underneath
 const dlg=openDialog(),pop=dlg&&dlg.querySelector(".nk-toc-pop");
 if(dlg&&event.key==="Escape"){
  // an open table of contents goes first; the page closes on the next Escape, also while the camera is still travelling
  if(dlg.querySelector(".pg-share-pop:not([hidden])")){event.preventDefault();closeShare();return true}
  if(pop&&!pop.hidden){event.preventDefault();pop.hidden=true;const tog=dlg.querySelector(".pg-fab[aria-haspopup]");if(tog)tog.setAttribute("aria-expanded","false");return true}
  if(dlg.classList.contains("pg-focus")){event.preventDefault();setFocus(dlg,false);return true}
  event.preventDefault();closePages();return true;
 }
 if(!dlg){if(modal.open)return false;if(event.key==="/"||((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k")){event.preventDefault();search();return true}return false}
  if((event.ctrlKey||event.metaKey)&&event.key.toLowerCase()==="k"){event.preventDefault();search();return true}
  const typing=/^(INPUT|TEXTAREA|SELECT)$/.test(event.target.tagName)||event.target.isContentEditable;
  if(nook.open&&!typing&&!event.metaKey&&!event.ctrlKey&&!event.altKey&&!event.shiftKey&&["ArrowLeft","ArrowRight"].includes(event.key)){
   const p=store.bySlug.get(route?.slug),{prev,next}=p?around(p):{};
   if(event.key==="ArrowLeft"&&prev)visit({page:"post",slug:prev.slug});if(event.key==="ArrowRight"&&next)visit({page:"post",slug:next.slug});
   return true;
  }
  return true;                                                        // the page owns the keyboard: no room switching underneath
 }
  function start(){
   ready=init();applyScale();
   $("#pg-close").addEventListener("click",closePages);$("#pg-back").addEventListener("click",closePages);
   sheet.addEventListener("close",closed);nook.addEventListener("close",closed);
 $("#zoom-close").addEventListener("click",()=>zoom.close());zoomImg.addEventListener("click",()=>zoom.close());zoom.addEventListener("click",e=>{if(e.target===zoom)zoom.close()});
   for(const d of [sheet,nook])d.addEventListener("scroll",()=>{cancelAnimationFrame(frame);frame=requestAnimationFrame(()=>tickScroll(d))},{passive:true});
   window.addEventListener("popstate",()=>render(parse()));          // the back and forward buttons move between the pages
   window.addEventListener("pageshow",event=>{if(event.persisted)render(parse())});
   // Any link on this document that points at one of the five pages — a shelf row, a paper sheet, a card
   // inside a page, an address written as https://chiyeblog.cn/... — is a move inside the cabin. Every
   // other address (login, search, admin, other sites) is left to the browser.
   document.addEventListener("click",event=>{
    if(event.defaultPrevented||event.button!==0||event.metaKey||event.ctrlKey||event.shiftKey||event.altKey)return;
    if(!event.target.closest(".pg-share-pop,.pg-share"))closeShare();
    const a=event.target.closest("a[href]");
    if(!a||(a.target&&a.target!=="_self"))return;
    const raw=a.getAttribute("href")||"";
    if(raw[0]==="#"&&!raw.startsWith("#/")){
     const dlg=openDialog();
     if(!dlg||!dlg.contains(a))return;                              // an anchor anywhere else on the page is the browser's business
     event.preventDefault();const pop=a.closest(".nk-toc-pop"),tog=pop&&pop.parentElement.querySelector(".pg-fab[aria-haspopup]");
     if(pop){pop.hidden=true;if(tog)tog.setAttribute("aria-expanded","false")}
     jump(raw.slice(1));return
    }
    const next=routeOf(raw);
    if(next){event.preventDefault();visit(next)}
   });
   render(parse());
  }
  return {act,key,start,render,who:whoAmI};
})();
function pageAct(id){return PG.act(id)}
function pageKey(event){return PG.key(event)}
PG.start();
resolveIdentity();   // the blog's sign-in decides who is home
