// Casca HTML do painel /admin/. A lógica fica em admin.js (dados no localStorage do navegador).
export function adminPage({ loja, VER, spriteSvg, icon, head, logoHtml }) {
  const nav = [['resumo', 'chart', 'Resumo'], ['lanc', 'tag', 'Lançamentos'], ['sim', 'cube', 'E se…?'], ['dados', 'download', 'Dados']]
    .map(([id, ic, nome], i) => `<button type="button" class="an${i === 0 ? ' on' : ''}" data-v="${id}">${icon(ic)}<span>${nome}</span></button>`).join('');
  return `${head({ titulo: `Painel financeiro — ${loja.nome}`, desc: 'Painel financeiro interno.', url: '/admin/', og: '/og/home.jpg', noindex: true, extra: `<link rel="stylesheet" href="/assets/admin.css?v=${VER}">` })}
<body class="admin">${spriteSvg}
<main id="gate" class="gate"><div class="gate-box">${logoHtml({ cls: 'logo-gate' })}<h1>Painel da doceria</h1><p id="gate-msg">Crie um PIN de 4 a 8 dígitos para proteger este painel neste aparelho.</p>
  <form id="gate-form"><label class="sr" for="pin">PIN</label><input id="pin" type="password" inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" autocomplete="off" placeholder="••••" required><button class="btn btn-primary btn-lg" type="submit">${icon('lock')}<span id="gate-btn">Criar PIN e entrar</span></button></form>
  <p class="aviso">Proteção básica, guardada só neste navegador. Não substitui um login de verdade (previsto para a versão com nuvem).</p></div></main>
<div id="app" hidden>
  <header class="ah"><div class="wrap ah-in"><a href="/" class="brand" aria-label="Voltar ao site">${logoHtml({ cls: 'logo-sm' })}</a><span class="ah-t">Painel financeiro</span><nav class="anav" aria-label="Seções">${nav}</nav><button type="button" class="btn btn-ghost btn-sm" id="sair">Sair</button></div></header>
  <main class="wrap am">
    <p class="aviso topo">${icon('info')}<span>Os dados ficam só neste navegador (não vão para servidor). Exporte um backup em “Dados”. A versão com nuvem e login vem depois.</span></p>
    <section id="v-resumo" class="av"></section>
    <section id="v-lanc" class="av" hidden></section>
    <section id="v-sim" class="av" hidden></section>
    <section id="v-dados" class="av" hidden></section>
  </main>
</div>
<div class="toast" id="toast" role="status" aria-live="polite"></div>
<script src="/assets/admin.js?v=${VER}" defer></script></body></html>`;
}
