// Start on the first real tap or click. Video elements keep their native controls
// and their own audio, including on iOS where element.volume is read-only.
(() => {
  const Audio = window.AudioContext || window.webkitAudioContext;
  if (!Audio) return;
  const button = document.createElement('button');
  button.id = 'sound-switch';
  button.type = 'button';
  button.setAttribute('aria-label','Portfolio sound');
  button.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
    <path d="M3 9h4l5-4v14l-5-4H3Z"/>
    <path class="off" d="m16 10 5 5m0-5-5 5"/>
    <path class="waves" d="M15.5 8.5a5 5 0 0 1 0 7M18.5 5a9.5 9.5 0 0 1 0 14"/>
  </svg>`;
  document.body.append(button);

  const home = document.querySelector('#featured-films');
  const about = document.querySelector('main#about');
  const archive = document.querySelector('#preview');
  const reel = document.querySelector('#reel-player');
  const score = document.querySelector('#score-player');
  score?.addEventListener('toggle',schedule);
  const edits = ['audi','aston','ford'];
  const carClips = [...document.querySelectorAll('.car-work video,#cars .poster video')];
  const syncVideo = { 'red-tape':document.querySelector('#production video') };
  carClips.forEach((v,i) => { syncVideo[edits[i]] = v });
  const chapters = about ? [[about,'sweden']] : home ? [
    [document.querySelector('.hero'),'quiet-bomma'],
    ...[...home.children].map(section => [section,section.querySelector('[data-project]').dataset.project]),
    [document.querySelector('#work'),'archive']
  ] : [[document.querySelector('#film'),'le-mecene'],[document.querySelector('#cars'),'coenenvideo']];
  const tracks = new Set(['reel','le-mecene','bomma','vermeer','red-tape','sweden',...edits]);
  const buffers = new Map(), voices = new Map();
  let context, master, enabled = false, frame, local, car = 0, cycle, hover;
  let mix = new Map();
  let muted = false;
  try { muted = sessionStorage.getItem('portfolio-muted') === '1' } catch {}

  function label() {
    button.setAttribute('aria-pressed',String(enabled));
    button.title = enabled ? 'Mute portfolio sound' : 'Turn on portfolio sound';
  }
  label();
  async function bytes(id) {
    if (location.protocol === 'file:') {
      local ??= new Promise((resolve,reject) => {
        const script = document.createElement('script');
        script.onload = resolve;
        script.onerror = reject;
        script.src = 'media/sound/local.js';
        document.head.append(script);
      });
      await local;
      return Uint8Array.from(atob(window.localSound[id]),c=>c.charCodeAt(0)).buffer;
    }
    const response = await fetch('media/sound/' + id + '.mp3');
    if (!response.ok) throw Error('Could not load sound for ' + id);
    return response.arrayBuffer();
  }

  // Keep the current mix until every requested replacement has decoded. A newer
  // request invalidates an older load, including during rapid scroll or jumps.
  const fadeSeconds = 2.4;
  const scrollSeconds = 1;
  const overlap = .32; // Blend through the middle 64% of the viewport.
  function valueAt(voice, now) {
    const t = Math.max(0,Math.min(1,(now-voice.when)/voice.duration));
    const power = voice.linear ? t : Math.sin(t*Math.PI/2)**2;
    return Math.sqrt((1-power)*voice.from**2+power*voice.to**2);
  }
  function ramp(voice, volume, seconds, linear=false) {
    const now = context.currentTime, from = valueAt(voice,now);
    clearTimeout(voice.cleanup);
    voice.level.gain.cancelScheduledValues(now);
    voice.level.gain.setValueAtTime(from,now);
    // Firefox cannot interrupt an active setValueCurveAtTime envelope.
    // Short ramps let the next scroll event take over at the current gain.
    const steps = linear ? 24 : 64;
    for (let i=1;i<=steps;i++) {
      const t = i/steps;
      const power = linear ? t : Math.sin(t*Math.PI/2)**2;
      const gain = Math.sqrt((1-power)*from**2+power*volume**2);
      voice.level.gain.linearRampToValueAtTime(gain,now+seconds*t);
    }
    Object.assign(voice,{from,to:volume,when:now,duration:seconds,linear});
  }
  function retire(id, seconds = fadeSeconds) {
    const voice = voices.get(id);
    if (!voice || (voice.to === 0 && voice.cleanup && seconds >= voice.duration)) return;
    ramp(voice,0,seconds);
    voice.cleanup = setTimeout(() => {
      if (voices.get(id) !== voice || voice.to !== 0) return;
      voice.source.stop();
      voice.source.disconnect();
      voice.level.disconnect();
      voices.delete(id);
    },seconds*1000+40);
  }
  function start(id, buffer) {
    if (voices.has(id)) return voices.get(id);
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const level = context.createGain();
    level.gain.value = 0;
    source.connect(level).connect(master);
    const video = syncVideo[id];
    const offset = video && !video.paused ? video.currentTime % buffer.duration : 0;
    const now = context.currentTime;
    source.start(now,offset);
    const voice = {source,level,origin:now-offset,from:0,to:0,when:now,duration:1};
    voices.set(id,voice);
    return voice;
  }
  function apply(next, quick=false) {
    if (!context) return;
    if (next.size === mix.size && [...next].every(([id,v]) => mix.get(id) === v)) {
      if (quick && !next.size) for (const id of voices.keys()) retire(id,.09);
      return;
    }
    // Scroll weights change every frame. Short power-linear retargets keep
    // following them instead of repeatedly restarting a zero-slope envelope.
    const continuous = next.size === mix.size &&
      [...next].every(([id,v]) => mix.has(id) && Math.abs(v-mix.get(id)) < .15);
    mix = next;
    const pending = [];
    for (const id of next.keys()) {
      if (!buffers.has(id)) {
        const decoded = bytes(id).then(data => context.decodeAudioData(data));
        buffers.set(id,decoded);
        decoded.then(buffer => buffers.set(id,buffer)).catch(error => {
          buffers.delete(id);
          console.warn('Preview audio unavailable',id,error);
        });
      }
      pending.push(Promise.resolve(buffers.get(id)));
    }
    const commit = decoded => {
      if (mix !== next) return;
      const enteringEdit = edits.some(id => next.has(id));
      const seconds = quick || enteringEdit ? .09 : continuous ? scrollSeconds : fadeSeconds;
      // Only carry the strongest outgoing cue through a full handoff. A
      // previous fade can still be active when the visitor changes direction.
      const outgoing = [...voices].filter(([id]) => !next.has(id));
      const now = context.currentTime;
      outgoing.sort((a,b) => valueAt(b[1],now)-valueAt(a[1],now));
      outgoing.forEach(([id],i) => retire(id,i ? .09 : seconds));
      [...next].forEach(([id,volume],i) => {
        const buffer = decoded[i];
        if (buffer) ramp(start(id,buffer),volume,seconds,continuous);
        else retire(id,seconds);
      });
    };
    if (!pending.length) commit([]);
    else Promise.all(pending.map(p => p.catch(() => null))).then(commit);
  }

  let lastY = scrollY, lastTime = performance.now(), settling;
  function onScroll() {
    const now = performance.now();
    const elapsed = Math.max(12,Math.min(90,now-lastTime));
    const speed = Math.abs(scrollY-lastY)*1000/(innerHeight*elapsed);
    lastY = scrollY;
    lastTime = now;
    if (enabled && speed > (settling ? .6 : 2.25) && !document.querySelector('dialog[open]')) {
      // Skip the projects we fly past. Invalidate in-flight decodes, keeping
      // the live mix untouched until the destination is clear.
      if (!settling) mix = new Map([...voices].filter(([,v])=>v.to>0).map(([id,v])=>[id,v.to]));
      clearTimeout(settling);
      settling = setTimeout(() => { settling = null; schedule() },130);
    }
    schedule();
  }
  function update() {
    frame = null;
    const modal = document.querySelector('dialog[open]');
    const scene = modal?.querySelector('.scene[data-project]');
    const manual = [...document.querySelectorAll('video')].some(video => !video.paused && !video.ended && !video.muted);
    const blocked = (modal && !scene) || (reel && !reel.hidden) || score?.querySelector('iframe[src]') || manual;
    const parent = scene ? modal : document.body;
    if (button.parentNode !== parent) parent.append(button);
    const last = chapters.at(-1)[0].getBoundingClientRect();
    button.hidden = Boolean(blocked || (!scene && last.bottom <= 0));
    if (settling && enabled && !document.hidden && !blocked && !scene) return;
    const next = new Map();
    let cars = false;
    if (enabled && !document.hidden && !blocked) {
      if (scene) {
        let id = scene.dataset.project;
        if (id === 'coenenvideo') { cars = true; id = edits[hover ?? car] }
        if (tracks.has(id)) next.set(id,1);
      }
      else {
        const center = innerHeight/2, half = innerHeight*overlap;
        const bounds = chapters.map(([section])=>section.getBoundingClientRect());
        // A visitor can stop at a section boundary. Switch at the midpoint
        // around Coenenvideo so a car edit never loops under another track.
        const fade = (distance,i) => {
          if (chapters[i]?.[1] === 'coenenvideo' || chapters[i-1]?.[1] === 'coenenvideo')
            return distance >= 0 ? 1 : 0;
          return Math.max(0,Math.min(1,.5 + distance/(2*half)));
        };
        chapters.forEach(([,name], i) => {
          const begin = i ? (bounds[i-1].bottom+bounds[i].top)/2 : -Infinity;
          const end = i+1 < bounds.length ? (bounds[i].bottom+bounds[i+1].top)/2 : last.bottom;
          const weight = Math.min(fade(center-begin,i),1-fade(center-end,i+1));
          if (weight < .002) return;
          let id = name === 'archive' ? archive.dataset.selection : name;
          if (id === 'coenenvideo') { cars = true; id = edits[hover ?? car] }
          const quiet = id === 'quiet-bomma';
          if (quiet) id = 'bomma';
          if (tracks.has(id)) {
            const volume = Math.sin(weight*Math.PI/2)*(quiet ? .12 : 1);
            next.set(id,Math.hypot(next.get(id) || 0,volume));
          }
        });
      }
    }
    if (!cars || hover != null) {
      clearTimeout(cycle);
      cycle = null;
      if (!cars) car = 0;
    } else if (!cycle) {
      cycle = setTimeout(() => { cycle = null; car = (car+1)%edits.length; update() },8000);
    }
    apply(next,Boolean(blocked || document.hidden || !enabled));
  }
  function schedule() {
    if (!frame) frame = requestAnimationFrame(update);
  }
  function resume() {
    context.resume().catch(() => { enabled=false; label(); update() });
  }
  function setSound(on) {
    if (!context) {
      context = new Audio();
      master = context.createGain();
      master.gain.value = .52;
      master.connect(context.destination);
    }
    enabled = on;
    if (enabled) resume();
    label();
    update();
  }
  button.onclick = () => {
    muted = enabled;
    try { sessionStorage.setItem('portfolio-muted',muted ? '1' : '0') } catch {}
    setSound(!enabled);
  };
  document.addEventListener('click', event => {
    if (!event.isTrusted || enabled || muted || button.contains(event.target)) return;
    if (event.target.closest('video,audio,iframe,#score-player,a[download],a[target="_blank"],a[href^="mailto:"]')) return;
    setSound(true);
  });

  carClips.forEach((video,index) => {
    const holder = video.parentElement;
    holder.addEventListener('pointerenter',e => {
      if (e.pointerType === 'mouse') { hover = index; schedule() }
    });
    holder.addEventListener('pointerleave',()=>{ hover = null; schedule() });
  });
  // Rejoin a preview's timeline when a silent autoplay video starts or wraps.
  for (const [id,video] of Object.entries(syncVideo)) {
    if (!video || !home) continue;
    const sync = () => {
      const voice = voices.get(id);
      if (!voice || !mix.has(id) || video.paused || video.ended) return;
      const buffer = voice.source.buffer;
      const delta = Math.abs((context.currentTime-voice.origin)%buffer.duration-video.currentTime);
      if (Math.min(delta,Math.abs(delta-buffer.duration)) < .22) return;
      // Resynchronise silently looping previews without cutting the old source.
      voices.delete(id);
      ramp(voice,0,.15);
      setTimeout(() => { voice.source.stop(); voice.source.disconnect(); voice.level.disconnect() },190);
      ramp(start(id,buffer),mix.get(id) || 0,.15);
    };
    video.addEventListener('playing',sync);
    video.addEventListener('seeked',sync);
  }
  // A ratchet pawl rides over a tooth, snaps back, then the metal body rings.
  // Cache a few strikes so a run of numbers doesn't repeat a single sample.
  function ratchetStrike(index) {
    const rate = context.sampleRate;
    const buffer = context.createBuffer(1,Math.ceil(rate*.082),rate);
    const samples = buffer.getChannelData(0);
    const pitch = [1,.963,1.027,.985][index];
    const catchTime = [.010,.012,.009,.011][index];
    let last = 0, body = 0;
    for (let i=0;i<samples.length;i++) {
      const t=i/rate, u=t-catchTime;
      const noise=Math.random()*2-1;
      const grit=noise-last;
      last=noise;
      body+=.22*(noise-body);
      const slip=(grit*.09+body*.22)*Math.exp(-t*160);
      if (u<0) { samples[i]=slip; continue }
      const phase=u*pitch*Math.PI*2;
      const snap=(.39*grit+.33*body)*Math.exp(-u*525);
      const steel=(.086*Math.sin(phase*2880)+.052*Math.sin(phase*4730)+.039*Math.sin(phase*6230))*Math.exp(-u*115);
      const handle=(.065*Math.sin(phase*475)+.052*Math.sin(phase*975)+.28*body)*Math.exp(-u*111);
      const rebound=u<.015 ? 0 : .135*grit*Math.exp(-480*(u-.015));
      samples[i]=.71*(slip+snap+steel+handle+rebound);
    }
    return buffer;
  }
  const strikes = [];
  let tooth = 0;
  document.addEventListener('countertick', event => {
    if (!enabled || settling || document.hidden || !edits.some(id => mix.has(id))) return;
    const box = event.target.getBoundingClientRect();
    if (box.bottom <= 0 || box.top >= innerHeight) return;
    const index = tooth++ % 4;
    const click=context.createBufferSource();
    click.buffer=strikes[index] ??= ratchetStrike(index);
    click.connect(master);
    click.start();
  });
  for (const event of ['play','pause','ended','volumechange']) document.addEventListener(event,schedule,true);
  addEventListener('scroll',onScroll,{passive:true});
  addEventListener('resize',schedule);
  const changes = new MutationObserver(schedule);
  for (const modal of document.querySelectorAll('dialog')) changes.observe(modal,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});
  if (archive) changes.observe(archive,{attributes:true,attributeFilter:['data-selection']});
  if (reel) changes.observe(reel,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) { update(); context?.suspend() }
    else if (enabled) { resume(); update() }
  });
  addEventListener('pagehide',()=>{ apply(new Map(),true); context?.suspend() });
  addEventListener('pageshow',()=>{ if (enabled) { resume(); update() } });
  update();
})();
