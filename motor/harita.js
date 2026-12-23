// robots.txt ve site haritası okuma. Ürün ve blog tarayıcıları ortak kullanır.
export async function robotsOku(ag, kok, iptal) {
  const yasak = [];
  const haritalar = [];
  try {
    const t = await (await ag.iste(`${kok}/robots.txt`, { deneme: 2 })).text();
    let bana = false; let onceki = '';
    for (const s of t.split(/\r?\n/)) {
      const m = /^\s*([\w-]+)\s*:\s*(.*?)\s*(#.*)?$/.exec(s);
      if (!m) continue;
      const k = m[1].toLowerCase();
      if (k === 'user-agent') bana = (onceki === 'user-agent' && bana) || m[2] === '*';
      else if (k === 'sitemap') haritalar.push(m[2]);
      else if (k === 'disallow' && bana && m[2]) yasak.push(new RegExp(`^${m[2].replace(/[.+?^{}()|[\]\\]/g, '\\$&').replace(/\*/g, '.*').replace(/\\?\$$/, '$')}`));
      onceki = k;
    }
  } catch (h) { if (iptal?.aborted) throw h; }
  return { haritalar, izinli: (u) => { const x = new URL(u); return !yasak.some((r) => r.test(x.pathname + x.search)); } };
}

const yalinHost = (u) => new URL(u).host.replace(/^www\./, '');
// [{ url, harita, tarih }] döndürür; harita, adresin geçtiği dosyadır. atla: okunmayacak alt haritalar.
export async function haritaOku({ ag, kok, haritalar, iptal, atla }) {
  const bulunan = [];
  const bakilan = new Set();
  const sira = [...new Set([...haritalar, `${kok}/sitemap.xml`, `${kok}/sitemap_index.xml`])];
  while (sira.length && bakilan.size < 60 && bulunan.length < 50000) {
    const u = sira.shift();
    if (bakilan.has(u)) continue;
    bakilan.add(u);
    try {
      const r = await ag.iste(u, { deneme: 2 });
      let ham = new Uint8Array(await r.arrayBuffer());
      if (ham[0] === 0x1f && ham[1] === 0x8b) ham = new Uint8Array(await new Response(new Blob([ham]).stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer());
      const x = new DOMParser().parseFromString(new TextDecoder().decode(ham), 'text/xml');
      // Mağaza her ülke için aynı haritayı yineliyorsa (/en-gb/sitemap_blogs_1.xml) yalnız asıl sürümü oku.
      const yol = (v) => { try { return new URL(v).pathname; } catch { return ''; } };
      const asil = new Set([...x.getElementsByTagName('loc')].map((l) => yol(l.textContent.trim())));
      const kopya = (v) => { const m = /^\/[a-z]{2}(-[a-z]{2,4})?(\/.+)$/i.exec(yol(v)); return !!m && asil.has(m[2]); };
      for (const l of x.getElementsByTagName('loc')) {
        const v = l.textContent.trim();
        const ust = l.parentNode.localName;
        if (ust === 'sitemap') { if (!atla?.test(v) && !kopya(v)) sira.push(v); } else if (ust === 'url') bulunan.push({ url: v, harita: u, tarih: (l.parentNode.getElementsByTagName('lastmod')[0]?.textContent || '').trim().slice(0, 10) });
      }
    } catch (h) { if (iptal?.aborted) throw h; }
  }
  return bulunan.filter((x) => { try { return yalinHost(x.url) === yalinHost(kok); } catch { return false; } });
}
