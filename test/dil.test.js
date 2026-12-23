// Arayüzde geçen her metnin İngilizcesi var mı, sözlükte boşta kalan anahtar var mı?
const fs = require('fs'); const path = require('path');
const kok = path.join(__dirname, '..');
require(path.join(kok, 'motor', 'dil.js'));
const { SOZLUK } = globalThis.scraperDil;
const dosyalar = ['motor', 'panel'].flatMap((d) => fs.readdirSync(path.join(kok, d)).filter((f) => /\.(js|html)$/.test(f) && !['dil.js', 'ikonlar.js'].includes(f)).map((f) => path.join(kok, d, f)));
const metinler = dosyalar.map((f) => fs.readFileSync(f, 'utf8'));
const kod = metinler.join('\n');
const gerek = new Set();
for (const m of kod.matchAll(/\bC\('((?:[^'\\]|\\.)+)'/g)) gerek.add(m[1].replace(/\\'/g, "'"));
for (const m of kod.matchAll(/data-c(?:>| [^>]*>)([^<]+)</g)) if (m[1].trim()) gerek.add(m[1].trim());
let kotu = 0;
for (const [dil, s] of Object.entries(SOZLUK)) {
  const eksik = [...gerek].filter((k) => !(k in s));
  const bosta = Object.keys(s).filter((k) => !kod.includes(k) && !kod.includes(k.replace(/\n/g, '&#10;')));
  const yer = Object.entries(s).filter(([k, v]) => (k.match(/\{\d\}/g) || []).sort().join() !== (v.match(/\{\d\}/g) || []).sort().join()).map(([k]) => k);
  for (const [ad, l] of [['eksik çeviri', eksik], ['kullanılmayan anahtar', bosta], ['yer tutucusu uyuşmayan', yer]]) { console.log(l.length ? '  KÖTÜ' : '  ok  ', `${dil}: ${ad}`, l.length ? l : ''); if (l.length) kotu++; }
}
globalThis.scraperDil.dil = 'en'; const cogul = [1, 2, 0].map((n) => globalThis.scraperDil.c('{0} yazı alındı.', n)).join(' ');
if (cogul !== 'Got 1 post. Got 2 posts. Got 0 posts.') { kotu++; console.log('  KÖTÜ tekil/çoğul', cogul); } else console.log('  ok   tekil/çoğul');
if (kotu) process.exit(1);
