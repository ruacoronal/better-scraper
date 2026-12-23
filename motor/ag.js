// Sayfa indirme: nazik hız, 429/503'te bekleme, gerekirse gerçek sekmede açma.
const S = globalThis.scraper;
const D = globalThis.scraperDil;
const C = D.c;
export const bekle = (ms, iptal) => new Promise((r, x) => {
  if (iptal?.aborted) { x(iptal.reason); return; }
  const z = setTimeout(r, ms);
  iptal?.addEventListener('abort', () => { clearTimeout(z); x(iptal.reason); }, { once: true });
});

export class AgHatasi extends Error {
  constructor(durum, url) { super(durum ? C('Site {0} döndürdü', durum) : C('Siteye ulaşılamadı')); this.durum = durum; this.url = url; }
}

// aralik: aynı siteye iki istek arasındaki en az süre (ms). 429 gelirse kendiliğinden büyür.
export function agKur({ aralik = 250, iptal, getir = (...a) => fetch(...a) } = {}) {
  let sira = Promise.resolve();
  let ara = aralik;
  const yer = () => { const p = sira.then(() => bekle(ara, iptal)); sira = p.catch(() => {}); return p; };

  async function iste(url, { deneme = 4, ...secenek } = {}) {
    for (let i = 0; ; i++) {
      iptal?.throwIfAborted();
      await yer();
      let r = null;
      try {
        r = await getir(url, { credentials: 'include', ...secenek, signal: AbortSignal.any([AbortSignal.timeout(30000), ...(iptal ? [iptal] : [])]) });
      } catch (h) { if (iptal?.aborted) throw iptal.reason; if (i >= deneme - 1) throw new AgHatasi(0, url); }
      if (r?.ok) return r;
      if (r && ![408, 429, 500, 502, 503, 504].includes(r.status)) throw new AgHatasi(r.status, url);
      if (i >= deneme - 1) throw new AgHatasi(r?.status || 0, url);
      if (r?.status === 429) ara = Math.min(5000, Math.max(ara * 2, 1000));
      const sonra = Number(r?.headers.get('retry-after'));
      await bekle(sonra > 0 ? Math.min(sonra, 60) * 1000 : 1000 * 2 ** i, iptal);
    }
  }
  async function belge(url) {
    const r = await iste(url, { headers: { Accept: 'text/html,application/xhtml+xml' } });
    const tur = r.headers.get('content-type') || '';
    if (tur && !/html|xml|text\/plain/.test(tur)) throw new Error(C('Bu adres bir web sayfası değil'));
    const ham = await r.arrayBuffer();
    // Eski Türkçe siteler windows-1254 kullanabiliyor; başlık yoksa meta etiketine bak.
    const kod = /charset=["']?([\w-]+)/i.exec(tur)?.[1] || /<meta[^>]+charset=["']?([\w-]+)/i.exec(new TextDecoder('latin1').decode(ham.slice(0, 3000)))?.[1] || 'utf-8';
    let html;
    try { html = new TextDecoder(kod).decode(ham); } catch { html = new TextDecoder().decode(ham); }
    return { doc: new DOMParser().parseFromString(html, 'text/html'), adres: r.url || url };
  }
  const json = async (url) => {
    const r = await iste(url, { headers: { Accept: 'application/json' } });
    if (/html/.test(r.headers.get('content-type') || '')) throw new AgHatasi(404, url);
    return { veri: await r.json(), basliklar: r.headers };
  };
  return { iste, belge, json, iptal };
}

// Listeyi en çok n iş aynı anda olacak biçimde gezer; tek tek hatalar işi durdurmaz.
export async function hepsi(liste, n, is, iptal) {
  let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, liste.length) }, async () => { while (i < liste.length) { iptal?.throwIfAborted(); const k = i++; await is(liste[k], k); } }));
}

// ---- Sekmede çalıştırma ----
export async function sayfada(sekme, ad, ...arg) {
  const hedef = { tabId: sekme };
  const surumBak = () => chrome.scripting.executeScript({ target: hedef, func: () => globalThis.scraper?.surum });
  let r;
  try { r = await surumBak(); } catch { throw new Error(C('Chrome bu sayfada eklentilere izin vermiyor. Normal bir web sayfası aç.')); }
  if (r[0].result !== S.surum) await chrome.scripting.executeScript({ target: hedef, files: ['motor/dil.js', 'motor/cikar.js'] });
  // İşlev adıyla çağrılır; belge ve adres her zaman sayfanın kendisidir.
  const [c] = await chrome.scripting.executeScript({
    target: hedef, args: [ad, arg, D.dil],
    func: (ad, arg, dil) => { try { globalThis.scraperDil.dil = dil; return { sonuc: globalThis.scraper[ad](document, location.href, ...arg) }; } catch (h) { return { hata: h.message }; } },
  });
  if (c.result?.hata) throw new Error(c.result.hata);
  return c.result?.sonuc;
}
export async function yuklenmeyiBekle(sekme, sure = 25000, iptal) {
  const son = Date.now() + sure;
  while (Date.now() < son) {
    const t = await chrome.tabs.get(sekme);
    if (t.status === 'complete') return;
    await bekle(200, iptal);
  }
}
// Arka planda, odağı almadan sekme açar; iş bitince kapatır.
export async function sekmede(url, is, { iptal, bekleme = 1200 } = {}) {
  const t = await chrome.tabs.create({ url, active: false });
  try {
    await bekle(300, iptal);
    await yuklenmeyiBekle(t.id, 25000, iptal);
    await bekle(bekleme, iptal);
    return await is(t.id);
  } finally { await chrome.tabs.remove(t.id).catch(() => {}); }
}
