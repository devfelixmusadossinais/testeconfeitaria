// Casca HTML do painel /admin/. A lógica fica em admin.js (dados no localStorage do navegador).
export function adminPage({ loja, VER, spriteSvg, icon, head, logoHtml, produtos }) {
  const grupos = [
    ['Painel', [['resumo', 'chart', 'Resumo'], ['vendas', 'cart', 'Vendas'], ['gastos', 'tag', 'Gastos'], ['invest', 'box', 'Investimentos']]],
    ['Cardápio', [['produtos', 'store', 'Produtos'], ['ingredientes', 'cookie', 'Ingredientes'], ['receitas', 'cake', 'Receitas']]],
    ['Mais', [['agente', 'whatsapp', 'Agente'], ['dados', 'download', 'Dados']]],
  ];
  let primeiro = true;
  const nav = grupos.map(([g, itens]) => `<span class="ang" role="group" aria-label="${g}"><small>${g}</small>${itens.map(([id, ic, nome]) => { const h = `<button type="button" class="an${primeiro ? ' on' : ''}" data-v="${id}">${icon(ic)}<span>${nome}</span></button>`; primeiro = false; return h; }).join('')}</span>`).join('');
  const cat = JSON.stringify(produtos).replace(/</g, '\\u003c');
  return `${head({ titulo: `Painel financeiro — ${loja.nome}`, desc: 'Painel financeiro interno.', url: '/admin/', og: '/og/home.jpg', noindex: true, extra: `<link rel="stylesheet" href="/assets/admin.css?v=${VER}">` })}
<body class="admin">${spriteSvg}
<main id="gate" class="gate"><div class="gate-box">${logoHtml({ cls: 'logo-gate' })}<h1>Painel da doceria</h1><p id="gate-msg">Crie um PIN de 4 a 8 dígitos para proteger este painel neste aparelho.</p>
  <form id="gate-form"><label class="sr" for="pin">PIN</label><input id="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" autocomplete="off" placeholder="••••" required><button class="btn btn-primary btn-lg" type="submit">${icon('lock')}<span id="gate-btn">Criar PIN e entrar</span></button></form>
  <p class="aviso">Proteção básica, guardada só neste navegador. Não substitui um login de verdade (previsto para a versão com nuvem).</p></div></main>
<div id="app" hidden>
  <header class="ah"><div class="wrap ah-in"><button type="button" class="brand" id="home-admin" aria-label="Ir para o resumo do painel">${logoHtml({ cls: 'logo-sm' })}</button><span class="ah-t">Painel financeiro</span><a class="btn btn-ghost btn-sm" href="/" target="_blank" rel="noopener">Ver o site</a><button type="button" class="btn btn-ghost btn-sm" id="sair">Sair</button></div>
    <div class="wrap"><nav class="anav" aria-label="Seções">${nav}</nav></div></header>
  <div class="wrap"><div class="bar-per" id="bar-per"></div></div>
  <main class="wrap am">
    <section id="v-resumo" class="av"></section><section id="v-vendas" class="av" hidden></section><section id="v-gastos" class="av" hidden></section>
    <section id="v-invest" class="av" hidden></section><section id="v-produtos" class="av" hidden></section><section id="v-ingredientes" class="av" hidden></section><section id="v-receitas" class="av" hidden></section><section id="v-agente" class="av" hidden></section><section id="v-dados" class="av" hidden></section>
    <p class="aviso topo">${icon('info')}<span>Os dados ficam só neste navegador (não vão para servidor). Faça backup em “Dados”. A versão com nuvem, login e o robô do WhatsApp vem depois.</span></p>
  </main>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script id="cat-data" type="application/json">${cat}</script>
<script src="/assets/admin.js?v=${VER}" defer></script></body></html>`;
}
