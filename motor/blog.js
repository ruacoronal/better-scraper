// Blog ve haber yazıları: WordPress'te sitenin kendi verisi, diğerlerinde RSS/Atom, site haritası ve liste sayfaları birlikte.
import { hepsi, sayfada, sekmede } from './ag.js';
import { haritaOku, robotsOku } from './harita.js';
const S = globalThis.scraper;
const C = globalThis.scraperDil.c;

const coz = (s) => S.sade(new DOMParser().parseFromString(String(s ?? ''), 'text/html').body.textContent);
const sadeAdres = (u) => { const x = new URL(u); x.hash = ''; for (const k of [...x.searchParams.keys()]) if (/^(utm_|fbclid|gclid|mc_)/.test(k)) x.searchParams.delete(k); return x.href; };
const anahtar = (u) => sadeAdres(u).replace(/^https?:\/\/(www\.)?/, '').replace(/\/(?=\?|$)/, '');
const HARITA = /post|blog|article|news|haber|yazi|makale|stories|journal/i;

// Kaynağı ne olursa olsun HTML gövdesinden aynı biçimde yazı kurar.
export function yaziKur(x, taban) {
  const govde = new DOMParser().parseFromString(x.html || '', 'text/html').body;
  const metin = S.metin(govde, true);
  return {
    url: x.url, baslik: x.baslik || '', tarih: x.tarih || '', guncelleme: x.guncelleme || '', yazar: x.yazar || '', kategoriler: x.kategoriler || [], etiketler: x.etiketler || [], ozet: x.ozet || '', kapak: x.kapak || '',
    gorseller: [...new Set([...govde.querySelectorAll('img')].map((g) => S.gorselAdresi(g, taban)).filter(Boolean))], metin, html: S.temizHtml(govde, taban), kelime: S.kelime(metin), dil: x.dil || '', kaynak: x.kaynak || '',
  };
}

// WordPress'in açık ucu. Yazı yoksa ya da uç kapalıysa null.
export async function wpYazilari(ag, api, { sinir = 200, iptal, geldi = () => {}, ilerleme = () => {} } = {}) {
  const ayrac = api.includes('?') ? '&' : '?';
  const cikti = [];
  let toplam = 0;
  for (let p = 1; cikti.length < sinir; p++) {
    let r;
    try { r = await ag.json(`${api}wp/v2/posts${ayrac}per_page=${Math.min(50, sinir)}&page=${p}&_embed=author,wp:term,wp:featuredmedia`); } catch (h) { if (iptal?.aborted) throw h; if (p === 1) return null; break; }
    if (!Array.isArray(r.veri) || (p === 1 && !r.veri.length)) return cikti.length ? { yazilar: cikti, toplam } : null;
    toplam = Number(r.basliklar.get('x-wp-total')) || toplam;
    for (const y of r.veri) {
      if (cikti.length >= sinir) break;
      const terim = (y._embedded?.['wp:term'] || []).flat().filter(Boolean);
      const m = y._embedded?.['wp:featuredmedia']?.[0];
      const yazi = yaziKur({
        url: y.link, baslik: coz(y.title?.rendered), tarih: S.tarih(y.date), guncelleme: S.tarih(y.modified), yazar: coz(y._embedded?.author?.[0]?.name), kapak: m?.source_url || '', ozet: coz(y.excerpt?.rendered),
        kategoriler: terim.filter((t) => t.taxonomy === 'category').map((t) => coz(t.name)), etiketler: terim.filter((t) => t.taxonomy === 'post_tag').map((t) => coz(t.name)), html: y.content?.rendered || '', kaynak: 'WordPress',
      }, y.link);
      cikti.push(yazi);
      geldi(yazi);
    }
    ilerleme(C('Yazılar okunuyor'), cikti.length, Math.min(sinir, toplam || cikti.length));
    if (p >= (Number(r.basliklar.get('x-wp-totalpages')) || Infinity)) break;
  }
  return { yazilar: cikti, toplam: toplam || cikti.length };
}

// RSS ya da Atom beslemesi -> yazılar (gövde yalnız besleme tam metin veriyorsa dolu olur)
export function beslemeOku(xml, adres) {
  const x = new DOMParser().parseFromString(xml, 'text/xml');
  const al = (e, ...adlar) => { for (const a of adlar) { const n = [...e.children].find((k) => k.localName === a); if (n?.textContent.trim()) return n.textContent.trim(); } return ''; };
  return [...x.getElementsByTagName('item'), ...x.getElementsByTagName('entry')].map((e) => {
    const bag = [...e.children].filter((k) => k.localName === 'link');
    const url = S.mutlak((bag.find((k) => k.getAttribute('rel') === 'alternate') || bag.find((k) => !k.getAttribute('rel')) || bag[0])?.getAttribute('href') || al(e, 'link'), adres);
    const yazar = [...e.children].find((k) => k.localName === 'author' || k.localName === 'creator');
    const html = al(e, 'encoded', 'content');
    return url ? yaziKur({
      url, baslik: coz(al(e, 'title')), tarih: S.tarih(al(e, 'pubDate', 'published', 'date', 'updated')), guncelleme: S.tarih(al(e, 'updated')), yazar: S.sade(yazar ? al(yazar, 'name') || yazar.textContent : ''), ozet: coz(al(e, 'description', 'summary')).slice(0, 500),
      kategoriler: [...e.children].filter((k) => k.localName === 'category').map((k) => S.sade(k.textContent || k.getAttribute('term'))).filter(Boolean), html, kaynak: 'RSS',
    }, url) : null;
  }).filter(Boolean);
}

// Tek yazı adresini okur; gövde betikle doluyorsa gerçek sekmeye geçer.
export function yaziOkuyucu({ ag, iptal, sekmeAc = true }) {
  return async (url) => {
    let y = null; let mi = false; let hata = null;
    try { const b = await ag.belge(url); y = S.makale(b.doc, b.adres); mi = S.makaleMi(b.doc, b.adres); } catch (h) { if (iptal?.aborted) throw h; hata = h; }
    if ((!y || y.metin.length < 200) && sekmeAc && ![404, 410].includes(hata?.durum)) {
      try { const c = await sekmede(url, async (id) => ({ y: await sayfada(id, 'makale'), mi: await sayfada(id, 'makaleMi') }), { iptal }); if (c.y && c.y.metin.length > (y?.metin.length || 0)) ({ y, mi } = c); } catch (h) { if (iptal?.aborted) throw h; hata ??= h; }
    }
    if (!y) throw hata || new Error(C('Sayfa okunamadı'));
    return { y, mi };
  };
}

export async function blogTara(baslangic, { ag, iptal, sinir = 200, esZamanli = 4, sekmeAc = true, ilerleme = () => {}, yaziGeldi = () => {}, basladi = () => {} }) {
  const kok = new URL(baslangic).origin;
  const c = { site: kok, yontem: '', yazilar: [], hatalar: [], basladi: Date.now(), kesildi: false };
  basladi(c);
  const ekle = (y) => { c.yazilar.push(y); yaziGeldi(y); };
  const bitir = () => { c.yazilar.sort((a, b) => (b.tarih || '').localeCompare(a.tarih || '')); c.sure = Date.now() - c.basladi; return c; };
  const sayfa = async (u) => { try { return await ag.belge(u); } catch (h) { if (iptal?.aborted) throw h; return null; } };

  ilerleme(C('Blog aranıyor'));
  const { haritalar, izinli } = await robotsOku(ag, kok, iptal);
  const ilk = await sayfa(baslangic);
  const ana = new URL(baslangic).pathname === '/' ? ilk : await sayfa(`${kok}/`);
  const belgeler = [ilk, ana].filter((b, i, l) => b && l.indexOf(b) === i);

  // 1. WordPress
  const api = belgeler.map((b) => b.doc.querySelector('link[rel="https://api.w.org/"]')?.getAttribute('href')).find(Boolean);
  const wp = await wpYazilari(ag, api ? S.mutlak(api, kok) : `${kok}/wp-json/`, { sinir, iptal, geldi: ekle, ilerleme });
  if (wp) { c.yontem = 'WordPress'; c.kesildi = wp.toplam > c.yazilar.length; return bitir(); }

  // 2. Aday adresler: besleme, liste sayfaları, site haritası
  const aday = new Map();
  const koy = (url, x) => { try { url = sadeAdres(url); } catch { return; } if (!/^https?:/.test(url) || !izinli(url)) return; const k = anahtar(url); aday.set(k, { url, ...x, ...aday.get(k), kesin: x.kesin || aday.get(k)?.kesin }); };
  const yontem = new Set();
  const beslemeler = new Set(belgeler.flatMap((b) => [...b.doc.querySelectorAll('link[rel~=alternate][type*=rss], link[rel~=alternate][type*=atom]')].map((e) => S.mutlak(e.getAttribute('href'), b.adres))).filter((u) => u && !/comment|yorum/i.test(u)));
  const beslemeAl = async (u) => { try { for (const y of beslemeOku(await (await ag.iste(u, { deneme: 2 })).text(), u)) { koy(y.url, { besleme: y, kesin: true }); yontem.add('RSS'); } } catch (h) { if (iptal?.aborted) throw h; } };
  for (const u of beslemeler) await beslemeAl(u);

  const listeler = new Set();
  if (ilk && !S.makaleMi(ilk.doc, ilk.adres)) listeler.add(ilk.adres);
  for (const b of belgeler) for (const u of S.blogGirisleri(b.doc, b.adres)) listeler.add(u);
  for (const giris of [...listeler].slice(0, 6)) {
    let b = belgeler.find((x) => x.adres === giris) || null;
    let u = giris;
    const gezilen = new Set();
    for (let n = 0; u && !gezilen.has(u) && n < sinir / 3 + 5 && aday.size < sinir * 1.5; n++) {
      gezilen.add(u);
      if (!izinli(u)) break;
      b = b || await sayfa(u);
      if (!b) break;
      const once = aday.size;
      if (!n) for (const e of b.doc.querySelectorAll('link[rel~=alternate][type*=rss], link[rel~=alternate][type*=atom]')) { const f = S.mutlak(e.getAttribute('href'), b.adres); if (f && !beslemeler.has(f) && !/comment|yorum/i.test(f)) { beslemeler.add(f); await beslemeAl(f); } }
      for (const l of S.yaziBaglantilari(b.doc, b.adres)) { koy(l.url, { kesin: S.yaziAdresiMi(l.url) }); yontem.add('Liste sayfaları'); }
      ilerleme(C('Yazı adresleri toplanıyor, {0} bulundu', aday.size));
      if (n && aday.size === once) break;
      u = S.sonraki(b.doc, b.adres)?.href || '';
      b = null;
    }
  }
  for (const x of await haritaOku({ ag, kok, haritalar, iptal, atla: /product|collection|pages?[-_.\d]|image|video|categor|kategori|[-_/]tag|author|yazar|urun|agentic/i })) {
    const dosya = new URL(x.harita).pathname.split('/').pop();
    if (S.yaziDisi(x.url) || new URL(x.url).pathname === '/') continue;
    if (HARITA.test(dosya) || S.yaziAdresiMi(x.url)) { koy(x.url, { kesin: true, tarih: x.tarih }); yontem.add('Site haritası'); }
  }

  // Blog ayrı alt alan adındaysa (blog.ornek.com) oraya bir kez geç
  if (!aday.size) {
    const taban = new URL(kok).host.replace(/^www\./, '');
    const alt = belgeler.flatMap((b) => S.baglantilar(b.doc, b.adres)).find((u) => { const h = new URL(u).host; return h !== new URL(kok).host && h.endsWith(`.${taban}`) && /^(blog|news|haber|journal|magazine)\./.test(h); });
    if (alt) return blogTara(new URL(alt).origin + '/', { ag, iptal, sinir, esZamanli, sekmeAc, ilerleme, yaziGeldi, basladi });
  }

  // 3. Yazıları oku. Kesin olmayan aday ancak sayfanın kendisi yazıysa alınır. Sınır varsa en yeniler öne gelir.
  const gun = (x) => x.besleme?.tarih || x.tarih || '';
  let l = [...aday.values()].sort((a, b) => !!b.kesin - !!a.kesin || gun(b).localeCompare(gun(a)));
  if (l.length > sinir) { l = l.slice(0, sinir); c.kesildi = true; }
  c.yontem = [...yontem].join(' + ');
  const oku = yaziOkuyucu({ ag, iptal, sekmeAc });
  const alinan = new Set();
  let n = 0;
  await hepsi(l, esZamanli, async (x) => {
    try {
      const f = x.besleme;
      let r = null;
      try { r = await oku(x.url); } catch (h) { if (iptal?.aborted) throw h; if (!f?.metin) throw h; }
      let y = r?.y;
      if (f) {
        // Beslemenin gövdesi sayfadakinden doluysa o kullanılır; boş alanlar birbirinden tamamlanır.
        if (!y) y = f; else { if (f.metin.length > y.metin.length * 1.2) Object.assign(y, { metin: f.metin, html: f.html, gorseller: f.gorseller, kelime: f.kelime }); for (const k of ['tarih', 'yazar', 'ozet', 'baslik']) y[k] ||= f[k]; if (!y.kategoriler.length) y.kategoriler = f.kategoriler; }
      }
      if (y && y.baslik && y.metin.length > 80 && (x.kesin || r?.mi) && !alinan.has(anahtar(y.url))) { alinan.add(anahtar(y.url)); ekle(y); }
    } catch (h) { if (iptal?.aborted) throw h; c.hatalar.push({ url: x.url, hata: h.message }); }
    ilerleme(C('Yazılar okunuyor'), ++n, l.length);
  }, iptal);
  return bitir();
}
