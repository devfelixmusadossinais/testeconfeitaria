// Gera public/fotos/<nome>-480.webp e -960.webp a partir de fotos-src/ (fotos) e renders/ (modelos 3D).
// Uso: node scripts/otimizar-fotos.mjs
import sharp from 'sharp';
import fs from 'node:fs';
import path from 'node:path';

const raiz = path.resolve(import.meta.dirname, '..');
const saida = path.join(raiz, 'public', 'fotos');
fs.mkdirSync(saida, { recursive: true });

const fontes = [];
for (const f of fs.existsSync(path.join(raiz, 'fotos-src')) ? fs.readdirSync(path.join(raiz, 'fotos-src')) : []) {
  if (/\.(jpe?g|png|webp)$/i.test(f)) fontes.push({ arq: path.join(raiz, 'fotos-src', f), nome: f.replace(/\.[^.]+$/, ''), render: false });
}
for (const f of fs.readdirSync(path.join(raiz, 'renders'))) {
  if (!/\.png$/i.test(f) || /^bolo2_/.test(f)) continue; // bolo2_* são variações; usamos bolo_*
  fontes.push({ arq: path.join(raiz, 'renders', f), nome: 'render-' + f.replace(/\.png$/i, '').replace(/_/g, '-'), render: true });
}

// o ovo só tem versão webp (pasta imagens/); também é render de modelo 3D
for (const f of fs.readdirSync(path.join(raiz, 'imagens'))) {
  if (/^ovo_.*\.webp$/i.test(f)) fontes.push({ arq: path.join(raiz, 'imagens', f), nome: 'render-' + f.replace(/\.webp$/i, '').replace(/_/g, '-'), render: true });
}

for (const s of fontes) {
  for (const w of [480, 960]) {
    let q = 78;
    let buf;
    do {
      let img = sharp(s.arq).rotate().resize({ width: w, withoutEnlargement: true });
      if (!s.render) img = img.resize({ width: w, height: w, fit: 'cover', position: 'attention' });
      buf = await img.webp({ quality: q, alphaQuality: 80 }).toBuffer();
      q -= 8;
    } while (w === 480 && buf.length > 150 * 1024 && q > 30);
    fs.writeFileSync(path.join(saida, `${s.nome}-${w}.webp`), buf);
    console.log(`${s.nome}-${w}.webp ${(buf.length / 1024).toFixed(0)} KB`);
  }
}
