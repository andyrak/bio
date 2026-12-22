(()=>{
'use strict';
// Change this to true after deploying the product subdomain.
const portMoveLive=false;
const $=s=>document.querySelector(s),all=s=>Array.from(document.querySelectorAll(s));
if(portMoveLive){
 const link=$('#portLink');link.href='https://portmove.arakulo.us/';link.textContent='Try Port Move';
}
const clock=$('#clock');
const fmt=new Intl.DateTimeFormat('en-US',{timeZone:'America/Los_Angeles',hour:'numeric',minute:'2-digit',timeZoneName:'short'});
function time(){const now=new Date();clock.dateTime=now.toISOString();clock.textContent=fmt.format(now)}
time();setInterval(time,30000);
const articles=all('[data-image]'),figures=all('[data-for]');
function show(which){
 for(const article of articles){
  const active=article.dataset.image===which;
  article.querySelector('button').setAttribute('aria-expanded',String(active));
  article.querySelector('div').hidden=!active;
 }
 for(const figure of figures)figure.hidden=figure.dataset.for!==which;
}
for(const [i,article] of articles.entries()){
 const button=article.querySelector('button');
 button.addEventListener('click',()=>show(article.dataset.image));
 button.addEventListener('keydown',e=>{
  const step={ArrowDown:1,ArrowUp:-1,Home:-i,End:articles.length-1-i}[e.key];
  if(step===undefined)return;
  e.preventDefault();const target=articles[(i+step+articles.length)%articles.length];
  show(target.dataset.image);target.querySelector('button').focus();
 });
}
show('port');
const canvas=$('canvas');
if(typeof mountainScene!=='function'||!canvas.getContext)return;
const ctx=canvas.getContext('2d');
if(!ctx)return;
const mountain=$('#mountain'),tools=$('.scene-tools'),hint=$('#gesture'),reset=$('#resetView');
const back=document.createElement('canvas'),front=document.createElement('canvas');
// The compositor can reuse the static sky and forest without copying
// either full-size canvas across the drawing surface on every frame.
for(const layer of [back,front])layer.setAttribute('aria-hidden','true');
canvas.before(back);
canvas.after(front);
let night=false,variant=0,terrain,brush,sceneScale;
const ink={context:ctx};
const colors=new Map();
function color(c){
 if(!colors.has(c)){
  if(colors.size>=32768)colors.clear();
  colors.set(c,'#'+c.toString(16).padStart(6,'0'));
 }
 return colors.get(c);
}
function trace(pts){
 brush.beginPath();brush.moveTo(pts[0],pts[1]);
 for(let i=2;i<pts.length;i+=2)brush.lineTo(pts[i],pts[i+1]);
}
const pen={
 rect(x,y,w,h,c,a=1){brush.fillStyle=color(c);brush.globalAlpha=a;brush.fillRect(x,y,w,h)},
 dot(x,y,r,c,a=1){brush.fillStyle=color(c);brush.globalAlpha=a;brush.beginPath();brush.arc(x,y,r,0,2*Math.PI);brush.fill()},
 line(pts,c,w,a=1){trace(pts);brush.strokeStyle=color(c);brush.globalAlpha=a;brush.lineWidth=w;brush.stroke()},
 fill(pts,c,a=1){trace(pts);brush.fillStyle=color(c);brush.globalAlpha=a;brush.fill()}
};

// Keep the stars, trees and lake in two layers. Only the contours need to be drawn again.
function resolution(){
 const pixels=canvas.getBoundingClientRect().width*(window.devicePixelRatio||1);
 return Math.min(1.6,Math.max(1,Math.round(pixels/120)*.1));
}
function prepare(){
 const scale=sceneScale=resolution();
 for(const layer of [back,front]){
  layer.width=Math.round(1200*scale);layer.height=Math.round(850*scale);
  const context=layer.getContext('2d');
  context.setTransform(scale,0,0,scale,0,0);context.lineJoin='round';
 }
 brush=back.getContext('2d');
 terrain=mountainScene({...pen,beginForeground(){brush=front.getContext('2d')}},variant,night);
 resizeTerrain();
}
let quality=1.25,slowFrames=0;
function resizeTerrain(){
 // Bound the moving layer independently of the device pixel ratio.
 const scale=Math.min(sceneScale,quality);
 canvas.width=Math.round(1200*scale);
 canvas.height=Math.round(850*scale);
 slowFrames=0;
}
const preference=window.matchMedia?.('(prefers-reduced-motion: reduce)');
const playback=$('#motion');
let playing=!preference?.matches,visible=true,drag=null;
let offset=0,scrollAngle=0,travel=1;
let seconds=null,lastTime=null,frameId=null,dirty=playing;
const wrap=degrees=>(degrees%360+360)%360;
const heading=()=>wrap(offset+scrollAngle);

function requestDraw(){
 if(visible&&!document.hidden&&frameId===null)frameId=requestAnimationFrame(draw);
}
function invalidate(){dirty=true;requestDraw()}
function draw(now){
 frameId=null;
 if(!visible||document.hidden)return;
 // Cap ambient work at 60 fps. Input can use the very next screen refresh.
 if(!dirty&&lastTime!==null&&now-lastTime<1000/60-1){
  if(playing)requestDraw();
  return;
 }
 if(playing){
  // Keep the sweep on wall time even when a busy browser drops frames.
  seconds=(seconds??0)+(lastTime===null?0:(now-lastTime)/1000);
  lastTime=now;
 }
 if(!terrain)prepare();
 // Ignore isolated stalls. Only scale down the moving layer if the
 // renderer consistently takes most of a screen refresh to paint.
 if(slowFrames>=10&&canvas.width>900){
  quality=canvas.width>1200?1:.75;
  resizeTerrain();
 }
 const start=performance.now();
 terrain(ink,{turn:heading()*Math.PI/180,seconds});
 slowFrames=performance.now()-start>12?slowFrames+1:Math.max(0,slowFrames-1);
 dirty=false;
 if(playing)requestDraw();
}
function suspend(){
 if(frameId!==null)cancelAnimationFrame(frameId);
 frameId=null;lastTime=null;
}
function describe(){
 const degrees=Math.round(heading())%360;
 mountain.setAttribute('aria-valuenow',String(degrees));
 mountain.setAttribute('aria-valuetext',degrees+' degrees');
}
function showHint(){
 const adjusted=Math.abs(offset%360)>.001;
 reset.hidden=!adjusted;hint.hidden=adjusted;
 hint.textContent=playing?'Scroll or drag to rotate':'Drag to rotate';
}
function showPlayback(){
 const label=playing?'Pause mountain animation':'Play mountain animation';
 playback.title=label;
 playback.setAttribute('aria-label',label);
 $('#motionIcon').setAttribute('d',playing?'M8 5v14M16 5v14':'M7 4l12 8-12 8Z');
 showHint();
}
// Absolute scroll position keeps touch, keyboard and mouse in sync.
// Going back to the top restores the view, including any horizontal drag.
function scroll(){
 if(!playing)return;
 const next=180*Math.max(0,Math.min(1,window.scrollY/travel));
 if(scrollAngle===next)return;
 scrollAngle=next;
 describe();invalidate();
}
function measure(){
 const rect=canvas.getBoundingClientRect();
 travel=Math.max(1,rect.top+window.scrollY+.85*rect.height);
 scroll();
}
function setPlaying(on){
 playing=on;showPlayback();
 suspend();
 if(playing){measure();invalidate()}
 else if(dirty)requestDraw();
}
playback.onclick=()=>setPlaying(!playing);
preference?.addEventListener?.('change',e=>setPlaying(!e.matches));
window.addEventListener('scroll',scroll,{passive:true});
window.addEventListener('resize',()=>{
 measure();
 if(terrain&&resolution()!==sceneScale){terrain=null;invalidate()}
});
document.addEventListener('visibilitychange',()=>{
 if(document.hidden)suspend();
 else{measure();if(playing||dirty)requestDraw()}
});
if('IntersectionObserver' in window){
 new IntersectionObserver(([entry])=>{
  visible=entry.isIntersecting;
  if(!visible)suspend();
  else{measure();if(playing||dirty)requestDraw()}
 }).observe(canvas);
}
function rotate(angle){
 offset=angle;describe();showHint();invalidate();
}
mountain.addEventListener('pointerdown',e=>{
 if(drag||e.button!==0||e.isPrimary===false)return;
 const width=canvas.getBoundingClientRect().width;
 drag={id:e.pointerId,x:e.clientX,y:e.clientY,width,offset,moved:false};
 mountain.setPointerCapture?.(e.pointerId);
});
function move(e){
 if(!drag||drag.id!==e.pointerId)return;
 const dx=e.clientX-drag.x;
 if(!drag.moved&&(Math.abs(dx)<5||Math.abs(dx)<Math.abs(e.clientY-drag.y)))return;
 drag.moved=true;
 rotate(drag.offset+dx*540/drag.width);
}
function cancel(e){if(drag?.id===e.pointerId)drag=null}
mountain.addEventListener('pointermove',move);
mountain.addEventListener('pointerup',e=>{move(e);cancel(e)});
mountain.addEventListener('pointercancel',cancel);
mountain.addEventListener('lostpointercapture',cancel);
mountain.addEventListener('keydown',e=>{
 if(e.altKey||e.ctrlKey||e.metaKey)return;
 switch(e.key){
  case 'ArrowLeft':rotate(offset-15);break;
  case 'ArrowRight':rotate(offset+15);break;
  case 'Home':rotate(-scrollAngle);break;
  case 'End':rotate(359-scrollAngle);break;
  case 'Escape':rotate(0);break;
  default:return;
 }
 drag=null;e.preventDefault();
});
reset.onclick=()=>{
 mountain.focus({preventScroll:true});drag=null;rotate(0);
};
function announce(){
 $('#weather').textContent='Mountain '+(variant+1)+(night?' at night.':' at sunset.');
}
$('#sky').onclick=()=>{
 night=!night;terrain=null;invalidate();
 $('#sky').setAttribute('aria-pressed',String(night));
 $('#skyLabel').textContent=night?'Sunset':'Night sky';
 announce();
};
$('#random').onclick=()=>{
 variant=(variant+1)%32;terrain=null;drag=null;
 rotate(0);announce();
};
mountain.hidden=tools.hidden=$('.adjust').hidden=false;
showPlayback();measure();describe();
if(playing)requestDraw();
})();
