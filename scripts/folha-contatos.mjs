// Monta folhas de contato (miniaturas numeradas) das candidatas, para escolha visual.
// Uso: node scripts/folha-contatos.mjs <commons.json> <pasta-saida>
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';

const [arq, pasta] = process.argv.slice(2);
fs.mkdirSync(pasta, { recursive: true });
const todos = JSON.parse(fs.readFileSync(arq, 'utf8'));
const qs = [...new Set(todos.map((t) => t.q))];
const CEL = 150, COLS = 8;
const baixa = async (u) => { for (let i = 0; i < 4; i++) { const r = await fetch(u, { headers: { 'user-agent': 'minha-doceria-demo/1.0 (demo de cardapio)' } }); if (r.ok) return Buffer.from(await r.arrayBuffer()); await new Promise((s) => setTimeout(s, 1500 * (i + 1))); } return null; };
for (let i = 0; i < qs.length; i += 2) {
  const grupo = qs.slice(i, i + 2);
  const itens = grupo.flatMap((q) => todos.filter((t) => t.q === q).slice(0, 12).map((t, k) => ({ ...t, id: `${q}#${k}` })));
  const comps = [];
  for (let n = 0; n < itens.length; n++) {
    const b = await baixa(itens[n].thumb); if (!b) continue;
    const mini = await sharp(b).resize(CEL, CEL, { fit: 'cover' }).jpeg({ quality: 70 }).toBuffer();
    const x = (n % COLS) * CEL, y = Math.floor(n / COLS) * CEL;
    comps.push({ input: mini, left: x, top: y });
    const lbl = Buffer.from(`<svg xmlns="http://www.w3.org/2000/svg" width="${CEL}" height="22"><rect width="${CEL}" height="22" fill="#000" opacity=".7"/><text x="5" y="16" font-size="13" fill="#fff" font-family="Arial">${grupo.indexOf(itens[n].q) + 1}.${itens[n].id.split('#')[1]}</text></svg>`);
    comps.push({ input: lbl, left: x, top: y });
    await new Promise((s) => setTimeout(s, 250));
  }
  const rows = Math.ceil(itens.length / COLS);
  const f = path.join(pasta, `folha-${i / 2 + 1}.jpg`);
  await sharp({ create: { width: CEL * COLS, height: CEL * rows, channels: 3, background: '#222' } }).composite(comps).jpeg({ quality: 80 }).toFile(f);
  console.log(f, '|', grupo.map((q, g) => `${g + 1}=${q}`).join(', '));
}
