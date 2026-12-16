// The continuous edition moves each original and its extension as a single shot.
// Keep the road still. Schedule only visible shots and settle completely at rest.
function followExposure(scene) {
  if (scene.dataset.project === 'coenenvideo') return;
  let x=0, y=0, pointerX=0, pointerY=0, travel=0;
  let last=0, frame=0, visible=false, dirty=true;
  const allowed = () => visible && !document.hidden && !dialog.open && !reduceMotion;
  function refresh() {
    dirty=true;
    if (frame || !allowed()) return;
    last=performance.now()-16;
    frame=requestAnimationFrame(draw);
  }
  function draw(now) {
    frame=0;
    if (!allowed()) return;
    if (dirty) {
      const row=scene.getBoundingClientRect();
      travel=Math.min(.55,Math.max(-.55,((innerHeight-row.top)/(innerHeight+row.height)-.5)*1.1));
      dirty=false;
    }
    const ease=1-Math.exp(-Math.max(0,Math.min(64,now-last))*.00384);
    last=now;
    const targetY=travel+pointerY;
    x+=(pointerX-x)*ease;
    y+=(targetY-y)*ease;
    if (Math.abs(pointerX-x)+Math.abs(targetY-y)<.0002) {
      x=pointerX; y=targetY;
    } else frame=requestAnimationFrame(draw);
    scene.style.setProperty('--shot-x',x.toFixed(5));
    scene.style.setProperty('--shot-y',y.toFixed(5));
  }
  scene.addEventListener('pointermove',event=>{
    if(event.pointerType!=='mouse'||!allowed())return;
    const b=scene.getBoundingClientRect();
    pointerX=((event.clientX-b.left)/b.width-.5)*.42;
    pointerY=(.5-(event.clientY-b.top)/b.height)*.32;
    refresh();
  },{passive:true});
  const resetPointer=()=>{pointerX=pointerY=0;refresh()};
  scene.addEventListener('pointerleave',resetPointer);
  new IntersectionObserver(([entry])=>{
    visible=entry.isIntersecting;
    if(visible) refresh();
    else { cancelAnimationFrame(frame);frame=0;pointerX=pointerY=0 }
  },{rootMargin:'60px 0px'}).observe(scene);
  window.addEventListener('scroll',refresh,{passive:true});
  window.addEventListener('resize',refresh,{passive:true});
  document.addEventListener('visibilitychange',refresh);
  dialog.addEventListener('close',resetPointer);
  reduced.addEventListener('change',()=>{
    if(reduceMotion) {
      cancelAnimationFrame(frame);frame=0;x=y=pointerX=pointerY=0;
      scene.style.removeProperty('--shot-x');scene.style.removeProperty('--shot-y');
    } else refresh();
  });
}

const find = id => projects.find(project => project.id === id);
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
// Read the preference once per change, outside animation frames.
let reduceMotion = reduced.matches;
reduced.addEventListener('change', event => { reduceMotion = event.matches; });
const order = ['coenenvideo', 'audi', 'aston', 'ford', 'red-tape', 'bomma', 'le-mecene', 'vermeer', 'center-parcs', 'chargelink', 'knob', 'uav', 'charleroi', 'fighting-stereotypes'];
const archive = [...order.map(find), ...projects.filter(p => !order.includes(p.id))];
const firstInAll = ['vermeer', 'bomma', 'red-tape', 'le-mecene', 'coenenvideo'];
const allWork = [...firstInAll.map(find), ...archive.filter(p => !firstInAll.includes(p.id))];
const thumbnail = (id, width) => `media/optimized/${id}-${width}.webp`;
const truck = document.querySelector('#production .home-scene > img');
const sceneSources = id => id === 'red-tape' ? truck.srcset :
  [1024,1280,1920,2560,3840].map(width => `${width === 1024 ? thumbnail(id,width) : `media/uhd/${id}-${width}.webp`} ${width}w`).join(', ');
const dialog = document.querySelector('dialog');
const article = dialog.querySelector('article');
const forward = document.querySelector('#forward');
const list = document.querySelector('#list');
const preview = document.querySelector('#preview');
const phoneArchive = matchMedia('(max-width:650px)');
const workCount = document.querySelector('.work-count');
const clips = document.querySelectorAll('.cut video');
const highlights=[...firstInAll,'center-parcs','chargelink'].map(find);
let category = 'Highlights';
let selected = archive;
let previewId;
let returnPoint;
let opener;
let active;

function enableLocalFilms(base) {
  document.querySelectorAll('[data-film]').forEach(link => {
    link.href = `${base}/${link.dataset.film}.mp4`;
    link.dataset.playFilm = link.dataset.film;
    link.removeAttribute('target');
    link.hidden = false;
  });
  document.dispatchEvent(new Event('localfilmsready'));
}
if (location.protocol === 'file:') enableLocalFilms('../.work/films');
else if (['localhost','127.0.0.1'].includes(location.hostname)) {
  fetch('/__films/bomma.mp4',{method:'HEAD'}).then(response => {
    if (response.ok && response.headers.get('content-type')?.startsWith('video/mp4')) enableLocalFilms('/__films');
  }).catch(() => {});
}

const hero = document.querySelector('.hero');
const atmosphere = document.querySelector('.hero-atmosphere');
let heroVisible = true, heroFrame, heroTime = 0, heroPrevious = 0;
let pointerX = 0, pointerY = 0, heroX = 0, heroY = 0;

async function loadBackground() {
  const host = atmosphere;
  if (reduceMotion || host.dataset.layerLoad) return;
  host.dataset.layerLoad = 'pending';
  try {
    const layers = await Promise.all(['back','front'].map(async name => {
      const layer = document.createElement('span');
      layer.className = 'layer-' + name;
      layer.setAttribute('aria-hidden','true');
      const image = new Image();
      image.alt = '';
      image.fetchPriority = 'low';
      image.draggable = false;
      const src = `media/layers/helmet-${name}.webp`;
      image.sizes = '(max-width:760px) 183vw, 94vw';
      image.srcset = `media/optimized/helmet-${name}-880.webp 880w, ` + [1280,1920,2560,3840].map(width => `media/uhd/helmet-${name}-${width}.webp ${width}w`).join(', ');
      image.src = src;
      await image.decode();
      image.width = image.naturalWidth;
      image.height = image.naturalHeight;
      layer.append(image);
      return layer;
    }));
    host.append(...layers);
    host.dataset.layerLoad = 'ready';
    requestAnimationFrame(() => {
      host.classList.add('layered');
      resumeHero();
    });
  } catch {
    // Keep the original frame if a paired asset is unavailable.
    host.dataset.layerLoad = 'failed';
  }
}
loadBackground();
function moveHero(now) {
  if (reduceMotion || !heroVisible || document.hidden || dialog.open) return;
  heroFrame = requestAnimationFrame(moveHero);
  const delta = Math.min(50,Math.max(0,now-heroPrevious));
  const ease = 1-Math.exp(-delta*.00316);
  heroTime += delta*.001;
  heroPrevious = now;
  heroX += (pointerX-heroX)*ease;
  heroY += (pointerY-heroY)*ease;
  const scroll = Math.min(1,window.scrollY/hero.offsetHeight);
  atmosphere.style.setProperty('--mx',(heroX+.3*Math.sin(heroTime*.55)).toFixed(3));
  atmosphere.style.setProperty('--my',(heroY+.18*Math.sin(heroTime*.4)).toFixed(3));
  atmosphere.style.setProperty('--scroll',scroll.toFixed(4));
}
function resumeHero() {
  cancelAnimationFrame(heroFrame);
  if (atmosphere.dataset.layerLoad !== 'ready') return;
  heroPrevious=performance.now();
  heroFrame=requestAnimationFrame(moveHero);
}
new IntersectionObserver(([entry]) => { heroVisible=entry.isIntersecting; resumeHero() }).observe(hero);
document.addEventListener('visibilitychange',resumeHero);
dialog.addEventListener('close',resumeHero);
reduced.addEventListener('change', () => {
  if (reduceMotion) {
    atmosphere.style.removeProperty('--mx');
    atmosphere.style.removeProperty('--my');
    atmosphere.style.removeProperty('--scroll');
  } else loadBackground();
  resumeHero();
});
hero.onpointermove = event => {
  if (reduceMotion || event.pointerType !== 'mouse') return;
  const box = hero.getBoundingClientRect();
  pointerX = (event.clientX/innerWidth-.5)*2;
  pointerY = ((event.clientY-box.top)/box.height-.5)*2;
};
hero.onpointerleave = () => { pointerX=0; pointerY=0 };

// Composite the two halves on the GPU. Keep the 2D path for unsupported devices.
function pearlRenderer(width,height) {
  const canvas = Object.assign(document.createElement('canvas'), {width,height});
  const gl = canvas.getContext('webgl2',{antialias:false,depth:false,preserveDrawingBuffer:true});
  if (!gl) return null;
  const program = gl.createProgram();
  function attach(type,code) {
    const shader = gl.createShader(type);
    gl.shaderSource(shader,code);
    gl.compileShader(shader);
    gl.attachShader(program,shader);
    gl.deleteShader(shader);
  }
  attach(gl.VERTEX_SHADER, `#version 300 es
    out vec2 uv;
    void main() {
      vec2 p = vec2((gl_VertexID << 1) & 2, gl_VertexID & 2);
      uv = vec2(p.x * .5, 1. - p.y);
      gl_Position = vec4(p * 2. - 1., 0., 1.);
    }`);
  attach(gl.FRAGMENT_SHADER, `#version 300 es
    precision highp float;
    uniform sampler2D film;
    in vec2 uv;
    out vec4 pixel;
    void main() {
      vec3 rgb = texture(film,uv).rgb;
      float matte = texture(film,uv + vec2(.5,0.)).r;
      // Correct decoders that expose studio-range values, including the clear corner.
      if (texelFetch(film,ivec2(960,0),0).r > .04) {
        matte = clamp((matte * 255. - 16.) / 219.,0.,1.);
        rgb = clamp((rgb * 255. - 16.) / 219.,0.,1.);
      }
      pixel = vec4(rgb * matte,matte);
    }`);
  gl.linkProgram(program);
  const dispose = () => gl.getExtension('WEBGL_lose_context')?.loseContext();
  if (!gl.getProgramParameter(program,gl.LINK_STATUS)) { dispose(); return null; }
  gl.useProgram(program);
  gl.bindTexture(gl.TEXTURE_2D,gl.createTexture());
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);
  gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);
  return {canvas, dispose, draw(video) {
    if (gl.isContextLost()) return false;
    gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,video);
    gl.drawArrays(gl.TRIANGLES,0,3);
    return true;
  }};
}

// The two halves of one silent video keep the portrait and its matte in sync.
// Leave the existing photograph in place until the first frame is ready.
function revealPearl(scene) {
  if (reduceMotion || navigator.connection?.saveData || location.protocol === 'file:' ||
      document.documentElement.dataset.background !== 'cinematic') return;
  const video = window.pearlPreload || document.createElement('video');
  if (!video.canPlayType('video/mp4')) return;
  video.muted = video.playsInline = true;
  video.preload = 'auto';
  // WebKit needs a laid-out decoder at the encoded size for canvas sampling.
  video.className = 'pearl-source';
  video.setAttribute('aria-hidden','true');
  const playButton = scene.querySelector('.motion');
  const layer = document.createElement('span');
  layer.className = 'pearl-portrait';
  layer.setAttribute('aria-hidden','true');
  const canvas = document.createElement('canvas');
  const ctx = canvas.getContext('2d');
  const buffer = document.createElement('canvas');
  const source = buffer.getContext('2d',{willReadFrequently:true});
  if (!ctx || !source) return;
  // The full 960 × 1080 colour and alpha planes are identical on every screen.
  canvas.width = 960;
  canvas.height = 1080;
  buffer.width = canvas.width * 2;
  buffer.height = canvas.height;
  layer.append(canvas);
  // Match the opening frame while the video buffers, especially in the phone crop.
  const poster = new Image();
  poster.onload = () => {
    if (layer.isConnected || video.error) return;
    ctx.drawImage(poster,0,0,canvas.width,canvas.height);
    scene.append(layer);
  };
  poster.fetchPriority = 'high';
  poster.src = 'media/features/vermeer-opening.webp';
  const hold = new Image(), fabric = new Image();
  fabric.className = 'pearl-fabric';
  fabric.alt = '';
  video.addEventListener('playing', () => {
    hold.src = 'media/features/vermeer-hold.webp';
    fabric.src = 'media/features/vermeer-fabric.webp';
  }, {once:true});
  scene.append(video);
  let visible = false, finished = false, renderer;
  function showFrame(frame) {
    if (!layer.isConnected) scene.append(layer);
    if (!frame.isConnected) layer.querySelector('canvas').replaceWith(frame);
    if (!video.ended) video.requestVideoFrameCallback?.(paint);
  }
  function paint() {
    if (finished) return;
    if (renderer === undefined) renderer = pearlRenderer(canvas.width,canvas.height);
    if (renderer && renderer.draw(video)) {
      showFrame(renderer.canvas);
      return;
    }
    const {width:w, height:h} = canvas;
    // Sample both planes in one readback, then only present the colour half.
    source.drawImage(video,0,0,2*w,h);
    const frame = source.getImageData(0,0,2*w,h);
    const pixels = frame.data;
    // The top corner is always clear. Some decoders return studio-range levels.
    const stride = 4*w;
    const black = pixels[stride] === 16 ? 16 : 0;
    const gain = black ? 255 / 219 : 1;
    for (let row=0; row<pixels.length; row+=2*stride) {
      for (let i=row; i<row+stride; i+=4) pixels[i+3] = (pixels[i+stride]-black)*gain;
    }
    ctx.putImageData(frame,0,0,0,0,w,h);
    showFrame(canvas);
  }
  // Wait for a safe lead on a cold connection. If the browser limits preloading,
  // let play() start the transfer and handle any autoplay restriction normally.
  let ready = false;
  function checkBuffer() {
    if (ready || !video.duration) return;
    // Some WebKit decoders report enough data but expose no time ranges.
    if (!video.buffered.length && video.readyState < video.HAVE_ENOUGH_DATA) return;
    const buffered = video.buffered.length ? video.buffered.end(0) : video.duration;
    if (buffered < video.duration - .08 && video.networkState === video.NETWORK_LOADING) {
      const elapsed = (performance.now() - requested) / 1000;
      if (buffered < .6 || buffered / elapsed * (video.duration - .65) < video.duration - buffered) return;
    }
    ready = true;
    sync();
  }
  video.addEventListener('progress',checkBuffer);
  video.addEventListener('canplaythrough',checkBuffer);
  video.addEventListener('suspend', () => { if (!ready) sync(); });
  playButton.onclick = () => { ready = true; sync(); };
  function sync() {
    playButton.hidden = true;
    if (finished || video.ended || video.error) return;
    if (visible && !document.hidden && !dialog.open && !reduceMotion &&
        document.documentElement.dataset.reelPlaying !== 'true') {
      if (!ready && video.networkState === video.NETWORK_LOADING) return;
      ready = true;
      video.play().catch(error => {
        if (error.name === 'NotAllowedError' && visible && video.paused && !reduceMotion && !video.error) {
          playButton.hidden = false;
        }
      });
    } else video.pause();
  }
  // Hold the original last pose. Only the garment beneath it changes in the light.
  video.onended = () => {
    if (video.readyState >= 2) paint();
    finished = true;
    const pose = hold.decode().then(() => {
      ctx.clearRect(0,0,canvas.width,canvas.height);
      ctx.drawImage(hold,0,0);
      if (renderer?.canvas.isConnected) renderer.canvas.replaceWith(canvas);
      renderer?.dispose();
      renderer = null;
    }).catch(() => {}); // The last video frame is already in place.
    Promise.all([pose,fabric.decode()]).then(() => layer.prepend(fabric)).catch(() => {});
  };
  if (video.requestVideoFrameCallback) {
    video.addEventListener('playing',paint,{once:true});
  } else {
    // Before playback, older WebKit can return an empty frame. Keep the poster until playing.
    let tick, last = -1;
    function sample() {
      const frame = Math.floor(video.currentTime * 25);
      if (frame !== last && video.readyState >= 2) {
        paint();
        last = frame;
      }
      if (!video.paused) tick = requestAnimationFrame(sample);
    }
    video.onplaying = () => { cancelAnimationFrame(tick); sample(); };
    video.onpause = () => cancelAnimationFrame(tick);
  }
  video.onerror = () => { playButton.hidden = true; video.remove(); layer.remove(); };
  new IntersectionObserver(([entry]) => {
    visible = entry.intersectionRatio >= .1;
    sync();
  },{threshold:.1}).observe(scene);
  reduced.addEventListener('change',sync);
  document.addEventListener('visibilitychange',sync);
  document.addEventListener('reelplaybackchange',sync);
  new MutationObserver(sync).observe(dialog,{attributes:true,attributeFilter:['open']});
  const requested = video.src ? 0 : performance.now();
  if (!video.src || video.error) video.src = pearlClip;
  checkBuffer();
}

// Buffer this one-shot portrait while the visitor approaches the preceding films.
const pearlScene = document.querySelector('#vermeer-motion .home-scene');
if (pearlScene) {
  const approach = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    approach.disconnect();
    revealPearl(pearlScene);
  }, {rootMargin:'0px 0px 5200px'});
  const watch = () => approach.observe(pearlScene);
  if (scrollY || location.hash === '#vermeer-motion') watch();
  else window.addEventListener('scroll', watch, {once:true, passive:true});
}

// Reserve the artwork's footprint in HTML, then load only nearby scenes.
const nearby = new IntersectionObserver(entries => {
  for (const {target, isIntersecting} of entries) {
    if (!isIntersecting) continue;
    nearby.unobserve(target);
    if (target.matches('video[data-poster]')) {
      target.poster = target.dataset.poster;
    } else if (target === preview) {
      previewReady = true;
      if (selected.length) showPreview(find(previewId) || selected[0]);
    } else {
      followExposure(target);
    }
  }
}, {rootMargin:'380px 0px'});
document.querySelectorAll('#featured-films .home-scene, #featured-films video[data-poster]').forEach(scene => nearby.observe(scene));
nearby.observe(preview);

// Keep the opening free of video transfers. Give the three concurrent clips
// a head start once the visitor scrolls toward them.
function bufferPreviews() {
  const approaching = new IntersectionObserver(entries => {
    for (const {target, isIntersecting} of entries) {
      if (!isIntersecting) continue;
      approaching.unobserve(target);
      if (!reduceMotion && !navigator.connection?.saveData && !dialog.open &&
          document.documentElement.dataset.reelPlaying !== 'true') target.preload = 'auto';
    }
  }, {rootMargin:'0px 0px 860px'});
  clips.forEach(clip => approaching.observe(clip));
}
if (scrollY > 0) bufferPreviews();
else window.addEventListener('scroll', bufferPreviews, {once:true, passive:true});
// One persistent camera for the flat truck photograph, shared across selections.
followExposure(preview);

// Keep the current image visible while the next selection decodes.
let previewReady = false, previewTimer, previewFadeTimer, previewFading = false, shown, previewRevision = 0;
const views = [createProjectScene(), createProjectScene()];
const previewScenes = [null, null];
let currentView = 0;
function showPreview(item) {
  if (!item) return;
  if (previewId !== item.id) disarmPreview();
  previewId = item.id;
  if (preview.dataset.selection !== item.id) preview.dataset.selection = item.id;
  workCount.textContent = [selected.indexOf(item)+1,selected.length].map(n => String(n).padStart(2,'0')).join(' / ');
  for (const row of list.querySelectorAll('.row')) row.classList.toggle('previewing',row.dataset.project === item.id);
  // Keep both occupied slots until the outgoing scene has finished fading.
  // Subsequent requests replace only the desired selection, not either layer.
  if (previewFading) return;
  const revision = ++previewRevision;
  clearTimeout(previewTimer);
  const incoming = 1-currentView;
  views[incoming].stop();
  previewScenes[incoming]?.remove();
  previewScenes[incoming] = null;
  if (!previewReady) return;
  if (shown?.dataset.project === item.id) return;
  previewTimer = setTimeout(async () => {
    const view = views[incoming];
    const scene = document.createElement('span');
    scene.className = 'home-scene';
    scene.dataset.project = item.id;
    scene.setAttribute('aria-hidden','true');
    const image = new Image();
    image.alt = '';
    image.sizes = item.id === 'red-tape' ? '(max-width:650px) max(198vw, 191vh), max(191vw, 333vh)' :
      '(max-width:650px) max(100vw, 100vh), max(100vw, 178vh)';
    image.srcset = sceneSources(item.id);
    image.src = thumbnail(item.id,1024);
    scene.append(image);
    previewScenes[incoming] = scene;
    preview.append(scene);
    await Promise.all([image.decode().catch(() => {}),item.id === 'red-tape' ? null : view.mount(scene,image,item.id)]);
    if (revision !== previewRevision || !scene.isConnected) { scene.remove(); return }
    const previous = shown;
    const outgoing = currentView;
    shown = scene;
    currentView = incoming;
    preview.setAttribute('aria-label','Open ' + item.title);
    preview.prepend(scene);
    // The next frame is fully opaque beneath the outgoing frame at all times.
    scene.classList.add('current');
    if (previous) {
      previewFading = true;
      previous.getBoundingClientRect();
      previous.classList.remove('current');
      previous.classList.add('departing');
      const finish = () => {
        if (previewScenes[outgoing] !== previous || currentView === outgoing) return;
        views[outgoing].stop();
        previous.remove();
        previewScenes[outgoing] = null;
        previewFading = false;
        if (previewId !== shown.dataset.project) showPreview(find(previewId));
      };
      if (reduceMotion) finish();
      else previewFadeTimer = setTimeout(finish,phoneArchive.matches ? 210 : 460);
    } else preview.querySelector(':scope > img')?.remove();
  }, shown ? 65 : 0);
}
reduced.addEventListener('change', () => {
  if (!previewReady || !selected.length) return;
  ++previewRevision;
  clearTimeout(previewTimer);
  clearTimeout(previewFadeTimer);
  previewFading = false;
  views.forEach(view => view.stop());
  previewScenes.fill(null);
  preview.replaceChildren();
  shown = null;
  showPreview(find(previewId) || selected[0]);
});

for (const group of document.querySelectorAll('.cut')) {
  const videos = [...group.querySelectorAll('video')];
  const button = group.querySelector('.motion');
  if (!videos.length || !button) continue;
  let paused = false;
  const allowAutoplay = () => !reduceMotion && !navigator.connection?.saveData;
  let motionAllowed = allowAutoplay();
  let visible = false;
  let generation = 0;
  const canPlay = () => visible && !paused && motionAllowed && !document.hidden && !dialog.open && document.documentElement.dataset.reelPlaying !== 'true';
  const label = () => {
    const playing = videos.every(video => !video.paused);
    button.setAttribute('aria-label', (playing ? 'Pause' : 'Play') + (videos.length > 1 ? ' previews' : ' preview'));
    button.classList.toggle('is-playing', playing);
    button.hidden = (playing && !button.matches(':focus-visible')) || !visible;
  };
  function updatePlayback() {
    const current = ++generation;
    if (canPlay()) {
      // A stalled or blocked clip should not stop the other previews.
      for (const video of videos) {
        video.play().catch(() => { if (current === generation) label(); });
      }
    } else videos.forEach(video => video.pause());
    label();
  }
  videos.forEach(video => {
    video.onplay = () => {
      if (!canPlay()) video.pause();
      label();
    };
    video.onpause = label;
    video.onerror = label;
  });
  button.onclick = () => {
    paused = videos.every(video => !video.paused);
    motionAllowed = true;
    updatePlayback();
  };
  button.onblur = label;
  reduced.addEventListener('change', () => {
    motionAllowed = allowAutoplay();
    updatePlayback();
  });
  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    updatePlayback();
  }).observe(group);
  // A paused preview may keep downloading its whole file. Free that bandwidth
  // for the turn, then restore its original source and time on the way back.
  if (pearlScene && allowAutoplay) {
    const suspended = new Map();
    new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        if (!suspended.size) return;
        for (const [clip, {src,time}] of suspended) {
          clip.preload = 'auto';
          clip.src = src;
          if (time) clip.currentTime = time;
        }
        suspended.clear();
        if (canPlay()) updatePlayback();
      } else if (entry.boundingClientRect.bottom < 0 && pearlScene.querySelector('.pearl-source')?.networkState === HTMLMediaElement.NETWORK_LOADING) {
        for (const clip of videos) {
          if (!clip.paused || clip.networkState !== HTMLMediaElement.NETWORK_LOADING || !clip.src) continue;
          suspended.set(clip, {src:clip.src,time:clip.currentTime});
          clip.removeAttribute('src');
          clip.load();
        }
      }
    }, {rootMargin:'320px 0px 0px'}).observe(group);
  }
  document.addEventListener('visibilitychange',updatePlayback);
  document.addEventListener('reelplaybackchange',updatePlayback);
  new MutationObserver(updatePlayback).observe(dialog, {attributes:true, attributeFilter:['open']});
}

// Reveal each production fact when it enters the viewport. The list is visible without JavaScript.
const productionList = document.querySelector('#production .production-facts');
const factObserver = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (entry.intersectionRatio < .2) continue;
    entry.target.classList.add('fact-reveal');
    entry.target.classList.remove('fact-pending');
    factObserver.unobserve(entry.target);
  }
}, {threshold:.2}) : null;
function revealFacts(list) {
  if (!factObserver || reduceMotion || !list) return;
  [...list.children].forEach((fact, index) => {
    fact.classList.add('fact-pending');
    fact.style.setProperty('--delay',`${index * 115}ms`);
    factObserver.observe(fact);
  });
}
function clearProjectMedia() {
  window.stopExposure?.();
  projectScene.stop();
  article.querySelectorAll('.production-facts li').forEach(li => factObserver?.unobserve(li));
  article.replaceChildren();
}
revealFacts(productionList);
reduced.addEventListener('change', () => {
  if (!reduceMotion) return;
  factObserver?.disconnect();
  document.querySelectorAll('.fact-pending').forEach(fact => fact.classList.remove('fact-pending'));
});

const countedResults = new WeakSet();
function setCount(counter, value) {
  const target = counter.firstElementChild || counter;
  target.textContent = counter.dataset.grouped ? String(value).replace(/\B(?=(\d{3})+(?!\d))/g,' ') : value;
}
function finishResults(group) {
  countedResults.add(group);
  group.classList.add('running');
  group.querySelectorAll('[data-count]').forEach(counter => setCount(counter,+counter.dataset.count));
}
function animateResults(group) {
  const counters = group.querySelectorAll('[data-count]');
  group.classList.add('running');
  const duration = 2800, stagger = 180;
  const start = performance.now();
  let nextTick = 0;
  function count(now) {
    if (countedResults.has(group)) return;
    if (reduceMotion) { finishResults(group); return }
    // One shared tick for all the changing digits. Slow down with the count.
    const progress = (now - start) / (duration + 2 * stagger);
    if (now >= nextTick && progress < 1) {
      group.dispatchEvent(new Event('countertick',{bubbles:true}));
      nextTick = now + 65 + 135 * progress ** 3;
    }
    counters.forEach((counter,i) => {
      const t = Math.min(1, Math.max(0, (now - start - i * stagger) / duration));
      const value = Math.round(+counter.dataset.count * (1 - (1-t)**1.5));
      setCount(counter,value);
    });
    if (now - start < duration + (counters.length - 1) * stagger) requestAnimationFrame(count);
    else countedResults.add(group);
  }
  requestAnimationFrame(count);
}
const pendingResults = new Set(document.querySelectorAll('.results'));
let milestones;
function observeResults() {
  milestones?.disconnect();
  if (!pendingResults.size) return;
  // Use viewport height here. Percentage root margins depend on viewport width.
  milestones = new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
      if (observer !== milestones || entry.intersectionRatio < .5 || !pendingResults.delete(entry.target)) continue;
      observer.unobserve(entry.target);
      if (!countedResults.has(entry.target)) animateResults(entry.target);
    }
  }, {rootMargin:'0px 0px -' + Math.round(innerHeight * .22) + 'px 0px', threshold:.5});
  for (const group of pendingResults) milestones.observe(group);
}
for (const group of pendingResults) {
  if (reduceMotion) {
    finishResults(group);
    pendingResults.delete(group);
  } else group.querySelectorAll('[data-count]').forEach(counter => setCount(counter,0));
}
observeResults();
window.addEventListener('resize',observeResults);
reduced.addEventListener('change', () => {
  if (!reduceMotion) return;
  milestones?.disconnect();
  pendingResults.clear();
  document.querySelectorAll('.results').forEach(finishResults);
});
let archiveFrame, armedRow, archivePointerX, archivePointerY;
// WebKit can label the click following a touch as a mouse click.
let archivePointer;
document.querySelector('.archive').addEventListener('pointerdown', event => {
  archivePointer = event.pointerType;
}, {passive:true});
function disarmPreview() {
  if (!armedRow) return;
  armedRow.classList.remove('armed');
  armedRow.removeAttribute('aria-label');
  armedRow = null;
}
function chooseProject(event, row) {
  const id = row.dataset.project;
  const pointer = archivePointer || event.pointerType;
  archivePointer = null;
  const touch = event.detail > 0 && (pointer === 'touch' ||
    (!pointer && matchMedia('(pointer:coarse)').matches));
  if (touch && armedRow !== row) {
    disarmPreview();
    const item = find(id);
    if (previewId !== id) showPreview(item);
    armedRow = row;
    row.classList.add('armed');
    row.setAttribute('aria-label','Open ' + item.title);
    return;
  }
  disarmPreview();
  openProject(id, selected.map(p => p.id));
}
preview.onclick = event => { const row=list.querySelector('.previewing'); if(row) chooseProject(event,row) };
// Scrolling can move a row under a parked mouse and generate a pointerenter.
// Only a change of pointer position counts as choosing a different preview.
window.addEventListener('pointermove', e => {
  if (e.pointerType !== 'mouse' && e.pointerType !== 'pen') return;
  if (e.clientX === archivePointerX && e.clientY === archivePointerY) return;
  archivePointerX = e.clientX;
  archivePointerY = e.clientY;
  const row = e.target.closest('#list .row');
  if (!row || dialog.open) return;
  if (previewId !== row.dataset.project) showPreview(find(row.dataset.project));
}, {passive:true});
function followArchiveScroll() {
  cancelAnimationFrame(archiveFrame);
  archiveFrame = requestAnimationFrame(() => {
    if (!selected.length || dialog.open) return;
    const bounds = list.getBoundingClientRect();
    const stage = preview.getBoundingClientRect();
    if (bounds.top > innerHeight || bounds.bottom < 0 || stage.bottom < 0 || stage.top > innerHeight) return;
    const first = list.querySelector('.row').getBoundingClientRect();
    const archiveTop = document.querySelector('.archive').getBoundingClientRect().top;
    // At the Work anchor the first row starts the sequence, even on a tall screen.
    const target = phoneArchive.matches ? Math.max(230,stage.height*.44)+first.height/2 : Math.min(innerHeight*.58, first.top-archiveTop+first.height/2);
    list.style.setProperty('--archive-line',`${target}px`);
    if (phoneArchive.matches) {
      // Fade outgoing names before they reach the subject. Keep native page scrolling.
      list.style.setProperty('--cut',`${stage.top+target-bounds.top-first.height}px`);
    }
  });
}
window.addEventListener('scroll',followArchiveScroll,{passive:true});
window.addEventListener('resize',followArchiveScroll,{passive:true});
function renderList() {
  disarmPreview();
  selected = category === 'Highlights' ? highlights : category === 'All' ? allWork : archive.filter(p => p.category === category);
  list.closest('.archive').dataset.filter=category;
  list.replaceChildren();
  preview.hidden = !selected.length;
  if (!selected.length) {
    ++previewRevision;
    clearTimeout(previewTimer);
    clearTimeout(previewFadeTimer);
    previewFading = false;
    views.forEach(view => view.stop());
    previewScenes.fill(null);
    preview.replaceChildren();
    shown = null;
    list.innerHTML = '<p>No projects in this selection.</p><button><u>Show all work</u></button>';
    list.querySelector('button').onclick = () => document.querySelector('.filters button').click();
    return;
  }
  for (const item of selected) {
    const row = document.createElement('button');
    row.className = 'row';
    row.innerHTML = '<span class="row-title"></span><svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7"><path d="M4 20 20 4M5 4h15v15"/></svg>';
    row.dataset.project = item.id;
    row.querySelector('span').textContent = item.title;
    row.onfocus = () => {
      if (phoneArchive.matches && row.matches(':focus-visible')) {
        const box = row.getBoundingClientRect();
        const line = Math.max(230,preview.clientHeight*.44)+box.height/2;
        if (box.top < line-box.height || box.bottom > innerHeight) {
          window.scrollBy({top:box.top+box.height/2-line,behavior:'instant'});
        }
      }
      if (previewId !== item.id) showPreview(item);
    };
    row.onclick = event => chooseProject(event,row);
    list.append(row);
  }
  showPreview(selected[0]);
}
for (const button of document.querySelectorAll('.filters button')) {
  button.onclick = () => {
    // Release the incoming fragment so WebKit cannot snap to it again after a layout change.
    if (phoneArchive.matches && location.hash==='#work') history.replaceState(history.state,'',location.pathname+location.search);
    category = button.textContent;
    for (const b of button.parentElement.children) b.setAttribute('aria-pressed', b === button);
    renderList();
    if (phoneArchive.matches) {
      document.querySelector('#work').scrollIntoView({behavior:'instant'});
      followArchiveScroll();
    }
  };
}
renderList();

function add(tag, text, attrs = {}) {
  const el = document.createElement(tag);
  if (text) el.textContent = text;
  Object.assign(el, attrs);
  article.append(el);
  return el;
}
const carEdits = ['audi', 'aston', 'ford'];
function addEdits(ids) {
  const grid = add('div', '', {className:'edits'});
  for (const id of ids) {
    const film = find(id);
    const figure = document.createElement('figure');
    const video = document.createElement('video');
    Object.assign(video,{src:'media/edits/' + id + '.mp4',poster:'media/edits/' + id + '.webp',controls:true,playsInline:true,preload:'none',width:630,height:1120});
    video.setAttribute('aria-label',film.title + ', full social edit');
    video.onplay = () => {
      for (const other of grid.querySelectorAll('video')) if (other !== video) other.pause();
    };
    const caption = document.createElement('figcaption');
    caption.textContent = film.title;
    figure.append(video,caption);
    grid.append(figure);
  }
}
// Match the camera layer to the position and scale in Martijn's Premiere cut.
function addStudioComparison() {
  const section = add('section', '', {className:'news-process'});
  section.setAttribute('aria-label','How I made the studio');
  section.innerHTML = `
    <figure>
      <div class="studio-wipe">
        <img src="media/features/journaal-program.webp" alt="The finished student bulletin with the presenter, live report, graphics and reflection in the desk" width="1024" height="576">
        <div class="studio-raw">
          <div class="studio-footage"><img src="media/features/journaal-camera.webp" alt="The same presenter resting her hands on a green table in front of a green screen" width="1920" height="1080"></div>
        </div>
        <span class="wipe-line" aria-hidden="true"><svg width="44" height="44" viewBox="0 0 44 44" fill="none" stroke="currentColor" stroke-width="1.8"><path d="m17 16-6 6 6 6M27 16l6 6-6 6"/></svg></span>
        <input type="range" min="0" max="100" value="51" aria-label="Reveal the finished studio" aria-describedby="studio-note">
      </div>
      <figcaption class="wipe-keys"><button type="button" data-position="100">Final frame</button><button type="button" data-position="0">Green screen</button></figcaption>
    </figure>
    <p id="studio-note">Drag across the frame to see what we shot. For the reflection in the desk, I flipped a second copy of the presenter’s footage.</p>
    <figure class="news-graphics">
      <img src="media/features/journaal-graphics.webp" loading="lazy" width="1920" height="1080" alt="My Photoshop file showing the name captions, programme titles, Live badge and closing credits over the skyline">
      <figcaption>My graphics in Photoshop. I built the names, headlines and live badge to match VRT’s evening news.</figcaption>
    </figure>`;
  const frame = section.querySelector('.studio-wipe');
  const range = frame.querySelector('input');
  const buttons = section.querySelectorAll('button');
  function reveal() {
    frame.style.setProperty('--split',range.value + '%');
    frame.classList.toggle('at-edge',range.value==='0'||range.value==='100');
    range.setAttribute('aria-valuetext',range.value + '% finished studio');
    for (const button of buttons) button.setAttribute('aria-pressed',String(button.dataset.position===range.value));
  }
  range.addEventListener('input',reveal);
  for (const button of buttons) button.onclick=()=>{ range.value=button.dataset.position; reveal() };
  reveal();
}
function addVideos(item) {
  const player = add('iframe','',{title:item.title, allowFullscreen:true, allow:'encrypted-media; picture-in-picture; fullscreen',referrerPolicy:'strict-origin-when-cross-origin'});
  const links = add('div', '', {className:'media-links'});
  const external = document.createElement('a');
  external.textContent = 'Watch on YouTube';
  external.target = '_blank';
  external.rel = 'noopener';
  function choose(code) {
    player.hidden = false;
    player.src = 'https://www.youtube-nocookie.com/embed/' + code;
    external.href = 'https://youtu.be/' + code;
    [...links.querySelectorAll('button')].forEach((b, i) => b.setAttribute('aria-pressed',item.youtube[i] === code));
  }
  if (item.youtube.length > 1) item.youtube.forEach((code,i) => {
    const button = document.createElement('button');
    button.textContent = 'Personal edit ' + (i + 1);
    button.onclick = () => {
      article.querySelectorAll('video').forEach(clip => clip.pause());
      choose(code);
    };
    links.append(button);
  });
  links.append(external);
  if (item.youtube.length > 1) {
    player.hidden = true;
    external.href = 'https://youtu.be/' + item.youtube[0];
  } else choose(item.youtube[0]);
}
function addProcess({id, process}) {
  const section = add('section', '', {className:'build-story'});
  const figure = document.createElement('figure');
  const frame = document.createElement('div');
  const photo = new Image();
  Object.assign(photo, {src:process.image, alt:process.alt, loading:'lazy'});
  window.galleryImage?.(photo,'(max-width:700px) 100vw, 50vw');
  frame.append(photo);
  figure.append(frame, add('figcaption', process.caption));
  const copy = document.createElement('div');
  const notes = document.createElement('dl');
  for (const [label, value] of process.notes) {
    notes.append(add('dt', label), add('dd', value));
  }
  copy.append(add('h3', process.heading), add('p', process.text), notes,
    add('a', process.link, {href:'ai.html#' + id + '-parts'}));
  section.append(figure, copy);
}
function addModel(item) {
  add('p','Our first working hub went on a German production, Friesenjunkies, in December 2025. By June 2026 we were testing it on a Ketnet set. Along the way we joined VRT Seeds & Growth and Start it @KBC.');
  if (!document.createElement('canvas').getContext('webgl2')) {
    add('img', '', {src:item.image, alt:'ChargeLink hub and two battery nodes'});
    return;
  }
  if (!customElements.get('model-viewer') && !document.querySelector('#model-script')) {
    const loader = document.createElement('script');
    Object.assign(loader,{type:'module',id:'model-script',src:'https://cdn.jsdelivr.net/npm/@google/model-viewer@4.0.0/dist/model-viewer.min.js'});
    document.head.append(loader);
  }
  const model = add('model-viewer');
  model.setAttribute('src','chargelink-hub.glb');
  model.setAttribute('alt','ChargeLink battery hub, drag to rotate');
  model.setAttribute('camera-controls','');
  model.setAttribute('shadow-intensity','0.8');
  model.setAttribute('exposure','0.48');
  model.setAttribute('camera-orbit','-32deg 145deg auto');
  model.setAttribute('environment-image','neutral');
  model.setAttribute('rotation-per-second','16deg');
  model.setAttribute('poster',item.image);
  if (!reduceMotion) model.setAttribute('auto-rotate','');
  model.addEventListener('error', () => model.remove());
}
let modalRevision = 0;
const finishAnimations = element => Promise.allSettled(element.getAnimations().map(animation => animation.finished));
function localFilm(route) {
  if (!route?.endsWith('-film')) return;
  const id=route.slice(0,-5);
  if (!['bomma','vermeer','red-tape'].includes(id)) return;
  const link=document.querySelector(`a[data-play-film="${id}"]`), project=find(id);
  return link && {title:project.title,src:link.href,poster:project.image};
}
const scorePlayer = document.querySelector('#score-player');
const scoreLink = document.querySelector('#score-link');
if (scorePlayer?.showPopover && location.protocol !== 'file:') {
  scoreLink.onclick = event => {
    if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    event.preventDefault();
    if (!reelPlayer.hidden) dismissReel();
    scorePlayer.showPopover();
  };
  scorePlayer.addEventListener('beforetoggle',event => {
    const frame = scorePlayer.querySelector('iframe');
    if (event.newState === 'open') frame.src = 'https://www.youtube-nocookie.com/embed/mbm3Llu2114?playsinline=1&autoplay=1';
    else frame.removeAttribute('src');
  });
}
const reelPlayer = document.querySelector('#reel-player');
const reelVideo = reelPlayer.querySelector('video');
let reelOpener, reelReturn, reelDismissPoint;
function setReelOpen(open) {
  reelPlayer.hidden=!open;
  document.querySelectorAll('body > :is(.skip, header, main, footer, #sound-switch)').forEach(el => el.inert=open);
}
function closeReel(restoreFocus=true) {
  if (reelPlayer.hidden) return;
  const point={x:scrollX,y:scrollY};
  reelVideo.pause();
  reelPlayer.removeEventListener('fullscreenchange',onReelFullscreenChange);
  const exiting = document.fullscreenElement === reelPlayer && document.exitFullscreen().catch(() => {});
  setReelOpen(false);
  if (restoreFocus) {
    const restore = () => {
      if (!reelPlayer.hidden || dialog.open) return;
      reelOpener?.focus({preventScroll:true});
      scrollTo({left:point.x,top:point.y,behavior:'instant'});
    };
    if (exiting) exiting.then(restore);
    else requestAnimationFrame(restore);
  }
}
function openReel(fromHistory=false) {
  scorePlayer?.hidePopover?.();
  if (!reelPlayer.hidden) return;
  const switching=dialog.open;
  reelOpener=switching ? opener : (fromHistory ? reelOpener : document.activeElement);
  reelReturn=switching ? returnPoint : ((fromHistory && history.state?.portfolioProject) || {x:scrollX,y:scrollY,ids:['reel']});
  if (switching) closeProject();
  if (!fromHistory || !history.state?.portfolioProject) {
    history[fromHistory || switching ? 'replaceState' : 'pushState'](
      {...history.state,portfolioProject:{...reelReturn,ids:['reel']}},'','#reel');
  }
  active='reel';
  if (!reelVideo.hasAttribute('poster')) reelVideo.poster=reelVideo.dataset.poster;
  setReelOpen(true);
  document.querySelector('#reel-close').focus({preventScroll:true});
  // Start playback before fullscreen consumes the click's user activation.
  if (!fromHistory && navigator.userActivation.isActive) {
    reelVideo.play().catch(() => {});
    reelPlayer.addEventListener('fullscreenchange',onReelFullscreenChange);
    reelPlayer.requestFullscreen?.().catch(() => {});
  }
}
function dismissReel() {
  reelDismissPoint={x:scrollX,y:scrollY};
  closeReel();
  if (location.hash === '#reel') history.back();
}
document.querySelector('#reel-close').onclick=dismissReel;
function onReelFullscreenChange(event) {
  if (event.target === reelPlayer && !document.fullscreenElement) dismissReel();
}
reelVideo.addEventListener('pause',() => {
  delete document.documentElement.dataset.reelPlaying;
  document.dispatchEvent(new Event('reelplaybackchange'));
});
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && !reelPlayer.hidden && !dialog.open && document.fullscreenElement !== reelVideo) {
    event.preventDefault();
    dismissReel();
  }
});
document.addEventListener('play',event => {
  if (event.target === reelVideo) {
    document.documentElement.dataset.reelPlaying='true';
    document.dispatchEvent(new Event('reelplaybackchange'));
    clips.forEach(clip => clip.pause());
  }
  else if (!reelVideo.paused) {
    if ([...clips].includes(event.target)) event.target.pause();
    else if (event.target instanceof HTMLMediaElement) reelVideo.pause();
  }
},true);
function pauseProjectMedia() {
  article.querySelectorAll('video').forEach(clip => clip.pause());
  article.querySelectorAll('iframe').forEach(player => {
    // Removing the frame stops external audio without adding about:blank to
    // the joint browser history. Retain its footprint throughout the fade.
    const placeholder = document.createElement('div');
    const style = getComputedStyle(player);
    for (const property of ['display','width','height','margin','backgroundColor']) placeholder.style[property] = style[property];
    placeholder.setAttribute('aria-hidden','true');
    player.replaceWith(placeholder);
  });
}
async function openProject(id, ids, fromHistory = false) {
  if (id === 'reel') { openReel(fromHistory); return }
  const item = find(id);
  const film = localFilm(id);
  if (!item && !film) return;
  const replacingReel = !reelPlayer.hidden;
  if (replacingReel) {
    returnPoint=fromHistory ? (history.state?.portfolioProject || reelReturn) : {x:scrollX,y:scrollY,ids};
    opener=fromHistory ? reelOpener : document.activeElement;
    closeReel(false);
  }
  const revision = ++modalRevision;
  const switching = dialog.open;
  if (!switching) dialog.classList.add('opening');
  if (!dialog.open && !replacingReel) {
    if (!fromHistory) opener = document.activeElement;
    returnPoint = (fromHistory && history.state?.portfolioProject) || {
      x:scrollX, y:scrollY, ids
    };
  }
  if (!fromHistory || !history.state?.portfolioProject) {
    const state = {...history.state, portfolioProject:{...returnPoint, ids}};
    history[fromHistory || dialog.open || replacingReel ? 'replaceState' : 'pushState'](state, '', '#' + id);
  }
  active = id;
  cancelAnimationFrame(heroFrame);
  clips.forEach(clip => clip.pause());
  pauseProjectMedia();
  if (switching) {
    dialog.classList.add('changing');
    await finishAnimations(article);
    if (revision !== modalRevision || !dialog.open) return;
  }
  dialog.classList.add('loading');
  dialog.classList.remove('changing');
  clearProjectMedia();
  dialog.classList.toggle('project-page',Boolean(item));
  const ready = [];
  let reel;
  if (!item) {
    add('h2',film.title,{id:'detail-title'});
    reel = add('video', '', {src:film.src, controls:true, playsInline:true, poster:film.poster,preload:'none'});
    reel.setAttribute('aria-label',film.title);
  } else {
    const scene = add('div','',{className:'scene'});
    scene.dataset.project = id;
    const still = new Image();
    still.sizes = id === 'red-tape' ? 'max(128vw, 250vh)' : '100vw';
    still.srcset = sceneSources(item.id);
    still.src = item.image;
    still.alt = '';
    still.dataset.pending = 'true';
    const title = document.createElement('h2');
    title.id = 'detail-title';
    title.textContent = item.title;
    window.frameProject(scene,still,title,item);
    ready.push(() => window.moveExposure(scene,dialog));
    ready.push(() => still.decode().finally(() => delete still.dataset.pending));
    const intro = add('div','',{className:'story'});
    intro.append(add('p', item.role),add('p', item.story));
    const extra = id === 'chargelink' ? ['chargelink', 'Try the battery demo and see the prototype']
      : id === 'le-mecene' ? ['film', 'Watch the two AI shots with sound']
      : id === 'coenenvideo' || carEdits.includes(id) ? ['cars', 'How I expanded the photographs with AI'] : null;
    if (extra) {
      const link = document.createElement('a');
      link.href = 'ai.html#' + extra[0];
      link.textContent = extra[1];
      intro.firstElementChild.append(document.createElement('br'), link);
    }
    if (id === 'coenenvideo') {
      addEdits(carEdits);
      const replies = document.querySelector('#instagram-comments').content.cloneNode(true);
      replies.querySelector('.film-actions').append(document.querySelector('#campaign .instagram').cloneNode(true));
      article.append(replies);
    }
    if (id === 'red-tape') {
      const facts = productionList.cloneNode(false);
      for (const li of productionList.children) {
        const row = document.createElement('li');
        row.textContent = li.textContent;
        facts.append(row);
      }
      facts.setAttribute('aria-label','Red Tape production');
      article.append(facts);
    }
    if (id === 'het-journaal') addStudioComparison();
    const fullFilm=localFilm(id+'-film');
    if (fullFilm) {
      const clip=add('video','',{src:fullFilm.src,poster:fullFilm.poster,controls:true,playsInline:true,preload:'none'});
      clip.setAttribute('aria-label',item.title+', full original film');
    } else if (carEdits.includes(id)) {
      addEdits([id]);
    } else if (id !== 'le-mecene' && item.excerpt) {
      const clip = add('video','',{src:item.excerpt,poster:item.poster,controls:true,playsInline:true,preload:'none'});
      clip.setAttribute('aria-label',item.title + ', film excerpt');
      const links = add('div','',{className:'media-links'});
      const full = document.createElement('a');
      Object.assign(full,{textContent:'Watch the full film on YouTube',href:'https://youtu.be/' + item.youtube[0],target:'_blank',rel:'noopener'});
      links.append('Film excerpt · ',full);
    } else if (id !== 'le-mecene' && item.youtube.length) addVideos(item);
    if (id === 'chargelink') addModel(item);
    if (item.process) addProcess(item);
    item.photos.forEach((src,i) => {
      const photo=add('img','',{src,alt:item.photoAlts?.[i] || item.title + ', still ' + (i+1),loading:'lazy'});
      const still={'media/uhd/driver-1920.webp':'driver','media/features/bomma-hands.webp':'hands',
        'media/features/vermeer-pearl-source.webp':'vermeer-pearl','media/features/vermeer-milkmaid-source.webp':'vermeer-milkmaid'}[src];
      if (still) {
        photo.sizes='100vw';
        photo.srcset=[1280,1920,2560,3840].map(w=>'media/uhd/'+still+'-'+w+'.webp '+w+'w').join(', ');
      } else window.galleryImage?.(photo,'100vw');
    });
    if (item.recognition) add('p', item.recognition);
    window.styleProjectBody?.(article,item);
  }
  forward.hidden = ids.length < 2;
  const nextId = ids[(ids.indexOf(id)+1) % ids.length];
  forward.textContent = 'Next  /  ' + (find(nextId)?.title || 'Showreel');
  forward.onclick = () => openProject(nextId,ids);
  if (!dialog.open) dialog.showModal();
  dialog.scrollTop = 0;
  document.querySelector('#close').focus({preventScroll:true});
  if (reel) ready.push(() => {
    const poster = new Image();
    poster.src = reel.poster;
    return poster.decode();
  });
  // Start playback in the click's activation; the decoded poster covers its first frame.
  if (!fromHistory && navigator.userActivation.isActive) reel?.play().catch(() => {});
  let readyTimer;
  const settled = await Promise.race([
    Promise.allSettled(ready.map(load => load())).then(() => true),
    new Promise(resolve => { readyTimer = setTimeout(() => resolve(false), 900) })
  ]);
  clearTimeout(readyTimer);
  if (revision !== modalRevision || !dialog.open) return;
  // A slow connection must still expose the title and Close. Keep the still
  // rather than switching to a differently framed depth scene after arrival.
  if (!settled) projectScene.stop();
  // Commit the hidden state before releasing it, including with cached artwork.
  getComputedStyle(article).opacity;
  dialog.classList.remove('loading','opening');
  revealFacts(article.querySelector('.production-facts'));
}
function closeProject(goBack = false) {
  if (!dialog.open) return;
  const revision = ++modalRevision;
  pauseProjectMedia();
  dialog.close();
  // close() and history stay synchronous; keep the outgoing pixels until CSS exits.
  finishAnimations(dialog).then(() => {
    if (revision !== modalRevision || dialog.open) return;
    clearProjectMedia();
    dialog.classList.remove('loading','changing','opening');
  });
  const trigger = opener;
  const point = returnPoint;
  // Returning to #work can move focus to the document after dialog.close().
  const restore = () => requestAnimationFrame(() => {
    if (revision !== modalRevision || dialog.open || !reelPlayer.hidden) return;
    trigger?.focus({preventScroll:true});
    if (point) scrollTo({left:point.x, top:point.y, behavior:'instant'});
  });
  if (goBack) {
    addEventListener('popstate', restore, {once:true});
    history.back();
  } else restore();
}
function dismissProject() {
  closeProject(true);
}
document.querySelector('#close').onclick = dismissProject;
dialog.oncancel = event => { event.preventDefault(); dismissProject(); };
dialog.onclick = event => {
  const r = dialog.getBoundingClientRect();
  if (event.target === dialog && (event.clientX < r.left || event.clientX > r.right || event.clientY < r.top || event.clientY > r.bottom)) dismissProject();
};
document.querySelector('#reel-link').onclick = event => { event.preventDefault(); openProject('reel', ['reel']); };
document.addEventListener('click', event => {
  if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
  const filmLink=event.target.closest('a[data-play-film]');
  if (filmLink && localFilm(filmLink.dataset.playFilm+'-film')) {
    event.preventDefault();
    const filmId=filmLink.dataset.playFilm+'-film';
    openProject(filmId,[filmId]);
    return;
  }
  const link = event.target.closest('a[href^="#"]');
  const id = link?.hash.slice(1);
  if (!link || link.target || link.hasAttribute('download') || !find(id)) return;
  event.preventDefault();
  const sequence=link.closest('#selected,#featured-films') && firstInAll.includes(id)
    ? [...document.querySelectorAll('#selected a')].map(a=>a.hash.slice(1)) : allWork.map(p=>p.id);
  openProject(id, sequence);
});
function followLink() {
  if (reelDismissPoint) {
    const point=reelDismissPoint;
    reelDismissPoint=null;
    requestAnimationFrame(() => {
      if (reelPlayer.hidden && !dialog.open) scrollTo({left:point.x,top:point.y,behavior:'instant'});
    });
  }
  const id = location.hash.slice(1);
  if (find(id) || id === 'reel' || localFilm(id)) {
    if (id === 'reel') { openReel(true); return }
    if (!dialog.open || active !== id) {
      openProject(id, history.state?.portfolioProject?.ids || (id === 'reel' ? ['reel'] : allWork.map(p => p.id)), true);
    }
  } else {
    closeProject();
    closeReel();
  }
}
addEventListener('popstate',followLink);
addEventListener('hashchange',followLink);
// A direct link has no homepage entry to return to yet.
function openInitialProject() {
  const initialProject = location.hash.slice(1);
  if ((find(initialProject) || initialProject === 'reel' || localFilm(initialProject)) && !history.state?.portfolioProject) {
    history.replaceState(history.state, '', location.pathname + location.search);
    openProject(initialProject, find(initialProject) ? allWork.map(p => p.id) : [initialProject]);
  }
  followLink();
}
document.addEventListener('localfilmsready',openInitialProject);
openInitialProject();
