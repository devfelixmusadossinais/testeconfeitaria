// Build estático: lê dados/*.json e gera dist/ (home, /produto/<slug>/, /calibrar/, sitemap, etc.).
// Uso: node scripts/build.mjs   (Netlify: build command "npm run build", publish directory "dist")
import fs from 'node:fs';
import path from 'node:path';
import sharp from 'sharp';
import { icon, spriteSvg } from '../src/icons.mjs';
import { heroCakeSvg } from '../src/hero-cake.mjs';

const raiz = path.resolve(import.meta.dirname, '..');
const dist = path.join(raiz, 'dist');
const loja = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/loja.json'), 'utf8'));
const cat = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/produtos.json'), 'utf8'));
const { produtos, complementos, order_bump } = cat;
const ped = loja.pedido;
const T = loja.textos;
const VER = Date.now().toString(36);

const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const fotoExiste = (src) => fs.existsSync(path.join(raiz, 'public/fotos', `${src}-480.webp`));
const bySlug = Object.fromEntries(produtos.map((p) => [p.slug, p]));
const menorPreco = (p) => Math.min(...p.opcoes.map((o) => o.preco));
const infoOpcao = (p, o) => {
  const partes = [];
  if (o.diametro_cm) partes.push(`Ø ${o.diametro_cm} cm`);
  if (o.porcoes) partes.push(`serve ${o.porcoes}`);
  return partes.join(' · ');
};

// ---------- fotos ----------
function img(f, { cls = '', sizes = '(max-width:760px) 50vw, 25vw', eager = false, alt } = {}) {
  const a = esc(alt ?? f.alt ?? '');
  return `<img class="${cls}" src="/fotos/${f.src}-480.webp" srcset="/fotos/${f.src}-480.webp 480w, /fotos/${f.src}-960.webp 960w" sizes="${sizes}" width="480" height="480" alt="${a}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}
function placeholder(p, cls = '') {
  return `<div class="foto-falta ${cls}" role="img" aria-label="Foto de ${esc(p.nome)} a incluir"><span class="mono">FOTO A INCLUIR</span><b>${esc(p.nome)}</b></div>`;
}
const fotosOk = (p) => p.fotos.filter((f) => fotoExiste(f.src));

// ---------- layout ----------
const head = ({ titulo, desc, url, og, extra = '', noindex = false }) => `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${loja.url_site}${url}">`}
<meta name="theme-color" content="#17110E">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="${esc(loja.nome)}">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${loja.url_site}${url}">
<meta property="og:image" content="${loja.url_site}${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="preload" href="/fonts/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="stylesheet" href="/assets/styles.css?v=${VER}">
${extra}
</head>`;

const topbar = `<div class="topbar mono"><span>${icon('truck')}${esc(T.aviso_topo)}</span><span class="sep" aria-hidden="true"></span><span>${icon('pix')}${esc(T.aviso_topo_2)}</span></div>`;

const header = `<header class="site-header"><div class="wrap hd">
  <a class="logo" href="/" aria-label="${esc(loja.nome)} — início"><span class="logo-mark">${icon('cake')}</span><span>${esc(loja.nome)}</span></a>
  <form class="search" role="search" action="/" onsubmit="return false"><label class="sr" for="q">Buscar no cardápio</label>${icon('search')}<input id="q" type="search" placeholder="Buscar bolo, brigadeiro, ovo…" autocomplete="off"></form>
  <nav class="nav" aria-label="Principal"><a href="/#cardapio" class="nav-link mono">Cardápio</a><a href="/#como" class="nav-link mono">Como funciona</a>
  <button class="cart-btn" id="open-cart" type="button" aria-label="Abrir sacola">${icon('cart')}<span class="cart-label">Sacola</span><b id="cart-count" aria-live="polite">0</b></button></nav>
</div></header>`;

const footer = `<footer class="site-footer"><div class="wrap ft">
  <div><div class="logo logo-foot"><span class="logo-mark">${icon('cake')}</span><span>${esc(loja.nome)}</span></div><p>${esc(loja.slogan)}</p></div>
  <div class="mono ft-col"><span>Atendimento</span><p>${esc(loja.horario_funcionamento)}<br>${esc(loja.cidade)}</p></div>
  <div class="mono ft-col"><span>Aviso</span><p class="ft-demo">${esc(loja.aviso_demo)}</p></div>
</div></footer>`;

const drawer = `<div class="overlay" id="overlay" hidden></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" aria-hidden="true">
  <div class="drawer-hd"><h2 id="drawer-title">Sua sacola</h2><button type="button" class="icon-btn" id="close-cart" aria-label="Fechar sacola">${icon('x')}</button></div>
  <div class="drawer-body" id="cart-body"></div><div class="drawer-ft" id="cart-foot"></div>
</aside><div class="toast" id="toast" role="status" aria-live="polite"></div>`;

const clientData = () => ({
  pedido: ped, whatsapp: loja.whatsapp, nomeLoja: loja.nome, complementos, order_bump,
  produtos: produtos.map((p) => ({
    slug: p.slug, nome: p.nome, opcoes: p.opcoes.map((o) => ({ nome: o.nome, preco: o.preco })), complementos: p.complementos || [],
    thumb: fotosOk(p)[0] ? `/fotos/${fotosOk(p)[0].src}-480.webp` : null,
  })),
});

function pagina(opts, bodyMain, scripts = '') {
  const data = JSON.stringify(clientData()).replace(/</g, '\\u003c');
  return `${head(opts)}<body>${spriteSvg()}<a class="skip" href="#main">Pular para o conteúdo</a>${topbar}${header}<main id="main">${bodyMain}</main>${footer}${drawer}
<script id="data" type="application/json">${data}</script>${scripts}<script src="/assets/app.js?v=${VER}" defer></script></body></html>`;
}

// ---------- cards ----------
function card(p) {
  const fs_ = fotosOk(p);
  const a = fs_[0], b = fs_[1];
  const tem3d = !!p.modelo3d;
  const op = p.opcoes[p.opcao_padrao ?? 0];
  const media = a
    ? `${img(a, { cls: 'm1' + (a.render ? ' is-render' : '') })}${b ? img(b, { cls: 'm2' + (b.render ? ' is-render' : '') }) : ''}`
    : placeholder(p);
  return `<article class="card" data-cat="${esc(p.categoria)}" data-nome="${esc((p.nome + ' ' + p.descricao + ' ' + p.categoria).toLowerCase())}" data-preco="${menorPreco(p)}" data-3d="${tem3d ? 1 : 0}" data-ordem="${produtos.indexOf(p)}">
  <a class="card-link" href="/produto/${p.slug}/">
    <div class="card-media${a && a.render ? ' on-render' : ''}">${media}
      ${tem3d ? `<span class="badge b3d mono">${icon('cube')}3D</span>` : ''}${p.destaque ? `<span class="badge bdest mono">${esc(p.destaque)}</span>` : ''}</div>
    <div class="card-body"><span class="mono kicker">${esc(p.categoria)}</span><h3>${esc(p.nome)}</h3>
      <p class="card-meta mono">${esc(infoOpcao(p, op) || op.nome)}</p>
      <div class="card-price"><span class="mono">a partir de</span><b>${brl(menorPreco(p))}</b></div></div>
  </a></article>`;
}

// ---------- home ----------
function home() {
  const etapas = T.etapas.map((e, i) => `<li class="etapa"><span class="etapa-ic">${icon(e.icone)}</span><span class="mono etapa-n">0${i + 1}</span><b>${esc(e.titulo)}</b><span class="etapa-t">${esc(e.texto)}</span></li>`).join('');
  const chips = ['Todos', ...cat.categorias, 'Em 3D'].map((c, i) => `<button type="button" class="chip mono${i === 0 ? ' on' : ''}" data-filtro="${esc(c)}" aria-pressed="${i === 0}">${esc(c)}</button>`).join('');
  const main = `
<section class="hero" id="hero" aria-label="Apresentação">
  <div class="hero-track"><div class="hero-sticky"><div class="wrap hero-grid">
    <div class="hero-copy">
      <p class="mono kicker gold">${esc(T.hero_rotulo)}</p>
      <h1>${esc(T.hero_titulo)}</h1>
      <p class="lead">${esc(T.hero_texto)}</p>
      <div class="hero-cta"><a class="btn btn-primary" href="#cardapio">Ver o cardápio${icon('arrow')}</a><a class="btn btn-ghost" href="#como">${icon('ar')}Como funciona o AR</a></div>
      <ul class="hero-nums mono"><li><b>${ped.antecedencia_horas}h</b><span>de antecedência</span></li><li><b>${ped.desconto_pix_pct}%</b><span>off no Pix</span></li><li><b>R$ ${ped.frete_gratis_acima}</b><span>frete grátis</span></li></ul>
    </div>
    <div class="hero-art">${heroCakeSvg()}<p class="mono hero-scroll" id="hero-scroll">${icon('arrow')}role para montar</p></div>
  </div></div></div>
</section>
<section class="etapas-wrap" aria-label="Como pedir"><div class="wrap"><ol class="etapas">${etapas}</ol></div></section>

<section class="catalogo wrap" id="cardapio">
  <div class="sec-hd"><div><p class="mono kicker gold">Cardápio</p><h2>Escolha pela foto, confira no 3D</h2></div>
    <label class="sort mono"><span class="sr">Ordenar</span><select id="sort"><option value="0">Destaques</option><option value="1">Menor preço</option><option value="2">Maior preço</option></select></label></div>
  <div class="chips" id="chips" role="group" aria-label="Filtrar por categoria">${chips}</div>
  <p class="mono res" id="res" aria-live="polite">${produtos.length} produtos</p>
  <div class="grid" id="grid">${produtos.map(card).join('')}</div>
  <p class="vazio" id="vazio" hidden>Nada encontrado. Tente outra busca ou outra categoria.</p>
</section>

<section class="creme" aria-label="Por que encomendar aqui"><div class="wrap trust-grid">
  <div class="trust"><span class="trust-ic">${icon('clock')}</span><b>Feito sob encomenda</b><p>Antecedência de ${ped.antecedencia_horas}h para garantir frescor.</p></div>
  <div class="trust"><span class="trust-ic">${icon('pix')}</span><b>Pix com ${ped.desconto_pix_pct}% off</b><p>Desconto aplicado na sacola.</p></div>
  <div class="trust"><span class="trust-ic">${icon('truck')}</span><b>Entrega ou retirada</b><p>Frete grátis acima de R$ ${ped.frete_gratis_acima}.</p></div>
  <div class="trust"><span class="trust-ic">${icon('whatsapp')}</span><b>Pedido no WhatsApp</b><p>Você fecha direto com a confeiteira.</p></div>
</div></section>

<section class="como" id="como"><div class="wrap como-grid">
  <div><p class="mono kicker gold">Realidade aumentada</p><h2>Veja o tamanho na sua mesa</h2>
    <p class="lead">Nos produtos com o selo 3D, toque em “Ver na minha mesa”. A câmera mostra o bolo sobre a superfície, em tamanho aproximado.</p>
    <p class="dica">${icon('info')}<span>${esc(T.dica_ar)}</span></p></div>
  <ol class="como-passos mono"><li><span>01</span>Abra um produto com selo 3D</li><li><span>02</span>Toque em “Ver modelo 3D” e gire</li><li><span>03</span>Toque em “Ver na minha mesa”</li><li><span>04</span>Compare com o espaço da festa</li></ol>
</div></section>

<section class="news" id="news"><div class="sprinkles" id="sprinkles" aria-hidden="true"></div><div class="wrap news-in">
  <div><h2>${esc(T.newsletter_titulo)}</h2><p>${esc(T.newsletter_texto)}</p></div>
  <form id="news-form" class="news-form"><label class="sr" for="news-email">E-mail</label><input id="news-email" type="email" placeholder="seu@email.com" required><button class="btn btn-primary" type="submit">Quero receber</button></form>
</div></section>`;
  const ld = { '@context': 'https://schema.org', '@type': 'Bakery', name: loja.nome, description: loja.slogan, url: loja.url_site, address: { '@type': 'PostalAddress', addressLocality: 'Montes Claros', addressRegion: 'MG', addressCountry: 'BR' } };
  return pagina({ titulo: `${loja.nome} — ${loja.slogan}`, desc: 'Bolos, docinhos e ovos de colher com modelo 3D e realidade aumentada. Escolha, veja o tamanho na sua mesa e encomende pelo WhatsApp.', url: '/', og: '/og/home.jpg', extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>` }, main);
}

// ---------- produto ----------
function produtoPage(p) {
  const f = fotosOk(p);
  const op0 = p.opcoes[p.opcao_padrao ?? 0];
  const tem3d = !!p.modelo3d;
  const palco = f.length
    ? f.map((x, i) => `<div class="slide${i === 0 ? ' on' : ''}${x.render ? ' on-render' : ''}" data-i="${i}">${img(x, { eager: i === 0, sizes: '(max-width:900px) 100vw, 55vw' })}</div>`).join('')
    : `<div class="slide on">${placeholder(p, 'grande')}</div>`;
  const thumbs = f.length > 1 ? `<div class="thumbs">${f.map((x, i) => `<button type="button" class="thumb${i === 0 ? ' on' : ''}" data-i="${i}" aria-label="Foto ${i + 1}">${img(x, { sizes: '96px' })}</button>`).join('')}</div>` : '';
  const m = p.modelo3d;
  const dados3d = tem3d ? esc(JSON.stringify({ src: m.arquivo, prop: m.proporcao_corpo, ph: m.proporcao_altura_corpo || 1, opcoes: p.opcoes.map((o) => ({ s: o.ar_escala, d: o.diametro_cm, h: o.altura_cm })), alt: `${p.nome} em 3D` })) : '';
  const opcoes = p.opcoes.map((o, i) => `<button type="button" class="opt${i === (p.opcao_padrao ?? 0) ? ' on' : ''}" role="radio" aria-checked="${i === (p.opcao_padrao ?? 0)}" data-i="${i}"><b>${esc(o.nome)}</b><span class="mono">${esc(infoOpcao(p, o))}</span><em>${brl(o.preco)}</em></button>`).join('');
  const rel = (p.relacionados || []).map((s) => bySlug[s]).filter(Boolean).slice(0, 4);
  const comps = (p.complementos || []).map((id) => complementos.find((c) => c.id === id)).filter(Boolean);
  const main = `
<div class="wrap prod">
  <nav class="crumbs mono" aria-label="Você está em"><a href="/">Início</a>${icon('arrow')}<a href="/#cardapio">${esc(p.categoria)}</a>${icon('arrow')}<span aria-current="page">${esc(p.nome)}</span></nav>
  <div class="prod-grid">
    <div class="galeria">
      <div class="palco" id="palco">${palco}<div class="viewer" id="viewer" hidden></div></div>
      ${thumbs}
      ${tem3d ? `<div class="acoes3d" id="acoes3d" data-3d="${dados3d}">
        <button type="button" class="btn btn-ghost" id="btn-3d">${icon('cube')}<span>Ver modelo 3D</span></button>
        <button type="button" class="btn btn-ghost" id="btn-ar">${icon('ar')}<span>Ver na minha mesa</span></button></div>
        <p class="dica">${icon('info')}<span>${esc(T.dica_ar)}</span></p>
        ${m.calibrado ? '' : `<p class="mono nota-cal">${icon('ruler')}Escala do AR em ajuste (calibração pendente). O tamanho mostrado é aproximado.</p>`}
        ${f[0] && f[0].render ? `<p class="mono nota-cal">${icon('camera')}Imagem gerada a partir do modelo 3D, até existir a foto real.</p>` : ''}` : ''}
    </div>
    <div class="info">
      <p class="mono kicker gold">${esc(p.categoria)}${p.destaque ? ` · ${esc(p.destaque)}` : ''}</p>
      <h1>${esc(p.nome)}</h1>
      <p class="lead">${esc(p.descricao)}</p>
      <div class="specs mono" id="specs"><div><span>Preço</span><b id="sp-preco">${brl(op0.preco)}</b></div>${op0.diametro_cm ? `<div><span>Diâmetro</span><b id="sp-d">${op0.diametro_cm} cm</b></div>` : ''}${op0.altura_cm ? `<div><span>Altura</span><b id="sp-h">${op0.altura_cm} cm</b></div>` : ''}<div><span>Serve</span><b id="sp-s">${op0.porcoes}</b></div></div>
      <p class="lbl mono">Tamanho</p><div class="opts" id="opts" role="radiogroup" aria-label="Tamanho">${opcoes}</div>
      <div class="linha-qty"><div><p class="lbl mono">Quantidade</p><div class="qty"><button type="button" id="q-" aria-label="Diminuir">${icon('minus')}</button><span id="qv">1</span><button type="button" id="q+" aria-label="Aumentar">${icon('plus')}</button></div></div></div>
      <label class="lbl mono" for="recado">Recado ou observação</label><textarea id="recado" rows="2" placeholder="Ex.: escrever “Parabéns, Ana!” no bolo"></textarea>
      <button type="button" class="btn btn-primary btn-lg" id="add-cart" data-slug="${p.slug}">${icon('cart')}<span id="add-label">Adicionar à sacola · ${brl(op0.preco)}</span></button>
      <ul class="confianca"><li>${icon('clock')}<span><b>Encomenda com ${ped.antecedencia_horas}h</b> de antecedência</span></li><li>${icon('pix')}<span><b>Pix com ${ped.desconto_pix_pct}% off</b> na sacola</span></li><li>${icon('truck')}<span><b>Entrega ou retirada</b>, você escolhe a data</span></li></ul>
    </div>
  </div>
  ${rel.length ? `<section class="rel" aria-labelledby="rel-t"><div class="sec-hd"><div><p class="mono kicker gold">Relacionados</p><h2 id="rel-t">Quem comprou este também levou</h2></div></div><div class="grid">${rel.map(card).join('')}</div></section>` : ''}
  ${comps.length ? `<section class="combine" aria-labelledby="comb-t"><div class="sec-hd"><div><p class="mono kicker gold">Complementos</p><h2 id="comb-t">Combine com</h2></div></div><div class="comps">${comps.map((c) => `<div class="comp"><span class="comp-ic">${icon(c.icone)}</span><div><b>${esc(c.nome)}</b><p>${esc(c.descricao)}</p></div><div class="comp-r"><b>${brl(c.preco)}</b><button type="button" class="btn btn-ghost btn-sm" data-add-comp="${c.id}">${icon('plus')}Adicionar</button></div></div>`).join('')}</div></section>` : ''}
</div>`;
  const capa = f[0] ? `/og/${p.slug}.jpg` : '/og/home.jpg';
  const ld = {
    '@context': 'https://schema.org', '@type': 'Product', name: p.nome, description: p.descricao, category: p.categoria,
    ...(f[0] ? { image: `${loja.url_site}/fotos/${f[0].src}-960.webp` } : {}),
    offers: { '@type': 'AggregateOffer', priceCurrency: 'BRL', lowPrice: menorPreco(p), highPrice: Math.max(...p.opcoes.map((o) => o.preco)), offerCount: p.opcoes.length, availability: 'https://schema.org/InStock' },
  };
  return pagina({ titulo: `${p.nome} — ${loja.nome}`, desc: `${p.descricao} A partir de ${brl(menorPreco(p))}.`, url: `/produto/${p.slug}/`, og: capa, extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>` }, main,
    `<script id="prod-data" type="application/json">${JSON.stringify({ slug: p.slug, opcoes: p.opcoes.map((o) => ({ nome: o.nome, preco: o.preco, porcoes: o.porcoes, d: o.diametro_cm || null, h: o.altura_cm || null })), padrao: p.opcao_padrao ?? 0 }).replace(/</g, '\\u003c')}</script>`);
}

// ---------- calibrar ----------
function calibrarPage() {
  const itens = produtos.filter((p) => p.modelo3d);
  const main = `<div class="wrap calib">
  <p class="mono kicker gold">Página interna · noindex</p><h1>Calibrar escala do AR</h1>
  <p class="lead">Escolha o produto e a opção. A régua ao lado do modelo mostra 20 cm. Ajuste a escala até o corpo do bolo ter o diâmetro real e copie o valor para <span class="mono">dados/produtos.json</span> (campo <span class="mono">ar_escala</span>), marcando <span class="mono">calibrado: true</span>.</p>
  <div class="calib-grid">
    <div class="calib-stage" id="calib-stage"><div class="regua" id="regua"><span class="mono">20 cm</span></div></div>
    <div class="calib-panel">
      <label class="lbl mono" for="c-prod">Produto</label><select id="c-prod">${itens.map((p) => `<option value="${p.slug}">${esc(p.nome)}</option>`).join('')}</select>
      <label class="lbl mono" for="c-op">Opção</label><select id="c-op"></select>
      <label class="lbl mono" for="c-esc">ar_escala: <b id="c-esc-v"></b></label><input id="c-esc" type="range" min="0.05" max="1" step="0.005">
      <label class="lbl mono" for="c-diam">Diâmetro real do corpo (cm)</label><input id="c-diam" type="number" min="5" max="60" step="0.5">
      <div class="calib-out mono"><span>Diâmetro do corpo com a escala atual</span><b id="c-cm">—</b>
      <span>ar_escala sugerido para o diâmetro real</span><b id="c-sug">—</b>
      <span>Trecho para colar no JSON</span><code id="c-json">—</code></div>
      <button type="button" class="btn btn-ghost" id="c-copy">${icon('check')}Copiar valor</button>
    </div>
  </div></div>`;
  const dados = JSON.stringify(itens.map((p) => ({ slug: p.slug, nome: p.nome, src: p.modelo3d.arquivo, prop: p.modelo3d.proporcao_corpo, opcoes: p.opcoes.map((o) => ({ nome: o.nome, d: o.diametro_cm, s: o.ar_escala })) }))).replace(/</g, '\\u003c');
  return pagina({ titulo: `Calibrar AR — ${loja.nome}`, desc: 'Ferramenta interna de calibração de escala do AR.', url: '/calibrar/', og: '/og/home.jpg', noindex: true }, main,
    `<script id="calib-data" type="application/json">${dados}</script>`);
}

// ---------- saída ----------
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(path.join(raiz, 'public'), dist, { recursive: true });
fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
for (const f of ['styles.css', 'app.js']) fs.copyFileSync(path.join(raiz, 'src', f), path.join(dist, 'assets', f));
const grava = (rel, txt) => { const p = path.join(dist, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, txt); };

grava('index.html', home());
for (const p of produtos) grava(`produto/${p.slug}/index.html`, produtoPage(p));
grava('calibrar/index.html', calibrarPage());
grava('404.html', pagina({ titulo: `Página não encontrada — ${loja.nome}`, desc: 'Página não encontrada.', url: '/404.html', og: '/og/home.jpg', noindex: true }, `<div class="wrap vazio-pg"><p class="mono kicker gold">Erro 404</p><h1>Essa página não existe.</h1><a class="btn btn-primary" href="/">Voltar ao cardápio</a></div>`));
grava('robots.txt', `User-agent: *\nAllow: /\nDisallow: /calibrar/\nSitemap: ${loja.url_site}/sitemap.xml\n`);
grava('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', ...produtos.map((p) => `/produto/${p.slug}/`)].map((u) => `<url><loc>${loja.url_site}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
grava('_headers', `/fotos/*\n  Cache-Control: public, max-age=31536000, immutable\n/modelos/*\n  Cache-Control: public, max-age=31536000, immutable\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/vendor/*\n  Cache-Control: public, max-age=31536000, immutable\n/calibrar/*\n  X-Robots-Tag: noindex\n`);

// imagens Open Graph 1200x630 (JPG: WhatsApp lê melhor que webp)
fs.mkdirSync(path.join(dist, 'og'), { recursive: true });
const fundo = { r: 23, g: 17, b: 14 };
async function og(nome, f) {
  const base = sharp({ create: { width: 1200, height: 630, channels: 3, background: fundo } });
  if (!f) { await base.jpeg({ quality: 82 }).toFile(path.join(dist, 'og', nome + '.jpg')); return; }
  const src = path.join(raiz, 'public/fotos', `${f.src}-960.webp`);
  const foto = await sharp(src).resize(f.render ? { height: 560, fit: 'inside' } : { width: 1200, height: 630, fit: 'cover' }).png().toBuffer();
  const m = await sharp(foto).metadata();
  await base.composite([{ input: foto, left: Math.round((1200 - m.width) / 2), top: Math.round((630 - m.height) / 2) }]).jpeg({ quality: 82 }).toFile(path.join(dist, 'og', nome + '.jpg'));
}
await og('home', { src: 'render-bolo-45', render: true });
for (const p of produtos) { const f = fotosOk(p)[0]; if (f) await og(p.slug, f); }

console.log(`Build ok: ${produtos.length} produtos → dist/ (${fs.readdirSync(path.join(dist, 'produto')).length} páginas de produto)`);
