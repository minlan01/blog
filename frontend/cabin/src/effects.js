"use strict";
// The room's daily life: the clock, the cat, the coffee, the lamps and the weather on the far side of the glass.
let layersReady=Promise.resolve(),petStart=-9,petIndex=-1,restStart=0,loadToken=0;
function syncMotionButton(){$("#stop").textContent=paused?"开启动效":"暂停动态"}
function loadLayers(k){
 const token=++loadToken;
 layersReady=motionEngine.decode().then(()=>{
  if(token!==loadToken||image.dataset.art!==k)return;
  if(motionEngine.busy())return;
  view.dataset.ready=k;animate(paused?0:performance.now()/1000);
 }).catch(e=>{if(image.dataset.art===k){$("#status").textContent="图片未载入，请重新打开预览。";console.error(e)}});
}
function tick(){
 const now=new Date(),hour=now.getHours(),next=hourPhase(hour);
 if(auto&&next!==phase){phase=next;setBG();updateStatus();animate(0)}
 $("#faceTime").textContent=fmt(hour)+":"+fmt(now.getMinutes());
 $("#faceDate").textContent=monthDay(now);
 if(room===3)syncWallDate(now.toISOString());
 $("#alarm").title=(mode==="time"?"回到小屋":"打开闹钟")+" · 现在 "+fmt(hour)+":"+fmt(now.getMinutes());
 if(mode==="time")openClock();
}
function resetCat(){petStart=-9;petIndex=-1;restStart=performance.now()/1000}
function petCat(){
 const t=performance.now()/1000;
 petStart=t;restStart=t+2.8;petIndex=(petIndex+1)%3;
 $("#status").textContent=["橘猫睁开眼，伸了个懒腰。","橘猫翻了个身，把肚皮留给你。","橘猫蹭了蹭你的手。"][petIndex];
 animate(t);loopStart();
}
function animate(t=0){
 if(motionEngine.busy()||document.hidden)return;
 if(view.dataset.ready!==image.dataset.art)return;
 parallax.paint(t);paintOverlay(t);
}
// ---- the view through the glass ----
// Each room's panes in the 768 × 432 art space. The valley is packed four times over (morning, day, dusk, night);
// a pane shows the one that matches the hour, cropped to the pane and moving with the far plane.
const EW=768,EH=432,VIEWS=["valley0","valley1","valley","valley3"],PANE_PAD=16;
const PANES={0:[{x:453,y:143,r:100}],1:[{x:105,y:48,w:413,h:192}],3:[{x:295,y:55,w:187,h:103},{x:567,y:72,w:155,h:130}]};
const wrap01=n=>n-Math.floor(n);
function rainIn(c,x,y,w,h,t,speed){
 c.fillStyle=speed>.3?"#e8f2ffcc":"#dff4ffaa";
 const n=Math.max(24,Math.ceil(w*h/650));
 for(let i=0;i<n;i++)c.fillRect(x+Math.floor(wrap01(i*.618+t*.09)*w),y+Math.floor(wrap01(i*.414+t*speed)*h),1,6+i%3);
}
function paintOutside(c,dx,dy,t){
 const panes=PANES[room];if(!panes)return;
 const im=motionEngine.images()[VIEWS[phase]];if(!im)return;
 for(const g of panes){
  const half=g.r||0,x=(half?g.x-half:g.x)-PANE_PAD,y=(half?g.y-half:g.y)-PANE_PAD,w=(half?half*2:g.w)+PANE_PAD*2,h=(half?half*2:g.h)+PANE_PAD*2;
  const s=Math.max(w/im.naturalWidth,h/im.naturalHeight),sw=w/s,sh=h/s;
  c.drawImage(im,(im.naturalWidth-sw)/2,(im.naturalHeight-sh)/2,sw,sh,x+dx,y+dy,w,h);
  if(sky>=2){
   rainIn(c,x+dx,y+dy,w,h,t,sky===3?.42:.28);
   if(sky===3){const bolt=wrap01((t+room*.37)/8.5)*8.5;if(bolt<.16){c.fillStyle="rgba(255,255,255,"+(.55*(1-bolt/.16)).toFixed(3)+")";c.fillRect(x+dx,y+dy,w,h)}}
  }else if(phase===3){
   c.fillStyle="#fff6d2";
   for(let i=0;i<16;i++){c.globalAlpha=.25+.6*Math.max(0,Math.sin(t*1.7+i*2.3));c.fillRect(x+dx+6+Math.floor(wrap01(i*.754)*(w-12)),y+dy+6+Math.floor(wrap01(i*.563)*h*.6),i%5?1:2,i%5?1:2)}
   c.globalAlpha=1;
  }else if(sky===0){
   c.fillStyle="#2b2233";
   for(let b=0;b<2;b++){
    const p=wrap01(t/17+b*.5+room*.21);if(p>.42)continue;
    const bx=x+dx+Math.round(p/.42*w),by=y+dy+Math.round(h*(.2+b*.12)+Math.sin(p*14)*5),lift=Math.sin(t*9+b)>0?0:1;
    c.fillRect(bx-3,by,3,1);c.fillRect(bx+1,by,3,1);c.fillRect(bx-4,by-lift,1,1);c.fillRect(bx+4,by-lift,1,1);
   }
   c.fillStyle="#fff1c4";
   for(let i=0;i<12;i++){c.globalAlpha=.12+.3*Math.max(0,Math.sin(t*2.2+i*1.9));c.fillRect(x+dx+6+Math.floor(wrap01(i*.37)*(w-12)),y+dy+Math.floor(h*.62+wrap01(i*.61)*h*.3),3,1)}
   c.globalAlpha=1;
  }
 }
}
// ---- the cat, the coffee, the lamps and the record: drawn over the finished room ----
// Cat frames are 160 × 112 tiles of ginger.webp: row 0 dozes, rows 1-2 flick the tail, rows 3-4 wake and blink,
// row 5 stretches, rows 6-7 sit awake. The lamp list is {x, y, r, plane}: a plane moves its light with that furniture.
const CAT={1:{x:37,y:131,plane:"desk"},2:{x:469,y:290,plane:"console"}};
const LAMPS={0:[{x:300,y:205,r:78,plane:"seating"},{x:300,y:343,r:30,plane:"seating"}],1:[{x:406,y:94,r:62,plane:"desk"}],2:[{x:541,y:112,r:92}]};
const VILLAGE=[[189,192],[283,186],[638,311],[665,311],[326,312],[117,234],[87,235],[687,148]];
function catFrame(t){
 const F=(r,c)=>[r,Math.max(0,Math.min(7,Math.floor(c)))];
 if(petStart>=0){
  const s=t-petStart;
  if(s>=0&&s<2.8){if(s<1)return F(3,s*8);if(s<1.5)return F(4,s*6);return F(5,(s-1.5)*6.15)}
  if(s>=2.8&&s<9)return s<7?F(6,(s-2.8)*4):F(7,(s-7)*4);
 }
 const tail=(t+2.5)%11;
 if(tail<2)return tail<1?F(1,tail*8):F(2,(tail-1)*8);
 return F(0,t*4);
}
function paintCat(c,t){
 const at=CAT[room];if(!at)return;
 const im=motionEngine.images().ginger;if(!im)return;
 const [r,col]=catFrame(t),o=parallax.offset(at.plane);
 c.drawImage(im,col*160,r*112,160,112,at.x+o.dx,at.y+o.dy,160,112);
}
function paintSteam(c,t){
 if(room!==1)return;
 const o=parallax.offset("desk");
 c.save();c.translate(o.dx,o.dy);
 for(let i=0;i<30;i++){
  const age=wrap01(t*.3+i*.1),x=135+(i%5)*3.5+Math.round(Math.sin(age*5+i)*2.5),y=241-Math.round(age*30);
  c.globalAlpha=.62*(1-age)*(age>.08?1:age/.08);c.fillStyle=i%2?"#fff4dc":"#f3dfc4";c.fillRect(x,y,2,4);
 }
 c.restore();
}
function glow(c,x,y,r,a){
 const g=c.createRadialGradient(x,y,r*.1,x,y,r);g.addColorStop(0,"rgba(255,214,140,"+a+")");g.addColorStop(1,"rgba(255,214,140,0)");
 c.fillStyle=g;c.fillRect(x-r,y-r,r*2,r*2);
}
function paintNight(c){
 // after dark the rooms sit in lamplight: multiplying keeps lit pixels relatively brighter than a flat veil would
 if(room===4||phase!==3)return;
 c.save();c.globalCompositeOperation="multiply";c.fillStyle="rgb(146,146,196)";c.fillRect(0,0,EW,EH);c.restore();
}
function paintLamps(c,t){
 if(!glowOn)return;
 const flick=.24+.035*Math.sin(t*1.3)+.02*Math.sin(t*6.7);
 for(const l of LAMPS[room]||[]){const o=l.plane?parallax.offset(l.plane):{dx:0,dy:0};glow(c,l.x+o.dx,l.y+o.dy,l.r,flick)}
}
function paintRecord(c,t){
 if(room!==2||player.audio.paused)return;
 const o=parallax.offset("console");
 c.save();c.translate(o.dx,o.dy);
 c.fillStyle="#fff7dc";c.fillRect(387+Math.round(Math.sin(t*2.4)*46)-1,217+Math.round(Math.cos(t*2.4)*12),3,1);
 for(let j=0;j<8;j++){const h=2+Math.round(5*Math.abs(Math.sin(t*(3.1+j*.63)+j*1.7)));c.fillStyle=j%2?"#ffd177":"#8fe6c4";c.fillRect(332+j*5,247-h,3,h)}
 c.restore();
}
function paintValley(c,t){
 if(room!==4)return;
 if(phase===3){c.save();c.globalCompositeOperation="multiply";c.fillStyle="rgb(112,112,170)";c.fillRect(0,0,EW,EH);c.restore()}
 if(phase>=2||sky>=2)for(const [x,y] of VILLAGE)glow(c,x,y,15,(phase===3?.3:.17)+.03*Math.sin(t*2+x));
 if(phase===3&&sky<2){
  c.fillStyle="#eaf7a6";
  for(let i=0;i<14;i++){const a=Math.max(0,Math.sin(t*1.5+i*1.9));if(a<.15)continue;c.globalAlpha=a*.8;c.fillRect(96+(i*137)%590+Math.round(Math.sin(t*.6+i)*16),250+(i*71)%130+Math.round(Math.cos(t*.8+i*1.7)*9),2,2)}
  c.globalAlpha=1;
 }
 if(sky>=2)rainIn(c,0,0,EW,EH,t,sky===3?.42:.28);
}
const HEART=["0110110","1111111","1111111","0111110","0011100","0001000"];
function paintHearts(c,t){
 if(!CAT[room]||petStart<0)return;const s=t-petStart;if(s<0||s>2.7)return;
 const at=CAT[room],o=parallax.offset(at.plane),rise=Math.floor(9*s);
 c.save();c.translate(at.x+o.dx+24,at.y+o.dy-20-rise);c.fillStyle="#ff7961";
 HEART.forEach((row,y)=>{for(let x=0;x<7;x++)if(row[x]==="1")c.fillRect(x*2,y*2,2,2)});
 c.fillStyle="#ffe4a0";c.fillRect(2,2,2,2);c.restore();
}
function paintOverlay(t){
 const c=$("#stage").getContext("2d");
 paintCat(c,t);paintSteam(c,t);paintNight(c);paintLamps(c,t);paintRecord(c,t);paintValley(c,t);
 motionEngine.env(t);
 paintHearts(c,t);
}
function toggleMotion(){
 paused=!paused;syncMotionButton();
 $("#status").textContent=paused?"动效已暂停。":"动效已开启。";
 animate(paused?0:performance.now()/1000);loopStart();
}
let animId=0,lastFrame=0;
// One loop for everything that moves on its own (cat, steam, lamps, glass). About 15 frames a second is enough for pixels.
function loopStart(){
 cancelAnimationFrame(animId);animId=0;
 if(document.hidden||paused||modal.open)return;
 const loop=ms=>{if(ms-lastFrame>66&&!motionEngine.busy()){animate(ms/1000);lastFrame=ms}animId=requestAnimationFrame(loop)};
 animId=requestAnimationFrame(loop);
}
document.addEventListener("visibilitychange",()=>{if(document.hidden)cancelAnimationFrame(animId);else{loopStart();tick()}});
new MutationObserver(loopStart).observe(modal,{attributes:true,attributeFilter:["open"]});
reduced.addEventListener("change",()=>{paused=reduced.matches;syncMotionButton();animate(paused?0:performance.now()/1000);loopStart()});
syncMotionButton();
// The weather changes on its own every 20 minutes, never to the sky it just left.
setInterval(()=>{if(document.hidden)return;sky=(sky+1+Math.floor(Math.random()*(skies.length-1)))%skies.length;updateStatus();animate(performance.now()/1000)},20*60*1000);
drawRoom();updateStatus();loopStart();setInterval(tick,1000);
