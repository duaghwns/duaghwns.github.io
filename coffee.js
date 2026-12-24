'use strict';
/* 커피 한 잔 사 주기: 휴대폰은 카카오페이를 바로 열고, PC와 태블릿은 휴대폰으로 찍을 QR 코드를 띄운다 */
(() => {
  if (/iPhone|iPod|Android.+Mobile/i.test(navigator.userAgent)) return;
  const TEXT = {
    ko: ['커피 한 잔 사 주기', '휴대폰 카메라로 QR 코드를 찍으면 카카오페이가 열려요.\n금액은 편하게 정하시면 돼요.', '고맙습니다. 더 잘 만들게요.', '닫기', '이 기기에서 열기', '카카오페이 QR 코드'],
    en: ['Buy me a coffee', 'Scan the QR code with your phone to open KakaoPay (Korea only).\nAny amount is welcome.', 'Thank you!', 'Close', 'Open on this device', 'KakaoPay QR code'],
    ja: ['コーヒーをおごる', 'スマホでQRコードを読み取ると、KakaoPay(韓国の決済アプリ)が開きます。\n金額はご自由にどうぞ。', 'ありがとうございます。', '閉じる', 'この端末で開く', 'KakaoPayのQRコード'],
    zh: ['请我喝杯咖啡', '用手机扫描二维码即可打开 KakaoPay(韩国支付应用)。\n金额随意。', '谢谢！', '关闭', '在此设备上打开', 'KakaoPay 二维码'],
  };
  const CSS = `
.coffee { width: min(320px, calc(100vw - 32px)); margin: auto; padding: 28px 24px 16px; border: 0; border-radius: 16px; background: #fff; color: #141414; text-align: center; font: 400 15px/1.55 'IBM Plex Sans KR', system-ui, sans-serif; word-break: keep-all; box-shadow: 0 24px 64px #0005; }
.coffee:focus { outline: none; }
.coffee::backdrop { background: #0e0e0e99; }
.coffee h2 { margin: 0; padding: 0; border: 0; font: inherit; font-weight: 600; font-size: 20px; color: inherit; }
.coffee p { margin: 8px 0 0; font-size: 15px; color: #565654; white-space: pre-line; text-wrap: balance; }
.coffee img { display: block; width: 208px; height: 208px; margin: 14px auto 4px; }
.coffee a { display: none; align-items: center; justify-content: center; min-height: 44px; margin-top: 6px; color: #141414; text-decoration: underline; text-underline-offset: 4px; }
.coffee button { width: 100%; min-height: 48px; margin: 14px 0 0; padding: 0; border: 0; border-radius: 10px; background: #141414; color: #fff; font: inherit; font-weight: 600; cursor: pointer; }
.coffee button:focus-visible, .coffee a:focus-visible { outline: 2px solid #141414; outline-offset: 3px; }
@media (hover: none) { .coffee a { display: flex; } }
@media (max-height: 460px) { .coffee { padding: 16px 20px 10px; } .coffee img { width: 150px; height: 150px; margin-top: 8px; } .coffee .thanks { display: none; } }`;
  let box = null;
  const make = href => {
    const css = document.createElement('style'); css.textContent = CSS; document.head.append(css);
    box = document.createElement('dialog'); box.className = 'coffee'; box.tabIndex = -1; box.setAttribute('aria-labelledby', 'coffee-title');
    box.innerHTML = '<h2 id="coffee-title"></h2><p></p><img src="/assets/coffee-qr.svg" width="208" height="208"><p class="thanks"></p><a target="_blank" rel="noopener noreferrer"></a><button type="button"></button>';
    box.querySelector('a').href = href;
    box.querySelector('button').addEventListener('click', () => box.close());
    box.addEventListener('click', e => { if (e.target !== box) return; const r = box.getBoundingClientRect(); if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) box.close(); });
    document.body.append(box);
  };
  document.addEventListener('click', e => {
    const a = e.target.closest('a[data-coffee]'); if (!a || e.metaKey || e.ctrlKey || e.shiftKey) return;
    e.preventDefault(); if (!box) make(a.href);
    const t = TEXT[document.documentElement.lang.slice(0, 2)] || TEXT.ko, [h, p, thanks] = box.querySelectorAll('h2, p');
    h.textContent = t[0]; p.textContent = t[1]; thanks.textContent = t[2]; box.querySelector('button').textContent = t[3]; box.querySelector('a').textContent = t[4]; box.querySelector('img').alt = t[5];
    box.showModal(); box.focus({ preventScroll: true });
  });
})();
