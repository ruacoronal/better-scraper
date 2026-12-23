// npm run zip: yalnız eklentinin çalışması için gereken dosyaları dist/ altına paketler.
const fs = require('fs'); const path = require('path'); const zlib = require('zlib');
const kok = path.join(__dirname, '..');
const { version } = JSON.parse(fs.readFileSync(path.join(kok, 'manifest.json'), 'utf8'));
const gez = (y) => (fs.statSync(path.join(kok, y)).isDirectory() ? fs.readdirSync(path.join(kok, y)).flatMap((d) => gez(`${y}/${d}`)) : [y]);
const parca = []; const dizin = []; let yer = 0;
const dosyalar = ['manifest.json', 'arka.js', '_locales', 'motor', 'panel', 'simgeler', 'yazitipi', 'LICENSE', 'THIRD_PARTY.md'].flatMap(gez);
const MAGAZA = process.argv.includes('--store'); // Web Mağazası kimliği kendisi verir, "key" istemez
for (const d of dosyalar) {
  let ham = fs.readFileSync(path.join(kok, d));
  if (MAGAZA && d === 'manifest.json') { const m = JSON.parse(ham); delete m.key; ham = Buffer.from(JSON.stringify(m, null, 2)); }
  const s = zlib.deflateRawSync(ham); const ad = Buffer.from(d);
  const o = Buffer.alloc(26); o.writeUInt16LE(20, 0); o.writeUInt16LE(0x800, 2); o.writeUInt16LE(8, 4); o.writeUInt16LE(0x5c21, 8); o.writeUInt32LE(zlib.crc32(ham), 10); o.writeUInt32LE(s.length, 14); o.writeUInt32LE(ham.length, 18); o.writeUInt16LE(ad.length, 22);
  const son = Buffer.alloc(14); son.writeUInt32LE(yer, 10);
  parca.push(Buffer.from('PK\x03\x04'), o, ad, s); dizin.push(Buffer.from('PK\x01\x02\x14\x00', 'latin1'), o, son, ad); yer += 30 + ad.length + s.length;
}
const boy = dizin.reduce((t, x) => t + x.length, 0); const son = Buffer.alloc(22); son.writeUInt32LE(0x06054b50, 0); son.writeUInt16LE(dosyalar.length, 8); son.writeUInt16LE(dosyalar.length, 10); son.writeUInt32LE(boy, 12); son.writeUInt32LE(yer, 16);
fs.mkdirSync(path.join(kok, 'dist'), { recursive: true }); const hedef = path.join(kok, 'dist', `better-scraper-${version}${MAGAZA ? '-store' : ''}.zip`); fs.writeFileSync(hedef, Buffer.concat([...parca, ...dizin, son])); console.log(path.relative(kok, hedef), `${dosyalar.length} dosya`);
