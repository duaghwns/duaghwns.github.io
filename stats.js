/* 방문자 수 세기(구글 애널리틱스).
   - 공개 주소에서만 돈다. 미리보기와 자동 시험은 세지 않는다.
   - 주소 뒤에 ?count=off 를 붙여 한 번 열면 그 브라우저는 빠지고, ?count=on 이면 다시 센다.
   - <script data-only-visit> 인 페이지(내 파일을 여는 도구)는 방문만 세고, 그 뒤에 누른 것은 아무것도 보내지 않는다. */
(() => {
  'use strict';
  const ID = 'G-W8M16JYBC6', KEY = 'count-off', onlyVisit = 'onlyVisit' in document.currentScript.dataset;
  const want = new URLSearchParams(location.search).get('count'); let off = false, saved = true;
  try {
    if (want === 'off') localStorage.setItem(KEY, '1'); else if (want === 'on') localStorage.removeItem(KEY);
    off = localStorage.getItem(KEY) === '1';
  } catch { saved = false; }
  if (want === 'off' || want === 'on') {
    const note = document.createElement('p'); note.setAttribute('role', 'status');
    note.textContent = !saved ? '이 브라우저에서는 저장이 막혀 있어 바꾸지 못했어요.' : off ? '이 브라우저는 이제 방문자 수에서 빠져요.' : '이 브라우저도 다시 방문자 수에 들어가요.';
    note.style.cssText = 'position:fixed;z-index:99999;left:50%;bottom:28px;transform:translateX(-50%);width:max-content;max-width:calc(100vw - 40px);margin:0;padding:14px 20px;background:#101010;color:#fff;border:1px solid #ffffff40;font:500 16px/1.5 -apple-system,"Apple SD Gothic Neo","Malgun Gothic",sans-serif;word-break:keep-all;text-align:center';
    document.body.append(note); setTimeout(() => note.remove(), 8000);
  }
  if (off || navigator.webdriver || location.hostname !== 'duaghwns.github.io') return;

  const layer = window.dataLayer = window.dataLayer || [];
  function tag() { layer.push(arguments); }
  /* 도구 페이지: 방문이 보내지면 집계를 끈다. 그 전 몇 초 동안은 누른 링크가 집계에 닿지 않게 한다 */
  const root = document.documentElement, shield = e => { if (e.target.closest?.('a[href]')) e.stopPropagation(); }, taps = ['click', 'auxclick', 'keyup', 'mousedown', 'mouseup'];
  const stop = () => { window['ga-disable-' + ID] = true; taps.forEach(k => root.removeEventListener(k, shield)); };
  if (onlyVisit) taps.forEach(k => root.addEventListener(k, shield));
  tag('js', new Date());
  tag('config', ID, { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false });
  tag('event', 'page_view', onlyVisit ? { engagement_time_msec: 100, event_callback: stop } : {});
  if (!onlyVisit) window.countEvent = name => tag('event', name);
  const s = document.createElement('script'); s.async = true; if (onlyVisit) { s.onload = () => setTimeout(stop, 8000); s.onerror = stop; } s.src = 'https://www.googletagmanager.com/gtag/js?id=' + ID; document.head.append(s);
})();
