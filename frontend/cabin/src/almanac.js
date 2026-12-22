// The wall and the full calendar use the same local date grid and public activity snapshot.
const activity=new Map();
function markArticle(date,post,kind){
 if(!activity.has(date))activity.set(date,[]);
 const entries=activity.get(date);
 if(!entries.some(item=>item.post[2]===post[2]))entries.push({post,kind});
}
for(const post of articles){
 markArticle(post[3],post,"发布");
 const slug=post[2].split("/").at(-1);
 for(const day of data.edits[slug]||[])markArticle(day,post,"修订");
}
const writingDays=[...activity.keys()].sort();
const localKey=d=>[d.getFullYear(),fmt(d.getMonth()+1),fmt(d.getDate())].join("-");
const atNoon=key=>new Date(key+"T12:00:00");
const monthText=d=>d.getFullYear()+" 年 "+(d.getMonth()+1)+" 月";
function monthGrid(date,mini=false,selected=""){
 const y=date.getFullYear(),m=date.getMonth();
 const count=new Date(y,m+1,0).getDate(),offset=(new Date(y,m,1).getDay()+6)%7;
 const grid=el("div",undefined,"month-grid"),current=localKey(new Date());
 for(const day of "一二三四五六日")grid.append(el("b",day));
 for(let i=0;i<42;i++){
   const n=i-offset+1;
   if(n<1||n>count){grid.append(el("i"));continue}
   const key=localKey(new Date(y,m,n,12)),posts=activity.get(key)||[];
   const cell=el(mini?"i":"button",String(n),"date-cell");cell.dataset.day=key;
   if(posts.length)cell.classList.add("inked");
   if(key===current)cell.setAttribute("aria-current","date");
   if(!mini){
     cell.type="button";cell.tabIndex=selected===key?0:-1;cell.setAttribute("aria-pressed",String(key===selected));
     cell.setAttribute("aria-label",key+(key===current?" 今天":"")+(posts.length?"，"+posts.length+" 篇文章":""));
   }
   grid.append(cell);
 }
 return grid;
}
function renderWall(){
 const wall=$("#wallCalendar");if(!wall)return;
 const today=new Date(),paper=wall.querySelector(".date-paper");
 wall.dataset.today=localKey(today);wall.setAttribute("aria-label",monthText(today)+"文章挂历，点击展开");
 paper.setAttribute("aria-hidden","true");paper.replaceChildren(el("b",monthText(today)),monthGrid(today,true));
}
function syncWallDate(key){
 if($("#wallCalendar")?.dataset.today===key)return;
 renderWall();if(mode==="dates"&&modal.open)openCalendar();
}
function openCalendar(){
 show("文章挂历","dates");
 const panel=el("section",undefined,"almanac");page.append(panel);
 const head=el("div",undefined,"month-head"),title=el("strong");title.setAttribute("aria-live","polite");
 const previous=btn("‹",()=>turn(-1)),next=btn("›",()=>turn(1));
 previous.setAttribute("aria-label","上个月");next.setAttribute("aria-label","下个月");
 head.append(previous,title,next);
 const actions=el("div",undefined,"date-actions"),legend=el("div",undefined,"date-legend");
 const today=localKey(new Date());let selected=today;
 const list=el("div",undefined,"date-list");list.setAttribute("aria-live","polite");
 let grid=monthGrid(atNoon(today),false,today);
 const last=writingDays.at(-1);
 legend.append(el("i"),el("span","发布或修订"),el("b"),el("span","今天"));
 actions.append(btn("今天",()=>jump(today)));
 if(last)actions.append(btn("最近更新 · "+last.slice(5).replace("-","/"),()=>jump(last),"go-latest"));
 panel.append(head,grid,legend,actions,list);
 function fillList(){
   const hits=activity.get(selected)||[],day=atNoon(selected);
   const monthEntries=writingDays.filter(k=>k.slice(0,7)===selected.slice(0,7));
   const text=hits.length?monthDay(day)+" · "+hits.length+" 篇":monthEntries.length?"这天没有更新，点红圈查看文章。":"这个月没有发布或修订记录。";
   list.replaceChildren(el("strong",text));
   for(const {post,kind} of hits)link(post[4],post[2],kind+" ↗",list);
   if(monthEntries.length&&!hits.length){
     const days=el("div",undefined,"days-in-month");
     for(const key of monthEntries)days.append(btn(Number(key.slice(-2))+" 日",()=>jump(key,true)));
     list.append(days);
   }
 }
 function jump(key,focus=false){
   const dir=key===selected?0:key>selected?1:-1;
   const changed=key.slice(0,7)!==selected.slice(0,7);selected=key;const date=atNoon(key);
   title.textContent=monthText(date);
   const fresh=monthGrid(date,false,selected);grid.replaceWith(fresh);grid=fresh;
   const chosen=grid.querySelector("[aria-pressed=true]");
   if(focus)chosen.focus({preventScroll:true});
   if(dir&&!paused&&!reduced.matches){
     if(changed)grid.animate([{opacity:.42,transform:`translateX(${dir*10}px)`},{opacity:1,transform:"none"}],{duration:180,easing:"ease-out"});
     else chosen.animate([{transform:"scale(.94)"},{transform:"scale(1.05)"},{transform:"none"}],{duration:170});
   }
   fillList();
 }
 function turn(delta,focus=false){
   const from=atNoon(selected);const d=new Date(from.getFullYear(),from.getMonth()+delta,1,12);
   const prefix=localKey(d).slice(0,7);const first=writingDays.find(k=>k.startsWith(prefix));
   jump(!focus&&first?first:prefix===today.slice(0,7)&&!focus?today:localKey(d),focus);
 }
 panel.addEventListener("click",e=>{const cell=e.target.closest("button[data-day]");if(cell)jump(cell.dataset.day,true)});
 panel.addEventListener("keydown",e=>{
   if(!e.target.matches("button[data-day]"))return;
   const steps={ArrowLeft:-1,ArrowRight:1,ArrowUp:-7,ArrowDown:7};
   if(e.key in steps){e.preventDefault();const d=atNoon(selected);d.setDate(d.getDate()+steps[e.key]);jump(localKey(d),true)}
   if(e.key==="PageUp"||e.key==="PageDown"){e.preventDefault();turn(e.key==="PageUp"?-1:1,true)}
 });
 title.textContent=monthText(new Date());fillList();
}
