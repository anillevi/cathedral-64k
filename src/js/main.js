// Epoch 7 Main WebGL2 Engine: 4-Pass HDR FBO Pipeline (Scene -> Half-Res Separable Bloom H/V -> Post FX)
(function () {
  const BYTE_COUNT = __BYTES__;
  const c = document.getElementById('c');
  const o = document.getElementById('o');
  const ctx2d = o.getContext('2d');
  const gate = document.getElementById('gate');
  const hud = document.getElementById('hud');
  const bPlay = document.getElementById('bPlay');
  const bMute = document.getElementById('bMute');
  const bHud = document.getElementById('bHud');
  const bFs = document.getElementById('bFs');
  const scrub = document.getElementById('scrub');
  const elAct = document.getElementById('act');
  const elTm = document.getElementById('tm');
  const elFps = document.getElementById('fps');
  const sr = document.getElementById('sr');

  const params = new URLSearchParams(location.search);
  const seekParam = params.has('t') ? parseFloat(params.get('t')) : null;
  const auditMode = params.get('audit') === '1' || seekParam !== null;

  const gl = c.getContext('webgl2', { antialias: false, preserveDrawingBuffer: true, powerPreference: 'high-performance' });
  if (!gl) { console.error('WebGL2 unavailable'); return; }
  const hasFloat = !!gl.getExtension('EXT_color_buffer_float');

  function compile(type, src) {
    const sh = gl.createShader(type);
    gl.shaderSource(sh, src);
    gl.compileShader(sh);
    if (!gl.getShaderParameter(sh, gl.COMPILE_STATUS)) {
      console.error('Shader error:', gl.getShaderInfoLog(sh));
      throw new Error(gl.getShaderInfoLog(sh));
    }
    return sh;
  }

  function link(vs, fs) {
    const p = gl.createProgram();
    gl.attachShader(p, compile(gl.VERTEX_SHADER, vs));
    gl.attachShader(p, compile(gl.FRAGMENT_SHADER, fs));
    gl.linkProgram(p);
    if (!gl.getProgramParameter(p, gl.LINK_STATUS)) {
      console.error('Link error:', gl.getProgramInfoLog(p));
      throw new Error(gl.getProgramInfoLog(p));
    }
    return p;
  }

  const uLocs = (p, ks) => { const m = {}; ks.forEach(k => (m[k] = gl.getUniformLocation(p, k))); return m; };
  const sKeys = ['uRes','uTime','uActT','uAudio1','uAudio2','uCamPos','uCamTgt','uCamRoll','uFov'];
  const progActs = [0,1,2,3,4].map(i => {
    const fs = SHADER_SCENE_FRAG.replace('#version 300 es\n', '#version 300 es\n#define ACT_ID ' + i + '\n');
    const p = link(SHADER_QUAD_VERT, fs);
    return { p, u: uLocs(p, sKeys) };
  });
  const progBloom = link(SHADER_QUAD_VERT, SHADER_BLOOM_FRAG);
  const progPost  = link(SHADER_QUAD_VERT, SHADER_POST_FRAG);
  const vao = gl.createVertexArray();

  const uB = uLocs(progBloom, ['uTex','uDir','uPass']);
  const uP = uLocs(progPost,  ['uTex','uBloom','uRes','uTime','uEnergy','uKick','uAct']);

  let rtScene = null, rtBlmA = null, rtBlmB = null, fbW = 0, fbH = 0, bW = 0, bH = 0;

  function makeRT(w, h) {
    const tex = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, tex);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    gl.texImage2D(gl.TEXTURE_2D, 0, hasFloat ? gl.RGBA16F : gl.RGBA8, w, h, 0, gl.RGBA, hasFloat ? gl.HALF_FLOAT : gl.UNSIGNED_BYTE, null);
    const fbo = gl.createFramebuffer();
    gl.bindFramebuffer(gl.FRAMEBUFFER, fbo);
    gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, tex, 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return { fbo, tex };
  }

  function freeRT(rt) {
    if (!rt) return;
    gl.deleteTexture(rt.tex);
    gl.deleteFramebuffer(rt.fbo);
  }

  function resize() {
    const dpr = auditMode ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
    const w = Math.max(2, Math.floor(window.innerWidth * dpr));
    const h = Math.max(2, Math.floor(window.innerHeight * dpr));
    if (c.width === w && c.height === h && rtScene) return;
    c.width = o.width = fbW = w;
    c.height = o.height = fbH = h;
    bW = Math.max(2, w >> 1);
    bH = Math.max(2, h >> 1);
    freeRT(rtScene); freeRT(rtBlmA); freeRT(rtBlmB);
    rtScene = makeRT(fbW, fbH);
    rtBlmA  = makeRT(bW, bH);
    rtBlmB  = makeRT(bW, bH);
  }

  const synth = new SoundEngine();
  let curT = seekParam !== null ? clamp(seekParam, 0, DURATION) : 0;
  let playing = false, playStartPerf = 0, playOffset = 0;
  let hudVisible = !auditMode, lastFramePerf = performance.now(), fpsSmooth = 60, lastRenderMs = 0;
  const pxSync = new Uint8Array(4);

  function setHud(vis) {
    hudVisible = vis;
    hud.classList.toggle('off', !vis);
    bHud.setAttribute('aria-pressed', String(vis));
  }

  function renderFrame(t) {
    resize();
    const tStart = performance.now();
    const tc = clamp(t, 0, DURATION);
    const info = getActInfo(tc);
    const env = getAudioEnvelopes(tc);
    if (playing && !auditMode) {
      const live = synth.sampleLiveBands();
      if (live) {
        env.bass = env.bass * 0.65 + live.sub * 0.55;
        env.arp = env.arp * 0.70 + live.hi * 0.50;
        env.energy = clamp(env.energy * 0.75 + (live.sub + live.mid + live.hi) * 0.22, 0, 1.25);
      }
    }
    const cam = getCamera(tc, env);

    gl.bindVertexArray(vao);

    // Pass 1: Specialized Per-Act HDR Raymarched Scene
    const actProg = progActs[info.act];
    const uS = actProg.u;
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtScene.fbo);
    gl.viewport(0, 0, fbW, fbH);
    gl.useProgram(actProg.p);
    gl.uniform2f(uS.uRes, fbW, fbH);
    gl.uniform1f(uS.uTime, tc);
    gl.uniform1f(uS.uActT, info.actT);
    gl.uniform4f(uS.uAudio1, env.kick, env.snare, env.bass, env.arp);
    gl.uniform4f(uS.uAudio2, env.pad, env.lead, env.energy, env.beatPhase);
    gl.uniform3f(uS.uCamPos, cam.pos[0], cam.pos[1], cam.pos[2]);
    gl.uniform3f(uS.uCamTgt, cam.tgt[0], cam.tgt[1], cam.tgt[2]);
    gl.uniform1f(uS.uCamRoll, cam.roll);
    gl.uniform1f(uS.uFov, cam.fov);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 2: Half-Res Bright Extract + Horizontal Gaussian Bloom
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtBlmA.fbo);
    gl.viewport(0, 0, bW, bH);
    gl.useProgram(progBloom);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, rtScene.tex);
    gl.uniform1i(uB.uTex, 0);
    gl.uniform2f(uB.uDir, 1.0 / bW, 0.0);
    gl.uniform1f(uB.uPass, 0.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 3: Half-Res Vertical Gaussian Bloom
    gl.bindFramebuffer(gl.FRAMEBUFFER, rtBlmB.fbo);
    gl.bindTexture(gl.TEXTURE_2D, rtBlmA.tex);
    gl.uniform2f(uB.uDir, 0.0, 1.0 / bH);
    gl.uniform1f(uB.uPass, 1.0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    // Pass 4: Final Post-Processing Composite (FXAA-lite + CA + Bloom + ACES + Film Grain)
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    gl.viewport(0, 0, fbW, fbH);
    gl.useProgram(progPost);
    gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, rtScene.tex); gl.uniform1i(uP.uTex, 0);
    gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, rtBlmB.tex);  gl.uniform1i(uP.uBloom, 1);
    gl.uniform2f(uP.uRes, fbW, fbH);
    gl.uniform1f(uP.uTime, tc);
    gl.uniform1f(uP.uEnergy, env.energy);
    gl.uniform1f(uP.uKick, env.kick);
    gl.uniform1f(uP.uAct, info.act);
    gl.drawArrays(gl.TRIANGLES, 0, 3);

    if (auditMode) {
      gl.finish();
      gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, pxSync);
    }
    lastRenderMs = performance.now() - tStart;

    drawOverlay(ctx2d, o.width, o.height, tc, info, BYTE_COUNT);

    elAct.textContent = info.roman;
    elTm.textContent = tc.toFixed(1).padStart(4, '0');
    scrub.value = tc.toFixed(2);
    return lastRenderMs;
  }

  function startPlay(fromT) {
    curT = clamp(fromT, 0, DURATION);
    if (curT >= DURATION - 0.05) curT = 0;
    gate.classList.add('off');
    playing = true;
    playOffset = curT;
    playStartPerf = performance.now();
    bPlay.textContent = 'PAUSE';
    bPlay.setAttribute('aria-pressed', 'true');
    synth.start(curT);
    sr.textContent = 'Playback started';
  }

  function pausePlay() {
    playing = false;
    synth.stop();
    bPlay.textContent = 'PLAY';
    bPlay.setAttribute('aria-pressed', 'false');
    sr.textContent = 'Playback paused';
  }

  function togglePlay() { if (playing) pausePlay(); else startPlay(curT); }

  if (!('focusGroup' in HTMLElement.prototype)) {
    const items = Array.from(hud.querySelectorAll('button,input'));
    items.forEach((el, i) => (el.tabIndex = i ? -1 : 0));
    hud.addEventListener('focusin', (e) => {
      if (items.includes(e.target)) items.forEach(el => (el.tabIndex = el === e.target ? 0 : -1));
    });
    hud.addEventListener('keydown', (e) => {
      if (e.target === scrub) return;
      const idx = items.indexOf(document.activeElement);
      if (idx < 0) return;
      let next = -1;
      if (e.key === 'ArrowRight') next = (idx + 1) % items.length;
      else if (e.key === 'ArrowLeft') next = (idx - 1 + items.length) % items.length;
      else if (e.key === 'Home') next = 0;
      else if (e.key === 'End') next = items.length - 1;
      if (next >= 0) { e.preventDefault(); items[next].focus(); }
    });
  }

  document.getElementById('start').addEventListener('click', () => startPlay(curT));
  gate.addEventListener('click', (e) => { if (e.target === gate) startPlay(curT); });
  bPlay.addEventListener('click', togglePlay);
  bMute.addEventListener('click', () => {
    const m = !synth.muted;
    synth.setMuted(m);
    bMute.setAttribute('aria-pressed', String(m));
    bMute.textContent = m ? 'MUTE' : 'SND';
  });
  bHud.addEventListener('click', () => setHud(!hudVisible));
  bFs.addEventListener('click', () => {
    if (!document.fullscreenElement) document.documentElement.requestFullscreen?.().catch(() => {});
    else document.exitFullscreen?.().catch(() => {});
  });
  scrub.addEventListener('input', () => {
    curT = clamp(parseFloat(scrub.value), 0, DURATION);
    if (playing) startPlay(curT); else renderFrame(curT);
  });

  window.addEventListener('keydown', (e) => {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'Space') { e.preventDefault(); togglePlay(); }
    else if (e.key === 'h' || e.key === 'H') setHud(!hudVisible);
    else if (e.key === 'm' || e.key === 'M') bMute.click();
    else if (e.key === 'f' || e.key === 'F') bFs.click();
    else if (e.key === 'ArrowRight') { curT = clamp(curT + 3, 0, DURATION); if (playing) startPlay(curT); else renderFrame(curT); }
    else if (e.key === 'ArrowLeft') { curT = clamp(curT - 3, 0, DURATION); if (playing) startPlay(curT); else renderFrame(curT); }
  });
  window.addEventListener('resize', () => { if (!playing) renderFrame(curT); });

  function loop(now) {
    const dt = Math.max(1, now - lastFramePerf);
    lastFramePerf = now;
    fpsSmooth = fpsSmooth * 0.9 + (1000 / dt) * 0.1;
    elFps.textContent = Math.round(fpsSmooth);
    if (playing) {
      curT = playOffset + (now - playStartPerf) / 1000;
      if (curT >= DURATION) { curT = DURATION; renderFrame(curT); pausePlay(); }
      else renderFrame(curT);
    }
    requestAnimationFrame(loop);
  }

  window.__D = {
    seek(t) {
      playing = false;
      curT = clamp(t, 0, DURATION);
      gate.classList.add('off');
      setHud(false);
      const ms = renderFrame(curT);
      return { t: curT, act: getActInfo(curT).act, renderMs: ms, w: c.width, h: c.height };
    },
    offline(sr) { return synth.renderOffline(sr || 44100); },
    stats() { return { bytes: BYTE_COUNT, duration: DURATION, w: c.width, h: c.height, renderMs: lastRenderMs }; }
  };

  setHud(hudVisible);
  if (auditMode) {
    gate.classList.add('off');
    renderFrame(curT);
    window.__DEMO_READY__ = true;
  } else {
    renderFrame(curT);
    requestAnimationFrame(loop);
  }
})();
