// Build estático: lê dados/*.json e gera dist/ (home, /produto/<slug>/, /calibrar/, /marca/, /admin/, sitemap...).
// Uso: node scripts/build.mjs   (Netlify: build command "npm run build", publish directory "dist")
import fs from 'node:fs';
import crypto from 'node:crypto';
import path from 'node:path';
import sharp from 'sharp';
import { icon, spriteSvg } from '../src/icons.mjs';
import { logoHtml, markFile, markSvg } from '../src/logo.mjs';
import { adminPage } from '../src/admin-page.mjs';
import { marcaPage } from '../src/marca-page.mjs';

const raiz = path.resolve(import.meta.dirname, '..');
const dist = path.join(raiz, 'dist');
const loja = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/loja.json'), 'utf8'));
const cat = JSON.parse(fs.readFileSync(path.join(raiz, 'dados/produtos.json'), 'utf8'));
const { produtos, complementos, order_bump } = cat;
const ped = loja.pedido, T = loja.textos;
const VER = Date.now().toString(36);
// O GLB fica em cache por 1 ano (immutable): a URL leva o hash do arquivo para o navegador baixar de novo quando o modelo muda.
const modeloUrl = (arq) => { try { return arq + '?v=' + crypto.createHash('md5').update(fs.readFileSync(path.join(raiz, 'public', arq))).digest('hex').slice(0, 10); } catch { return arq; } };

const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const slugify = (s) => s.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
const fotoExiste = (src) => fs.existsSync(path.join(raiz, 'public/fotos', `${src}-480.webp`));
const fotosOk = (p) => p.fotos.filter((f) => fotoExiste(f.src));
const cents = (n) => Math.round(n * 100) / 100;
const precoFinal = (p, o) => (p.promocao ? cents(o.preco * (1 - p.promocao.pct / 100)) : o.preco);
const menorPreco = (p) => Math.min(...p.opcoes.map((o) => precoFinal(p, o)));
const menorDe = (p) => Math.min(...p.opcoes.map((o) => o.preco));
const catIcone = { Bolos: 'cake', 'Ovos de Páscoa': 'egg', Docinhos: 'cookie', 'Tortas e sobremesas': 'pie', Presentes: 'gift' };

function img(f, { cls = '', sizes = '(max-width:760px) 50vw, 25vw', eager = false, alt } = {}) {
  return `<img class="${cls}" src="/fotos/${f.src}-480.webp" srcset="/fotos/${f.src}-480.webp 480w, /fotos/${f.src}-960.webp 960w" sizes="${sizes}" width="480" height="480" alt="${esc(alt ?? f.alt ?? '')}" ${eager ? 'fetchpriority="high"' : 'loading="lazy" decoding="async"'}>`;
}
const placeholder = (p) => `<div class="foto-falta" role="img" aria-label="Foto de ${esc(p.nome)} a incluir"><b>${esc(p.nome)}</b><span>foto a incluir</span></div>`;

// ---------- shell ----------
export const head = ({ titulo, desc, url, og, extra = '', noindex = false, css = 'styles.css' }) => `<!doctype html>
<html lang="pt-BR"><head>
<meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(titulo)}</title>
<meta name="description" content="${esc(desc)}">
${noindex ? '<meta name="robots" content="noindex,nofollow">' : `<link rel="canonical" href="${loja.url_site}${url}">`}
<meta name="theme-color" content="#FFFAFB">
<meta property="og:type" content="website"><meta property="og:locale" content="pt_BR"><meta property="og:site_name" content="${esc(loja.nome)}">
<meta property="og:title" content="${esc(titulo)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:url" content="${loja.url_site}${url}">
<meta property="og:image" content="${loja.url_site}${og}"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" href="/favicon.svg" type="image/svg+xml">
<link rel="manifest" href="/manifest.webmanifest">
<link rel="apple-touch-icon" href="/apple-touch-icon.png">
<meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="${esc(loja.nome)}">
<link rel="preload" href="/fonts/manrope-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="preload" href="/fonts/fraunces-latin-wght-normal.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="/assets/${css}?v=${VER}">${extra}
</head>`;

const topbar = `<div class="topbar"><span>${icon('truck')}${esc(T.aviso_topo)}</span><i aria-hidden="true"></i><span>${icon('pix')}${esc(T.aviso_topo_2)}</span>${ped.app_desconto_pct ? `<i aria-hidden="true" class="app-sep"></i><button type="button" class="topbar-app" id="app-link">${icon('phone')}Instale o app: ${ped.app_desconto_pct}% off</button>` : ''}</div>`;

const secoes = () => {
  const l = [];
  if (produtos.some((p) => p.promocao)) l.push({ id: 'promocoes', nome: 'Promoções', icone: 'tag' });
  for (const c of cat.categorias) if (produtos.some((p) => p.categoria === c)) l.push({ id: slugify(c), nome: c, icone: catIcone[c] || 'cake' });
  return l;
};

const header = () => `<header class="site-header"><div class="wrap hd">
  <a class="brand" href="/">${logoHtml({ cls: 'logo-sm' })}</a>
  <form class="search" role="search" onsubmit="return false"><label class="sr" for="q">Buscar no cardápio</label>${icon('search')}<input id="q" type="search" placeholder="Buscar bolo, brigadeiro, ovo…" autocomplete="off"></form>
  <div class="hd-actions"><button type="button" class="pill-btn" id="open-profile">${icon('user')}<span id="profile-label">Entrar</span></button>
  <button type="button" class="cart-btn" id="open-cart">${icon('cart')}<span class="cart-label">Sacola</span><b id="cart-count" aria-live="polite">0</b></button></div>
</div>
<nav class="tabs" aria-label="Categorias"><div class="wrap tabs-in" id="tabs">${secoes().map((s, i) => `<a href="#${s.id}" class="tab${i === 0 ? ' on' : ''}" data-sec="${s.id}">${icon(s.icone)}<span>${esc(s.nome)}</span></a>`).join('')}</div></nav></header>`;

const waveD = (() => { let d = 'M0 30c80 0 80 26 160 26'; for (let i = 0; i < 12; i++) d += i % 2 === 0 ? 's80-26 160-26' : 's80 26 160 26'; return d + 'V60H0z'; })();
const wave = (cor) => `<svg class="wave" viewBox="0 0 1440 60" preserveAspectRatio="none" aria-hidden="true"><path class="wp" fill="${cor}" d="${waveD}"/></svg>`;

const footer = () => `<footer class="site-footer">${wave('#FFD3DE')}<div class="ft-body"><div class="wrap ft">
  <div>${logoHtml({ cls: 'logo-foot' })}<p>${esc(loja.slogan)}</p></div>
  <div><p class="fh">Atendimento</p><p>${esc(loja.horario_funcionamento)}<br>${esc(loja.cidade)}</p></div>
  <div><p class="fh">Aviso</p><p>${esc(loja.aviso_demo)}</p></div>
</div></div></footer>`;

const drawer = `<div class="overlay" id="overlay" hidden></div>
<aside class="drawer" id="drawer" role="dialog" aria-modal="true" aria-labelledby="drawer-title" aria-hidden="true">
  <div class="drawer-hd"><h2 id="drawer-title">Sua sacola</h2><button type="button" class="icon-btn" id="close-cart" aria-label="Fechar sacola">${icon('x')}</button></div>
  <div class="drawer-body" id="cart-body"></div><div class="drawer-ft" id="cart-foot"></div>
</aside><div class="modal" id="modal" hidden></div><div class="toast" id="toast" role="status" aria-live="polite"></div>`;

const clientData = () => ({
  pedido: ped, whatsapp: loja.whatsapp, nomeLoja: loja.nome, complementos, order_bump,
  produtos: produtos.map((p) => {
    const m = p.modelo3d;
    return {
      slug: p.slug, nome: p.nome, categoria: p.categoria, descricao: p.descricao, destaque: p.destaque || null,
      promo: p.promocao ? { pct: p.promocao.pct, rotulo: p.promocao.rotulo } : null,
      unidade: p.unidade_porcao || 'pessoas', padrao: p.opcao_padrao ?? 0, complementos: p.complementos || [],
      fotos: fotosOk(p).map((f) => ({ src: f.src, alt: f.alt, render: !!f.render })),
      opcoes: p.opcoes.map((o) => ({ nome: o.nome, preco: precoFinal(p, o), de: p.promocao ? o.preco : null, porcoes: o.porcoes || null, d: o.diametro_cm || null, h: o.altura_cm || null, s: o.ar_escala || null, sy: o.ar_escala_altura || null })),
      modelo: m ? { src: modeloUrl(m.arquivo), prop: m.proporcao_corpo, ph: m.proporcao_altura_corpo || 1, calibrado: !!m.calibrado } : null,
    };
  }),
});

function pagina(opts, bodyMain, { scripts = '', abrir = '' } = {}) {
  const data = JSON.stringify(clientData()).replace(/</g, '\\u003c');
  return `${head(opts)}<body${abrir ? ` data-open="${abrir}"` : ''}>${spriteSvg()}<a class="skip" href="#main">Pular para o conteúdo</a>${topbar}${header()}<main id="main">${bodyMain}</main>${footer()}${drawer}
<script id="data" type="application/json">${data}</script>${scripts}<script src="/assets/app.js?v=${VER}" defer></script></body></html>`;
}

// ---------- cards ----------
function card(p) {
  const f = fotosOk(p), a = f[0], b = f[1];
  const tem3d = !!p.modelo3d;
  const media = a ? `${img(a, { cls: 'm1' + (a.render ? ' is-render' : '') })}${b ? img(b, { cls: 'm2' + (b.render ? ' is-render' : '') }) : ''}` : placeholder(p);
  return `<article class="card" data-slug="${p.slug}" data-cat="${esc(p.categoria)}" data-nome="${esc((p.nome + ' ' + p.descricao + ' ' + p.categoria).toLowerCase())}">
  <a class="card-link" href="/produto/${p.slug}/" data-open="${p.slug}">
    <div class="card-photo${a && a.render ? ' on-render' : ''}">${media}
      ${p.promocao ? `<span class="badge b-promo">-${p.promocao.pct}%</span>` : ''}${tem3d ? `<span class="badge b3d">${icon('cube')}3D</span>` : ''}</div>
    <div class="card-body"><h3>${esc(p.nome)}</h3><p class="desc">${esc(p.descricao)}</p>
      <div class="card-foot"><div class="price"><small>a partir de</small>${p.promocao ? `<s>${brl(menorDe(p))}</s>` : ''}<b>${brl(menorPreco(p))}</b></div><span class="add-btn">${icon('plus')}<span>Adicionar</span></span></div></div>
  </a></article>`;
}

// ---------- home ----------
function homeBody(abrir = '') {
  const foto = (s, alt) => (fotoExiste(s) ? img({ src: s, alt }, { sizes: '(max-width:900px) 40vw, 22vw', eager: !abrir }) : '');
  const promo = produtos.filter((p) => p.promocao);
  const sec = (s) => {
    const itens = s.id === 'promocoes' ? promo : produtos.filter((p) => slugify(p.categoria) === s.id);
    const sub = s.id === 'promocoes' ? 'Ofertas por tempo limitado' : `${itens.length} ${itens.length === 1 ? 'item' : 'itens'}`;
    return `<section class="vitrine" id="${s.id}" data-sec="${s.id}"><div class="wrap"><div class="sec-hd"><span class="sec-ic">${icon(s.icone)}</span><div><h2>${esc(s.nome)}</h2><p>${sub}</p></div></div><div class="grid">${itens.map(card).join('')}</div></div></section>`;
  };
  const decoHtml = (() => {
    const b = (x, y, s, d, c1, c2, c3, t, dl) => `<i class="b" style="--x:${x};--y:${y};--s:${s}px;--d:${d};--c1:${c1};--c2:${c2};--c3:${c3};--t:${t}s;--dl:${dl}s"></i>`;
    const sp = (x, y, d, c, r, t, dl) => `<i class="sp" style="--x:${x};--y:${y};--d:${d};--c1:${c};--r:${r}deg;--t:${t}s;--dl:${dl}s"></i>`;
    return `<div class="deco" aria-hidden="true">${b('3%', '16%', 58, 18, '#FF8FAA', '#E5456B', '#B92E50', 7, 0)}${b('47%', '9%', 34, 26, '#FFE9A8', '#E8B54A', '#C98F1E', 6, 1)}${b('91%', '64%', 74, 14, '#FF8FAA', '#E5456B', '#B92E50', 8, 2)}${b('9%', '76%', 30, 30, '#FFFFFF', '#FFD3DE', '#F4A6BC', 5, 1.5)}${sp('38%', '70%', 22, '#E5456B', 28, 6, 0)}${sp('60%', '5%', 16, '#E8B54A', -35, 7, 1)}${sp('84%', '14%', 24, '#FFFFFF', 50, 5, 2)}${sp('22%', '8%', 28, '#DDF2E4', -20, 6.5, .5)}</div>`;
  })();
  const etapas = T.etapas.map((e, i) => `<li class="etapa"><span class="etapa-n">${i + 1}</span><span class="etapa-ic">${icon(e.icone)}</span><b>${esc(e.titulo)}</b><span>${esc(e.texto)}</span></li>`).join('');
  return `
<section class="hero">${decoHtml}<div class="wrap hero-grid">
  <div class="hero-copy">${logoHtml({ cls: 'logo-hero', anim: true })}
    <h1>${esc(T.hero_titulo).replace(/\*(.+?)\*/, '<mark>$1</mark>')}</h1><p class="lead">${esc(T.hero_texto)}</p>
    <div class="hero-cta"><a class="btn btn-primary" href="#${secoes()[0].id}">Ver o cardápio${icon('arrow')}</a><a class="btn btn-ghost" href="#como">${icon('cart')}Como pedir</a></div>
    <ul class="perks"><li>${icon('pix')}Pix ${ped.desconto_pix_pct}% off</li><li>${icon('truck')}Frete grátis acima de R$ ${ped.frete_gratis_acima}</li><li>${icon('clock')}Encomenda com ${ped.antecedencia_horas}h</li></ul></div>
  <div class="hero-photos">
    <div class="ph ph1">${foto('ia-naked-cake-1', 'Naked cake de morango')}</div><div class="ph ph2">${foto('ia-brigadeiro-1', 'Brigadeiros')}</div><div class="ph ph3">${foto('ia-macarons-1', 'Macarons')}</div>
    <span class="sticker">Feito sob<br>encomenda</span></div>
</div>${wave('#FFFAFB')}</section>
${secoes().map(sec).join('')}
<section class="como" id="como">${wave('#FFEEF3')}<div class="como-in"><div class="wrap">
  <div class="sec-hd center"><div><h2>Como pedir</h2><p>Do cardápio ao WhatsApp em poucos toques</p></div></div>
  <ol class="etapas">${etapas}</ol>
  <div class="mesa"><div><h3>Em dúvida de qual tamanho?</h3><p>Nos itens com selo 3D, escolha o tamanho e toque em “Ver na minha mesa”. A câmera mostra o doce sobre a superfície, em tamanho aproximado.</p><p class="dica">${icon('info')}<span>${esc(T.dica_ar)}</span></p></div>
  <a class="btn btn-primary" href="/produto/naked-cake-morango/" data-open="naked-cake-morango">${icon('cube')}Experimentar com o naked cake</a></div>
</div></div></section>
<section class="sobre" id="sobre"><div class="wrap sobre-in"><div class="sobre-foto">${foto('ia-torta-limao-1', 'Torta de limão')}</div><div><span class="kicker">Nossa história</span><h2>${esc(T.sobre_titulo)}</h2><p>${esc(T.sobre_texto)}</p></div></div></section>
<section class="news"><div class="wrap news-in"><div><h2>${esc(T.newsletter_titulo)}</h2><p>${esc(T.newsletter_texto)}</p></div>
  <form id="news-form" class="news-form"><label class="sr" for="news-email">E-mail</label><input id="news-email" type="email" placeholder="seu@email.com" required><button class="btn btn-gold" type="submit">Quero receber</button></form></div></section>`;
}

function home(abrir = '', p = null) {
  const f = p ? fotosOk(p)[0] : null;
  const ld = p
    ? { '@context': 'https://schema.org', '@type': 'Product', name: p.nome, description: p.descricao, category: p.categoria, ...(f ? { image: `${loja.url_site}/fotos/${f.src}-960.webp` } : {}), offers: { '@type': 'AggregateOffer', priceCurrency: 'BRL', lowPrice: menorPreco(p), highPrice: Math.max(...p.opcoes.map((o) => precoFinal(p, o))), offerCount: p.opcoes.length, availability: 'https://schema.org/InStock' } }
    : { '@context': 'https://schema.org', '@type': 'Bakery', name: loja.nome, description: loja.slogan, url: loja.url_site, address: { '@type': 'PostalAddress', addressLocality: 'Montes Claros', addressRegion: 'MG', addressCountry: 'BR' } };
  return pagina({
    titulo: p ? `${p.nome} — ${loja.nome}` : `${loja.nome} — ${loja.slogan}`,
    desc: p ? `${p.descricao} A partir de ${brl(menorPreco(p))}.` : 'Bolos, docinhos e ovos de colher com 3D e realidade aumentada. Escolha, veja o tamanho na sua mesa e envie o pedido pelo WhatsApp.',
    url: p ? `/produto/${p.slug}/` : '/', og: p && f ? `/og/${p.slug}.jpg` : '/og/home.jpg',
    extra: `<script type="application/ld+json">${JSON.stringify(ld)}</script>`,
  }, homeBody(abrir), { abrir });
}

// ---------- calibrar ----------
function calibrarPage() {
  const itens = produtos.filter((p) => p.modelo3d);
  const main = `<div class="wrap calib">
  <span class="kicker">Página interna · noindex</span><h1>Calibrar escala do AR</h1>
  <p class="lead">Escolha o produto e a opção. A régua ao lado do modelo mostra 20 cm. Ajuste a escala até o corpo do bolo ter o diâmetro real e copie o valor para <b>dados/produtos.json</b> (campo <b>ar_escala</b>), marcando <b>calibrado: true</b>.</p>
  <div class="calib-grid"><div class="calib-stage" id="calib-stage"><div class="regua" id="regua"><span>20 cm</span></div></div>
    <div class="calib-panel">
      <label class="lbl" for="c-prod">Produto</label><select id="c-prod">${itens.map((p) => `<option value="${p.slug}">${esc(p.nome)}</option>`).join('')}</select>
      <label class="lbl" for="c-op">Opção</label><select id="c-op"></select>
      <label class="lbl" for="c-esc">ar_escala: <b id="c-esc-v"></b></label><input id="c-esc" type="range" min="0.05" max="2" step="0.005">
      <label class="lbl" for="c-diam">Diâmetro real do corpo (cm)</label><input id="c-diam" type="number" min="5" max="60" step="0.5">
      <div class="calib-out"><span>Diâmetro do corpo com a escala atual</span><b id="c-cm">—</b><span>ar_escala sugerido para o diâmetro real</span><b id="c-sug">—</b><span>Trecho para colar no JSON</span><code id="c-json">—</code></div>
      <button type="button" class="btn btn-ghost" id="c-copy">${icon('check')}Copiar valor</button></div></div></div>`;
  const dados = JSON.stringify(itens.map((p) => ({ slug: p.slug, nome: p.nome, src: modeloUrl(p.modelo3d.arquivo), prop: p.modelo3d.proporcao_corpo, opcoes: p.opcoes.map((o) => ({ nome: o.nome, d: o.diametro_cm, s: o.ar_escala })) }))).replace(/</g, '\\u003c');
  return pagina({ titulo: `Calibrar AR — ${loja.nome}`, desc: 'Ferramenta interna de calibração de escala do AR.', url: '/calibrar/', og: '/og/home.jpg', noindex: true }, main, { scripts: `<script id="calib-data" type="application/json">${dados}</script>` });
}

// ---------- saída ----------
fs.rmSync(dist, { recursive: true, force: true });
fs.mkdirSync(dist, { recursive: true });
fs.cpSync(path.join(raiz, 'public'), dist, { recursive: true });
fs.mkdirSync(path.join(dist, 'assets'), { recursive: true });
for (const f of ['styles.css', 'app.js', 'admin.js', 'admin.css', 'marca.css']) fs.copyFileSync(path.join(raiz, 'src', f), path.join(dist, 'assets', f));
const grava = (rel, txt) => { const p = path.join(dist, rel); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, txt); };


// app instalável (PWA): ícones, manifesto e service worker
async function iconePng(tam, arq, pad) {
  const m = await sharp(Buffer.from(markFile()), { density: 300 }).resize(Math.round(tam * (1 - pad * 2)), Math.round(tam * (1 - pad * 2))).png().toBuffer();
  await sharp({ create: { width: tam, height: tam, channels: 4, background: '#FFFAFB' } }).composite([{ input: m, gravity: 'center' }]).png().toFile(path.join(dist, arq));
}
await iconePng(192, 'icon-192.png', 0.12); await iconePng(512, 'icon-512.png', 0.12); await iconePng(180, 'apple-touch-icon.png', 0.1);
grava('manifest.webmanifest', JSON.stringify({ name: loja.nome, short_name: loja.nome.split(' ').pop(), description: loja.slogan, lang: 'pt-BR', start_url: '/?app=1', scope: '/', display: 'standalone', background_color: '#FFFAFB', theme_color: '#CF3A5D', icons: [{ src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' }, { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' }] }, null, 1));
grava('sw.js', `const V = 'doceria-${VER}';
self.addEventListener('install', (e) => { self.skipWaiting(); e.waitUntil(caches.open(V).then((c) => c.addAll(['/', '/favicon.svg']).catch(() => {}))); });
self.addEventListener('activate', (e) => { e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', (e) => {
  const r = e.request; if (r.method !== 'GET' || new URL(r.url).origin !== location.origin) return;
  const guarda = (res) => { if (res && res.ok) { const cp = res.clone(); caches.open(V).then((c) => c.put(r, cp)); } return res; };
  if (/\/(fotos|fonts|modelos|vendor)\//.test(r.url)) { e.respondWith(caches.match(r).then((c) => c || fetch(r).then(guarda))); return; }
  e.respondWith(fetch(r).then(guarda).catch(() => caches.match(r).then((c) => c || caches.match('/'))));
});
`);

grava('index.html', home());
for (const p of produtos) grava(`produto/${p.slug}/index.html`, home(p.slug, p));
grava('calibrar/index.html', calibrarPage());
grava('admin/index.html', adminPage({ loja, VER, spriteSvg: spriteSvg(), icon, head, logoHtml, produtos: { produtos: produtos.map((p) => ({ slug: p.slug, nome: p.nome, categoria: p.categoria, descricao: p.descricao, destaque: p.destaque || null, promo: p.promocao ? { pct: p.promocao.pct, rotulo: p.promocao.rotulo } : null, complementos: p.complementos || [], fotos: fotosOk(p).map((f) => ({ src: f.src, alt: f.alt })), opcoes: p.opcoes.map((o) => ({ nome: o.nome, preco: o.preco, porcoes: o.porcoes || null, d: o.diametro_cm || null, h: o.altura_cm || null, s: o.ar_escala || null })), modelo: p.modelo3d ? { src: modeloUrl(p.modelo3d.arquivo), prop: p.modelo3d.proporcao_corpo, ph: p.modelo3d.proporcao_altura_corpo || 1, calibrado: !!p.modelo3d.calibrado } : null })), categorias: cat.categorias, complementos } }));
grava('marca/index.html', marcaPage({ loja, VER, spriteSvg: spriteSvg(), icon, logoHtml, markSvg, head }));
grava('favicon.svg', markFile().replace(' width="512" height="512"', ''));
grava('marca/logo-marca.svg', markFile());
grava('404.html', pagina({ titulo: `Página não encontrada — ${loja.nome}`, desc: 'Página não encontrada.', url: '/404.html', og: '/og/home.jpg', noindex: true }, `<div class="wrap vazio-pg"><h1>Essa página não existe.</h1><a class="btn btn-primary" href="/">Voltar ao cardápio</a></div>`));
grava('robots.txt', `User-agent: *\nAllow: /\nDisallow: /calibrar/\nDisallow: /admin/\nSitemap: ${loja.url_site}/sitemap.xml\n`);
grava('sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${['/', ...produtos.map((p) => `/produto/${p.slug}/`)].map((u) => `<url><loc>${loja.url_site}${u}</loc></url>`).join('\n')}\n</urlset>\n`);
grava('_headers', `/sw.js\n  Cache-Control: no-cache\n/manifest.webmanifest\n  Cache-Control: no-cache\n/fotos/*\n  Cache-Control: public, max-age=31536000, immutable\n/modelos/*\n  Cache-Control: public, max-age=31536000, immutable\n/fonts/*\n  Cache-Control: public, max-age=31536000, immutable\n/vendor/*\n  Cache-Control: public, max-age=31536000, immutable\n/calibrar/*\n  X-Robots-Tag: noindex\n/admin/*\n  X-Robots-Tag: noindex\n`);

// imagens Open Graph 1200x630 (JPG: WhatsApp lê melhor que webp)
fs.mkdirSync(path.join(dist, 'og'), { recursive: true });
async function og(nome, f) {
  const base = sharp({ create: { width: 1200, height: 630, channels: 3, background: { r: 255, g: 246, b: 236 } } });
  const src = path.join(raiz, 'public/fotos', `${f.src}-960.webp`);
  const foto = await sharp(src).resize(f.render ? { height: 560, fit: 'inside' } : { width: 1200, height: 630, fit: 'cover' }).png().toBuffer();
  const m = await sharp(foto).metadata();
  await base.composite([{ input: foto, left: Math.round((1200 - m.width) / 2), top: Math.round((630 - m.height) / 2) }]).jpeg({ quality: 82 }).toFile(path.join(dist, 'og', nome + '.jpg'));
}
await og('home', { src: 'ia-naked-cake-1' });
for (const p of produtos) { const f = fotosOk(p)[0]; if (f) await og(p.slug, f); }

console.log(`Build ok: ${produtos.length} produtos → dist/`);
