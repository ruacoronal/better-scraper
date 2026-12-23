// Üç taklit mağaza: Shopify, WooCommerce ve sıradan bir site. Yalnız 127.0.0.1.
const http = require('http');
const say = {};
const sun = (f) => new Promise((r) => { const s = http.createServer((q, c) => { const u = new URL(q.url, 'http://x'); const y = f(u, q); if (!y) { c.writeHead(404, { 'content-type': 'text/html' }); c.end('<h1>yok</h1>'); return; } const [t, g, k = 200, b = {}] = y; c.writeHead(k, { 'content-type': t, ...b }); c.end(g); }); s.listen(0, '127.0.0.1', () => r({ url: `http://127.0.0.1:${s.address().port}`, kapat: () => s.close() })); });
const J = (x, b) => ['application/json; charset=utf-8', JSON.stringify(x), 200, b]; const H = (x, b = '') => ['text/html; charset=utf-8', `<!doctype html><html lang="tr"><head><title>${b}</title></head><body>${x}</body></html>`];
const G = 'https://cdn.example.com/';
const PNG = Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNk+M9QDwADhgGAWjR9awAAAABJRU5ErkJggg==', 'base64');

exports.shopify = () => sun((u) => {
  const v = (id, ek) => Object.fromEntries(Object.entries({ id }).concat(Object.entries(ek)));
  const L = Array.from({ length: 12 }, (_, i) => ({ id: i + 1, title: i === 1 ? 'Kahve, "Özel" Harman' : `Tişört ${i + 1}`, handle: `urun-${i + 1}`, vendor: 'Örnek Marka', product_type: 'Giyim', tags: ['yeni', 'yaz'], cok: i !== 1 }));
  const urun = (x, js) => { const p = (n) => (js ? n : (n / 100).toFixed(2)); const vs = x.cok ? [['S', 'Mavi', 19990, 24990, '8690000000011'], ['M', 'Mavi', 19990, null, '8690000000028'], ['L', 'Kırmızı', 21990, null, '8690000000035']].map(([a, b, f, e, k], i) => v(x.id * 10 + i, { title: `${a} / ${b}`, option1: a, option2: b, sku: `T${x.id}-${a}`, price: p(f), compare_at_price: e && p(e), available: i !== 2, [js ? 'weight' : 'grams']: 250, ...(js ? { barcode: k } : {}), featured_image: i === 2 ? { src: `${G}k-${x.id}.jpg` } : null })) : [v(x.id * 10, { title: 'Default Title', option1: 'Default Title', sku: 'KHV', price: p(129950), compare_at_price: null, available: true, [js ? 'weight' : 'grams']: 1000, ...(js ? { barcode: '0012345678905' } : {}) })]; return { id: x.id, title: x.title, handle: x.handle, vendor: x.vendor, [js ? 'type' : 'product_type']: x.product_type, tags: x.tags, [js ? 'description' : 'body_html']: '<p>Yumuşak <b>pamuk</b>.</p><script>alert(1)</script><p onclick="x()">İkinci, paragraf</p>', images: js ? [`//cdn.example.com/a-${x.id}.jpg`, `//cdn.example.com/b-${x.id}.jpg`] : [{ src: `${G}a-${x.id}.jpg` }, { src: `${G}b-${x.id}.jpg` }], options: x.cok ? (js ? [{ name: 'Beden' }, { name: 'Renk' }] : [{ name: 'Beden' }, { name: 'Renk' }]) : [{ name: 'Title' }], variants: vs }; };
  const p = u.pathname; const s = Number(u.searchParams.get('page') || 1);
  if (p === '/products.json') return J({ products: s === 1 ? L.map((x) => urun(x)) : [] });
  if (p === '/cart.js') return J({ token: 'a', item_count: 0, currency: 'TRY' });
  if (p === '/collections.json') return J({ collections: s === 1 ? [{ id: 1, handle: 'yaz', title: 'Yaz Koleksiyonu', products_count: 5, description: '<p>Sıcak günler</p>' }] : [] });
  if (p === '/collections/yaz/products.json') return J({ products: s === 1 ? L.slice(0, 5).map((x) => urun(x)) : [] });
  const m = /^\/products\/(urun-\d+)\.js$/.exec(p);
  if (m) { if (m[1] === 'urun-7' && !say.yedi) { say.yedi = 1; return ['text/plain', 'yavaş', 429, { 'retry-after': '1' }]; } return J(urun(L.find((x) => x.handle === m[1]), true)); }
  if (p === '/sitemap.xml') return ['application/xml', `<?xml version="1.0"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>http://${'HOST'}/pages/iletisim</loc></url></urlset>`.replace('HOST', `127.0.0.1:${say.sp}`)];
  if (p === '/pages/iletisim') return H('<main><h1>İletişim</h1><p>Bize yazın: destek@magaza.com.tr, 0212 555 44 33</p></main>', 'İletişim');
  if (p === '/') return H('<h1>Mağaza</h1><a href="https://instagram.com/ornekmagaza">ig</a>', 'Mağaza');
  return null;
}).then((x) => { say.sp = new URL(x.url).port; return x; });

exports.woo = () => sun((u) => {
  const p = u.pathname; const f = (n, r = n) => ({ price: String(n), regular_price: String(r), sale_price: String(n), currency_code: 'TRY', currency_minor_unit: 2 }); const kok = `http://127.0.0.1:${say.wp}`;
  const L = [
    { id: 1, name: 'Deri &#8211; Çanta', type: 'variable', permalink: `${kok}/urun/canta/`, sku: 'CNT', prices: f(100000), is_in_stock: true, short_description: '<p>Kısa</p>', description: '<p>Uzun açıklama</p>', images: [{ src: `${G}c1.jpg` }, { src: `${G}c2.jpg` }], categories: [{ id: 6, name: 'Çanta' }], tags: [{ name: 'deri' }], attributes: [{ name: 'Renk', has_variations: true, terms: [{ name: 'Kırmızı', slug: 'kirmizi' }, { name: 'Siyah, mat', slug: 'siyah-mat' }] }, { name: 'Malzeme', has_variations: false, terms: [{ name: 'Deri', slug: 'deri' }] }], variations: [{ id: 11, attributes: [{ name: 'Renk', value: 'kirmizi' }] }, { id: 12, attributes: [{ name: 'Renk', value: 'siyah-mat' }] }] },
    { id: 2, name: 'Kemer', type: 'simple', permalink: `${kok}/urun/kemer/`, sku: '', prices: f(25000, 30000), is_in_stock: false, description: '', short_description: '<p>Kemer</p>', images: [], categories: [{ id: 5, name: 'Aksesuar' }], tags: [], attributes: [], variations: [], global_unique_id: '8691111111111' }];
  const b = { 'x-wp-totalpages': '1' };
  if (p === '/wp-json/wc/store/v1/products/categories') return J([{ id: 5, name: 'Aksesuar', parent: 0, count: 2, permalink: `${kok}/kategori/aksesuar/` }, { id: 6, name: 'Çanta', parent: 5, count: 1, permalink: `${kok}/kategori/canta/` }], b);
  if (p === '/wp-json/wc/store/v1/products') return u.searchParams.get('type') === 'variation' ? J([{ id: 11, parent: 1, name: 'Deri', sku: 'CNT-K', prices: f(100000), is_in_stock: true, images: [{ src: `${G}ck.jpg` }] }, { id: 12, parent: 1, sku: 'CNT-S', prices: f(110000, 130000), is_in_stock: false, images: [] }], b) : J(L, b);
  if (p === '/wp-json/wp/v2/pages') return J([{ link: `${kok}/hakkimizda/`, title: { rendered: 'Hakkımızda' }, content: { rendered: '<p>Biz kimiz</p>' }, date: '2026-01-02T00:00:00' }], b);
  if (p === '/wp-json/wp/v2/posts') return J([], b);
  if (p === '/') return H('<h1>Woo</h1>');
  return null;
}).then((x) => { say.wp = new URL(x.url).port; return x; });

// Sıradan site: windows-1254, JSON-LD'siz, sayfalamalı kategori, betikle dolan bir ürün, "daha fazla" düğmesi, sonsuz kaydırma
exports.sade = () => sun((u, q) => {
  const p = u.pathname; const kart = (i) => `<div class="urun-kart"><a href="/urun/lamba-${i}"><img src="/g/${i}.png" alt="Lamba ${i}"></a><h3><a href="/urun/lamba-${i}">Lamba ${i}</a></h3><span class="fiyat">1.${String(200 + i)},50 TL</span><button>Sepete ekle</button></div>`;
  const ust = '<header><nav><ul class="menu"><li><a href="/">Ana sayfa</a></li><li><a href="/kategori/lamba">Lambalar</a></li><li><a href="/iletisim">İletişim</a></li><li><a href="/gizli/x">Gizli</a></li></ul></nav></header>';
  const latin = (s) => { const m = { ş: 0xfe, Ş: 0xde, ı: 0xfd, İ: 0xdd, ğ: 0xf0, Ğ: 0xd0 }; return Buffer.from([...s].map((c) => m[c] ?? c.charCodeAt(0))); };
  if (/^\/g\//.test(p)) return ['image/svg+xml', '<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="#e8c46a"/></svg>'];
  if (p === '/robots.txt') return ['text/plain', 'User-agent: *\nDisallow: /gizli/\n'];
  if (p.startsWith('/gizli')) { say.gizli = (say.gizli || 0) + 1; return H('gizli'); }
  if (p === '/') return H(`${ust}<h1>Işık Evi</h1><p>Hoş geldiniz</p>`, 'Işık Evi');
  if (p === '/kategori/lamba') { const s = Number(u.searchParams.get('sayfa') || 1); return H(`${ust}<h1>Lambalar</h1><div class="urunler">${Array.from({ length: 5 }, (_, i) => kart((s - 1) * 5 + i + 1)).join('')}</div><div class="sayfalama">${s < 3 ? `<a href="/kategori/lamba?sayfa=${s + 1}">Sonraki</a>` : ''}</div>`, 'Lambalar'); }
  const m = /^\/urun\/lamba-(\d+)$/.exec(p);
  if (m) {
    const i = m[1]; const govde = `<div class="detay"><div class="galeri"><img src="/g/${i}.png"><img src="/g/${i}-b.png"></div><h1>Lamba ${i}</h1><span class="fiyat">1.${200 + Number(i)},50 TL</span><del class="eski-fiyat">1.900,00 TL</del><label for="r">Renk</label><select id="r" name="renk"><option value="">Seçiniz</option><option value="1">Sarı</option><option value="2">Beyaz (tükendi)</option></select><table><tr><td>Marka</td><td>Işıklı</td></tr><tr><td>Barkod</td><td>86900000001${String(i).padStart(2, '0')}</td></tr><tr><td>Stok kodu</td><td>LMB-${i}</td></tr></table><div class="aciklama"><p>Şık ve ışıltılı bir masa lambası, üç kademeli ışık ayarı vardır.</p></div></div>`;
    if (i === '3') return H(`<div id="kok"></div><script>setTimeout(()=>{document.getElementById('kok').innerHTML=${JSON.stringify(govde).replace(/<\//g, '<\\/')}},500)</script>`, 'Yükleniyor');
    return ['text/html; charset=windows-1254', latin(`<html><head><title>Lamba</title></head><body>${ust}${govde}</body></html>`)];
  }
  if (p === '/iletisim') return H(`${ust}<main><h1>İletişim</h1><p>Telefon: 0532 111 22 33</p><a href="mailto:bilgi@isikevi.com">yaz</a><a class="__cf_email__" data-cfemail="${(() => { const k = 0x42; return [k, ...Buffer.from('gizli@isikevi.com').map((b) => b ^ k)].map((b) => b.toString(16).padStart(2, '0')).join(''); })()}">[korumalı]</a></main>`, 'İletişim');
  if (p === '/daha') return H(`<h1>Haberler</h1><div id="l">${Array.from({ length: 4 }, (_, i) => `<article class="haber"><h2><a href="/h/${i}">Haber ${i}</a></h2><p>Metin ${i} burada uzunca duruyor</p></article>`).join('')}</div><button id="d">Daha fazla göster</button><script>let n=4;d.onclick=()=>setTimeout(()=>{for(let k=0;k<4;k++,n++)l.insertAdjacentHTML('beforeend','<article class="haber"><h2><a href="/h/'+n+'">Haber '+n+'</a></h2><p>Metin '+n+' burada uzunca duruyor</p></article>');if(n>=12)d.remove()},300)</script>`, 'Haberler');
  if (p === '/kaydir') return H(`<h1>Akış</h1><div id="l" class="akis"></div><script>let n=0;function e(){for(let k=0;k<10&&n<30;k++,n++)l.insertAdjacentHTML('beforeend','<div class="kutu" style="height:200px"><h3>Başlık '+n+'</h3><p>Açıklama metni '+n+'</p></div>')}e();onscroll=()=>{if(innerHeight+scrollY>=document.documentElement.scrollHeight-50)setTimeout(e,200)}</script>`, 'Akış');
  if (p === '/tablo') return H('<h1>T</h1><table><thead><tr><th>Şehir</th><th>Nüfus</th></tr></thead><tbody><tr><td><a href="/a">Ankara</a></td><td>5</td></tr><tr><td>İzmir</td><td>4</td></tr><tr><td>Bursa</td><td>3</td></tr></tbody></table>', 'T');
  return null;
});
// Blog siteleri: WordPress, RSS'li Almanca blog, Türkçe sayfalı liste
const P = (n) => Array.from({ length: 4 }, (_, i) => `<p>${n} paragraf ${i + 1}: bu yazı, okuyucuya konuyu ayrıntısıyla anlatan uzunca bir metin parçasıdır.</p>`).join('');
exports.wordpress = () => sun((u) => {
  const kok = `http://127.0.0.1:${say.bp}`; const p = u.pathname; const s = Number(u.searchParams.get('page') || 1); const kac = Number(u.searchParams.get('per_page') || 10);
  if (p === '/') return ['text/html', `<html><head><link rel="https://api.w.org/" href="${kok}/wp-json/"></head><body><h1>WP</h1></body></html>`];
  if (p === '/wp-json/wp/v2/posts') { const l = Array.from({ length: 60 }, (_, i) => i).slice((s - 1) * kac, s * kac); return J(l.map((i) => ({ link: `${kok}/yazi-${i}/`, date: `2026-${String(12 - Math.floor(i / 5)).padStart(2, '0')}-10T10:00:00`, modified: '2026-12-11T10:00:00', title: { rendered: `Yazı &#8211; ${i}` }, excerpt: { rendered: '<p>Özet</p>' }, content: { rendered: i === 1 ? `<p>${'Uzun metin. '.repeat(6000)}</p>` : `<h2>Ara başlık</h2>${P('WP')}<ul><li>Bir</li><li>İki</li></ul><img src="${G}w${i}.jpg" alt="Şekil"><script>alert(1)</script>` }, _embedded: { author: [{ name: 'Ayşe Yazar' }], 'wp:featuredmedia': [{ source_url: `${G}kapak${i}.jpg` }], 'wp:term': [[{ taxonomy: 'category', name: 'Rehber' }], [{ taxonomy: 'post_tag', name: 'ipucu' }]] } })), { 'x-wp-total': '60', 'x-wp-totalpages': String(Math.ceil(60 / kac)) }); }
  return null;
}).then((x) => { say.bp = new URL(x.url).port; return x; });
exports.almanca = () => sun((u) => {
  const p = u.pathname; const s = Number(u.searchParams.get('seite') || 1); const kok = `http://127.0.0.1:${say.ap}`;
  const kart = (i) => `<div class="teaser"><h2><a href="/artikelseite/beitrag-nummer-${i}?utm_source=x">Beitrag ${i}</a></h2><time datetime="2026-03-${10 + i}">${10 + i}. März 2026</time><p>Kurzer Anriss zum Beitrag</p></div>`;
  if (p === '/') return H('<nav><a href="/blog">Blog</a><a href="/ueber-uns">Über uns</a></nav><h1>Laden</h1><p>Willkommen</p>');
  if (p === '/blog') return ['text/html; charset=utf-8', `<html lang="de"><head><title>Blog</title><link rel="alternate" type="application/rss+xml" href="/feed.xml"></head><body><h1>Blog</h1>${Array.from({ length: 4 }, (_, i) => kart((s - 1) * 4 + i + 1)).join('')}${s < 3 ? `<a class="x" href="/blog?seite=${s + 1}">NÄCHSTE SEITE</a>` : ''}</body></html>`];
  if (p === '/feed.xml') return ['application/rss+xml', `<?xml version="1.0"?><rss version="2.0" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/"><channel><item><title>Beitrag 1</title><link>${kok}/artikelseite/beitrag-nummer-1</link><pubDate>Wed, 11 Mar 2026 08:00:00 GMT</pubDate><dc:creator>Jörg Müller</dc:creator><category>Neues</category><content:encoded><![CDATA[<p>${'Der volle Text aus dem Feed. '.repeat(80)}</p>]]></content:encoded></item></channel></rss>`];
  const m = /^\/artikelseite\/beitrag-nummer-(\d+)$/.exec(p);
  if (m) return ['text/html; charset=utf-8', `<html lang="de"><head><title>B</title><meta property="og:type" content="article"><meta property="og:image" content="/k${m[1]}.jpg"><script type="application/ld+json">{"@type":"BlogPosting","headline":"Beitrag ${m[1]}","datePublished":"2026-03-${10 + Number(m[1])}T08:00:00+01:00","author":{"@type":"Person","name":"Jörg Müller"},"keywords":"licht, lampe"}</script></head><body><nav><a href="/blog">Blog</a></nav><h1>Beitrag ${m[1]}</h1><div class="inhalt">${P('DE')}<pre><code>a  =  1</code></pre><div class="share-box">Teilen</div></div><div class="related"><h3><a href="/artikelseite/beitrag-nummer-2">Beitrag 2</a></h3></div></body></html>`];
  if (p === '/ueber-uns') return H('<h1>Über uns</h1>' + P('x'));
  return null;
}).then((x) => { say.ap = new URL(x.url).port; return x; });
exports.say = say;
