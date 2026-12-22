"use strict";
// Integrated cabin compositor. Four approved motions share one playhead; all frames are pure functions of elapsed time.
const motionEngine=(()=>{
 const W=768,H=432,view=$("#view"),canvas=$("#stage"),ctx=canvas.getContext("2d",{alpha:false,willReadFrequently:true});
 const clamp=(n,a=0,b=1)=>Math.min(b,Math.max(a,n)),px=Math.round;
 const src={}; let assetsReady;
 function decode(){if(assetsReady)return assetsReady;return assetsReady=Promise.all(Object.entries(integratedArt).map(async([k,uri])=>{const im=new Image();im.src=uri;await im.decode();src[k]=im}));return assetsReady}
 const tint=new Float64Array(W*H);
 for(let y=0;y<H;y++)for(let x=0;x<W;x++)tint[y*W+x]=.12*((x-384)/384)**6+.12*((y-216)/216)**6+.08*clamp((y-389)/43);
 function applyTint(){const im=ctx.getImageData(0,0,W,H),rgb=im.data;for(let i=0,j=0;i<tint.length;i++,j+=4){const a=tint[i],b=1-a;rgb[j]=rgb[j]*b+26*a|0;rgb[j+1]=rgb[j+1]*b+17*a|0;rgb[j+2]=rgb[j+2]*b+34*a|0}ctx.putImageData(im,0,0)}
 // Approved glide: smooth acceleration, cruise, smooth deceleration, no overshoot.
 function glide(t,ramp=.24){t=clamp(t);if(t>.5)return 1-glide(1-t,ramp);return(t<ramp?(t-ramp/Math.PI*Math.sin(Math.PI*t/ramp))/2:t-ramp/2)/(1-ramp)}
 function poseReading(t){
  const lift=glide(t/.27,.36),center=-7+976*glide((t-.177)/.823,.229);
  const x=px(center)-px(138+70*lift),y=237-px(265*lift),layer=lift===1?"near":lift===0?"far":"seat";
  const seam=188+px(20*glide((t-.27)/.10)),cut=layer==="near"?Math.min(W,Math.max(0,x+seam)):0;
  return{pan:0,cut,x,y,w:277+px(142*lift),h:255+px(337*lift),layer};
 }
 function paintReading(t,withChair=true){
  const p=poseReading(t);ctx.drawImage(src.coast,-p.pan,0);
  if(p.cut)ctx.drawImage(src.reading,0,0,p.cut,H,0,0,p.cut,H);
  if(p.x<W&&p.x+p.w>0)ctx.drawImage(src[p.layer],p.x,p.y,p.w,p.h);
  applyTint();return p;
 }
 function poseCoast(t){
  const pan=px(560*glide(t)); const p={pan,cut:0,x:-145-px(1.22*pan),y:237,w:277,h:255,layer:"far"};return p;
 }
 function paintCoast(t){const p=poseCoast(t);ctx.drawImage(src.coast,-p.pan,0);if(p.x<W&&p.x+p.w>0)ctx.drawImage(src.far,p.x,p.y,p.w,p.h);applyTint();return p}
 function paintPan(t){const pan=px(646*glide(t,.22));ctx.drawImage(src.panorama,-pan,0);applyTint();return{pan}}
 // Door: stationary approved hall plate; only a single leaf rotates about x=278 (left hinge). Valley is revealed through the aperture.
 let door=null,lastPose=null;
  function ensureDoor(){if(door)return door;const wrap=document.createElement("div");wrap.className="integrated-door-layer";wrap.setAttribute("aria-hidden","true");wrap.style.cssText="position:absolute;left:0;top:50%;width:100%;aspect-ratio:768/432;transform:translateY(-50%);z-index:1;pointer-events:none;overflow:hidden";
  const val=document.createElement("img");val.src=integratedArt.valley;val.alt="";val.className="integrated-valley";val.style.cssText="position:absolute;inset:0;width:100%;height:100%;image-rendering:pixelated;pointer-events:none";
  const leaf=document.createElement("canvas");leaf.width=219;leaf.height=279;leaf.className="integrated-leaf";const lc=leaf.getContext("2d");lc.imageSmoothingEnabled=false;lc.drawImage(src.hall,278,43,219,279,0,0,219,279);leaf.style.cssText="position:absolute;left:"+(278/W*100)+"%;top:"+(43/H*100)+"%;width:"+(219/W*100)+"%;height:"+(279/H*100)+"%;image-rendering:pixelated;transform-origin:0 50%;backface-visibility:hidden;pointer-events:none;will-change:transform";
  wrap.append(val,leaf);view.append(wrap);door={wrap,val,leaf};return door;
 }
 function clearDoor(){if(door){door.wrap.remove();door=null}}
 function paintDoor(t){
  if(t<=0){clearDoor();ctx.drawImage(src.hall,0,0);return{door:0}}
  if(t>=1){clearDoor();ctx.drawImage(src.valley,0,0);return{door:1}}
  ctx.drawImage(src.hallbase,0,0);const d=ensureDoor(),ramp=(t,a,b)=>{const u=clamp((t-a)/(b-a));return u*u*(3-2*u)};const pct=n=>n*100+"%";
  const l=278/W,top=43/H,width=219/W,height=279/H,swing=ramp(t,0,.56),angle=-90*swing,open=ramp(t,.54,1),f=.055*Math.sin(Math.PI*open);
  const edges=[top,1-l-width,1-top-height,l];const [u,r,dn,lf]=edges.map(v=>v*(1-open)-f);
  d.val.style.clipPath="inset("+[u,r,dn,lf].map(pct).join(" ")+")";
  const band=(dir,a,b,f)=>"linear-gradient(to "+dir+",transparent "+pct(a)+",#000 "+pct(a+f)+",#000 "+pct(1-b-f)+",transparent "+pct(1-b)+")";
  const mask=f>.0001?[band("right",lf,r,f),band("bottom",u,dn,f)].join(","):"none";d.val.style.maskImage=mask;d.val.style.webkitMaskImage=mask;
  d.leaf.style.transform="perspective("+(view.clientWidth*1.65)+"px) rotateY("+angle+"deg)";d.leaf.style.filter="brightness("+(1-.22*swing)+")";d.leaf.dataset.angle=String(angle);
  return{door:t,angle,open};
 }
 function edgePose(a,b,t){if(a===0&&b===1)return paintReading(1-t);if(a===1&&b===2)return paintCoast(t);if(a===2&&b===3)return paintPan(t);if(a===3&&b===4)return paintDoor(t);throw Error("unsupported edge "+a+"-"+b)}
 const staticNames=["reading","desk","life","hallway","valley"];
 function paintStatic(room){clearDoor();if(room===0)ctx.drawImage(src.c,0,0);else if(room===1)ctx.drawImage(src.a,0,0);else if(room===2)ctx.drawImage(src.b,0,0);else if(room===3)ctx.drawImage(src.hall,0,0);else ctx.drawImage(src.valley,0,0);return{room,static:true}}
 function env(t){
  if(view.dataset.ready!==image.dataset.art||sceneTransition)return;
  // Stateful ambience is an optional overlay; the approved dusk default is untouched (all endpoints pixel-exact).
  if(sky>0){ctx.save();ctx.fillStyle=["","rgba(90,108,145,.10)","rgba(39,53,96,.26)","rgba(24,30,65,.46)"][sky];ctx.fillRect(0,0,W,H);ctx.restore()}
  // Rain is drawn behind the glass in the depth compositor.
  if(!glowOn){ctx.save();ctx.fillStyle="rgba(20,14,30,.22)";ctx.fillRect(0,0,W,H);ctx.restore()}
 }
 function say(text){const s=$("#status");if(s)s.textContent=text}
 let job=null,last=null,raf=0;
 // Time base of the four approved routes (ms). SPEED scales time only: every pose is a pure function of progress u,
 // so path, easing and endpoints stay identical to the approved routes (compared frame by frame in verify/speed-fidelity.mjs).
 const SPEED={per:4,over:3},base={"0-1":3900,"1-2":2400,"2-3":3800,"3-4":1840},durations=Object.fromEntries(Object.entries(base).map(([k,v])=>[k,v*SPEED.over/SPEED.per]));
 function edgesBetween(from,to){const out=[];for(let x=from;x!==to;x+=to>from?1:-1)out.push(to>from?[x,x+1]:[x-1,x]);return out}
 function describe(){if(!job)return"";const label=places[job.from]+" → "+places[job.to];return job.reason==="fixed"?"固定视角 · "+label:job.reason==="drag"?"已暂停 · 拖动取样":!job.running?"已暂停 · "+label:"正在前往 "+places[job.to]+" · "+job.elapsed.toFixed(0)+" / "+job.total+" ms"}
 function ui(){const panel=$("#motion-controls");if(!panel)return;if(!job){panel.hidden=true;view.classList.remove("travelling");return}panel.hidden=false;view.classList.add("travelling");panel.querySelector("#motionTitle").textContent=places[job.from]+" → "+places[job.to];panel.querySelector("#motionPause").textContent=job.running?"暂停":"继续";panel.querySelector("#motionPause").setAttribute("aria-label",job.running?"暂停运镜":"继续运镜");panel.querySelector("#motionReverse").textContent=job.direction<0?"倒放中":"倒放";panel.querySelector("#motionReverse").setAttribute("aria-pressed",String(job.direction<0));panel.querySelector("#motionSpeed").textContent=job.rate===.5?".5×":"1×";panel.querySelector("#motionSpeed").setAttribute("aria-label",job.rate===.5?"切换至原速":"切换至半速");const rail=panel.querySelector("#motionSeek");rail.max=job.total;rail.value=px(job.elapsed);rail.setAttribute("aria-valuetext",job.elapsed.toFixed(0)+" 毫秒，全程 "+job.total+" 毫秒");panel.querySelector("#motionReadout").textContent=describe()}
 // The DOM door overlay exists only while the 3-4 leg is painted; later legs of a multi-edge route drop it on their first frame.
 function paintFrame(){if(!job)return null;const e=job.edges;let at=job.elapsed,pose;for(const edge of e){const d=durations[edge[0]+"-"+edge[1]];if(at<=d||edge===e[e.length-1]){const u=clamp(at/d);const asc=job.from<job.to;const t=asc?u:1-u;if(edge[0]!==3)clearDoor();pose=edgePose(edge[0],edge[1],t);job.current=edge;job.u=u;lastPose={elapsed:job.elapsed,total:job.total,direction:job.direction,from:job.from,to:job.to,edge:edge.join("-"),u,t,...pose};break}at-=d}canvas.dataset.pose=JSON.stringify({elapsed:px(job.elapsed),total:job.total,direction:job.direction,edge:job.current.join("-"),u:+job.u.toFixed(4)});canvas.setAttribute("aria-label",describe()+"。"+places[job.from]+"到"+places[job.to]+"的固定机位路线画面。");say(describe());return lastPose}
 function loop(now){if(!job||!job.running)return;if(last===null){last=now;raf=requestAnimationFrame(loop);return}const dt=Math.min(50,Math.max(0,now-last));last=now;job.elapsed=clamp(job.elapsed+dt*job.rate*job.direction,0,job.total);paintFrame();ui();if(job.elapsed>=job.total){settle(job.to,"complete");return}if(job.elapsed<=0&&job.direction<0){settle(job.from,"returned");return}raf=requestAnimationFrame(loop)}
 function settle(end,reason){if(!job)return;cancelAnimationFrame(raf);raf=0;const done=job;clearDoor();job=null;last=null;canvas.removeAttribute("data-pose");canvas.setAttribute("aria-label",places[end]+"固定视角");ui();done.resolve({end,completed:end===done.to,reason})}
 function play(from,to){if(job)return Promise.reject(Error("a transition is already running"));if(from===to)return Promise.resolve({end:to,completed:true,reason:"same"});const ed=edgesBetween(from,to);const total=ed.reduce((n,[a,b])=>n+durations[a+"-"+b],0);return new Promise(resolve=>{job={from,to,edges:ed,total,elapsed:0,duration:total,running:true,direction:1,rate:1,resolve,reason:""};last=null;paintFrame();ui();say(describe());raf=requestAnimationFrame(loop)})}
 function pause(drag=false){if(!job)return;if(!job.running&&drag)return;job.running=false;if(drag)job.reason="drag";cancelAnimationFrame(raf);raf=0;last=null;canvas.dataset.pose=JSON.stringify({elapsed:px(job.elapsed),total:job.total,paused:true});ui();say(describe())}
 function resume(){if(!job||job.running)return;job.reason="";if(job.elapsed>=job.total&&job.direction>0){job.direction=-1;job.elapsed=job.total}else if(job.elapsed<=0&&job.direction<0){job.direction=1;job.elapsed=0}job.running=true;last=null;raf=requestAnimationFrame(loop);ui()}
 function reverse(){if(!job)return;if(job.elapsed===0&&job.direction<0)return;job.direction=-job.direction;if(!job.running){job.running=true;last=null;raf=requestAnimationFrame(loop)}ui()}
 function speed(){if(job)job.rate=job.rate===1?.5:1;ui()}
 function seek(ms){if(!job)return;pause(true);job.reason="drag";job.elapsed=clamp(Number(ms),0,job.total);paintFrame();ui()}
 function finish(reason="fixed"){if(job&&job.elapsed<job.total){job.elapsed=job.total;job.direction=1}settle(job?.to??room,reason)}
 function controls(){const panel=$("#motion-controls");if(!panel)return;panel.addEventListener("click",e=>{const id=e.target.closest("button")?.id;if(id==="motionPause"){if(job?.running)pause();else resume()}if(id==="motionReverse")reverse();if(id==="motionSpeed")speed();if(id==="motionFixed")setFixedView(true)});panel.querySelector("#motionSeek").addEventListener("input",e=>{seek(e.target.value)});panel.querySelector("#motionSeek").addEventListener("pointerdown",()=>pause(true))}
 return {get assetsReady(){return assetsReady},decode,images:()=>src,finish,glide,poseReading,poseCoast,paintReading,paintCoast,paintPan,paintDoor,paintStatic,env,play,pause,resume,reverse,speed,seek,finish,controls,clear:clearDoor,busy:()=>!!job,running:()=>!!job?.running,state:()=>job?{from:job.from,to:job.to,elapsed:job.elapsed,total:job.total,running:job.running,direction:job.direction,rate:job.rate,current:job.current,pose:lastPose,doorAngle:door?.leaf.dataset.angle}:null,waitDecoded:decode};
})();

