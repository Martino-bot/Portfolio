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
  const rings = [0,1].map(() => button.appendChild(document.createElement('span')));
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
  const sections = about ? [[about,'sweden']] : home ? [
    [document.querySelector('.hero'),'quiet-bomma'],
    ...[...document.querySelectorAll('#selected a[data-chapter]')].map(section => [section,section.dataset.chapter]),
    ...[...home.children].map(section => [section,section.querySelector('[data-project]').dataset.project]),
    [document.querySelector('#work'),'archive']
  ] : [[document.querySelector('#film'),'le-mecene'],[document.querySelector('#cars'),'coenenvideo']];
  const standardSections = sections.filter(([section]) => !section.dataset.chapter);
  const tracks = new Set(['reel','le-mecene','bomma','vermeer','red-tape','sweden',...edits]);
  const buffers = new Map(), voices = new Map();
  let context, master, enabled = false, frame, local, hover, hoverHolder, hoverTimer;
  let mix = new Map();
  let muted = false;
  try { muted = sessionStorage.getItem('portfolio-muted') === '1' } catch {}

  function label() {
    button.setAttribute('aria-pressed',String(enabled));
    button.title = enabled ? 'Mute portfolio sound' : 'Turn on portfolio sound';
  }
  label();
  // Measured accents in milliseconds from checks/sound_markers.py. A silent
  // visit never needs to download a soundtrack or open an AudioContext.
  const accents = {
    'aston':[16533,[84,1324,2084,3064,3764,4744,5804,6644,7684,8724,9584,10384,11904,12624,13344,14604]],
    'audi':[12467,[104,1184,2704,3804,4704,5604,6684,7524,8884,10244,11024,11804]],
    'bomma':[22000,[184,1024,2184,3084,3804,5104,6004,6944,8224,9124,9864,10624,11544,12444,13464,14224,15584,16344,17264,18284,19244,20804,21884]],
    'ford':[12167,[84,804,1624,2564,3404,4644,5604,6324,7044,7984,9404,10344]],
    'le-mecene':[14320,[184,1304,2684,3484,4564,5384,6204,6924,7824,9144,9864,10804,12224,13024,14204]],
    'red-tape':[9840,[144,1444,2364,3204,4104,5464,6424,7124,7884,8824,9624]],
    'reel':[19600,[464,1304,2864,3784,4484,5844,6604,9984,10924,11704,12444,13444,14284,15364,16564,17644,19304]],
    'sweden':[22000,[584,1764,2904,3604,4844,6084,7284,8064,9104,10344,11584,12704,13904,14704,15844,17084,18704,19404,20104,21344]],
    'vermeer':[27000,[104,1064,1804,4484,6244,6944,7704,11644,12724,14104,15084,16164,18344,19184,20524,21664,24804,26844]],
  };
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  reduced.addEventListener('change',schedule);
  let cue, beatTimer, cueStart, lastBeat = -Infinity, pulses = [];
  // The two rings run from the inside rim toward the speaker on each accent.
  const ripples = rings.map((_,i) => [0,.1,.25,.5,.75,1].map(t => ({
    offset:t, transform:`scale(${.98-.5*t})`,
    opacity:Math.min(1,t*10)*(1-t)**1.35*(.94-i*.2)
  })));
  function pulse() {
    if (!cue || enabled || button.hidden || document.hidden || reduced.matches) return;
    const now = performance.now();
    // A loop's last and first accents can be closer than the ones inside it.
    if (now-lastBeat >= 620) {
      lastBeat = now;
      pulses.forEach(animation => animation.cancel());
      pulses = [button.querySelector('svg').animate([
        {scale:'1'}, {scale:'1.035',offset:.10}, {scale:'1.012',offset:.5}, {scale:'1'}
      ],{duration:760})];
      rings.forEach((ring,i) => pulses.push(ring.animate(ripples[i],{duration:790,delay:i*118})));
    }
    queueBeat();
  }
  function queueBeat() {
    const [duration,beats] = accents[cue];
    const video = syncVideo[cue];
    const phase = (video && !video.paused ? video.currentTime*1000 : performance.now()-cueStart) % duration;
    const next = beats.find(t => t > phase+35) ?? duration+beats[0];
    beatTimer = setTimeout(pulse,next-phase);
  }
  function indicate(next) {
    let id, strength = 0;
    if (!enabled && !document.hidden && !button.hidden && !reduced.matches) {
      for (const [track,weight] of next) {
        if (weight > strength) { id = track; strength = weight }
      }
    }
    if (id === cue) return;
    clearTimeout(beatTimer);
    pulses.forEach(animation => animation.cancel());
    pulses = [];
    cue = id;
    if (!cue) return;
    cueStart = performance.now();
    queueBeat();
  }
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
  const carFadeSeconds = 4;
  const carVolume = .42;
  const scrollSeconds = 1;
  const overlap = .32; // Blend through the middle 64% of the viewport.
  function valueAt(voice, now) {
    const t = Math.max(0,Math.min(1,(now-voice.when)/voice.duration));
    if (voice.gentle) return voice.from+(voice.to-voice.from)*t*t*(3-2*t);
    const power = voice.linear ? t : Math.sin(t*Math.PI/2)**2;
    return Math.sqrt((1-power)*voice.from**2+power*voice.to**2);
  }
  function ramp(voice, volume, seconds, linear=false, gentle=false) {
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
      const gain = gentle ? from+(volume-from)*t*t*(3-2*t) : Math.sqrt((1-power)*from**2+power*volume**2);
      voice.level.gain.linearRampToValueAtTime(gain,now+seconds*t);
    }
    Object.assign(voice,{from,to:volume,when:now,duration:seconds,linear,gentle});
  }
  function retire(id, seconds = fadeSeconds, gentle=false) {
    const voice = voices.get(id);
    if (!voice || (voice.to === 0 && voice.cleanup && seconds >= voice.duration)) return;
    ramp(voice,0,seconds,false,gentle);
    voice.cleanup = setTimeout(() => {
      if (voices.get(id) !== voice || voice.to !== 0) return;
      voice.source.stop();
      voice.source.disconnect();
      voice.trim.disconnect();
      voice.level.disconnect();
      voices.delete(id);
    },seconds*1000+40);
  }
  function attach(id, buffer, level, fadeIn = 0) {
    const source = context.createBufferSource();
    source.buffer = buffer;
    source.loop = true;
    const trim = context.createGain();
    source.connect(trim).connect(level);
    const video = syncVideo[id];
    const offset = video && !video.paused ? video.currentTime % buffer.duration : 0;
    const now = context.currentTime;
    if (fadeIn) {
      trim.gain.setValueAtTime(0,now);
      trim.gain.linearRampToValueAtTime(1,now+fadeIn);
    }
    source.start(now,offset);
    return {source,trim,origin:now-offset};
  }
  function start(id, buffer) {
    if (voices.has(id)) return voices.get(id);
    const level = context.createGain();
    level.gain.value = 0;
    level.connect(master);
    const voice = {...attach(id,buffer,level),level,from:0,to:0,when:context.currentTime,duration:1};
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
      const swappingEdits = edits.some(id => next.has(id)) &&
        edits.some(id => !next.has(id) && voices.get(id)?.to > 0);
      const carHandoff = edits.some(id => next.has(id) || voices.has(id));
      const gentle = carHandoff && !continuous;
      const seconds = quick ? .09 : continuous ? scrollSeconds : carHandoff ? carFadeSeconds : fadeSeconds;
      if (swappingEdits && !quick) {
        // Finish the old edit before introducing another soundtrack. A rapid
        // return invalidates this pending handoff just like an in-flight load.
        for (const id of voices.keys()) retire(id,.16,true);
        setTimeout(() => {
          if (mix !== next) return;
          [...next].forEach(([id,volume],i) => {
            if (decoded[i]) ramp(start(id,decoded[i]),volume,.45,false,true);
          });
        },180);
        return;
      }
      // Only carry the strongest outgoing cue through a full handoff. A
      // previous fade can still be active when the visitor changes direction.
      const outgoing = [...voices].filter(([id]) => !next.has(id));
      const now = context.currentTime;
      outgoing.sort((a,b) => valueAt(b[1],now)-valueAt(a[1],now));
      outgoing.forEach(([id],i) => retire(id,i ? .09 : seconds,gentle));
      [...next].forEach(([id,volume],i) => {
        const buffer = decoded[i];
        if (buffer) ramp(start(id,buffer),volume,seconds,continuous,gentle);
        else retire(id,seconds,gentle);
      });
    };
    if (!pending.length) commit([]);
    else Promise.all(pending.map(p => p.catch(() => null))).then(commit);
  }

  let lastY = scrollY, lastTime = performance.now(), settling;
  function onScroll() {
    const now = performance.now();
    clearTimeout(hoverTimer);
    if (hoverHolder) {
      const box = hoverHolder.getBoundingClientRect();
      if (hover == null || pointerX < box.left || pointerX > box.right || pointerY < box.top || pointerY > box.bottom) {
        hoverHolder = null;
        hover = null;
      }
    }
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
    if (hoverHolder && (!hoverHolder.isConnected || (modal ? !modal.contains(hoverHolder) : hoverHolder.closest('dialog')))) {
      clearTimeout(hoverTimer);
      hoverHolder = null;
      hover = null;
    }
    const manual = [...document.querySelectorAll('video')].some(video => !video.paused && !video.ended && !video.muted);
    const blocked = (modal && !scene) || (reel && !reel.hidden) || score?.querySelector('iframe[src]') || manual;
    const parent = scene ? modal : document.body;
    if (button.parentNode !== parent) parent.append(button);
    const panorama = home && document.documentElement.dataset.theme === 'light';
    const chapters = panorama ? sections : standardSections;
    const last = chapters.at(-1)[0].getBoundingClientRect();
    button.hidden = Boolean(blocked || (!scene && last.bottom <= 0));
    if (settling && enabled && !document.hidden && !blocked && !scene) return;
    const next = new Map();
    let cars = false;
    if (!document.hidden && !blocked && !button.hidden) {
      if (scene) {
        let id = scene.dataset.project;
        if (id === 'coenenvideo') { cars = true; id = edits[hover ?? 0] }
        if (tracks.has(id)) next.set(id,edits.includes(id) ? carVolume : 1);
      }
      else {
        const half = panorama ? Math.min(innerHeight*overlap,innerWidth*.16) : innerHeight*overlap;
        const bounds = chapters.map(([section])=>section.getBoundingClientRect());
        const center = panorama ? Math.min(innerHeight/2, bounds[0].height*.78 + scrollY*.35) : innerHeight/2;
        // Trigger a timed crossfade at the car chapter's midpoint boundary.
        // It completes even if the visitor parks here between two sections.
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
          if (id === 'coenenvideo') { cars = true; id = edits[hover ?? 0] }
          const quiet = id === 'quiet-bomma';
          if (quiet) id = 'bomma';
          if (tracks.has(id)) {
            const volume = Math.sin(weight*Math.PI/2)*(quiet ? .12 : edits.includes(id) ? carVolume : 1);
            next.set(id,Math.hypot(next.get(id) || 0,volume));
          }
        });
      }
    }
    indicate(next);
    if (!cars) {
      clearTimeout(hoverTimer);
      hover = null;
      hoverHolder = null;
    }
    apply(enabled ? next : new Map(),Boolean(blocked || document.hidden || !enabled));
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

  // Pointer entry can be caused by scrolling beneath a parked mouse. Only
  // actual mouse movement arms a dwell, including dynamically mounted dialogs.
  let pointerX, pointerY;
  document.addEventListener('pointermove',event => {
    if (event.pointerType !== 'mouse' || (event.clientX === pointerX && event.clientY === pointerY)) return;
    pointerX = event.clientX;
    pointerY = event.clientY;
    const holder = event.target.closest('.car-work a,#cars .poster,dialog .edits figure');
    const video = holder?.querySelector('video');
    const id = video?.getAttribute('src')?.match(/(?:^|\/)edits\/(audi|aston|ford)\.mp4$/)?.[1];
    const candidate = id ? holder : null;
    if (candidate === hoverHolder) return;
    clearTimeout(hoverTimer);
    hoverHolder = candidate;
    hover = null;
    schedule();
    if (candidate) hoverTimer = setTimeout(() => {
      if (candidate !== hoverHolder || !candidate.isConnected) return;
      hover = edits.indexOf(id);
      schedule();
    },400);
  });
  document.addEventListener('pointerleave',event => {
    if (event.pointerType !== 'mouse') return;
    clearTimeout(hoverTimer);
    hoverHolder = null;
    hover = null;
    schedule();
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
      // Align the clip upstream of its chapter gain. A late video start must
      // never rush an in-progress chapter fade to full volume.
      const {source,trim} = voice;
      const now = context.currentTime;
      const from = trim.gain.value;
      trim.gain.cancelScheduledValues(now);
      trim.gain.setValueAtTime(from,now);
      trim.gain.linearRampToValueAtTime(0,now+.15);
      Object.assign(voice,attach(id,buffer,voice.level,.15));
      source.stop(now+.16);
      source.addEventListener('ended',()=>{ source.disconnect(); trim.disconnect() },{once:true});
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
  addEventListener('portfolio-themechange',schedule);
  const changes = new MutationObserver(schedule);
  for (const modal of document.querySelectorAll('dialog')) changes.observe(modal,{attributes:true,attributeFilter:['open'],childList:true,subtree:true});
  if (archive) changes.observe(archive,{attributes:true,attributeFilter:['data-selection']});
  if (reel) changes.observe(reel,{attributes:true,attributeFilter:['hidden']});
  document.addEventListener('visibilitychange',() => {
    if (document.hidden) { update(); context?.suspend() }
    else { if (enabled) resume(); update() }
  });
  addEventListener('pagehide',()=>{ indicate(new Map()); apply(new Map(),true); context?.suspend() });
  addEventListener('pageshow',()=>{ if (enabled) resume(); update() });
  update();
})();
