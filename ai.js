const projectIndex = document.querySelector('.project-index');
document.addEventListener('click', event => {
  if (!projectIndex.open) return;
  if (!projectIndex.contains(event.target) || event.target.closest('.chapters a')) {
    projectIndex.open = false;
  }
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape' && projectIndex.open) {
    projectIndex.open = false;
    projectIndex.querySelector('summary').focus();
  }
});
document.addEventListener('focusin', event => {
  if (!projectIndex.contains(event.target)) projectIndex.open = false;
});

const viewer = document.querySelector('#player');
const closePlayer = viewer.querySelector('button');
const player = document.querySelector('.frame video');
const clips = document.querySelectorAll('video');
let current;
function showClip(clip) {
  current = clip;
  viewer.setAttribute('aria-label', clip.getAttribute('aria-label'));
  viewer.append(clip);
  viewer.showModal();
  clip.controls = true;
  clip.muted = false;
  clip.play().catch(() => clip.focus());
}
viewer.addEventListener('close', () => {
  if (!current) return;
  current.pause();
  current.controls = false;
  current.currentTime = 0;
  current.home.prepend(current);
  current = null;
});
closePlayer.onclick = () => viewer.close();
viewer.addEventListener('click', event => { if (event.target === viewer) viewer.close() });
for (const clip of clips) {
  clip.home = clip.parentElement;
  clip.controls = false;
  const trigger = clip.home.querySelector('button');
  trigger.setAttribute('aria-haspopup','dialog');
  trigger.onclick = () => showClip(clip);
}
for (const image of document.querySelectorAll('.stills img, .bench-strip img, .drawing img, .on-set img')) {
  const size = image.closest('.stills') ? '(max-width:760px) 92vw, 31vw' : '(max-width:760px) 100vw, 50vw';
  window.galleryImage?.(image,size,image.closest('a'));
}
const still = document.querySelector('#photo');
for (const link of document.querySelectorAll('.stills a, .bench-strip a, .aircraft')) {
  link.addEventListener('click', event => {
    if (!still.showModal || event.ctrlKey || event.metaKey || event.shiftKey) return;
    event.preventDefault();
    const image = still.querySelector('img');
    image.src = link.href;
    image.alt = link.querySelector('img').alt;
    still.classList.toggle('uav-view', link.classList.contains('aircraft'));
    still.showModal();
  });
}
still.addEventListener('click', () => still.close());
const dial = document.querySelector('[data-dial]');
const dialImage = document.getElementById('dial-image');
function showParts() {
  const target = document.getElementById(location.hash.slice(1));
  if (target?.matches('details.parts')) target.open = true;
}
showParts();
window.addEventListener('hashchange', showParts);
const dialCaption = document.getElementById('dial-caption');
const render = [dialImage.getAttribute('src'), dialImage.alt, dialCaption.textContent, dial.textContent];
const bench = ['media/ai/dial-bench.webp', 'The breadboard and test equipment on my desk',
  'The Knob · Early bench build', 'View render'];
dial.onclick = () => {
  const showBench = dialImage.getAttribute('src') === render[0];
  [dialImage.src, dialImage.alt, dialCaption.textContent, dial.textContent] = showBench ? bench : render;
  window.galleryImage?.(dialImage,'(max-width:760px) 100vw, 50vw');
};
const demo = document.querySelector('.hub-demo');
const swap = demo.querySelector('[data-swap]');
swap.onclick = () => {
  const fresh = demo.dataset.state === 'low';
  demo.dataset.state = fresh ? 'fresh' : 'low';
  demo.querySelector('#reading').textContent = fresh ? '16.4 V · Ready' : '12.1 V · Low';
  swap.textContent = fresh ? 'Reset demo' : 'Swap the battery';
};
const samples = {
  friend:document.querySelector('.quote').textContent,
  crew:'Ik val nu direct op de close-up. Kunt ge eens kijken of die eerste cut werkt zonder de intro?',
  client:'Ik heb de intro weggelaten zodat we meteen bij Laurent beginnen. Zou u me vandaag nog kunnen laten weten of die versie werkt voor u?'
};
const choices = document.querySelectorAll('[data-copy]');
for (const choice of choices) choice.addEventListener('click', () => {
  for (const other of choices) other.setAttribute('aria-pressed',String(other === choice));
  document.querySelector('.quote').textContent = samples[choice.dataset.copy];
});

// Replace the idle artwork only after both planes have decoded.
const reduced = matchMedia('(prefers-reduced-motion: reduce)');
const scenes = [...document.querySelectorAll('[data-depth]')];
const active = new Map();
let frameId;
function schedule() {
  if (!frameId && !reduced.matches && !document.hidden) frameId = requestAnimationFrame(renderDepth);
}
function renderDepth() {
  frameId = 0;
  if (reduced.matches || viewer.open || still.open) return;
  for (const [scene, state] of active) {
    const rect = scene.getBoundingClientRect();
    if (rect.bottom <= 0 || rect.top >= innerHeight) continue;
    const travel = (innerHeight - rect.top - rect.bottom) / (innerHeight + rect.height);
    const x = state.px * Math.min(20, rect.width * .024);
    const y = (.72 * travel + .28 * state.py) * Math.min(22, rect.height * .033);
    state.x += (x - state.x) * .14;
    state.y += (y - state.y) * .14;
    scene.style.setProperty('--x', state.x.toFixed(2) + 'px');
    scene.style.setProperty('--y', state.y.toFixed(2) + 'px');
    if (Math.abs(x - state.x) + Math.abs(y - state.y) > .03) schedule();
  }
}
async function plane(scene, side) {
  const img = new Image();
  img.className = 'plane-' + side;
  img.alt = '';
  if (scene.dataset.depth.startsWith('media/layers/') || scene.dataset.depth==='media/ai/laurent') {
    const project = scene.dataset.depth.split('/').pop();
    img.sizes = project==='laurent' ? '(max-width:760px) 131vw, 109vw' : '100vw';
    img.srcset = [1280,1920,2560,3840].map(w =>
      `media/uhd/${project}-${side}-${w}.webp ${w}w`).join(', ');
  }
  img.src = scene.dataset.depth + '-' + side + '.webp';
  await img.decode();
  return img;
}
async function addDepth(scene) {
  if (reduced.matches || scene.dataset.loading || active.has(scene)) return;
  scene.dataset.loading = 'true';
  try {
    const layers = await Promise.all(['back','front'].map(side => plane(scene, side)));
    if (reduced.matches) return;
    scene.insertBefore(layers[0], scene.querySelector('.slate, .studio-title'));
    layers[0].after(layers[1]);
    scene.classList.add('is-layered');
    const state = {x:0, y:0, px:0, py:0};
    active.set(scene, state);
    scene.addEventListener('pointermove', e => {
      if (e.pointerType === 'touch' || reduced.matches) return;
      const r = scene.getBoundingClientRect();
      state.px = 2 * (e.clientX - r.left) / r.width - 1;
      state.py = 2 * (e.clientY - r.top) / r.height - 1;
      schedule();
    });
    scene.addEventListener('pointerleave', () => {
      state.px = state.py = 0;
      schedule();
    });
    schedule();
  } catch {
    // The original poster stays visible if either file is unavailable.
  } finally {
    delete scene.dataset.loading;
  }
}
const sceneObserver = new IntersectionObserver(entries => {
  for (const entry of entries) if (entry.isIntersecting) addDepth(entry.target);
}, {rootMargin:'240px'});
scenes.forEach(scene => sceneObserver.observe(scene));
function refreshDepth() {
  for (const scene of scenes) {
    const rect = scene.getBoundingClientRect();
    if (rect.bottom > -240 && rect.top < innerHeight + 240) addDepth(scene);
  }
  schedule();
}
reduced.addEventListener('change', refreshDepth);
window.addEventListener('scroll', schedule, {passive:true});
window.addEventListener('resize', schedule);
document.addEventListener('visibilitychange', schedule);
document.addEventListener('close', schedule, true);
document.addEventListener('toggle', schedule, true);
refreshDepth();
