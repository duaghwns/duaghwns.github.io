'use strict';
(() => {
  const $ = id => document.getElementById(id), all = s => [...document.querySelectorAll(s)];
  const still = document.documentElement.dataset.motion === 'off', clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* 보정 장수를 필름 칸으로 그린다. 정밀보정은 사이사이에 흩어 놓는다 */
  for (const box of all('.frames')) {
    const n = Number(box.dataset.all), fine = Number(box.dataset.fine), gap = n / fine;
    box.setAttribute('aria-hidden', 'true');
    const picked = new Set(Array.from({ length: fine }, (_, k) => Math.floor(k * gap + (k * 7 + 2) % gap)));
    for (let i = 0; i < n; i++) { const f = document.createElement('i'); f.style.setProperty('--n', i); if (picked.has(i)) f.className = 'fine'; box.append(f); }
  }
  const seen = new IntersectionObserver(list => { for (const e of list) if (e.isIntersecting) { e.target.classList.add('on'); seen.unobserve(e.target); } }, { threshold: .4 });
  all('.frames').forEach(f => seen.observe(f));

  /* 스크롤에 따라 사진이 조금씩 다르게 움직인다 */
  if (!still) {
    const hero = document.querySelector('.hero-photo'), band = document.querySelector('.band'), pairs = all('.pair-b'); let raf = 0;
    const move = () => {
      raf = 0; const h = innerHeight;
      hero.style.setProperty('--slide', clamp(scrollY / h, 0, 1).toFixed(3));
      const b = band.getBoundingClientRect(); band.style.setProperty('--open', clamp((h - b.top) / (h * .8), 0, 1).toFixed(3));
      for (const p of pairs) { const r = p.parentElement.getBoundingClientRect(); p.style.setProperty('--slide', clamp((h / 2 - r.top - r.height / 2) / h, -1, 1).toFixed(3)); }
    };
    const ask = () => { if (!raf) raf = requestAnimationFrame(move); };
    addEventListener('scroll', ask, { passive: true }); addEventListener('resize', ask); move();
  }

  /* 문의 양식: 상품을 고르면 내용이 바뀐다. 이미 적은 답은 남긴다 */
  const letter = $('letter'), copied = $('copied'), radios = all('input[name=plan]');
  const outdoor = ['날짜', '장소', '원하는 분위기', '사진 공개(괜찮아요/어려워요)'];
  const plans = {
    basic: ['야외 웨딩스냅 기본 (30만 원)', outdoor],
    long: ['야외 웨딩스냅 여유 (50만 원)', outdoor],
    studio: ['실내 스튜디오 촬영 (30만 원)', ['날짜', '스튜디오(정했어요/아직이에요)', '원하는 분위기', '사진 공개(괜찮아요/어려워요)']],
    sub: ['본식 서브스냅 (30만 원)', ['날짜', '예식 시간', '예식장', '메인 작가(있어요/아직 없어요)', '사진 공개(괜찮아요/어려워요)']]
  };
  const kept = {};
  const write = id => {
    for (const line of letter.value.split('\n')) { const at = line.indexOf(':'); if (at > 0 && line.slice(at + 1).trim()) kept[line.slice(0, at)] = line.slice(at + 1).trim(); }
    const [name, asks] = plans[id]; copied.textContent = '';
    letter.value = ['안녕하세요, 촬영 문의드려요.', `상품: ${name}`, ...asks.map(a => `${a}: ${kept[a] || ''}`.trimEnd())].join('\n');
  };
  const pick = id => { const r = radios.find(r => r.value === id); if (r) { r.checked = true; write(id); } };
  radios.forEach(r => r.addEventListener('change', () => write(r.value)));
  all('[data-pick]').forEach(a => a.addEventListener('click', () => pick(a.dataset.pick)));
  pick(radios.find(r => r.checked)?.value || 'basic');

  /* 새 창이 열리기 전에 복사를 끝내야 해서 바로 끝나는 방식을 먼저 쓴다 */
  const copy = text => {
    const t = document.createElement('textarea'); t.value = text; t.readOnly = true; t.style.cssText = 'position:fixed;top:0;left:0;opacity:0;font-size:16px'; document.body.append(t);
    t.select(); t.setSelectionRange(0, text.length); let ok = false; try { ok = document.execCommand('copy'); } catch {} t.remove();
    return ok ? Promise.resolve() : navigator.clipboard ? navigator.clipboard.writeText(text) : Promise.reject();
  };
  $('send').addEventListener('click', () => {
    window.countEvent?.('dm_open'); // 몇 번 눌렀는지만 센다. 적은 내용은 보내지 않는다
    copy(letter.value).then(() => { copied.textContent = '복사했어요. DM 창에 붙여 넣어 주세요.'; }, () => { copied.textContent = '복사가 안 됐어요. 위 내용을 직접 복사해서 보내주세요.'; });
  });

  for (const type of ['contextmenu', 'dragstart']) document.addEventListener(type, e => { if (e.target.closest?.('img')) e.preventDefault(); });
  $('year').textContent = new Date().getFullYear();
})();
