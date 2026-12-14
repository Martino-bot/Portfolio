// The photograph and all its extensions share one transform. The title stays still.
(() => {
  let stop=()=>{};
  window.stopExposure=()=>stop();
  window.frameProject=(scene,still,title,item)=>{
    const frame=document.createElement('div');
    frame.className='exposure';
    frame.setAttribute('aria-hidden','true');
    still.fetchPriority='high';
    if(item.id==='vermeer'){
      still.srcset=[1280,1920,2560,3840].map(w=>'media/uhd/vermeer-front-'+w+'.webp '+w+'w').join(', ');
      still.src='media/uhd/vermeer-front-1920.webp';
    }
    const label=document.createElement('p');
    label.className='project-kicker';
    label.textContent=item.category;
    frame.append(still);
    scene.append(frame,label,title);
  };
  window.moveExposure=(scene,dialog)=>{
    stop();
    if(scene.dataset.project==='coenenvideo')return;
    const frame=scene.querySelector('.exposure'),reduced=matchMedia('(prefers-reduced-motion: reduce)');
    const subscriptions=new AbortController(), options={signal:subscriptions.signal,passive:true};
    let x=0,y=0,mouseX=0,mouseY=0,last=0,raf=0,scroll=0;
    function frameAt(t){
      raf=0;
      if(reduced.matches||!dialog.open||document.hidden||!frame.isConnected)return;
      const ease=1-Math.exp(-Math.min(64,Math.max(1,t-last))*.00384);
      last=t;
      const tx=mouseX,ty=mouseY+scroll;
      x+=(tx-x)*ease; y+=(ty-y)*ease;
      if(Math.abs(x-tx)+Math.abs(y-ty)>.012)raf=requestAnimationFrame(frameAt);
      else {x=tx;y=ty}
      frame.style.transform='translate3d('+x.toFixed(3)+'px,'+y.toFixed(3)+'px,0)';
    }
    function run(){
      if(raf||reduced.matches||!dialog.open||document.hidden)return;
      last=performance.now()-16;
      raf=requestAnimationFrame(frameAt);
    }
    function track(){
      scroll=Math.min(1,Math.max(0,dialog.scrollTop/Math.max(1,scene.offsetHeight)))*13;
      run();
    }
    scene.addEventListener('pointermove',e=>{
      if(e.pointerType!=='mouse'||reduced.matches)return;
      const b=scene.getBoundingClientRect();
      mouseX=((e.clientX-b.left)/b.width-.5)*Math.min(14,b.width*.011);
      mouseY=(.5-(e.clientY-b.top)/b.height)*9;
      run();
    },options);
    scene.addEventListener('pointerleave',()=>{mouseX=mouseY=0;run()},options);
    dialog.addEventListener('scroll',track,options);
    window.addEventListener('resize',track,options);
    document.addEventListener('visibilitychange',track,options);
    reduced.addEventListener('change',()=>{
      cancelAnimationFrame(raf);raf=0; x=y=mouseX=mouseY=0;
      frame.style.removeProperty('transform');track();
    },options);
    stop=()=>{subscriptions.abort();cancelAnimationFrame(raf)};
    dialog.addEventListener('close',stop,{...options,once:true});
    track();
  };
})();
