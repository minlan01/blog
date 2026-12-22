"use strict";
// Each plane is a full drawing pass, including its supports and contact shadows.
const parallax = (() => {
 // Reach per axis in source pixels. Every plane of a room shares one shift (RX, RY), so furniture stays planted on its floor;
 // only the remainder is split by depth. A view seen through glass keeps the plain depth: it lags behind the room, which is the depth cue.
 const W=768,H=432,AX=16,AY=6,RX=.7,RY=.88,RATE=17,EPS=.025;
 const gain=(d,room)=>room?RX+(1-RX)*d:d,gainY=(d,room)=>room?RY+(1-RY)*d:d;
 const canvas=$("#stage"), context=canvas.getContext("2d"), hint=$("#depthHint");
 const fine=matchMedia("(hover:hover) and (pointer:fine)");
 const keys=["c","a","b","hall","valley"], scenes=new Map();
 let scene,enabled=false,tx=0,ty=0,gx=0,gy=0,vx=0,vy=0,raf=0,last=0,settling=null;
 let targetsForScene=[];
 const clamp=n=>Math.max(-1,Math.min(1,n));
 const prepared=()=>scenes.size===keys.length;
 const allowed=()=>prepared()&&fine.matches&&!cameraStill()&&!document.hidden&&!modal.open&&!sceneTransition&&!motionEngine.busy();
 function plane(images,file,id,depth,x=0,y=0,room=true){
  const im=images[file.slice(0,file.lastIndexOf("."))];
  if(!im||!Number.isFinite(depth))throw Error("Missing depth plane: "+file);
  const w=im.naturalWidth,h=im.naturalHeight;
  // Extend only the sides that touch the camera frame, by mirroring the edge strip (wood, fabric and floor carry on instead of streaking). Transparent pixels stay transparent.
  const px=Math.ceil(AX*gain(depth,room)),py=Math.ceil(AY*gainY(depth,room));
  const l=x===0?px:0,r=x+w===W?px:0,t=y===0?py:0,b=y+h===H?py:0;
  const tile=document.createElement("canvas");tile.width=l+w+r;tile.height=t+h+b;
  const c=tile.getContext("2d");c.imageSmoothingEnabled=false;c.drawImage(im,l,t);
  if(l){c.save();c.translate(l,t);c.scale(-1,1);c.drawImage(im,0,0,l,h,0,0,l,h);c.restore()}
  if(r){c.save();c.translate(l+w+r,t);c.scale(-1,1);c.drawImage(im,w-r,0,r,h,0,0,r,h);c.restore()}
  if(t){c.save();c.translate(0,t);c.scale(1,-1);c.drawImage(tile,0,t,tile.width,t,0,0,tile.width,t);c.restore()}
  if(b){c.save();c.translate(0,t+h+b);c.scale(1,-1);c.drawImage(tile,0,t+h-b,tile.width,b,0,0,tile.width,b);c.restore()}
  return {id,depth,room,gain:gain(depth,room),gainY:gainY(depth,room),x:x-l,y:y-t,tile,dx:0,dy:0};
 }
 function build(){
  const images=motionEngine.images();
  for(const key of keys){
   const spec=parallaxManifest[key];
   const room=spec.room!==false;   // an outdoor scene has no floor to share
   const layers=[plane(images,spec.bg,"far",spec.bgDepth,0,0,spec.bgRoom===true),...spec.sprites.map(p=>plane(images,p.file,p.id,p.depth,p.x,p.y,room))];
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
  for(const p of scene.layers){p.dx=Math.round(tx*p.gain);p.dy=Math.round(ty*p.gainY)}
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
 // A sheet or the reading nook covers the cabin: while one is open the whole window steers the camera and the frame is clamped instead of recentring.
 const pages=["nook","sheet"].map(id=>document.getElementById(id)),pageOpen=()=>pages.some(d=>d&&d.open);
 function move(e){
  if(e.pointerType==="touch"||!enabled||!allowed())return;
  // With a page open the stage is blown up past the window edges, so the visible window is the steering area.
  const box=pageOpen()?{left:0,top:0,width:innerWidth,height:innerHeight}:canvas.getBoundingClientRect();
  const x=(e.clientX-box.left)/box.width,y=(e.clientY-box.top)/box.height;
  if(!pageOpen()&&(x<0||x>1||y<0||y>1)){recenter();return}
  gx=-AX*clamp(2*x-1);gy=-AY*clamp(2*y-1);kick();
 }
 view.addEventListener("pointermove",move,{passive:true});
 for(const type of ["pointerleave","pointercancel"])view.addEventListener(type,()=>{if(!pageOpen())recenter()});
 window.addEventListener("pointermove",e=>{if(pageOpen())move(e)},{passive:true});
 for(const type of ["pointerleave","pointercancel"])document.documentElement.addEventListener(type,()=>{if(pageOpen())recenter()});
 for(const d of pages)if(d)new MutationObserver(()=>{if(!pageOpen())recenter()}).observe(d,{attributes:true,attributeFilter:["open"]});
 window.addEventListener("blur",recenter);
 window.addEventListener("resize",()=>{if(tx||ty||raf){stop();animate(0)}},{passive:true});
 fine.addEventListener("change",sync);
 document.addEventListener("visibilitychange",()=>{sync();if(!document.hidden&&prepared())animate(performance.now()/1000)});
 new MutationObserver(sync).observe(modal,{attributes:true,attributeFilter:["open"]});
 motionEngine.decode().then(build).catch(err=>console.error("Depth assembly failed",err));
 function state(){return {scene:scene?.key,active:enabled&&allowed(),enabled:allowed(),tx,ty,gx,gy,amp:[AX,AY],rate:RATE,raf:!!raf,prepared:prepared(),layers:scene?.layers.map(({id,depth,room,gain,gainY,dx,dy})=>({id,depth,room,gain,gainY,dx,dy}))||[],bgDepth:scene?.layers[0].depth,share:[RX,RY]}}
 return {sync,bindTargets,paint,offset,state,beforeTravel};
})();
