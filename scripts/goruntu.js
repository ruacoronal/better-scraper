// README görüntülerini taklit mağazalardan üretir: node scripts/goruntu.js
const path = require('path'); const { ac } = require('../test/yardim'); const M = require('../test/magazalar');
(async () => {
  const b = await ac('goruntu'); const shop = await M.shopify(); const wp = await M.wordpress(); const sade = await M.sade();
  for (const dil of ['tr', 'en']) for (const [ad, u, yap] of [
    ['products', `${shop.url}/`, async (p) => { await p.click('[data-sekme=urunler]'); await p.click('#urun-basla'); }],
    ['blog', `${wp.url}/`, async (p) => { await p.click('[data-sekme=blog]'); await p.click('#blog-basla'); }],
    ['list', `${sade.url}/kategori/lamba`, async (p) => { await p.click('[data-sekme=liste]'); await p.click('#liste-bul'); await p.waitForSelector('#liste-ayar:not([hidden])'); await p.selectOption('#liste-sayfa', 'sonraki'); await p.click('#liste-al'); }]]) {
    const s = await b.newPage(); await s.goto(u); const p = await b.panel(s, dil); await p.setViewportSize({ width: 400, height: 760 });
    await p.evaluate(() => { chrome.downloads.download = async () => 1; }); await yap(p); await p.waitForFunction(() => document.querySelector('#durum').hidden && !document.querySelector('#sonuc').hidden, null, { timeout: 60000 });
    await p.evaluate(() => { document.querySelector('#tost').hidden = true; document.activeElement?.blur(); for (const e of document.querySelectorAll('.site, .sonuc-ust .soluk')) e.textContent = 'example.com'; for (const e of document.querySelectorAll('td div')) e.textContent = e.textContent.replace(/http:\/\/127\.0\.0\.1:\d+/, 'https://example.com'); }); await p.mouse.move(0, 0); await p.waitForTimeout(700);
    await p.screenshot({ path: path.join(__dirname, '..', 'docs', `${ad}-${dil}.png`) }); await p.close(); await s.close();
  }
  await b.close(); for (const m of [shop, wp, sade]) m.kapat(); console.log('ok');
})();
