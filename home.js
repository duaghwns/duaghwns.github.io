'use strict';
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const smooth = (a, b, v) => { v = clamp((v - a) / (b - a)); return v * v * (3 - 2 * v); };
  const root = document.documentElement;
  const still = document.documentElement.dataset.motion ? document.documentElement.dataset.motion === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = { paper: '#f2f2f0', dark: '#0e0e0e' };
  const pageTop = el => el.getBoundingClientRect().top + scrollY;

  /* ---------- 화면에 보이는 것만 그리는 공통 루프 ---------- */
  const tasks = new Set();
  let raf = 0, last = 0;
  const loop = now => {
    raf = 0;
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now;
    for (const t of [...tasks]) if (t(now / 1000, dt) === false) tasks.delete(t);
    if (tasks.size && !raf) raf = requestAnimationFrame(loop);
  };
  const run = t => { tasks.add(t); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };
  const whileVisible = (el, task, margin = '0px') => new IntersectionObserver(es => {
    for (const e of es) e.isIntersecting ? run(task) : tasks.delete(task);
  }, { rootMargin: margin }).observe(el);

  /* ---------- 첫 화면: 망점으로 인쇄된 이름과 루페 ---------- */
  const hero = $('.hero'), heroPin = $('.hero-pin'), heroCopy = $('.hero-copy');
  const heroP = () => clamp(scrollY / Math.max(1, hero.offsetHeight - innerHeight));

  const FRAG = `#version 300 es
  precision highp float;
  uniform vec2 uRes; uniform float uDpr, uP, uIntro, uCell, uSoft; uniform vec3 uLens; uniform vec4 uRip[3]; uniform vec3 uShot; uniform vec2 uAsp; uniform vec4 uBox;
  uniform sampler2D uText, uA, uB; out vec4 o;
  const vec3 PAPER = vec3(.949, .949, .941), INK = vec3(.055);
  float txt(vec2 p, float lod) { return textureLod(uText, p / uRes, lod).r; }
  vec2 fit(vec2 p, float a) { vec2 v = (p - uBox.xy) / uBox.zw; float r = uBox.z / uBox.w; if (r > a) v.y = (v.y - .5) * a / r + .5; else v.x = (v.x - .5) * r / a + .5; return v; }
  void main() {
    vec2 f = vec2(gl_FragCoord.x, uRes.y - gl_FragCoord.y), off = vec2(0.);
    for (int i = 0; i < 3; i++) {                                  // 현상액 물결
      vec2 d = f - uRip[i].xy; float L = length(d) + .001, x = L - uRip[i].z * 560. * uDpr, s = 80. * uDpr;
      off += d / L * sin(x / (20. * uDpr)) * exp(-x * x / (s * s)) * exp(-uRip[i].z * 1.5) * uRip[i].w * 15. * uDpr;
    }
    mat2 R = mat2(.70711, .70711, -.70711, .70711);
    vec2 q = f + off, g = R * q / uCell, id = floor(g) + .5, c = transpose(R) * id * uCell;
    float d = length(g - id), aa = .8 / uCell;
    float lod = mix(7., uSoft, uIntro) + uP * 2.6;
    float cov = smoothstep(.34, .97, txt(c, lod)) * smoothstep(0., .5, uIntro) * (1. - smoothstep(.45, .95, uP));
    float r = sqrt(cov) * .76, ink = smoothstep(r + aa, r - aa, d) * step(.012, cov);
    float rise = clamp((uP * 1.8 - (1. - c.y / uRes.y)) / .8, 0., 1.), rr = rise * .76;
    vec3 col = mix(PAPER, INK, smoothstep(rr + aa, rr - aa, d) * step(.004, rise));   // 아래에서 암실이 차오르고
    col = mix(col, mix(INK, PAPER, step(.5, rise)), ink);                              // 이름은 흰 망점으로 뒤집힌다
    vec2 ld = f - uLens.xy; float ln = length(ld) / max(uLens.z, 1.), px = 1. / max(uLens.z, 1.);
    if (uLens.z > 2.) {                                            // 루페 안: 또렷한 글자, 그 안에 컬러 사진
      vec2 z = uLens.xy + ld * (.74 + .2 * ln * ln) + off;
      vec3 a = texture(uA, fit(z, uAsp.x), -.4).rgb, b = texture(uB, fit(z, uAsp.y), -.4).rgb;
      vec3 ph = mix(a, b, smoothstep(uShot.z + 2., uShot.z - 2., length(f - uShot.xy)));
      vec3 inside = mix(vec3(1.), ph, smoothstep(.35, .65, txt(z, 0.)));
      inside *= 1. - .22 * smoothstep(.8, 1., ln);
      col = mix(col, inside, smoothstep(1. + px, 1. - px, ln));
      float w = 2.2 * uDpr * px;
      col = mix(col, INK, smoothstep(w + px, w - px, abs(ln - 1.)));
    }
    o = vec4(col, 1.);
  }`;

  function startHero() {
    const cv = $('.hero-canvas'), gl = cv.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'low-power' });
    if (!gl) return false;
    const sh = (type, src) => { const s = gl.createShader(type); gl.shaderSource(s, src); gl.compileShader(s); if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(s)); return s; };
    const pr = gl.createProgram();
    gl.attachShader(pr, sh(gl.VERTEX_SHADER, '#version 300 es\nvoid main(){vec2 p=vec2(gl_VertexID==1?3.:-1.,gl_VertexID==2?3.:-1.);gl_Position=vec4(p,0.,1.);}'));
    gl.attachShader(pr, sh(gl.FRAGMENT_SHADER, FRAG)); gl.linkProgram(pr);
    if (!gl.getProgramParameter(pr, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(pr));
    gl.useProgram(pr); gl.bindVertexArray(gl.createVertexArray());
    const U = n => gl.getUniformLocation(pr, n);
    const u = { res: U('uRes'), dpr: U('uDpr'), p: U('uP'), intro: U('uIntro'), cell: U('uCell'), soft: U('uSoft'), lens: U('uLens'), rip: U('uRip'), shot: U('uShot'), asp: U('uAsp'), box: U('uBox') };
    ['uText', 'uA', 'uB'].forEach((n, i) => gl.uniform1i(U(n), i));

    const tex = () => { const t = gl.createTexture(); gl.bindTexture(gl.TEXTURE_2D, t); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([40, 30, 28, 255])); for (const k of [gl.TEXTURE_WRAP_S, gl.TEXTURE_WRAP_T]) gl.texParameteri(gl.TEXTURE_2D, k, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR); return t; };
    const textTex = tex(), shot1 = (file, large, asp) => ({ file, large, asp, tex: tex(), state: 0 });
    // 가로 화면은 가로 사진, 세로 화면(휴대폰)은 세로 사진
    const sets = {
      wide: [['17', 1], ['32', 1], ['terrace', 1], ['31', 2], ['11', 2], ['05', 0], ['28', 2], ['01', 2], ['palace', 1]].map(([n, big]) => // 2: 사진 페이지의 큰 파일을 같이 쓴다
        shot1(`lens-${n}`, big && (big === 2 ? `portfolio/photography/frame-${n}-large` : `home/lens-${n}-large`), 1.5)),
      tall: Array.from({ length: 9 }, (_, i) => { const n = `tall-${String(i + 1).padStart(2, '0')}`; return shot1(n, `home/${n}-large`, 2 / 3); })
    };
    let shots = heroPin.clientWidth < heroPin.clientHeight ? sets.tall : sets.wide;
    // 지나간 사진은 그래픽 메모리에서 내린다(다시 나올 때는 브라우저에 저장된 파일을 쓴다)
    const drop = s => {
      if (s.state !== 2) return; s.state = 0; s.sharp = false;
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.deleteTexture(s.tex); s.tex = tex();
    };
    const put = async (s, file) => {
      const im = await createImageBitmap(await (await fetch(`/assets/${file}.webp`)).blob());
      gl.activeTexture(gl.TEXTURE3); gl.bindTexture(gl.TEXTURE_2D, s.tex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, im);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      s.asp = im.width / im.height; s.px = im.width; s.state = 2; im.close(); if (still) frame(0, 1);
    };
    // 사진을 까는 자리: 가로 화면은 화면 전체, 세로 화면은 이름 크기(세로 사진 한 장이 이름 안에 다 들어온다)
    const area = () => shots === sets.tall ? [name.x, name.y, name.w, name.h] : [0, 0, W, H];
    // 중간 크기를 먼저 보여 주고, 화면에 나온 사진이 더 크게 깔릴 때만 큰 파일로 바꿔 끼운다(데이터 절약 모드에서는 중간 크기만)
    const sharpen = s => {
      layout(); if (!s.large || s.sharp || s.state !== 2 || navigator.connection?.saveData) return;
      const [, , w, h] = area(); if (Math.max(w, h * s.asp) * dpr * 1.35 <= s.px) return; // 루페가 1.35배로 키운다
      s.sharp = true; put(s, s.large).catch(() => { s.sharp = false; });
    };
    const load = s => s.state ? s.wait : s.wait = (async () => {
      s.state = 1; try { await put(s, `home/${s.file}`); } catch { s.state = 0; return; }
      if (s === shots[next]) sharpen(s);
    })();
    const begin = () => { load(shots[0]); if (!still) setTimeout(() => load(shots[(next + 1) % shots.length]), 2500); };

    let W = 0, H = 0, dpr = 1, name = null;
    const layout = () => {
      const w = heroPin.clientWidth, h = heroPin.clientHeight, d = Math.min(devicePixelRatio || 1, 2);
      if (w === W && h === H && d === dpr && name) return;
      W = w; H = h; dpr = d; cv.width = Math.round(w * d); cv.height = Math.round(h * d);
      // 이름이 들어갈 자리: 메뉴 아래부터 소개 글 위까지
      const cs = getComputedStyle(heroPin), padX = parseFloat(cs.paddingLeft), top = parseFloat(cs.paddingTop);
      const box = { x: padX, y: top, w: w - padX * 2, h: heroCopy.offsetTop - top };
      const tall = w < h, set = tall ? sets.tall : sets.wide;
      if (set !== shots) { shots.forEach(drop); shots = set; cur = next = 0; begin(); } // 휴대폰을 돌리면 사진도 바꾼다
      const chars = [...'염호준'], gap = Math.max(4, w * .008);
      const s = .5 * d, tc = document.createElement('canvas'); tc.width = Math.max(2, Math.round(w * s)); tc.height = Math.max(2, Math.round(h * s));
      const c = tc.getContext('2d'); c.fillStyle = '#000'; c.fillRect(0, 0, tc.width, tc.height); c.fillStyle = '#fff'; c.scale(s, s);
      c.font = '400 200px "Gasoek Name", sans-serif'; c.textBaseline = 'alphabetic';
      // 가로 화면은 한 줄, 세로 화면은 '염 / 호준' 두 줄
      const cw = (box.w - gap * 2) / 3, ch = Math.min(box.h, cw * 1.45), half = (box.w - gap) / 2, line = gap * 3, row = (Math.min(box.h, box.w * 1.75) - line) / 2;
      const rects = tall ? [[0, 0, box.w, row], [0, row + line, half, row], [half + gap, row + line, half, row]] : [0, 1, 2].map(i => [i * (cw + gap), 0, cw, ch]);
      chars.forEach((k, i) => {
        const m = c.measureText(k), gw = m.actualBoundingBoxLeft + m.actualBoundingBoxRight, gh = m.actualBoundingBoxAscent + m.actualBoundingBoxDescent;
        const [rx, ry, rw, rh] = rects[i]; c.save(); c.translate(box.x + rx, box.y + ry); c.scale(rw / gw, rh / gh);
        c.fillText(k, m.actualBoundingBoxLeft, m.actualBoundingBoxAscent); c.restore();
      });
      name = { x: box.x, y: box.y, w: box.w, h: tall ? row * 2 + line : ch };
      gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, textTex); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, tc);
      gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
      sharpen(shots[next]);
    };

    const lens = { x: 0, y: 0, tx: 0, ty: 0, seen: -99, ready: false }, rips = [0, 1, 2].map(() => ({ x: 0, y: 0, t: -99 }));
    let cur = 0, next = 0, shot = { x: 0, y: 0, t: -99 }, born = 0, clock = 0, ri = 0, moved = 0;
    const ripple = (x, y) => { rips[ri++ % 3] = { x, y, t: clock }; };
    const local = e => { const b = heroPin.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
    if (!still) {
      heroPin.addEventListener('pointermove', e => {
        const [x, y] = local(e); moved += Math.hypot(x - lens.tx, y - lens.ty); lens.tx = x; lens.ty = y; lens.seen = clock;
        if (moved > 520) { moved = 0; ripple(x, y); }
      }, { passive: true });
      heroPin.addEventListener('click', e => {
        if (e.target.closest('a') || cur !== next) return;
        const [x, y] = local(e), n = (cur + 1) % shots.length, s = shots[n];
        ripple(x, y); lens.tx = x; lens.ty = y; lens.seen = clock;
        const turn = () => { if (cur !== next || (cur + 1) % shots.length !== n || shots[n] !== s || s.state !== 2) return; next = n; shot = { x, y, t: clock }; sharpen(s); load(shots[(n + 1) % shots.length]); };
        s.state === 2 ? turn() : load(s).then(turn); // 아직 받는 중이면 다 받는 대로 바꾼다
      });
    }
    begin();

    function frame(now, dt) {
      layout(); clock = now; if (!born) born = now;
      const p = still ? 0 : heroP(), intro = still ? 1 : smooth(0, 1.5, now - born);
      const idle = now - lens.seen > 3.2;
      if (idle) { lens.tx = name.x + name.w * (.5 + .3 * Math.sin(now * .42 + .9)); lens.ty = name.y + name.h * (.52 + .26 * Math.sin(now * .61)); }
      if (still || !lens.ready) { lens.x = still ? name.x + name.w * .5 : lens.tx; lens.y = still ? name.y + name.h * .5 : lens.ty; lens.ready = true; }
      const k = 1 - Math.exp(-dt * (idle ? 1.6 : 9)); lens.x += (lens.tx - lens.x) * (still ? 0 : k); lens.y += (lens.ty - lens.y) * (still ? 0 : k);
      const R = clamp(Math.min(W, H) * .2, 76, 210) * smooth(.45, 1, intro) * (1 - smooth(.08, .42, p));
      const age = now - shot.t, rad = cur === next ? -10 : age * 900;
      if (cur !== next && rad > Math.hypot(lens.x - shot.x, lens.y - shot.y) + R) { // 루페 안이 다 바뀌면 끝. 바로 또 누를 수 있다
        cur = next; shots.forEach((s, i) => { if (i !== cur && i !== (cur + 1) % shots.length) drop(s); }); }
      gl.viewport(0, 0, cv.width, cv.height);
      gl.activeTexture(gl.TEXTURE1); gl.bindTexture(gl.TEXTURE_2D, shots[cur].tex);
      gl.activeTexture(gl.TEXTURE2); gl.bindTexture(gl.TEXTURE_2D, shots[next].tex);
      gl.uniform2f(u.res, cv.width, cv.height); gl.uniform1f(u.dpr, dpr); gl.uniform1f(u.p, p); gl.uniform1f(u.intro, intro);
      const cell = clamp(W / 200, 4, 7.5) * dpr; gl.uniform1f(u.cell, cell); gl.uniform1f(u.soft, Math.log2(cell * .62)); gl.uniform3f(u.lens, lens.x * dpr, lens.y * dpr, R * dpr);
      gl.uniform4fv(u.rip, rips.flatMap(r => [r.x * dpr, r.y * dpr, Math.min(9, now - r.t), now - r.t < 4 ? 1 : 0]));
      gl.uniform3f(u.shot, shot.x * dpr, shot.y * dpr, (cur === next ? -10 : rad) * dpr); gl.uniform2f(u.asp, shots[cur].asp, shots[next].asp); gl.uniform4f(u.box, ...area().map(v => v * dpr));
      gl.drawArrays(gl.TRIANGLES, 0, 3);
      heroCopy.style.opacity = 1 - smooth(.06, .3, p); heroCopy.style.visibility = p > .3 ? 'hidden' : '';
    }
    cv.addEventListener('webglcontextlost', () => { tasks.delete(frame); root.classList.remove('gl'); });
    root.classList.add('gl', 'gl-on');
    document.fonts.addEventListener('loadingdone', () => { name = null; if (still) frame(0, 1); }); // 글꼴이 늦게 와도 이름을 다시 그린다
    if (still) { frame(0, 1); addEventListener('resize', () => frame(0, 1)); } else { frame(performance.now() / 1000, 0); whileVisible(hero, frame); } // 첫 장을 바로 그려 빈 캔버스가 까맣게 비치지 않게 한다
    return true;
  }
  document.fonts.load('200px "Gasoek Name"', '염호준').catch(() => {}).then(() => { try { if (!startHero()) root.classList.remove('gl'); } catch (e) { root.classList.remove('gl'); console.warn(e); } });

  /* ---------- 문장: 읽는 만큼 진해진다 ---------- */
  const say = $('[data-words]');
  if (!still) say.innerHTML = say.textContent.trim().split(/\s+/).map(w => `<span>${w}</span>`).join(' ');
  const words = $$('span', say);

  /* ---------- 망점 경계 ---------- */
  const drawEdges = () => $$('.edge').forEach(cv => {
    const w = cv.clientWidth, h = cv.clientHeight, d = Math.min(devicePixelRatio || 1, 2), g = cv.getContext('2d'), c = clamp(w / 70, 12, 20);
    if (cv.dataset.size === w + 'x' + h) return; cv.dataset.size = w + 'x' + h;
    cv.width = w * d; cv.height = h * d; g.scale(d, d); g.fillStyle = COLORS[cv.dataset.to];
    for (let r = 0, y = 0; y < h + c; r++, y = r * c / 2) {
      const rad = c * .56 * Math.pow(clamp(y / (h - c)), .85);
      for (let x = r % 2 ? c / 2 : 0; x < w + c; x += c) { g.beginPath(); g.arc(x, y, rad, 0, 7); g.fill(); }
    }
    g.fillRect(0, h - c * .5, w, c);
  });

  /* ---------- 프로그램 카드: 망점에서 컬러로 현상 ---------- */
  const programs = $('.programs'), pin = $('.programs-pin'), track = $('.track'), cards = $$('.card'), scenes = window.HomeScenes;
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  scenes.preload();
  cards.forEach((card, idx) => {
    const draw = scenes[card.dataset.app], shot = $('.shot', card), print = $('.print', card), grain = $('.grain', card);
    if (!draw) return;
    const pg = print.getContext('2d'), gg = grain.getContext('2d'), low = document.createElement('canvas'), lg = low.getContext('2d', { willReadFrequently: true });
    const m = { x: 0, y: 0, on: false }, CELL = 4;
    const touch = on => { m.on = on; };
    let w = 0, h = 0, dev = 0, seen = 0, odd = idx % 2, cw = 0, ch = 0, out = null, noise = null;
    const size = () => {
      const a = shot.clientWidth, b = shot.clientHeight; if (a === w && b === h) return; w = a; h = b;
      const d = Math.min(devicePixelRatio || 1, 2); print.width = w * d; print.height = h * d; pg.setTransform(d, 0, 0, d, 0, 0);
      cw = grain.width = low.width = Math.max(1, Math.ceil(w / CELL)); ch = grain.height = low.height = Math.max(1, Math.ceil(h / CELL)); lg.setTransform(cw / w, 0, 0, ch / h, 0, 0);
      out = gg.createImageData(cw, ch); noise = new Float32Array(cw * ch);
      for (let i = 0; i < noise.length; i++) { const x = i % cw / cw - .5, y = Math.floor(i / cw) / ch - .5; noise[i] = .55 * Math.random() + .45 * Math.min(1, Math.hypot(x, y) * 1.45); }
    };
    const paint = (g, t) => { g.save(); draw(g, w, h, t, m); g.restore(); };
    const tick = (now, dt) => {
      size(); if (!w || !h) return;
      if (still) { dev = 1; paint(pg, 4.4); grain.style.display = 'none'; return false; }
      const b = shot.getBoundingClientRect(), inView = Math.min(innerWidth, b.right) - Math.max(0, b.left) > b.width * .55 && Math.min(innerHeight, b.bottom) - Math.max(0, b.top) > b.height * .5;
      if (inView && !seen) seen = now + .45 + Math.max(0, b.left / innerWidth) * .8;
      if (seen && now > seen) dev = Math.min(1, dev + dt / (m.on ? .7 : 1.7));
      odd ^= 1; if (odd && !m.on && !(dev > 0 && dev < 1)) return; // 가만히 있는 카드는 절반 속도로
      const t = now + idx * 1.7;
      if (dev > 0) paint(pg, t);
      if (dev === 1) { grain.style.display = 'none'; return; }
      paint(lg, t);
      const s = lg.getImageData(0, 0, cw, ch).data, o = out.data, reveal = dev * 1.02;
      for (let y = 0, i = 0, n = 0; y < ch; y++) for (let x = 0; x < cw; x++, i += 4, n++) {
        const l = (s[i] * .3 + s[i + 1] * .59 + s[i + 2] * .11) / 255, on = (l - .5) * 1.25 + .5 > (BAYER[(y & 7) * 8 + (x & 7)] + .5) / 64;
        o[i] = o[i + 1] = o[i + 2] = on ? 242 : 14; o[i + 3] = reveal > noise[n] ? 0 : 255;
      }
      gg.putImageData(out, 0, 0);
    };
    whileVisible(card, tick, '40px');
    if (still) { document.fonts.ready.then(() => setTimeout(() => run(tick), 400)); addEventListener('resize', () => run(tick)); return; }
    card.addEventListener('pointermove', e => { if (e.pointerType === 'touch') return; const b = shot.getBoundingClientRect(); m.x = clamp(e.clientX - b.left, 0, b.width); m.y = clamp(e.clientY - b.top, 0, b.height); touch(true); }, { passive: true });
    card.addEventListener('pointerleave', () => touch(false));
    // 손가락으로는 누르고 있는 동안 반응한다
    shot.addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') return; const b = shot.getBoundingClientRect(); m.x = e.clientX - b.left; m.y = e.clientY - b.top; touch(true); }, { passive: true });
    for (const n of ['pointerup', 'pointercancel']) shot.addEventListener(n, e => { if (e.pointerType === 'touch') setTimeout(() => touch(false), 900); });
  });

  /* ---------- 카드가 옆으로 흐르는 구간 ---------- */
  const now = $('.reel-now'), all = $('.reel-all'), bar = $('.reel-bar i');
  const shown = () => cards.filter(c => !c.hidden);
  let pinned = false, dist = 0, x = 0, tx = 0;
  const reel = k => { const n = shown().length; now.textContent = Math.round(k * (n - 1)) + 1; all.textContent = n; bar.style.setProperty('--x', clamp((k * (n - 1) + 1) / n)); };
  const layoutTrack = () => {
    pinned = !still && innerWidth >= 900 && innerHeight >= 460;
    programs.classList.toggle('pinned', pinned);
    if (!pinned) { track.style.transform = ''; programs.style.removeProperty('--run'); reelNative(); return; }
    dist = Math.max(0, track.scrollWidth - root.clientWidth);
    programs.style.setProperty('--run', dist + 'px'); track.scrollLeft = 0; follow(); x = tx; place();
  };
  const place = () => { track.style.transform = `translate3d(${-x}px,0,0)`; reel(dist ? x / dist : 0); };
  const follow = () => { tx = clamp(scrollY - pageTop(programs), 0, dist); };
  const glide = (_, dt) => { x += (tx - x) * (1 - Math.exp(-dt * 11)); if (Math.abs(tx - x) < .3) { x = tx; place(); return false; } place(); };
  function reelNative() { const d = track.scrollWidth - track.clientWidth; reel(d > 4 ? track.scrollLeft / d : 0); }
  track.addEventListener('scroll', () => { if (!pinned) reelNative(); }, { passive: true });
  const reveal = (card, jump) => {
    if (!card || card.hidden) return;
    if (pinned) scrollTo({ top: pageTop(programs) + clamp(card.offsetLeft - (root.clientWidth - card.offsetWidth) / 2, 0, dist), behavior: jump ? 'instant' : 'smooth' });
    else card.scrollIntoView({ behavior: jump ? 'instant' : 'smooth', inline: 'start', block: 'nearest' });
  };
  track.addEventListener('focusin', e => {
    const card = e.target.closest('.card'); if (!card || !pinned || !e.target.matches(':focus-visible')) return;
    const b = card.getBoundingClientRect(); if (b.left < 0 || b.right > root.clientWidth) reveal(card, true);
  });
  const fromHash = () => { if (location.hash.startsWith('#app-')) reveal(document.getElementById(location.hash.slice(1)), true); };
  addEventListener('hashchange', fromHash);

  /* ---------- 사용 환경으로 고르기 ---------- */
  const kinds = [['전체', null], ['Mac', ['macos']], ['Windows', ['windows']], ['휴대폰', ['ios', 'android']], ['웹', ['web']]];
  const has = (card, ids) => !ids || card.dataset.platforms.split(' ').some(p => ids.includes(p));
  // Mac용과 Windows용이 다 있는 카드는 접속한 컴퓨터에 맞는 버튼만 보인다. 환경을 고르면 그 환경의 버튼으로 바뀐다
  const ua = navigator.userAgent, myOS = /iPhone|iPad|Android/.test(ua) || (/Mac/.test(ua) && navigator.maxTouchPoints > 1) ? '' : /Windows/.test(ua) ? 'windows' : /Mac/.test(ua) ? 'macos' : '';
  const fitOS = os => cards.forEach(c => { const l = $$('.acts [data-os]', c); if (l.length > 1) l.forEach(a => { a.hidden = !!os && a.dataset.os !== os; }); });
  fitOS(myOS);
  kinds.forEach(([label, ids], i) => {
    const n = cards.filter(c => has(c, ids)).length; if (!n) return;
    const b = document.createElement('button'); b.type = 'button'; b.textContent = `${label} ${n}`; b.setAttribute('aria-pressed', String(!i));
    b.addEventListener('click', () => {
      for (const o of $$('.chips button')) o.setAttribute('aria-pressed', String(o === b));
      for (const c of cards) c.hidden = !has(c, ids);
      fitOS(['macos', 'windows'].includes(ids?.[0]) ? ids[0] : myOS);
      $('#programs-status').textContent = `${label} 프로그램 ${n}개`;
      if (pinned && scrollY > pageTop(programs)) scrollTo({ top: pageTop(programs), behavior: 'instant' });
      track.scrollLeft = 0; layoutTrack();
    });
    $('.chips').append(b);
  });

  /* ---------- 사진: 밀착 인화에서 한 장으로 ---------- */
  const photo = $('.photo'), sheet = $('.sheet');
  let sheetN = 0;
  const layoutSheet = () => {
    const n = innerWidth < innerHeight ? 3 : 5; if (n === sheetN) return; sheetN = n;
    const mid = (n * n - 1) / 2, order = [11, 26, 5, 17, 36, 3, 23, 8, 29, 21, 38, 4, 0, 33, 15, 24, 1, 31, 19, 12, 7, 35, 25, 10, 30];
    if (n === 3) order.splice(0, 9, 26, 11, 36, 23, 0, 17, 8, 38, 29);
    sheet.style.gridTemplate = `repeat(${n}, calc(100svh / ${n})) / repeat(${n}, calc(100vw / ${n}))`;
    sheet.replaceChildren(...Array.from({ length: n * n }, (_, i) => {
      if (i === mid) return document.createElement('i');
      const im = new Image(); im.loading = 'lazy'; im.alt = ''; im.src = `/assets/home/sheet/frame-${String(order[i] || 32).padStart(2, '0')}.webp`; return im;
    }));
  };
  const zoomPhoto = () => {
    const k = still ? 1 : clamp((scrollY - pageTop(photo)) / Math.max(1, photo.offsetHeight - innerHeight)), z = smooth(.12, .72, k), s = Math.pow(sheetN, z);
    photo.style.setProperty('--s', s); photo.style.setProperty('--m', s / sheetN);
    photo.style.setProperty('--c', smooth(.68, .84, k));
    $('.photo-copy').style.visibility = k < .68 ? 'hidden' : '';
  };

  /* ---------- 상단 메뉴와 스크롤 ---------- */
  const top = $('.top'), toned = $$('main > [data-tone]');
  let lastY = scrollY, barTimer = 0;
  const onScroll = () => {
    const y = scrollY, at = toned.find(s => { const b = s.getBoundingClientRect(); return b.top <= 32 && b.bottom > 32; });
    let tone = at ? at.dataset.tone : 'paper'; if (at === hero && heroP() > .78) tone = 'dark';
    // Safari 상태 막대는 바탕색을 따라간다. 스크롤 중에 바꾸면 중간 색이 남으므로 멈춘 뒤에 한 번만 바꾼다
    clearTimeout(barTimer); barTimer = setTimeout(() => { document.body.style.backgroundColor = root.style.backgroundColor = COLORS[tone]; }, 180);
    top.dataset.tone = tone;
    const inPin = [hero, programs, photo].includes(at);
    top.classList.toggle('solid', !inPin);
    if (y < 80 || y < lastY - 2) top.classList.remove('away'); else if (y > lastY + 2) top.classList.add('away');
    lastY = y;
    if (pinned) { follow(); if (Math.abs(tx - x) > .3) run(glide); }
    const sb = say.getBoundingClientRect();
    if (sb.top < innerHeight && sb.bottom > 0) { const k = clamp((innerHeight * .82 - sb.top) / (sb.height + innerHeight * .3)) * (words.length + 3); words.forEach((s, i) => s.style.setProperty('--o', .16 + .84 * clamp((k - i) / 3))); }
    zoomPhoto();
  };
  let queued = false;
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(() => { queued = false; onScroll(); }); } }, { passive: true });
  const layoutAll = () => { drawEdges(); layoutTrack(); layoutSheet(); onScroll(); };
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(layoutAll, 120); });
  layoutAll(); document.fonts.ready.then(() => { layoutAll(); fromHash(); });

  /* ---------- 카드 빈 곳을 눌러도 설명으로 ---------- */
  const openCard = e => {
    const card = e.target.closest('.card'); if (!card || e.target.closest('a,button')) return;
    if ((e.type === 'click' && e.button !== 0) || (e.type === 'auxclick' && e.button !== 1)) return;
    const sel = String(getSelection() || '').trim(); if (sel && card.contains(getSelection().anchorNode)) return;
    const link = $('.more', card) || $('.btn', card); if (!link) return;
    if (e.type === 'auxclick' || e.metaKey || e.ctrlKey || e.shiftKey || link.target === '_blank') open(link.href, '_blank', 'noopener'); else location.href = link.href;
  };
  document.addEventListener('click', openCard); document.addEventListener('auxclick', openCard);

  /* ---------- 최신 릴리스 버전과 내려받기 주소 ---------- */
  async function refreshReleases() {
    let catalog; try { const r = await fetch('/assets/portfolio/programs.json'); if (!r.ok) return; catalog = await r.json(); } catch { return; }
    const repos = [...new Set(catalog.map(p => p.repo).filter(Boolean))];
    await Promise.allSettled(repos.map(async repo => {
      const key = 'hojoon-release-' + repo; let release = null;
      try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.cachedAt < 21600000) release = c.release; } catch {}
      if (!release) {
        try {
          const r = await fetch(`https://api.github.com/repos/duaghwns/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) return;
          release = await r.json(); if (!release.tag_name || release.draft || release.prerelease) return;
          try { localStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), release })); } catch {}
        } catch { return; }
      }
      for (const p of catalog.filter(p => p.repo === repo)) {
        const card = document.getElementById('app-' + p.id); if (!card) continue;
        const v = $('[data-version]', card); if (v) v.textContent = release.tag_name;
        for (const link of $$('[data-os]', card)) {
          const want = link.dataset.os === 'windows' ? /windows|setup.*\.exe|organizer_v.*\.zip/i : /macos|\.dmg$|padkey\.zip|neatline\.zip/i;
          const a = release.assets.find(a => !/\.(blockmap|yml)$/.test(a.name) && want.test(a.name)); if (a) link.href = a.browser_download_url;
        }
      }
    }));
  }
  refreshReleases();
  /* ---------- 앱스토어 앱: 지금 받을 수 있는 버전으로 바꾼다 ---------- */
  $$('[data-appstore]').forEach(async v => {
    const id = v.dataset.appstore, key = 'hojoon-appstore-' + id; let ver = null;
    try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.cachedAt < 21600000) ver = c.version; } catch {}
    if (!ver) {
      try {
        const r = await fetch(`https://itunes.apple.com/lookup?id=${id}&country=kr`, { cache: 'no-store' }); if (!r.ok) return;
        ver = (await r.json()).results?.[0]?.version; if (!/^\d+(\.\d+)*$/.test(ver)) return;
        try { localStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), version: ver })); } catch {}
      } catch { return; }
    }
    if (('v' + ver).localeCompare(v.textContent, 'en', { numeric: true }) > 0) v.textContent = 'v' + ver; // 앱스토어 응답이 늦어 옛 번호가 오면 그대로 둔다
  });

  $('#copyright-year').textContent = new Date().getFullYear();
})();
