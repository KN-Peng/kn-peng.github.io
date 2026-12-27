const jumps=[...document.querySelectorAll('.resume aside a')];
if(jumps.length) {
  const sections=jumps.map(a=>document.getElementById(a.hash.slice(1)));
  let pending=false;
  function mark(){
    pending=false;
    const atEnd=innerHeight+scrollY>=document.documentElement.scrollHeight-3;
    let active=0;
    sections.forEach((s,i)=>{if(s.getBoundingClientRect().top<=innerHeight*.27)active=i});
    if(atEnd)active=jumps.length-1;
    jumps.forEach((a,i)=>{
      if(i===active) a.setAttribute('aria-current','location');
      else a.removeAttribute('aria-current');
    });
  }
  function schedule(){
    if(!pending){pending=true;requestAnimationFrame(mark)}
  }
  addEventListener('scroll',schedule,{passive:true});
  addEventListener('resize',schedule,{passive:true});
  addEventListener('pageshow',mark);
  mark();
}

const viewer=document.querySelector('.photo-view');
if (viewer?.showModal) {
  const photo=viewer.querySelector('img');
  const caption=viewer.querySelector('figcaption');
  for(const link of document.querySelectorAll('.talk-photo')) {
    link.addEventListener('click',e=>{
      if(e.metaKey||e.ctrlKey||e.shiftKey||e.altKey||e.button!==0)return;
      e.preventDefault();
      const talk=link.closest('article');
      const event=talk.querySelector('.talk-event').textContent;
      const date=talk.querySelector('.talk-meta').textContent;
      const thumb=link.querySelector('img');
      const full=new Image();
      photo.alt=thumb.alt;
      photo.src=thumb.currentSrc||thumb.src;
      caption.textContent=event+' · '+date;
      viewer.showModal();
      full.onload=()=>{
        if(viewer.open && photo.alt===thumb.alt)photo.src=full.src;
      };
      full.src=link.href;
    });
  }
  viewer.querySelector('button').addEventListener('click',()=>viewer.close());
  viewer.addEventListener('click',e=>{if(e.target===viewer)viewer.close()});
}
