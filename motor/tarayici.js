// "Tüm site": Shopify ve WooCommerce'te mağazanın kendi verisi, diğerlerinde site haritası, o da yoksa bağlantı gezinme.
import { hepsi } from './ag.js';
import { wpYazilari } from './blog.js';
import { haritaOku, robotsOku } from './harita.js';
const S = globalThis.scraper;
const C = globalThis.scraperDil.c;

const cozHtml = (s) => { const d = new DOMParser().parseFromString(String(s ?? ''), 'text/html'); return S.sade(d.body.textContent); };
const BLOG = /\/(blog|blogs|haber|haberler|news|yazi|makale|article|journal|magazine|stories|noticias|actualites)s?\//i;
const ATLA = /\.(jpe?g|png|gif|webp|avif|svg|pdf|zip|rar|mp4|mp3|css|js|xml|json|docx?|xlsx?)(\?|$)|\/(cart|sepet|warenkorb|panier|carrito|carrello|koszyk|konto|compte|cuenta|checkout|odeme|login|giris|uye|register|account|hesab|wp-admin|wp-login|wishlist|favori|search|arama|feed)(\/|\?|\.|$)|[?&](add-to-cart|sort|sirala|orderby|order|filter|filtre|replytocom)[=_]/i;

export async function siteTara(baslangic, { ag, iptal, oku, sinir = 500, esZamanli = 4, barkod = true, ilerleme = () => {}, urunGeldi = () => {}, basladi = () => {} }) {
  const kok = new URL(baslangic).origin;
  const c = { site: kok, yontem: '', urunler: [], kategoriler: [], sayfalar: [], blog: [], iletisim: { epostalar: [], telefonlar: [], sosyal: [] }, adresler: new Map(), hatalar: [], basladi: Date.now(), kesildi: false };
  basladi(c); // durdurulsa da o ana kadar toplanan kalır
  const hata = (url, h) => { if (iptal?.aborted) throw h; c.hatalar.push({ url, hata: h.message }); };
  const adres = (url, tur) => { if (!c.adresler.has(url)) c.adresler.set(url, tur); };
  const urun = (u) => { c.urunler.push(u); adres(u.url, 'Ürün'); urunGeldi(u, c); };
  const iletisimEkle = (doc, url) => {
    const i = S.iletisim(doc, url);
    for (const k of ['epostalar', 'telefonlar']) for (const x of i[k]) if (!c.iletisim[k].includes(x)) c.iletisim[k].push(x);
    for (const s of i.sosyal) if (!c.iletisim.sosyal.some((x) => x.url === s.url)) c.iletisim.sosyal.push(s);
  };

  const { haritalar, izinli } = await robotsOku(ag, kok, iptal);
  const harita = (atla) => haritaOku({ ag, kok, haritalar, iptal, atla });

  let ana = null;
  try { ana = await ag.belge(`${kok}/`); iletisimEkle(ana.doc, ana.adres); } catch (h) { hata(`${kok}/`, h); }

  if (!(await shopify()) && !(await woo())) await haritaVeyaGezinme();
  c.sure = Date.now() - c.basladi;
  return c;

  // ---------------------------------------------------------------- Shopify
  async function shopify() {
    let ilk;
    try { ilk = (await ag.json(`${kok}/products.json?limit=250&page=1`)).veri; } catch (h) { if (iptal?.aborted) throw h; return false; }
    if (!Array.isArray(ilk?.products)) return false;
    c.yontem = 'Shopify';
    ilerleme(C('Shopify mağazası, ürünler listeleniyor'));
    let birim = '';
    try { birim = (await ag.json(`${kok}/cart.js`)).veri.currency || ''; } catch (h) { if (iptal?.aborted) throw h; }
    const ham = [...ilk.products];
    for (let p = 2, son = ilk.products.length; son === 250 && ham.length < sinir; p++) { const l = (await ag.json(`${kok}/products.json?limit=250&page=${p}`)).veri.products || []; ham.push(...l); son = l.length; }
    if (ham.length > sinir) { ham.length = sinir; c.kesildi = true; }

    const kat = new Map();
    try {
      const kol = [];
      for (let p = 1; p < 20; p++) { const l = (await ag.json(`${kok}/collections.json?limit=250&page=${p}`)).veri.collections || []; kol.push(...l); if (l.length < 250) break; }
      // Hangi ürünün hangi koleksiyonda olduğunu öğrenmek koleksiyon başına istek ister; büyükten başlayıp ürün sayısıyla orantılı bir yerde dur.
      const okunan = new Set([...kol].filter((k) => k.products_count !== 0 && !/^(all|frontpage|tum-urunler)$/.test(k.handle)).sort((a, b) => (b.products_count || 0) - (a.products_count || 0)).slice(0, Math.max(60, ham.length)));
      c.koleksiyon = { okunan: okunan.size, toplam: kol.length };
      let n = 0;
      await hepsi(kol, esZamanli, async (k) => {
        const url = `${kok}/collections/${k.handle}`;
        adres(url, 'Kategori');
        c.kategoriler.push({ ad: S.sade(k.title), url, ust: '', aciklama: cozHtml(k.description).slice(0, 1000), adet: k.products_count ?? '' });
        if (okunan.has(k)) {
          try { for (let p = 1; p < 20; p++) { const l = (await ag.json(`${url}/products.json?limit=250&page=${p}`)).veri.products || []; for (const x of l) { if (!kat.has(x.id)) kat.set(x.id, []); kat.get(x.id).push(S.sade(k.title)); } if (l.length < 250) break; } } catch (h) { hata(url, h); }
        }
        ilerleme(C('Koleksiyonlar okunuyor'), ++n, kol.length);
      }, iptal);
    } catch (h) { hata(`${kok}/collections.json`, h); }

    let n = 0;
    await hepsi(ham, esZamanli, async (x) => {
      let u = S.shopifyUrun(x, kok, { kurus: false, birim, kategori: kat.get(x.id) });
      // Toplu listede barkod yoktur; ürünün kendi ucunda vardır.
      if (barkod) { try { const t = S.shopifyUrun((await ag.json(`${kok}/products/${x.handle}.js`)).veri, kok, { kurus: true, birim, kategori: kat.get(x.id) }); u = t; } catch (h) { hata(`${kok}/products/${x.handle}.js`, h); } }
      urun(u);
      ilerleme(C('Ürünler okunuyor'), ++n, ham.length);
    }, iptal);
    ilerleme(C('Hakkımızda, iletişim ve blog sayfaları aranıyor'));
    await haritaSayfalari();
    return true;
  }

  // ---------------------------------------------------------------- WooCommerce
  async function woo() {
    const taban = `${kok}/wp-json/wc/store/v1/products`;
    const cek = async (url, enFazla = Infinity) => {
      const l = [];
      for (let p = 1; l.length < enFazla; p++) {
        const { veri, basliklar } = await ag.json(`${url}${url.includes('?') ? '&' : '?'}per_page=100&page=${p}`);
        if (!Array.isArray(veri)) break;
        l.push(...veri);
        if (veri.length < 100 || p >= Number(basliklar.get('x-wp-totalpages') || Infinity)) break;
      }
      return l;
    };
    let ham;
    try { ham = await cek(taban, sinir); } catch (h) { if (iptal?.aborted) throw h; return false; }
    if (!ham.length || !ham[0].prices) return false;
    c.yontem = 'WooCommerce';
    if (ham.length > sinir) { ham.length = sinir; c.kesildi = true; }
    ilerleme(C('WooCommerce mağazası, varyantlar okunuyor'));
    let kat = [];
    try { kat = await cek(`${taban}/categories`); } catch (h) { hata(`${taban}/categories`, h); }
    const yol = (id) => { const y = []; for (let k = kat.find((x) => x.id === id), i = 0; k && i < 8; k = kat.find((x) => x.id === k.parent), i++) y.unshift(cozHtml(k.name)); return y; };
    for (const k of kat) { c.kategoriler.push({ ad: cozHtml(k.name), url: k.permalink || '', ust: yol(k.parent).join(' > '), aciklama: cozHtml(k.description).slice(0, 1000), adet: k.count ?? '' }); if (k.permalink) adres(k.permalink, 'Kategori'); }
    const vary = new Map();
    if (ham.some((x) => x.type === 'variable' || x.variations?.length)) { try { for (const v of await cek(`${taban}?type=variation`)) { if (!vary.has(v.parent)) vary.set(v.parent, []); vary.get(v.parent).push(v); } } catch (h) { hata(`${taban}?type=variation`, h); } }
    const para = (p, k) => (p?.[k] === undefined || p[k] === '' || p[k] === null ? null : Number(p[k]) / 10 ** (p.currency_minor_unit ?? 2));
    const eski = (p) => (para(p, 'regular_price') > para(p, 'price') ? para(p, 'regular_price') : null);
    let n = 0;
    for (const x of ham) {
      iptal?.throwIfAborted();
      const u = S.bosUrun(x.permalink);
      const vl = vary.get(x.id) || [];
      const uzun = x.description || x.short_description || '';
      const kendi = (x.categories || []).map((k) => yol(k.id)).filter((y) => y.length).sort((a, b) => b.length - a.length);
      Object.assign(u, {
        ad: cozHtml(x.name), sku: x.sku || '', barkod: x.global_unique_id || '', marka: cozHtml(x.brands?.[0]?.name), fiyat: para(x.prices, 'price'), eskiFiyat: eski(x.prices), paraBirimi: x.prices.currency_code || '',
        stok: x.is_in_stock ?? null, kategori: kendi[0] || [], tumKategoriler: kendi.map((y) => y.join(' > ')), etiketler: (x.tags || []).map((t) => cozHtml(t.name)),
        aciklamaHtml: S.temizHtml(uzun, kok), aciklama: S.metin(new DOMParser().parseFromString(uzun, 'text/html').body, true), kisaAciklama: S.temizHtml(x.short_description || '', kok),
        gorseller: (x.images || []).map((g) => g.src), puan: Number(x.average_rating) || null, yorum: x.review_count || null, kaynak: 'WooCommerce',
        ozellikler: Object.fromEntries((x.attributes || []).filter((a) => !a.has_variations).map((a) => [cozHtml(a.name), (a.terms || []).map((t) => cozHtml(t.name)).join(', ')])),
      });
      // Varyantın seçenek değeri kısa ad (slug) gelebilir; ürünün terim listesinden gerçek ada çevrilir.
      const terim = (ad, d) => { const a = (x.attributes || []).find((q) => cozHtml(q.name).toLowerCase() === ad.toLowerCase()); return cozHtml(a?.terms?.find((t) => t.slug === d || t.name === d)?.name || d); };
      const secenekler = (v) => { const e = (x.variations || []).find((q) => q.id === v.id)?.attributes || []; const o = {}; for (const a of e) if (a.value) o[cozHtml(a.name)] = terim(cozHtml(a.name), a.value); if (!Object.keys(o).length && v.variation) for (const p of String(v.variation).split(/,\s*/)) { const [k, ...d] = p.split(/:\s*/); if (d.length) o[cozHtml(k)] = cozHtml(d.join(': ')); } return o; };
      u.varyantlar = vl.map((v) => ({ sku: v.sku || '', barkod: v.global_unique_id || '', fiyat: para(v.prices, 'price'), eskiFiyat: eski(v.prices), stok: v.is_in_stock ?? null, gorsel: v.images?.[0]?.src || '', secenek: secenekler(v) }));
      urun(u);
      if (++n % 20 === 0) ilerleme(C('Ürünler hazırlanıyor'), n, ham.length);
    }
    try { for (const p of await cek(`${kok}/wp-json/wp/v2/pages?_fields=link,title,content,date`, 300)) { c.sayfalar.push({ url: p.link, baslik: cozHtml(p.title?.rendered), tarih: (p.date || '').slice(0, 10), metin: S.metin(new DOMParser().parseFromString(p.content?.rendered || '', 'text/html').body, true) }); adres(p.link, 'Sayfa'); } } catch (h) { hata(`${kok}/wp-json/wp/v2/pages`, h); }
    await wpYazilari(ag, `${kok}/wp-json/`, { iptal, ilerleme, geldi: (y) => { c.blog.push(y); adres(y.url, 'Blog'); } });
    return true;
  }

  // ---------------------------------------------------------------- site haritası
  function sayfaTuru(x) { return BLOG.test(x.url) || /blog|post|news|haber/i.test(x.harita) ? 'Blog' : 'Sayfa'; }
  async function sayfaOku(url, tur) {
    const b = await ag.belge(url);
    iletisimEkle(b.doc, b.adres);
    const i = S.sayfaBilgisi(b.doc, b.adres);
    if (tur === 'Blog') { const y = S.makale(b.doc, b.adres); if (y.metin.length > 80) c.blog.push(y); return; }
    c.sayfalar.push({ url, baslik: i.h1 || i.baslik, tarih: (b.doc.querySelector('time[datetime]')?.getAttribute('datetime') || '').slice(0, 10), metin: S.anaMetin(b.doc) });
  }
  // Mağazanın ürün dışı sayfaları (hakkımızda, iletişim, blog)
  async function haritaSayfalari() {
    const l = (await harita(/sitemap_(products|collections)|agentic/)).filter((x) => !/\/(products|collections)\//.test(x.url) && !ATLA.test(x.url) && izinli(x.url) && new URL(x.url).pathname !== '/').slice(0, 60);
    let n = 0;
    await hepsi(l, esZamanli, async (x) => { const tur = sayfaTuru(x); adres(x.url, tur); try { await sayfaOku(x.url, tur); } catch (h) { hata(x.url, h); } ilerleme(C('Sayfalar okunuyor'), ++n, l.length); }, iptal);
  }

  async function haritaVeyaGezinme() {
    ilerleme(C('Site haritası aranıyor'));
    const h = (await harita()).filter((x) => !ATLA.test(x.url) && izinli(x.url));
    const urunHaritasi = h.filter((x) => /product|urun|ürün/i.test(x.harita) && !/categor|kategori|image/i.test(x.harita));
    let urunler = urunHaritasi.length ? urunHaritasi : h.filter((x) => S.urunAdresiMi(new URL(x.url).pathname));
    if (urunler.length >= 3) {
      c.yontem = 'Site haritası';
      for (const x of h) if (!urunler.includes(x)) adres(x.url, /categor|kategori|collection/i.test(x.harita + x.url) ? 'Kategori' : sayfaTuru(x));
      for (const x of h) if (c.adresler.get(x.url) === 'Kategori') c.kategoriler.push({ ad: decodeURIComponent(new URL(x.url).pathname.split('/').filter(Boolean).at(-1) || '').replace(/[-_]+/g, ' '), url: x.url, ust: '', aciklama: '', adet: '' });
      if (urunler.length > sinir) { urunler = urunler.slice(0, sinir); c.kesildi = true; }
      let n = 0;
      await hepsi(urunler, esZamanli, async (x) => { try { const u = await oku(x.url); if (u.ad) urun(u); } catch (e) { hata(x.url, e); } ilerleme(C('Ürünler okunuyor'), ++n, urunler.length); }, iptal);
      const diger = h.filter((x) => ['Sayfa', 'Blog'].includes(c.adresler.get(x.url))).slice(0, 60);
      n = 0;
      await hepsi(diger, esZamanli, async (x) => { try { await sayfaOku(x.url, c.adresler.get(x.url)); } catch (e) { hata(x.url, e); } ilerleme(C('Sayfalar okunuyor'), ++n, diger.length); }, iptal);
      return;
    }
    await gezin(h.map((x) => x.url));
  }

  // ---------------------------------------------------------------- bağlantı gezinme
  async function gezin(tohum) {
    c.yontem = 'Bağlantı gezinme';
    const host = new URL(kok).host;
    const gorulen = new Set();
    const oncelikli = []; const normal = [];
    const ekle = (u, on) => { u = u.split('#')[0]; if (gorulen.has(u) || ATLA.test(u)) return; try { if (new URL(u).host !== host || !izinli(u)) return; } catch { return; } gorulen.add(u); (on ? oncelikli : normal).push(u); };
    ekle(ana?.adres || `${kok}/`); ekle(baslangic); tohum.slice(0, 5000).forEach((u) => ekle(u, S.urunAdresiMi(u)));
    const enFazlaSayfa = sinir * 4 + 100;
    let gezilen = 0;
    let calisan = 0;
    const isci = async () => {
      while (c.urunler.length < sinir && gezilen < enFazlaSayfa) {
        iptal?.throwIfAborted();
        const u = oncelikli.shift() || normal.shift();
        if (!u) { if (!calisan) return; await new Promise((r) => { setTimeout(r, 100); }); continue; }
        gezilen++; calisan++;
        try {
          const { doc, adres: a } = await ag.belge(u);
          iletisimEkle(doc, a);
          if (S.urunMu(doc, a)) {
            const x = S.urun(doc, a);
            if (x.ad && x.fiyat !== null && c.urunler.length < sinir) { x.url = u; urun(x); } else adres(u, 'Sayfa');
          } else {
            const l = S.urunBaglantilari(doc, a);
            if (l.yol === 'kart' && l.urunler.length >= 3) {
              l.urunler.forEach((x) => ekle(x.url, true));
              const i = S.sayfaBilgisi(doc, a);
              if (!/[?&](page|sayfa|p)=\d|\/page-?\/?\d/i.test(a)) { adres(u, 'Kategori'); c.kategoriler.push({ ad: i.h1 || i.baslik, url: u, ust: '', aciklama: '', adet: '' }); }
            } else { const i = S.sayfaBilgisi(doc, a); adres(u, BLOG.test(u) ? 'Blog' : 'Sayfa'); if (BLOG.test(u) && S.makaleMi(doc, a)) c.blog.push(S.makale(doc, a)); else c.sayfalar.push({ url: u, baslik: i.h1 || i.baslik, tarih: '', metin: S.anaMetin(doc) }); }
            const s = S.sonraki(doc, a);
            if (s?.href) ekle(s.href, true);
          }
          S.baglantilar(doc, a).forEach((x) => ekle(x));
        } catch (h) { hata(u, h); } finally { calisan--; }
        ilerleme(C('{0} sayfa gezildi, {1} ürün bulundu', gezilen, c.urunler.length), c.urunler.length, sinir);
      }
    };
    await Promise.all(Array.from({ length: esZamanli }, isci));
    if (oncelikli.length || c.urunler.length >= sinir) c.kesildi = true;
  }
}
