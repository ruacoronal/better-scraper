// Çıkarım motoru. Bütün işlevler (belge, adres) alır; hem açık sekmede hem panelde indirilen HTML üzerinde çalışır.
// Kod değişince SURUM artırılmalı: açık sekmede kalan eski motor ancak böyle yenilenir.
(() => {
  'use strict';
  const SURUM = 13;
  if (globalThis.scraper?.surum === SURUM) return;
  const S = (globalThis.scraper = { surum: SURUM });
  const C = globalThis.scraperDil.c;

  // ---------------------------------------------------------------- temel
  const ATLA = new Set(['SCRIPT', 'STYLE', 'NOSCRIPT', 'TEMPLATE', 'SVG', 'svg', 'IFRAME']);
  const BLOK = /^(P|DIV|LI|UL|OL|TR|TABLE|SECTION|ARTICLE|H[1-6]|BR|DT|DD|HEADER|FOOTER|BLOCKQUOTE|FIGURE|TD|TH)$/;
  const sade = (s) => String(s ?? '').replace(/[\s\u00a0\u200b\ufeff]+/g, ' ').trim();
  S.sade = sade;
  // innerText gibi ama yerleşimi olmayan belgede de çalışır.
  function metin(el, satirli = false) {
    if (!el) return '';
    let s = '';
    (function gez(n) {
      if (n.nodeType === 3) { s += n.nodeValue; return; }
      if (n.nodeType !== 1 || ATLA.has(n.tagName)) return;
      const b = BLOK.test(n.tagName);
      if (b) s += '\n';
      for (const c of n.childNodes) gez(c);
      if (b) s += '\n';
    })(el);
    return satirli ? s.split('\n').map(sade).filter(Boolean).join('\n') : sade(s);
  }
  S.metin = metin;
  const mutlak = (u, adres) => {
    if (!u || /^(data|blob|javascript|about):/i.test(u)) return '';
    try { return new URL(String(u).trim(), adres).href; } catch { return ''; }
  };
  S.mutlak = mutlak;
  const nitelik = (el, ...adlar) => { for (const a of adlar) { const v = el?.getAttribute?.(a); if (v) return v; } return ''; };
  const sinifKimlik = (el) => `${el.getAttribute?.('class') || ''} ${el.id || ''}`.toLowerCase();
  const icinde = (el, desen, ust = 12) => { for (let e = el, i = 0; e && i < ust && e.tagName !== 'BODY'; e = e.parentElement, i++) if (desen.test(sinifKimlik(e))) return true; return false; };
  const sirala = (l) => [...new Set(l.filter(Boolean))];

  // ---------------------------------------------------------------- sayı ve fiyat
  // "kr" üç ülkede kullanılır, birimi metinden bilinemez.
  const BIRIM = {
    '₺': 'TRY', tl: 'TRY', $: 'USD', us$: 'USD', '€': 'EUR', '£': 'GBP', '¥': 'JPY', '￥': 'JPY', 円: 'JPY', 元: 'CNY', '₹': 'INR', 'zł': 'PLN', r$: 'BRL', c$: 'CAD', ca$: 'CAD', a$: 'AUD', au$: 'AUD', nz$: 'NZD', hk$: 'HKD', s$: 'SGD', mx$: 'MXN', '₽': 'RUB', руб: 'RUB', '₴': 'UAH', '₩': 'KRW', 원: 'KRW', 'kč': 'CZK', lei: 'RON', лв: 'BGN', '₪': 'ILS', '฿': 'THB', '₫': 'VND', '₱': 'PHP', '₼': 'AZN', '₸': 'KZT', '₾': 'GEL', kr: '',
    ...Object.fromEntries('TRY USD EUR GBP JPY CNY INR PLN CHF BRL CAD AUD NZD SEK NOK DKK CZK HUF RON BGN RUB UAH KRW AED SAR QAR ILS MXN SGD HKD ZAR THB AZN KZT GEL'.split(' ').map((b) => [b.toLowerCase(), b])),
  };
  const ISARET = Object.keys(BIRIM).sort((a, b) => b.length - a.length).map((k) => { const k2 = k.replace(/\$/g, '\\$'); return /^\p{L}/u.test(k) ? `(?<!\\p{L})${k2}${/\p{L}$/u.test(k) && !/[円元원]/.test(k) ? '(?!\\p{L})' : ''}` : k2; }).join('|');
  const SAYI = String.raw`\d{1,3}(?:[.,'\u2019 ]\d{3})+(?:[.,]\d{1,2})?(?!\d)|\d+(?:[.,]\d{1,2})?(?!\d)`;
  const FIYAT = new RegExp(String.raw`(?:(${ISARET})\.?\s*(${SAYI}))|(?:(${SAYI})(?:[.,][-–])?\s*(${ISARET.replaceAll('(?<!\\p{L})', '')}))`, 'giu');
  // "1.299,90", "1,299.90", "1.299" ve "1299.9" biçimlerini çözer. Üç haneli son grup binliktir.
  S.sayi = (v) => {
    if (typeof v === 'number') return Number.isFinite(v) ? v : null;
    let s = String(v ?? '').replace(/[^\d.,-]/g, '');
    if (!/\d/.test(s)) return null;
    const son = Math.max(s.lastIndexOf('.'), s.lastIndexOf(','));
    if (son >= 0) {
      const kalan = s.length - son - 1;
      const bas = s.slice(0, son).replace(/[.,]/g, '');
      const ayni = s.split(s[son]).length > 2;
      s = (kalan === 3 && (ayni || !/^-?0?$/.test(bas))) || ayni ? bas + s.slice(son + 1) : `${bas || 0}.${s.slice(son + 1)}`;
    }
    const n = Number(s);
    return Number.isFinite(n) ? n : null;
  };
  S.fiyatlar = (m) => [...String(m ?? '').replace(/[\u00a0\u202f]/g, ' ').matchAll(FIYAT)]
    // Üç harfli kodlar büyük yazılır; "300 try" İngilizce bir cümle olabilir.
    .filter((r) => { const k = r[1] ?? r[4]; return !/^[a-z]{3}$/i.test(k) || k === k.toUpperCase() || /^(usd|eur|lei)$/i.test(k); }).map((r) => ({ deger: S.sayi(r[2] ?? r[3]), birim: BIRIM[(r[1] ?? r[4]).toLowerCase()] })).filter((x) => x.deger !== null);

  // ---------------------------------------------------------------- görsel
  S.gorselAdresi = (img, adres) => {
    const enBuyuk = (ss) => String(ss || '').split(/,\s+(?=\S)/).map((p) => { const [u, b] = p.trim().split(/\s+/); return { u, n: parseFloat(b) || 1 }; })
      .filter((x) => x.u && !x.u.startsWith('data:')).sort((a, b) => b.n - a.n)[0]?.u;
    const buyuk = nitelik(img, 'data-zoom-image', 'data-large_image', 'data-large-image', 'data-full', 'data-zoom', 'data-original');
    if (buyuk && /[/.]/.test(buyuk)) return mutlak(buyuk, adres);
    const kaynaklar = [enBuyuk(nitelik(img, 'data-srcset', 'srcset')), ...[...(img.closest?.('picture')?.querySelectorAll('source') || [])].map((s) => enBuyuk(nitelik(s, 'data-srcset', 'srcset'))), nitelik(img, 'data-src', 'data-lazy-src', 'data-lazy'), nitelik(img, 'src')];
    for (const k of kaynaklar) { const u = mutlak(k, adres); if (u) return u; }
    return '';
  };
  // Aynı görselin farklı boyları için ortak anahtar
  const gorselAnahtari = (u) => u.replace(/^https?:\/\//, '').replace(/[?#].*$/, '').replace(/\/\d{2,4}x\d{2,4}(-\d+)?(?=\/)|\/wi:\d+|\/wh:\w+/g, '').replace(/([_-])(\d{2,4}x\d{0,4}|x\d{2,4}|small|medium|large|grande|thumb(nail)?|compact|master)(?=(@\dx)?(\.\w+)?$)/i, '').toLowerCase();
  const gorselTekle = (l) => { const m = new Map(); for (const u of l) if (u && !m.has(gorselAnahtari(u))) m.set(gorselAnahtari(u), u); return [...m.values()]; };

  // ---------------------------------------------------------------- seçici üretme
  const DURUM = /^(active|selected|hover|focus|first|last|odd|even|open|show|hide|hidden|visible|current|disabled|is-|has-|js-|swiper-slide-|slick-|aos-|ng-|lazy|loaded|col-\d|col-(xs|sm|md|lg|xl))/i;
  const kac = (s) => (globalThis.CSS?.escape ? CSS.escape(s) : s.replace(/([^\w-])/g, '\\$1'));
  const siniflar = (el) => [...(el.classList || [])].filter((c) => !DURUM.test(c) && !/\d{3,}|[-_]\d+$/.test(c) && c.length < 50);
  const imza = (el) => `${el.tagName}.${siniflar(el).slice(0, 4).sort().join('.')}`;
  const yalin = (el) => el.tagName.toLowerCase() + siniflar(el).slice(0, 4).map((c) => `.${kac(c)}`).join('');
  const tekMi = (doc, s) => { try { return doc.querySelectorAll(s).length === 1; } catch { return false; } };
  // Tek öğeyi gösteren kısa seçici
  S.tekSecici = (el) => {
    const doc = el.ownerDocument;
    let s = '';
    for (let e = el; e && e.nodeType === 1 && e.tagName !== 'HTML'; e = e.parentElement) {
      let p = e.id && !/\d{4,}/.test(e.id) ? `#${kac(e.id)}` : yalin(e);
      if (!e.id && e.parentElement) {
        const ayni = [...e.parentElement.children].filter((x) => x.tagName === e.tagName);
        if (ayni.length > 1 && [...e.parentElement.children].filter((x) => x.matches(p)).length > 1) p += `:nth-of-type(${ayni.indexOf(e) + 1})`;
      }
      s = s ? `${p} > ${s}` : p;
      if (tekMi(doc, s)) return s;
    }
    return s;
  };
  // Bir kapsayıcının aynı türden çocuklarını (ya da sayfadaki bütün benzerlerini) gösteren seçici
  function listeSecici(ornek, kume) {
    const doc = ornek.ownerDocument;
    const y = yalin(ornek);
    if (y.includes('.')) {
      const hepsi = [...doc.querySelectorAll(y)];
      // Izgara birkaç satır kutusuna bölünmüşse hepsini kapsa.
      if (hepsi.length >= kume.length && hepsi.every((x) => imza(x) === imza(ornek))) return y;
    }
    return `${S.tekSecici(ornek.parentElement)} > ${y}`;
  }

  // ---------------------------------------------------------------- liste bulma
  const YAN = /(^|[\s_-])(nav|navbar|menu|megamenu|breadcrumb|footer|header|sidebar|filter|filtre|facet|pagination|predictive|drawer|sayfalama|cookie|social|language|currency)([\s_-]|$)/;
  const yanda = (el) => {
    if (el.closest('nav, header, footer, aside, [role=navigation]')) return true;
    // "facet__products-list" gibi adlar süzgeç değil ürün listesidir.
    let urunlu = false;
    for (let e = el, i = 0; e && i < 6 && e.tagName !== 'BODY'; e = e.parentElement, i++) { const s = sinifKimlik(e); urunlu ||= /product|urun|item-?list/.test(s); if (YAN.test(s) && (!urunlu || /predictive|drawer|megamenu|footer/.test(s))) return true; }
    return false;
  };
  // Açık sekmede ekranda yer kaplamayan (kapalı menü, gizli arama kutusu) öğe
  const gizli = (el) => !!el.ownerDocument.defaultView && !!el.checkVisibility && !el.checkVisibility();
  function kumeler(kok) {
    const c = [];
    for (const p of [kok, ...kok.querySelectorAll('ul,ol,div,section,tbody,table,main,article,dl')]) {
      if (p.children.length < 3 || ATLA.has(p.tagName)) continue;
      const m = new Map();
      for (const x of p.children) { if (ATLA.has(x.tagName) || x.tagName === 'BR' || x.tagName === 'OPTION') continue; const i = imza(x); if (!m.has(i)) m.set(i, []); m.get(i).push(x); }
      for (const l of m.values()) if (l.length >= 3) c.push(l);
    }
    return c;
  }
  function puanla(l) {
    const o = l.slice(0, 12);
    const oran = (f) => o.filter(f).length / o.length;
    const uz = o.reduce((t, x) => t + Math.min(400, metin(x).length), 0) / o.length;
    if (uz < 3 && !oran((x) => x.querySelector('img'))) return null;
    const gorsel = oran((x) => x.querySelector('img') || x.tagName === 'IMG');
    const bag = oran((x) => x.matches('a[href]') || x.querySelector('a[href]'));
    const fiyat = oran((x) => S.fiyatlar(metin(x).slice(0, 600)).length > 0 || x.querySelector('[class*=price i],[class*=fiyat i],[itemprop=price]'));
    const alan = Math.min(8, o.reduce((t, x) => t + x.querySelectorAll('*').length, 0) / o.length / 3);
    let p = Math.log2(l.length + 1) * (1 + uz / 80 + alan * 0.4 + gorsel * 3 + bag * 1.5 + fiyat * 5);
    if (l[0].tagName === 'TR') p *= 1.6;
    const ceza = (yanda(l[0]) ? 0.1 : 1) * (icinde(l[0], ILGILI, 6) ? 0.3 : 1) * (o.every(gizli) ? 0.1 : 1);
    p *= ceza;
    if (/^(BODY|HTML)$/.test(l[0].parentElement?.tagName)) p *= 0.4;
    return { p, urun: gorsel * fiyat * bag * Math.log2(l.length + 1) * ceza, gorsel, fiyat, bag };
  }
  S.listeler = (doc, adres, sinir = 30) => {
    const m = new Map();
    for (const l of kumeler(doc.body || doc)) {
      const s = puanla(l);
      if (!s) continue;
      let sec;
      try { sec = listeSecici(l[0], l); } catch { continue; }
      const eski = m.get(sec);
      if (!eski || eski.puan < s.p) m.set(sec, { secici: sec, adet: doc.querySelectorAll(sec).length, puan: s.p, urun: s.urun });
    }
    return [...m.values()].filter((x) => x.adet >= 3).sort((a, b) => b.puan - a.puan).slice(0, sinir);
  };
  // Tıklanan öğeyi içeren tekrar eden birimi bulur.
  S.listedenSec = (el) => {
    let iyi = null;
    for (let e = el; e && e.tagName !== 'BODY'; e = e.parentElement) {
      const l = [...(e.parentElement?.children || [])].filter((x) => imza(x) === imza(e));
      if (l.length < 2) continue;
      const p = puanla(l)?.p ?? 0;
      if (!iyi || p > iyi.p * 1.15) iyi = { p, secici: listeSecici(e, l) };
    }
    return iyi?.secici || null;
  };
  // yon: 'genis' bir üst tekrar eden kutu, 'dar' kutunun içindeki tekrar
  S.seviye = (doc, adres, secici, yon) => {
    const ilk = doc.querySelector(secici);
    if (!ilk) return null;
    if (yon === 'genis') {
      for (let e = ilk.parentElement; e && e.tagName !== 'BODY' && e.parentElement; e = e.parentElement) {
        const l = [...e.parentElement.children].filter((x) => imza(x) === imza(e));
        if (l.length >= 2) { const s = listeSecici(e, l); if (s !== secici) return s; }
      }
      return null;
    }
    const ic = [];
    for (const k of [...doc.querySelectorAll(secici)].slice(0, 5)) for (const l of [...kumeler(k), ...(k.children.length === 1 ? [[k.children[0]]] : [])]) ic.push(l);
    const en = ic.map((l) => ({ l, p: puanla(l)?.p ?? 0 })).sort((a, b) => b.p - a.p)[0];
    return en ? `${secici} ${yalin(en.l[0])}` : null;
  };

  // ---------------------------------------------------------------- satır ve sütun çıkarma
  const ICSEL = /^(B|I|EM|STRONG|SPAN|SMALL|SUP|SUB|BR|U|MARK|FONT|WBR)$/;
  function alanlar(kok, adres) {
    const c = new Map();
    const koy = (yol, tur, v, el) => { v = sade(v); if (v && !c.has(`${yol}|${tur}`)) c.set(`${yol}|${tur}`, { v, tur, el }); };
    (function gez(el, yol) {
      if (ATLA.has(el.tagName)) return;
      if (el.tagName === 'IMG') { koy(yol, 'gorsel', S.gorselAdresi(el, adres), el); if (el.alt) koy(yol, 'alt', el.alt, el); return; }
      if (el.tagName === 'A') koy(yol, 'bag', mutlak(el.getAttribute('href'), adres), el);
      const dogrudan = [...el.childNodes].some((n) => n.nodeType === 3 && n.nodeValue.trim());
      const kesik = el.getAttribute('title');
      const butun = dogrudan && [...el.children].every((x) => ICSEL.test(x.tagName) && !x.querySelector('a,img'));
      if (dogrudan) {
        const t = butun ? metin(el) : sade([...el.childNodes].filter((n) => n.nodeType === 3).map((n) => n.nodeValue).join(' '));
        // Kesilmiş başlığın tamamı title niteliğindedir.
        koy(yol, 'metin', kesik && /(\.\.\.|…)$/.test(t) && kesik.length > t.length ? kesik : t, el);
      }
      if (butun) return;
      const say = {};
      for (const x of el.children) { const y = yalin(x); say[y] = (say[y] || 0) + 1; gez(x, `${yol}>${y}${say[y] > 1 ? `:${say[y]}` : ''}`); }
    })(kok, '');
    return c;
  }
  function sutunAdi(anahtar, ornekler) {
    const { tur, el } = ornekler[0];
    if (tur === 'gorsel') return C('Görsel');
    if (tur === 'bag') return C('Bağlantı');
    if (tur === 'alt') return C('Görsel açıklaması');
    if (ornekler.filter((o) => S.fiyatlar(o.v).length === 1 && o.v.length < 40).length > ornekler.length * 0.6) return /(^|\W|_)(old|eski|was|compare|list)/i.test(sinifKimlik(el)) || el.closest('del,s') ? C('Eski fiyat') : C('Fiyat');
    if (el.closest('h1,h2,h3,h4,h5,h6')) return C('Başlık');
    if (el.tagName === 'TIME' || ornekler.every((o) => /^\d{1,2}[./]\d{1,2}[./]\d{2,4}/.test(o.v))) return C('Tarih');
    for (let e = el, i = 0; e && i < 3; e = e.parentElement, i++) {
      const s = siniflar(e).find((x) => /^[a-zğüşıöç][\w-]{2,24}$/i.test(x) && !/^(text|row|col|d|m|p|mt|mb|flex|grid|w|h|btn|font|bg|css|sc)(-|$)/i.test(x));
      if (s) { const a = s.replace(/^.*__/, '').replace(/[-_]+/g, ' ').replace(/([a-z])([A-Z])/g, '$1 $2').toLowerCase(); return a[0].toUpperCase() + a.slice(1); }
    }
    return tur === 'metin' && el.tagName === 'A' ? C('Bağlantı metni') : C('Metin');
  }
  S.satirlar = (doc, adres, secici) => {
    const l = [...doc.querySelectorAll(secici)];
    if (!l.length) return { sutunlar: [], satirlar: [] };
    if (l[0].tagName === 'TR') return tablo(l, adres);
    const ham = l.map((x) => alanlar(x, adres));
    const say = new Map();
    for (const h of ham) for (const [k, v] of h) { if (!say.has(k)) say.set(k, []); say.get(k).push(v); }
    const esik = Math.max(1, Math.ceil(l.length * 0.15));
    // Yinelenen parçalar (galerinin öteki görselleri gibi) ancak satırların üçte birinde varsa sütun olur.
    let anahtarlar = [...say].filter(([k, v]) => v.length >= (/:\d/.test(k) ? Math.max(esik, l.length * 0.34) : esik) && !(v[0].tur === 'alt' && /:\d/.test(k))).map(([k]) => k);
    // Aynı değerleri taşıyan ve her satırda aynı kalan (düğme yazısı gibi) sütunları at.
    const goruldu = new Set();
    anahtarlar = anahtarlar.filter((k) => {
      const d = ham.map((h) => h.get(k)?.v ?? '');
      const j = d.join('\u0001');
      if (goruldu.has(j) || (l.length > 3 && new Set(d).size === 1)) return false;
      goruldu.add(j);
      return true;
    });
    const kullanilan = {};
    const adlar = anahtarlar.map((k) => { const a = sutunAdi(k, say.get(k)); kullanilan[a] = (kullanilan[a] || 0) + 1; return kullanilan[a] > 1 ? `${a} ${kullanilan[a]}` : a; });
    return { sutunlar: adlar, satirlar: ham.map((h) => Object.fromEntries(anahtarlar.map((k, i) => [adlar[i], h.get(k)?.v ?? '']))).filter((r) => Object.values(r).some(Boolean)) };
  };
  function tablo(l, adres) {
    const t = l[0].closest('table');
    const bas = [...(t?.querySelector('thead tr') || t?.querySelector('tr'))?.children || []];
    const baslikli = bas.length && bas.every((x) => x.tagName === 'TH' || x.closest('thead'));
    const satir = l.filter((r) => [...r.children].some((x) => x.tagName === 'TD'));
    const n = Math.max(0, ...satir.map((r) => r.children.length));
    const adlar = [];
    for (let i = 0; i < n; i++) { let a = (baslikli && metin(bas[i])) || C('Sütun {0}', i + 1); while (adlar.includes(a)) a += ' 2'; adlar.push(a); }
    const bagli = adlar.filter((a, i) => satir.some((r) => r.children[i]?.querySelector('a[href]')));
    return {
      sutunlar: adlar.flatMap((a) => (bagli.includes(a) ? [a, C('{0} bağlantısı', a)] : [a])),
      satirlar: satir.map((r) => Object.fromEntries(adlar.flatMap((a, i) => {
        const h = r.children[i];
        return bagli.includes(a) ? [[a, metin(h)], [C('{0} bağlantısı', a), mutlak(h?.querySelector('a[href]')?.getAttribute('href'), adres)]] : [[a, metin(h)]];
      }))),
    };
  }

  // ---------------------------------------------------------------- sayfalama
  const SONRAKI = /^((sonraki|next|n[äa]chste|pr[óo]xim[ao]|volgende|nast[ęe]pna|следующая)( (sayfa|page|seite|p[áa]gina|strona|страница))?( .{0,12})?|ileri|older( posts| entries)?|(daha )?eski yazilar|weiter|(page )?suivante?|(p[áa]gina )?siguiente|successiv[oa]|avanti|dalej|n[äæ]sta|n[æe]ste|seuraava|další|далее|التالي|下一页|下一頁|次へ|次のページ|다음|›|»|→|>)(\s*[›»→>])?$/;
  const DAHA = /^(daha (fazla|çok)( ürün| yazi)?( göster| yükle)?|(load|show|view) more( .{0,20})?|mehr (laden|anzeigen)|(voir|charger|afficher) plus|(ver|cargar|mostrar) más|carica altri|mostra (di più|altri)|(carregar|ver) mais|meer laden|toon meer|(pokaż|załaduj) więcej|(показать|загрузить) [её]щ[её]|もっと見る|加载更多|더 보기)$/;
  S.sonraki = (doc, adres) => {
    const don = (el) => {
      const a = el.closest('a[href]') || el.querySelector?.('a[href]');
      const href = a && !/^(#|javascript:)/i.test(a.getAttribute('href')) ? mutlak(a.getAttribute('href'), adres) : '';
      return href && href.split('#')[0] === adres.split('#')[0] ? null : { secici: S.tekSecici(a || el), href, daha: false };
    };
    const kapali = (el) => el.hasAttribute('disabled') || el.getAttribute('aria-disabled') === 'true' || /(^|\s|-)disabled(\s|$)/.test(sinifKimlik(el)) || /(^|\s|-)disabled(\s|$)/.test(sinifKimlik(el.parentElement || el));
    const rel = doc.querySelector('link[rel~=next][href], a[rel~=next][href]');
    if (rel && !kapali(rel)) { const h = mutlak(rel.getAttribute('href'), adres); if (h && h !== adres) return { secici: rel.tagName === 'A' ? S.tekSecici(rel) : null, href: h, daha: false }; }
    const adaylar = [...doc.querySelectorAll('a, button, [role=button], li.next, .next')].filter((e) => !kapali(e) && !icinde(e, /slick|swiper|carousel|slider|owl|gallery/));
    // Türkçe küçültme "NEXT" gibi sözcüklerde ı üretmesin diye ı, i yapılır.
    const yazilar = (e) => [metin(e), nitelik(e, 'aria-label'), nitelik(e, 'title')].map((x) => sade(x).toLocaleLowerCase('tr').replace(/ı/g, 'i')).filter(Boolean);
    for (const e of adaylar) if (yazilar(e).some((x) => SONRAKI.test(x))) { const d = don(e); if (d) return d; }
    for (const e of adaylar) if (/(^|[\s_-])(next|sonraki|pagination-next)([\s_-]|$)/.test(sinifKimlik(e))) { const d = don(e); if (d && (d.href || icinde(e, /pagina|pager|page-?num|sayfala/, 5))) return d; }
    // "Devamı" düğmesi her kartta varsa sayfalama değildir; sayfada tek olmalı.
    const daha = adaylar.filter((e) => yazilar(e).some((x) => DAHA.test(x)) && !gizli(e));
    if (daha.length === 1) return { secici: S.tekSecici(daha[0]), href: '', daha: true };
    // Numara dizisi: etkin sayfadan sonraki sayı
    const etkin = [...doc.querySelectorAll('[aria-current=page], [class*=pag i] .active, [class*=pag i] .current, [class*=pag i] .selected')].find((e) => /^\d+$/.test(metin(e)));
    if (etkin) { const n = String(Number(metin(etkin)) + 1); const e = adaylar.find((x) => metin(x) === n && icinde(x, /pag|sayfa/, 6)); if (e) return don(e); }
    return null;
  };

  // ---------------------------------------------------------------- yapılandırılmış veri
  const dizi = (x) => (Array.isArray(x) ? x : x === undefined || x === null ? [] : [x]);
  const tipi = (x, ...t) => dizi(x?.['@type']).some((y) => t.includes(String(y).replace(/^.*[/#]/, '')));
  const yazi = (x) => { const v = Array.isArray(x) ? x[0] : x; return sade(coz(v && typeof v === 'object' ? v.name ?? v['@value'] ?? v['@id'] ?? '' : v ?? '')); };
  function coz(s) {
    s = String(s);
    if (!/&[#\w]+;/.test(s)) return s;
    return new DOMParser().parseFromString(s.replace(/</g, '&lt;'), 'text/html').documentElement.textContent;
  }
  S.jsonld = (doc) => {
    const c = [];
    const ac = (x) => { if (Array.isArray(x)) x.forEach(ac); else if (x && typeof x === 'object') { c.push(x); if (x['@graph']) ac(x['@graph']); if (x.mainEntity && typeof x.mainEntity === 'object') ac(x.mainEntity); } };
    for (const s of doc.querySelectorAll('script[type*="ld+json" i]')) {
      const t = s.textContent.replace(/^\s*(\/\/)?\s*<!\[CDATA\[|(\/\/)?\s*\]\]>\s*$/g, '').trim();
      try { ac(JSON.parse(t)); } catch {
        // Çok rastlanan bozukluklar: dize içinde satır sonu, sonda virgül
        try { ac(JSON.parse(t.replace(/[\u0000-\u001f]+/g, ' ').replace(/,\s*([}\]])/g, '$1').replace(/;\s*$/, ''))); } catch { /* okunamıyorsa sayfanın kendisine bakılır */ }
      }
    }
    return c;
  };
  const stokmu = (v) => { const s = String(v ?? '').toLowerCase(); return !s ? null : /outofstock|soldout|sold out|discontinued|out of stock|tükendi|stokta yok|stok yok|ausverkauft|nicht verfügbar|agotado|épuisé|rupture|esaurito|esgotado|uitverkocht|wyprzedan|нет в наличии|売り切れ|缺货|품절/.test(s) ? false : /instock|in stock|limited|preorder|onlineonly|stokta|var\b/.test(s) ? true : null; };
  const barkodu = (x) => yazi(x.gtin13 ?? x.gtin ?? x.gtin14 ?? x.gtin12 ?? x.gtin8 ?? x.isbn);
  const gorselleri = (x, adres) => dizi(x).map((g) => mutlak(typeof g === 'string' ? g : g?.contentUrl || g?.url, adres)).filter(Boolean);
  function teklif(o) {
    const l = dizi(o).flatMap((x) => (tipi(x, 'AggregateOffer') && x.offers ? dizi(x.offers).map((y) => ({ priceCurrency: x.priceCurrency, ...y })) : [x]));
    const t = l[0];
    if (!t) return {};
    const spec = dizi(t.priceSpecification);
    const liste = spec.find((s) => /ListPrice|StrikethroughPrice/i.test(String(s.priceType)));
    const asil = spec.find((s) => s !== liste);
    return {
      fiyat: S.sayi(t.price ?? t.lowPrice ?? asil?.price), eskiFiyat: S.sayi(liste?.price), birim: yazi(t.priceCurrency ?? asil?.priceCurrency),
      stok: l.some((x) => stokmu(x.availability) === true) ? true : stokmu(t.availability),
    };
  }
  const VARYANT_ADI = { size: 'Beden', color: 'Renk', colour: 'Renk', material: 'Malzeme', pattern: 'Desen', suggestedGender: 'Cinsiyet', suggestedAge: 'Yaş' };
  const varyantAdi = (k) => C(VARYANT_ADI[String(k).replace(/^.*[/#]/, '')] || '') || String(k).replace(/^.*[/#]/, '');
  function jsonldUrun(doc, adres) {
    const l = S.jsonld(doc);
    const u = l.find((x) => tipi(x, 'ProductGroup')) || l.find((x) => tipi(x, 'Product', 'Book', 'IndividualProduct', 'ProductModel', 'Vehicle') && (x.offers || x.sku || x.image));
    if (!u) return null;
    const t = teklif(u.offers);
    const v = dizi(u.hasVariant).filter((x) => x && typeof x === 'object' && (x.offers || x.sku));
    const boyut = sirala([...dizi(u.variesBy).map((x) => String(x).replace(/^.*[/#]/, '')), ...Object.keys(VARYANT_ADI).filter((k) => new Set(v.map((x) => yazi(x[k])).filter(Boolean)).size > 1)]);
    const varyantlar = v.map((x) => {
      const o = teklif(x.offers);
      const secenek = {};
      for (const b of boyut) { const d = yazi(x[b]) || yazi(dizi(x.additionalProperty).find((p) => p.name === b || p.propertyID === b)?.value); if (d) secenek[varyantAdi(b)] = d; }
      if (!Object.keys(secenek).length && v.length > 1) secenek[C('Seçenek')] = yazi(x.name).replace(yazi(u.name), '').replace(/^[\s\-–/,|]+/, '') || yazi(x.sku);
      return { sku: yazi(x.sku), barkod: barkodu(x), fiyat: o.fiyat ?? null, eskiFiyat: o.eskiFiyat ?? null, stok: o.stok ?? null, gorsel: gorselleri(x.image, adres)[0] || '', secenek };
    });
    const ilk = v[0] ? teklif(v[0].offers) : {};
    const oz = {};
    for (const p of dizi(u.additionalProperty)) if (p?.name && p.value !== undefined) oz[yazi(p.name)] = yazi(p.value);
    for (const [k, ad] of [['author', 'Yazar'], ['publisher', 'Yayınevi'], ['numberOfPages', 'Sayfa sayısı'], ['color', 'Renk'], ['material', 'Malzeme']]) if (u[k] && !boyut.includes(k)) oz[C(ad)] = yazi(u[k]);
    return {
      ad: yazi(u.name), marka: yazi(u.brand ?? u.manufacturer ?? u.publisher), sku: yazi(u.sku ?? u.productGroupID ?? u.mpn), barkod: barkodu(u),
      fiyat: t.fiyat ?? ilk.fiyat ?? null, eskiFiyat: t.eskiFiyat ?? null, paraBirimi: t.birim || ilk.birim || '', stok: varyantlar.length ? varyantlar.some((x) => x.stok) || t.stok || null : t.stok ?? null,
      kategori: typeof u.category === 'string' ? u.category.split(/\s*[>/]\s*/).filter(Boolean) : [], aciklama: metinden(coz(u.description ?? '')), gorseller: gorselleri(u.image, adres), ozellikler: oz,
      puan: S.sayi(u.aggregateRating?.ratingValue), yorum: S.sayi(u.aggregateRating?.reviewCount ?? u.aggregateRating?.ratingCount), varyantlar,
    };
  }
  const metinden = (s) => (/<\w+[^>]*>/.test(s) ? metin(new DOMParser().parseFromString(s, 'text/html').body, true) : String(s).trim());
  function mikroUrun(doc, adres) {
    const k = doc.querySelector('[itemtype*="schema.org/Product" i]');
    if (!k) return null;
    const al = (p) => { const e = k.querySelector(`[itemprop="${p}"]`); return e ? sade(nitelik(e, 'content', 'value') || (p === 'image' ? S.gorselAdresi(e, adres) : p === 'availability' ? nitelik(e, 'href') : '') || metin(e)) : ''; };
    return {
      ad: al('name'), marka: al('brand') || al('manufacturer'), sku: al('sku') || al('mpn'), barkod: al('gtin13') || al('gtin') || al('isbn'), fiyat: S.sayi(al('price') || al('lowPrice')), paraBirimi: al('priceCurrency'),
      stok: stokmu(al('availability')), puan: S.sayi(al('ratingValue')), yorum: S.sayi(al('reviewCount')), gorseller: sirala([...k.querySelectorAll('[itemprop=image]')].map((e) => mutlak(nitelik(e, 'content', 'href'), adres) || S.gorselAdresi(e, adres))),
    };
  }
  const meta = (doc, ...adlar) => { for (const a of adlar) { const e = doc.querySelector(`meta[property="${a}" i], meta[name="${a}" i]`); const v = sade(e?.getAttribute('content')); if (v) return v; } return ''; };
  function ogUrun(doc, adres) {
    return {
      ad: meta(doc, 'og:title', 'twitter:title'), marka: meta(doc, 'product:brand', 'og:brand'), sku: meta(doc, 'product:retailer_item_id'), barkod: meta(doc, 'product:ean', 'product:isbn'),
      fiyat: S.sayi(meta(doc, 'product:sale_price:amount', 'product:price:amount', 'og:price:amount')), paraBirimi: meta(doc, 'product:price:currency', 'og:price:currency'), stok: stokmu(meta(doc, 'product:availability', 'og:availability')),
      aciklama: meta(doc, 'og:description', 'description'), gorseller: [...doc.querySelectorAll('meta[property="og:image" i], meta[property="og:image:secure_url" i]')].map((e) => mutlak(e.getAttribute('content'), adres)),
    };
  }

  // ---------------------------------------------------------------- ürün sayfasının kendisi
  const EV = /^(ana ?sayfa|home|tüm ürünler|startseite|accueil|inicio|início|strona główna|главная|ホーム|首页)$/i;
  const ILGILI = /related|similar|benzer|recommend|oneri|öneri|cross-?sell|up-?sell|also-|birlikte|recently|son-?gezilen|mini-?cart|cart-?drawer|sepet-?(ozet|popup)|basket|megamenu|footer|comment|yorum|review/;
  const disarida = (e) => icinde(e, ILGILI) || !!e.closest('nav, footer, aside, header nav');
  function anaAlan(doc) {
    const h1 = [...doc.querySelectorAll('h1')].find((h) => metin(h) && !disarida(h)) || doc.querySelector('[itemprop=name]');
    if (!h1) return { h1: null, alan: doc.querySelector('main, #main, [role=main], #content') || doc.body };
    let e = h1.parentElement;
    while (e?.parentElement && e.tagName !== 'BODY' && !(e.querySelector('img') && (e.querySelector('[class*=price i],[class*=fiyat i],[itemprop=price]') || S.fiyatlar(metin(e)).length))) e = e.parentElement;
    return { h1, alan: e || doc.body };
  }
  const ESKI = /(^|[\s_-])(old|was|compare|eski|original|regular-price-old|list-?price|liste-?fiyat|line-through|strike|cross(ed)?|before|onceki)/;
  function sayfaFiyati(alan) {
    const bul = (e) => { const t = nitelik(e, 'content') || metin(e); const f = S.fiyatlar(t)[0]; if (f) return f; const n = t.length < 20 ? S.sayi(t) : null; return n && n < 1e8 ? { deger: n } : null; };
    let fiyat = null; let eski = null;
    for (const e of alan.querySelectorAll('[itemprop=price],[class*=price i],[class*=fiyat i],[id*=price i],[id*=fiyat i],[class*=tutar i],del,s,ins')) {
      if (disarida(e) || /taksit|installment|kargo|shipping/i.test(sinifKimlik(e))) continue;
      const cizik = !!e.closest('del,s,strike') || icinde(e, ESKI, 3);
      if (!cizik && e.querySelector('del,s,[class*=price i],[class*=fiyat i]') && !e.matches('[itemprop=price]')) continue; // kap değil, yaprak
      const f = bul(e);
      if (!f?.deger) continue;
      if (cizik) eski ??= f; else fiyat ??= f;
      if (fiyat && eski) break;
    }
    fiyat ??= S.fiyatlar([...alan.querySelectorAll('*')].filter((e) => !e.children.length && !disarida(e) && !e.closest('del,s')).map((e) => metin(e)).find((t) => t.length < 40 && S.fiyatlar(t).length) || '')[0] || null;
    if (fiyat && eski && (eski.deger <= fiyat.deger || eski.deger > fiyat.deger * 20)) eski = null;
    return { fiyat: fiyat?.deger ?? null, eskiFiyat: eski?.deger ?? null, paraBirimi: fiyat?.birim || eski?.birim || '' };
  }
  function ozellikler(alan, doc) {
    const o = {};
    const koy = (k, v) => { k = sade(k).replace(/\s*:$/, ''); v = sade(v); if (k && v && k.length < 60 && v.length < 400 && !(k in o)) o[k] = v; };
    for (const kok of new Set([alan, doc.body])) {
      for (const t of kok.querySelectorAll('table')) { if (disarida(t)) continue; const s = [...t.querySelectorAll('tr')]; if (s.length && s.every((r) => r.children.length === 2)) for (const r of s) koy(metin(r.children[0]), metin(r.children[1])); }
      for (const d of kok.querySelectorAll('dl')) { if (disarida(d)) continue; for (const t of d.querySelectorAll('dt')) if (t.nextElementSibling?.tagName === 'DD') koy(metin(t), metin(t.nextElementSibling)); }
    }
    for (const li of alan.querySelectorAll('li, p')) { if (disarida(li) || li.children.length > 3) continue; const m = /^([^:]{2,40}):\s+(.{1,120})$/.exec(metin(li)); if (m) koy(m[1], m[2]); }
    return o;
  }
  const izinli = { P: [], BR: [], UL: [], OL: [], LI: [], STRONG: [], B: [], EM: [], I: [], U: [], H2: [], H3: [], H4: [], H5: [], H6: [], TABLE: [], THEAD: [], TBODY: [], TR: [], TH: ['colspan', 'rowspan'], TD: ['colspan', 'rowspan'], BLOCKQUOTE: [], PRE: [], CODE: [], HR: [], FIGURE: [], FIGCAPTION: [], SUP: [], SUB: [], A: ['href'], IMG: ['src', 'alt'] };
  // Yabancı HTML'yi yalnız izin verilen etiket ve niteliklerle yeniden kurar.
  S.temizHtml = (kaynak, adres) => {
    const kok = typeof kaynak === 'string' ? new DOMParser().parseFromString(kaynak, 'text/html').body : kaynak;
    const kacis = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const yaz = (n) => {
      if (n.nodeType === 3) return kacis(n.parentElement?.closest('pre') ? n.nodeValue : n.nodeValue.replace(/\s+/g, ' '));
      if (n.tagName === 'IFRAME') { const u = mutlak(n.getAttribute('src') || n.getAttribute('data-src'), adres); return /youtube|vimeo/.test(u) ? `<p><a href="${kacis(u)}">${kacis(u)}</a></p>` : ''; }
      if (n.nodeType !== 1 || ATLA.has(n.tagName) || /^(FORM|INPUT|BUTTON|SELECT|TEXTAREA|VIDEO|AUDIO|OBJECT|EMBED)$/.test(n.tagName)) return '';
      const t = n.tagName === 'H1' ? 'H2' : n.tagName;
      const ic = [...n.childNodes].map(yaz).join('');
      if (!izinli[t]) return /^(DIV|SECTION|ARTICLE)$/.test(t) && ic.trim() && !/<(p|div|ul|ol|table|h\d)/.test(ic) ? `<p>${ic.trim()}</p>` : ic;
      if (t === 'BR' || t === 'HR') return `<${t.toLowerCase()}>`;
      let nit = '';
      if (t === 'IMG') { const u = S.gorselAdresi(n, adres); if (!u) return ''; nit = ` src="${kacis(u)}"${n.getAttribute('alt') ? ` alt="${kacis(n.getAttribute('alt'))}"` : ''}`; return `<img${nit}>`; }
      if (!ic.trim() && !/^(TD|TH)$/.test(t)) return '';
      if (t === 'A') { const u = mutlak(n.getAttribute('href'), adres); if (!/^(https?|mailto|tel):/.test(u)) return ic; nit = ` href="${kacis(u)}"`; }
      for (const a of ['colspan', 'rowspan']) if (izinli[t].includes(a) && n.getAttribute(a)) nit += ` ${a}="${parseInt(n.getAttribute(a), 10) || 1}"`;
      return `<${t.toLowerCase()}${nit}>${ic}</${t.toLowerCase()}>`;
    };
    return [...kok.childNodes].map(yaz).join('').replace(/(\s*<br>\s*){3,}/g, '<br><br>').replace(/<p>\s*<\/p>/g, '').trim();
  };
  function aciklamaKutusu(doc, alan) {
    const l = [...doc.querySelectorAll('[itemprop=description], #tab-description, [id*=description i], [class*=description i], [id*=aciklama i], [class*=aciklama i], [class*=product-detail-text i], [class*=urun-detay i], [class*=rte]')]
      .filter((e) => !disarida(e) && !e.matches('meta, a, button, h1, h2, h3, label') && metin(e).length > 30 && !e.querySelector('form'));
    const en = l.filter((e) => alan.contains(e) || !doc.querySelector('h1') || true).sort((a, b) => metin(b).length - metin(a).length)[0];
    if (en) return en;
    // "Ürün açıklaması" başlığından sonraki içerik
    const b = [...doc.querySelectorAll('h2,h3,h4,[class*=title i]')].find((e) => /^((ürün )?açıklama(sı)?|(product )?description|details|tanıtım bülteni|(produkt)?beschreibung|descripción|descrizione|descrição|omschrijving|opis)$/i.test(metin(e)));
    const s = b?.nextElementSibling || b?.parentElement?.nextElementSibling;
    return s && metin(s).length > 30 ? s : null;
  }
  // Beden/renk seçim kutularından seçenekler. Fiyat farkı bilinemez; varyantlar ürün fiyatını alır.
  function kutuSecenekleri(alan) {
    const c = [];
    for (const s of alan.querySelectorAll('select')) {
      if (disarida(s)) continue;
      const doc = s.ownerDocument;
      const ad = sade(metin((s.id && doc.querySelector(`label[for="${kac(s.id)}"]`)) || s.closest('label')?.firstChild) || nitelik(s, 'aria-label', 'data-attribute_name', 'title', 'name')).replace(/^attribute_(pa_)?/, '').replace(/\s*:$/, '');
      if (!ad || /adet|qty|quantity|miktar|sort|sırala|country|ülke|currency|sehir|şehir|language|dil\b/i.test(ad)) continue;
      const d = [...s.options].filter((o) => o.value && !/^(seç|choose|select|lütfen|--|bitte|wähl|choisi|elij|elegir|selec|scegli|kies|wybierz)/i.test(sade(o.textContent))).map((o) => ({ deger: sade(o.textContent).replace(/\s*[-–(]\s*(tükendi|stokta yok|sold out).*$/i, ''), stok: o.disabled || /tükendi|stokta yok|sold out/i.test(o.textContent) ? false : null }));
      if (d.length > 1 && d.length < 80) c.push({ ad: ad[0].toLocaleUpperCase('tr') + ad.slice(1), degerler: d });
    }
    return c.slice(0, 3);
  }
  S.caprazla = (secenekler, sinir = 250) => secenekler.reduce((t, s) => t.flatMap((x) => s.degerler.map((d) => ({ secenek: { ...x.secenek, [s.ad]: d.deger }, stok: x.stok === false || d.stok === false ? false : null }))), [{ secenek: {}, stok: null }]).slice(0, sinir);

  function wooVaryant(doc, adres) {
    const f = doc.querySelector('form[data-product_variations]');
    let l;
    try { l = JSON.parse(f?.getAttribute('data-product_variations') || 'null'); } catch { l = null; }
    if (!Array.isArray(l)) return [];
    const ad = (k) => { const s = f.querySelector(`select[data-attribute_name="${k}"], select[name="${k}"]`); return sade(metin(s?.id && doc.querySelector(`label[for="${kac(s.id)}"]`))) || decodeURIComponent(k.replace(/^attribute_(pa_)?/, '')); };
    const deger = (k, v) => sade([...(f.querySelector(`select[name="${k}"]`)?.options || [])].find((o) => o.value === v)?.textContent) || v;
    return l.map((v) => ({
      sku: v.sku || '', barkod: v.global_unique_id || '', fiyat: S.sayi(v.display_price), eskiFiyat: v.display_regular_price > v.display_price ? S.sayi(v.display_regular_price) : null, stok: v.is_in_stock ?? null,
      gorsel: mutlak(v.image?.full_src || v.image?.url, adres), secenek: Object.fromEntries(Object.entries(v.attributes || {}).filter(([, d]) => d).map(([k, d]) => [ad(k), deger(k, d)])),
    }));
  }

  S.bosUrun = (url) => ({ url, ad: '', marka: '', sku: '', barkod: '', fiyat: null, eskiFiyat: null, paraBirimi: '', stok: null, kategori: [], etiketler: [], aciklama: '', aciklamaHtml: '', gorseller: [], ozellikler: {}, puan: null, yorum: null, varyantlar: [], kaynak: '' });
  // Sıra: JSON-LD, mikro veri, meta, sayfanın kendisi. Üstteki kaynak alttakini ezmez, boşlar doldurulur.
  S.urun = (doc, adres) => {
    const u = S.bosUrun(mutlak(doc.querySelector('link[rel=canonical]')?.getAttribute('href'), adres) || adres);
    const kaynak = [];
    const ekle = (ad, x) => {
      if (!x) return;
      let n = 0;
      for (const [k, v] of Object.entries(x)) {
        if (v === null || v === undefined || v === '' || (Array.isArray(v) && !v.length)) continue;
        if (k === 'ozellikler') { u.ozellikler = { ...v, ...u.ozellikler }; continue; }
        if (k === 'gorseller') { if (!u.gorseller.length || ad === C('sayfa')) u.gorseller = gorselTekle([...u.gorseller, ...v]); continue; }
        if (u[k] === null || u[k] === '' || (Array.isArray(u[k]) && !u[k].length)) { u[k] = v; if (/^(ad|fiyat|sku)$/.test(k)) n++; }
      }
      if (n) kaynak.push(ad);
    };
    const { h1, alan } = anaAlan(doc);
    ekle('JSON-LD', jsonldUrun(doc, adres));
    ekle(C('mikro veri'), mikroUrun(doc, adres));
    const og = ogUrun(doc, adres);
    if (h1) og.ad = '';
    const kutu = aciklamaKutusu(doc, alan);
    const oz = ozellikler(alan, doc);
    const ozden = (d) => Object.entries(oz).find(([k]) => d.test(k))?.[1] || '';
    const yaziAlan = metin(alan);
    const kirinti = [...doc.querySelectorAll('[class*=breadcrumb i] a, [class*=breadcrumb i] li, [aria-label*=breadcrumb i] a, [class*=kirinti i] a')].map((e) => metin(e)).filter((t) => t && t.length < 60 && !EV.test(t));
    const listeKir = S.jsonld(doc).find((x) => tipi(x, 'BreadcrumbList'));
    const kir = listeKir ? dizi(listeKir.itemListElement).map((x) => yazi(x.name ?? x.item?.name)).filter((t) => t && !EV.test(t)) : kirinti;
    const sf = sayfaFiyati(alan);
    ekle('meta', og);
    ekle(C('sayfa'), {
      ad: metin(h1) || meta(doc, 'og:title') || sade(doc.title), ...sf,
      marka: sade(metin([...alan.querySelectorAll('[class*=brand i] a, [class*=brand i], [class*=marka i] a, [class*=marka i]')].find((e) => !disarida(e) && metin(e).length < 50))).replace(/^(marka|brand)\s*:?\s*/i, '') || ozden(/^(marka|brand|üretici)$/i),
      sku: ozden(/^(sku|stok kodu|ürün kodu|model( kodu| no)?|upc|kod)$/i) || sade(metin(alan.querySelector('.sku, [class*=product-code i], [class*=urun-kod i]'))).replace(/^.*:\s*/, ''),
      barkod: (ozden(/barkod|barcode|gtin|ean|isbn/i).match(/[\dX-]{8,17}/) || [''])[0].replace(/-/g, ''),
      stok: alan.querySelector('[class*=out-of-stock i],[class*=sold-out i],[class*=tukendi i]') && !alan.querySelector('[class*=in-stock i]') ? false : /\b(stokta var|in stock|sepete ekle|add to (cart|basket|bag))\b|in den warenkorb|ajouter au panier|(añadir|agregar) al carrito|aggiungi al carrello|adicionar ao carrinho|in winkelwagen|do koszyka|в корзину|カートに入れる|加入购物车|장바구니/i.test(yaziAlan) ? true : null,
      kategori: kir.filter((x, i) => x !== (u.ad || metin(h1)) && kir.indexOf(x) === i),
      aciklama: metin(kutu, true), ozellikler: oz,
      gorseller: [...alan.querySelectorAll('img')].filter((g) => !disarida(g) && !/logo|icon|badge|rozet|payment|flag|sprite|avatar/i.test(`${sinifKimlik(g)} ${g.getAttribute('src')}`) && !((Number(g.getAttribute('width')) || 999) < 60)).map((g) => S.gorselAdresi(g, adres)).filter((x) => x && !/\.svg(\?|$)/i.test(x)),
    });
    if (u.eskiFiyat !== null && u.fiyat !== null && u.eskiFiyat <= u.fiyat) u.eskiFiyat = null;
    if (u.eskiFiyat === null && sf.eskiFiyat && sf.fiyat === u.fiyat) u.eskiFiyat = sf.eskiFiyat;
    // Uzun ve biçimli açıklama sayfadadır; JSON-LD'deki çoğu zaman kısaltılmıştır.
    if (kutu && metin(kutu).length > u.aciklama.length * 0.6) { u.aciklamaHtml = S.temizHtml(kutu, adres); u.aciklama = metin(kutu, true); }
    if (u.aciklama && !u.aciklamaHtml) u.aciklamaHtml = u.aciklama.split('\n').map((p) => `<p>${p.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</p>`).join('');
    const woo = wooVaryant(doc, adres);
    if (woo.length) { u.varyantlar = woo; kaynak.unshift('WooCommerce'); }
    if (!u.varyantlar.length) { const k = kutuSecenekleri(alan); if (k.length) u.varyantlar = S.caprazla(k).map((v) => ({ sku: '', barkod: '', fiyat: null, eskiFiyat: null, gorsel: '', ...v })); }
    u.paraBirimi = BIRIM[u.paraBirimi.toLowerCase()] || u.paraBirimi;
    u.kaynak = sirala(kaynak).join(' + ');
    return u;
  };
  // Sayfa tek bir ürünün sayfası mı?
  S.urunMu = (doc, adres) => {
    if (S.jsonld(doc).some((x) => tipi(x, 'ProductGroup') || (tipi(x, 'Product') && x.offers))) return !S.jsonld(doc).some((x) => tipi(x, 'ItemList', 'CollectionPage') && dizi(x.itemListElement).length > 2 && !tipi(x, 'BreadcrumbList'));
    if (/product/i.test(meta(doc, 'og:type')) && !/group|category/i.test(meta(doc, 'og:type'))) return true;
    if (doc.querySelector('form[data-product_variations], .single-product, body.product-template-default')) return true;
    const { h1, alan } = anaAlan(doc);
    if (!h1 || alan.tagName === 'BODY' || sayfaFiyati(alan).fiyat === null) return false;
    const enIyi = S.listeler(doc, adres, 5).some((l) => l.urun > 1.2 && l.adet >= 4 && !disarida(doc.querySelector(l.secici)) && alan.contains(doc.querySelector(l.secici))); // ürün alanının dışındaki kartlar "benzer ürünler"dir
    return !enIyi;
  };

  // ---------------------------------------------------------------- Shopify verisi
  // `.js` ucunda fiyatlar kuruş, `products.json` ucunda metin gelir.
  S.shopifyUrun = (j, taban, { kurus, birim = '', kategori = [] }) => {
    const u = S.bosUrun(`${taban}/products/${j.handle}`);
    const f = (x) => (x === null || x === undefined || x === '' ? null : kurus ? Number(x) / 100 : Number(x));
    const adlar = (j.options || []).map((o) => (typeof o === 'string' ? o : o.name));
    const html = j.description ?? j.body_html ?? '';
    const g = (x) => mutlak(typeof x === 'string' ? x : x?.src, taban);
    const tek = (j.variants || []).length === 1 && /^default( title)?$/i.test(j.variants[0].title || j.variants[0].option1 || '');
    const v = (j.variants || []).map((x) => {
      const fiyat = f(x.price); const eski = f(x.compare_at_price);
      return { sku: x.sku || '', barkod: x.barcode || '', fiyat, eskiFiyat: eski > fiyat ? eski : null, stok: x.available ?? null, gram: x.grams ?? x.weight ?? null, gorsel: g(x.featured_image), secenek: Object.fromEntries(adlar.map((a, i) => [a, x[`option${i + 1}`]]).filter(([, d]) => d)) };
    });
    Object.assign(u, {
      ad: sade(j.title), marka: sade(j.vendor), tip: sade(j.type || j.product_type), kategori: [sade(j.type || j.product_type) || kategori[0]].filter(Boolean), tumKategoriler: kategori, // koleksiyonlar iç içe değil yan yanadır
      etiketler: Array.isArray(j.tags) ? j.tags : String(j.tags || '').split(/,\s*/).filter(Boolean),
      aciklamaHtml: S.temizHtml(html, taban), aciklama: metinden(html), gorseller: sirala((j.images || []).map(g)), paraBirimi: birim, stok: v.length ? v.some((x) => x.stok) : j.available ?? null,
      sku: v[0]?.sku || '', barkod: tek ? v[0].barkod : '', fiyat: v[0]?.fiyat ?? null, eskiFiyat: v[0]?.eskiFiyat ?? null, varyantlar: tek ? [] : v, gram: v[0]?.gram ?? null, kaynak: 'Shopify',
    });
    return u;
  };

  // ---------------------------------------------------------------- liste sayfasındaki ürünler
  const URUN_ADRESI = /\/(products?|urun(ler)?|ürün|produkte?|produits?|productos?|prodott[oi]|produtos?|produkty?|tovar|goods|items?|dp|kitap|p)\/[^/?#]+|-p-?\d+|[?&/](urunno|urunid|productid|product_id)=|\/[^/?#]+-pm?-[\w]+|_p\d+\.html/i;
  const KATEGORI_ADRESI = /\/(kategori|category|categories|kategorie|categorie|categoria|catalog|product-category|urun-kategori|grupno|etiket|tag|marka|brand|yazar|yayinevi)[/=]|\/collections\/[^/]+\/?$/i;
  S.urunAdresiMi = (u) => URUN_ADRESI.test(u) && !(KATEGORI_ADRESI.test(u) && !/\/products\/|urunno=/i.test(u));
  S.urunBaglantilari = (doc, adres) => {
    const temiz = (h) => { const u = mutlak(h, adres).split('#')[0]; return u && u !== adres.split('#')[0] && /^https?:/.test(u) ? u : ''; };
    const m = new Map();
    // Shopify aynı ürünü koleksiyon altında ve varyantla da bağlar; tek adrese indir.
    const koy = (u, x) => { u = u?.replace(/^(https?:\/\/[^/]+)\/collections\/[^/]+(\/products\/[^?]+).*$/, '$1$2').replace(/(\/products\/[^?]+)\?variant=.*$/, '$1'); if (u) m.set(u, { url: u, ad: '', fiyat: null, gorsel: '', ...m.get(u), ...Object.fromEntries(Object.entries(x).filter(([, v]) => v)) }); };
    // Ürün kartları: görsel, fiyat ve bağlantı birlikte
    const aday = S.listeler(doc).filter((l) => l.urun > 0.8).sort((a, b) => b.urun - a.urun)[0];
    let yol = 'kart';
    if (aday) {
      for (const k of doc.querySelectorAll(aday.secici)) {
        const baglar = [...(k.matches('a[href]') ? [k] : []), ...k.querySelectorAll('a[href]')].filter((a) => temiz(a.getAttribute('href')) && !/sepet|cart|wish|favori|compare|login|brand|marka/i.test(a.getAttribute('href')));
        const b = baglar.find((a) => S.urunAdresiMi(temiz(a.getAttribute('href')))) || baglar.find((a) => a.querySelector('img')) || baglar[0];
        if (!b) continue;
        // Bazı sitelerde fiyat da başlık etiketindedir; fiyattan ibaret metin ad olamaz.
        const adOlur = (e) => { const x = metin(e); return x.length > 1 && !/^[\d.,\s%-]*$/.test(x.replace(FIYAT, '')); };
        const bas = [...k.querySelectorAll('h1,h2,h3,h4,h5,[class*=title i],[class*=name i],[class*=baslik i]'), ...baglar].find(adOlur);
        const t = metin(bas); const tam = nitelik(bas?.querySelector('[title]') || bas, 'title');
        const f = S.fiyatlar(metin(k));
        const img = k.querySelector('img');
        koy(temiz(b.getAttribute('href')), { ad: tam.length > t.length ? tam : t || nitelik(b, 'title') || metin(b), fiyat: sayfaFiyati(k).fiyat ?? f[0]?.deger ?? null, gorsel: img ? S.gorselAdresi(img, adres) : '' });
      }
    }
    if (m.size < 3) {
      const il = S.jsonld(doc).filter((x) => tipi(x, 'ItemList', 'OfferCatalog') || (tipi(x, 'CollectionPage') && x.mainEntity)).flatMap((x) => dizi(x.itemListElement ?? x.mainEntity?.itemListElement));
      for (const x of il) { const y = x.item && typeof x.item === 'object' ? x.item : x; koy(temiz(y.url || y['@id'] || (typeof x.item === 'string' ? x.item : '')), { ad: yazi(y.name), fiyat: teklif(y.offers).fiyat, gorsel: gorselleri(y.image, adres)[0] }); }
      if (m.size) yol = 'JSON-LD';
    }
    if (m.size < 3) {
      const evsahibi = new URL(adres).host;
      for (const a of doc.querySelectorAll('a[href]')) { const u = temiz(a.getAttribute('href')); if (u && new URL(u).host === evsahibi && S.urunAdresiMi(new URL(u).pathname + new URL(u).search) && !yanda(a)) koy(u, { ad: nitelik(a, 'title') || metin(a), gorsel: a.querySelector('img') ? S.gorselAdresi(a.querySelector('img'), adres) : '' }); }
      if (m.size) yol = 'adres';
    }
    return { yol, secici: aday?.secici || null, urunler: [...m.values()] };
  };

  // ---------------------------------------------------------------- blog ve haber yazıları
  const AYLAR = 'ocak|january|jan;şubat|february|feb;mart|march|mar;nisan|april|apr;mayıs|may;haziran|june|jun;temmuz|july|jul;ağustos|august|aug;eylül|september|sep;ekim|october|oct;kasım|november|nov;aralık|december|dec'.split(';').map((a) => a.split('|'));
  const ay = (s) => AYLAR.findIndex((l) => l.includes(s.toLocaleLowerCase('tr')) || l.includes(s.toLowerCase())) + 1;
  // Her biçimi YYYY-AA-GG yapar; tanıyamazsa boş döner.
  S.tarih = (v) => {
    const s = sade(v);
    const kur = (y, a, g) => (a >= 1 && a <= 12 && g >= 1 && g <= 31 ? `${y}-${String(a).padStart(2, '0')}-${String(g).padStart(2, '0')}` : '');
    let m = /^(\d{4})-(\d{2})-(\d{2})/.exec(s);
    if (m) return `${m[1]}-${m[2]}-${m[3]}`;
    if ((m = /(\d{1,2})\.?\s+(\p{L}{3,})\.?,?\s+(\d{4})/u.exec(s)) && ay(m[2])) return kur(m[3], ay(m[2]), m[1]);
    if ((m = /(\p{L}{3,})\.?\s+(\d{1,2})(?:st|nd|rd|th)?,?\s+(\d{4})/u.exec(s)) && ay(m[1])) return kur(m[3], ay(m[1]), m[2]);
    if ((m = /(\d{1,2})[./](\d{1,2})[./](\d{4})/.exec(s))) return kur(m[3], +m[2], +m[1]) || kur(m[3], +m[1], +m[2]);
    return '';
  };
  // Çince ve Japonca gibi boşluksuz dillerde de doğru sayar
  S.kelime = (t) => { try { let n = 0; for (const p of new Intl.Segmenter(undefined, { granularity: 'word' }).segment(t)) if (p.isWordLike) n++; return n; } catch { return t.split(/\s+/).filter(Boolean).length; } };
  const BLOG_YOLU = /\/(blogs?|haber(ler)?|news|yazi(lar)?|makale(ler)?|articles?|journal|magazine?|stories|story|posts?|insights|guides?|rehber|noticias|actualites|nouvelles|aktuelles|artikel|novosti|notizie)(\/|$)/i;
  const YAZI_DISI = /\/(categor(y|ies)|kategori(ler)?|kategorie|categorie|categoria|tags?|tagged|etiket(ler)?|topics?|konu|authors?|yazar(lar)?|page|sayfa|archives?|arsiv|feed|search|arama|comments?)(\/|$)|[?&](page|sayfa|tag|paged)=|\.(xml|atom|rss|json|pdf|jpe?g|png)(\?|$)/i;
  // Blogun kendi giriş sayfası. "/blogs/ad" Shopify'da giriştir, "/blog/ad" ise yazıdır.
  const GIRIS = /^(\/[a-z]{2}(-[a-z]{2,4})?)?\/(blogs(\/[^/]+)?|blog|haberler|news|journal|articles?|makaleler|yazilar|magazine?|stories)\/?$/i;
  S.yaziDisi = (u) => { try { return YAZI_DISI.test(u) || GIRIS.test(new URL(u).pathname); } catch { return true; } };
  S.yaziAdresiMi = (u) => { let y; try { y = new URL(u).pathname; } catch { return false; } if (S.yaziDisi(u)) return false; const m = BLOG_YOLU.exec(y); return /\/20\d\d\/\d{1,2}\/[^/]{4,}/.test(y) || (!!m && /[^/]{8,}\/?$/.test(y.slice(m.index + m[0].length))); };
  // Sayfadaki "Blog", "Haberler" gibi giriş bağlantıları
  S.blogGirisleri = (doc, adres) => {
    const c = new Set();
    for (const a of doc.querySelectorAll('a[href]')) {
      const u = mutlak(a.getAttribute('href'), adres).split('#')[0];
      if (!/^https?:/.test(u) || new URL(u).host !== new URL(adres).host) continue;
      const y = new URL(u).pathname;
      if ((/^(blog(umuz)?|haber(ler)?|yazılar|makaleler|news|journal|magazine?|stories|articles|insights|noticias|actualités|aktuelles|ブログ)$/i.test(metin(a)) && y !== '/') || GIRIS.test(y)) c.add(u);
    }
    return [...c];
  };
  const COP = 'nav, footer, aside, form, button, [role=navigation], [aria-hidden=true], [class*=share i], [class*=social i], [class*=related i], [class*=comment i], [id*=comment i], [class*=newsletter i], [class*=subscribe i], [class*=author-box i], [class*=breadcrumb i], [class*=benzer i], [class*=yorum i], [class*=paylas i], [class*=pagination i], [class*=table-of-contents i], .toc, .sr-only, .screen-reader-text, .visually-hidden';
  function makaleKutusu(doc) {
    const l = [...doc.querySelectorAll('[itemprop=articleBody], .entry-content, .post-content, .article-content, .article__content, .article-body, .article__body, .post-body, .post__content, .blog-content, .blog-post__content, .blog-post-content, .single-content, .prose, .rte')].filter((e) => metin(e).length > 200 && !e.closest('footer, aside, [class*=comment i]'));
    if (l.length) return l.sort((a, b) => metin(b).length - metin(a).length)[0];
    // Paragraf yoğunluğu: en çok metni doğrudan taşıyan kutu gövdedir.
    const puan = new Map();
    for (const p of doc.querySelectorAll('p, blockquote, li, h2, h3, pre')) {
      if (p.closest('nav, footer, aside, header nav, [class*=comment i], [class*=related i], [class*=cookie i]')) continue;
      const n = metin(p).length;
      if (n < 25) continue;
      for (let e = p.parentElement, k = 1, i = 0; e && i < 3; e = e.parentElement, k /= 2, i++) puan.set(e, (puan.get(e) || 0) + n * k);
    }
    return [...puan].sort((a, b) => b[1] - a[1])[0]?.[0] || null;
  }
  const makaleLd = (doc) => S.jsonld(doc).find((x) => tipi(x, 'Article', 'BlogPosting', 'NewsArticle', 'TechArticle', 'Report', 'LiveBlogPosting'));
  const metalar = (doc, ad) => [...doc.querySelectorAll(`meta[property="${ad}" i]`)].map((e) => sade(e.getAttribute('content'))).filter(Boolean);
  S.makale = (doc, adres) => {
    const ld = makaleLd(doc) || {};
    const h1 = [...doc.querySelectorAll('h1')].find((h) => metin(h) && !h.closest('header nav, footer')) || null;
    const baslik = metin(h1) || yazi(ld.headline ?? ld.name) || meta(doc, 'og:title') || sade(doc.title);
    const kutu = makaleKutusu(doc)?.cloneNode(true);
    if (kutu) {
      for (const x of kutu.querySelectorAll(COP)) x.remove();
      for (const h of kutu.querySelectorAll('h1')) if (metin(h) === baslik) h.remove();
    }
    const el = (s) => doc.querySelector(s);
    const tarihEl = el('[itemprop=datePublished], article time[datetime], main time[datetime], time[datetime]');
    const tarih = S.tarih(ld.datePublished) || S.tarih(meta(doc, 'article:published_time', 'og:article:published_time', 'date', 'pubdate')) || S.tarih(nitelik(tarihEl, 'content', 'datetime') || metin(tarihEl)) || S.tarih(metin([...doc.querySelectorAll('article [class*=date i], main [class*=date i], [class*=tarih i], [class*=post-meta i], [class*=entry-meta i]')].find((e) => S.tarih(metin(e)))));
    const yazarMeta = meta(doc, 'author', 'article:author');
    const yazar = sirala(dizi(ld.author).map(yazi)).filter((x) => !/^https?:/.test(x)).join(', ') || (/^https?:/.test(yazarMeta) ? '' : yazarMeta) || sade(metin(el('[rel=author], [itemprop=author], article [class*=author i] a, article [class*=author i], [class*=yazar i]'))).slice(0, 80);
    const say = (l) => sirala(l.map(sade)).filter((x) => x.length < 80);
    const t = metin(kutu, true);
    return {
      url: mutlak(el('link[rel=canonical]')?.getAttribute('href'), adres) || adres, baslik, tarih, guncelleme: S.tarih(ld.dateModified) || S.tarih(meta(doc, 'article:modified_time')), yazar,
      kategoriler: say([...dizi(ld.articleSection).map(yazi), ...metalar(doc, 'article:section'), ...[...doc.querySelectorAll('a[rel~=category]')].map((e) => metin(e))]),
      etiketler: say([...metalar(doc, 'article:tag'), ...(typeof ld.keywords === 'string' ? ld.keywords.split(',') : dizi(ld.keywords).map(yazi)), ...[...doc.querySelectorAll('a[rel~=tag]:not([rel~=category])')].map((e) => metin(e))]),
      ozet: meta(doc, 'description', 'og:description') || yazi(ld.description), kapak: gorselleri(ld.image, adres)[0] || mutlak(meta(doc, 'og:image'), adres), gorseller: kutu ? gorselTekle([...kutu.querySelectorAll('img')].map((g) => S.gorselAdresi(g, adres))) : [],
      metin: t, html: kutu ? S.temizHtml(kutu, adres) : '', kelime: S.kelime(t), dil: doc.documentElement.lang || '', kaynak: ld.headline || ld.datePublished ? 'JSON-LD' : C('sayfa'),
    };
  };
  // Sayfa tek bir yazı mı? Liste sayfaları da "article" etiketi kullandığından yalnız etikete bakılmaz.
  S.makaleMi = (doc, adres) => {
    if (makaleLd(doc) && !S.jsonld(doc).some((x) => tipi(x, 'Blog', 'CollectionPage') && dizi(x.blogPost).length > 1)) return true;
    if (/^article$/i.test(meta(doc, 'og:type')) && S.yaziBaglantilari(doc, adres).length < 6) return true;
    if (doc.body?.matches?.('.single-post, .single-format-standard')) return true;
    if (!doc.querySelector('h1')) return false;
    const k = makaleKutusu(doc);
    const p = k ? [...k.querySelectorAll('p')].filter((e) => !e.closest('a') && metin(e).length > 60) : [];
    return p.length >= 3 && !!S.makale(doc, adres).tarih && !S.urunMu(doc, adres);
  };
  // Liste sayfasındaki yazılar: başlığı bağlantı olan, fiyatsız, tekrar eden kutular
  S.yaziBaglantilari = (doc, adres) => {
    const m = new Map();
    const koy = (h, b) => { const u = mutlak(h, adres).split('#')[0]; if (!/^https?:/.test(u) || new URL(u).host !== new URL(adres).host || u === adres.split('#')[0] || S.yaziDisi(u) || new URL(u).pathname === '/') return; if (!m.has(u)) m.set(u, { url: u, baslik: sade(b) }); };
    const bag = (k) => { const h = [...k.querySelectorAll('h1,h2,h3,h4,h5,[class*=title i],[class*=baslik i]')].find((x) => metin(x).length > 5); const a = h?.querySelector('a[href]') || h?.closest('a[href]') || (h && (k.matches('a[href]') ? k : k.querySelector('a[href]'))); return a ? [a.getAttribute('href'), metin(h)] : null; };
    let en = null;
    for (const l of kumeler(doc.body)) {
      const o = l.slice(0, 12); const oran = (f) => o.filter(f).length / o.length;
      if (yanda(l[0]) || oran(bag) < 0.7 || oran((x) => S.fiyatlar(metin(x).slice(0, 600)).length > 0) > 0.3) continue;
      const p = Math.log2(l.length + 1) * (1 + oran((x) => x.querySelector('time') || S.tarih(metin(x).slice(0, 400))) * 2 + oran((x) => metin(x).length > 90) + oran((x) => { const b = bag(x); return b && S.yaziAdresiMi(mutlak(b[0], adres)); }) * 3);
      if (!en || p > en.p) en = { p, l };
    }
    for (const k of en?.l || []) { const b = bag(k); if (b) koy(...b); }
    // Üçten az yazısı olan bloglar ve dergi düzenleri
    for (const k of doc.querySelectorAll('article')) { const b = bag(k); if (b && !S.fiyatlar(metin(k)).length) koy(...b); }
    for (const a of doc.querySelectorAll('a[href]')) if (S.yaziAdresiMi(mutlak(a.getAttribute('href'), adres)) && !a.closest('nav, footer')) koy(a.getAttribute('href'), metin(a));
    return [...m.values()];
  };

  // ---------------------------------------------------------------- iletişim, görseller, metin, meta
  const cf = (h) => { const n = (i) => parseInt(h.substr(i, 2), 16); let s = ''; for (let i = 2; i < h.length; i += 2) s += String.fromCharCode(n(i) ^ n(0)); return decodeURIComponent(escape(s)); };
  const SOSYAL = { Instagram: /instagram\.com\/(?!p\/|reel|explore|accounts)[\w.]+/i, Facebook: /facebook\.com\/(?!sharer|share|tr\b|plugins|dialog)[\w.\-/]+/i, X: /(?:twitter|x)\.com\/(?!intent|share|home|search|hashtag)\w+/i, LinkedIn: /linkedin\.com\/(company|in|school)\/[\w\-%]+/i, YouTube: /youtube\.com\/(@|channel\/|c\/|user\/)[\w\-]+/i, TikTok: /tiktok\.com\/@[\w.]+/i, WhatsApp: /(wa\.me\/\d+|api\.whatsapp\.com\/send\/?\?phone=\d+)/i, Telegram: /t\.me\/\w+/i, Pinterest: /pinterest\.\w+\/(?!pin\/)\w+/i };
  S.iletisim = (doc, adres) => {
    const t = metin(doc.body);
    const e = new Set();
    for (const a of doc.querySelectorAll('a[href^="mailto:" i]')) { try { e.add(decodeURIComponent(a.getAttribute('href').slice(7).split('?')[0]).trim().toLowerCase()); } catch { /* bozuk adres */ } }
    for (const x of doc.querySelectorAll('[data-cfemail]')) { try { e.add(cf(x.getAttribute('data-cfemail')).toLowerCase()); } catch { /* bozuk kod */ } }
    for (const m of t.matchAll(/[\w.+-]+@[\w-]+(?:\.[\w-]+)+/g)) e.add(m[0].toLowerCase().replace(/\.$/, ''));
    const tel = new Map();
    const telKoy = (x) => { const r = x.replace(/\D/g, ''); if (r.length >= 7 && r.length <= 15) { const k = r.slice(-10); if (!tel.has(k)) tel.set(k, sade(x)); } };
    for (const a of doc.querySelectorAll('a[href^="tel:" i]')) telKoy(decodeURIComponent(a.getAttribute('href').slice(4)));
    for (const m of t.matchAll(/(?<![\d.,])(?:\+90|0090|0)[\s(.-]*[2-5]\d{2}[\s).-]*\d{3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)|(?<![\d.,])(?:0?850|444)[\s.-]*\d{1,3}[\s.-]*\d{2}[\s.-]*\d{2}(?!\d)|(?<![\d.,-])(?:\(\d{3}\)\s?\d{3}[\s.-]\d{4}|\d{3}[-.]\d{3}[-.]\d{4})(?!\d)|\+(?!90)\d{1,3}[\s(.-]*\d{2,4}[\s).-]*\d{3}[\s.-]*\d{2,4}(?!\d)/g)) telKoy(m[0]);
    const s = {};
    for (const a of doc.querySelectorAll('a[href]')) { const u = mutlak(a.getAttribute('href'), adres); for (const [ad, d] of Object.entries(SOSYAL)) if (d.test(u)) (s[ad] ??= new Set()).add(u.split('?utm')[0]); }
    return { epostalar: [...e].filter((x) => /^[^@\s]+@[^@\s]+\.[a-z]{2,}$/.test(x) && !/\.(png|jpe?g|webp|gif|svg)$|@(example|sentry|domain)\./.test(x)), telefonlar: [...tel.values()], sosyal: Object.entries(s).flatMap(([ad, l]) => [...l].map((url) => ({ ad, url }))) };
  };
  S.gorseller = (doc, adres) => {
    const m = new Map();
    const koy = (u, x) => { if (u && /^https?:/.test(u) && !m.has(gorselAnahtari(u))) m.set(gorselAnahtari(u), { url: u, alt: '', en: 0, boy: 0, ...x }); };
    for (const g of doc.querySelectorAll('img')) koy(S.gorselAdresi(g, adres), { alt: sade(g.alt), en: g.naturalWidth || Number(g.getAttribute('width')) || 0, boy: g.naturalHeight || Number(g.getAttribute('height')) || 0 });
    for (const g of doc.querySelectorAll('meta[property="og:image" i]')) koy(mutlak(g.getAttribute('content'), adres), { alt: C('Paylaşım görseli') });
    const pencere = doc.defaultView;
    for (const e of doc.querySelectorAll(pencere ? 'div,section,a,span,li,figure,header' : '[style*=background i]')) {
      const b = pencere ? pencere.getComputedStyle(e).backgroundImage : e.getAttribute('style');
      const r = /url\(["']?([^"')]+)["']?\)/.exec(b || '');
      if (r) koy(mutlak(r[1], adres), { alt: C('Arka plan') });
    }
    return [...m.values()];
  };
  S.anaMetin = (doc) => {
    const k = [...doc.querySelectorAll('article, main, [role=main], #content, .content, .post, .entry-content')].sort((a, b) => metin(b).length - metin(a).length)[0] || doc.body;
    const c = k.cloneNode(true);
    for (const x of c.querySelectorAll('nav, header, footer, aside, form, [role=navigation], [aria-hidden=true], [class*=cookie i], [class*=breadcrumb i], [class*=share i]')) x.remove();
    return metin(c, true);
  };
  S.sayfaBilgisi = (doc, adres) => ({ adres, baslik: sade(doc.title), aciklama: meta(doc, 'description', 'og:description'), h1: metin(doc.querySelector('h1')), kanonik: mutlak(doc.querySelector('link[rel=canonical]')?.getAttribute('href'), adres), dil: doc.documentElement.lang || '', gorsel: mutlak(meta(doc, 'og:image'), adres) });
  // "ad = seçici" ya da "ad = seçici @nitelik"
  S.ozelSecici = (doc, adres, tarif) => Object.fromEntries(tarif.map(({ ad, secici, nitelik: n }) => {
    let l; try { l = [...doc.querySelectorAll(secici)]; } catch { return [ad, C('Geçersiz seçici')]; }
    return [ad, l.map((e) => (n ? (/^(href|src)$/.test(n) ? mutlak(e.getAttribute(n), adres) : sade(e.getAttribute(n))) : metin(e))).filter(Boolean).join('\n')];
  }));
  S.baglantilar = (doc, adres) => sirala([...doc.querySelectorAll('a[href]')].map((a) => mutlak(a.getAttribute('href'), adres).split('#')[0]).filter((u) => /^https?:/.test(u)));

  // ---------------------------------------------------------------- sayfada küçük işler (yalnız açık sekmede)
  S.enAlta = () => { const b = [...document.querySelectorAll('a, button, [role=button]')].find((e) => DAHA.test(metin(e).toLocaleLowerCase('tr').replace(/ı/g, 'i'))); b?.click(); scrollTo(0, document.documentElement.scrollHeight); return true; };
  // "adet|parmak izi": sayfanın yenilenip yenilenmediğini anlamaya yarar
  S.olcu = (doc, adres, secici) => { let l; try { l = [...doc.querySelectorAll(secici)]; } catch { return '0|'; } return `${l.length}|${metin(l[0]).slice(0, 80)}|${metin(l.at(-1)).slice(0, 80)}`; };
  S.dugmeBilgisi = (doc, adres, secici) => { const e = doc.querySelector(secici); if (!e || e.disabled) return null; const a = e.closest('a[href]') || e.querySelector('a[href]'); const u = a && !/^(#|javascript:)/i.test(a.getAttribute('href')) ? mutlak(a.getAttribute('href'), adres) : ''; return { secici, href: u && u.split('#')[0] !== adres.split('#')[0] ? u : '' }; };
  S.tikla = (doc, adres, secici) => { const e = doc.querySelector(secici); if (!e || e.disabled) return false; e.scrollIntoView({ block: 'center' }); e.click(); return true; };

  // Yapay zekâya verilecek sade ürün metni: menü, altbilgi ve benzer ürünler olmadan
  S.urunMetni = (doc) => {
    const c = anaAlan(doc).alan.cloneNode(true);
    for (const x of c.querySelectorAll('*')) if (ATLA.has(x.tagName) || /^(NAV|FOOTER|ASIDE)$/.test(x.tagName) || ILGILI.test(sinifKimlik(x))) x.remove();
    return metin(c, true).slice(0, 6000);
  };
})();
