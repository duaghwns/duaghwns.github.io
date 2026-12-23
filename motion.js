'use strict';
// 움직임 설정: 기기의 '애니메이션 끄기/동작 줄이기'를 따르되, 방문자가 직접 켜면 그 선택을 기억한다.
// 화면을 그리기 전에 <html data-motion="on|off">를 정하고, 나머지 스크립트와 CSS는 이 값을 본다.
(() => {
  const root = document.documentElement, asked = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let saved = null; try { saved = localStorage.getItem('motion'); } catch {}
  root.dataset.motion = asked && saved !== 'on' ? 'off' : 'on';
  if (!asked) return;
  const choose = v => { try { localStorage.setItem('motion', v); } catch {} location.reload(); };
  const button = (text, run) => { const b = document.createElement('button'); b.type = 'button'; b.textContent = text; b.addEventListener('click', run); return b; };
  addEventListener('DOMContentLoaded', () => {
    const css = document.createElement('style');
    css.textContent = `.motion-note{position:fixed;z-index:60;left:50%;top:76px;transform:translateX(-50%);display:flex;flex-wrap:wrap;align-items:center;gap:10px 18px;width:max-content;max-width:calc(100vw - 32px);padding:12px 12px 12px 18px;background:#f2f2f0;color:#0e0e0e;border:1px solid #0e0e0e;font-size:15px;line-height:1.5;word-break:keep-all}
.motion-note p{margin:0;flex:1 1 15em}.motion-note div{display:flex;gap:8px}
.motion-note button{min-height:44px;padding:0 16px;border:1px solid #0e0e0e;border-radius:0;background:none;color:#0e0e0e;font:inherit;font-weight:600;white-space:nowrap;cursor:pointer}.motion-note button:first-child{background:#0e0e0e;color:#f2f2f0}
.motion-switch{min-height:44px;padding:0;border:0;background:none;color:inherit;font:inherit;text-decoration:underline;text-underline-offset:4px;cursor:pointer}`;
    document.head.append(css);
    const nav = document.querySelector('.foot nav, .foot'), on = root.dataset.motion === 'on';
    if (nav) { const b = button(on ? '움직임 끄기' : '움직임 켜기', () => choose(on ? 'off' : 'on')); b.className = 'motion-switch'; nav.append(b); }
    if (on || saved === 'off') return;
    const note = document.createElement('aside'), p = document.createElement('p'), row = document.createElement('div');
    note.className = 'motion-note'; note.setAttribute('aria-label', '움직임 설정'); p.textContent = '기기의 애니메이션 설정이 꺼져 있어 움직임을 멈췄습니다.';
    row.append(button('움직임 켜기', () => choose('on')), button('그대로 보기', () => { try { localStorage.setItem('motion', 'off'); } catch {} note.remove(); }));
    note.append(p, row); document.body.append(note);
  });
})();
