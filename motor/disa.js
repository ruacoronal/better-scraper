// Dışa aktarma: Excel (kütüphanesiz .xlsx), CSV, JSON, Shopify ve WooCommerce içe aktarma dosyaları.

const D = globalThis.scraperDil;
const C = D.c;
// Sütun ve sayfa adlarını seçili dile çevirir.
const dilde = (t) => ({ ...t, ad: C(t.ad || ''), sutunlar: t.sutunlar.map((k) => C(k)), satirlar: t.satirlar.map((r) => Object.fromEntries(Object.entries(r).map(([k, v]) => [C(k), v]))) });

// ---------------------------------------------------------------- ZIP
const TABLO = Uint32Array.from({ length: 256 }, (_, n) => { let c = n; for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1; return c >>> 0; });
const crc = (b) => { let c = 0xffffffff; for (const x of b) c = TABLO[(c ^ x) & 255] ^ (c >>> 8); return (c ^ 0xffffffff) >>> 0; };
const sikistir = async (b) => new Uint8Array(await new Response(new Blob([b]).stream().pipeThrough(new CompressionStream('deflate-raw'))).arrayBuffer());
export async function zip(dosyalar) {
  const parca = []; const dizin = []; let yer = 0;
  for (const [ad, icerik] of dosyalar) {
    const n = new TextEncoder().encode(ad);
    const ham = typeof icerik === 'string' ? new TextEncoder().encode(icerik) : icerik;
    const s = await sikistir(ham);
    const ortak = new DataView(new ArrayBuffer(26));
    [[0, 20, 2], [2, 0x0800, 2], [4, 8, 2], [6, 0, 2], [8, 0x5c21, 2], [10, crc(ham), 4], [14, s.length, 4], [18, ham.length, 4], [22, n.length, 2], [24, 0, 2]].forEach(([o, v, b]) => (b === 2 ? ortak.setUint16(o, v, true) : ortak.setUint32(o, v, true)));
    const o = new Uint8Array(ortak.buffer);
    parca.push(Uint8Array.of(0x50, 0x4b, 3, 4), o, n, s);
    const kuyruk = new DataView(new ArrayBuffer(14));
    kuyruk.setUint32(10, yer, true);
    dizin.push(Uint8Array.of(0x50, 0x4b, 1, 2, 20, 0), o, new Uint8Array(kuyruk.buffer), n);
    yer += 30 + n.length + s.length;
  }
  const boy = dizin.reduce((t, x) => t + x.length, 0);
  const son = new DataView(new ArrayBuffer(22));
  son.setUint32(0, 0x06054b50, true); son.setUint16(8, dosyalar.length, true); son.setUint16(10, dosyalar.length, true); son.setUint32(12, boy, true); son.setUint32(16, yer, true);
  return new Blob([...parca, ...dizin, new Uint8Array(son.buffer)]);
}

// ---------------------------------------------------------------- Excel
const xml = (s) => String(s).replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ufffe\uffff]/g, '').replace(/[\ud800-\udbff](?![\udc00-\udfff])|(?<![\ud800-\udbff])[\udc00-\udfff]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const harf = (i) => { let s = ''; for (i += 1; i; i = Math.floor((i - 1) / 26)) s = String.fromCharCode(65 + ((i - 1) % 26)) + s; return s; };
// Excel bir hücreye en çok 32.767 karakter alır; uzun metin yan sütunlarda sürer.
const HUCRE = 32000;
function bol(s) {
  const sutunlar = [];
  const uzun = new Map();
  for (const k of s.sutunlar) {
    const n = Math.ceil(s.satirlar.reduce((m, r) => Math.max(m, typeof r[k] === 'string' ? r[k].length : 0), 0) / HUCRE);
    sutunlar.push(k);
    if (n > 1) { uzun.set(k, n); for (let i = 2; i <= n; i++) sutunlar.push(`${k} (${i})`); }
  }
  if (!uzun.size) return s;
  return { ...s, sutunlar, satirlar: s.satirlar.map((r) => { const y = { ...r }; for (const [k, n] of uzun) for (let i = 0; i < n; i++) y[i ? `${k} (${i + 1})` : k] = String(r[k] ?? '').slice(i * HUCRE, (i + 1) * HUCRE); return y; }) };
}
// sayfalar: [{ ad, sutunlar: [..], satirlar: [{sütun: değer}] }]. Yalnız gerçek sayı türü sayı yazılır; barkod metin kalır.
export async function xlsx(sayfalar) {
  sayfalar = sayfalar.length ? sayfalar.map(bol) : [dilde({ ad: 'Boş', sutunlar: ['Bilgi'], satirlar: [] })];
  const adlar = [];
  for (const s of sayfalar) { const t = s.ad.replace(/[\\/?*[\]:]/g, ' ').slice(0, 31); let a = t; for (let i = 2; adlar.includes(a); i++) a = `${t.slice(0, 27)} ${i}`; adlar.push(a); }
  const hucre = (r, i, v, stil = '') => {
    if (v === null || v === undefined || v === '') return '';
    if (typeof v === 'number' && Number.isFinite(v)) return `<c r="${harf(i)}${r}"${stil}><v>${v}</v></c>`;
    if (typeof v === 'boolean') v = v ? C('Evet') : C('Hayır');
    return `<c r="${harf(i)}${r}" t="inlineStr"${stil}><is><t xml:space="preserve">${xml(String(v))}</t></is></c>`;
  };
  const sayfa = (s) => {
    const gen = s.sutunlar.map((k) => Math.min(60, Math.max(9, k.length + 3, ...s.satirlar.slice(0, 60).map((r) => String(r[k] ?? '').split('\n')[0].length + 2))));
    const satir = [`<row r="1">${s.sutunlar.map((k, i) => hucre(1, i, k, ' s="1"')).join('')}</row>`];
    s.satirlar.forEach((r, n) => satir.push(`<row r="${n + 2}">${s.sutunlar.map((k, i) => hucre(n + 2, i, r[k])).join('')}</row>`));
    return `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetViews><sheetView workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${gen.map((g, i) => `<col min="${i + 1}" max="${i + 1}" width="${g}" customWidth="1"/>`).join('')}</cols><sheetData>${satir.join('')}</sheetData>${s.satirlar.length ? `<autoFilter ref="A1:${harf(s.sutunlar.length - 1)}${s.satirlar.length + 1}"/>` : ''}</worksheet>`;
  };
  const R = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'; const P = 'http://schemas.openxmlformats.org/package/2006'; const C = 'application/vnd.openxmlformats-officedocument.spreadsheetml';
  const b = await zip([
    ['[Content_Types].xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="${P}/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="${C}.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="${C}.styles+xml"/>${sayfalar.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="${C}.worksheet+xml"/>`).join('')}</Types>`],
    ['_rels/.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${P}/relationships"><Relationship Id="rId1" Type="${R}/officeDocument" Target="xl/workbook.xml"/></Relationships>`],
    ['xl/workbook.xml', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="${R}"><sheets>${adlar.map((a, i) => `<sheet name="${xml(a)}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`],
    ['xl/_rels/workbook.xml.rels', `<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="${P}/relationships">${sayfalar.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${R}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sayfalar.length + 1}" Type="${R}/styles" Target="styles.xml"/></Relationships>`],
    ['xl/styles.xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><styleSheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><fonts count="2"><font><sz val="11"/><name val="Calibri"/></font><font><b/><sz val="11"/><name val="Calibri"/></font></fonts><fills count="2"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill></fills><borders count="1"><border/></borders><cellStyleXfs count="1"><xf/></cellStyleXfs><cellXfs count="2"><xf/><xf fontId="1" applyFont="1"/></cellXfs></styleSheet>'],
    ...sayfalar.map((s, i) => [`xl/worksheets/sheet${i + 1}.xml`, sayfa(s)]),
  ]);
  return new Blob([b], { type: `${C}.sheet` });
}

// ---------------------------------------------------------------- CSV
const csvYaz = (sutunlar, satirlar, ayrac, satirSonu, cevir = (v) => v) => [sutunlar, ...satirlar.map((r) => sutunlar.map((k) => r[k]))]
  .map((r) => r.map((v) => { const s = String(cevir(v ?? '')); return s.includes(ayrac) || /["\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }).join(ayrac)).join(satirSonu) + satirSonu;
// Excel'in açılışta doğru ayırması için Türkçede noktalı virgül ve ondalık virgül, İngilizcede virgül ve nokta. Siteden gelen "=..." hücresi formül olarak çalışmasın.
export const csv = (t) => new Blob(['\ufeff', csvYaz(t.sutunlar, t.satirlar, D.dil === 'tr' ? ';' : ',', '\r\n', (v) => (typeof v === 'number' ? (D.dil === 'tr' ? String(v).replace('.', ',') : String(v)) : typeof v === 'boolean' ? C(v ? 'Evet' : 'Hayır') : /^[=@\t\r]|^[+-](?![\d\s(])/.test(v) ? `'${v}` : v))], { type: 'text/csv;charset=utf-8' });
export const json = (x) => new Blob([JSON.stringify(x, null, 2)], { type: 'application/json' });
export const sekmeli = (t) => [t.sutunlar, ...t.satirlar.map((r) => t.sutunlar.map((k) => r[k] ?? ''))].map((r) => r.map((v) => String(v).replace(/[\t\r\n]+/g, ' ')).join('\t')).join('\n');

// ---------------------------------------------------------------- ürün tabloları
const evet = (v) => (v === null || v === undefined ? '' : C(v ? 'Var' : 'Yok'));
export function urunTablosu(l) {
  const satirlar = l.map((u) => ({
    Ad: u.ad, Marka: u.marka, SKU: u.sku, Barkod: String(u.barkod || ''), Fiyat: u.fiyat, 'Eski fiyat': u.eskiFiyat, 'Para birimi': u.paraBirimi, Stok: evet(u.stok),
    Kategori: (u.kategori || []).join(' > '), 'Tüm kategoriler': (u.tumKategoriler || []).join('\n'), Varyant: u.varyantlar.length || '', Görsel: u.gorseller[0] || '', 'Tüm görseller': u.gorseller.join('\n'), Açıklama: u.aciklama, 'Açıklama HTML': u.aciklamaHtml,
    Özellikler: Object.entries(u.ozellikler || {}).map(([k, v]) => `${k}: ${v}`).join('\n'), Etiketler: (u.etiketler || []).join(', '), Puan: u.puan, Yorum: u.yorum, Bağlantı: u.url, Kaynak: u.kaynak,
  }));
  const hepsi = ['Görsel', 'Ad', 'Marka', 'SKU', 'Barkod', 'Fiyat', 'Eski fiyat', 'Para birimi', 'Stok', 'Kategori', 'Tüm kategoriler', 'Varyant', 'Açıklama', 'Açıklama HTML', 'Özellikler', 'Etiketler', 'Puan', 'Yorum', 'Tüm görseller', 'Bağlantı', 'Kaynak'];
  return dilde({ sutunlar: hepsi.filter((k) => satirlar.some((r) => r[k] !== '' && r[k] !== null && r[k] !== undefined)), satirlar });
}
export function urunSayfalari(l) {
  const secenek = [...new Set(l.flatMap((u) => u.varyantlar.flatMap((v) => Object.keys(v.secenek))))];
  const v = l.flatMap((u) => u.varyantlar.map((x) => ({ Ürün: u.ad, ...x.secenek, SKU: x.sku, Barkod: String(x.barkod || ''), Fiyat: x.fiyat ?? u.fiyat, 'Eski fiyat': x.eskiFiyat, Stok: evet(x.stok), Görsel: x.gorsel, Bağlantı: u.url })));
  const g = l.flatMap((u) => u.gorseller.map((x, i) => ({ Ürün: u.ad, SKU: u.sku, Sıra: i + 1, Görsel: x })));
  return [{ ...urunTablosu(l), ad: C('Ürünler') }, ...(v.length ? [dilde({ ad: 'Varyantlar', sutunlar: ['Ürün', ...secenek, 'SKU', 'Barkod', 'Fiyat', 'Eski fiyat', 'Stok', 'Görsel', 'Bağlantı'], satirlar: v })] : []), dilde({ ad: 'Görseller', sutunlar: ['Ürün', 'SKU', 'Sıra', 'Görsel'], satirlar: g })];
}
export function siteSayfalari(c) {
  const sayfa = (ad, l, harita) => (l.length ? [dilde({ ad, sutunlar: Object.values(harita), satirlar: l.map((x) => Object.fromEntries(Object.entries(harita).map(([k, b]) => [b, x[k]]))) })] : []);
  const yazi = { baslik: 'Başlık', tarih: 'Tarih', url: 'Bağlantı', metin: 'Metin' };
  const ilet = [...c.iletisim.epostalar.map((d) => ({ tur: C('E-posta'), d })), ...c.iletisim.telefonlar.map((d) => ({ tur: C('Telefon'), d })), ...c.iletisim.sosyal.map((s) => ({ tur: s.ad, d: s.url }))];
  return [
    ...(c.urunler.length ? urunSayfalari(c.urunler) : []),
    ...sayfa('Kategoriler', c.kategoriler, { ad: 'Ad', ust: 'Üst kategori', adet: 'Ürün sayısı', aciklama: 'Açıklama', url: 'Bağlantı' }),
    ...sayfa('Sayfalar', c.sayfalar, yazi), ...(c.blog.length ? [{ ...blogTablosu(c.blog), ad: 'Blog' }] : []), ...sayfa('İletişim', ilet, { tur: 'Tür', d: 'Değer' }),
    ...sayfa('Tüm adresler', [...c.adresler].map(([url, tur]) => ({ url, tur: C(tur) })), { tur: 'Tür', url: 'Adres' }),
    ...sayfa('Okunamayanlar', c.hatalar, { url: 'Adres', hata: 'Neden' }),
    dilde({ ad: 'Özet', sutunlar: ['Bilgi', 'Değer'], satirlar: [['Site', c.site], ['Yöntem', C(c.yontem)], ['Ürün', c.urunler.length], ['Varyant', c.urunler.reduce((t, u) => t + u.varyantlar.length, 0)], ['Kategori', c.kategoriler.length], ['Blog yazısı', c.blog.length], ...(c.koleksiyon ? [['Ürünleri eşleştirilen koleksiyon', `${c.koleksiyon.okunan} / ${c.koleksiyon.toplam}`]] : []), ['Okunamayan', c.hatalar.length], ['Sınıra takıldı', C(c.kesildi ? 'Evet, daha fazlası olabilir' : 'Hayır')], ['Süre (sn)', Math.round((c.sure || 0) / 1000)], ['Tarih', new Date(c.basladi).toLocaleString(D.yerel())]].map(([a, b]) => ({ Bilgi: C(a), Değer: b })) }),
  ];
}

// ---------------------------------------------------------------- blog
export function blogTablosu(l) {
  const satirlar = l.map((y) => ({
    'Kapak görseli': y.kapak, Başlık: y.baslik, Tarih: y.tarih, Güncelleme: y.guncelleme, Yazar: y.yazar, Kategoriler: (y.kategoriler || []).join(', '), Etiketler: (y.etiketler || []).join(', '), Özet: y.ozet, Kelime: y.kelime, Metin: y.metin, 'Metin HTML': y.html, Görseller: (y.gorseller || []).join('\n'), Bağlantı: y.url, Kaynak: y.kaynak,
  }));
  return dilde({ sutunlar: Object.keys(satirlar[0] || { Başlık: '' }), satirlar });
}
export const blogSayfalari = (c) => [{ ...blogTablosu(c.yazilar), ad: C('Yazılar') },
  ...(c.hatalar?.length ? [dilde({ ad: 'Okunamayanlar', sutunlar: ['Adres', 'Neden'], satirlar: c.hatalar.map((h) => ({ Adres: h.url, Neden: h.hata })) })] : [])];

// Temizlenmiş HTML'yi Markdown'a çevirir.
export function markdown(html) {
  const govde = new DOMParser().parseFromString(html, 'text/html').body;
  const kac = (s) => s.replace(/([\\`*_[\]])/g, '\\$1').replace(/^(\s*)([#>+-]|\d+\.)(?=\s)/, '$1\\$2');
  const ic = (n) => [...n.childNodes].map(yaz).join('');
  const sar = (i, n) => { const t = ic(n); return t.trim() ? t.replace(/^(\s*)([\s\S]*?)(\s*)$/, `$1${i}$2${i}$3`) : t; };
  function yaz(n) {
    if (n.nodeType === 3) return kac(n.nodeValue.replace(/\s+/g, ' '));
    if (n.nodeType !== 1) return '';
    const t = n.tagName;
    if (/^H[1-6]$/.test(t)) return `\n\n${'#'.repeat(+t[1])} ${ic(n).trim()}\n\n`;
    if (t === 'BR') return '  \n';
    if (t === 'HR') return '\n\n---\n\n';
    if (t === 'B' || t === 'STRONG') return sar('**', n);
    if (t === 'I' || t === 'EM') return sar('*', n);
    if (t === 'PRE') return `\n\n\`\`\`\n${n.textContent.replace(/\n$/, '')}\n\`\`\`\n\n`;
    if (t === 'CODE') return `\`${n.textContent}\``;
    if (t === 'IMG') return `![${(n.getAttribute('alt') || '').replace(/[[\]]/g, '')}](${n.getAttribute('src').replace(/[ ()]/g, encodeURIComponent)})`;
    if (t === 'A') { const i = ic(n).trim(); return i ? `[${i}](${n.getAttribute('href').replace(/[ ()]/g, encodeURIComponent)})` : ''; }
    if (t === 'UL' || t === 'OL') { let s = 0; return `\n\n${[...n.children].filter((x) => x.tagName === 'LI').map((x) => { const bas = t === 'OL' ? `${++s}. ` : '- '; return bas + ic(x).trim().replace(/\n{2,}/g, '\n').replace(/\n/g, `\n${' '.repeat(bas.length)}`); }).join('\n')}\n\n`; }
    if (t === 'BLOCKQUOTE') return `\n\n${ic(n).trim().split('\n').map((s) => `> ${s}`).join('\n')}\n\n`;
    if (t === 'TABLE') { const r = [...n.querySelectorAll('tr')].map((x) => [...x.children].map((h) => ic(h).trim().replace(/\s*\n\s*/g, ' ').replace(/\|/g, '\\|'))); if (!r.length) return ''; const g = Math.max(...r.map((x) => x.length)); const sr = (x) => `| ${Array.from({ length: g }, (_, i) => x[i] || '').join(' | ')} |`; return `\n\n${[sr(r[0]), `|${' --- |'.repeat(g)}`, ...r.slice(1).map(sr)].join('\n')}\n\n`; }
    if (/^(P|DIV|SECTION|FIGURE|FIGCAPTION)$/.test(t)) return `\n\n${ic(n).trim()}\n\n`;
    return ic(n);
  }
  return ic(govde).replace(/[ \t]+\n/g, (m) => (m === '  \n' ? m : '\n')).replace(/\n{3,}/g, '\n\n').trim();
}
// Her yazı bir .md dosyası; üst bilgi Hugo, Jekyll, Astro gibi araçların okuduğu YAML biçiminde.
export async function markdownZip(l) {
  const ad = new Set();
  const j = (v) => JSON.stringify(v);
  return zip(l.map((y) => {
    const kok = [y.tarih, kisaAd(y.baslik).slice(0, 70)].filter(Boolean).join('-');
    let a = kok; for (let i = 2; ad.has(a); i++) a = `${kok}-${i}`; ad.add(a);
    const ust = [`title: ${j(y.baslik)}`, y.tarih && `date: ${y.tarih}`, y.guncelleme && `lastmod: ${y.guncelleme}`, y.yazar && `author: ${j(y.yazar)}`, y.ozet && `description: ${j(y.ozet)}`, y.kategoriler.length && `categories: ${j(y.kategoriler)}`, y.etiketler.length && `tags: ${j(y.etiketler)}`, y.kapak && `image: ${j(y.kapak)}`, `source: ${j(y.url)}`].filter(Boolean);
    return [`${a}.md`, `---\n${ust.join('\n')}\n---\n\n${markdown(y.html) || y.metin}\n`];
  }));
}
// WordPress'in Araçlar > İçe aktar > WordPress ekranının okuduğu WXR dosyası. Yazılar taslak gelir, kapak görseli öne çıkan görsel olur.
export function wordpressXml(l, site) {
  const cd = (s) => `<![CDATA[${String(s ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').replace(/\]\]>/g, ']]]]><![CDATA[>')}]]>`;
  const yazar = new Map();
  const kim = (a) => { if (!yazar.has(a)) yazar.set(a, a ? kisaAd(a).slice(0, 50) : 'better-scraper'); return yazar.get(a); };
  const terim = (a, l2) => l2.map((t) => `<category domain="${a}" nicename="${xml(kisaAd(t))}">${cd(t)}</category>`).join('');
  let no = 1;
  const kalem = l.map((y) => {
    const id = no++;
    const t = `${y.tarih || new Date().toLocaleDateString('sv')} 09:00:00`;
    const ortak = (i, baslik, tur, durum) => `<title>${cd(baslik)}</title><dc:creator>${cd(kim(y.yazar))}</dc:creator><wp:post_id>${i}</wp:post_id><wp:post_date>${t}</wp:post_date><wp:post_name>${cd(kisaAd(y.baslik))}</wp:post_name><wp:status>${durum}</wp:status><wp:post_type>${tur}</wp:post_type>`;
    const k = y.kapak ? no++ : 0;
    return `<item>${ortak(id, y.baslik, 'post', 'draft')}<link>${xml(y.url)}</link><content:encoded>${cd(y.html)}</content:encoded><excerpt:encoded>${cd(y.ozet)}</excerpt:encoded>${terim('category', y.kategoriler)}${terim('post_tag', y.etiketler)}${k ? `<wp:postmeta><wp:meta_key>_thumbnail_id</wp:meta_key><wp:meta_value>${k}</wp:meta_value></wp:postmeta>` : ''}</item>`
      + (k ? `<item>${ortak(k, y.baslik, 'attachment', 'inherit')}<wp:post_parent>${id}</wp:post_parent><wp:attachment_url>${xml(y.kapak)}</wp:attachment_url></item>` : '');
  });
  const kisiler = [...yazar].map(([a, k]) => `<wp:author><wp:author_login>${cd(k)}</wp:author_login><wp:author_display_name>${cd(a || k)}</wp:author_display_name></wp:author>`).join('');
  return new Blob([`<?xml version="1.0" encoding="UTF-8"?>\n<rss version="2.0" xmlns:excerpt="http://wordpress.org/export/1.2/excerpt/" xmlns:content="http://purl.org/rss/1.0/modules/content/" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:wp="http://wordpress.org/export/1.2/"><channel><title>${xml(site)}</title><link>${xml(site)}</link><wp:wxr_version>1.2</wp:wxr_version><wp:base_site_url>${xml(site)}</wp:base_site_url><wp:base_blog_url>${xml(site)}</wp:base_blog_url>${kisiler}${kalem.join('\n')}</channel></rss>`], { type: 'application/xml' });
}

// ---------------------------------------------------------------- Shopify ve WooCommerce
const HARF = { ı: 'i', ğ: 'g', ü: 'u', ş: 's', ö: 'o', ç: 'c' };
export const kisaAd = (s) => String(s).toLocaleLowerCase('tr').replace(/[ığüşöç]/g, (h) => HARF[h]).normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-+|-+$/g, '').slice(0, 100) || 'urun';
const para = (n) => (n === null || n === undefined ? '' : Number(n).toFixed(2));
// En çok üç seçenek desteklenir; fazlası üçüncüde birleştirilir.
function secenekler(u) {
  const adlar = [...new Set(u.varyantlar.flatMap((v) => Object.keys(v.secenek)))];
  const bas = adlar.length > 3 ? adlar.slice(0, 2) : adlar;
  const kalan = adlar.length > 3 ? adlar.slice(2) : [];
  const deger = (v, i) => (i < bas.length ? v.secenek[bas[i]] || '-' : kalan.map((k) => v.secenek[k]).filter(Boolean).join(' / ') || '-');
  return { adlar: kalan.length ? [...bas, kalan.join(' / ')] : bas, deger };
}
// Sütun adları help.shopify.com ürün CSV belgesinden (Aralık 2026). Ürünler taslak gelir.
export function shopifyCsv(l) {
  const S = ['Title', 'URL handle', 'Description', 'Vendor', 'Type', 'Tags', 'Collection', 'Published on online store', 'Status', 'SKU', 'Barcode', 'Option1 name', 'Option1 value', 'Option2 name', 'Option2 value', 'Option3 name', 'Option3 value', 'Price', 'Compare-at price', 'Charge tax', 'Inventory tracker', 'Continue selling when out of stock', 'Weight value (grams)', 'Requires shipping', 'Fulfillment service', 'Product image URL', 'Image position', 'Image alt text', 'Variant image URL', 'Gift card'];
  const satir = [];
  const kullanilan = new Set();
  for (const u of l) {
    let h = kisaAd(u.ad); for (let i = 2; kullanilan.has(h); i++) h = `${kisaAd(u.ad)}-${i}`; kullanilan.add(h);
    const { adlar, deger } = secenekler(u);
    const varyant = u.varyantlar.length && adlar.length ? u.varyantlar : [{ sku: u.sku, barkod: u.barkod, fiyat: u.fiyat, eskiFiyat: u.eskiFiyat, stok: u.stok, gram: u.gram, gorsel: '', secenek: {} }];
    const gorsel = [...new Set([...u.gorseller, ...varyant.map((v) => v.gorsel)].filter(Boolean))].slice(0, 250);
    for (let i = 0; i < Math.max(varyant.length, gorsel.length); i++) {
      const v = varyant[i];
      const r = { 'URL handle': h };
      if (!i) Object.assign(r, { Title: u.ad, Description: u.aciklamaHtml || u.aciklama, Vendor: u.marka, Type: u.tip ?? u.kategori?.at(-1) ?? '', Tags: (u.etiketler || []).map((t) => t.replace(/,/g, ' ')).join(', '), Collection: (u.tip === undefined ? u.kategori : u.tumKategoriler)?.[0] || '', 'Published on online store': 'false', Status: 'draft', 'Gift card': 'false' });
      if (v) {
        Object.assign(r, { SKU: v.sku, Barcode: v.barkod, Price: para(v.fiyat ?? u.fiyat), 'Compare-at price': para(v.eskiFiyat ?? (v.fiyat === null ? u.eskiFiyat : null)), 'Charge tax': 'true', 'Continue selling when out of stock': 'deny', 'Weight value (grams)': v.gram || '', 'Requires shipping': 'true', 'Fulfillment service': 'manual', 'Variant image URL': v.gorsel || '' });
        if (adlar.length) adlar.forEach((a, k) => { r[`Option${k + 1} name`] = i ? '' : a; r[`Option${k + 1} value`] = deger(v, k); }); else Object.assign(r, { 'Option1 name': 'Title', 'Option1 value': 'Default Title' });
      }
      if (gorsel[i]) Object.assign(r, { 'Product image URL': gorsel[i], 'Image position': i + 1, 'Image alt text': i ? '' : u.ad.slice(0, 500) });
      satir.push(r);
    }
  }
  return new Blob([csvYaz(S, satir, ',', '\n')], { type: 'text/csv;charset=utf-8' });
}
export function wooCsv(l) {
  const n = Math.max(1, ...l.map((u) => new Set(u.varyantlar.flatMap((v) => Object.keys(v.secenek))).size));
  const S = ['Type', 'SKU', 'GTIN, UPC, EAN, or ISBN', 'Name', 'Published', 'Is featured?', 'Visibility in catalog', 'Short description', 'Description', 'Tax status', 'In stock?', 'Weight (g)', 'Sale price', 'Regular price', 'Categories', 'Tags', 'Images', 'Parent', 'Position', ...Array.from({ length: n }, (_, i) => [`Attribute ${i + 1} name`, `Attribute ${i + 1} value(s)`, `Attribute ${i + 1} visible`, `Attribute ${i + 1} global`]).flat()];
  const kac = (s) => String(s).replace(/,/g, '\\,'); // WooCommerce değer içindeki virgülü böyle okur
  const fiyat = (x, u) => { const f = x.fiyat ?? u.fiyat; const e = x.eskiFiyat ?? (x.fiyat === null || x.fiyat === undefined ? u.eskiFiyat : null); return e ? { 'Regular price': para(e), 'Sale price': para(f) } : { 'Regular price': para(f), 'Sale price': '' }; };
  const stok = (s) => (s === false ? 0 : 1);
  const satir = []; const skular = new Set();
  const tekSku = (s) => { let a = s; for (let i = 2; skular.has(a); i++) a = `${s}-${i}`; skular.add(a); return a; };
  for (const u of l) {
    const adlar = [...new Set(u.varyantlar.flatMap((v) => Object.keys(v.secenek)))];
    const degisken = u.varyantlar.length > 0 && adlar.length > 0;
    // Varyantlar ana ürüne SKU ile bağlanır; ana ürünün SKU'su ilk varyantınkiyle aynıysa yenisi üretilir.
    const ana = tekSku(!u.sku || (degisken && u.varyantlar.some((v) => v.sku === u.sku)) ? kisaAd(u.ad).slice(0, 40) : u.sku);
    satir.push({
      Type: degisken ? 'variable' : 'simple', SKU: ana, 'GTIN, UPC, EAN, or ISBN': degisken ? '' : u.barkod, Name: u.ad, Published: -1, 'Is featured?': 0, 'Visibility in catalog': 'visible', 'Short description': u.kisaAciklama || '', Description: u.aciklamaHtml || u.aciklama,
      'Tax status': 'taxable', 'In stock?': stok(u.stok), 'Weight (g)': u.gram || '', ...(degisken ? {} : fiyat(u, u)), Categories: (u.tumKategoriler?.length ? u.tumKategoriler : [(u.kategori || []).map((k) => k.replace(/>/g, '-')).join(' > ')]).map(kac).join(', '), Tags: (u.etiketler || []).map(kac).join(', '), Images: u.gorseller.map((g) => g.replace(/,/g, '%2C')).join(', '), Position: 0,
      ...Object.fromEntries(adlar.flatMap((a, i) => [[`Attribute ${i + 1} name`, a], [`Attribute ${i + 1} value(s)`, [...new Set(u.varyantlar.map((v) => v.secenek[a]).filter(Boolean))].map(kac).join(', ')], [`Attribute ${i + 1} visible`, 1], [`Attribute ${i + 1} global`, 0]])),
    });
    if (degisken) u.varyantlar.forEach((v, s) => satir.push({
      Type: 'variation', SKU: v.sku ? tekSku(v.sku) : '', 'GTIN, UPC, EAN, or ISBN': v.barkod, Name: u.ad, Published: 1, 'Is featured?': 0, 'Visibility in catalog': 'visible', 'Tax status': 'taxable', 'In stock?': stok(v.stok), 'Weight (g)': v.gram || '', ...fiyat(v, u), Images: (v.gorsel || '').replace(/,/g, '%2C'), Parent: ana, Position: s + 1,
      ...Object.fromEntries(adlar.flatMap((a, i) => (v.secenek[a] ? [[`Attribute ${i + 1} name`, a], [`Attribute ${i + 1} value(s)`, kac(v.secenek[a])], [`Attribute ${i + 1} global`, 0]] : []))),
    }));
  }
  return new Blob([csvYaz(S, satir, ',', '\n')], { type: 'text/csv;charset=utf-8' });
}
