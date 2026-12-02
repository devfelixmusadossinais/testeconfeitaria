// Baixa as fotos escolhidas do Wikimedia Commons para fotos-src/ e gera o CREDITOS.md.
// Uso: node scripts/baixar-escolhidas.mjs <commons.json>
import fs from 'node:fs';
const todos = JSON.parse(fs.readFileSync(process.argv[2], 'utf8'));
const escolhidas = [
  ['brigadeiro', 1, 'brigadeiro-1'], ['brigadeiro', 3, 'brigadeiro-2'],
  ['cupcake', 0, 'cupcake-1'], ['cupcake', 8, 'cupcake-2'],
  ['lemon meringue pie', 1, 'torta-limao-1'], ['lemon meringue pie', 9, 'torta-limao-2'],
  ['chocolate chip cookies', 0, 'cookies-1'], ['chocolate chip cookies', 11, 'cookies-2'],
  ['macarons', 2, 'macarons-1'], ['macarons', 7, 'macarons-2'],
  ['strawberry cake', 6, 'naked-cake-1'], ['strawberry cake', 9, 'naked-cake-2'],
  ['chocolate easter egg', 3, 'ovo-1'], ['chocolate easter egg', 4, 'ovo-2'],
  ['brownie', 4, 'brownie-1'],
  ['cake pops', 2, 'cakepops-1'], ['cake pops', 9, 'cakepops-2'],
  ['strawberry shortcake', 8, 'fatia-1'], ['strawberry shortcake', 0, 'fatia-2'],
];
fs.mkdirSync('fotos-src', { recursive: true });
const linhas = [];
for (const [q, k, nome] of escolhidas) {
  const it = todos.filter((t) => t.q === q)[k];
  let buf = null;
  for (let i = 0; i < 5 && !buf; i++) { const r = await fetch(it.thumb, { headers: { 'user-agent': 'minha-doceria-demo/1.0 (demo de cardapio)' } }); if (r.ok) buf = Buffer.from(await r.arrayBuffer()); else await new Promise((s) => setTimeout(s, 2000 * (i + 1))); }
  if (!buf) { console.log('FALHOU', nome); continue; }
  fs.writeFileSync(`fotos-src/${nome}.jpg`, buf);
  linhas.push(`| ${nome} | ${it.autor.replace(/\|/g, '/').slice(0, 80) || 'não informado'} | Wikimedia Commons | ${it.pagina} | ${it.licenca} |`);
  console.log('ok', nome, it.licenca);
  await new Promise((s) => setTimeout(s, 400));
}
fs.writeFileSync('public/fotos/CREDITOS.md', `# Créditos das fotos

Fotos de banco livre (Wikimedia Commons), apenas para a demonstração. Licenças CC BY / CC BY-SA exigem crédito ao autor (tabela abaixo).
CC BY-SA: se redistribuir a foto modificada, ela deve manter a mesma licença. **Licenças a verificar** na página de cada arquivo antes de uso comercial.
Para cliente real, use as fotos da própria confeitaria (com autorização).

| Arquivo | Autor | Site | URL | Licença |
|---|---|---|---|---|
${linhas.join('\n')}
| render-bolo-*, render-ovo-* | gerado a partir do modelo 3D (SAM 3D) | — | — | a verificar (SAM License) |
`);
