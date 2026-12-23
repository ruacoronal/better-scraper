// Testleri yan yana çalıştırır; her biri kendi tarayıcı profilini kullanır.
const { spawn } = require('child_process'); const path = require('path');
Promise.all(['dil', 'yapay', 'blog', 'panel'].map((ad) => new Promise((r) => { const s = spawn(process.execPath, [path.join(__dirname, `${ad}.test.js`)]); let c = ''; s.stdout.on('data', (d) => { c += d; }); s.stderr.on('data', (d) => { c += d; }); s.on('close', (k) => { console.log(`\n=== ${ad}\n${c.trim()}`); r(k); }); }))).then((l) => process.exit(l.some(Boolean) ? 1 : 0));
