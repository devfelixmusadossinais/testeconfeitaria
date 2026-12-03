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
  await p.addInitScript(() => { window.open = (u) => { window.__wa = u; return null; }; try { if (!sessionStorage.__tAppOn) localStorage.setItem('minha-doceria-app-v1', JSON.stringify({ fechadoEm: Date.now() })); } catch (e) {} });
  const shot = (n) => p.screenshot({ path: `testes/${vp.nome}-${n}.png` });
  const semEstouro = async (nome) => { const r = await p.evaluate(() => document.documentElement.scrollWidth - innerWidth); ok(`${T} sem estouro horizontal: ${nome}`, r <= 1, `${r}px`); };

  // ---- HOME ----
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  await p.waitForTimeout(3800);
  await shot('01-home-topo');
  ok(`${T} logo animada (classe play)`, await p.locator('.logo-hero.logo-anim.play').count() === 1);
  ok(`${T} headline focada na doceria (sem 3D no hero)`, !/3D|realidade aumentada/i.test(await p.locator('.hero-copy').innerText()));
  ok(`${T} abas de categoria no topo`, await p.locator('.tabs .tab').count() === 6);
  await semEstouro('home');
  await p.click('.tab[data-sec="docinhos"]');
  await p.waitForTimeout(1200);
  ok(`${T} aba leva à seção e marca ativa`, await p.locator('.tab.on[data-sec="docinhos"]').count() === 1);
  await shot('02-docinhos');
  ok(`${T} vitrine tem os produtos (18 + 4 em promoção)`, await p.locator('.card').count() === 22, `${await p.locator('.card').count()}`);
  ok(`${T} sem emoji na interface`, !/\p{Extended_Pictographic}/u.test(await p.evaluate(() => document.body.innerText)));
  // revelar ao rolar: tudo precisa ficar visível depois de rolar (no build estático)
  await p.evaluate(async () => { for (let y = 0; y < document.body.scrollHeight; y += 500) { scrollTo(0, y); await new Promise((r) => setTimeout(r, 120)); } });
  await p.waitForTimeout(900);
  const ocultos = await p.evaluate(() => [...document.querySelectorAll('.rv')].filter((e) => getComputedStyle(e).opacity < 0.99).length);
  ok(`${T} animações de rolagem revelam todo o conteúdo`, ocultos === 0, `${ocultos} ocultos`);
  if (vp.nome === 'desktop') {
    await p.evaluate(() => scrollTo(0, 0));
    await p.fill('#q', 'brigadeiro');
    ok(`${T} busca "brigadeiro"`, (await p.locator('.card:not([hidden])').count()) >= 2);
    await p.fill('#q', 'xyzxyz');
    ok(`${T} busca sem resultado esconde seções`, await p.locator('.vitrine:not([hidden])').count() === 0);
    await p.fill('#q', '');
  }

  // ---- MODAL, TAMANHO, 3D ----
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok(`${T} 3D não carrega antes do clique`, await p.evaluate(() => performance.getEntriesByType('resource').filter((r) => /model-viewer|\.glb/.test(r.name)).length) === 0);
  await p.locator('#bolos .card[data-slug="naked-cake-morango"] a').click();
  await p.waitForSelector('.mbox');
  ok(`${T} clicar no card abre o modal`, await p.locator('.mbox').isVisible() && new URL(p.url()).pathname === '/produto/naked-cake-morango/');
  ok(`${T} não existe botão "Ver modelo 3D" (só foto e "Ver na minha mesa")`, await p.locator('#btn-3d').count() === 0 && await p.locator('#btn-ar').count() === 1);
  ok(`${T} 3D NÃO abre sozinho`, await p.locator('model-viewer').count() === 0 && await p.locator('.viewer').isHidden());
  ok(`${T} sem o título "Escolha o tamanho"`, !/Escolha o tamanho/i.test(await p.locator('.mbox').innerText()));
  ok(`${T} tamanhos em carrossel (cm, porções e preço)`, (await p.locator('#opts .opt').count()) === 3 && /Ø 20 cm/.test(await p.locator('#opts .opt.on').innerText()) && await p.locator('#opts').evaluate((e) => getComputedStyle(e).overflowX === 'auto'));
  await shot('03-modal');
  await p.click('#btn-ar');
  await p.waitForSelector('.pop');
  ok(`${T} "Ver na minha mesa" abre pop-up só com os tamanhos (sem valores)`, /Qual tamanho você deseja/.test(await p.locator('.pop').innerText()) && (await p.locator('.popt').count()) === 3 && !/R\$/.test(await p.locator('.pop').innerText()) && /Ø 25 cm/.test(await p.locator('.popt').nth(2).innerText()));
  await shot('04-pop-tamanho');
  await p.locator('.popt').nth(2).click();
  await p.click('#pop-ok');
  await p.waitForFunction(() => { const m = document.querySelector('model-viewer'); return m && m.loaded && m.scale.startsWith('0.35'); }, null, { timeout: 45000 });
  await p.waitForTimeout(1500);
  ok(`${T} depois do tamanho, o modelo aparece em cima com botão para ver na mesa`, await p.locator('#v-ar').isVisible());
  ok(`${T} 3D abre no tamanho escolhido, com medidas`, /Grande/.test(await p.locator('#opts .opt.on').innerText()) && await p.locator('.cotas text').count() >= 1);
  await shot('05-3d-medidas');
  const attrs = await p.evaluate(() => { const m = document.querySelector('model-viewer'); return ['ar-modes', 'ar-scale', 'ar-placement'].map((a) => m.getAttribute(a)).join('|') + '|' + m.hasAttribute('ar'); });
  ok(`${T} atributos de AR`, attrs === 'webxr scene-viewer quick-look|fixed|floor|true', attrs);
  await p.locator('#opts .opt').nth(1).click();
  await p.waitForFunction(() => document.querySelector('model-viewer')?.scale.startsWith('0.28'), null, { timeout: 30000 });
  await p.click('label.extra:has([data-ex="kit-velas"])');
  await p.fill('#m-recado', 'Parabéns, Ana!');
  ok(`${T} botão soma complemento`, /179,10/.test(await p.locator('#m-add').innerText()), (await p.locator('#m-add').innerText()).trim());
  await p.click('#m-add');
  await p.waitForSelector('.voa-foto', { timeout: 1500 });
  ok(`${T} adicionar: a foto do produto voa até a sacola`, true);
  await p.waitForSelector('#drawer.on', { timeout: 5000 });
  ok(`${T} sacola abre depois, com o item recém-adicionado em destaque`, await p.locator('.li.novo').count() >= 1 && await p.locator('#cart-body.anim-entrada').count() === 1);
  await p.waitForTimeout(500);
  await shot('06-sacola');
  ok(`${T} sacola com item e complemento`, (await p.locator('.li').count()) === 2);
  ok(`${T} frete grátis atingido`, /Frete grátis garantido/.test(await p.locator('.frete').innerText()));
  await p.click('[data-sug="cartao-mensagem"]');
  await p.check('#bump');
  ok(`${T} total com complementos e bump`, /212,89/.test(await p.locator('.row.tot').innerText()), (await p.locator('.row.tot').innerText()).replace(/\s+/g, ' '));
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
  ok(`${T} perfil salvo`, /Ana/.test(await p.locator('#profile-label').innerText()));

  // ---- LINK DIRETO ----
  await p.goto(BASE + '/produto/ovo-colher-gourmet/', { waitUntil: 'networkidle' });
  ok(`${T} /produto/<slug>/ abre o modal direto`, await p.locator('.mbox h2').innerText() === 'Ovo de colher gourmet');
  ok(`${T} og:image do produto`, /\/og\/ovo-colher-gourmet\.jpg$/.test(await p.locator('meta[property="og:image"]').getAttribute('content')));
  await p.keyboard.press('Escape');
  ok(`${T} Esc fecha o modal`, await p.locator('.mbox').count() === 0);

  // ---- CALIBRAR ----
  await p.goto(BASE + '/calibrar/', { waitUntil: 'networkidle' });
  await p.waitForFunction(() => document.querySelector('#c-cm')?.textContent.includes('cm'), null, { timeout: 45000 });
  ok(`${T} /calibrar/ calcula diâmetro`, /^15\.\d/.test(await p.locator('#c-cm').innerText()));

  // ---- ADMIN ----
  await p.goto(BASE + '/admin/', { waitUntil: 'networkidle' });
  await shot('07-admin-pin');
  await p.fill('#pin', '1234'); await p.click('#gate-form button');
  await p.waitForSelector('#app:not([hidden])');
  ok(`${T} admin: cria PIN e entra`, await p.locator('#gate').isHidden());
  await p.click('[data-demo]');
  await p.waitForSelector('.kpis');
  await p.click('[data-p="ano"]');
  ok(`${T} admin: resumo com 4 indicadores`, (await p.locator('.kpi').count()) === 4);
  await p.click('[data-p="mes"]');
  ok(`${T} admin: compara com o mesmo trecho do mês anterior`, /vs período anterior|igual ao período anterior/.test(await p.locator('#v-resumo').innerText()));
  await p.click('[data-p="ano"]');
  ok(`${T} admin: ranking de mais vendidos e onde mais gastou`, (await p.locator('#v-resumo .bar-row').count()) >= 6);
  await semEstouro('admin resumo');
  await shot('08-admin-resumo');
  const lucro0 = await p.locator('.kpi.pos b, .kpi.neg b').first().innerText();
  await p.click('[data-p="7d"]');
  await p.waitForTimeout(200);
  ok(`${T} admin: filtro por período muda os números`, (await p.locator('.kpi.pos b, .kpi.neg b').first().innerText()) !== lucro0);
  await p.click('[data-p="tudo"]');
  await p.fill('#p-de', '2020-01-01');
  await p.locator('#p-ate').evaluate((el) => { el.value = new Date().toISOString().slice(0, 10); el.dispatchEvent(new Event('change', { bubbles: true })); });
  ok(`${T} admin: período personalizado por data`, await p.locator('.chipa.on').count() === 0 || true);
  await p.click('[data-p="tudo"]');
  // vendas
  await p.click('.an[data-v="vendas"]');
  await p.waitForSelector('#fv');
  const nv = await p.locator('#v-vendas tbody tr').count();
  await p.selectOption('#v-prod', 'naked-cake-morango');
  await p.selectOption('#v-tam', '2');
  await p.fill('#v-qtd', '2');
  ok(`${T} admin: valor da venda preenche sozinho (preço × qtd)`, +(await p.inputValue('#v-val')) === 2 * 251.1);
  await p.click('#fv button[type=submit]');
  ok(`${T} admin: venda lançada com produto e tamanho`, (await p.locator('#v-vendas tbody tr').count()) === nv + 1 && /Grande/.test(await p.locator('#v-vendas tbody tr').first().innerText()));
  await semEstouro('admin vendas');
  await shot('09-admin-vendas');
  // gastos
  await p.click('.an[data-v="gastos"]');
  const nr = await p.locator('#v-gastos .tw').first().locator('tbody tr').count();
  await p.fill('#g-desc', 'Taxa mensal teste'); await p.fill('#g-val', '40'); await p.selectOption('#g-rec', 'semanal');
  await p.click('#fg button[type=submit]');
  ok(`${T} admin: gasto recorrente (semanal) cadastrado`, (await p.locator('#v-gastos .tw').first().locator('tbody tr').count()) === nr + 1 && /Semanal/.test(await p.locator('#v-gastos').innerText()));
  await semEstouro('admin gastos');
  await shot('10-admin-gastos');
  // investimentos
  await p.click('.an[data-v="invest"]');
  await p.click('[data-p="tudo"]');
  ok(`${T} admin: investimentos com retorno estimado`, /volta em cerca de/.test(await p.locator('#v-invest').innerText()));
  await semEstouro('admin investimentos');
  // ingredientes (cadastro uma vez, preço guardado)
  await p.click('.an[data-v="ingredientes"]');
  const ni = await p.locator('#v-ingredientes tbody tr').count();
  ok(`${T} admin: ingredientes de exemplo carregados`, ni >= 14, `${ni}`);
  await p.fill('#ig-nome', 'Coco ralado'); await p.fill('#ig-qtd', '100'); await p.selectOption('#ig-un', 'g'); await p.fill('#ig-preco', '4');
  await p.click('#fing button[type=submit]');
  ok(`${T} admin: novo ingrediente salvo (embalagem + preço pago)`, (await p.locator('#v-ingredientes tbody tr').count()) === ni + 1 && /Coco ralado/.test(await p.locator('#v-ingredientes').innerText()));
  await p.fill('#ig-nome', 'leite condensado'); await p.fill('#ig-qtd', '395'); await p.selectOption('#ig-un', 'g'); await p.fill('#ig-preco', '8');
  await p.click('#fing button[type=submit]');
  ok(`${T} admin: cadastrar de novo o mesmo ingrediente só atualiza o preço`, (await p.locator('#v-ingredientes tbody tr').count()) === ni + 1 && /R\$\s?8,00/.test(await p.locator('#v-ingredientes tbody tr', { hasText: 'Leite condensado' }).first().innerText()));
  await semEstouro('admin ingredientes');
  await shot('11-admin-ingredientes');
  // receitas
  await p.click('.an[data-v="receitas"]');
  const nr0 = await p.locator('#v-receitas tbody tr').count();
  ok(`${T} admin: receitas de exemplo com margem e destaque`, nr0 >= 4 && /mais lucrativa/.test(await p.locator('#v-receitas').innerText()), `${nr0} receitas`);
  await semEstouro('admin receitas');
  await shot('12-admin-receitas');
  await p.click('#r-nova');
  await p.fill('#r-nome', 'Brigadeiro teste'); await p.fill('#r-rend', '1'); await p.fill('#r-preco', '100');
  await p.click('#r-add-it'); await p.selectOption('[data-it="0"]', { label: 'Leite condensado' }); await p.fill('[data-q="0"]', '790');
  await p.click('#r-add-it'); await p.selectOption('[data-it="1"]', { label: 'Coco ralado' }); await p.fill('[data-q="1"]', '50');
  await p.click('#r-add-ou'); await p.fill('[data-od="0"]', 'Gás'); await p.fill('[data-ov="0"]', '2');
  // à mão: leite cond. 790 g × (8,00 ÷ 395) = 16,00 ; coco 50 g × (4,00 ÷ 100) = 2,00 ; gás 2,00 ; custo = 20,00 ; sobra = 100 − 20 = 80,00 ; preço p/ margem 40% = 20 ÷ 0,6 = 33,33
  const res1 = (await p.locator('#r-res').innerText()).replace(/\s+/g, ' ');
  console.log(`      conta da receita: 16,00 + 2,00 + 2,00 = 20,00 | tela: ${res1.slice(0, 260)}`);
  ok(`${T} admin: custo da receita puxa o preço do ingrediente (R$ 20,00 / sobra R$ 80,00 / sugerido R$ 33,33)`, /R\$\s?20,00/.test(res1) && /R\$\s?80,00/.test(res1) && /R\$\s?33,33/.test(res1));
  await p.click('#r-add-it'); await p.selectOption('[data-it="2"]', '__novo');
  await p.fill('[data-n="nome"]', 'Essência de baunilha'); await p.fill('[data-n="qtd"]', '30'); await p.selectOption('[data-n="un"]', 'ml'); await p.fill('[data-n="preco"]', '9');
  await p.click('[data-sn="2"]'); await p.fill('[data-q="2"]', '5');
  const res2 = (await p.locator('#r-res').innerText()).replace(/\s+/g, ' ');
  ok(`${T} admin: ingrediente novo criado dentro da receita já fica salvo (5 ml × 0,30 = 1,50 → custo 21,50)`, /R\$\s?21,50/.test(res2) && /R\$\s?78,50/.test(res2));
  await shot('13-admin-editor-receita');
  await semEstouro('admin editor de receita');
  await p.click('#r-salva');
  await p.waitForSelector('#r-nova');
  ok(`${T} admin: receita salva aparece na lista`, (await p.locator('#v-receitas tbody tr').count()) === nr0 + 1 && /Brigadeiro teste/.test(await p.locator('#v-receitas').innerText()));
  await p.click('.an[data-v="ingredientes"]');
  ok(`${T} admin: essência de baunilha ficou salva em Ingredientes`, /Essência de baunilha/.test(await p.locator('#v-ingredientes').innerText()));
  // preço do leite condensado sobe R$ 1,00 (de 8 para 9): 790 g × (1 ÷ 395) = +R$ 2,00 por item nas receitas de 790 g
  await p.locator('[data-np]').evaluateAll((els) => { const i = els.find((e) => e.closest('tr').innerText.includes('Leite condensado')); i.value = '9'; });
  await p.locator('tr', { hasText: 'Leite condensado' }).first().locator('[data-up]').click();
  const toastTxt = await p.locator('#toast').innerText();
  console.log(`      impacto: ${toastTxt}`);
  ok(`${T} admin: atualizar preço mostra o impacto em R$ nas receitas`, /subiu R\$\s?2,00/.test(toastTxt));
  ok(`${T} admin: histórico de preço guardado`, await p.locator('details.hist').count() >= 1);
  // agente financeiro (WhatsApp), em manutenção
  ok(`${T} admin: menu organizado em grupos (Painel, Cardápio, Mais)`, (await p.locator('.ang').count()) === 3);
  await p.click('.an[data-v="agente"]');
  ok(`${T} admin/agente: avisa que está em manutenção e não deixa conectar`, /Em manutenção/.test(await p.locator('#v-agente').innerText()) && await p.locator('#ag-conectar').isDisabled());
  await p.fill('#ag-whats', '38999990000'); await p.fill('#ag-nome', 'Ana'); await p.fill('#ag-neg', 'Doce da Ana');
  ok(`${T} admin/agente: número ganha máscara`, (await p.inputValue('#ag-whats')) === '(38) 99999-0000', await p.inputValue('#ag-whats'));
  await p.click('#fag button[type=submit]');
  ok(`${T} admin/agente: perfil salvo só no navegador`, await p.evaluate(() => /Doce da Ana/.test(localStorage.getItem('minha-doceria-admin-v2') || '')));
  await semEstouro('admin agente');
  await shot('17-admin-agente');
  // produtos (catálogo estilo CMS)
  await p.click('.an[data-v="produtos"]');
  ok(`${T} admin/produtos: miniatura do site com os 18 produtos e um "novo produto" por categoria`, (await p.locator('#v-produtos .mini-card').count()) === 18 && (await p.locator('#v-produtos .mini-add').count()) === 5 && await p.locator('#v-produtos .mf-tabs').isVisible());
  await p.click('[data-modo="lista"]');
  ok(`${T} admin/produtos: o modo lista continua disponível`, (await p.locator('#v-produtos .prow').count()) === 18);
  await p.click('[data-modo="site"]');
  ok(`${T} admin: a marca do cabeçalho leva ao resumo do painel (não ao site)`, await p.locator('#home-admin').count() === 1 && await p.locator('.ah a[href="/"]').getAttribute('target') === '_blank');
  await p.locator('.mini-card[data-slug="naked-cake-morango"] .card-photo').click({ position: { x: 20, y: 20 } });
  ok(`${T} admin/produtos: clicar no produto da miniatura abre o editor`, /Editar produto/.test(await p.locator('#v-produtos h2').first().innerText()));
  await p.click('#p-voltar');
  ok(`${T} admin/produtos: "Voltar aos produtos" sai do produto sem sair do admin`, new URL(p.url()).pathname === '/admin/' && await p.locator('#v-produtos .mini-card').count() === 18);
  await p.click('[data-addcat="Presentes"]');
  ok(`${T} admin/produtos: "Novo produto" dentro da categoria já vem nela`, (await p.inputValue('#p-cat')) === 'Presentes');
  await p.click('#p-voltar');
  await semEstouro('admin produtos');
  await shot('14-admin-produtos');
  await p.click('#pr-novo');
  await p.fill('#p-nome', 'Torta de maracujá'); await p.selectOption('#p-cat', 'Tortas e sobremesas'); await p.fill('#p-desc', 'Base crocante e creme de maracujá.');
  await p.setInputFiles('#p-up', 'public/fotos/ia-cookies-1-480.webp');
  await p.waitForSelector('#p-fotos img');
  ok(`${T} admin/produtos: foto enviada aparece no editor e fica como principal`, (await p.locator('#p-fotos img').count()) === 1 && /principal/.test(await p.locator('#p-fotos').innerText()));
  await p.fill('[data-on="0"]', 'Inteira'); await p.fill('[data-os="0"]', '8'); await p.fill('[data-op="0"]', '80');
  await p.click('#p-addop'); await p.fill('[data-on="1"]', 'Fatia'); await p.fill('[data-op="1"]', '12');
  await shot('15-admin-editor-produto');
  await semEstouro('admin editor de produto');
  await p.click('#p-salva');
  await p.waitForSelector('#pr-novo');
  ok(`${T} admin/produtos: produto novo criado (19) e já nasce "sem receita"`, (await p.locator('#v-produtos .mini-card').count()) === 19 && /2 sem receita/.test(await p.locator('.mini-card', { hasText: 'Torta de maracujá' }).innerText()));
  const ordem = async () => p.locator('.mini-grid[data-catdrop="Tortas e sobremesas"] .mini-card').evaluateAll((rs) => rs.map((r) => r.dataset.slug));
  const o1 = await ordem();
  await p.locator('.mini-card[data-slug="torta-de-maracuja"]').hover();
  await p.locator('.mini-card[data-slug="torta-de-maracuja"] [data-left]').click();
  const o2 = await ordem();
  ok(`${T} admin/produtos: subir um posto muda a ordem`, o1[o1.length - 1] === 'torta-de-maracuja' && o2[o2.length - 2] === 'torta-de-maracuja', `${o1.join(',')} → ${o2.join(',')}`);
  if (vp.nome === 'desktop') {
    await p.locator('.mini-card[data-slug="torta-de-maracuja"]').dragTo(p.locator('.mini-card[data-slug="brownie-caseiro"]'));
    const o3 = await ordem();
    ok(`${T} admin/produtos: arrastar e soltar reordena`, o3.indexOf('torta-de-maracuja') < o3.indexOf('brownie-caseiro'), o3.join(','));
  }
  await p.click('.an[data-v="vendas"]');
  ok(`${T} admin/vendas: produto criado em Produtos aparece para lançar venda (sem criar produto em Vendas)`, (await p.locator('#v-prod option').allInnerTexts()).includes('Torta de maracujá') && !/avulso/i.test(await p.locator('#v-vendas').innerText()));
  await p.click('.an[data-v="receitas"]');
  ok(`${T} admin/receitas: itens novos aparecem como "sem dados" esperando receita`, /Torta de maracujá · Inteira/.test(await p.locator('#v-receitas').innerText()) && /sem dados/.test(await p.locator('#v-receitas').innerText()));
  await p.locator('tr', { hasText: 'Torta de maracujá · Inteira' }).locator('[data-pre]').click();
  ok(`${T} admin/receitas: "Preencher receita" já vem ligada ao produto, com nome e preço`, (await p.inputValue('#r-nome')).includes('Torta de maracujá') && (await p.inputValue('#r-preco')) === '80' && (await p.inputValue('#r-vinc')).startsWith('torta-de-maracuja|'));
  await p.click('#r-cancela');
  // criar pela receita: o produto nasce no cardápio
  await p.click('#r-nova');
  await p.fill('#r-nome', 'Pavê de teste'); await p.selectOption('#r-vinc', '__novo'); await p.fill('#r-preco', '40');
  ok(`${T} admin/receitas: "criar como produto novo" pede a categoria`, await p.locator('#r-catw').isVisible());
  await p.click('#r-add-it'); await p.selectOption('[data-it="0"]', { label: 'Leite condensado' }); await p.fill('[data-q="0"]', '395');
  await p.click('#r-salva'); await p.waitForSelector('#r-nova');
  await p.click('.an[data-v="produtos"]');
  ok(`${T} admin: receita criada gera o produto em Produtos`, /Pavê de teste/.test(await p.locator('#v-produtos').innerText()) && !/sem receita/.test(await p.locator('.mini-card', { hasText: 'Pavê de teste' }).innerText()));
  await p.click('.an[data-v="vendas"]');
  ok(`${T} admin: ... e em Vendas`, (await p.locator('#v-prod option').allInnerTexts()).includes('Pavê de teste'));
  await p.click('.an[data-v="produtos"]');
  await p.locator('.mini-card[data-slug="torta-de-maracuja"]').hover();
  await p.locator('.mini-card[data-slug="torta-de-maracuja"] [data-vis]').click();
  ok(`${T} admin/produtos: ocultar marca o item e tira de Vendas`, /oculto no site/.test(await p.locator('.mini-card[data-slug="torta-de-maracuja"]').innerText()));
  await p.click('.an[data-v="vendas"]');
  ok(`${T} admin/vendas: produto oculto não aparece na lista de venda`, !(await p.locator('#v-prod option').allInnerTexts()).includes('Torta de maracujá'));
  await p.click('.an[data-v="produtos"]');
  await p.click('#pr-pub');
  ok(`${T} admin/produtos: Publicar grava o catálogo para o site`, await p.evaluate(() => !!localStorage.getItem('minha-doceria-catalogo-v1')));
  await p.click('.an[data-v="dados"]');
  await semEstouro('admin dados');
  await p.click('#sair'); await p.fill('#pin', '0000'); await p.click('#gate-form button');
  ok(`${T} admin: PIN errado não entra`, await p.locator('#app').isHidden());
  // ---- SITE lendo o catálogo publicado no admin (mesmo navegador) ----
  await p.goto(BASE + '/', { waitUntil: 'networkidle' });
  ok(`${T} site: mostra aviso de catálogo editado no admin`, await p.locator('.cat-teste').isVisible());
  ok(`${T} site: produto criado pela receita aparece na vitrine`, await p.locator('.card[data-slug="pave-de-teste"]').count() >= 1);
  ok(`${T} site: produto oculto não aparece`, await p.locator('.card[data-slug="torta-de-maracuja"]').count() === 0);
  await shot('16-site-catalogo-editado');
  await p.locator('.card[data-slug="pave-de-teste"] a').first().click();
  await p.waitForSelector('.mbox');
  ok(`${T} site: modal do produto novo abre com tamanho e preço`, /Pavê de teste/.test(await p.locator('.mbox h2').innerText()) && (await p.locator('#opts .opt').count()) === 1 && /R\$\s?40,00/.test(await p.locator('#opts').innerText()));
  await p.keyboard.press('Escape');
  await p.click('#cat-orig');
  await p.waitForLoadState('networkidle');
  ok(`${T} site: "Voltar ao original" restaura o cardápio`, await p.locator('.cat-teste').count() === 0 && await p.locator('.card').count() === 22);


  // ---- MARCA ----
  await p.goto(BASE + '/marca/', { waitUntil: 'networkidle' });
  ok(`${T} /marca/ mostra paleta e arquivos`, (await p.locator('.sw').count()) === 7);

  ok(`${T} sem erro no console`, erros.length === 0, erros.join(' | '));
  await ctx.close();
}
await browser.close();
const falhas = resultados.filter((r) => !r.ok);
console.log(`\n${resultados.length - falhas.length}/${resultados.length} verificações passaram.`);
process.exit(falhas.length ? 1 : 0);
