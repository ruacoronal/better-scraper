// Tek ürün adresini en zengin kaynaktan okur: Shopify'ın kendi verisi, indirilen sayfa, en son gerçek sekme.
import { sayfada, sekmede } from './ag.js';
const S = globalThis.scraper;
const C = globalThis.scraperDil.c;

const shopifyBelirtisi = (doc) => !!doc.querySelector('script[src*="cdn.shopify.com"], link[href*="cdn.shopify.com"], link[href*="/cdn/shop/"], script[src*="/cdn/shop/"]');
const eksikMi = (u) => !u.ad || u.fiyat === null;

export function urunOkuyucu({ ag, iptal, sekmeAc = true, bekleme = 1200, yapay = null }) {
  const shopify = new Map(); // site -> { var, birim }
  async function shopifyMi(kok) {
    if (!shopify.has(kok)) {
      shopify.set(kok, ag.json(`${kok}/cart.js`).then(({ veri }) => ({ var: !!veri?.token || 'item_count' in (veri || {}), birim: veri?.currency || '' }), () => ({ var: false })));
    }
    return shopify.get(kok);
  }
  async function shopifyOku(url, zorla) {
    const m = /^(https?:\/\/[^/]+)(?:\/[^?#]*)?\/products\/([^/?#]+)/.exec(url);
    if (!m) return null;
    const b = zorla ? { var: true, birim: zorla.birim } : await shopifyMi(m[1]);
    if (!b.var) return null;
    try { return S.shopifyUrun((await ag.json(`${m[1]}/products/${m[2]}.js`)).veri, m[1], { kurus: true, birim: b.birim }); } catch (h) { if (iptal?.aborted) throw h; return null; }
  }

  return async function oku(url) {
    let u = null;
    let doc = null;
    let hata = null;
    try {
      const b = await ag.belge(url);
      doc = b.doc;
      u = S.urun(doc, b.adres);
      if (/\/products\//.test(b.adres) && shopifyBelirtisi(doc)) {
        const s = await shopifyOku(b.adres);
        // Shopify verisi esas; sayfadaki kategori, özellik ve puan yanına eklenir.
        if (s) u = { ...s, url, kategori: u.kategori.length ? u.kategori : s.kategori, ozellikler: u.ozellikler, puan: u.puan, yorum: u.yorum, paraBirimi: s.paraBirimi || u.paraBirimi };
      }
    } catch (h) { if (iptal?.aborted) throw h; hata = h; }
    // Sayfa engelliyse ya da fiyatı betikle sonradan yazıyorsa gerçek sekmede oku.
    if ((!u || eksikMi(u)) && sekmeAc && !(hata?.durum === 404 || hata?.durum === 410)) {
      try {
        const c = await sekmede(url, async (id) => ({ u: await sayfada(id, 'urun'), m: yapay ? await sayfada(id, 'urunMetni') : '' }), { iptal, bekleme });
        if (c.u && (!u || !eksikMi(c.u) || c.u.fiyat !== null)) u = c.u;
        if (yapay && u && eksikMi(u)) return yapay(u, c.m);
      } catch (h) { if (iptal?.aborted) throw h; hata ??= h; }
    }
    if (!u) throw hata || new Error(C('Sayfa okunamadı'));
    if (yapay && doc && (eksikMi(u) || !u.marka)) u = await yapay(u, S.urunMetni(doc));
    return u;
  };
}
