'use strict';
/* 프로그램 소개 페이지의 움직임: 첫 화면 그림, 멈춰 있는 화면판, 눌러 보는 예시, 최신 릴리스 주소 */
(() => {
  const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const root = document.documentElement, still = root.dataset.motion ? root.dataset.motion === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const COLORS = { paper: '#f2f2f0', dark: '#0e0e0e' };
  const press = (list, on) => list.forEach(b => b.setAttribute('aria-pressed', String(b === on)));

  /* ---------- 보이는 동안만 도는 루프 ---------- */
  const tasks = new Set(); let raf = 0, last = 0;
  const loop = now => {
    raf = 0; const dt = clamp((now - last) / 1000, 0, .05); last = now;
    for (const t of [...tasks]) if (t(now / 1000, dt) === false) tasks.delete(t);
    if (tasks.size && !raf) raf = requestAnimationFrame(loop);
  };
  const run = t => { tasks.add(t); if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } };

  /* ---------- 첫 화면 그림: 망점에서 컬러로 현상되고, 포인터에 반응한다 ---------- */
  const BAYER = [0, 32, 8, 40, 2, 34, 10, 42, 48, 16, 56, 24, 50, 18, 58, 26, 12, 44, 4, 36, 14, 46, 6, 38, 60, 28, 52, 20, 62, 30, 54, 22, 3, 35, 11, 43, 1, 33, 9, 41, 51, 19, 59, 27, 49, 17, 57, 25, 15, 47, 7, 39, 13, 45, 5, 37, 63, 31, 55, 23, 61, 29, 53, 21];
  const stage = $('.p-scene'), paintScene = stage && window.HomeScenes?.[stage.dataset.scene];
  if (paintScene) {
    const print = document.createElement('canvas'), grain = document.createElement('canvas'), low = document.createElement('canvas');
    grain.className = 'grain'; stage.append(print, grain);
    const pg = print.getContext('2d'), gg = grain.getContext('2d'), lg = low.getContext('2d', { willReadFrequently: true }), m = { x: 0, y: 0, on: false }, CELL = 5;
    let w = 0, h = 0, dev = still ? 1 : 0, born = 0, cw = 0, ch = 0, out = null, noise = null;
    const size = () => {
      const a = stage.clientWidth, b = stage.clientHeight; if (a === w && b === h) return; w = a; h = b;
      const d = Math.min(devicePixelRatio || 1, 2); print.width = w * d; print.height = h * d; pg.setTransform(d, 0, 0, d, 0, 0);
      cw = grain.width = low.width = Math.max(1, Math.ceil(w / CELL)); ch = grain.height = low.height = Math.max(1, Math.ceil(h / CELL)); lg.setTransform(cw / w, 0, 0, ch / h, 0, 0);
      out = gg.createImageData(cw, ch); noise = new Float32Array(cw * ch);
      for (let i = 0; i < noise.length; i++) { const x = i % cw / cw - .5, y = Math.floor(i / cw) / ch - .5; noise[i] = .5 * Math.random() + .5 * Math.min(1, Math.hypot(x, y) * 1.45); }
    };
    const paint = (g, t) => { g.save(); paintScene(g, w, h, t, m); g.restore(); };
    const tick = (now, dt) => {
      size(); if (!w || !h) return;
      if (still) { paint(pg, 4.4); grain.hidden = true; return false; }
      if (!born) born = now; if (now - born > .35) dev = Math.min(1, dev + dt / 1.5);
      if (dev > 0) paint(pg, now - born);
      if (dev === 1) { grain.hidden = true; return; }
      paint(lg, now - born);
      const s = lg.getImageData(0, 0, cw, ch).data, o = out.data, k = dev * 1.02;
      for (let y = 0, i = 0, n = 0; y < ch; y++) for (let x = 0; x < cw; x++, i += 4, n++) {
        const l = (s[i] * .3 + s[i + 1] * .59 + s[i + 2] * .11) / 255, on = (l - .5) * 1.25 + .5 > (BAYER[(y & 7) * 8 + (x & 7)] + .5) / 64;
        o[i] = o[i + 1] = o[i + 2] = on ? 242 : 14; o[i + 3] = k > noise[n] ? 0 : 255;
      }
      gg.putImageData(out, 0, 0);
    };
    new IntersectionObserver(es => { for (const e of es) e.isIntersecting ? run(tick) : tasks.delete(tick); }).observe(stage);
    if (still) { document.fonts.ready.then(() => setTimeout(() => run(tick), 500)); addEventListener('resize', () => run(tick)); }
    const at = e => { const b = stage.getBoundingClientRect(); m.x = clamp(e.clientX - b.left, 0, b.width); m.y = clamp(e.clientY - b.top, 0, b.height); m.on = true; };
    let off = 0;
    stage.addEventListener('pointermove', e => { clearTimeout(off); at(e); }, { passive: true });
    stage.addEventListener('pointerdown', e => { clearTimeout(off); at(e); }, { passive: true });
    for (const n of ['pointerleave', 'pointerup', 'pointercancel']) stage.addEventListener(n, e => { if (n === 'pointerup' && e.pointerType === 'mouse') return; clearTimeout(off); off = setTimeout(() => { m.on = false; }, e.pointerType === 'mouse' ? 0 : 1200); });
  }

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

  /* ---------- 멈춰 있는 화면판: 글이 가운데를 지나면 망점으로 바뀐다 ---------- */
  const wide = matchMedia('(min-width: 900px) and (min-height: 460px)'), entered = new WeakSet();
  const enter = plate => { if (entered.has(plate)) return; entered.add(plate); plate.classList.add('live-in'); plate.dispatchEvent(new Event('enter')); };
  $$('.plate').forEach(p => new IntersectionObserver((es, o) => { if (es.some(e => e.isIntersecting) && (!p.closest('.live') || p.classList.contains('on'))) { o.disconnect(); enter(p); } }, { threshold: .35 }).observe(p));
  $$('.story').forEach(story => {
    const steps = $$('.step', story), plates = steps.map(s => $('.plate', s)), copies = steps.map(s => $('.step-copy', s)); let cur = -1, timer = 0;
    story.style.setProperty('--n', steps.length);
    copies.forEach((c, i) => { c.style.gridRow = i + 1; });
    const show = i => {
      if (i === cur) return; const prev = plates[cur]; cur = i; clearTimeout(timer);
      plates.forEach(p => { p.classList.toggle('was', p === prev); p.classList.remove('on', 'full'); p.inert = p !== plates[i]; });
      void plates[i].offsetWidth; plates[i].classList.add('on');
      timer = setTimeout(() => { plates[i].classList.add('full'); prev?.classList.remove('was'); }, prev ? 660 : 0);
      if (story.getBoundingClientRect().top < innerHeight * .7) enter(plates[i]);
    };
    const update = () => {
      if (!story.classList.contains('live')) return;
      const mid = innerHeight / 2; let best = 0, d = Infinity;
      copies.forEach((c, i) => { const b = c.getBoundingClientRect(), v = Math.abs((b.top + b.bottom) / 2 - mid); if (v < d) { d = v; best = i; } });
      show(best); if (story.getBoundingClientRect().top < innerHeight * .7) enter(plates[best]);
    };
    const mode = () => {
      const on = wide.matches && !still; story.classList.toggle('live', on);
      if (on) { cur = -1; update(); } else { cur = -1; clearTimeout(timer); plates.forEach(p => { p.classList.remove('on', 'was', 'full'); p.inert = false; }); }
    };
    wide.addEventListener('change', mode); mode(); addEventListener('scroll', update, { passive: true });
  });

  /* ---------- 화면 크게 보기 ---------- */
  const zooms = $$('.zoomable');
  if (zooms.length) {
    const d = document.createElement('dialog'), im = new Image(), b = document.createElement('button'); d.className = 'zoom'; d.setAttribute('aria-label', '화면 크게 보기'); b.type = 'button'; b.textContent = '닫기'; d.append(im, b); document.body.append(d);
    d.addEventListener('click', () => d.close()); d.addEventListener('close', () => { root.style.overflow = ''; });
    zooms.forEach(z => z.addEventListener('click', () => { const s = $('img', z); im.src = s.currentSrc || s.src; im.alt = s.alt; root.style.overflow = 'hidden'; d.showModal(); }));
  }

  /* ---------- 상단 메뉴 ---------- */
  const top = $('.top'), toned = $$('[data-tone]:not(.top)'); let lastY = scrollY, bar = 0, queued = false;
  const onScroll = () => {
    queued = false; const y = scrollY, at = toned.find(s => { const b = s.getBoundingClientRect(); return b.top <= 32 && b.bottom > 32; }), tone = at ? at.dataset.tone : 'paper';
    clearTimeout(bar); bar = setTimeout(() => { document.body.style.backgroundColor = root.style.backgroundColor = COLORS[tone]; }, 180);
    top.dataset.tone = tone; top.classList.add('solid');
    if (y < 80 || y < lastY - 2) top.classList.remove('away'); else if (y > lastY + 2) top.classList.add('away'); lastY = y;
  };
  addEventListener('scroll', () => { if (!queued) { queued = true; requestAnimationFrame(onScroll); } }, { passive: true });
  let rt = 0; addEventListener('resize', () => { clearTimeout(rt); rt = setTimeout(() => { drawEdges(); onScroll(); }, 120); });
  drawEdges(); onScroll();

  /* 질문으로 바로 가는 주소면 그 질문을 펼친다 */
  const openHash = () => { const d = location.hash.length > 1 && document.getElementById(location.hash.slice(1)); if (d?.tagName === 'DETAILS') d.open = true; };
  addEventListener('hashchange', openHash); openHash();

  /* ---------- 운영체제 고르기: 누르면 페이지 전체의 버튼과 설치 방법이 바뀐다 ---------- */
  const osB = $$('[data-pick]'), osNow = () => osB.forEach(b => b.setAttribute('aria-pressed', String(b.dataset.pick === root.dataset.os)));
  osB.forEach(b => b.addEventListener('click', () => { root.dataset.os = b.dataset.pick; osNow(); })); osNow();

  /* ---------- 명령어 복사 ---------- */
  $$('.cmd button').forEach(b => b.addEventListener('click', async () => {
    const code = $('code', b.parentElement); let ok = true;
    try { await navigator.clipboard.writeText(code.textContent); } catch { ok = false; const r = document.createRange(); r.selectNodeContents(code); const s = getSelection(); s.removeAllRanges(); s.addRange(r); }
    b.textContent = ok ? '복사됨' : '선택됨'; setTimeout(() => { b.textContent = '복사'; }, 1600);
  }));

  /* ---------- 최신 릴리스 버전과 내려받기 주소(홈과 같은 저장 기록을 쓴다) ---------- */
  const repo = document.body.dataset.repo;
  if (repo) (async () => {
    const key = 'hojoon-release-' + repo; let rel = null;
    try { const c = JSON.parse(localStorage.getItem(key) || 'null'); if (c && Date.now() - c.cachedAt < 21600000) rel = c.release; } catch {}
    if (!rel) {
      try {
        const r = await fetch(`https://api.github.com/repos/duaghwns/${repo}/releases/latest`, { headers: { Accept: 'application/vnd.github+json' } }); if (!r.ok) return;
        rel = await r.json(); if (!rel.tag_name || rel.draft || rel.prerelease) return;
        try { localStorage.setItem(key, JSON.stringify({ cachedAt: Date.now(), release: rel })); } catch {}
      } catch { return; }
    }
    $$('[data-version]').forEach(v => { v.textContent = rel.tag_name; });
    if (rel.assets.some(f => /windows.*\.zip$/i.test(f.name))) { $$('[data-win-version]').forEach(v => { v.textContent = rel.tag_name; }); $$('[data-win-old]').forEach(v => { v.hidden = true; }); } // Windows 파일이 최신 릴리스에 들어오면 안내를 거둔다
    $$('[data-asset]').forEach(a => { const f = rel.assets.find(f => new RegExp(a.dataset.asset, 'i').test(f.name)); if (f) a.href = f.browser_download_url; });
  })();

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

  /* 순서가 바뀐 요소를 제자리에서 새 자리로 미끄러뜨린다 */
  const flip = (items, change) => {
    const from = new Map(items().map(e => [e.dataset.id, e.getBoundingClientRect()])); change(); if (still) return;
    for (const e of items()) { const a = from.get(e.dataset.id), b = e.getBoundingClientRect(); if (a && (a.left !== b.left || a.top !== b.top)) e.animate([{ transform: `translate(${a.left - b.left}px,${a.top - b.top}px)` }, { transform: 'none' }], { duration: 520, easing: 'cubic-bezier(.2,.8,.2,1)' }); }
  };

  /* ---------- Tickit: 체크하면 아래로 내려가고, 메모는 끌어 옮긴다 ---------- */
  $$('.note').forEach(note => {
    const list = $('.todo', note), items = () => $$('li', list), count = $('.count', note); items().forEach((li, i) => { li.dataset.id = i; });
    const tally = () => { count.textContent = `${items().filter(l => l.classList.contains('done')).length}/${items().length}`; };
    list.addEventListener('click', e => {
      const b = e.target.closest('button'); if (!b) return; const li = b.closest('li');
      flip(items, () => { const on = li.classList.toggle('done'); b.setAttribute('aria-pressed', String(on)); items().sort((a, z) => a.classList.contains('done') - z.classList.contains('done') || a.dataset.id - z.dataset.id).forEach(l => list.append(l)); });
      b.focus({ preventScroll: true }); tally();
    });
    const head = $('.note-head', note); let d = null, x = 0, y = 0;
    head.addEventListener('pointerdown', e => {
      if (e.button) return; const a = note.getBoundingClientRect(), p = note.parentElement.getBoundingClientRect();
      d = { px: e.clientX - x, py: e.clientY - y, l: p.left - a.left + x, r: p.right - a.right + x, t: p.top - a.top + y, b: p.bottom - a.bottom + y }; head.setPointerCapture(e.pointerId); note.classList.add('held'); $$('.note').forEach(n => { n.style.zIndex = n === note ? 2 : 1; });
    });
    head.addEventListener('pointermove', e => { if (!d) return; x = clamp(e.clientX - d.px, d.l, Math.max(d.l, d.r)); y = clamp(e.clientY - d.py, d.t, Math.max(d.t, d.b)); note.style.transform = `translate(${x}px,${y}px)`; });
    for (const n of ['pointerup', 'pointercancel']) head.addEventListener(n, () => { d = null; note.classList.remove('held'); });
  });
  $$('.heat i').forEach((c, i) => c.style.setProperty('--i', Math.floor(i / 7) * 5 + i % 7));

  /* ---------- 실눈: 감시를 켜고 건드려 보는 예시. 실제 카메라는 쓰지 않는다 ---------- */
  const guard = $('.guard');
  if (guard) {
    const lids = $$('.lid', guard), iris = $('.iris', guard), eye = $('.eye', guard), text = $('.guard-now', guard), [armB, offB] = $$('.keys button', guard), plate = guard.closest('.plate');
    let open = .02, goal = .02, state = 'off', timer = 0, gx = 0, tx = 0;
    const lid = o => `M20 110Q200 ${110 - 190 * o} 380 110Q200 ${110 + 150 * o} 20 110Z`;
    const step = (_, dt) => {
      const k = still ? 1 : 1 - Math.exp(-dt * 11); open += (goal - open) * k; gx += (tx - gx) * k;
      lids.forEach(l => l.setAttribute('d', lid(open))); iris.setAttribute('transform', `translate(${gx} 0)`);
      if (Math.abs(goal - open) < .002 && Math.abs(tx - gx) < .2) return false;
    };
    const set = (s, o, msg) => { state = s; goal = o; text.textContent = msg; eye.dataset.state = s; press([armB, offB], s === 'off' ? offB : armB); run(step); };
    const arm = () => { clearTimeout(timer); set('ready', .3, '실눈을 뜨고 준비하는 중'); timer = setTimeout(() => set('watch', .92, '감시 중. 이 화면을 건드려 보세요.'), 1500); };
    const off = () => { clearTimeout(timer); tx = 0; set('off', .02, '눈을 감았어요.'); };
    const caught = () => { if (state !== 'watch') return; set('shot', 1, '찍혔어요!'); if (!still) { plate.classList.remove('flash'); void plate.offsetWidth; plate.classList.add('flash'); } };
    armB.addEventListener('click', e => { e.stopPropagation(); arm(); }); offB.addEventListener('click', e => { e.stopPropagation(); off(); });
    plate.addEventListener('pointermove', e => { const b = eye.getBoundingClientRect(); tx = clamp((e.clientX - b.left - b.width / 2) / b.width * 170, -70, 70); if (state !== 'off') run(step); if (!e.target.closest('.keys')) caught(); });
    plate.addEventListener('pointerdown', e => { if (!e.target.closest('.keys')) caught(); });
    plate.addEventListener('enter', () => { if (state === 'off') timer = setTimeout(arm, 700); });
    set('off', .02, '눈을 감고 있어요.');
  }
  $$('.modes').forEach(m => { const bs = $$('.keys button', m), panes = $$('[data-pane]', m); bs.forEach((b, i) => b.addEventListener('click', () => { press(bs, b); panes.forEach((p, j) => { p.hidden = i !== j; }); })); });

  /* ---------- 한컷 모바일: 사진을 밀어서 남기거나 지운다. 방향은 앱의 기본 설정과 같다(오른쪽 = 삭제) ---------- */
  $$('.swipe').forEach(box => {
    const deck = $('.swipe-deck', box), cards = $$('.swipe-card', deck), end = $('.swipe-end', deck), now = $('.swipe-now', box), [keepB, undoB, dropB] = $$('.keys button', box), did = [];
    let d = null, busy = false;
    const lay = (i, dx = 0) => { // 맨 위 장은 손을 따라 기울고, 다음 장은 뒤에서 조금 작게 기다린다
      cards.forEach((c, j) => { const k = j - i; c.hidden = k < 0 || k > 2; c.style.zIndex = 9 - k; c.style.transform = k === 0 ? `translateX(${dx}px) rotate(${dx / 26}deg)` : `translateY(${k * 4.4}%) scale(${1 - k * .05})`; $('.keep', c).style.opacity = k ? 0 : clamp(-dx / 90); $('.drop', c).style.opacity = k ? 0 : clamp(dx / 90); });
      end.hidden = i < cards.length;
    };
    const tell = () => { const n = did.filter(v => v === 'drop').length; now.textContent = `남김 ${did.length - n} · 삭제 표시 ${n}`; undoB.disabled = !did.length; keepB.disabled = dropB.disabled = did.length >= cards.length; };
    const go = (kind, dx = 0) => {
      const c = cards[did.length]; if (!c || busy) return; const to = (kind === 'drop' ? 1 : -1) * deck.clientWidth * 1.25; $(kind === 'drop' ? '.drop' : '.keep', c).style.opacity = 1;
      const done = () => { busy = false; did.push(kind); lay(did.length); tell(); }; if (still) return done();
      busy = true; c.animate([{ transform: `translateX(${dx}px) rotate(${dx / 26}deg)`, opacity: 1 }, { transform: `translateX(${to}px) rotate(${to / 26}deg)`, opacity: 0 }], { duration: 300, easing: 'cubic-bezier(.4,.1,.7,1)', fill: 'none' }).finished.then(done, done);
    };
    keepB.addEventListener('click', () => go('keep')); dropB.addEventListener('click', () => go('drop'));
    undoB.addEventListener('click', () => {
      if (busy || !did.length) return; const from = (did.pop() === 'drop' ? 1 : -1) * deck.clientWidth; lay(did.length); tell(); if (undoB.disabled) keepB.focus({ preventScroll: true });
      if (!still) cards[did.length].animate([{ transform: `translateX(${from}px) rotate(${from / 26}deg)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 380, easing: 'cubic-bezier(.2,.8,.2,1)' });
    });
    deck.addEventListener('pointerdown', e => { if (e.button || busy || did.length >= cards.length) return; d = { x: e.clientX, t: e.timeStamp, dx: 0 }; deck.setPointerCapture(e.pointerId); deck.classList.add('held'); });
    deck.addEventListener('pointermove', e => { if (!d) return; d.dx = e.clientX - d.x; lay(did.length, d.dx); });
    const up = e => {
      if (!d) return; const { dx, t } = d, quick = Math.abs(dx) / Math.max(1, e.timeStamp - t) > .5 && Math.abs(dx) > 24; d = null; deck.classList.remove('held');
      if (e.type === 'pointerup' && (Math.abs(dx) > Math.min(110, deck.clientWidth * .24) || quick)) return go(dx > 0 ? 'drop' : 'keep', dx);
      lay(did.length); if (!still && dx) cards[did.length].animate([{ transform: `translateX(${dx}px) rotate(${dx / 26}deg)` }, { transform: 'none' }], { duration: 320, easing: 'cubic-bezier(.2,.8,.2,1)' });
    };
    deck.addEventListener('pointerup', up); deck.addEventListener('pointercancel', up); lay(0); tell();
  });

  /* ---------- PhotoFolderSorter: 폴더 정리 미리보기 ---------- */
  const tree = $('.tree');
  if (tree) {
    const files = [['IMG_4021', 'CR3', '2026-10-18'], ['IMG_4021', 'JPG', '2026-10-18'], ['IMG_4038', 'CR3', '2026-10-18'], ['DSC_0117', 'JPG', '2026-11-02'], ['DSC_0117', 'NEF', '2026-11-02'], ['IMG_4102', 'JPG', '2026-11-02'], ['MVI_0033', 'MP4', '2026-11-02'], ['IMG_4038', 'JPG', '2026-10-18']];
    const rules = [() => '정리 전', f => f[1], f => f[2].slice(0, 7), f => `${f[1]} / ${f[2].slice(0, 7)}`, f => `${f[2].slice(0, 7)} / ${f[1]}`], bs = $$('.lab-bar button', tree.parentElement);
    const render = k => {
      const by = new Map(); files.forEach((f, i) => { const n = rules[k](f); by.set(n, [...(by.get(n) || []), i]); });
      tree.replaceChildren(...[...by].sort((a, b) => a[0].localeCompare(b[0])).map(([n, ids]) => { const d = document.createElement('div'), h = document.createElement('h4'); d.className = 'folder'; h.textContent = n; d.append(h, ...ids.map(i => { const s = document.createElement('span'); s.className = 'file'; s.dataset.id = i; s.textContent = `${files[i][0]}.${files[i][1]}`; return s; })); return d; }));
    };
    const pick = k => { press(bs, bs[k]); flip(() => $$('.file', tree), () => render(k)); };
    let touched = false; bs.forEach((b, k) => b.addEventListener('click', () => { touched = true; pick(k); })); render(0);
    tree.closest('.plate').addEventListener('enter', () => setTimeout(() => { if (!touched) pick(1); }, 900));
  }

  /* ---------- PhotoFolderSorter: 고객이 고른 사진의 RAW 찾기 ---------- */
  const picks = $('.pick');
  if (picks) {
    const bs = $$('button', picks), raws = $$('.raws .file'), note = $('.raw-count');
    const sync = () => { let n = 0; bs.forEach((b, i) => { const on = b.getAttribute('aria-pressed') === 'true'; raws[i].classList.toggle('hit', on); n += on; }); note.textContent = n ? `RAW ${n}장을 새 폴더로 복사` : '고른 사진이 없습니다'; };
    bs.forEach(b => b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); sync(); })); sync();
  }

  /* ---------- PhotoFolderSorter: 이름 일괄 변경 ---------- */
  const names = $('.names');
  if (names) {
    const lab = names.closest('.lab'), [find, repl] = $$('.fields input', lab), [dateB, lowB] = $$('.lab-bar button', lab), src = ['IMG_4021.JPG', 'IMG_4021.CR3', 'IMG_4038.JPG', 'IMG_4102.JPG'];
    const draw = () => names.replaceChildren(...src.map(f => {
      let [base, ext] = f.split('.'); if (find.value) base = base.replaceAll(find.value, repl.value);
      if (dateB.getAttribute('aria-pressed') === 'true') base = '20261018_' + base; if (lowB.getAttribute('aria-pressed') === 'true') ext = ext.toLowerCase();
      base = base.replace(/[/:]/g, '-'); const li = document.createElement('li'), b = document.createElement('b'), a = document.createElement('span'); a.textContent = '→'; a.setAttribute('aria-hidden', 'true'); b.textContent = base.trim() ? `${base}.${ext}` : '건너뜀'; li.append(f, a, b); return li;
    }));
    for (const i of [find, repl]) i.addEventListener('input', draw);
    for (const b of [dateB, lowB]) b.addEventListener('click', () => { b.setAttribute('aria-pressed', String(b.getAttribute('aria-pressed') !== 'true')); draw(); });
    draw();
  }

  const y = $('#copyright-year'); if (y) y.textContent = new Date().getFullYear();
})();
