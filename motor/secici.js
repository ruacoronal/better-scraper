// Sayfada fareyle seçme. mod: 'liste' tekrar eden kutuyu, 'dugme' tek öğeyi seçer. Sonuç panele mesajla gider.
(() => {
  'use strict';
  globalThis.scraperSec?.kapat();
  const S = globalThis.scraper;
  const C = globalThis.scraperDil.c;
  const kap = document.createElement('div');
  kap.style.cssText = 'all:initial;position:fixed;inset:0;pointer-events:none;z-index:2147483647';
  const g = kap.attachShadow({ mode: 'open' });
  g.innerHTML = `<style>
    .k{position:fixed;border:2px solid #0a7a45;background:rgba(10,122,69,.12);border-radius:3px;box-sizing:border-box}
    .n{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);background:#0b2545;color:#fff;font:700 13px/1.4 "Segoe UI",system-ui,sans-serif;padding:9px 14px;border-radius:8px}
  </style><div class="n" role="status"></div>`;
  const not = g.querySelector('.n');
  let mod = 'liste';
  let secili = null;
  const temizle = () => g.querySelectorAll('.k').forEach((k) => k.remove());
  const cerceve = (l) => {
    temizle();
    for (const e of l.slice(0, 80)) {
      const r = e.getBoundingClientRect();
      if (r.bottom < 0 || r.top > innerHeight || !r.width) continue;
      const k = document.createElement('div');
      k.className = 'k';
      Object.assign(k.style, { left: `${r.left}px`, top: `${r.top}px`, width: `${r.width}px`, height: `${r.height}px` });
      g.append(k);
    }
  };
  const yolla = (m) => chrome.runtime.sendMessage({ tur: 'secildi', mod, ...m }).catch(() => {});
  function uzerinde(e) {
    if (mod === 'dugme') { const b = e.target.closest('a,button,[role=button],li') || e.target; secili = S.tekSecici(b); cerceve([b]); not.textContent = C('Sonraki sayfa düğmesine tıkla. Vazgeçmek için Esc.'); return; }
    secili = S.listedenSec(e.target);
    const l = secili ? [...document.querySelectorAll(secili)] : [];
    cerceve(l);
    not.textContent = l.length ? C('{0} kutu seçilecek. Tıkla, vazgeçmek için Esc.', l.length) : C('Tekrar eden bir kutunun üstüne gel.');
  }
  function tikla(e) {
    e.preventDefault();
    e.stopImmediatePropagation();
    if (e.type !== 'click' || !secili) return;
    yolla({ secici: secili });
    kapat();
  }
  const tus = (e) => { if (e.key === 'Escape') { e.preventDefault(); e.stopImmediatePropagation(); yolla({ secici: null }); kapat(); } };
  const T = ['pointerdown', 'mousedown', 'mouseup', 'pointerup', 'click'];
  function kapat() {
    document.removeEventListener('mouseover', uzerinde, true);
    for (const t of T) window.removeEventListener(t, tikla, true);
    window.removeEventListener('keydown', tus, true);
    window.removeEventListener('scroll', temizle, true);
    kap.remove();
  }
  globalThis.scraperSec = {
    kapat,
    basla(m) {
      mod = m;
      not.textContent = m === 'dugme' ? C('Sonraki sayfa düğmesine tıkla. Vazgeçmek için Esc.') : C('Almak istediğin kutulardan birine tıkla. Vazgeçmek için Esc.');
      document.documentElement.append(kap);
      document.addEventListener('mouseover', uzerinde, true);
      for (const t of T) window.addEventListener(t, tikla, true);
      window.addEventListener('keydown', tus, true);
      window.addEventListener('scroll', temizle, true);
    },
    // Bulunan listeyi iki saniye çerçeveler.
    goster(s) { document.documentElement.append(kap); not.remove(); const l = [...document.querySelectorAll(s)]; l[0]?.scrollIntoView({ block: 'center' }); setTimeout(() => cerceve(l), 60); setTimeout(() => kap.remove(), 2200); },
  };
})();
