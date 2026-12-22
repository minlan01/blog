"use strict";
// Application ambience and clock bridge for the integrated compositor.
let layersReady=Promise.resolve(),petStart=-9,petIndex=-1,restStart=0,loadToken=0;
motionEngine.controls();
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
 const dt=new Date(),hm=fmt(dt.getHours())+":"+fmt(dt.getMinutes()),hms=hm+":"+fmt(dt.getSeconds()),iso=dt.getFullYear()+"-"+fmt(dt.getMonth()+1)+"-"+fmt(dt.getDate()),date=iso.replaceAll("-",".")+" 周"+"日一二三四五六"[dt.getDay()];
 if(auto&&hourPhase(dt.getHours())!==phase){phase=hourPhase(dt.getHours());setBG();updateStatus();animate(0)}
 const label=date+" "+hms;$("#faceTime").textContent=hm;$("#faceDate").textContent=date;$("#faceTime").dateTime=iso+"T"+hms;
 if(room===3)syncWallDate(iso);
 $("#alarm").title=label;$("#alarm").setAttribute("aria-label","本地时间 "+date+" "+hm);
 if(mode==="time"&&modal.open){page.querySelector(".big").textContent=hms;page.querySelector(".card").textContent=dt.getFullYear()+" 年 "+monthDay(dt)+" · 设备当地时间"}
}
function resetCat(){petStart=-9;petIndex=-1;restStart=performance.now()/1000}
function petCat(){const t=performance.now()/1000;petStart=t;restStart=t+2.8;petIndex=(petIndex+1)%3;$("#status").textContent=["它眯着眼蹭了蹭你的手。","它抬起爪子，跟你打了个招呼。","它伸了个长长的懒腰。"][petIndex];animate(t);loopStart()}
function animate(t=0){
 if(motionEngine.busy()||document.hidden)return;
 if(view.dataset.ready!==image.dataset.art)return;
 parallax.paint(t);paintOverlay(t);
}
function paintOverlay(t){
 motionEngine.env(t);
 if(room===1&&petStart>=0&&t-petStart>=0&&t-petStart<2.7){
  const ctx=document.querySelector("#stage").getContext("2d"),dy=Math.floor(4*(t-petStart)),desk=parallax.offset("desk");ctx.save();ctx.translate(desk.dx,desk.dy);ctx.fillStyle="#ff7961";for(const [y,s] of ["0110110","1111111","1111111","0111110","0011100","0001000"].entries())for(let x=0;x<s.length;x++)if(s[x]==="1")ctx.fillRect(132+x*2,201+y*2-dy,2,2);ctx.fillStyle="#ffe4a0";ctx.fillRect(134,203-dy,2,2);ctx.restore();
 }
}
let pausedBySystem=false;
function toggleMotion(){
 if(motionEngine.busy()){
  if(motionEngine.running()){paused=true;motionEngine.pause()}else{paused=false;motionEngine.resume()}
 }else paused=!paused;
 pausedBySystem=false;syncMotionButton();parallax.sync();animate(0);tick();loopStart();
}

let animId=0,lastFrame=0;
function loopStart(){
 cancelAnimationFrame(animId);animId=0;
 if(document.hidden||paused||modal.open)return;
 const loop=ms=>{
  if(ms-lastFrame>66&&!motionEngine.busy()){animate(ms/1000);lastFrame=ms}
  if(sky>=2||ms/1000-petStart<2.8)animId=requestAnimationFrame(loop);
 };
 animId=requestAnimationFrame(loop);
}
let hiddenPause=false;
document.addEventListener("visibilitychange",()=>{if(document.hidden){if(motionEngine.running()){motionEngine.pause();hiddenPause=true}cancelPick()}else if(hiddenPause){hiddenPause=false;if(!paused&&motionEngine.busy())motionEngine.resume()}tick();loopStart()});
new MutationObserver(loopStart).observe(modal,{attributes:true,attributeFilter:["open"]});
reduced.addEventListener("change",e=>{
 if(e.matches){
  // Interrupted journeys stop at the destination until the visitor explicitly resumes.
  pausedBySystem=!paused&&!sceneTransition;paused=true;
  if(motionEngine.busy())motionEngine.finish("reduced");
 }else if(pausedBySystem){paused=false;pausedBySystem=false}
 syncMotionButton();parallax.sync();animate(0);tick();loopStart();
});
drawRoom();updateStatus();loopStart();setInterval(tick,1000);
