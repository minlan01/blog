"use strict";
// Each plane is a full drawing pass, including its supports and contact shadows.
const parallax = (() => {
 const W=768,H=432,AX=14,AY=6,RATE=17,EPS=.025;
 const canvas=$("#stage"), context=canvas.getContext("2d"), hint=$("#depthHint");
 const fine=matchMedia("(hover:hover) and (pointer:fine)");
 const keys=["c","a","b","hall","valley"], scenes=new Map();
 let scene,enabled=false,tx=0,ty=0,gx=0,gy=0,vx=0,vy=0,raf=0,last=0,settling=null;
 let targetsForScene=[];
 const clamp=n=>Math.max(-1,Math.min(1,n));
 const prepared=()=>scenes.size===keys.length;
 const allowed=()=>prepared()&&fine.matches&&!cameraStill()&&!document.hidden&&!modal.open&&!sceneTransition&&!motionEngine.busy();
 function plane(images,file,id,depth,x=0,y=0){
  const im=images[file.slice(0,file.lastIndexOf("."))];
  if(!im||!Number.isFinite(depth))throw Error("Missing depth plane: "+file);
  const w=im.naturalWidth,h=im.naturalHeight;
  // Extend only the sides that touch the camera frame. Transparent pixels stay transparent.
  const px=Math.ceil(AX*Math.abs(depth)),py=Math.ceil(AY*Math.abs(depth));
  const l=x===0?px:0,r=x+w===W?px:0,t=y===0?py:0,b=y+h===H?py:0;
  const tile=document.createElement("canvas");tile.width=l+w+r;tile.height=t+h+b;
  const c=tile.getContext("2d");c.imageSmoothingEnabled=false;c.drawImage(im,l,t);
  if(l)c.drawImage(im,0,0,1,h,0,t,l,h);
  if(r)c.drawImage(im,w-1,0,1,h,l+w,t,r,h);
  if(t)c.drawImage(tile,0,t,tile.width,1,0,0,tile.width,t);
  if(b)c.drawImage(tile,0,t+h-1,tile.width,1,0,t+h,tile.width,b);
  return {id,depth,x:x-l,y:y-t,tile,dx:0,dy:0};
 }
 function build(){
  const images=motionEngine.images();
  for(const key of keys){
   const spec=parallaxManifest[key];
   const layers=[plane(images,spec.bg,"far",spec.bgDepth),...spec.sprites.map(p=>plane(images,p.file,p.id,p.depth,p.x,p.y))];
   scenes.set(key,{key,layers,byId:Object.fromEntries(layers.map(p=>[p.id,p]))});
  }
  sync();
 }
 function bindTargets(){
  targetsForScene=[...targets.querySelectorAll(".hotspot"),$("#alarm")];
  sync();
 }
 function offset(id){return scene?.byId[id]||scene?.byId.wall||scene?.byId.far||{dx:0,dy:0}}
 function align(){
  if(!scene)return;
  if(typeof letter!=="undefined"&&letter.isConnected){const p=offset(room===1?"desk":"console");letter.style.translate=(p.dx*stage.clientWidth/W)+"px "+(p.dy*stage.clientHeight/H)+"px"}
  for(const p of scene.layers){p.dx=Math.round(tx*p.depth);p.dy=Math.round(ty*p.depth)}
  for(const node of targetsForScene){
   const {dx,dy}=offset(node.dataset.plane);
   // Percentages refer to the plane, not the viewport or the button itself.
   node.style.marginLeft=dx?dx*100/W+"%":"";
   node.style.marginTop=dy?dy*100/W+"%":"";
  }
  if(tx||ty)canvas.dataset.parallaxOffset=Math.round(tx)+","+Math.round(ty);
  else delete canvas.dataset.parallaxOffset;
 }
 function rain(t){
  context.fillStyle="#dff4ff55";
  for(let i=0;i<225;i++)context.fillRect(Math.floor((i*59+t*95)%W),Math.floor((i*131+t*170)%H),1,5+i%3);
 }
 function paint(t=0){
  const wet=sky>=2&&room!==2;
  if(!scene||scene.key!==keys[room]||(!wet&&!tx&&!ty)){motionEngine.paintStatic(room);return}
  context.save();context.imageSmoothingEnabled=false;
  for(const p of scene.layers){
   context.drawImage(p.tile,p.x+p.dx,p.y+p.dy);
   if(wet&&room!==4&&p.id==="far")rain(t); // window frames and furniture occlude the rain
  }
  if(wet&&room===4)rain(t);
  context.restore();
 }
 function stop(){
  cancelAnimationFrame(raf);raf=last=tx=ty=vx=vy=gx=gy=0;align();
  if(settling){const done=settling;settling=null;done()}
 }
 function sync(){
  const next=scenes.get(keys[room]);enabled=allowed();
  const moved=!!(tx||ty);
  if(!enabled||scene!==next)stop();
  scene=next;align();hint.hidden=!enabled;
  if(enabled)view.dataset.parallax="on";else delete view.dataset.parallax;
  if((moved||sky>=2)&&!motionEngine.busy()&&prepared())animate(performance.now()/1000);
 }
 function frame(ms){
  raf=0;if(!allowed()&&!settling){sync();return}
  // Closed-form critically damped camera: no per-object springs or cumulative drift.
  const dt=Math.min(.04,Math.max(0,(ms-last)/1000)),w=settling?36:RATE,decay=Math.exp(-w*dt);last=ms;
  const rx=tx-gx,ry=ty-gy,ax=vx+w*rx,ay=vy+w*ry;
  tx=gx+(rx+dt*ax)*decay;ty=gy+(ry+dt*ay)*decay;
  vx=(vx-w*dt*ax)*decay;vy=(vy-w*dt*ay)*decay;
  const done=Math.max(Math.abs(tx-gx),Math.abs(ty-gy),Math.abs(vx/w),Math.abs(vy/w))<(settling ? .35 : EPS);
  if(done){tx=gx;ty=gy;vx=vy=0}
  align();animate(ms/1000);
  if(!done)raf=requestAnimationFrame(frame);else if(settling)stop();
 }
 function kick(){if(!raf){last=performance.now();raf=requestAnimationFrame(frame)}}
 function recenter(){gx=gy=0;if(tx||ty||vx||vy)kick()}
 function beforeTravel(){
  if(!tx&&!ty){stop();return}
  return new Promise(resolve=>{settling=resolve;recenter()});
 }
 function move(e){
  if(e.pointerType==="touch"||!enabled||!allowed())return;
  const box=canvas.getBoundingClientRect();
  const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
  if(x<0||x>1||y<0||y>1){recenter();return}
  gx=-AX*clamp(2*x-1);gy=-AY*clamp(2*y-1);kick();
 }
 view.addEventListener("pointermove",move,{passive:true});
 for(const type of ["pointerleave","pointercancel"])view.addEventListener(type,recenter);
 window.addEventListener("blur",recenter);
 window.addEventListener("resize",()=>{if(tx||ty||raf){stop();animate(0)}},{passive:true});
 fine.addEventListener("change",sync);
 document.addEventListener("visibilitychange",()=>{sync();if(!document.hidden&&prepared())animate(performance.now()/1000)});
 new MutationObserver(sync).observe(modal,{attributes:true,attributeFilter:["open"]});
 motionEngine.decode().then(build).catch(err=>console.error("Depth assembly failed",err));
 function state(){return {scene:scene?.key,active:enabled&&allowed(),enabled:allowed(),tx,ty,gx,gy,amp:[AX,AY],rate:RATE,raf:!!raf,prepared:prepared(),layers:scene?.layers.map(({id,depth,dx,dy})=>({id,depth,dx,dy}))||[],bgDepth:scene?.layers[0].depth}}
 return {sync,bindTargets,paint,offset,state,beforeTravel};
})();
