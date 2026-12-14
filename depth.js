// A scene owns its camera and reuses its textures when the project changes.
function createProjectScene() {
  const canvas = document.createElement('canvas');
  canvas.setAttribute('aria-hidden', 'true');
  const plate = document.createElement('div');
  plate.className = 'scene-plate';
  plate.setAttribute('aria-hidden', 'true');
  const fallback = document.createElement('div');
  fallback.className = 'scene-fallback';
  fallback.setAttribute('aria-hidden','true');
  let renderer, frame, controller, host, revision = 0;

  function geometry(w,h,ratio,composition,framed,archiveFrame) {
    const [size,focus,target,vertical,span,archiveHeight] = composition;
    // Product cutouts have their own full-bleed plate. Fit the whole product
    // independently so that a portrait archive never crops its sides.
    const coverFrame = archiveFrame && framed && !span;
    const height = coverFrame ? Math.max(archiveHeight || 1,w/(ratio*h))*1.12 : (span ? span*w/(ratio*h) : size);
    const width = coverFrame ? ratio*h/w*height : (span || ratio*h/w*height);
    const center = framed && !archiveFrame ? Math.max(target,1.04-(1-focus)*width) : target;
    let px = 2*(center-.5-(focus-.5)*width), py = 2*(.5-vertical);
    if (coverFrame) {
      const marginX = Math.max(0,width-1-.08), marginY = Math.max(0,height-1-.08);
      px = Math.max(-marginX,Math.min(marginX,px));
      if (!archiveHeight) py = Math.max(-marginY,Math.min(marginY,py));
    }
    return [width,height,px,py];
  }

  function createRenderer() {
    const gl = canvas.getContext('webgl2', {alpha:true, antialias:false,depth:false,stencil:false});
    if (!gl) return null;
    const program = gl.createProgram();
    function attach(type, source) {
      const shader = gl.createShader(type);
      gl.shaderSource(shader, source);
      gl.compileShader(shader);
      if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(shader));
      gl.attachShader(program, shader);
      gl.deleteShader(shader);
    }
    attach(gl.VERTEX_SHADER, `#version 300 es
      uniform sampler2D depthMap;
      uniform vec2 camera;
      uniform vec2 cover;
      uniform vec2 placement;
      uniform int plane;
      uniform float arrival;
      out vec2 uv;
      const vec2 corners[6] = vec2[6](vec2(0,0),vec2(1,0),vec2(0,1),vec2(0,1),vec2(1,0),vec2(1,1));
      void main() {
        int cell = gl_VertexID / 6;
        uv = (vec2(cell % 96, cell / 96) + corners[gl_VertexID % 6]) / vec2(96,64);
        float depth = textureLod(depthMap,uv,0.0).r;
        vec2 ray = (uv * 2.0 - 1.0) * vec2(1.,-1.) * cover;
        float distanceToEye;
        vec2 projected;
        if (plane >= 3) {
          // Keep the frame and its matte in the same camera. A fitted
          // headlight or a badge should never slide off the bodywork.
          float drift = plane == 3 ? -.055 : (plane == 4 ? .065 : (depth - .4) * .17);
          distanceToEye = 1.;
          projected = ray * (1. + .018 * arrival) + camera * (.065 + drift);
        } else {
          // A shallow relief on the isolated subject adds volume without tearing its edge.
          float surface = 3.0 - depth * .18;
          distanceToEye = surface - .16 * arrival;
          projected = ray * surface + camera * (.62 + depth * .24);
        }
        projected += placement * distanceToEye;
        gl_Position = vec4(projected, .5 - depth, distanceToEye);
      }`);
    attach(gl.FRAGMENT_SHADER, `#version 300 es
      precision highp float;
      precision highp int;
      in vec2 uv;
      uniform sampler2D photo;
      uniform sampler2D subject;
      uniform int plane;
      uniform bool fullBleed;
      uniform vec3 sourceCuts;
      out vec4 pixel;
      void main() {
        pixel = plane == 1 || plane == 4 ? texture(subject,uv) : texture(photo,uv);
        if (pixel.a < .005) discard;
        // Full-viewport archive photographs retain their edges.
        if (!fullBleed && plane >= 3) {
          // The two registered passes share a single CSS mask and title.
          pixel.a *= smoothstep(0.,.105,uv.x);
        } else if (!fullBleed) {
          // Feather only the source photograph's cut edges, never a title rectangle.
          pixel.a *= mix(1.,smoothstep(0.,.065,uv.x),sourceCuts.x);
          pixel.a *= mix(1.,smoothstep(0.,.045,1.-uv.x),sourceCuts.y);
          pixel.a *= mix(1.,smoothstep(0.,.085,1.-uv.y),sourceCuts.z);
        }
        pixel.rgb *= pixel.a;
      }`);
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program,gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    gl.blendFunc(gl.ONE,gl.ONE_MINUS_SRC_ALPHA);
    const camera = gl.getUniformLocation(program, 'camera');
    const cover = gl.getUniformLocation(program, 'cover');
    const placement = gl.getUniformLocation(program, 'placement');
    const plane = gl.getUniformLocation(program, 'plane');
    const arrival = gl.getUniformLocation(program, 'arrival');
    const sourceCuts = gl.getUniformLocation(program, 'sourceCuts');
    const fullBleed = gl.getUniformLocation(program, 'fullBleed');
    const textures = ['photo','subject','depthMap'].map((name,i) => {
      const texture = gl.createTexture();
      gl.activeTexture(gl.TEXTURE0+i);
      gl.bindTexture(gl.TEXTURE_2D,texture);
      gl.uniform1i(gl.getUniformLocation(program,name),i);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      return texture;
    });
    const limit = Math.min(4096,gl.getParameter(gl.MAX_RENDERBUFFER_SIZE),...gl.getParameter(gl.MAX_VIEWPORT_DIMS));
    let ratio, layered, framed, archiveFrame, feature;
    return {
      release() {
        textures.forEach((texture,i) => {
          gl.activeTexture(gl.TEXTURE0+i);
          gl.bindTexture(gl.TEXTURE_2D,texture);
          gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
        });
        canvas.width=canvas.height=1;
      },
      load(image,front,depth,id,registered,archive) {
        ratio = image.naturalWidth/image.naturalHeight;
        layered = Boolean(front);
        framed = registered;
        archiveFrame = archive;
        feature = host.closest('#featured-films');
        const cuts = {'bomma':[0,1,1],'vermeer':[0,0,1],
          'racing-tracks':[0,0,1],'fighting-stereotypes':[0,1,0],
          'het-journaal':[0,0,1],
          'charleroi':[0,0,1],'french-alps':[1,1,1]}[id] || [0,0,0];
        gl.uniform3f(sourceCuts,...cuts);
        [framed ? image : null,front,depth].forEach((source,i) => {
          gl.activeTexture(gl.TEXTURE0+i);
          gl.bindTexture(gl.TEXTURE_2D,textures[i]);
          if (source) gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,source);
          else gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([128,128,128,255]));
        });
        canvas.dataset.layers = layered ? 'paired' : 'depth';
        canvas.dataset.framed = String(framed);
        canvas.dataset.textureWidth = image.naturalWidth;
      },
      draw(x,y,progress,composition) {
        // Native device pixels up to one UHD frame; no multisample/depth buffers.
        // The area budget also bounds tall screens and high-DPR laptops.
        const scale = Math.min(devicePixelRatio || 1,limit/canvas.clientWidth,limit/canvas.clientHeight,
          Math.sqrt(3840*2160/(canvas.clientWidth*canvas.clientHeight)));
        const w = Math.round(canvas.clientWidth*scale), h = Math.round(canvas.clientHeight*scale);
        if (!w || !h) return;
        if (canvas.width !== w || canvas.height !== h) {
          canvas.width=w; canvas.height=h;
          gl.viewport(0,0,w,h);
        }
        const [width,height,px,py] = geometry(w,h,ratio,composition,framed,archiveFrame);
        gl.uniform2f(cover,width,height);
        gl.uniform2f(placement,px,py);
        gl.uniform2f(camera,x,y);
        gl.uniform1f(arrival,progress);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        gl.enable(gl.BLEND);
        // Extended plates are painted behind the existing subject and camera.
        const expanded = feature && document.documentElement.dataset.background === 'ai';
        gl.uniform1i(fullBleed,archiveFrame || expanded ? 1 : 0);
        if (framed && layered && !expanded) {
          gl.uniform1i(plane,3);
          gl.drawArrays(gl.TRIANGLES,0,96*64*6);
        }
        gl.uniform1i(plane,framed ? (layered ? 4 : 5) : 1);
        gl.drawArrays(gl.TRIANGLES,0,96*64*6);
      }
    };
  }
  function stop() {
    revision++;
    controller?.abort();
    cancelAnimationFrame(frame);
    frame=null;
    canvas.remove();
    plate.remove();
    fallback.remove();
    fallback.replaceChildren();
    renderer?.release();
    if (host) delete host.dataset.sceneReady;
    delete canvas.dataset.ready;
    delete fallback.dataset.ready;
  }
  async function mount(scene, image, id) {
    stop();
    host = scene;
    const scroller = scene.closest('dialog') || window;
    const inline = scroller === window;
    const archiveScene = inline && Boolean(scene.closest('.archive'));
    // The Coenenvideo photograph keeps tyres, road and contact shadows together.
    if (reduceMotion || id === 'coenenvideo') return;
    const version = revision;
    const load = src => {
      const asset = new Image();
      asset.src = src;
      return asset.decode().then(() => asset);
    };
    try {
      const relief = ['audi','aston'].includes(id);
      const framed = (archiveScene && !['knob','uav'].includes(id)) || (id==='knob' && !inline) || relief || ['red-tape','coenenvideo','center-parcs','het-plan'].includes(id);
      const targetWidth = (factor=1) => [1280,1920,2560,3840].find(width => width >= scene.clientWidth*(devicePixelRatio || 1)*factor) || 3840;
      const compositionForScene = () => {
        const style = getComputedStyle(scene);
        return ['--art-height','--art-focus','--art-x','--art-y','--art-width','--archive-height'].map(name =>
          Number(style.getPropertyValue(name)));
      };
      const sourceFactor = (source,composition) => {
        const [width]=geometry(scene.clientWidth,scene.clientHeight,source.naturalWidth/source.naturalHeight,composition,framed,archiveScene);
        return Math.max(1,width*(framed ? 1.018 : 1.056));
      };
      let assetWidth = targetWidth(image.naturalWidth && image.naturalHeight && scene.clientHeight ? sourceFactor(image,compositionForScene()) : 1);
      const layer = name => load(`media/uhd/${id}-${name}-${assetWidth}.webp`)
        .catch(() => load(`media/layers/${id}-${name}.webp`));
      let [pair,depth] = await Promise.all([
        relief ? null : Promise.all(['back','front'].map(layer)).catch(() => null),
        location.protocol === 'file:' ? null : load('media/depth/' + id + '.png').catch(() => null),
        image.decode().catch(() => {})
      ]);
      if (version !== revision || !scene.isConnected || reduceMotion) return;
      if (!pair && !relief) return;
      let photo = pair ? pair[0] : await load(`media/uhd/${id}-${assetWidth}.webp`).catch(() => image);
      if (version !== revision || !scene.isConnected || reduceMotion) return;
      if (location.protocol !== 'file:') renderer ??= createRenderer();
      const surfaceImage = renderer ? canvas : fallback;
      let resident=false;
      let upgrading=false;
      async function sharpen() {
        // Cover and product compositions can extend well beyond the viewport.
        // Pick a source tier for the image's rendered width, including its zoom.
        const width=targetWidth(sourceFactor(photo,composition));
        if (!visible || upgrading || width<=assetWidth) return;
        upgrading=true;
        try {
          const nextPair=pair ? await Promise.all(['back','front'].map(name=>load(`media/uhd/${id}-${name}-${width}.webp`))) : null;
          const nextPhoto=nextPair ? nextPair[0] : await load(`media/uhd/${id}-${width}.webp`);
          if (version!==revision || !scene.isConnected) return;
          pair=nextPair;
          photo=nextPhoto;
          assetWidth=width;
          resident=false;
          if (pair && !framed) plate.style.backgroundImage=`url("${photo.src}")`;
          if (!renderer) {
            const sources=framed && pair ? pair : [pair?.[1] || photo];
            [...fallback.children].forEach((element,i)=>{ element.src=sources[i].src });
          }
          if (visible) paint();
        } catch { /* Retain the already decoded scene if the larger tier fails. */ }
        finally {
          upgrading=false;
          if (assetWidth===width) sharpen();
        }
      }
      function upload() {
        if (renderer && !resident) {
          renderer.load(photo,pair?.[1],depth,id,framed,archiveScene);
          resident=true;
        }
      }
      if (!renderer) {
        fallback.dataset.framed=String(framed);
        fallback.dataset.layers=pair ? 'paired' : 'depth';
        const sources = framed && pair ? pair : [pair?.[1] || photo];
        sources.forEach((source,i) => {
          const element = document.createElement('img');
          element.src=source.src;
          element.alt='';
          element.className=i ? 'scene-layer-front' : 'scene-layer-back';
          fallback.append(element);
        });
      }
      if (pair && !framed) {
        plate.style.backgroundImage = `url("${pair[0].src}")`;
        scene.append(plate);
      }
      scene.append(surfaceImage);
      controller = new AbortController();
      const options = {signal:controller.signal};
      let dx=0, dy=0, scroll=0, x=0, y=0, time=0, previous=performance.now(), visible=true;
      const surface = scene.closest('.archive') || scene;
      surface.addEventListener('pointermove', e => {
        if (e.pointerType !== 'mouse') return;
        const b = (archiveScene ? scene : surface).getBoundingClientRect();
        dx = ((e.clientX-b.left)/b.width-.5)*.42;
        dy = (.5-(e.clientY-b.top)/b.height)*.32;
        resume();
      },options);
      surface.addEventListener('pointerleave', () => { dx=0; dy=0; resume() }, options);
      function updateScroll() {
        if (archiveScene) {
          const distance = Math.max(1,surface.offsetHeight-innerHeight);
          const progress = Math.max(0,Math.min(1,-surface.getBoundingClientRect().top/distance));
          scroll = (progress-.5)*1.1;
        } else if (inline) {
          const box = scene.getBoundingClientRect();
          scroll = Math.max(-.55,Math.min(.55,((innerHeight-box.top)/(innerHeight+box.height)-.5)*1.1));
        } else scroll = Math.min(.65,scroller.scrollTop/Math.max(1,scene.offsetHeight)*.9);
      }
      scroller.addEventListener('scroll', () => { updateScroll(); resume() },{...options,passive:true});
      const title = scene.querySelector('h2');
      let composition, portrait;
      function measure() {
        portrait = matchMedia('(max-width: 700px)').matches;
        composition = compositionForScene();
        if (portrait && !framed && pair && title && !inline) {
          const box = surfaceImage.getBoundingClientRect();
          const heading = title.getBoundingClientRect();
          // On phones, keep the photographed lower edge above all but a shallow
          // overlap at the top of the first line. Multiline names stay readable.
          const bottom = {'ford':.854,'chargelink':.821,'fighting-stereotypes':.858}[id] || 1;
          composition[3] = Math.min(composition[3],
            (heading.top-box.top)/box.height + .025 - (bottom-.5)*composition[0]);
        }
        sharpen();
      }
      const sizing = new ResizeObserver(() => {
        measure();
        updateScroll();
        if (visible) resume();
      });
      if (title) sizing.observe(title);
      sizing.observe(surfaceImage);
      controller.signal.addEventListener('abort', () => sizing.disconnect());
      // Moving a window between displays can change DPR without changing its box.
      window.addEventListener('resize',() => {
        measure();
        updateScroll();
        if (visible) resume();
      },options);
      measure();
      updateScroll();
      y=scroll;
      function paint() {
        const entrance = inline ? 0 : Math.exp(-time*1.8);
        const cameraX=x+.25*entrance, cameraY=y-.15*entrance;
        if (renderer) {
          upload();
          renderer.draw(cameraX,cameraY,1-entrance,composition);
        } else {
          const w=surfaceImage.clientWidth, h=surfaceImage.clientHeight;
          const [width,height,px,py]=geometry(w,h,photo.naturalWidth/photo.naturalHeight,composition,framed,archiveScene);
          [...fallback.children].forEach((element,i) => {
            const factor=framed ? (pair ? (i ? .13 : .01) : .065) : .27;
            const zoom=framed ? 1+.018*(1-entrance) : 1+.056*(1-entrance);
            Object.assign(element.style,{width:`${width*w}px`,height:`${height*h}px`,
              left:`${(1+px-width)*w/2}px`,top:`${(1-py-height)*h/2}px`,maskImage:'none',translate:'none',
              transform:`translate3d(${cameraX*factor*w/2}px,${-cameraY*factor*h/2}px,0) scale(${zoom})`});
          });
        }
        if (!framed) plate.style.transform = `scale(1.06) translate(${-x*8}px,${y*8}px)`;
        surfaceImage.dataset.ready='true';
        scene.dataset.sceneReady='true';
      }
      function tick(now) {
        frame=null;
        if (version !== revision || !visible || document.hidden || (inline && dialog.open)) return;
        frame=requestAnimationFrame(tick);
        if (now-previous < 30) return;
        const elapsed=now-previous;
        time += Math.min(50,elapsed)*.001;
        previous = now;
        const damping=1-Math.exp(-elapsed*.00384);
        x += (dx-x)*damping;
        y += (dy+scroll-y)*damping;
        const settled=Math.abs(dx-x)+Math.abs(dy+scroll-y)<.0002;
        if (settled) { x=dx; y=dy+scroll }
        paint();
        // Settle completely at rest: scroll response is distinguishable from
        // ambient animation, and a static UHD frame consumes no draw loop.
        if (settled && (inline || time>5)) {
          cancelAnimationFrame(frame);
          frame=null;
        }
      }
      function resume() {
        if (frame) return;
        previous=performance.now()-32;
        frame=requestAnimationFrame(tick);
      }
      const observer = new IntersectionObserver(([entry]) => {
        visible=entry.isIntersecting;
        if (visible) {
          updateScroll();
          sharpen();
          // Restore the frame when the scene comes back into view.
          if (renderer && !resident) paint();
          resume();
        }
        else {
          cancelAnimationFrame(frame);
          frame=null;
          if (resident) { renderer.release(); resident=false }
        }
      });
      observer.observe(scene);
      controller.signal.addEventListener('abort', () => observer.disconnect());
      document.addEventListener('visibilitychange',resume,options);
      if (inline && !archiveScene) window.addEventListener('backgroundchange',resume,options);
      if (inline) dialog.addEventListener('close',resume,options);
      canvas.addEventListener('webglcontextlost', e => {
        e.preventDefault();
        renderer=null;
        stop();
      },options);
      reduced.addEventListener('change', () => {
        if (reduceMotion) stop();
      },options);
      visible=scene.getBoundingClientRect().bottom>0 && scene.getBoundingClientRect().top<innerHeight;
      if (visible) paint();
      resume();
    } catch (error) {
      if (version === revision) { stop(); console.warn('Using project still',error) }
    }
  }
  return {mount,stop};
}
const projectScene = createProjectScene();
