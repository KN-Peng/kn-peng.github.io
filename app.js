import {startGPU} from './movements.js';
import {startCPU} from './software.js';
import {Paging} from './paging.js';

const stage = document.querySelector('.stage');
const scenes = [...document.querySelectorAll('.scene')];
const names = scenes.map(s=>s.id);
const about = document.querySelector('nav a[href="#about"]');
const biography = document.querySelector('#about');
const research = document.querySelector('nav a[href="#research"]');
const reduce = matchMedia('(prefers-reduced-motion: reduce)');
const initial = Math.max(names.indexOf(location.hash.slice(1)),0);
const deck = new Paging(initial,names.length-1);
let surface, width, height, lastTick=-Infinity, time=1.2, dirty=true;
let touch=null, pending=null;
const duration = ()=>reduce.matches ? 0 : 1080;
const clamp = x=>Math.min(1,Math.max(0,x));
const ease = x=>x*x*(3-2*x);

function resize() {
  width = stage.clientWidth;
  height = stage.clientHeight;
  if (width && height) surface?.resize(width,height);
  dirty=true;
}
function captions() {
  const from=deck.flight?.from ?? deck.page;
  const u=deck.flight?.progress ?? 1;
  const direction=Math.sign(deck.page-from);
  scenes.forEach((scene,i)=>{
    // A navigation jump only renders its two endpoints.
    const delta = i===deck.page ? (1-u)*direction : i===from ? -u*direction : 1;
    const fade = ease(clamp((.49 - Math.abs(delta))/.43));
    scene.style.opacity=fade;
    scene.style.visibility=fade===0?'hidden':'visible';
    scene.style.transform=fade===0||delta===0?'none':'translate3d(0,'+(delta*12)+'vh,0)';
  });
}
function select(update=true) {
  const page=deck.page;
  if(page===1 && update)biography.scrollTop=0;
  for (const [i,scene] of scenes.entries()) {
    if(i!==page && scene.contains(document.activeElement)) document.activeElement.blur();
    scene.inert=i!==page;
    scene.setAttribute('aria-hidden',String(i!==page));
  }
  for (const a of [about,research]) {
    if (a===about ? page===1 : page>=2) a.setAttribute('aria-current','location');
    else a.removeAttribute('aria-current');
  }
  const slug=page ? '#'+names[page] : '';
  if(update && location.hash!==slug)history.replaceState(null,'',location.pathname+location.search+slug);
  document.querySelector('#chapter-name').textContent=scenes[page].querySelector('h1,h2').textContent;
  if (!deck.flight)captions();
  dirty=true;
}
function go(page) {
  if (deck.flight) {pending=page;return}
  if (page===1 && deck.page===1)biography.scrollTo({top:0,behavior:reduce.matches?'instant':'smooth'});
  if(deck.request(page,performance.now(),duration()))select();
}
function draw() {
  surface.render(time,deck.flight?.from ?? deck.page,deck.page,deck.flight?.progress ?? 1);
}
function settle() {
  deck.settle();
  if(pending!==null){deck.request(pending,0,0);pending=null;select()}
  captions();
  dirty=true;
}
function frame(ms) {
  requestAnimationFrame(frame);
  if (document.hidden) return;
  const changed=deck.advance(ms);
  if (!deck.flight && pending!==null) {const page=pending;pending=null;go(page)}
  if(changed)captions();
  if (!surface || !width || !height) return;
  if(!dirty && !changed && (reduce.matches || ms-lastTick<15))return;
  if(!reduce.matches && Number.isFinite(lastTick))time+=Math.min(.06,(ms-lastTick)/1000);
  lastTick=ms;
  draw();
  dirty=false;
}
for(const a of document.querySelectorAll('a[href^="#"]')) {
  const page=names.indexOf(a.hash.slice(1));
  if(page<0) continue;
  a.addEventListener('click',e=>{
    if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
    e.preventDefault();
    go(page);
  });
}
// On short screens, finish reading About before starting a new page gesture.
function canRead(dy) {
  if(deck.page!==1 || deck.flight)return false;
  const {scrollTop,scrollHeight,clientHeight}=biography;
  return dy<0 ? scrollTop>1 : scrollHeight-clientHeight-scrollTop>1;
}
let readAt=-Infinity,readDirection=0;
window.addEventListener('wheel',e=>{
  if(e.ctrlKey||e.metaKey||Math.abs(e.deltaX)>Math.abs(e.deltaY)||!e.deltaY)return;
  const dy=e.deltaY*(e.deltaMode===1?24:e.deltaMode===2?height:1);
  const now=performance.now();
  if(canRead(dy)){
    readAt=now;readDirection=Math.sign(dy);
    if(!biography.contains(e.target)){
      e.preventDefault();biography.scrollTop+=dy;
    }
    return;
  }
  e.preventDefault();
  if(deck.page===1 && readDirection===Math.sign(dy) && now-readAt<165){
    readAt=now;return;
  }
  if(deck.wheel(dy,now,duration()))select();
},{passive:false});
window.addEventListener('touchstart',e=>{
  const p=e.touches[0];
  touch=e.touches.length===1 ? {x:p.clientX,y:p.clientY,at:performance.now()} : null;
},{passive:true});
window.addEventListener('touchmove',e=>{
  if(!touch || deck.page!==1 || e.touches.length!==1)return;
  const dy=touch.y-e.touches[0].clientY;
  if(!dy)return;
  // Lock the direction on first movement so a single swipe cannot do both.
  touch.reading ??= canRead(dy);
  if(!touch.reading && e.cancelable)e.preventDefault();
},{passive:false});
window.addEventListener('touchcancel',()=>{touch=null;},{passive:true});
window.addEventListener('touchend',e=>{
  if(!touch||!e.changedTouches.length)return;
  const p=e.changedTouches[0],now=performance.now();
  if(!touch.reading && deck.swipe(p.clientX-touch.x,p.clientY-touch.y,now-touch.at,height,now,duration()))select();
  touch=null;
},{passive:true});
window.addEventListener('keydown',e=>{
  if(e.altKey||e.metaKey||e.ctrlKey||e.defaultPrevented)return;
  const keys={ArrowDown:1,ArrowRight:1,PageDown:1,' ':e.shiftKey?-1:1,ArrowUp:-1,ArrowLeft:-1,PageUp:-1};
  if(!Object.hasOwn(keys,e.key)&&e.key!=='Home'&&e.key!=='End')return;
  e.preventDefault();
  if(keys[e.key] && !e.key.match(/Left|Right/) && canRead(keys[e.key])){
    const step=e.key.startsWith('Arrow')?48:biography.clientHeight*.82;
    biography.scrollBy({top:keys[e.key]*step,behavior:reduce.matches?'instant':'smooth'});
    return;
  }
  if(e.repeat || (deck.flight && e.key!=='Home' && e.key!=='End'))return;
  go(e.key==='Home'?0:e.key==='End'?deck.end:deck.page+keys[e.key]);
});
function followHash(){
  if(['#publications','#presentations','#cv'].includes(location.hash)){
    location.replace(location.hash.slice(1)+'.html');return;
  }
  go(Math.max(0,names.indexOf(location.hash.slice(1))));
}
window.addEventListener('hashchange',followHash);
window.addEventListener('resize',resize,{passive:true});
window.addEventListener('pageshow',()=>{settle();select(false);resize()});
document.addEventListener('visibilitychange',()=>{settle();lastTick=-Infinity});
reduce.addEventListener('change',settle);
resize();select(false);captions();followHash();requestAnimationFrame(frame);

async function init(){
  const buffers=await Promise.all(['cortex','atlas'].map(async key=>{
    const r=await fetch('media/'+key+'.bin');
    if(!r.ok)throw Error(key);
    return r.arrayBuffer();
  }));
  let canvas=document.querySelector('#particles');
  function software(){
    const next=canvas.cloneNode();
    canvas.replaceWith(next);canvas=next;
    surface=startCPU(canvas,buffers);
    resize();draw();canvas.classList.add('visible');
  }
  try {surface=startGPU(canvas,buffers)}catch(error){console.warn(error)}
  if(!surface){software();return}
  canvas.addEventListener('webglcontextlost',software,{once:true});
  resize();draw();canvas.classList.add('visible');
}
init().catch(()=>document.querySelector('#status').textContent='The particle study could not load. Please reload the page.');
