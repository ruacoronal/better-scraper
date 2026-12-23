// Logoyu üretir: simge elle çizildi, yazı Anybody yazı tipinin en kalın kesiminden çizgiye çevrilir.
const fontkit = require('fontkit'); const path = require('path');
// Çapraz bir bıçak izinin ikiye ayırdığı B harfi (24 x 24)
const B = 'M2 1.5H14.2A5.6 5.6 0 0 1 18.3 10.9A6 6 0 0 1 15.6 22.5H2Z';
const simge = (ust, alt, on = 'b') => `<defs><clipPath id="${on}1"><path d="M0-1H26V6.9L0 18.7Z"/></clipPath><clipPath id="${on}2"><path d="M0 21.5L26 9.7V25H0Z"/></clipPath></defs><path d="${B}" fill="${ust}" clip-path="url(#${on}1)"/><path d="${B}" fill="${alt}" clip-path="url(#${on}2)"/>`;
const yazi = (metin, boy, en = 118) => {
  const dosya = path.join(path.dirname(require.resolve('@fontsource-variable/anybody/package.json')), 'files', 'anybody-latin-wdth-normal.woff2');
  const f = fontkit.openSync(dosya).getVariation({ wght: 900, wdth: en }); const r = f.layout(metin); const o = boy / f.unitsPerEm; let x = 0; let d = '';
  r.glyphs.forEach((g, i) => { d += g.path.scale(o, -o).translate(x, 0).toSVG(); x += r.positions[i].xAdvance * o * (g.codePoints[0] === 32 ? 0.6 : 1) - boy * 0.012; });
  return { d: d.replace(/-?\d+\.\d+/g, (n) => String(Math.round(n * 100) / 100)), en: Math.ceil(x), buyuk: f.capHeight * o };
};
// Yan yana logo: yükseklik 24, yazı simgenin ortasına hizalı
const logo = (murekkep, ust, alt, on) => { const y = yazi('Better Scraper', 22); const en = 28 + y.en; return { en, svg: `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${en} 24" role="img" aria-label="Better Scraper">${simge(ust, alt, on)}<path transform="translate(28 ${(12 + y.buyuk / 2).toFixed(2)})" d="${y.d}" fill="${murekkep}"/></svg>` }; };
module.exports = { simge, logo };
