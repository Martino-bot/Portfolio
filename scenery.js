// Measure the layout once per resize, never per scroll.
(() => {
  const film = document.querySelector('#featured-films');
  const scenes = [...film.querySelectorAll('.home-scene')];
  const archive = document.querySelector('#work'), about = document.querySelector('#about');
  const contact = document.querySelector('#contact');
  const field = document.createElement('div');
  field.className = 'scenery';
  field.setAttribute('aria-hidden','true');
  const names = ['opening', ...scenes.map(s=>s.dataset.project), 'index', 'forest'];
  const pieces = names.map(name=>{
    const item = document.createElement('div');
    item.className='environment';
    item.dataset.environment=name;
    field.append(item);
    return item;
  });
  document.body.prepend(field);
  // Keep the full-size room textures out of the initial download.
  const artwork = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      artwork.unobserve(target);
      if (target.dataset.environment) target.classList.add('env-' + target.dataset.environment);
      else target.classList.add('artwork-ready');
    }
  }, {rootMargin:'700px 0px'});
  pieces[0].classList.add('env-opening');
  for (const element of [...pieces.slice(1), ...scenes]) artwork.observe(element);
  // One common top/bottom matte. Overlap the two edges by 2px before blending.
  const road = film.querySelector('#campaign .home-scene > img');
  const strip = document.createElement('span');
  strip.className='road-strip';
  strip.setAttribute('aria-hidden','true');
  road.after(strip);
  function registerRoad() {
    if (!road.complete || !road.naturalWidth) return;
    strip.style.setProperty('--exposure','url("'+road.currentSrc+'")');
    strip.classList.add('registered');
  }
  road.addEventListener('load',registerRoad);
  registerRoad();
  const px = v=>v.toFixed(2)+'px';
  function paint() {
    const rect = node => {
      const b = node.getBoundingClientRect();
      return {y:b.top+scrollY, h:b.height, end:b.bottom+scrollY};
    };
    const limits = [rect(document.querySelector('.hero')), ...scenes.map(rect), rect(archive),rect(about)];
    const end = rect(contact).end;
    const span = Math.min(780,Math.max(300,document.documentElement.clientWidth*.36));
    const bands=limits.map((b,i)=>{
      if(!i) return {start:0,finish:0};
      if (i===1) return {start:limits[0].h*.52, finish:b.y-b.h*.14};
      const finish = i===6 ? b.y+b.h*.08 : b.y+b.h*.22;
      const previous = limits[i-1];
      const overlap = Math.min(span, (b.y-previous.y)*.65, finish-(previous.y+previous.h*.53));
      return {start:finish-overlap,finish};
    });
    field.style.height=px(end);
    pieces.forEach((s,i)=>{
      const {start,finish}=bands[i],b=limits[i];
      const bottom=i===pieces.length-1 ? end : Math.min(end,bands[i+1].finish+110);
      s.style.top=px(start);
      s.style.height=px(bottom-start);
      s.style.setProperty('--mix',px(finish-start));
      s.style.setProperty('--focus',px(b.y+b.h*.5-start));
      s.style.setProperty('--band',px(b.h));
    });
  }
  const sizing = new ResizeObserver(paint);
  for(const s of [document.querySelector('.hero'),document.querySelector('#selected'),...film.children,archive,about,contact]) sizing.observe(s);
  document.fonts.ready.then(paint);

  addEventListener('resize',paint,{passive:true});
  paint();
})();
