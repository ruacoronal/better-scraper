// npm run assets: ikonları (lucide), simgeleri ve yazı tiplerini paketlerden üretir. Üretilen dosyalar depoda durur.
const fs = require('fs'); const path = require('path');
const kok = path.join(__dirname, '..');
const paket = (p) => { const d = path.dirname(require.resolve(`${p}/package.json`)); return (...a) => path.join(d, ...a); };
const lucide = paket('lucide-static'); const archivo = paket('@fontsource-variable/archivo'); const mono = paket('@fontsource-variable/geist-mono'); const anybody = paket('@fontsource-variable/anybody'); const { simge, logo } = require('./logo');
const ic = {};
for (const [ad, d] of Object.entries({ kapat: 'x', isaret: 'mouse-pointer-click' })) ic[ad] = fs.readFileSync(lucide('icons', `${d}.svg`), 'utf8').replace(/<!--[\s\S]*?-->/g, '').match(/<svg[^>]*>([\s\S]*)<\/svg>/)[1].replace(/\s*\n\s*/g, '').trim();
fs.writeFileSync(path.join(kok, 'panel', 'ikonlar.js'), `// Üretilmiş dosya (scripts/uret.js). Kaynak: lucide-static, ISC lisansı.\nglobalThis.scraperIkon = ${JSON.stringify(ic, null, 1)};\n// Logo (scripts/logo.js). Renkler panel.css'ten gelir.\nglobalThis.scraperLogo = ${JSON.stringify(logo('currentColor', 'var(--mavi)', 'var(--yesil)', 'l').svg)};\n`);
fs.writeFileSync(path.join(kok, 'docs', 'logo.svg'), logo('#0b2545', '#1257d1', '#0a7a45', 'a').svg); fs.writeFileSync(path.join(kok, 'docs', 'logo-dark.svg'), logo('#ffffff', '#5b9bff', '#2fcf7f', 'd').svg);
const y = (k, h) => fs.copyFileSync(k, path.join(kok, 'yazitipi', h));
y(archivo('files', 'archivo-latin-wdth-normal.woff2'), 'archivo-latin.woff2'); y(archivo('files', 'archivo-latin-ext-wdth-normal.woff2'), 'archivo-latin-ext.woff2'); y(archivo('LICENSE'), 'Archivo-LICENSE.txt');
y(anybody('files', 'anybody-latin-wdth-normal.woff2'), 'anybody-latin.woff2'); y(anybody('files', 'anybody-latin-ext-wdth-normal.woff2'), 'anybody-latin-ext.woff2'); y(anybody('LICENSE'), 'Anybody-LICENSE.txt');
y(mono('files', 'geist-mono-latin-wght-normal.woff2'), 'geist-mono-latin.woff2'); y(mono('LICENSE'), 'GeistMono-LICENSE.txt');
(async () => {
  const t = await require('playwright').chromium.launch({ headless: true, channel: 'chromium' }); const s = await t.newPage();
  for (const b of [16, 48, 128]) {
    await s.setViewportSize({ width: b, height: b });
    await s.setContent(`<style>*{margin:0}body{background:transparent}svg{display:block}</style><svg width="${b}" height="${b}" viewBox="${b === 16 ? '1 1 22 22' : '0 0 24 24'}">${simge('#1c66e8', '#0d9455')}</svg>`);
    await s.screenshot({ path: path.join(kok, 'simgeler', `${b}.png`), omitBackground: true });
  }
  await t.close(); console.log('ok');
})();
