// Testes de ponta a ponta no build final (dist) servido de forma estática.
// Uso: npx serve dist -l 4173  (em outro terminal)  e depois  node testes/run.mjs
import { chromium } from 'playwright';

const BASE = process.env.BASE || 'http://localhost:4173';
const vps = [{ nome: 'mobile', w: 390, h: 844 }, { nome: 'desktop', w: 1360, h: 900 }];
const resultados = [];
const ok = (nome, cond, extra = '') => { resultados.push({ nome, ok: !!cond, extra }); console.log(`${cond ? 'OK  ' : 'FALHA'} ${nome}${extra ? ' — ' + extra : ''}`); };

const browser = await chromium.launch({ channel: 'chrome' });
for (const vp of vps) {
  const T = `[${vp.nome}]`;
  console.log(`\n=== ${vp.nome} ${vp.w}x${vp.h} ===`);
  const ctx = await browser.newContext({ viewport: { width: vp.w, height: vp.h }, isMobile: vp.nome === 'mobile', hasTouch: vp.nome === 'mobile' });
  const p = await ctx.newPage();
  const erros = [];
  p.on('console', (m) => { if (m.type() === 'error') erros.push(m.text()); });
  p.on('pageerror', (e) => erros.push(String(e)));
  await p.addInitScript(() => { window.open = (u) => { window.__wa = u; return null; }; });
  const shot = (n) => p.screenshot({ path: `testes/${vp.nome}-${n}.png` });

  // ---- HOME ----
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(3800);
  await shot('01-home-topo');
  ok(`${T} logo animada (classe play)`, await p.locator('.logo-hero.logo-anim.play').count() === 1);
  ok(`${T} só a logo anima (nada mais com animation no hero)`, await p.evaluate(() => [...document.querySelectorAll('.hero *, .vitrine *')].filter((e) => !e.closest('.logo-lockup') && getComputedStyle(e).animationName !== 'none').length === 0));
  ok(`${T} abas de categoria no topo`, await p.locator('.tabs .tab').count() === 6);
  await p.click('.tab[data-sec="docinhos"]');
  await p.waitForTimeout(1200);
  ok(`${T} aba leva à seção e marca ativa`, await p.locator('.tab.on[data-sec="docinhos"]').count() === 1);
  await shot('02-docinhos');
  const total = await p.locator('.card').count();
  ok(`${T} vitrine tem os produtos (10 + 2 em promoção)`, total === 12, `${total}`);
  ok(`${T} sem emoji na interface`, !/\p{Extended_Pictographic}/u.test(await p.evaluate(() => document.body.innerText)));
  if (vp.nome === 'desktop') {
    await p.fill('#q', 'brigadeiro');
    const vis = await p.locator('.card:not([hidden])').count();
    ok(`${T} busca "brigadeiro"`, vis >= 2, `${vis} cards visíveis`);
    await p.fill('#q', 'xyzxyz');
    ok(`${T} busca sem resultado esconde seções`, await p.locator('.vitrine:not([hidden])').count() === 0);
    await p.fill('#q', '');
    ok(`${T} limpar busca restaura`, await p.locator('.card[hidden]').count() === 0);
  }

  // ---- MODAL + 3D + SACOLA ----
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  const antes = await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /model-viewer|\.glb/.test(r.name)).length);
  ok(`${T} 3D não carrega antes do clique`, antes === 0, `${antes} requisições`);
  await p.locator('#bolos .card[data-slug="naked-cake-morango"] a').click();
  await p.waitForSelector('.mbox');
  ok(`${T} clicar no card abre o modal (não navega)`, await p.locator('.mbox').isVisible() && new URL(p.url()).pathname === '/produto/naked-cake-morango/');
  ok(`${T} 3 tamanhos com cm e porções`, (await p.locator('#opts .opt').count()) === 3 && /Ø 20 cm/.test(await p.locator('#opts .opt.on').innerText()));
  await shot('03-modal');
  await p.click('#btn-3d');
  await p.waitForFunction(() => document.querySelector('model-viewer')?.loaded, null, { timeout: 45000 });
  await p.waitForTimeout(1500);
  ok(`${T} 3D abre sob demanda`, await p.locator('model-viewer').isVisible());
  await shot('04-modal-3d');
  await p.click('#opts .opt[data-i="2"]');
  await p.waitForFunction(() => { const m = document.querySelector('model-viewer'); return m && m.loaded && m.scale.startsWith('0.35'); }, null, { timeout: 30000 });
  ok(`${T} trocar tamanho refaz o 3D na escala do tamanho`, true);
  const attrs = await p.evaluate(() => { const m = document.querySelector('model-viewer'); return ['ar-modes', 'ar-scale', 'ar-placement'].map((a) => m.getAttribute(a)).join('|') + '|' + m.hasAttribute('ar'); });
  ok(`${T} atributos de AR`, attrs === 'webxr scene-viewer quick-look|fixed|floor|true', attrs);
  await p.click('#opts .opt[data-i="1"]');
  await p.waitForFunction(() => document.querySelector('model-viewer')?.scale.startsWith('0.28'), null, { timeout: 30000 });
  await p.click('label.extra:has([data-ex="kit-velas"])');
  await p.fill('#m-recado', 'Parabéns, Ana!');
  ok(`${T} botão soma complemento`, /179,10/.test(await p.locator('#m-add').innerText()), (await p.locator('#m-add').innerText()).trim());
  await p.click('#m-add');
  await p.waitForSelector('#drawer.on', { timeout: 5000 });
  await p.waitForTimeout(500);
  await shot('05-sacola');
  ok(`${T} sacola com item e complemento`, (await p.locator('.li').count()) === 2);
  ok(`${T} frete grátis atingido`, /Frete grátis garantido/.test(await p.locator('.frete').innerText()));
  ok(`${T} 2 sugestões restantes + order bump`, (await p.locator('.sug').count()) === 2 && await p.locator('#bump').count() === 1);
  await p.click('[data-sug="cartao-mensagem"]');
  await p.check('#bump');
  const tot = await p.locator('.row.tot').innerText();
  // 170,10 + 9 + 6 + 39 = 224,10 ; pix 5% = 11,21 (arredondado) ; total 212,89
  ok(`${T} total com complementos e bump`, /212,89/.test(tot), tot.replace(/\s+/g, ' '));
  await p.fill('#f-nome', 'Cliente Teste');
  await p.fill('#f-end', 'Rua Exemplo, 100');
  await p.fill('#f-data', new Date(Date.now() + 3 * 864e5).toISOString().slice(0, 10));
  await p.selectOption('#f-hora', { index: 2 });
  await p.click('#finaliza');
  const wa = decodeURIComponent((await p.evaluate(() => window.__wa)) || '');
  ok(`${T} mensagem do WhatsApp organizada`, wa.startsWith('https://wa.me/') && wa.includes('Total no Pix') && wa.includes('Parabéns, Ana!') && wa.includes('Kit de velas'));
  await p.reload({ waitUntil: 'networkidle' });
  ok(`${T} sacola persiste (localStorage)`, (await p.locator('#cart-count').innerText()) === '4');

  // ---- PERFIL ----
  await p.click('#open-profile');
  await p.fill('#pf-nome', 'Ana Souza'); await p.fill('#pf-whats', '(38) 99999-0000'); await p.fill('#pf-end', 'Rua das Flores, 10');
  await p.click('#pf button[type=submit]');
  ok(`${T} perfil salvo aparece no topo`, /Ana/.test(await p.locator('#profile-label').innerText()) || vp.nome === 'mobile');
  await shot('06-perfil');

  // ---- LINK DIRETO DO PRODUTO ----
  await p.goto(BASE + '/produto/ovo-colher-gourmet/', { waitUntil: 'networkidle' });
  ok(`${T} /produto/<slug>/ abre o modal direto`, await p.locator('.mbox h2').innerText() === 'Ovo de colher gourmet');
  ok(`${T} og:image do produto`, /\/og\/ovo-colher-gourmet\.jpg$/.test(await p.locator('meta[property="og:image"]').getAttribute('content')));
  await p.keyboard.press('Escape');
  ok(`${T} Esc fecha o modal`, await p.locator('.mbox').count() === 0);

  // ---- CALIBRAR ----
  await p.goto(BASE + '/calibrar/', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelector('#c-cm')?.textContent.includes('cm'), null, { timeout: 45000 });
  ok(`${T} /calibrar/ calcula diâmetro`, /^15\.\d/.test(await p.locator('#c-cm').innerText()), await p.locator('#c-cm').innerText());
  ok(`${T} /calibrar/ é noindex`, (await p.locator('meta[name=robots]').getAttribute('content')) === 'noindex,nofollow');

  // ---- ADMIN ----
  await p.goto(BASE + '/admin/', { waitUntil: 'networkidle' });
  await shot('07-admin-pin');
  await p.fill('#pin', '1234'); await p.click('#gate-form button');
  await p.waitForSelector('#app:not([hidden])');
  ok(`${T} admin: cria PIN, entra e a tela do PIN some`, await p.locator('#gate').isHidden() && await p.locator('#app').isVisible());
  await p.click('#demo-btn');
  await p.waitForSelector('.kpis');
  ok(`${T} admin: dados de exemplo geram KPIs`, (await p.locator('.kpi').count()) === 4);
  ok(`${T} admin: alavancas calculadas`, (await p.locator('.ins li').count()) >= 4);
  await shot('08-admin-resumo');
  await p.click('.an[data-v="sim"]');
  await p.waitForSelector('#s-out');
  const antesLucro = await p.locator('#s-out .big b').innerText();
  await p.locator('#s-0').evaluate((el) => { el.value = -10; el.dispatchEvent(new Event('input', { bubbles: true })); });
  const depoisLucro = await p.locator('#s-out .big b').innerText();
  ok(`${T} admin: simulador muda o lucro`, antesLucro !== depoisLucro, `${antesLucro} → ${depoisLucro}`);
  await shot('09-admin-simulador');
  await p.click('.an[data-v="lanc"]');
  const n0 = await p.locator('.tbl tbody tr').count();
  await p.fill('#l-val', '50'); await p.fill('#l-desc', 'Teste'); await p.click('#fl button[type=submit]');
  ok(`${T} admin: novo lançamento entra na lista`, (await p.locator('.tbl tbody tr').count()) === n0 + 1);
  await p.click('#sair'); await p.fill('#pin', '0000'); await p.click('#gate-form button');
  ok(`${T} admin: PIN errado não entra`, await p.locator('#app').isHidden());
  ok(`${T} admin: noindex`, (await p.locator('meta[name=robots]').getAttribute('content')) === 'noindex,nofollow');

  // ---- MARCA ----
  await p.goto(BASE + '/marca/', { waitUntil: 'networkidle' });
  ok(`${T} /marca/ mostra paleta e arquivos`, (await p.locator('.sw').count()) === 7 && (await p.locator('a[href="/marca/logo-marca.svg"]').count()) === 1);

  ok(`${T} sem erro no console`, erros.length === 0, erros.join(' | '));
  await ctx.close();
}
await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} verificações passaram.`);
process.exit(falhas.length ? 1 : 0);
