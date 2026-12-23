import { agKur, bekle, hepsi, sayfada, sekmede, yuklenmeyiBekle } from '../motor/ag.js';
import { urunOkuyucu } from '../motor/urun.js';
import { siteTara } from '../motor/tarayici.js';
import { blogTara, yaziOkuyucu } from '../motor/blog.js';
import * as disa from '../motor/disa.js';
import * as yapay from '../motor/yapay.js';

const S = globalThis.scraper;
const D = globalThis.scraperDil;
const C = D.c;
const $ = (s) => document.querySelector(s);
const h = (e, oz = {}, ...c) => { const x = document.createElement(e); for (const [k, v] of Object.entries(oz)) { if (v === null || v === undefined || v === false) continue; if (k.startsWith('on')) x.addEventListener(k.slice(2), v); else if (k in x) x[k] = v; else x.setAttribute(k, v); } x.append(...c.flat().filter((y) => y !== null && y !== undefined && y !== false)); return x; };
const ikon = (ad) => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'i'); s.setAttribute('aria-hidden', 'true'); s.innerHTML = globalThis.scraperIkon[ad]; return s; };
document.querySelector('#logo').innerHTML = scraperLogo;
document.querySelectorAll('[data-ikon]').forEach((e) => e.prepend(ikon(e.dataset.ikon)));
let tostZ;
const tost = (m) => { $('#tost').textContent = m; $('#tost').hidden = false; clearTimeout(tostZ); tostZ = setTimeout(() => { $('#tost').hidden = true; }, 5000); };
const sayi = (n) => n.toLocaleString(D.yerel());

// ---------------------------------------------------------------- ayarlar
const ayar = { dil: chrome.i18n.getUILanguage().startsWith('tr') ? 'tr' : 'en', koyu: false, blogSinir: 200, blogKapsam: 'site', sinir: 500, esZamanli: 4, aralik: 250, barkod: true, sekmeAc: true, otoExcel: true, yapay: false, sekme: 'urunler', kapsam: 'site', alt: 'gorsel', tarifler: {}, ...(await chrome.storage.local.get('ayar')).ayar };
const ayarla = (v) => { Object.assign(ayar, v); return chrome.storage.local.set({ ayar }); };
D.dil = D.DILLER[ayar.dil] ? ayar.dil : 'en';
const temaUygula = () => { document.documentElement.dataset.tema = ayar.koyu ? 'koyu' : 'acik'; };
temaUygula();
for (const e of document.querySelectorAll('[data-ayar]')) {
  const k = e.dataset.ayar;
  if (e.type === 'checkbox') e.checked = ayar[k]; else e.value = ayar[k];
  e.addEventListener('change', () => { if (e.type === 'checkbox') ayarla({ [k]: e.checked }); else { const n = Math.min(Number(e.max), Math.max(Number(e.min), Number(e.value) || Number(e.min))); e.value = n; ayarla({ [k]: n }); } if (k === 'yapay') yapayDurumu(); if (k === 'koyu') temaUygula(); });
}
async function yapayDurumu() {
  const y = $('#yapay-durum');
  const d = await yapay.durum();
  if (d === 'hazir') y.textContent = C('Chrome’un içindeki model hazır. Sayfa bilgisayarından çıkmaz.');
  else if (d === 'inebilir') y.replaceChildren(C('Model bu bilgisayarda yok. '), h('button', { className: 'bag', onclick: async () => { try { await yapay.indir((o) => { y.textContent = C('Model indiriliyor, %{0}', Math.round(o * 100)); }); } catch (x) { tost(x.message); } yapayDurumu(); } }, C('Modeli indir')));
  else y.textContent = C(d === 'iniyor' ? 'Model indiriliyor.' : 'Bu Chrome’da yerel model yok, bu seçenek etkisiz.');
}

// ---------------------------------------------------------------- hedef sekme
const sabit = Number(new URLSearchParams(location.search).get('sekme')) || null; // panel ayrı sekmede açıldıysa
const aktif = async () => { const t = sabit ? await chrome.tabs.get(sabit) : (await chrome.tabs.query({ active: true, currentWindow: true }))[0]; if (!t?.url || !/^https?:/.test(t.url)) throw new Error(C('Önce bir web sayfası aç.')); return t; };
const hostu = (u) => new URL(u).host.replace(/^www\./, '');
let sonHost = null;
async function siteYaz() {
  let host = '';
  try { host = hostu((await aktif()).url); } catch { /* web sayfası değil */ }
  $('#site').textContent = host;
  if (host !== sonHost) { sonHost = host; listeSifirla(); if (ayar.sekme === 'sayfa' && !is) sayfaCiz(); }
}
chrome.tabs.onActivated.addListener(siteYaz);
chrome.tabs.onUpdated.addListener((_, d, t) => { if (t.active && (d.url || d.status === 'complete')) siteYaz(); });

// ---------------------------------------------------------------- çalışan iş: aynı anda tek iş, tek ilerleme çubuğu
let is = null;
const ANA = ['#urun-basla', '#blog-basla', '#liste-bul', '#liste-sec', '#liste-al', '#toplu-basla'];
function ilerleme(metin, n, t) {
  $('#durum span').textContent = t ? `${metin}, ${sayi(n)} / ${sayi(t)}` : metin;
  $('#cubuk').classList.toggle('belirsiz', !t);
  $('#cubuk i').style.width = t ? `${(n / t) * 100}%` : '';
}
const calistir = (f) => async () => {
  if (is) return;
  is = new AbortController();
  ANA.forEach((s) => { $(s).disabled = true; });
  $('#durum').hidden = $('#cubuk').hidden = false;
  ilerleme(C('Başlıyor'));
  try { await f(is.signal); } catch (x) { if (x?.name !== 'AbortError') { console.warn(x); tost(x.message || C('Bir şey ters gitti.')); } else tost(C('Durduruldu, alınanlar duruyor.')); } finally {
    is = null;
    ANA.forEach((s) => { $(s).disabled = false; });
    $('#durum').hidden = $('#cubuk').hidden = true;
  }
};
$('#durdur').addEventListener('click', () => is?.abort());
window.addEventListener('beforeunload', (e) => { if (is) e.preventDefault(); });

// ---------------------------------------------------------------- sonuçlar: sekme başına bir tane, panel kapanınca silinmez
const sonuclar = { urunler: null, blog: null, liste: null, toplu: null };
const kayitli = (await chrome.storage.local.get('sonuclar')).sonuclar;
if (kayitli) for (const k of Object.keys(sonuclar)) if (kayitli[k]) sonuclar[k] = { ...kayitli[k], ...(kayitli[k].site ? { site: { ...kayitli[k].site, adresler: new Map(kayitli[k].site.adresler) } } : {}) };
const kaydet = () => chrome.storage.local.set({ sonuclar: Object.fromEntries(Object.entries(sonuclar).map(([k, s]) => [k, s && { ...s, ...(s.site ? { site: { ...s.site, adresler: [...s.site.adresler] } } : {}) }])) }).catch(() => {});
let cizZ = null;
let kayitZ = 0;
// Hızlı gelen satırlarda tabloyu saniyede birkaç kez çizmek yeter.
function sonucDegisti(son = false) {
  if (son) { clearTimeout(cizZ); cizZ = null; sonucCiz(); kaydet(); return; }
  cizZ ??= setTimeout(() => { cizZ = null; sonucCiz(); if (Date.now() - kayitZ > 10000) { kayitZ = Date.now(); kaydet(); } }, 400);
}
const tabloAl = (s) => (s.urunler ? disa.urunTablosu(s.urunler) : s.yazilar ? disa.blogTablosu(s.yazilar) : { sutunlar: s.sutunlar, satirlar: s.satirlar });
const dosyaAdi = (s, uz, ek = '') => `${(s.host || 'better-scraper').replace(/[^\w.-]/g, '_')}${ek}-${new Date().toLocaleDateString('sv')}.${uz}`;
async function indir(blob, ad) {
  const url = URL.createObjectURL(blob);
  try { await chrome.downloads.download({ url, filename: ad }); } finally { setTimeout(() => URL.revokeObjectURL(url), 60000); }
}
const excelIndir = async (s) => indir(await disa.xlsx(s.site ? disa.siteSayfalari(s.site) : s.urunler ? disa.urunSayfalari(s.urunler) : s.yazilar ? disa.blogSayfalari(s) : [{ ad: C('Liste'), ...tabloAl(s) }]), dosyaAdi(s, 'xlsx'));

function kaynakMetni(x) {
  const say = [[x.kategoriler, 'kategori'], [x.sayfalar, 'sayfası'], [x.blog, 'blog yazısı'], [x.hatalar, 'okunamayan adres']].filter(([l]) => l?.length).map(([l, a]) => `${sayi(l.length)} ${a === 'sayfası' && D.dil === 'tr' ? 'sayfa' : C(a, l.length)}`).join(', ');
  return [C('Kaynak: {0}.', String(x.yontem || 'Site').split(' + ').map((y) => C(y)).join(', ')), say && `${say}.`, x.kesildi && C('Sınıra ulaşıldı, daha fazlası olabilir.')].filter(Boolean).join(' ');
}
function sonucCiz() {
  const k = $('#sonuc');
  const s = sonuclar[ayar.sekme];
  k.hidden = !s;
  if (!s) return;
  const t = tabloAl(s);
  const dugme = (m, f) => h('button', { className: 'd', disabled: !t.satirlar.length, onclick: async () => { try { await f(); } catch (x) { tost(x.message); } } }, m);
  const sabitSutun = s.urunler || s.yazilar;
  const [adet, birim] = s.urunler ? [s.urunler.length, 'ürün'] : s.yazilar ? [s.yazilar.length, 'yazı'] : [s.satirlar.length, 'satır'];
  const ek = s.urunler ? [s.urunler.reduce((n, u) => n + u.varyantlar.length, 0), 'varyant'] : s.yazilar ? [s.yazilar.reduce((n, y) => n + y.kelime, 0), 'kelime'] : [0];
  const gorunen = sabitSutun ? t.sutunlar.filter((x) => ['Görsel', 'Ad', 'Marka', 'Fiyat', 'Eski fiyat', 'Varyant', 'SKU', 'Barkod', 'Stok', 'Kategori', 'Kaynak', ...(s.yazilar ? ['Kapak görseli', 'Başlık', 'Tarih', 'Yazar', 'Kategoriler', 'Kelime'] : [])].map((a) => C(a)).includes(x)) : t.sutunlar;
  const y = k.querySelector('.tablo')?.scrollTop || 0;
  const x = k.querySelector('.tablo')?.scrollLeft || 0;
  const hucre = (r, c) => {
    const v = r[c];
    if (/görsel|image/i.test(c) && /^https?:/.test(v)) return h('td', {}, h('img', { src: v.split('\n')[0], loading: 'lazy', alt: '' }));
    return h('td', { className: typeof v === 'number' ? 'sayi' : '' }, h('div', { title: String(v ?? '').slice(0, 500) }, typeof v === 'number' ? v.toLocaleString(D.yerel()) : String(v ?? '').slice(0, 300)));
  };
  const bas = (c) => h('th', {}, sabitSutun ? c : h('div', { className: 's' },
    h('input', { value: c, 'aria-label': C('Sütun adı: {0}', c), onchange: (e) => { const a = e.target.value.trim(); if (!a || (a !== c && s.sutunlar.includes(a))) { e.target.value = c; return; } s.sutunlar = s.sutunlar.map((z) => (z === c ? a : z)); s.satirlar = s.satirlar.map((r) => Object.fromEntries(Object.entries(r).map(([p, v]) => [p === c ? a : p, v]))); sonucDegisti(true); } }),
    h('button', { title: C('{0} sütununu sil', c), 'aria-label': C('{0} sütununu sil', c), onclick: () => { s.sutunlar = s.sutunlar.filter((z) => z !== c); sonucDegisti(true); } }, ikon('kapat'))));
  k.replaceChildren(...[
    h('div', { className: 'sonuc-ust' }, h('b', {}, sayi(adet)), h('strong', {}, `${C(birim, adet)}${ek[0] ? `, ${sayi(ek[0])} ${C(ek[1], ek[0])}` : ''}`), s.host ? h('span', { className: 'soluk' }, s.host) : null, h('button', { className: 'bag', onclick: () => { if (is) return; sonuclar[ayar.sekme] = null; sonucDegisti(true); } }, C('Temizle'))),
    s.site || s.yontem ? h('p', { className: 'kucuk soluk' }, kaynakMetni(s.site || s)) : null,
    h('div', { className: 'dugmeler' },
      dugme('Excel', () => excelIndir(s)),
      s.urunler ? [dugme('Shopify CSV', () => indir(disa.shopifyCsv(s.urunler), dosyaAdi(s, 'csv', '-shopify'))), dugme('WooCommerce CSV', () => indir(disa.wooCsv(s.urunler), dosyaAdi(s, 'csv', '-woocommerce')))] : [],
      s.yazilar ? [dugme('WordPress', () => indir(disa.wordpressXml(s.yazilar, s.siteAdresi), dosyaAdi(s, 'xml', '-wordpress'))), dugme('Markdown', async () => indir(await disa.markdownZip(s.yazilar), dosyaAdi(s, 'zip', '-markdown')))] : [],
      dugme('CSV', () => indir(disa.csv(t), dosyaAdi(s, 'csv'))),
      dugme('JSON', () => indir(disa.json(s.urunler || s.yazilar || s.satirlar.map((r) => Object.fromEntries(s.sutunlar.map((c) => [c, r[c]])))), dosyaAdi(s, 'json'))),
      dugme(C('Kopyala'), async () => { await navigator.clipboard.writeText(disa.sekmeli({ ...t, sutunlar: t.sutunlar.filter((c) => ![C('Açıklama HTML'), C('Metin HTML')].includes(c)) })); tost(C('Kopyalandı, tabloya yapıştırabilirsin.')); })),
    h('div', { className: 'tablo' }, h('table', {}, h('thead', {}, h('tr', {}, gorunen.map(bas))), h('tbody', {}, t.satirlar.slice(0, 200).map((r) => h('tr', {}, gorunen.map((c) => hucre(r, c))))))),
    t.satirlar.length > 200 ? h('p', { className: 'kucuk soluk' }, C('Burada ilk 200 satır görünür, dosyada hepsi vardır.')) : null,
  ].filter(Boolean));
  Object.assign(k.querySelector('.tablo'), { scrollTop: y, scrollLeft: x });
}

// ---------------------------------------------------------------- sayfalama: önce indirerek, olmazsa sekmede gezerek
// oku(kaynak) her sayfada çağrılır; kaynak { doc, adres } ya da null (açık sekme). Satır sayısı döndürür.
async function sayfalariGez(tab, { mod, dugme, enFazla, secici, iptal, ag }, oku) {
  if (mod === 'kaydir') {
    let sabitSay = 0;
    for (let i = 0; i < enFazla * 5 && sabitSay < 3; i++) {
      const once = await sayfada(tab.id, 'olcu', secici);
      await sayfada(tab.id, 'enAlta');
      await bekle(1100, iptal);
      const s = await sayfada(tab.id, 'olcu', secici);
      sabitSay = s === once ? sabitSay + 1 : 0;
      ilerleme(C('Aşağı kaydırılıyor, {0} kutu', sayi(Number(s.split('|')[0]))));
    }
    await oku(null);
    return;
  }
  await oku(null);
  if (mod === 'tek') return;
  const gidilen = new Set([tab.url.split('#')[0]]);
  let kaynak = null;
  let sekmeyle = false;
  for (let n = 2; n <= enFazla; n++) {
    iptal.throwIfAborted();
    const s = kaynak ? S.sonraki(kaynak.doc, kaynak.adres) : dugme ? await sayfada(tab.id, 'dugmeBilgisi', dugme) : await sayfada(tab.id, 'sonraki');
    if (!s) return;
    ilerleme(C('{0}. sayfa okunuyor', n));
    if (s.href) {
      const u = s.href.split('#')[0];
      if (gidilen.has(u)) return;
      gidilen.add(u);
      if (!sekmeyle) {
        try { const b = await ag.belge(u); if (await oku(b)) { kaynak = b; continue; } } catch (x) { if (iptal.aborted) throw x; }
        sekmeyle = true; kaynak = null; // sayfa betikle doluyor; bundan sonra gerçek sekmede gez
      }
      await chrome.tabs.update(tab.id, { url: u });
      await bekle(400, iptal);
      await yuklenmeyiBekle(tab.id, 25000, iptal);
      await bekle(900, iptal);
      if (!(await oku(null))) return;
    } else {
      const once = await sayfada(tab.id, 'olcu', secici);
      if (!(await sayfada(tab.id, 'tikla', s.secici))) return;
      let yeni = once;
      for (let i = 0; i < 16 && yeni === once; i++) { await bekle(500, iptal); await yuklenmeyiBekle(tab.id, 20000, iptal); yeni = await sayfada(tab.id, 'olcu', secici); }
      if (yeni === once) return;
      await bekle(500, iptal);
      if (!(await oku(null))) return;
    }
  }
}

// ---------------------------------------------------------------- Ürünler
const KAPSAM = {
  site: ['Sitedeki bütün ürünleri, kategorileri ve sayfaları alır.', 'Taramayı başlat'],
  sayfa: ['Açık sayfadaki ürünleri bulur, her birinin sayfasına girip bilgilerini alır.', 'Ürünleri al'],
};
function kapsamCiz() {
  document.querySelectorAll('[data-kapsam]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.kapsam === ayar.kapsam)));
  [$('#kapsam-metni').textContent, $('#urun-basla').textContent] = KAPSAM[ayar.kapsam].map((x) => C(x));
  $('#sayfa-kapsami').hidden = ayar.kapsam !== 'sayfa';
}
$('#kapsam').addEventListener('click', (e) => { const k = e.target.dataset.kapsam; if (k) { ayarla({ kapsam: k }); kapsamCiz(); } });

$('#urun-basla').addEventListener('click', calistir(async (iptal) => {
  const tab = await aktif();
  const ag = agKur({ aralik: ayar.aralik, iptal });
  const tamamla = ayar.yapay && (await yapay.durum()) === 'hazir' ? yapay.tamamlayici(iptal) : null;
  const oku = urunOkuyucu({ ag, iptal, sekmeAc: ayar.sekmeAc, yapay: tamamla });
  const s = { host: hostu(tab.url), urunler: [] };
  let hatali = 0;
  try {
    if (ayar.kapsam === 'site') {
      sonuclar.urunler = s;
      await siteTara(tab.url, { basladi: (c) => { s.site = c; c.urunler = s.urunler; }, ag, iptal, oku, sinir: ayar.sinir, esZamanli: ayar.esZamanli, barkod: ayar.barkod, ilerleme, urunGeldi: () => sonucDegisti() });
      hatali = s.site.hatalar.length;
    } else {
      const bulunan = new Map();
      ilerleme(C('Ürünler aranıyor'));
      const topla = async (k) => { const r = k ? S.urunBaglantilari(k.doc, k.adres) : await sayfada(tab.id, 'urunBaglantilari'); const once = bulunan.size; for (const u of r.urunler) if (!bulunan.has(u.url)) bulunan.set(u.url, u); return bulunan.size - once; };
      const ilk = await sayfada(tab.id, 'urunBaglantilari');
      // Kartlar sonradan yükleniyorsa sayfayı kaydırıp bir kez daha bak.
      if (ilk.urunler.length < 3) { await sayfada(tab.id, 'enAlta'); await bekle(2000, iptal); }
      await sayfalariGez(tab, { mod: $('#urun-sayfa').value === 'hepsi' ? 'sonraki' : 'tek', enFazla: 200, secici: ilk.secici || 'a[href]', iptal, ag }, topla);
      let l = [...bulunan.values()];
      if (!l.length) {
        // Belki açık olan sayfa ürünün kendisidir.
        if (await sayfada(tab.id, 'urunMu')) l = [{ url: tab.url }]; else throw new Error(C('Bu sayfada ürün bulamadım. Ürünlerin listelendiği bir kategori sayfası aç.'));
      }
      l = l.slice(0, ayar.sinir);
      sonuclar.urunler = s;
      const yer = new Map(); // ürün -> listedeki sırası
      let n = 0;
      await hepsi(l, ayar.esZamanli, async (x, sira) => {
        let u;
        try { u = await oku(x.url); } catch (e) { if (iptal.aborted) throw e; hatali++; u = Object.assign(S.bosUrun(x.url), { kaynak: C('yalnız liste') }); }
        // Ürün sayfasında bulunamayanı listedeki karttan tamamla.
        if (!u.ad) u.ad = x.ad || '';
        if (u.fiyat === null && x.fiyat) u.fiyat = x.fiyat;
        if (!u.gorseller.length && x.gorsel) u.gorseller = [x.gorsel];
        yer.set(u, sira);
        s.urunler.push(u);
        s.urunler.sort((a, b) => yer.get(a) - yer.get(b));
        ilerleme(C('Ürünler okunuyor'), ++n, l.length);
        sonucDegisti();
      }, iptal);
    }
  } finally { tamamla?.kapat(); sonucDegisti(true); }
  if (!s.urunler.length) throw new Error(C('Bu sitede ürün bulamadım. Bir kategori sayfası açıp "Bu sayfadaki ürünler" ile dene.'));
  if (ayar.otoExcel) await excelIndir(s);
  tost(hatali ? C('{0} ürün alındı, {1} adres okunamadı.', sayi(s.urunler.length), sayi(hatali)) : C('{0} ürün alındı.', sayi(s.urunler.length)));
}));

// ---------------------------------------------------------------- Blog
const BLOG_KAPSAM = { site: ['Sitedeki bütün blog ve haber yazılarını metni, görselleri ve etiketleriyle alır.', 'Yazıları al'], sayfa: ['Açık sayfadaki yazıyı alır.', 'Yazıyı al'] };
function blogCiz() {
  document.querySelectorAll('[data-blog]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.blog === ayar.blogKapsam)));
  [$('#blog-metni').textContent, $('#blog-basla').textContent] = BLOG_KAPSAM[ayar.blogKapsam].map((x) => C(x));
}
$('#blog-kapsam').addEventListener('click', (e) => { const k = e.target.dataset.blog; if (k) { ayarla({ blogKapsam: k }); blogCiz(); } });
$('#blog-basla').addEventListener('click', calistir(async (iptal) => {
  const tab = await aktif();
  const s = { host: hostu(tab.url), siteAdresi: new URL(tab.url).origin, yazilar: [], hatalar: [], yontem: '', kesildi: false };
  if (ayar.blogKapsam === 'sayfa') {
    const y = await sayfada(tab.id, 'makale');
    if (!y.baslik || y.metin.length < 80) throw new Error(C('Bu sayfada bir yazı bulamadım.'));
    s.yazilar = [y];
    sonuclar.blog = s;
    sonucDegisti(true);
  } else {
    const once = sonuclar.blog;
    sonuclar.blog = s;
    let c = null;
    const aktar = () => { if (c) Object.assign(s, { yontem: c.yontem, hatalar: c.hatalar, kesildi: c.kesildi }); };
    try {
      await blogTara(tab.url, { ag: agKur({ aralik: ayar.aralik, iptal }), iptal, sinir: ayar.blogSinir, esZamanli: ayar.esZamanli, sekmeAc: ayar.sekmeAc, ilerleme, basladi: (x) => { c = x; s.yazilar = x.yazilar; }, yaziGeldi: () => { aktar(); sonucDegisti(); } });
    } finally { aktar(); if (!s.yazilar.length) sonuclar.blog = once; sonucDegisti(true); }
    if (!s.yazilar.length) throw new Error(C('Bu sitede blog yazısı bulamadım. Blogun kendi sayfasını açıp yeniden dene.'));
  }
  if (ayar.otoExcel) await excelIndir(s);
  tost(s.hatalar.length ? C('{0} yazı alındı, {1} adres okunamadı.', sayi(s.yazilar.length), sayi(s.hatalar.length)) : C('{0} yazı alındı.', sayi(s.yazilar.length)));
}));

// ---------------------------------------------------------------- Liste
let liste = { secici: null, oneriler: [], sira: 0, dugme: null };
function listeSifirla() { liste = { secici: null, oneriler: [], sira: 0, dugme: null }; $('#liste-ayar').hidden = true; }
async function vurgula(tab, secici) { await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['motor/secici.js'] }); await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [secici], func: (s) => globalThis.scraperSec.goster(s) }); }
async function listeKur(secici, { goster = true } = {}) {
  const tab = await aktif();
  const n = Number((await sayfada(tab.id, 'olcu', secici)).split('|')[0]);
  if (!n) throw new Error(C('Bu seçiciye uyan kutu yok.'));
  liste.secici = secici;
  $('#liste-secici').value = secici;
  $('#liste-adet').textContent = C('{0} kutu seçili', sayi(n));
  $('#liste-ayar').hidden = false;
  sayfaSecimi();
  if (goster) await vurgula(tab, secici);
}
async function sayfaSecimi() {
  const m = $('#liste-sayfa').value;
  $('#liste-kac-satir').hidden = m === 'tek';
  $('#dugme-satir').hidden = m !== 'sonraki';
  if (m !== 'sonraki') return;
  const s = liste.dugme || await sayfada((await aktif()).id, 'sonraki').catch(() => null);
  $('#dugme-metni').textContent = C(liste.dugme ? 'Düğmeyi sen gösterdin.' : s ? 'Sonraki sayfa düğmesi bulundu.' : 'Sonraki sayfa düğmesi bulunamadı.');
}
$('#liste-sayfa').addEventListener('change', sayfaSecimi);
const dene = (f) => async (...a) => { try { await f(...a); } catch (x) { tost(x.message); } };
$('#liste-bul').addEventListener('click', dene(async () => {
  const tab = await aktif();
  liste.oneriler = await sayfada(tab.id, 'listeler');
  liste.sira = 0;
  // Bu sitede daha önce çalışan seçici hâlâ uyuyorsa onunla başla, uymuyorsa otomatik bulunanla.
  const t = ayar.tarifler[hostu(tab.url)];
  if (t && Number((await sayfada(tab.id, 'olcu', t.secici)).split('|')[0]) > 1) { liste.dugme = t.dugme || null; $('#liste-sayfa').value = t.mod || 'tek'; await listeKur(t.secici); return; }
  if (!liste.oneriler.length) throw new Error(C('Tekrar eden bir liste bulamadım. "Sayfada seç" ile göster.'));
  await listeKur(liste.oneriler[0].secici);
}));
$('#liste-baska').addEventListener('click', dene(async () => {
  if (!liste.oneriler.length) liste.oneriler = await sayfada((await aktif()).id, 'listeler');
  if (liste.oneriler.length < 2) throw new Error(C('Başka öneri yok.'));
  do liste.sira = (liste.sira + 1) % liste.oneriler.length; while (liste.oneriler[liste.sira].secici === liste.secici);
  await listeKur(liste.oneriler[liste.sira].secici);
}));
for (const [id, yon, yok] of [['#liste-dar', 'dar', 'İçinde tekrar eden daha küçük bir kutu yok.'], ['#liste-genis', 'genis', 'Daha geniş tekrar eden bir kutu yok.']]) {
  $(id).addEventListener('click', dene(async () => { const s = await sayfada((await aktif()).id, 'seviye', liste.secici, yon); if (!s) throw new Error(C(yok)); await listeKur(s); }));
}
$('#liste-secici').addEventListener('change', dene((e) => listeKur(e.target.value.trim())));
const secmeyeBasla = (mod) => dene(async () => {
  const tab = await aktif();
  await sayfada(tab.id, 'olcu', 'body'); // motorun yüklü ve güncel olduğundan emin ol
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, files: ['motor/secici.js'] });
  await chrome.scripting.executeScript({ target: { tabId: tab.id }, args: [mod], func: (m) => globalThis.scraperSec.basla(m) });
});
$('#liste-sec').addEventListener('click', secmeyeBasla('liste'));
$('#dugme-sec').addEventListener('click', secmeyeBasla('dugme'));
chrome.runtime.onMessage.addListener((m, g) => {
  if (m?.tur !== 'secildi' || g.id !== chrome.runtime.id || !m.secici) return;
  if (m.mod === 'dugme') { liste.dugme = m.secici; sayfaSecimi(); } else dene(() => listeKur(m.secici, { goster: false }))();
});
$('#liste-al').addEventListener('click', calistir(async (iptal) => {
  const tab = await aktif();
  const mod = $('#liste-sayfa').value;
  const s = { host: hostu(tab.url), sutunlar: [], satirlar: [] };
  sonuclar.liste = s;
  const gorulen = new Set();
  try {
    await sayfalariGez(tab, { mod, dugme: liste.dugme, enFazla: Number($('#liste-kac').value) || 20, secici: liste.secici, iptal, ag: agKur({ aralik: ayar.aralik, iptal }) }, async (k) => {
      const r = k ? S.satirlar(k.doc, k.adres, liste.secici) : await sayfada(tab.id, 'satirlar', liste.secici);
      let n = 0;
      for (const c of r.sutunlar) if (!s.sutunlar.includes(c)) s.sutunlar.push(c);
      for (const x of r.satirlar) { const j = JSON.stringify(x); if (gorulen.has(j)) continue; gorulen.add(j); s.satirlar.push(x); n++; }
      sonucDegisti();
      return n;
    });
  } finally { sonucDegisti(true); }
  if (!s.satirlar.length) throw new Error(C('Satır çıkmadı. Kapsamı daraltmayı ya da genişletmeyi dene.'));
  await ayarla({ tarifler: { ...ayar.tarifler, [s.host]: { secici: liste.secici, dugme: liste.dugme, mod } } });
  tost(C('{0} satır alındı.', sayi(s.satirlar.length)));
}));

// ---------------------------------------------------------------- Toplu
const adresleri = () => [...new Set($('#toplu-adres').value.split(/\s+/).filter(Boolean).map((u) => { try { return new URL(/^https?:\/\//.test(u) ? u : `https://${u}`).href; } catch { return null; } }).filter(Boolean))];
const adresYaz = () => { const n = adresleri().length; $('#toplu-adet').textContent = n ? C('{0} adres.', sayi(n)) : ''; };
$('#toplu-adres').addEventListener('input', adresYaz);
$('#toplu-ne').addEventListener('change', () => { $('#toplu-ozel').hidden = $('#toplu-ne').value !== 'ozel'; });
$('#toplu-topla').addEventListener('click', dene(async () => {
  const tab = await aktif();
  const l = (await sayfada(tab.id, 'baglantilar')).filter((u) => hostu(u) === hostu(tab.url) && u !== tab.url.split('#')[0]);
  $('#toplu-adres').value = [...new Set([...adresleri(), ...l])].join('\n');
  adresYaz();
}));
$('#toplu-basla').addEventListener('click', calistir(async (iptal) => {
  const l = adresleri();
  const ne = $('#toplu-ne').value;
  if (!l.length) throw new Error(C('Önce en az bir adres yaz.'));
  const tarif = $('#toplu-secici').value.split('\n').map((s) => /^\s*([^=]+?)\s*=\s*(.+?)(?:\s+@([\w-]+))?\s*$/.exec(s)).filter(Boolean).map(([, ad, secici, nitelik]) => ({ ad, secici, nitelik }));
  if (ne === 'ozel' && !tarif.length) throw new Error(C('Her satıra "ad = seçici" yaz.'));
  const ag = agKur({ aralik: ayar.aralik, iptal });
  const s = ne === 'urun' ? { host: C('toplu'), urunler: [] } : ne === 'yazi' ? { host: C('toplu'), siteAdresi: new URL(l[0]).origin, yazilar: [], hatalar: [] } : { host: C('toplu'), sutunlar: [], satirlar: [] };
  sonuclar.toplu = s;
  const oku = ne === 'urun' ? urunOkuyucu({ ag, iptal, sekmeAc: ayar.sekmeAc }) : ne === 'yazi' ? yaziOkuyucu({ ag, iptal, sekmeAc: ayar.sekmeAc }) : null;
  const ISLEV = { iletisim: ['iletisim'], bilgi: ['sayfaBilgisi'], metin: ['anaMetin'], ozel: ['ozelSecici', tarif] };
  const bosMu = (r) => (ne === 'iletisim' ? !r.epostalar.length && !r.telefonlar.length && !r.sosyal.length : ne === 'metin' ? r.length < 200 : ne === 'ozel' ? Object.values(r).every((v) => !v) : ne === 'liste' ? !r.satirlar.length : !r.baslik);
  const listeOku = (u, yap) => { const t = ayar.tarifler[hostu(u)]; return yap(t?.secici); };
  let n = 0;
  let hatali = 0;
  const parcalar = [];
  try {
    await hepsi(l, ayar.esZamanli, async (u, i) => {
      let r = null;
      let hata = '';
      try {
        if (oku) { if (s.yazilar) s.yazilar.push((await oku(u)).y); else s.urunler.push(await oku(u)); return; }
        const belgede = (d, a) => { if (ne === 'liste') return listeOku(u, (x) => { const c = x && d.querySelector(x) ? x : S.listeler(d)[0]?.secici; return c ? S.satirlar(d, a, c) : { sutunlar: [], satirlar: [] }; }); const [f, ...arg] = ISLEV[ne]; return S[f](d, a, ...arg); };
        try { const b = await ag.belge(u); r = belgede(b.doc, b.adres); } catch (x) { if (iptal.aborted) throw x; hata = x.message; }
        if (ayar.sekmeAc && (!r || bosMu(r))) {
          const c = await sekmede(u, async (id) => { if (ne !== 'liste') return sayfada(id, ...ISLEV[ne]); const x = ayar.tarifler[hostu(u)]?.secici || (await sayfada(id, 'listeler'))[0]?.secici; return x ? sayfada(id, 'satirlar', x) : null; }, { iptal }).catch((x) => { if (iptal.aborted) throw x; return null; });
          if (c && !bosMu(c)) { r = c; hata = ''; }
        }
        if (!r) hatali++;
      } catch (x) { if (iptal.aborted) throw x; hatali++; hata = x.message; s.hatalar?.push({ url: u, hata }); } finally {
        if (!oku) {
          const satir = !r ? [{}] : ne === 'iletisim' ? [{ [C('E-posta')]: r.epostalar.join('\n'), [C('Telefon')]: r.telefonlar.join('\n'), ...Object.fromEntries(r.sosyal.map((q) => [q.ad, q.url])) }]
            : ne === 'bilgi' ? [{ [C('Başlık')]: r.baslik, [C('Açıklama')]: r.aciklama, [C('Ana başlık')]: r.h1, [C('Dil')]: r.dil, [C('Görsel')]: r.gorsel }] : ne === 'metin' ? [{ [C('Metin')]: r }] : ne === 'ozel' ? [r] : r.satirlar;
          parcalar[i] = satir.map((x) => ({ [C('Adres')]: u, ...x, ...(hata ? { [C('Hata')]: hata } : {}) }));
          s.satirlar = parcalar.flat().filter(Boolean);
          s.sutunlar = [...new Set(s.satirlar.flatMap(Object.keys))].sort((a, b) => (a === C('Hata')) - (b === C('Hata')));
        }
        ilerleme(C('Adresler geziliyor'), ++n, l.length);
        sonucDegisti();
      }
    }, iptal);
  } finally { sonucDegisti(true); }
  tost(hatali ? C('{0} adres okundu, {1} tanesi okunamadı.', sayi(l.length - hatali), sayi(hatali)) : C('{0} adres okundu.', sayi(l.length)));
}));

// ---------------------------------------------------------------- Bu sayfa
let sayfaNo = 0;
async function sayfaCiz() {
  const n = ++sayfaNo;
  const k = $('#sayfa-icerik');
  document.querySelectorAll('[data-alt]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.alt === ayar.alt)));
  const yaz = (...x) => { if (n === sayfaNo) k.replaceChildren(...x.flat().filter(Boolean)); };
  const kopyala = (m) => dene(async () => { await navigator.clipboard.writeText(m); tost(C('Kopyalandı.')); });
  try {
    const tab = await aktif();
    if (ayar.alt === 'gorsel') {
      const l = (await sayfada(tab.id, 'gorseller')).filter((g) => !(g.en && g.en < 40));
      if (!l.length) { yaz(h('p', { className: 'soluk' }, C('Bu sayfada görsel yok.'))); return; }
      const secili = new Set();
      const ind = h('button', { className: 'ana', disabled: true, onclick: dene(async () => {
        const host = hostu(tab.url).replace(/[^\w.-]/g, '_');
        let i = 0;
        for (const u of secili) { const ad = decodeURIComponent(new URL(u).pathname.split('/').pop() || '').replace(/[^\w.\-ğüşıöçĞÜŞİÖÇ]/g, '_').replace(/^\.+/, '').slice(-90); const adli = ad || `gorsel-${++i}`; await chrome.downloads.download({ url: u, filename: `${host}/${/\.\w{2,5}$/.test(adli) ? adli : `${adli}.jpg`}`, conflictAction: 'uniquify' }); }
        tost(C('{0} görsel "{1}" klasörüne iniyor.', sayi(secili.size), host));
      }) }, C('Seçilenleri indir'));
      const guncelle = () => { ind.disabled = !secili.size; ind.textContent = secili.size ? C('{0} görseli indir', sayi(secili.size)) : C('Seçilenleri indir'); hepsiD.textContent = C(secili.size === l.length ? 'Seçimi kaldır' : 'Hepsini seç'); };
      const hepsiD = h('button', { className: 'bag', onclick: () => { const t = secili.size !== l.length; k.querySelectorAll('.izgara input').forEach((c, i) => { c.checked = t; if (t) secili.add(l[i].url); else secili.delete(l[i].url); }); guncelle(); } });
      yaz(h('div', { className: 'dugmeler', style: 'align-items:center;gap:12px' }, ind, hepsiD, h('span', { className: 'soluk' }, C('{0} görsel', sayi(l.length)))),
        h('div', { className: 'izgara' }, l.map((g) => h('label', { title: g.alt || g.url }, h('input', { type: 'checkbox', 'aria-label': g.alt || C('Görsel'), onchange: (e) => { if (e.target.checked) secili.add(g.url); else secili.delete(g.url); guncelle(); } }), h('img', { src: g.url, loading: 'lazy', alt: '' }), h('span', {}, g.en && g.boy ? `${g.en} × ${g.boy}` : g.alt || '')))));
      guncelle();
    } else if (ayar.alt === 'iletisim') {
      const i = await sayfada(tab.id, 'iletisim');
      const l = [...i.epostalar.map((x) => [C('E-posta'), x, `mailto:${x}`]), ...i.telefonlar.map((x) => [C('Telefon'), x, `tel:${x.replace(/[^\d+]/g, '')}`]), ...i.sosyal.map((x) => [x.ad, x.url.replace(/^https?:\/\/(www\.)?/, ''), x.url])];
      yaz(l.length ? [h('div', { className: 'dugmeler' }, h('button', { className: 'd', onclick: kopyala(l.map((x) => `${x[0]}\t${/^http/.test(x[2]) ? x[2] : x[1]}`).join('\n')) }, C('Hepsini kopyala'))), l.map(([a, m, u]) => h('div', { className: 'satir' }, h('span', {}, a), h('a', { href: u, target: '_blank', rel: 'noreferrer' }, m)))] : h('p', { className: 'soluk' }, C('Bu sayfada iletişim bilgisi yok. İletişim ya da hakkımızda sayfasını aç.')));
    } else {
      const m = await sayfada(tab.id, 'anaMetin');
      yaz(m ? [h('div', { className: 'dugmeler' }, h('button', { className: 'd', onclick: kopyala(m) }, C('Kopyala')), h('button', { className: 'd', onclick: dene(() => indir(new Blob([m], { type: 'text/plain;charset=utf-8' }), `${hostu(tab.url).replace(/[^\w.-]/g, '_')}-${C('metin')}.txt`)) }, C('Metin dosyası'))), h('pre', {}, m)] : h('p', { className: 'soluk' }, C('Bu sayfada metin yok.')));
    }
  } catch (x) { yaz(h('p', { className: 'uyari' }, x.message)); }
}
$('#sayfa-alt').addEventListener('click', (e) => { const a = e.target.dataset.alt; if (a) { ayarla({ alt: a }); sayfaCiz(); } });

// ---------------------------------------------------------------- sekmeler
function sekmeAc(ad) {
  ayarla({ sekme: ad });
  document.querySelectorAll('[data-sekme]').forEach((b) => b.setAttribute('aria-selected', String(b.dataset.sekme === ad)));
  for (const k of ['urunler', 'blog', 'liste', 'toplu', 'sayfa']) $(`#b-${k}`).hidden = k !== ad;
  document.querySelectorAll('[data-yalniz]').forEach((e) => { e.hidden = !e.dataset.yalniz.split(' ').includes(ad); });
  sonucCiz();
  if (ad === 'sayfa') sayfaCiz();
}
$('#sekmeler').addEventListener('click', (e) => { const s = e.target.dataset.sekme; if (s) sekmeAc(s); });
// ---------------------------------------------------------------- dil: data-c içeriği, data-c-* niteliği çevirir
function dilUygula() {
  document.documentElement.lang = D.dil;
  for (const e of document.querySelectorAll('[data-c]')) { e.dataset.c ||= e.textContent.trim(); e.textContent = C(e.dataset.c); }
  for (const a of ['placeholder', 'aria-label']) for (const e of document.querySelectorAll(`[data-c-${a}]`)) { const k = `data-c-${a}`; if (!e.getAttribute(k)) e.setAttribute(k, e.getAttribute(a)); e.setAttribute(a, C(e.getAttribute(k))); }
  document.querySelectorAll('[data-dil]').forEach((b) => b.setAttribute('aria-pressed', String(b.dataset.dil === D.dil)));
  kapsamCiz(); blogCiz(); adresYaz(); yapayDurumu(); sonucCiz();
  if (liste.secici) listeKur(liste.secici, { goster: false }).catch(() => {});
  if (ayar.sekme === 'sayfa') sayfaCiz();
}
$('#diller').append(...Object.entries(D.DILLER).map(([k, [ad]]) => h('button', { 'data-dil': k, title: ad, lang: k, onclick: () => { if (is) return; D.dil = k; ayarla({ dil: k }); dilUygula(); } }, k.toUpperCase())));
await siteYaz();
sekmeAc(ayar.sekme);
dilUygula();
document.documentElement.dataset.hazir = '1';
