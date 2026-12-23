"use strict";
const $=s=>document.querySelector(s),el=(tag,txt,cls)=>{const e=document.createElement(tag);if(txt!==undefined)e.textContent=txt;if(cls)e.className=cls;return e};
const places=["阅读角","工作台","生活角","玄关","窗外"],roles=["访客","朋友","屋主"],periods=["清晨","白天","黄昏","深夜"],skies=["晴朗","多云","细雨","雷雨"];
let links=data.pals,articles=data.library;
// Blog integration: chiyeblog.cn links become same-origin paths and stay in this tab; other sites open in a new tab.
const site=url=>String(url).replace(/^https?:\/\/(www\.)?chiyeblog\.cn(?=\/|$)/,""),signedIn=()=>{try{return !!sessionStorage.getItem("token")}catch(e){return false}},owner=()=>who===2;
const view=$("#view"),image=$("#back"),targets=$("#targets"),modal=$("#paper"),page=$("#page"),foreground=$("#interior"),rail=$("#track"),stage=rail.querySelector(".room"),camera=$("#room-camera"),weather=$("#outdoor").getContext("2d"),ctx=$("#live").getContext("2d"),reduced=matchMedia("(prefers-reduced-motion: reduce)");
let room=1,who=0,phase=2,auto=true,sky=Math.floor(Math.random()*skies.length),labels=false,paused=reduced.matches,glowOn=true,returnTo=null,previous=-1,mode="",memo="",sceneTransition=false;
const fmt=n=>String(n).padStart(2,"0"),monthDay=d=>(d.getMonth()+1)+" 月 "+d.getDate()+" 日 · 星期"+"日一二三四五六"[d.getDay()],hourPhase=h=>h<6?3:h<9?0:h<17?1:h<20?2:3;
phase=hourPhase(new Date().getHours());   // the valley outside starts at the reader's own hour
const icons=["M3 5q5-2 9 1 4-3 9-1v15q-5-2-9 0-4-2-9 0ZM12 6v14","M3 20V9l9-7 9 7v11h-6v-7H9v7Z","M10 17V6l10-3v11M10 17a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0M20 14a3.5 3 0 1 1-7 0 3.5 3 0 1 1 7 0","M3 21h18M6 20V3h12v17M14 12h1","M1 20l8-13 5 7 3-4 6 10ZM16 4a2 2 0 1 0 4 0 2 2 0 1 0-4 0"];
const btn=(text,fn,css)=>{const b=el("button",text,css);b.type="button";b.onclick=fn;return b};
const nav=places.map((p,i)=>{const b=btn(p,()=>go(i));b.insertAdjacentHTML("afterbegin",`<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${icons[i]}"/></svg>`);$("#places").append(b);return b});
let touch=null,ignoreClick=false;
document.addEventListener("pointerdown",e=>{ignoreClick=false;touch={id:e.pointerId,x:e.clientX,y:e.clientY}},{capture:true,passive:true});
function track(e){if(touch&&e.pointerId===touch.id&&Math.hypot(e.clientX-touch.x,e.clientY-touch.y)>7)ignoreClick=true}
document.addEventListener("pointermove",track,{capture:true,passive:true});
document.addEventListener("pointerup",e=>{track(e);touch=null},true);document.addEventListener("pointercancel",()=>{ignoreClick=true;touch=null},true);
document.addEventListener("click",e=>{if(sceneTransition&&!e.target.closest("#stop,#sheet,#nook,#zoom")||e.detail&&ignoreClick){e.preventDefault();e.stopImmediatePropagation()}},true);
view.ondragstart=()=>false;
function updateStatus(){$("#status").textContent=places[room]+" · "+periods[phase]+" · "+skies[sky];$("#stage").setAttribute("aria-label",places[room]+"固定视角")}
let fixedView=false;
const cameraStill=()=>fixedView||paused||reduced.matches;
function setFixedView(value){
 fixedView=value;parallax.sync();
 if(value){if(motionEngine.busy())motionEngine.finish("fixed");$("#status").textContent="固定视角 · 在光照设置中可恢复运镜"}else updateStatus();
}
function routeTo(destination){const path=[];for(let at=room;at!==destination;){at+=at<destination?1:-1;path.push(at)}return path}
async function go(i){
 const destination=(i+places.length)%places.length;
 if(sceneTransition)return;
 if(destination===room){drawRoom();updateStatus();return}
 cancelPick();if(modal.open)modal.close();
 const focus=document.activeElement,fromScene=view.contains(focus)||$("#objects").contains(focus);
 if(cameraStill()){room=destination;drawRoom();updateStatus();if(fromScene)nav[destination].focus({preventScroll:true});return}
 sceneTransition=true;view.inert=true;let landed=room;
 try{
  await parallax.beforeTravel();
  await motionEngine.decode();
  if(cameraStill()){landed=destination;return}
  const result=await motionEngine.play(room,destination);landed=result.end;
 }catch(err){console.error("integrated transition",err);$("#status").textContent="运镜未能完成，已保留安全静态画面。";landed=room}
 finally{
  room=landed;sceneTransition=false;view.inert=false;motionEngine.clear();delete camera.dataset.state;
  drawRoom();updateStatus();
  if(fromScene)nav[room].focus({preventScroll:true});
 }
}
function points(){
 // Coordinates and parent planes use the same 768 × 432 art space as the compositor.
 if(room===0)return [["all","全部文章",92,181,144,234],["topics","分类书架",218,142,103,150],["lamp","落地灯",301,173,84,94,"seating"],["bookmarks","我的书签",465,277,200,140,"seating"],["random","随手翻翻",161,288,100,60,"table"],["desk","回工作台",677,170,135,173]];
 if(room===1)return [
   ["reading","去阅读角",50,324,94,123,"chair"],["outside","外面的世界",229,128,218,106],["life","去生活角",630,188,143,175,"shelf"],
   ["cat","摸摸橘猫",60,186,124,52,"desk"],["memo","桌边便笺",220,268,112,50,"desk"],["lamp","台灯",421,103,106,73,"desk"],
   ...(who===0?[["music","收音机",386,230,158,79,"desk"],["photo","照片",686,306,102,52,"shelf"]]:[]),
   ...(who===2?[["computer","管理后台",386,230,158,79,"desk"],["bot","私人助手",688,301,94,47,"shelf"]]:[]),
   ...(who?[["play","游戏手柄",509,283,72,48,"desk"]]:[])];
 if(room===2)return [["music","唱片机",398,226,215,67,"console"],["photo","照片墙",361,112,248,96],["about","关于屋主",244,309,134,80,"console"],["cat","摸摸橘猫",486,330,126,66,"console"],["lamp","吊灯",542,103,64,67],["outside","窗外",74,134,110,99,"shelf"]];
 if(room===3)return [["account",signedIn()?"我的账号":"登录与注册",164,162,64,113],["calendar","文章挂历",223.5,146.5,51,81],["mail","留言信箱",618,247,144,90,"post"],["outside","推门看山谷",387,177,218,269],["desk","回到桌前",263,366,92,53,"slippers"]];
 return [[109,230],[292,233],[550,229],[175,334],[465,349],[663,309]].slice(0,links.length).map(([x,y],i)=>["pal"+i,links[i][0],x,y,97,77,i<3?"hill":"lane"]);
}
function keyArt(){return ["reading","desk"+who+"-","record","hallway","valley"][room]+phase}
function setBG(){const k=keyArt();if(image.dataset.art!==k){image.dataset.art=k;loadLayers(k)}image.alt=["靠窗的双层书架，扶手椅上搭着毯子。",["橘猫旁摆着收音机和相片。","电脑停在山景屏保，游戏手柄放在桌角。","你的电脑和桌面小机器人。"][who],"唱片机、相片和落地灯。","挂着花环的木门，旁边有留言信箱。","湖边山谷里的友链小屋。"][room];$("#season").textContent=periods[phase];view.setAttribute("aria-label",places[room]+" · "+periods[phase]);stage.classList.toggle("village",room===4)}
function drawRoom(passing=false){
 setBG();targets.replaceChildren();const deck=$("#objects");
 if(!passing){
  nav.forEach((b,i)=>i===room?b.setAttribute("aria-current","page"):b.removeAttribute("aria-current"));
  deck.replaceChildren();$("#loc").textContent=places[room];$("#identity").textContent=identityLabel();
  $("#identity").setAttribute("aria-label",signedIn()?"博客账号 · "+roles[who]+"，查看账号":"访客，登录博客");$("#news").hidden=room!==0;
 }
 $("#alarm").hidden=room!==1;resetCat();
 for(const [id,text,x,y,w,h,plane] of points()){const b=el("button",undefined,"hotspot");b.dataset.do=id;if(plane)b.dataset.plane=plane;b.setAttribute("aria-label",text);b.style.cssText=`left:${x/7.68}%;top:${y/4.32}%;width:${w/7.68}%;height:${h/4.32}%`;if(id==="calendar"){b.id="wallCalendar";b.setAttribute("aria-haspopup","dialog");b.append(el("div",undefined,"date-paper"))}else b.append(el("span",text));targets.append(b);if(passing)continue;const alt=el("button",text);alt.dataset.do=id;deck.append(alt)}
  parallax.bindTargets();   // v2: hotspots follow the depth of the object they sit on
  if(!passing&&room===4){for(const [id,txt] of [["friends","友链名单"],["visit","随机拜访"],["desk","回到小屋"]]){const a=el("button",txt);a.dataset.do=id;deck.append(a)}}
 if(room===3)renderWall();
 $("#recent").textContent=articles[0][4];$("#recent").title=articles[0][4];$("#stop").textContent=paused?"开启动效":"暂停动态";$("#sound").textContent=soundLabel();animate(phase*7);tick()}
function show(title,kind=""){cancelPick();mode=kind;page.replaceChildren();$("#head").textContent=title;if(!modal.open){returnTo=document.activeElement;modal.showModal()}modal.scrollTop=0;$("#quit").focus({preventScroll:true})}
$("#quit").onclick=()=>modal.close();modal.addEventListener("close",()=>{delete modal.dataset.pick;modal.classList.remove("pick-motion");mode="";if(returnTo?.isConnected)returnTo.focus({preventScroll:true});else nav[room].focus({preventScroll:true})});
modal.addEventListener("click",e=>{if(e.target===modal)modal.close()});
const paragraph=s=>page.append(el("p",s)),heading=t=>page.append(el("h3",t)),line=(s,fn)=>page.append(btn(s,fn,"row"));
function link(label,url,side,where=page){const a=el("a",label,"row");a.href=site(url);const inside=a.origin===location.origin;if(side===undefined)side=inside?"→":"↗";if(!inside){a.target="_blank";a.rel="noopener noreferrer"}a.append(el("small",side));where.append(a)}
function choices(names,active,fn){const row=el("div",undefined,"pick");names.forEach((txt,i)=>{const b=btn(txt,()=>{fn(i);[...row.children].forEach((bb,j)=>bb.setAttribute("aria-pressed",String(i===j)))});b.setAttribute("aria-pressed",String(active===i));row.append(b)});page.append(row)}
function rows(list,where=page){for(const row of list)link(row[4],row[2],row[3].slice(5).replace("-",".")+" →",where)}
function search(){show("在书架上找文章","search");const q=el("input"),list=el("div");q.type="search";q.placeholder="标题、标签或日期，例如 NAS…";q.setAttribute("aria-label","搜索文章");page.append(q,list);q.oninput=()=>{list.replaceChildren();const terms=q.value.toLowerCase().trim().split(" ").filter(Boolean);const hits=articles.filter(a=>terms.every(t=>[a[0],a[1],a[3],a[4]].join(" ").toLowerCase().includes(t)));if(hits.length)rows(hits,list);else list.append(el("p","没找到，换个关键词试试。"))};q.oninput();q.focus()}
function listPals(){show("山谷里的朋友");for(const group of new Set(links.map(p=>p[3]))){heading(group);for(const [name,url,desc,tag] of links)if(group===tag)link(name,url)}link("申请友链","https://chiyeblog.cn/link")}
function friend(i){const [n,url,desc,tag]=links[i];show(n);heading(tag);paragraph(desc);link("去拜访 · "+n,url);line("查看所有友链",listPals);line("换一家",()=>friend((i+1+Math.floor(Math.random()*(links.length-1)))%links.length))}
function game(){if(!who)return;show("游戏屋 · 泡泡纸","game");const count=el("p");count.setAttribute("role","status");const g=el("div",undefined,"game");page.append(count,g);function fill(){let left=20;count.textContent="戳破泡泡，歇一会儿。";g.replaceChildren();for(let i=0;i<20;i++){const b=btn("",()=>{b.disabled=true;left--;count.textContent=left?"还剩 "+left+" 个泡泡":"全戳完了。再来一张？";if(!paused)b.animate([{transform:"scale(.8)"},{transform:"scale(1)"}],150);if(b.matches(":focus-visible"))g.querySelector("button:enabled")?.focus()});b.setAttribute("aria-label","戳破第 "+(i+1)+" 个泡泡");g.append(b)}}fill();line("换一张",fill)}
// ---- who is home: the blog's own sign-in decides the room. A signed-in member is a friend, the site owner is the owner. ----
const API=(window.CABIN&&CABIN.api)||"/api/v1",LOGIN="/login?redirect="+encodeURIComponent("/");
const identityLabel=()=>signedIn()?(who===2?"屋主":who===1?"朋友":"已登录"):"访客 · 登录";
function identityClick(){if(signedIn())accountView();else location.assign(LOGIN)}
function resolveIdentity(){
 // whoAmI lives in pages.js and reads the blog's /auth/me; a token the blog rejects is dropped there.
 return PG.who().then(user=>{who=user?(user.role==="super_admin"?2:1):(signedIn()?1:0)},()=>{who=signedIn()?1:0}).then(refreshContent);
}
async function signOut(){
 const token=sessionStorage.getItem("token");
 try{await fetch(API+"/auth/logout",{method:"POST",credentials:"include",headers:{Accept:"application/json",...(token?{Authorization:"Bearer "+token}:{})}})}catch(e){/* dropped locally below either way */}
 try{sessionStorage.removeItem("token");localStorage.removeItem("user")}catch(e){/* storage blocked: this page still forgets the session */}
 who=0;modal.close();refreshContent();$("#status").textContent="已退出登录，小屋换回了访客的陈设。";
}
function accountView(){
 show("博客账号","account");
 if(!signedIn()){
  paragraph("登录后小屋会按身份布置：博客成员是朋友，站长是屋主。这里不登记来访信息。");
  link("登录博客",LOGIN);link("注册账号","/register");link("个人中心 · 我的收藏","/profile");
  return;
 }
 paragraph("当前身份："+roles[who]+"。"+(who===2?"工作台上是你的电脑和助手。":"工作台上是收音机、相片和游戏手柄。"));
 line("个人中心 · 我的收藏",()=>location.assign("/profile"));
 line("退出登录",signOut);
}
function lightControls(){show("光照、天气与镜头");
 heading("镜头");
 if(reduced.matches)paragraph("已跟随系统减弱动态，换景时不移动镜头。");
 else {
  choices(["平稳移动","固定视角"],fixedView?1:0,i=>setFixedView(i===1));
  paragraph("固定视角会关闭切换运镜和鼠标视差，保留小屋里的日常动效。运镜时按 Esc 也可切到固定视角。");
 }
 heading("光照 · 闹钟始终按本地时间走");choices([...periods,"跟随时间"],auto?4:phase,i=>{auto=i===4;phase=auto?hourPhase(new Date().getHours()):i;setBG();updateStatus();tick();animate(0)});heading("天气");choices(skies,sky,i=>{sky=i;updateStatus();animate(0)});paragraph("窗外跟着时段走，也可以手动选。雨只落在窗外；天气每次来访随机一种，每 20 分钟换一次。点击空白处或按 Esc 回到小屋。");line(paused?"开启动效":"暂停动态",()=>{toggleMotion();modal.close()})}
function openClock(){show("窗台上的小闹钟","time");page.append(el("p","","big"),el("p","","card"));tick();line("调整窗外光照",lightControls)}
let pendingPick=null;
const letter=el("span",undefined,"cat-letter");
letter.setAttribute("aria-hidden","true");
function cancelPick(){
  if(pendingPick===null)return;
  clearTimeout(pendingPick);pendingPick=null;letter.remove();
}
function askCat(){
  cancelPick();
  petCat();
  const origin=room===1?"desk":"record";
  letter.dataset.from=origin;
  letter.classList.toggle("still",paused||reduced.matches);
  stage.append(letter);
  // Wait for the first gesture, not for the end of the entire 2.8 s response.
  pendingPick=setTimeout(()=>{
    cancelPick();
    if(!modal.open&&!document.hidden)randomArticle(origin);
  },1000);
}
// Other interactions take priority. Never reopen a sheet after navigation or a dismissal.
document.addEventListener("pointerdown",cancelPick,true);
document.addEventListener("keydown",e=>{if(!e.repeat&&!e.isComposing)cancelPick()},true);
document.addEventListener("visibilitychange",cancelPick);
window.addEventListener("pagehide",cancelPick);
function randomArticle(origin="book"){
  show(origin==="book"?"随手翻翻":"橘猫给你挑了一篇","pick");
  modal.dataset.pick=origin;
  modal.classList.toggle("pick-motion",!paused&&!reduced.matches);
  const stack=el("div",undefined,"pick-stack");
  stack.setAttribute("aria-live","polite");stack.setAttribute("aria-atomic","true");
  const actions=el("div",undefined,"pick-actions");
  const again=btn("再翻一篇",()=>deal(true),"pick-more");
  function deal(flip){
    const count=articles.length;
    if(!count){stack.textContent="书架上暂时没有文章。";return}
    previous=previous<0?Math.floor(Math.random()*count):(previous+1+Math.floor(Math.random()*(count-1)))%count;
    const [category,,url,date,title,duration]=articles[previous];
    const card=el("div",undefined,flip?"pick-page flipped":"pick-page");
    const meta=el("div",undefined,"pick-meta");
    meta.append(el("span",category),el("time",date.replaceAll("-",".")),el("span",duration));
    const stamp=el("span",undefined,"pick-stamp");stamp.setAttribute("aria-hidden","true");
    stamp.innerHTML='<svg viewBox="0 0 32 32"><ellipse cx="5" cy="13" rx="3.2" ry="4.3"/><ellipse cx="12" cy="7" rx="3.3" ry="4.6"/><ellipse cx="21" cy="7" rx="3.3" ry="4.6"/><ellipse cx="27" cy="14" rx="3.1" ry="4.2"/><path d="M16 13c-5 0-13 9-11 13 2 5 7 1 11 1s9 4 11-1c2-4-6-13-11-13Z"/></svg>';
    card.append(meta,stamp);link(title,url,"→",card);
    const article=card.querySelector("a");article.setAttribute("aria-label","阅读："+title);
    stack.replaceChildren(card);
    if(!actions.children.length){
      const read=el("a","打开文章 →","pick-open");actions.append(read);
      if(count>1)actions.append(again);
    }
    actions.firstElementChild.href=site(url);
  }
  page.append(stack,actions);deal(false);
}
// ---- the record player: the blog's own music library through one <audio>; closing the sheet does not stop it ----
const player={audio:new Audio(),tracks:[],index:0,loading:null};
player.audio.preload="metadata";
const soundLabel=()=>player.tracks.length&&player.audio.src&&!player.audio.paused?"唱片 · 播放中":"唱片机";
const trackName=file=>{const [title="",artist=""]=String(file||"").replace(/\.[a-z0-9]+$/i,"").split("-").map(s=>s.trim());return{title:title||"未命名",artist}};
const playClock=s=>{const n=Math.floor(s||0);return Math.floor(n/60)+":"+fmt(n%60)};
function loadTracks(){
 return player.loading??=(async()=>{const r=await fetch(API+"/upload/music",{headers:{Accept:"application/json"}});if(!r.ok)throw Error("music "+r.status);const list=await r.json();player.tracks=(Array.isArray(list)?list:[]).filter(t=>t&&t.url);return player.tracks})().catch(err=>{player.loading=null;throw err});
}
let paintMusic=null;
// One place that keeps the footer label and the record sheet in step with the audio element.
const syncSound=()=>{$("#sound").textContent=soundLabel();if(paintMusic)paintMusic()};
function playTrack(i){
 if(!player.tracks.length)return;
 player.index=(i+player.tracks.length)%player.tracks.length;player.audio.src=player.tracks[player.index].url;
 player.audio.play().catch(err=>{$("#status").textContent=err&&err.name==="NotAllowedError"?"点一下播放或某首曲目，唱片才会转。":"这首暂时播不了，换一首试试。"});syncSound();
}
function togglePlay(){
 if(!player.tracks.length){$("#status").textContent="唱片机还没连上博客的音乐库，稍后再试。";return}
 if(!player.audio.src)return playTrack(player.index);
 if(player.audio.paused)player.audio.play().catch(()=>{});else player.audio.pause();syncSound();
}
for(const type of ["playing","pause","ended","loadedmetadata","timeupdate"])player.audio.addEventListener(type,syncSound);
player.audio.addEventListener("ended",()=>playTrack(player.index+1));
player.audio.addEventListener("error",()=>{$("#status").textContent="这首暂时播不了，已跳到下一首。";if(player.tracks.length>1)playTrack(player.index+1)});
async function musicView(){
 show("唱片机","music");
 const disc=el("div",undefined,"disc"),title=el("b"),artist=el("span"),time=el("span",undefined,"disc-time"),bar=el("input"),list=el("div",undefined,"track-list"),note=el("p",undefined,"disc-note");
 bar.type="range";bar.min=0;bar.max=1000;bar.step=1;bar.value=0;bar.setAttribute("aria-label","播放进度");
 bar.oninput=()=>{const d=player.audio.duration;if(d)player.audio.currentTime=bar.value/1000*d};
 const prev=btn("上一首",()=>playTrack(player.index-1)),play=btn("播放",togglePlay),next=btn("下一首",()=>playTrack(player.index+1));
 const controls=el("div",undefined,"disc-controls");controls.append(prev,play,next);
 const meta=el("div",undefined,"disc-meta");meta.append(title,artist,time);
 const head=el("div",undefined,"disc-head");head.append(disc,meta);
 const box=el("div",undefined,"player");box.append(head,bar,controls,list,note);page.append(box);
 paintMusic=()=>{
  const t=player.tracks[player.index],name=trackName(t?.filename),on=!!player.audio.src&&!player.audio.paused;
  const idle=!(on||player.audio.src);
   title.textContent=idle?(player.tracks.length?"选一首唱片":"唱片机"):name.title;artist.textContent=idle&&player.tracks.length?"博客音乐库 · "+player.tracks.length+" 首":name.artist;
  disc.classList.toggle("spinning",on);play.textContent=on?"暂停":player.audio.paused&&player.audio.src?"继续":"播放";
  const d=player.audio.duration||0;bar.value=d?Math.round(player.audio.currentTime/d*1000):0;time.textContent=playClock(player.audio.currentTime)+" / "+playClock(d);
  [...list.children].forEach((b,i)=>b.setAttribute("aria-current",String(i===player.index)));
 };
 paintMusic();
 try{await loadTracks()}catch(err){console.warn("cabin music",err);note.textContent="唱片机暂时连不上博客的音乐库，稍后再试。";return}
 note.textContent="来自博客的音乐库，共 "+player.tracks.length+" 首。合上这张纸，音乐继续放。";
 list.replaceChildren(...player.tracks.map((t,i)=>{const n=trackName(t.filename),b=btn(n.title+" · "+n.artist,()=>playTrack(i));return b}));
 paintMusic();
}
// ---- the category shelf: every category a board, every article a spine. The full list keeps its own page (/posts). ----
const SPINES=["#b5522a","#4f8a5b","#5163b8","#8a6a8f","#b8742a","#3f7f9c","#a3452f","#5f7f3a"];
function shelfView(){
 show("分类书架","shelf");
 const boards=new Map();
 for(const a of articles){if(!boards.has(a[0]))boards.set(a[0],[]);boards.get(a[0]).push(a)}
 if(!boards.size){paragraph("书架上暂时没有文章。");return}
 const shelf=el("div",undefined,"shelf"),shown=12;
 [...boards].sort((a,b)=>b[1].length-a[1].length).forEach(([name,list],i)=>{
  const board=el("section",undefined,"shelf-board");board.style.setProperty("--tone",SPINES[i%SPINES.length]);
  const label=el("h3",name);
  if(list.length>shown){const more=btn(list.length+" 本 · 去全部文章",()=>act("all"),"shelf-count");label.append(more)}else label.append(el("span",list.length+" 本","shelf-count"));
  const row=el("div",undefined,"shelf-books");
  list.slice(0,shown).forEach((a,j)=>{const b=el("a",a[4],"spine");b.href=site(a[2]);b.title=a[4]+" · "+a[3].slice(5).replace("-",".");b.style.setProperty("--h",(86+(j*7+name.length*5)%34)+"px");row.append(b)});
  board.append(label,row);shelf.append(board);
 });
 page.append(shelf);
}
function act(id){cancelPick();if(pageAct(id))return;if(id.startsWith("pal"))return friend(Number(id.slice(3)));switch(id){
case "reading":go(0);break;case "outside":go(4);break;case "desk":go(1);break;case "life":go(2);break;case "clock":openClock();break;case "options":lightControls();break;case "pause":toggleMotion();break;case "hints":labels=!labels;targets.classList.toggle("names",labels);$("#keys").textContent=labels?"隐藏物件名称":"显示物件名称";break;
case "role":identityClick();break;case "account":accountView();break;case "music":musicView();break;case "play":game();break;case "friends":listPals();break;case "visit":friend(Math.floor(Math.random()*links.length));break;case "search":search();break;
case "computer":if(who!==2)return;show("管理后台","admin");paragraph("前往正式博客时，需要验证屋主身份。");for(const [name,path] of [["进入管理后台","admin"],["写文章","create-post"],["站点统计","stats"]])link(name,"https://chiyeblog.cn/"+path);break;
case "memo":{show("桌边便笺","memo");const f=el("textarea");f.value=memo;f.maxLength=500;f.placeholder="记下一点想法…";f.setAttribute("aria-label","临时便笺");f.oninput=()=>memo=f.value;page.append(f);paragraph("只留在当前页面里。刷新页面后清空。");line("合上便笺",()=>modal.close());f.focus();break;}
case "bot":if(who!==2)return;show("私人 AI 助手");paragraph("欢迎回家。今天想聊些什么？");link("打开博客里的 AI 对话","https://chiyeblog.cn/ai-chat");paragraph("历史会话和个人记忆留在正式博客中。");break;
case "topics":shelfView();break;
case "recent":show("最新文章");rows([articles[0]]);line("继续翻书",()=>act("all"));break;case "random":randomArticle();break;case "cat":askCat();break;case "bookmarks":show("我的书签");paragraph("自己的书签跟着博客账号走。");link(who?"在博客个人中心查看收藏":"前往博客登录","https://chiyeblog.cn/profile");break;
case "mail":show("门边的信箱");paragraph("有话想留给赤夜冥岚？写在留言簿里吧。");link("打开博客留言板","https://chiyeblog.cn/message-board");break;case "calendar":openCalendar();break;
case "photo":show("一扇窗的四个时刻");for(const k of [0,1,2,3]){heading(periods[k]);const pic=el("img",undefined,"photo");pic.alt=periods[k]+"的山谷";pic.src=integratedArt[k===2?"valley":"valley"+k];page.append(pic)}break;case "about":show("赤夜冥岚");paragraph("我是 minlan01，来自云南，做 AI Agent 全栈开发。这里放着我做过的项目、遇到的故障，还有当时的笔记。");link("关于我","https://chiyeblog.cn/about");link("GitHub · minlan01","https://github.com/minlan01");break;
case "lamp":glowOn=!glowOn;animate(0);$("#status").textContent=glowOn?"灯亮了":"灯熄了";break;}}
document.addEventListener("click",e=>{const a=e.target.closest("[data-do]");if(a)act(a.dataset.do)});
document.addEventListener("keydown",e=>{if(e.defaultPrevented||e.repeat||e.isComposing||e.altKey)return;if(pageKey(e))return;if(sceneTransition){if(e.key==="Escape"){e.preventDefault();setFixedView(true)}return}if(modal.open){if(e.key==="Escape"){e.preventDefault();modal.close();return}if(mode==="search"&&["ArrowDown","ArrowUp"].includes(e.key)){const choices=[...page.querySelectorAll("input,a")];const i=choices.indexOf(document.activeElement);e.preventDefault();choices[(i+choices.length+(e.key==="ArrowDown"?1:-1))%choices.length].focus()}return}if(e.key==="/"||((e.ctrlKey||e.metaKey)&&e.key.toLowerCase()==="k")){e.preventDefault();search();return}if(e.metaKey||e.ctrlKey||e.shiftKey)return;if(["ArrowLeft","ArrowRight"].includes(e.key)){e.preventDefault();const destination=(room+(e.key==="ArrowRight"?1:-1)+places.length)%places.length;go(destination).then(()=>nav[destination].focus({preventScroll:true}))}});

// Blog integration: the real sign-in state picks the starting identity (visitor / member / owner).
// resolveIdentity() runs at the end of pages.js, which owns the /auth/me call.
// Articles, friend links and the five pages come from the blog API through pages.js; the embedded
// snapshot in data.json is the offline fallback.
function articleRow(p){return [p.category?.name||p.tags?.[0]?.name||"文章",(p.tags||[]).map(t=>t.name).join(" "),"/posts/"+p.slug,String(p.published_at||"").slice(0,10),p.title,String(p.reading_time||"").replace(/\s*min\b/," 分钟")]}
function refreshContent(){if(sceneTransition)return setTimeout(refreshContent,150);if(!modal.open)drawRoom()}