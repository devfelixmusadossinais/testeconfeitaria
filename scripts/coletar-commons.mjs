// Coleta candidatas de foto no Wikimedia Commons (API aberta, sem chave) com licença e autor.
// Uso: node scripts/coletar-commons.mjs <saida.json> "consulta 1" "consulta 2" ...
import fs from 'node:fs';

const [saida, ...queries] = process.argv.slice(2);
const OK = /^(CC0|Public domain|PD|CC BY(?!-NC)|CC-BY(?!-NC)|CC BY-SA)/i;
const out = [];
for (const q of queries) {
  const u = new URL('https://commons.wikimedia.org/w/api.php');
  Object.entries({ action: 'query', format: 'json', generator: 'search', gsrsearch: `${q} filetype:bitmap`, gsrnamespace: 6, gsrlimit: 25, prop: 'imageinfo', iiprop: 'url|extmetadata|size|mime', iiurlwidth: 900 }).forEach(([k, v]) => u.searchParams.set(k, v));
  const r = await fetch(u, { headers: { 'user-agent': 'minha-doceria-demo/1.0 (demo de cardapio)' } });
  const j = await r.json();
  const pages = Object.values(j.query?.pages || {}).sort((a, b) => a.index - b.index);
  for (const p of pages) {
    const ii = p.imageinfo?.[0]; if (!ii || !/jpeg|png/.test(ii.mime)) continue;
    const m = ii.extmetadata || {};
    const lic = m.LicenseShortName?.value || '';
    if (!OK.test(lic) || ii.width < 900) continue;
    out.push({ q, titulo: p.title, thumb: ii.thumburl, original: ii.url, pagina: ii.descriptionurl, licenca: lic, autor: (m.Artist?.value || '').replace(/<[^>]+>/g, '').trim(), w: ii.width, h: ii.height });
  }
  console.log(q, '→', out.filter((o) => o.q === q).length);
}
fs.writeFileSync(saida, JSON.stringify(out, null, 1));
