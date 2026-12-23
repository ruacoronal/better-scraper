const { chromium } = require('playwright'); const fs = require('fs'); const path = require('path'); const os = require('os');
const E = process.env.EKLENTI_KLASORU || path.join(__dirname, '..');
const UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/159.0.0.0 Safari/537.36';
exports.ac = async (ad = 'better-scraper') => {
  const p = path.join(os.tmpdir(), 'wc', ad); fs.rmSync(p, { recursive: true, force: true });
  const b = await chromium.launchPersistentContext(p, { headless: true, channel: 'chromium', userAgent: UA, locale: 'tr-TR', viewport: { width: 1280, height: 900 }, acceptDownloads: true, args: [`--disable-extensions-except=${E}`, `--load-extension=${E}`] });
  // Taklit mağazaların görselleri: adrese göre renkli kare
  await b.route(/^https?:\/\/cdn\.example\.com\//, (r) => { const u = r.request().url(); const n = [...u].reduce((t, c) => (t * 31 + c.charCodeAt(0)) % 360, 7); return r.fulfill({ contentType: 'image/svg+xml', body: `<svg xmlns="http://www.w3.org/2000/svg" width="300" height="300"><rect width="300" height="300" fill="hsl(${n} 45% 72%)"/><circle cx="150" cy="150" r="80" fill="hsl(${n} 45% 45%)"/></svg>` }); });
  const e = await b.newPage(); let id;
  for (let i = 0; i < 20 && !id; i++) { await e.goto('chrome://extensions'); id = await e.evaluate(async () => (await new Promise((r) => chrome.developerPrivate.getExtensionsInfo({}, r))).find((x) => x.name.startsWith('Better Scraper'))?.id); if (!id) await e.waitForTimeout(300); }
  await e.close();
  b.kimlik = id;
  // Panel, hedef sekmeye bağlı ayrı sekme olarak açılır (yan panel headless'ta açılamaz).
  b.panel = async (sayfa, dil = 'tr') => {
    const y = await b.newPage(); await y.setViewportSize({ width: 400, height: 860 });
    await y.goto(`chrome-extension://${id}/panel/panel.html`); await y.waitForSelector('html[data-hazir]');
    const u = sayfa.url(); await y.evaluate(async (d) => { const { ayar } = await chrome.storage.local.get('ayar'); await chrome.storage.local.set({ ayar: { ...ayar, dil: d } }); }, dil);
    await y.goto(`chrome-extension://${id}/panel/panel.html`); await y.waitForSelector('html[data-hazir]');
    const sekme = await y.evaluate(async (u) => (await chrome.tabs.query({})).find((t) => t.url === u)?.id, u);
    await y.goto(`chrome-extension://${id}/panel/panel.html?sekme=${sekme}`); await y.waitForSelector('html[data-hazir]');
    y.sekmeId = sekme; return y;
  };
  return b;
};
