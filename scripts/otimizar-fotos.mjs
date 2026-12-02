// Gera public/fotos/<nome>-480.webp e -960.webp a partir de fotos-src/, só das fotos usadas em dados/produtos.json.
// Uso: node scripts/otimizar-fotos.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const saida = path.join(raiz, 'public', 'fotos');
fs.mkdirSync(saida, { recursive: true });
const usadas = new Set(JSON.parse(fs.readFileSync(path.join(raiz, 'dados/produtos.json'), 'utf8')).produtos.flatMap((p) => p.fotos.map((f) => f.src)));

for (const f of fs.readdirSync(path.join(raiz, 'fotos-src'))) {
  if (!/\.(jpe?g|png|webp)$/i.test(f)) continue;
  const nome = f.replace(/\.[^.]+$/, '');
  if (!usadas.has(nome)) continue;
  for (const w of [480, 960]) {
    let q = 78, buf;
    do {
      buf = await sharp(path.join(raiz, 'fotos-src', f)).rotate().resize({ width: w, height: w, fit: 'cover', position: 'attention' }).webp({ quality: q }).toBuffer();
      q -= 8;
    } while (w === 480 && buf.length > 150 * 1024 && q > 30);
    fs.writeFileSync(path.join(saida, `${nome}-${w}.webp`), buf);
    console.log(`${nome}-${w}.webp ${(buf.length / 1024).toFixed(0)} KB`);
  }
}
for (const n of usadas) if (!fs.existsSync(path.join(raiz, 'fotos-src', `${n}.jpg`))) console.log('FALTA foto-src:', n);
