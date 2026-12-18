// Soft trail. Let the moving light reveal the page before colour fades in.
(() => {
  'use strict';
  const root = document.documentElement;
  if (root.dataset.opening !== 'pending') return;
  const host = document.querySelector('.hero-atmosphere');
  const opening = document.createElement('div');
  opening.id = 'opening';
  opening.setAttribute('aria-hidden','true');
  opening.inert = true;
  // Keep the decorative copies out of the site's selectors and tab order.
  const shadow = opening.attachShadow({mode:'closed'});
  const scene = document.createElement('div');
  scene.style.cssText = 'position:absolute;inset:0;background:#000;overflow:hidden';
  shadow.append(scene);
  // Grade only the page behind the scene. Removing the overlay restores it at once.
  opening.style.background = 'transparent';
  const grade = 'backdropFilter' in opening.style ? 'backdropFilter' : 'webkitBackdropFilter';
  const canFollow = CSS.supports('mask-composite','intersect');
  function plane(tag, styles = '') {
    const node = document.createElement(tag);
    node.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;overflow:hidden;' + styles;
    scene.append(node);
    return node;
  }
  const room = plane('div','opacity:0;background:linear-gradient(145deg,#040f11,#0a1e21 68%,#0b2529)');
  const canvas = plane('canvas');
  const ctx = canvas.getContext('2d');
  if (!ctx) return stopOpening();
  const edge = plane('div','filter:brightness(0) drop-shadow(0 .65px .3px rgba(173,220,225,.46))');
  const solid = plane('div','filter:brightness(0)');
  const helmet = plane('div','filter:brightness(0)');
  const subjects = [
    'body > header', '.hero-atmosphere > :is(h1,p)', '.hero > :not(.hero-atmosphere)',
    'main > :not(.hero,#featured-films)', '#featured-films > section > *',
    'body > footer', '#sound-switch'
  ].join(',');
  const state = {};
  let geometry, resizePending = false;

  function snapshot(source) {
    // Only the outline is needed. Never duplicate a player or stream.
    const block = source.matches('video,canvas,iframe,#selected img');
    const image = source.localName === 'img';
    const copy = block ? document.createElement('span') : image ? new Image() : source.cloneNode(false);
    copy.removeAttribute('id');
    copy.removeAttribute('autofocus');
    const style = getComputedStyle(source);
    for (const key of style) copy.style.setProperty(key,style.getPropertyValue(key));
    Object.assign(copy.style, {
      animation:'none', transition:'none', textShadow:'none', boxShadow:'none', pointerEvents:'none'
    });
    if (block) {
      copy.style.background = 'black';
    } else if (image) {
      copy.src = source.currentSrc || source.src;
    } else {
      for (const child of source.childNodes) {
        copy.append(child.nodeType === 1 ? snapshot(child) : child.cloneNode(true));
      }
    }
    return copy;
  }
  function place(source,rect) {
    const copy = snapshot(source);
    Object.assign(copy.style, {
      position:'absolute',inset:'auto',left:rect.x+'px',top:rect.y+'px',margin:'0',
      boxSizing:'border-box',width:rect.width+'px',height:rect.height+'px',
      minWidth:'0',minHeight:'0',maxWidth:'none',maxHeight:'none',transform:'none'
    });
    return copy;
  }
  function silhouettes(bottom) {
    for (const group of document.querySelectorAll('.results')) {
      const r = group.getBoundingClientRect();
      if (r.top < innerHeight && r.bottom > 0) window.finishResults?.(group);
    }
    const items = [];
    for (const source of document.querySelectorAll(subjects)) {
      const r = source.getBoundingClientRect();
      if (r.width && r.height && r.top < innerHeight && r.bottom > 0 && r.left < innerWidth && r.right > 0) {
        items.push(place(source,r));
      }
    }
    solid.replaceChildren(...items);
    edge.replaceChildren(...items.map(item => item.cloneNode(true)));
    const front = host.querySelector('.layer-front');
    helmet.replaceChildren(place(front,front.getBoundingClientRect()));
    helmet.style.height = bottom + 'px';
  }
  function measure(){
   const hero=document.querySelector('.hero'),host=document.querySelector('.hero-atmosphere'),p=getComputedStyle(host,'::before');
   const parent=host.offsetParent.getBoundingClientRect();
   const box={x:parent.x+parseFloat(p.left),y:parent.y+parseFloat(p.top),w:parseFloat(p.width),h:parseFloat(p.height)};
   // Read the original CSS crop. The source strip's fitted centreline is
   // y = 0.6719x + 261.7 in the 1920px studio photograph.
   const W=opening.clientWidth,H=opening.clientHeight,heroBottom=hero.getBoundingClientRect().bottom;
   const sourceHeight=p.backgroundImage.includes('3840.webp')?2161/2:1081;
   const scale=Math.max(box.w/1920,box.h/sourceHeight);
   const originX=box.x+(box.w-1920*scale)*.5;
   const originY=box.y+(box.h-sourceHeight*scale)*.48;
   const slope=.6719,intercept=originY+261.7*scale-originX*slope;
   // Extend that same ray beyond whichever viewport edge it meets first.
   const exitX=Math.min(W,(H-intercept)/slope);
   const path=[-24,exitX+32].map(x=>({x,y:intercept+slope*x}));
   geometry={path,heroBottom,width:Math.max(1.7,Math.min(4.5,scale*5)),box};
   silhouettes(heroBottom);
   const density=Math.min(devicePixelRatio,2,4096/Math.max(W,H));
   canvas.width=Math.round(W*density);
   canvas.height=Math.round(H*density);
   ctx.setTransform(density,0,0,density,0,0);
   geometry.w=W;
   geometry.h=H;
  }
  function point(t){
   const [a,b]=geometry.path;
   return {x:a.x+(b.x-a.x)*t,y:a.y+(b.y-a.y)*t};
  }
  function smooth(value) {
    const t = Math.min(1,Math.max(0,value));
    return t*t*(3-2*t);
  }
  function followLight(ms,head) {
    const {path:[a,b],w,h} = geometry;
    const length = Math.hypot(b.x-a.x,b.y-a.y);
    const diagonal = Math.hypot(w,h);
    const distance = (head.x*(b.x-a.x)+head.y*(b.y-a.y))/length;
    const edge = distance + diagonal*smooth((ms-650)/730);
    // Keep the tip bright and at least 44% of the silhouette until the slow fade.
    const masks = [
      `linear-gradient(123.896deg,rgba(0,0,0,.44) ${edge-diagonal*.11}px,black ${edge+1}px)`
    ];
    for (let i=0; i<8; i++) {
      const t = i/8;
      // Invert the travel easing to light each spot only after the star passes.
      const age = ms-120-860*(1-Math.sqrt(1-t));
      if (age<=0) break;
      const {x,y} = point(t);
      const strength = .72*smooth(age/410);
      const radius = diagonal*(.04+age*.00058);
      masks.push(`radial-gradient(circle ${radius}px at ${x}px ${y}px,
        rgba(0,0,0,${1-.98*strength}) 0%,rgba(0,0,0,${1-.74*strength}) 36%,
        rgba(0,0,0,${1-.2*strength}) 72%,black 100%)`);
    }
    scene.style.maskImage = masks.length>1 ? masks.join(',') : 'none';
    scene.style.maskComposite = 'add' + ',intersect'.repeat(masks.length-1);
  }
  // One strip, clipped at the moving tip. Its wake is at full length from
  // the first visible frame. Only the leading edge and its halo move.
  function drawRay(){
   const {path:[a,b],width}=geometry;
   const dx=b.x-a.x,dy=b.y-a.y,length=Math.hypot(dx,dy);
   const distance=state.travel*length;
   if(distance<=0)return;
   const tail=Math.min(250,length*.30);
   ctx.save();
   ctx.translate(a.x,a.y);
   ctx.rotate(Math.atan2(dy,dx));
   // The entire diagonal uses a fixed local axis, even through subpixel motion.
   const r=width*5;
   const bloom=ctx.createLinearGradient(0,-r,0,r);
   bloom.addColorStop(0,'#83d1ea00');bloom.addColorStop(.35,'#83d1ea0b');
   bloom.addColorStop(.5,'#a8e8f039');bloom.addColorStop(.65,'#83d1ea0b');bloom.addColorStop(1,'#83d1ea00');
   ctx.fillStyle=bloom;ctx.fillRect(0,-r,distance,r*2);
   const trail=ctx.createLinearGradient(distance-tail,0,distance,0);
   trail.addColorStop(0,'#94d4df8c');trail.addColorStop(.65,'#b3eaf3b0');
   trail.addColorStop(.93,'#e1faffef');trail.addColorStop(1,'#ffffff');
   ctx.fillStyle=trail;ctx.fillRect(0,-width*.5,distance,width);
   const core=Math.max(1,width*.39);
   ctx.fillRect(0,-core*.5,distance,core);
   ctx.translate(distance,0);
   ctx.scale(2.6,1);
   const tip=ctx.createRadialGradient(0,0,0,0,0,r);
   tip.addColorStop(0,'#ffffff');tip.addColorStop(.10,'#e7fcffed');
   tip.addColorStop(.27,'#c9f8ff70');tip.addColorStop(.56,'#9bdeed20');tip.addColorStop(1,'#95dce700');
   ctx.fillStyle=tip;ctx.fillRect(-r,-r,r*2,r*2);
   ctx.restore();
  }
  function render(ms){
   if(!geometry)return;
   const {w:W,h:H}=geometry;ctx.clearRect(0,0,W,H);
   scene.style.opacity=state.darkness;
   opening.style[grade]='saturate('+(.12+.88*(1-state.darkness)**2)+')';
   room.style.opacity=Math.min(1,state.travel*1.35)*.76;
   const {heroBottom}=geometry;
   const head=point(state.travel),radius=Math.max(360,W*.67);
   if(canFollow)followLight(ms,head);
   const light={x:head.x,y:head.y,radius,strength:state.glow};
   edge.style.opacity=light.strength;
   edge.style.maskImage='radial-gradient(circle '+radius+'px at '+head.x+'px '+head.y+'px,black 0%,#000a 20%,transparent 66%)';
   if(state.fill>.001){
    ctx.save();ctx.globalAlpha=.7;
    const ambient=ctx.createRadialGradient(W*.43,heroBottom*.32,0,W*.43,heroBottom*.32,Math.max(W*.85,440));
    ambient.addColorStop(0,'rgba(78,133,145,'+(state.fill*.33)+')');ambient.addColorStop(.55,'rgba(43,98,108,'+(state.fill*.23)+')');ambient.addColorStop(1,'rgba(18,73,82,0)');
    ctx.fillStyle=ambient;ctx.fillRect(0,0,W,H);ctx.restore();
   }
   if(state.glow>.001){
    const g=ctx.createRadialGradient(light.x,light.y,0,light.x,light.y,radius);
    g.addColorStop(0,'rgba(123,185,193,'+(state.glow*.35)+')');g.addColorStop(.34,'rgba(63,125,137,'+(state.glow*.24)+')');g.addColorStop(1,'rgba(18,73,82,0)');
    ctx.save();ctx.fillStyle=g;ctx.fillRect(0,0,W,H);
    // Carry some backlight into the gaps between projects, behind their silhouettes.
    const falloff=ctx.createLinearGradient(0,heroBottom*.72,0,Math.max(heroBottom+100,H));falloff.addColorStop(0,'#000');falloff.addColorStop(1,'rgba(0,0,0,.32)');
    ctx.globalCompositeOperation='destination-in';ctx.fillStyle=falloff;ctx.fillRect(0,0,W,H);ctx.restore();
   }
   drawRay();
  }

  function tick(now) {
    if (!opening.isConnected) return;
    try {
      if (resizePending) {
        measure();
        resizePending = false;
      }
      const elapsed = now - start;
      if (elapsed >= 2000) return stopOpening();
      const progress = (at, duration) => Math.min(1,Math.max(0,(elapsed-at)/duration));
      const wave = value => (1 + Math.cos(Math.PI*value)) / 2;
      state.travel = 1 - (1-progress(120,860))**2;
      state.glow = Math.sin(progress(200,500)*Math.PI/2) * wave(progress(850,800));
      state.fill = Math.sin(progress(180,340)*Math.PI/2) * wave(progress(900,800));
      state.darkness = wave(progress(780,1220));
      render(elapsed);
      requestAnimationFrame(tick);
    } catch { stopOpening() }
  }
  let start;
  const nextFrame = () => new Promise(resolve => requestAnimationFrame(resolve));
  async function begin() {
    // Use the responsive helmet that the homepage has already decoded.
    while (!host.classList.contains('layered')) {
      if (!root.hasAttribute('data-opening')) return;
      if (host.dataset.layerLoad === 'failed') return stopOpening();
      await nextFrame();
    }
    const stills = [...document.querySelectorAll('#selected img,.brand-credits img,.home img')];
    await Promise.all([document.fonts.ready,...stills.map(img => img.decode())]);
    if (root.dataset.opening !== 'pending' || scrollY || location.hash) return stopOpening();
    document.body.append(opening);
    measure();
    await Promise.all([...solid.querySelectorAll('img'),...helmet.querySelectorAll('img')].map(img => img.decode()));
    if (!opening.isConnected) return;
    const resized = () => { resizePending = true };
    window.addEventListener('resize',resized);
    setTimeout(() => {
      window.removeEventListener('resize',resized);
      if (opening.isConnected) stopOpening();
    },2500);
    root.dataset.opening = 'playing';
    start = performance.now();
    tick(start);
  }
  begin().catch(stopOpening);
})();
