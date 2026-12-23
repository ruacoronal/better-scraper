// Gerçek model yok; taklit model hem doğru hem uydurma değer döndürür, uydurma alınmamalı.
const { ac } = require('./yardim');
(async () => { const b = await ac('yapay'); const p = await b.newPage(); await p.goto(`chrome-extension://${b.kimlik}/panel/panel.html`); await p.waitForSelector('html[data-hazir]');
const r = await p.evaluate(async () => {
  const o = { clone: async () => o, destroy() {}, prompt: async () => JSON.stringify({ name: 'Yün Kazak', brand: 'Uydurma AŞ', category: 'Kazak', price: '1.299,90 TL', old_price: '9.999 TL', currency: 'TL', sku: '', barcode: '123', in_stock: 'yes', summary: 'Yün kazak.', options: [{ name: 'Beden', values: ['S', 'M', 'XXL'] }], specs: [{ name: 'Kumaş', value: '%100 yün' }] }) };
  globalThis.LanguageModel = { availability: async () => 'available', create: async () => o };
  scraperDil.dil = 'tr'; const y = await import('../motor/yapay.js'); const u = Object.assign(scraper.bosUrun('https://a.com/x'), { ad: 'Dolu Ad', kaynak: 'sayfa' });
  return { d: await y.durum(), u: await y.tamamlayici()(u, 'Yün Kazak 1.299,90 TL Beden S M L Kategori Kazak Kumaş %100 yün Sepete ekle hemen kargo') }; });
const u = r.u; const t = { hazir: r.d === 'hazir', doluAlanKorundu: u.ad === 'Dolu Ad', fiyat: u.fiyat === 1299.9 && u.paraBirimi === 'TRY', uydurmaMarkaYok: u.marka === '', uydurmaEskiFiyatYok: u.eskiFiyat === null, barkodYok: u.barkod === '', varyant: u.varyantlar.map((v) => v.secenek.Beden).join() === 'S,M', ozellik: u.ozellikler['Kumaş'] === '%100 yün', kaynak: u.kaynak === 'sayfa + yapay zekâ' };
for (const [k, v] of Object.entries(t)) console.log(v ? '  ok  ' : '  KÖTÜ', k); await b.close(); if (Object.values(t).some((v) => !v)) process.exit(1); })();
