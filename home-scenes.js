'use strict';
/* 프로그램 카드에 그리는 그림.
   각 함수는 (g, w, h, t, m)을 받는다.
   g: 2D 컨텍스트, w·h: CSS 픽셀 크기, t: 초, m: {x, y, on} 카드 안의 포인터.
   같은 그림을 작은 캔버스(망점)와 큰 캔버스(컬러)에 한 번씩 그리므로 상태를 두지 않는다. */
window.HomeScenes = (() => {
  const TAU = Math.PI * 2;
  const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, k) => a + (b - a) * k;
  const ease = k => { k = clamp(k); return k * k * (3 - 2 * k); };
  const font = (px, weight = 600) => `${weight} ${px}px "IBM Plex Sans KR", "Apple SD Gothic Neo", sans-serif`;

  const box = (g, x, y, w, h, r, fill) => {
    g.beginPath(); g.roundRect(x, y, w, h, r);
    if (fill) { g.fillStyle = fill; g.fill(); }
  };
  const dot = (g, x, y, r, fill) => { g.beginPath(); g.arc(x, y, Math.max(0, r), 0, TAU); g.fillStyle = fill; g.fill(); };
  const bg = (g, w, h, c) => { g.fillStyle = c; g.fillRect(0, 0, w, h); };

  const photos = {}, dir = document.documentElement.dataset.scenes === 'large' ? '/assets/portfolio/photography' : '/assets/home/sheet'; // 소개 페이지는 그림이 커서 큰 사진을 쓴다
  const photo = n => {
    if (!photos[n]) { const i = new Image(); i.src = `${dir}/frame-${n}.webp`; photos[n] = i; }
    return photos[n].complete && photos[n].naturalWidth ? photos[n] : null;
  };
  // 사진의 (fx, fy)를 중심으로 zoom배 확대해 상자를 채운다
  const cover = (g, img, x, y, w, h, fx = .5, fy = .5, zoom = 1) => {
    const s = Math.max(w / img.naturalWidth, h / img.naturalHeight) * zoom;
    const sw = w / s, sh = h / s;
    const sx = clamp(fx * img.naturalWidth - sw / 2, 0, img.naturalWidth - sw);
    const sy = clamp(fy * img.naturalHeight - sh / 2, 0, img.naturalHeight - sh);
    g.drawImage(img, sx, sy, sw, sh, x, y, w, h);
  };

  return {
    preload() { photo('11'); photo('38'); },

    // 한 줄로 적으면 날짜·금액·카테고리로 정리된다
    seedlog(g, w, h, t) {
      bg(g, w, h, '#23b36b');
      const u = Math.min(w, h), k = t % 7, line = '점심 김밥 6000 카드';
      const pw = Math.min(w * .84, u * .95), x = (w - pw) / 2, ih = u * .17;
      const gap = u * .035, rh = u * .13, total = ih + gap + (rh + gap) * 3;
      let y = (h - total) / 2;
      box(g, x, y, pw, ih, ih / 2, '#fff');
      g.font = font(u * .068); g.textBaseline = 'middle'; g.textAlign = 'left'; g.fillStyle = '#0d3d26';
      const typed = line.slice(0, Math.floor(clamp(k / 1.7) * line.length));
      g.fillText(typed, x + ih * .5, y + ih / 2);
      if (k < 2.2 && Math.floor(t * 2.6) % 2) g.fillRect(x + ih * .5 + g.measureText(typed).width + 3, y + ih * .28, 2.5, ih * .44);
      y += ih + gap;
      [['분류', '식비'], ['금액', '6,000원'], ['결제', '카드']].forEach(([a, b], i) => {
        const e = ease((k - 2 - i * .22) / .55) * (1 - ease((k - 6.4) / .5));
        if (e > 0) {
          g.globalAlpha = e;
          const yy = y - (1 - e) * u * .06;
          box(g, x, yy, pw, rh, u * .035, i === 1 ? '#0d3d26' : '#bff0d3');
          g.fillStyle = i === 1 ? '#bff0d3' : '#0d3d26';
          g.font = font(u * .052, 500); g.textAlign = 'left'; g.fillText(a, x + u * .055, yy + rh / 2);
          g.font = font(u * .06); g.textAlign = 'right'; g.fillText(b, x + pw - u * .055, yy + rh / 2);
          g.globalAlpha = 1;
        }
        y += rh + gap;
      });
    },

    // 비슷한 컷 아홉 장에서 한 장을 고른다
    hancut(g, w, h, t, m) {
      bg(g, w, h, '#0d0d0d');
      const img = photo('11'), n = 3, gap = 6, pad = Math.min(w, h) * .055;
      const cw = (w - pad * 2 - gap * 2) / n, ch = (h - pad * 2 - gap * 2) / n;
      const at = m.on ? clamp(Math.floor((m.x - pad) / (cw + gap)), 0, 2) + 3 * clamp(Math.floor((m.y - pad) / (ch + gap)), 0, 2)
        : [4, 2, 6, 1, 8][Math.floor(t / 1.6) % 5];
      const draw = (i, best) => {
        const cx = i % 3, cy = Math.floor(i / 3), grow = best ? Math.min(cw, ch) * .1 : 0;
        const x = pad + cx * (cw + gap) - grow, y = pad + cy * (ch + gap) - grow, a = cw + grow * 2, b = ch + grow * 2;
        g.globalAlpha = best ? 1 : .42;
        if (img) cover(g, img, x, y, a, b, .5 + (cx - 1) * .09, .62 + (cy - 1) * .06, 1.55 + ((i * 7) % 5) * .12);
        else { g.fillStyle = '#6d7a55'; g.fillRect(x, y, a, b); }
        g.globalAlpha = 1;
        if (!best) return;
        g.lineWidth = 4; g.strokeStyle = '#fff'; g.strokeRect(x, y, a, b);
        const r = Math.min(a, b) * .12, sx = x + r * 1.7, sy = y + r * 1.7;
        g.beginPath();
        for (let p = 0; p < 10; p++) { const q = p % 2 ? r * .44 : r, th = p * Math.PI / 5 - Math.PI / 2; g.lineTo(sx + Math.cos(th) * q, sy + Math.sin(th) * q); }
        g.closePath(); g.fillStyle = '#ffd23f'; g.fill();
      };
      for (let i = 0; i < 9; i++) if (i !== at) draw(i, false);
      draw(at, true);
    },

    // 휴대폰에서 사진을 밀어 남기거나 지운다
    hancutmobile(g, w, h, t, m) {
      bg(g, w, h, '#a9cdb6');
      const ph = Math.min(h * .9, w * 1.5), pw = ph * .5, x = (w - pw) / 2, y = (h - ph) / 2, r = pw * .14, e = pw * .03;
      const list = ['38', '11', '17', '05', '23', '09'], seq = m.on ? 0 : t / 2.1, step = Math.floor(seq), k = seq - step;
      const dir = m.on ? 0 : [-1, 1, -1, -1, 1][step % 5], cw = pw * .84, ch = ph * .56, cy = y + ph * .13 + ch / 2;
      const dx = m.on ? clamp((m.x - w / 2) / (w * .32), -1, 1) * cw * .62 : dir * (ease((k - .3) / .3) * cw * .4 + ease((k - .62) / .3) * w * .9);
      box(g, x, y, pw, ph, r, '#111'); box(g, x + e, y + e, pw - e * 2, ph - e * 2, r - e, '#f7f7f5');
      box(g, x + pw * .35, y + ph * .032, pw * .3, ph * .03, ph * .015, '#111');
      const card = (n, ox, s, a) => {
        const img = photo(n); g.save(); g.translate(w / 2 + ox, cy + (1 - s) * ch * .72); g.rotate(ox / cw * .24); g.scale(s, s); g.globalAlpha = a;
        g.beginPath(); g.roundRect(-cw / 2, -ch / 2, cw, ch, pw * .06); g.clip();
        if (img) cover(g, img, -cw / 2, -ch / 2, cw, ch, .5, .55, 1); else { g.fillStyle = '#6d7a55'; g.fillRect(-cw / 2, -ch / 2, cw, ch); }
        g.restore(); g.globalAlpha = 1;
      };
      const pull = clamp(Math.abs(dx) / (cw * .5)), at = i => list[(step + i) % list.length];
      card(at(1), 0, .93 + pull * .07, 1); card(at(0), dx, 1, 1);
      const by = y + ph * .83, br = pw * .105, side = Math.abs(dx) < cw * .06 ? 0 : Math.sign(dx);
      const round = (bx, on, c) => { dot(g, bx, by, br * (on ? 1.18 : 1), on ? c : '#fff'); g.lineWidth = br * .12; g.strokeStyle = c; g.stroke(); };
      const hx = w / 2 - pw * .24, xx = w / 2 + pw * .24, q = br * .42;
      round(hx, side < 0, '#1fa653'); g.fillStyle = side < 0 ? '#fff' : '#1fa653';
      g.beginPath(); g.moveTo(hx, by + q); g.bezierCurveTo(hx - q * 2.1, by - q * .2, hx - q * .9, by - q * 1.5, hx, by - q * .45); g.bezierCurveTo(hx + q * .9, by - q * 1.5, hx + q * 2.1, by - q * .2, hx, by + q); g.fill();
      round(xx, side > 0, '#e0352f'); g.strokeStyle = side > 0 ? '#fff' : '#e0352f'; g.lineWidth = br * .2; g.lineCap = 'round';
      g.beginPath(); g.moveTo(xx - q * .75, by - q * .75); g.lineTo(xx + q * .75, by + q * .75); g.moveTo(xx + q * .75, by - q * .75); g.lineTo(xx - q * .75, by + q * .75); g.stroke(); g.lineCap = 'butt';
    },

    // 트랙패드 모서리를 누르면 창이 그 자리로 간다
    padkey(g, w, h, t, m) {
      bg(g, w, h, '#6a56f7');
      const u = Math.min(w, h), pw = Math.min(w * .8, u * .95), x = (w - pw) / 2;
      const sh = h * .4, th = h * .36, gap = h * .06, y = (h - sh - th - gap) / 2, ty = y + sh + gap;
      const seq = t / 1.5, step = Math.floor(seq), order = [1, 2, 0, 3];
      const c = m.on ? (m.x > w / 2 ? 1 : 0) + (m.y > h / 2 ? 2 : 0) : order[step % 4], prev = m.on ? c : order[(step + 3) % 4];
      const e = m.on ? 1 : ease((seq - step) / .3);
      box(g, x, y, pw, sh, u * .035, '#1c1553');
      const slot = i => ({ x: i % 2 ? .5 : 0, y: i > 1 ? .5 : 0 });
      const a = slot(prev), b = slot(c), q = u * .022;
      const wx = x + q + lerp(a.x, b.x, e) * (pw - q), wy = y + q + lerp(a.y, b.y, e) * (sh - q);
      box(g, wx, wy, pw / 2 - q * 1.5, sh / 2 - q * 1.5, u * .02, '#fff');
      for (let i = 0; i < 3; i++) dot(g, wx + u * (.035 + i * .032), wy + u * .035, u * .0105, ['#ff5f57', '#febc2e', '#28c840'][i]);
      box(g, x, ty, pw, th, u * .05); g.lineWidth = u * .018; g.strokeStyle = '#fff'; g.stroke();
      const s = u * .11, inset = u * .04;
      for (let i = 0; i < 4; i++) {
        const px = i % 2 ? x + pw - inset - s : x + inset, py = i > 1 ? ty + th - inset - s : ty + inset;
        box(g, px, py, s, s, u * .025, i === c ? '#fff' : '#a99dff');
        if (i !== c) continue;
        const k = m.on ? (t * .9) % 1 : clamp((seq - step) * 1.4);
        dot(g, px + s / 2, py + s / 2, s * .2, '#6a56f7');
        g.save(); box(g, x, ty, pw, th, u * .05); g.clip();
        g.globalAlpha = 1 - k; g.lineWidth = 3; g.beginPath(); g.arc(px + s / 2, py + s / 2, s * (.5 + k * 1.3), 0, TAU); g.stroke();
        g.restore();
      }
    },

    // 떠 있는 메모에 할 일과 마감일
    tickit(g, w, h, t, m) {
      bg(g, w, h, '#d9dce3');
      const u = Math.min(w, h), px = m.on ? (m.x / w - .5) : Math.sin(t * .5) * .3;
      const note = (cx, cy, s, rot, fill) => {
        g.save(); g.translate(cx, cy); g.rotate(rot);
        box(g, -s / 2 + s * .03, -s / 2 + s * .045, s, s, 3, '#a9aebb');
        box(g, -s / 2, -s / 2, s, s, 3, fill);
        g.translate(-s / 2, -s / 2);
      };
      note(w * .5 + u * .2, h * .5 - u * .16, u * .5, .13 + px * .1, '#ff8f70'); g.restore();
      const s = u * .72;
      note(w * .5 - u * .06, h * .5 + u * .04, s, -.05 + px * .07, '#ffd83d');
      g.fillStyle = '#17150c'; g.textBaseline = 'middle'; g.textAlign = 'left';
      g.font = font(s * .1); g.fillText('오늘 할 일', s * .09, s * .14);
      const k = (t % 6) / 6, items = ['장보기', '원고 보내기', '사진 백업'];
      items.forEach((v, i) => {
        const y = s * (.36 + i * .19), e = ease((k - .12 - i * .2) / .07) * (1 - ease((k - .93) / .06)), b = s * .095;
        g.lineWidth = s * .014; g.strokeStyle = '#17150c'; g.strokeRect(s * .09, y - b / 2, b, b);
        g.font = font(s * .083, 500); g.globalAlpha = 1 - e * .5; g.fillText(v, s * .24, y);
        const tw = g.measureText(v).width; g.globalAlpha = 1;
        if (!e) return;
        g.fillRect(s * .24, y - s * .004, tw * e, s * .012);
        g.lineWidth = s * .03; g.beginPath(); g.moveTo(s * .1, y - s * .005); g.lineTo(s * .13, y + s * .03); g.lineTo(s * .13 + s * .08 * e, y + s * .03 - s * .1 * e); g.stroke();
      });
      g.font = font(s * .066); g.textAlign = 'right'; g.fillText('마감 금요일', s * .91, s * .9);
      g.restore();
    },

    // 가늘게 뜬 눈이 포인터를 따라본다
    silnun(g, w, h, t, m) {
      bg(g, w, h, '#1b1c2b');
      const u = Math.min(w, h), cx = w / 2, cy = h * .53, ew = Math.min(w * .43, u * .5);
      const blink = Math.pow(Math.abs(Math.sin(t * .55)), 26);
      const wide = m.on ? 1 : .42 + .1 * Math.sin(t * .8);
      const o = Math.max(.02, wide * (1 - blink)) * ew * .62;
      const dx = m.on ? clamp((m.x - cx) / (w * .5), -1, 1) : Math.sin(t * .7) * .7, dy = m.on ? clamp((m.y - cy) / (h * .5), -1, 1) : 0;
      const lid = () => { g.beginPath(); g.moveTo(cx - ew, cy); g.quadraticCurveTo(cx, cy - o * 2, cx + ew, cy); g.quadraticCurveTo(cx, cy + o * 1.5, cx - ew, cy); g.closePath(); };
      g.strokeStyle = '#f4f1ee'; g.lineCap = 'round'; g.lineWidth = u * .026;
      for (let i = -2; i <= 2; i++) {
        const k = .5 + i * .16, bx = lerp(lerp(cx - ew, cx, k), lerp(cx, cx + ew, k), k), by = lerp(lerp(cy, cy - o * 2, k), lerp(cy - o * 2, cy, k), k);
        g.beginPath(); g.moveTo(bx + i * u * .012, by - u * .05); g.lineTo(bx + i * u * .035, by - u * .13); g.stroke();
      }
      lid(); g.fillStyle = '#f4f1ee'; g.fill(); g.save(); g.clip();
      const ix = cx + dx * ew * .5, iy = cy + dy * o * .35 - o * .1, r = ew * .37;
      dot(g, ix, iy, r, '#e4261c'); dot(g, ix, iy, r * (m.on ? .62 : .46), '#0b0b12'); dot(g, ix + r * .3, iy - r * .32, r * .15, '#fff');
      g.restore();
      lid(); g.lineWidth = u * .02; g.lineJoin = 'round'; g.stroke();
      if (m.on || Math.floor(t * 1.4) % 2) dot(g, w - u * .1, u * .1, u * .03, '#ff3b30');
    },

    // 흩어진 파일이 폴더별로 줄을 선다
    photosorter(g, w, h, t, m) {
      bg(g, w, h, '#1f6bff');
      const u = Math.min(w, h), n = 12, k = m.on ? 1 : ease(clamp(Math.sin(t * .75) * 1.7 + .5));
      const colW = w * .27, gap = w * .035, x0 = (w - colW * 3 - gap * 2) / 2, top = h * .12, fh = (h * .74) / 4.4;
      ['JPG', 'RAW', 'PNG'].forEach((v, c) => {
        const x = x0 + c * (colW + gap);
        box(g, x, top, colW, h * .78, u * .025, '#0f49c4');
        g.fillStyle = '#cfe0ff'; g.font = font(u * .058); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v, x + colW / 2, top + u * .055);
      });
      for (let i = 0; i < n; i++) {
        const c = (i * 5) % 3, r = Math.floor(i / 3), rnd = s => { const v = Math.sin(i * 91.7 + s * 47.3) * 43758.5; return v - Math.floor(v); };
        const e = ease(clamp(k * 1.7 - rnd(3) * .7)), fw = colW * .82, hh = fh * .84;
        const ax = rnd(1) * (w - fw), ay = rnd(2) * (h - hh), bx = x0 + c * (colW + gap) + (colW - fw) / 2, by = top + u * .11 + r * fh * .98;
        g.save(); g.translate(lerp(ax, bx, e) + fw / 2, lerp(ay, by, e) + hh / 2); g.rotate((rnd(4) - .5) * 1.1 * (1 - e));
        box(g, -fw / 2, -hh / 2, fw, hh, u * .014, '#fff');
        const hue = ['#ffb52e', '#0d1b3d', '#ff6a4d'][c];
        g.fillStyle = hue; g.fillRect(-fw * .42, -hh * .38, fw * .84, hh * .76);
        g.beginPath(); g.moveTo(-fw * .42, hh * .38); g.lineTo(-fw * .1, -hh * .08); g.lineTo(fw * .1, hh * .16); g.lineTo(fw * .22, 0); g.lineTo(fw * .42, hh * .38); g.fillStyle = '#ffffffb0'; g.fill();
        g.restore();
      }
    },

    // 사진에 담긴 촬영 정보가 캡션이 된다
    metashaper(g, w, h, t, m) {
      bg(g, w, h, '#ffb224');
      const img = photo('38'), u = Math.min(w, h), ph = h * .84, pw = Math.min(w * .7, ph * .74), x = (w - pw) / 2, y = (h - ph) / 2, b = pw * .055;
      const tilt = m.on ? (m.x / w - .5) * .1 : Math.sin(t * .6) * .025;
      g.save(); g.translate(w / 2, h / 2); g.rotate(tilt); g.translate(-w / 2, -h / 2);
      g.fillStyle = '#fff'; g.fillRect(x, y, pw, ph);
      const ih = ph * .72;
      if (img) cover(g, img, x + b, y + b, pw - b * 2, ih - b, .5, .55, 1.1); else { g.fillStyle = '#c96a00'; g.fillRect(x + b, y + b, pw - b * 2, ih - b); }
      const lines = ['f/2.8   1/250s', 'ISO 400   50mm'], k = t % 6;
      g.fillStyle = '#1b1206'; g.textAlign = 'left'; g.textBaseline = 'middle'; g.font = font(Math.min(pw * .088, u * .07));
      let left = Math.floor(clamp((k - .4) / 2) * lines.join('').length);
      if (k > 5.6) left = 0;
      lines.forEach((v, i) => { g.fillText(v.slice(0, Math.max(0, left)), x + b, y + ih + (ph - ih) * (.32 + i * .38)); left -= v.length; });
      const sy = y + b + (ih - b) * clamp(k / 2.4); if (k < 2.4) { g.fillStyle = '#fff'; g.fillRect(x + b, sy, pw - b * 2, 2.5); }
      g.restore();
    },

    // 디스크를 차지한 만큼의 면적
    neatline(g, w, h, t, m) {
      bg(g, w, h, '#20263f');
      const colors = ['#0a7cff', '#ff8a2a', '#2fb457', '#c033d6', '#ef2b52', '#5fb0ff', '#ffd23f', '#7be0a0'];
      const wt = colors.map((_, i) => [9, 5, 4.4, 3.4, 2.2, 2, 1.4, 1][i] * (1 + .22 * Math.sin(t * .7 + i * 1.9)));
      const pad = Math.min(w, h) * .05, gap = 5, cells = [];
      const split = (ids, x, y, a, b) => {
        if (ids.length === 1) { cells.push([ids[0], x, y, a, b]); return; }
        const sum = ids.reduce((s, i) => s + wt[i], 0); let acc = 0, cut = 0;
        while (cut < ids.length - 1 && (acc < sum * .42 || !cut)) acc += wt[ids[cut++]];
        const k = acc / sum, l = ids.slice(0, cut), r = ids.slice(cut);
        if (a > b) { split(l, x, y, a * k, b); split(r, x + a * k, y, a * (1 - k), b); }
        else { split(l, x, y, a, b * k); split(r, x, y + b * k, a, b * (1 - k)); }
      };
      split(colors.map((_, i) => i), pad, pad, w - pad * 2, h - pad * 2);
      for (const [i, x, y, a, b] of cells) {
        const hit = m.on && m.x >= x && m.x < x + a && m.y >= y && m.y < y + b;
        const q = gap / 2; box(g, x + q, y + q, Math.max(1, a - gap), Math.max(1, b - gap), 6, hit ? '#fff' : colors[i]);
        const r = Math.min(a, b) * .3;
        dot(g, x + a / 2, y + b / 2, hit ? r * 1.25 : r, hit ? colors[i] : '#ffffff38');
      }
    },

    // 서로 이어진 사이와 한쪽만 이어진 사이
    followtracker(g, w, h, t, m) {
      bg(g, w, h, '#ff5a8c');
      const u = Math.min(w, h), n = 6, lx = w * .2, rx = w * .8, pad = h * .13, r = Math.min(u * .055, h * .055);
      const y = (i, s) => pad + i * (h - pad * 2) / (n - 1) + Math.sin(t * .9 + i * 1.7 + s) * u * .012;
      const pairs = [[0, 1], [1, 0], [2, 3], [3, 2], [5, 5]], near = m.on ? Math.round((m.y - pad) / ((h - pad * 2) / (n - 1))) : Math.floor(t / 1.1) % 6;
      g.lineCap = 'round';
      const curve = (a, b, on) => { g.beginPath(); g.moveTo(lx, y(a, 0)); g.bezierCurveTo(w * .5, y(a, 0), w * .5, y(b, 2), rx, y(b, 2)); g.lineWidth = on ? u * .026 : u * .011; g.strokeStyle = on ? '#fff' : '#7d0f35'; g.stroke(); };
      const side = m.on && m.x > w / 2 ? 1 : 0;
      for (const p of pairs) if (p[side] !== near) curve(p[0], p[1], false);
      for (const p of pairs) if (p[side] === near) curve(p[0], p[1], true);
      const linkedL = new Set(pairs.map(p => p[0])), linkedR = new Set(pairs.map(p => p[1]));
      for (let i = 0; i < n; i++) for (const [x, set, s] of [[lx, linkedL, 0], [rx, linkedR, 2]]) {
        const yy = y(i, s);
        if (set.has(i)) dot(g, x, yy, r * 1.25, '#3d0319');
        else { dot(g, x, yy, r * 1.25, '#ff5a8c'); g.lineWidth = u * .014; g.strokeStyle = '#3d0319'; g.setLineDash([u * .022, u * .026]); g.beginPath(); g.arc(x, yy, r * 1.15, 0, TAU); g.stroke(); g.setLineDash([]); }
      }
    },

    // 긴 대화에서 검색한 말만 밝게
    messageanalyzer(g, w, h, t, m) {
      bg(g, w, h, '#0a5c50');
      const u = Math.min(w, h), row = u * .135, speed = m.on ? (m.y / h - .5) * 60 : 16, pad = w * .07;
      const widths = [.5, .34, .62, .42, .28, .56, .38, .66, .3, .48], total = row * widths.length, shift = (t * (m.on ? 16 : speed)) % total;
      for (let i = -1; i < widths.length * 2 + 2; i++) {
        const j = ((i % widths.length) + widths.length) % widths.length, y = i * row - shift;
        if (y < -row || y > h + row) continue;
        const mine = j % 3 === 1 || j === 5, bw = w * widths[j], x = mine ? w - pad - bw : pad, hit = j === 2 || j === 7, bh = row * .74;
        box(g, x, y, bw, bh, bh / 2, hit ? '#fff' : mine ? '#2c8f7f' : '#16705f');
        if (hit) { const a = bw * .3; box(g, x + bw * .3, y + bh * .24, a, bh * .52, 3, '#ffcc33'); g.fillStyle = '#0a5c50'; g.fillRect(x + bw * .1, y + bh * .43, bw * .16, bh * .14); g.fillRect(x + bw * .64, y + bh * .43, bw * .24, bh * .14); g.font = font(bh * .42); g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('여행', x + bw * .3 + a / 2, y + bh * .52); }
        else { g.fillStyle = mine ? '#8fd1c4' : '#5fab9c'; g.fillRect(x + bw * .12, y + bh * .43, bw * .76, bh * .14); }
      }
      const sh = u * .15; box(g, pad, pad, w - pad * 2, sh, sh / 2, '#ffcc33');
      g.strokeStyle = g.fillStyle = '#06352e'; g.lineWidth = u * .014; g.beginPath(); g.arc(pad + sh * .55, pad + sh * .47, sh * .17, 0, TAU); g.stroke(); g.beginPath(); g.moveTo(pad + sh * .68, pad + sh * .6); g.lineTo(pad + sh * .8, pad + sh * .73); g.stroke();
      g.font = font(sh * .42); g.textAlign = 'left'; g.textBaseline = 'middle'; g.fillText('여행', pad + sh * 1.05, pad + sh * .52);
    }
  };
})();
