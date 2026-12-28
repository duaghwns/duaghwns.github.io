'use strict';
(() => {
  const $ = id => document.getElementById(id);
  const POOL = 9, HALF = 4, HOLD = 4; // HOLD: 자동 재생에서 한 장을 보여 주는 시간(초)
  let TOTAL = 39, album = 'selected'; // 지금 펼친 앨범과 그 장수
  const PORTRAIT = new Set([3, 7, 8, 9, 12, 13, 14, 15, 16, 18, 21, 22, 24, 25, 26, 27, 29, 30, 33, 34, 36, 37, 38, 39]);
  const still = document.documentElement.dataset.motion ? document.documentElement.dataset.motion === 'off' : matchMedia('(prefers-reduced-motion: reduce)').matches;
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), mod = i => ((i % TOTAL) + TOTAL) % TOTAL, two = i => String(i + 1).padStart(2, '0');
  const sets = { selected: Array.from({ length: TOTAL }, (_, i) => ({ src: `/assets/portfolio/photography/frame-${two(i)}.webp`, ratio: PORTRAIT.has(i + 1) ? 1067 / 1600 : 1.5, full: '' })) };
  let frames = sets.selected;
  const altOf = k => album === 'selected' ? `염호준 사진 작업 ${two(k)}` : `염호준 ${tabOf(album).dataset.name} 사진 ${two(k)}`;

  const stage = $('stage'), photoDialog = $('photo-dialog'), indexDialog = $('index-dialog'), aboutDialog = $('about-dialog'), view = $('lightbox-view'), grid = $('index-grid');
  const dialogs = [photoDialog, indexDialog, aboutDialog];

  /* ---------- 상태: pos는 지금 위치(소수), target은 가려는 사진(정수). 둘 다 끝없이 늘어나고 mod로 사진을 고른다 ---------- */
  const query = new URLSearchParams(location.search), asked = query.has('album') ? 0 : Number(query.get('frame'));
  let target = Number.isInteger(asked) && asked >= 1 && asked <= TOTAL ? asked - 1 : 0, pos = target, speed = 0, shown = null;
  let W = 0, H = 0, maxW = 0, gap = 0, raf = 0, last = 0, drag = null, wheelTimer = 0, swallowClick = false;
  let playing = false, waited = 0;
  const tilt = { x: 0, y: 0, tx: 0, ty: 0 };

  // 앨범을 바꿀 때: 가까운 사진부터 펼치고, 먼 사진부터 모은다
  let deal = null;
  const opened = far => { const d = Math.min(HALF, far), v = clamp(deal.k * 1.4 - (deal.out ? d : HALF - d) * .1, 0, 1); return deal.out ? 1 - (1 - v) ** 3 : 1 - v * v * (3 - 2 * v); };

  /* ---------- 사진 액자 ---------- */
  stage.textContent = '';
  const slides = Array.from({ length: POOL }, () => {
    const el = document.createElement('button'), img = new Image(); el.type = 'button'; el.className = 'slide'; el.tabIndex = -1;
    img.alt = ''; img.draggable = false; img.decoding = 'async'; el.append(img); stage.append(el);
    const s = { el, img, at: null, w: 0, h: 0 };
    el.addEventListener('click', () => { if (swallowClick || deal || s.at === null) return; s.at === target ? openPhoto() : go(s.at - target); });
    return s;
  });
  const slideAt = i => slides[((i % POOL) + POOL) % POOL];
  const sizeOf = i => { const r = frames[mod(i)].ratio, w = Math.min(maxW, H * r); return { w, h: w / r }; };
  const step = i => sizeOf(i).w / 2 + gap + sizeOf(i + 1).w / 2; // i번째와 다음 사진 중심 사이 거리

  const measure = () => {
    W = stage.clientWidth; H = stage.clientHeight; maxW = Math.min(W * (W < 700 ? .82 : .66), 1280); gap = Math.max(18, W * .035);
    for (const s of slides) s.at = null; resting = false; wake(); // 다시 배치한 뒤에도 선명한 사진으로 바꾸게 한다
  };

  const sharp = i => { // 자리를 잡으면 1920px 사진으로 바꿔 선명하게 보여 준다
    const f = frames[mod(i)], s = slideAt(i); if (!f.full || navigator.connection?.saveData || s.at !== i || s.img.src === f.full) return;
    if (playing && s.w * devicePixelRatio <= (f.ratio > 1 ? 1200 : 1067)) return; // 휴대폰에서 자동으로 넘기는 동안은 기본 크기로도 충분해 데이터를 아낀다
    const im = new Image(); im.src = f.full; im.decode().then(() => { if (s.at === i) s.img.src = f.full; }).catch(() => {});
  };

  function draw() {
    const base = Math.round(pos), low = Math.floor(pos), cam = (pos - low) * step(low);
    const rush = Math.min(1, Math.abs(speed) / 7), place = new Map([[low, -cam]]);
    for (let i = low; i < base + HALF; i++) place.set(i + 1, place.get(i) + step(i));
    for (let i = low; i > base - HALF; i--) place.set(i - 1, place.get(i) - step(i - 1));
    for (let i = base - HALF; i <= base + HALF; i++) {
      const s = slideAt(i);
      if (s.at !== i) {
        const z = sizeOf(i); s.at = i; s.w = z.w; s.h = z.h; const f = frames[mod(i)];
        if (!s.img.src.endsWith(f.src) && !(f.full && s.img.src === f.full)) s.img.src = f.src; // 이미 선명한 사진이면 그대로 둔다
        s.el.style.width = z.w + 'px'; s.el.style.height = z.h + 'px'; s.el.style.margin = `${-z.h / 2}px 0 0 ${-z.w / 2}px`;
      }
      const o = deal ? opened(Math.abs(i - base)) : 1, shut = 1 - o, x = place.get(i) * o; // o: 1이면 펼친 자리, 0이면 가운데 모인 자리
      const n = clamp(x / (W * .5), -1.8, 1.8), far = Math.abs(n), near = Math.max(0, 1 - far * 2.4), deep = Math.min(4, Math.abs(i - base));
      const ry = -n * 36 + tilt.x * near, rx = tilt.y * near;
      const lean = shut * (mod(i) * 47 % 13 - 6) * (deep ? 1.5 : .3); // 모이면 저마다 조금씩 비뚤게 쌓인다
      s.el.style.transform = `translate3d(${x + shut * lean * 2}px,${shut * deep * 3}px,${-far * 190 - shut * deep * 16}px) rotateY(${ry}deg) rotateX(${rx}deg) rotateZ(${lean}deg) scale(${(1 - rush * .07) * (1 - shut * .2)})`;
      s.el.style.zIndex = 20 - Math.round(far * 10 + shut * deep); s.el.style.setProperty('--shade', Math.min(.72, far * .74 + shut * Math.min(1, deep) * .3));
      s.img.style.transform = far < .004 ? '' : `scale(${1 + Math.min(1, far) * .14}) translateX(${clamp(-n, -1, 1) * 5}%)`;
      s.el.style.visibility = far >= 1.8 ? 'hidden' : '';
    }
    if (shown !== base) label(base);
  }

  function label(i) {
    const forward = shown === null ? 0 : Math.sign(i - shown); shown = i; const k = mod(i), text = `Frame ${two(k)} / ${TOTAL}`;
    $('frame-caption').textContent = text; $('lightbox-caption').textContent = text;
    const num = $('counter-now'); num.textContent = two(k);
    if (forward && !still) num.animate([{ transform: `translateY(${forward * 70}%)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { duration: 280, easing: 'cubic-bezier(.2,.8,.2,1)' });
    $('progress-fill').style.width = (k + 1) / TOTAL * 100 + '%';
    for (const s of slides) { const on = s.at === i; s.el.tabIndex = on ? 0 : -1; s.el.classList.toggle('is-center', on); s.el.setAttribute('aria-hidden', String(!on)); s.el.setAttribute('aria-label', on ? `사진 ${two(k)} 크게 보기` : ''); s.img.alt = on ? altOf(k) : ''; }
    followFocus();
    for (const item of grid.children) item.setAttribute('aria-current', String(Number(item.dataset.index) === k));
  }

  function followFocus() { // 초점이 지나간 사진에 남지 않고 가운데 사진을 따라가게 한다
    const s = slides.find(s => s.el === document.activeElement), now = slideAt(shown); if (s && s !== now) now.el.focus({ preventScroll: true });
  }

  function settled() { // 멈췄을 때 한 번
    const k = mod(target), url = new URL(location.href), q = url.searchParams, before = url.search;
    if (album === 'selected') q.delete('album'); else q.set('album', album);
    if (k || q.has('frame')) q.set('frame', String(k + 1));
    if (url.search !== before) History.prototype.replaceState.call(history, null, '', url); // 방문자 집계가 사진 한 장을 한 번의 방문으로 세지 않게 한다
    sharp(target); sharp(target + 1);
  }

  /* ---------- 움직임 ---------- */
  let resting = false;
  const loop = now => {
    raf = 0; const real = Math.max(0, (now - last) / 1000), dt = Math.min(.04, real); last = now;
    if (!drag && !wheelTimer) {
      if (still) { pos = target; speed = 0; }
      else for (let i = 0; i < 4; i++) { speed += ((target - pos) * 88 - speed * 17.5) * dt / 4; pos += speed * dt / 4; }
    }
    tilt.x += (tilt.tx - tilt.x) * Math.min(1, dt * 8); tilt.y += (tilt.ty - tilt.y) * Math.min(1, dt * 8);
    if (deal && (deal.k = Math.min(1, deal.k + dt / deal.time)) === 1 && deal.done) { const { done } = deal; deal.done = null; done(); }
    const calm = !deal && !drag && !wheelTimer && Math.abs(target - pos) < .0006 && Math.abs(speed) < .004;
    if (calm) { pos = target; speed = 0; }
    draw();
    if (calm && !resting) { resting = true; settled(); } else if (!calm) resting = false;
    const counting = playing && calm && !indexDialog.open && !aboutDialog.open;
    if (counting) { waited += Math.min(.25, real); if (waited >= HOLD) { waited = 0; go(1, true); } }
    ring.style.strokeDashoffset = String(1 - (playing ? waited / HOLD : 0));
    if (!raf && (!calm || playing || Math.abs(tilt.tx - tilt.x) + Math.abs(tilt.ty - tilt.y) > .01)) raf = requestAnimationFrame(loop); // go()가 이미 예약했으면 겹쳐 돌지 않게 한다
  };
  function wake() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(loop); } }

  function go(by, auto = false) {
    if (!by || deal) return; if (!auto) waited = 0;
    const from = target; target += by;
    if (Math.abs(by) > HALF && !still) { // 목록에서 멀리 건너뛸 때: 바로 앞 자리로 옮겨 놓고 미끄러져 들어간다
      pos = target - Math.sign(by) * 1.6; speed = 0; stage.animate([{ opacity: 0 }, { opacity: 1 }], { duration: 380, easing: 'ease-out' });
    }
    if (photoDialog.open) swapPhoto(Math.sign(target - from));
    wake();
  }

  /* ---------- 끌기와 트랙패드 ---------- */
  stage.addEventListener('pointerdown', e => {
    if (e.button || !e.isPrimary || deal) return; swallowClick = false;
    drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: pos, moved: false, px: e.clientX, pt: performance.now(), v: 0 };
  });
  addEventListener('pointermove', e => {
    if (drag && e.pointerId === drag.id) {
      const dx = e.clientX - drag.x;
      if (!drag.moved) { if (Math.abs(dx) < 7) return; drag.moved = true; drag.x = e.clientX; stage.classList.add('dragging'); try { stage.setPointerCapture(drag.id); } catch {} return; }
      const now = performance.now(), unit = step(Math.floor(pos)); pos = drag.from - (e.clientX - drag.x) / unit;
      drag.v = drag.v * .6 + -(e.clientX - drag.px) / unit / Math.max(.004, (now - drag.pt) / 1000) * .4; drag.px = e.clientX; drag.pt = now; speed = drag.v; wake();
    } else if (e.pointerType === 'mouse' && !still) {
      const b = stage.getBoundingClientRect(), inside = e.clientY > b.top && e.clientY < b.bottom && !dialogs.some(d => d.open);
      tilt.tx = inside ? (e.clientX - b.left - b.width / 2) / b.width * 11 : 0; tilt.ty = inside ? -(e.clientY - b.top - b.height / 2) / b.height * 7 : 0; wake();
    }
  });
  const drop = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; stage.classList.remove('dragging'); if (!d.moved) { wake(); return; }
    swallowClick = true; setTimeout(() => { swallowClick = false; }, 60);
    const v = performance.now() - d.pt > 90 ? 0 : clamp(d.v, -9, 9), start = Math.round(d.from);
    let to = Math.round(pos + v * .16); if (to === start && Math.abs(pos - d.from) > .16) to = start + Math.sign(pos - d.from);
    speed = v; target = to; waited = 0; wake();
  };
  addEventListener('pointerup', drop); addEventListener('pointercancel', drop);
  document.documentElement.addEventListener('pointerleave', () => { tilt.tx = tilt.ty = 0; wake(); });
  stage.addEventListener('wheel', e => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return; e.preventDefault(); if (still || deal) return;
    const d = clamp(e.deltaX, -90, 90) / step(Math.floor(pos)) * .9; pos += d; speed = d * 20; waited = 0;
    clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { wheelTimer = 0; target = Math.round(pos); wake(); }, 90); wake();
  }, { passive: false });

  /* ---------- 자동 재생 ---------- */
  const ring = document.querySelector('#play .ring-now'), playButtons = [$('play'), $('lightbox-play')];
  let resume = false; // 크게 보는 동안 멈췄다가 닫으면 이어서 넘긴다
  const setPlaying = on => {
    playing = on; waited = 0; resume = false; if (!on) resting = false; // 멈추면 그 사진을 선명하게 바꾼다
    document.body.classList.toggle('playing', on);
    for (const b of playButtons) { b.querySelector('.play-text').textContent = on ? '일시정지' : '재생'; b.setAttribute('aria-label', on ? '자동 넘기기 일시정지' : '자동 넘기기 재생'); }
    $('frame-caption').setAttribute('aria-live', on ? 'off' : 'polite'); wake();
  };
  for (const b of playButtons) b.addEventListener('click', () => setPlaying(!playing));

  /* ---------- 크게 보기 ---------- */
  const fullImage = i => { const f = frames[mod(i)], im = new Image(); im.alt = altOf(mod(i)); im.src = f.src; im.draggable = false; if (f.full) { const big = new Image(); big.src = f.full; big.decode().then(() => { im.src = f.full; }).catch(() => {}); } return im; };
  const lift = () => { // 가운데 사진 자리에서 확대 화면까지의 이동과 배율
    const a = slideAt(target).el.getBoundingClientRect(), b = view.getBoundingClientRect(), r = frames[mod(target)].ratio, w = Math.min(b.width, b.height * r);
    return `translate(${a.left + a.width / 2 - b.left - b.width / 2}px,${a.top + a.height / 2 - b.top - b.height / 2}px) scale(${a.width / w})`;
  };
  let closing = false;
  function openPhoto() {
    pos = target; speed = 0; tilt.x = tilt.y = tilt.tx = tilt.ty = 0; draw(); view.replaceChildren(fullImage(target)); show(photoDialog);
    if (playing) { setPlaying(false); resume = true; }
    if (!still) view.firstChild.animate([{ transform: lift() }, { transform: 'none' }], { duration: 480, easing: 'cubic-bezier(.2,.85,.2,1)' });
  }
  async function closePhoto() {
    if (closing) return; closing = true; pos = target; speed = 0; draw(); photoDialog.classList.add('closing');
    if (!still && view.lastChild) await view.lastChild.animate([{ transform: 'none' }, { transform: lift() }], { duration: 300, easing: 'cubic-bezier(.4,0,.2,1)' }).finished.catch(() => {});
    photoDialog.classList.remove('closing'); photoDialog.close(); closing = false; if (resume) setPlaying(true);
  }
  function swapPhoto(dir) {
    const old = view.lastChild, im = fullImage(target); view.append(im); label(target);
    if (still) { view.replaceChildren(im); return; }
    const o = { duration: 460, easing: 'cubic-bezier(.2,.8,.2,1)', fill: 'forwards' };
    old?.animate([{ transform: 'none', opacity: 1 }, { transform: `translateX(${-dir * 26}%) scale(.92)`, opacity: 0 }], o).finished.then(() => old.remove()).catch(() => {});
    im.animate([{ transform: `translateX(${dir * 34}%) scale(.92)`, opacity: 0 }, { transform: 'none', opacity: 1 }], { ...o, fill: 'none' });
  }
  let swipe = null;
  view.addEventListener('pointerdown', e => { swipe = { x: e.clientX, y: e.clientY }; });
  view.addEventListener('pointerup', e => { if (!swipe) return; const dx = e.clientX - swipe.x, dy = e.clientY - swipe.y; swipe = null; if (Math.abs(dx) > 45 && Math.abs(dx) > Math.abs(dy) * 1.3) go(dx < 0 ? 1 : -1); });

  /* ---------- 창 열고 닫기 ---------- */
  function show(d) { d.showModal(); document.body.style.overflow = 'hidden'; }
  const hide = d => d === photoDialog ? closePhoto() : d.close();
  for (const d of dialogs) {
    for (const b of d.querySelectorAll('[data-close]')) b.addEventListener('click', () => hide(d));
    d.addEventListener('close', () => { document.body.style.overflow = ''; followFocus(); wake(); });
    d.addEventListener('click', e => { if (e.target !== d) return; const r = d.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) hide(d); });
  }
  photoDialog.addEventListener('cancel', e => { e.preventDefault(); closePhoto(); });
  for (const id of ['previous', 'lightbox-previous']) $(id).addEventListener('click', () => go(-1));
  for (const id of ['next', 'lightbox-next']) $(id).addEventListener('click', () => go(1));
  $('about-open').addEventListener('click', () => show(aboutDialog));
  $('index-open').addEventListener('click', () => { show(indexDialog); grid.querySelector('[aria-current=true]')?.focus(); });
  const fillIndex = () => { grid.replaceChildren(); for (let i = 0; i < TOTAL; i++) {
    const item = document.createElement('button'), im = new Image(), no = document.createElement('span'); item.className = 'index-item'; item.dataset.index = String(i); item.setAttribute('aria-label', `사진 ${two(i)} 보기`);
    im.src = frames[i].small || frames[i].src; im.alt = ''; im.draggable = false; im.loading = 'lazy'; im.width = 250; im.height = 170; no.textContent = two(i); item.append(im, no);
    item.addEventListener('click', () => { indexDialog.close(); let by = i - mod(target); if (by > TOTAL / 2) by -= TOTAL; if (by < -TOTAL / 2) by += TOTAL; go(by); }); grid.append(item);
  } };
  fillIndex();
  document.addEventListener('keydown', e => {
    if (indexDialog.open || aboutDialog.open || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') { e.preventDefault(); go(e.key === 'ArrowRight' ? 1 : -1); }
    else if (e.key === ' ' && !e.target.closest('button,a')) { e.preventDefault(); setPlaying(!playing); }
  });

  /* ---------- 장르별 앨범: 사진을 한 묶음으로 모았다가 새 앨범을 펼친다 ---------- */
  const albums = $('albums'), tabs = [...albums.querySelectorAll('button')], line = albums.querySelector('.albums-line'), peek = $('peek');
  let wanted = 'selected', busy = false;
  for (const t of tabs) t.dataset.name = t.firstChild.textContent.trim();
  function tabOf(id) { return tabs.find(t => t.dataset.album === id); }
  const mark = id => {
    const on = tabOf(id); for (const t of tabs) t.setAttribute('aria-pressed', String(t === on));
    line.style.transform = `translateX(${on.offsetLeft}px) scaleX(${on.offsetWidth / 100})`;
    if (albums.scrollWidth > albums.clientWidth) albums.scrollTo({ left: on.offsetLeft - (albums.clientWidth - on.offsetWidth) / 2, behavior: still ? 'auto' : 'smooth' });
  };
  const use = (id, at = 0) => {
    album = id; frames = sets[id]; TOTAL = frames.length; target = pos = at; speed = waited = 0; shown = null; resting = false; for (const s of slides) s.at = null;
    const name = id === 'selected' ? 'Selected photographs' : tabOf(id).dataset.name, sum = document.createElement('span'); sum.textContent = TOTAL;
    $('counter-total').textContent = `/ ${TOTAL}`; $('index-total').textContent = TOTAL; $('index-title').replaceChildren(name + ' ', sum);
    $('caption-label').textContent = id === 'selected' ? 'Looking, quietly.' : name + '.'; $('price-link').hidden = id !== 'wedding'; document.title = `${id === 'selected' ? 'Photography' : name} — Yeom Hojoon`; fillIndex();
  };
  const fold = (out, time) => new Promise(done => { deal = { out, k: 0, time, done }; wake(); });
  const warm = set => Promise.race([Promise.all([0, 1, -1, 2, -2].map(i => { const im = new Image(); im.src = set.at(i).src; return im.decode().catch(() => {}); })), new Promise(r => setTimeout(r, 2500))]);
  async function openAlbum(id) {
    if (!sets[id]) return; wanted = id; mark(id); if (busy) return; busy = true;
    while (wanted !== album) {
      const pick = wanted, ready = warm(sets[pick]);
      if (still) { await ready; if (wanted === pick) { use(pick); wake(); } continue; }
      if (!deal) { pos = target; speed = 0; await fold(false, .5); }
      await ready; if (wanted === pick) use(pick); // 그새 다른 앨범을 골랐으면 모인 채로 그 앨범을 기다린다
    }
    if (deal) { await fold(true, 1.05); deal = null; }
    busy = false; if (wanted !== album) openAlbum(wanted); else wake();
  }
  for (const t of tabs) t.addEventListener('click', () => { peek.classList.remove('on'); openAlbum(t.dataset.album); });
  // 마우스를 올리면 그 앨범의 사진 세 장이 살짝 펼쳐진다
  if (matchMedia('(hover: hover) and (pointer: fine)').matches) {
    const spot = e => { peek.style.transform = `translate(${clamp(e.clientX, 130, innerWidth - 130)}px,${albums.getBoundingClientRect().bottom + 10}px)`; };
    for (const t of tabs) t.addEventListener('pointerenter', e => {
      const set = sets[t.dataset.album]; if (!set || t.dataset.album === wanted) { peek.classList.remove('on'); return; }
      peek.replaceChildren(...[1, 2, 0].map(i => { const im = new Image(); im.src = set[i].small || set[i].src; im.alt = ''; return im; }));
      if (!peek.classList.contains('on')) spot(e); void peek.offsetWidth; peek.classList.add('on');
    });
    albums.addEventListener('pointermove', spot, { passive: true }); albums.addEventListener('pointerleave', () => peek.classList.remove('on'));
  }
  fetch('/assets/portfolio/albums/albums.json').then(r => r.ok ? r.json() : {}).then(data => {
    for (const id in data) if (tabOf(id)) sets[id] = data[id].map((d, i) => ({ ...d, src: `/assets/portfolio/albums/${id}-${two(i)}.webp`, small: `/assets/portfolio/albums/${id}-${two(i)}-s.webp` }));
    const id = query.get('album'), at = Number(query.get('frame')); // 앨범 주소로 바로 들어온 경우
    if (sets[id] && id !== 'selected' && album === 'selected' && !busy) { wanted = id; mark(id); use(id, at >= 1 && at <= sets[id].length ? at - 1 : 0); wake(); }
  }).catch(() => {});
  new ResizeObserver(() => mark(wanted)).observe(albums);

  const PHOTO_AREA = '#stage .slide, #photo-dialog #lightbox-view, #index-dialog .index-item'; // 사진 영역에서만 우클릭·끌어다 저장을 막는다
  document.addEventListener('contextmenu', e => { if (e.target.closest?.(PHOTO_AREA)) e.preventDefault(); });
  document.addEventListener('dragstart', e => { if (e.target.closest?.(PHOTO_AREA)) e.preventDefault(); });

  $('year').textContent = new Date().getFullYear();
  new ResizeObserver(measure).observe(stage); measure(); if (!still) setPlaying(true); // 들어오면 바로 자동으로 넘긴다
  fetch('/assets/portfolio/photography/frames.json').then(r => r.ok ? r.json() : []).then(data => { data.forEach((d, i) => { const f = sets.selected[i]; if (f && d.full) f.full = new URL(d.full, location.href).href; }); if (resting) settled(); }).catch(() => {});
})();
