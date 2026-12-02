// Página /marca/: identidade do modelo "Minha Doceria" (entregue junto com o site).
export function marcaPage({ loja, VER, spriteSvg, icon, logoHtml, markSvg, head }) {
  const cores = [['Cacau', '#4A2A1E', 'Botões e algumas palavras'], ['Morango', '#CF3A5D', 'Botões e destaques'], ['Morango vivo', '#E5456B', 'Detalhes e ícones'], ['Rosa chiclete', '#FFD3DE', 'Selo da marca e fundos'], ['Branco rosado', '#FFFAFB', 'Fundo do site'], ['Dourado', '#E8B54A', 'Selos e promoções'], ['Menta', '#DDF2E4', 'Frete e confirmações']];
  const sw = cores.map(([n, h, u]) => `<div class="sw"><i style="background:${h}"></i><b>${n}</b><span>${h}</span><small>${u}</small></div>`).join('');
  return `${head({ titulo: `Marca — ${loja.nome}`, desc: 'Identidade visual do modelo Minha Doceria.', url: '/marca/', og: '/og/home.jpg', noindex: true })}
<body class="marca">${spriteSvg}
<header class="wrap mh"><a href="/" class="btn btn-ghost btn-sm">${icon('arrowl')}Voltar ao site</a><span class="kicker">Identidade visual · modelo de demonstração</span></header>
<main class="wrap mm">
  <section class="m-hero">${logoHtml({ cls: 'logo-hero logo-big', anim: true })}<p class="lead">Marca criada para o modelo “Minha Doceria”. Acompanha o site, o cardápio e os materiais do cliente. Passe o mouse na logo para ver a animação de novo.</p></section>
  <section><h2>Versões</h2><div class="m-vers">
    <div class="vr" style="background:#FFFAFB">${logoHtml({ cls: 'logo-lg' })}<small>Fundo branco rosado</small></div>
    <div class="vr" style="background:#FFD3DE">${logoHtml({ cls: 'logo-lg' })}<small>Fundo rosa</small></div>
    <div class="vr" style="background:#CF3A5D">${logoHtml({ cls: 'logo-lg logo-white' })}<small style="color:#FFE3EA">Fundo morango</small></div>
    <div class="vr" style="background:#fff">${markSvg({ cls: 'mark-solo' })}<small>Só a marca (ícone, perfil de rede social)</small></div></div></section>
  <section><h2>Cores</h2><div class="m-sw">${sw}</div></section>
  <section><h2>Tipografia</h2><div class="m-type">
    <div><small>Títulos · Fraunces 800</small><p class="t1">Doces que dão vontade de pedir</p></div>
    <div><small>Texto · Manrope</small><p class="t2">Escolha, confira o tamanho em 3D e envie o pedido pelo WhatsApp.</p></div>
    <div><small>Assinatura · Pacifico (só no “Minha” da logo)</small><p class="t3">Minha</p></div></div></section>
  <section><h2>Uso e tom de voz</h2><ul class="m-uso"><li>Área livre ao redor da logo: pelo menos a altura da cereja.</li><li>Tamanho mínimo do lockup completo: 120 px de largura. Abaixo disso, use só a marca.</li><li>Tom: acolhedor, direto e gostoso. Frases curtas, sem exagero e sem prometer o que a cozinha não entrega.</li><li>As animações são leves e desligam para quem prefere movimento reduzido. A foto do doce continua sendo a estrela.</li></ul></section>
  <section><h2>Arquivos</h2><p><a class="btn btn-primary" href="/marca/logo-marca.svg" download>${icon('download')}Marca em SVG</a> <a class="btn btn-ghost" href="/favicon.svg" download>${icon('download')}Favicon SVG</a></p><p class="nota">O lockup com o nome usa as fontes do site (Fraunces e Pacifico). Para impressão, peça a versão com o texto convertido em curvas ao final da personalização.</p></section>
  <p class="nota">${loja.aviso_demo}</p>
</main>
<script>(function(){var e=document.querySelector('.logo-anim');if(!e||matchMedia('(prefers-reduced-motion: reduce)').matches)return;function p(){e.classList.remove('play');void e.offsetWidth;e.classList.add('play')}p();var t=Date.now();e.addEventListener('mouseenter',function(){if(Date.now()-t>3500){t=Date.now();p()}})})();</script>
</body></html>`.replace('</head>', `<link rel="stylesheet" href="/assets/marca.css?v=${VER}"></head>`);
}
