// Testes de ponta a ponta no build final (dist) servido de forma estática.
// Uso: npx serve dist -l 4173  (em outro terminal)  e depois  node testes/run.mjs
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://localhost:4173';
const vps = [{ nome: 'mobile', w: 390, h: 844 }, { nome: 'desktop', w: 1360, h: 900 }];
const resultados = [];
const ok = (nome, cond, extra = '') => { resultados.push({ nome, ok: !!cond, extra }); console.log(`${cond ? 'OK  ' : 'FALHA'} ${nome}${extra ? ' — ' + extra : ''}`); };

const browser = await chromium.launch({ channel: 'chrome' });
for (const vp of vps) {
  console.log(`\n=== ${vp.nome} ${vp.w}x${vp.h} ===`);
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.nome === 'mobile', hasTouch: vp.nome === 'mobile' });
  const p = await ctx.newPage();
  const erros = [];
  p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  p.on('pageerror', (e) => erros.push(String(e)));
  let waUrl = null;
  await p.addInitScript(() => { window.open = (u) => { window.__wa = u; return null; }; });
  const shot = (n) => p.screenshot({ path: `testes/${vp.nome}-${n}.png` });

  // HOME
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await shot('01-home-topo');
  const op0 = await p.evaluate(() => getComputedStyle(document.querySelector('#l7')).opacity);
  await p.evaluate(() => { const t = document.querySelector('.hero-track'); window.scrollTo(0, t.offsetHeight - innerHeight); });
  await p.waitForTimeout(500);
  const op1 = await p.evaluate(() => getComputedStyle(document.querySelector('#l7')).opacity);
  ok(`[${vp.nome}] hero: morangos aparecem com o scroll`, +op0 < 0.05 && +op1 > 0.9, `opacity ${(+op0).toFixed(2)} → ${(+op1).toFixed(2)}`);
  await shot('02-hero-montado');
  await p.evaluate(() => document.querySelector('#cardapio').scrollIntoView());
  await p.waitForTimeout(400);
  await shot('03-cardapio');
  const total = await p.locator('.card:visible').count();
  ok(`[${vp.nome}] cardápio mostra 9 produtos`, total === 9, `${total}`);
  await p.click('.chip[data-filtro="Bolos"]');
  const bolos = await p.locator('.card:visible').count();
  ok(`[${vp.nome}] filtro Bolos`, bolos === 2, `${bolos}`);
  await p.click('.chip[data-filtro="Em 3D"]');
  const t3d = await p.locator('.card:visible').count();
  ok(`[${vp.nome}] filtro Em 3D`, t3d === 2, `${t3d}`);
  await p.click('.chip[data-filtro="Todos"]');
  if (vp.nome === 'desktop') {
    await p.fill('#q', 'brigadeiro');
    const b = await p.locator('.card:visible').count();
    ok(`[${vp.nome}] busca "brigadeiro"`, b === 2, `${b} (brigadeiro gourmet + cesta que contém brigadeiros)`);
    await p.fill('#q', 'xyzxyz');
    ok(`[${vp.nome}] busca sem resultado mostra aviso`, await p.locator('#vazio').isVisible());
    await p.fill('#q', '');
  }
  await p.selectOption('#sort', '1');
  const primeiro = await p.locator('.card:visible').first().getAttribute('data-preco');
  ok(`[${vp.nome}] ordenar por menor preço`, +primeiro === 14, `${primeiro}`);

  // PRODUTO + 3D
  await p.goto(BASE + '/produto/naked-cake-morango/', { waitUntil: 'networkidle' });
  await shot('04-produto-foto');
  const antes = await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /model-viewer|\.glb/.test(r.name)).length);
  ok(`[${vp.nome}] 3D não carrega antes do clique`, antes === 0, `${antes} requisições`);
  await p.click('#btn-3d');
  await p.waitForFunction(() => document.querySelector('model-viewer')?.loaded, null, { timeout: 45000 });
  await p.waitForTimeout(1800);
  ok(`[${vp.nome}] 3D abre sob demanda`, await p.locator('model-viewer').isVisible());
  await shot('05-produto-3d');
  await p.click('.opt[data-i="2"]');
  await p.waitForFunction(() => { const m = document.querySelector('model-viewer'); return m && m.loaded && m.scale.startsWith('0.35'); }, null, { timeout: 30000 });
  const dim = await p.evaluate(() => document.querySelector('#sp-d').textContent);
  const sc = await p.evaluate(() => document.querySelector('model-viewer').scale);
  ok(`[${vp.nome}] trocar tamanho atualiza cm e escala do AR`, dim === '25 cm' && sc.startsWith('0.35'), `${dim}, scale ${sc}`);
  const attrs = await p.evaluate(() => { const m = document.querySelector('model-viewer'); return ['ar', 'ar-modes', 'ar-scale', 'ar-placement'].map((a) => m.getAttribute(a)).join('|'); });
  ok(`[${vp.nome}] atributos de AR`, attrs === '|webxr scene-viewer quick-look|fixed|floor', attrs);

  // CARRINHO
  await p.click('.opt[data-i="1"]');
  await p.fill('#recado', 'Parabéns, Ana!');
  await p.click('#add-cart');
  await p.waitForSelector('#drawer.on', { timeout: 5000 });
  await p.waitForTimeout(500);
  await shot('06-sacola');
  ok(`[${vp.nome}] sacola abre com item`, (await p.locator('.li').count()) === 1);
  ok(`[${vp.nome}] barra de frete grátis`, /para frete grátis|Frete grátis/.test(await p.locator('.frete').innerText()));
  ok(`[${vp.nome}] 3 sugestões de complemento`, (await p.locator('.sug').count()) === 3);
  await p.click('[data-sug="kit-velas"]');
  await p.check('#bump');
  const totalTxt = await p.locator('.row.tot').innerText();
  // 189 + 9 + 39 = 237 ; frete grátis ; pix 5% = 11,85 ; total 225,15
  ok(`[${vp.nome}] total com complemento + bump`, /225,15/.test(totalTxt), totalTxt.replace(/\s+/g, ' '));
  await p.fill('#f-nome', 'Cliente Teste');
  await p.fill('#f-end', 'Rua Exemplo, 100');
  const d = new Date(Date.now() + 3 * 864e5); await p.fill('#f-data', d.toISOString().slice(0, 10));
  await p.selectOption('#f-hora', { index: 2 });
  await p.click('#finaliza');
  const wa = await p.evaluate(() => window.__wa);
  ok(`[${vp.nome}] WhatsApp recebe mensagem organizada`, wa && wa.startsWith('https://wa.me/') && decodeURIComponent(wa).includes('Total no Pix') && decodeURIComponent(wa).includes('Parabéns, Ana!'));
  await p.reload({ waitUntil: 'networkidle' });
  ok(`[${vp.nome}] sacola persiste em localStorage`, (await p.locator('#cart-count').innerText()) === '3');

  // relacionados e complementos
  await p.evaluate(() => document.querySelector('.rel').scrollIntoView());
  await p.waitForTimeout(300);
  ok(`[${vp.nome}] 4 relacionados`, (await p.locator('.rel .card').count()) === 4);
  ok(`[${vp.nome}] bloco "Combine com"`, (await p.locator('.comp').count()) === 3);
  await shot('07-relacionados');

  // calibrar
  await p.goto(BASE + '/calibrar/', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelector('#c-cm')?.textContent.includes('cm'), null, { timeout: 45000 });
  const cm = await p.locator('#c-cm').innerText();
  ok(`[${vp.nome}] /calibrar/ calcula diâmetro`, /^15\.\d/.test(cm), cm);
  ok(`[${vp.nome}] /calibrar/ é noindex`, (await p.locator('meta[name=robots]').getAttribute('content')) === 'noindex,nofollow');
  await shot('08-calibrar');

  // OG
  await p.goto(BASE + '/produto/ovo-colher-gourmet/', { waitUntil: 'domcontentloaded' });
  const og = await p.locator('meta[property="og:image"]').getAttribute('content');
  ok(`[${vp.nome}] og:image do produto`, /\/og\/ovo-colher-gourmet\.jpg$/.test(og), og);

  // erros do console (404 de foto é esperado só se faltar arquivo)
  ok(`[${vp.nome}] sem erro no console`, erros.length === 0, erros.join(' | '));
  await ctx.close();
}
await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} verificações passaram.`);
process.exit(falhas.length ? 1 : 0);
