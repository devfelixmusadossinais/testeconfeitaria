/* Minha Doceria — cliente: vitrine, modal de produto (3D/AR), sacola, perfil, calibração. Sem dependências. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const DATA = JSON.parse($('#data').textContent);
  const PED = DATA.pedido;
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n, c = '') => `<svg class="ic ${c}" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
  const prod = (slug) => DATA.produtos.find((p) => p.slug === slug);
  const comp = (id) => DATA.complementos.find((c) => c.id === id);
  const foto = (f, w = 480) => (f.url ? f.url : `/fotos/${f.src}-${w}.webp`);


  /* ---------- catálogo editado no admin (protótipo: só neste navegador) ---------- */
  const catIc = { Bolos: 'cake', 'Ovos de Páscoa': 'egg', Docinhos: 'cookie', 'Tortas e sobremesas': 'pie', Presentes: 'gift' };
  const slugCat = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  const imgHtml = (f, cls) => (f.url ? `<img class="${cls}" src="${esc(f.url)}" alt="${esc(f.alt || '')}" width="480" height="480" loading="lazy" decoding="async">` : `<img class="${cls}" src="/fotos/${f.src}-480.webp" srcset="/fotos/${f.src}-480.webp 480w, /fotos/${f.src}-960.webp 960w" sizes="(max-width:760px) 50vw, 25vw" width="480" height="480" alt="${esc(f.alt || '')}" loading="lazy" decoding="async">`);
  function cardHtml(p) {
    const a = p.fotos[0], b = p.fotos[1], pr = Math.min(...p.opcoes.map((o) => o.preco)), de = Math.min(...p.opcoes.map((o) => o.de || o.preco));
    return `<article class="card" data-slug="${esc(p.slug)}" data-cat="${esc(p.categoria)}" data-nome="${esc((p.nome + ' ' + p.descricao + ' ' + p.categoria).toLowerCase())}"><a class="card-link" href="/produto/${esc(p.slug)}/" data-open="${esc(p.slug)}"><div class="card-photo${a && a.render ? ' on-render' : ''}">${a ? imgHtml(a, 'm1' + (a.render ? ' is-render' : '')) + (b ? imgHtml(b, 'm2') : '') : `<div class="foto-falta"><b>${esc(p.nome)}</b><span>foto a incluir</span></div>`}${p.promo ? `<span class="badge b-promo">-${p.promo.pct}%</span>` : ''}${p.modelo ? `<span class="badge b3d">${ico('cube')}3D</span>` : ''}</div><div class="card-body"><h3>${esc(p.nome)}</h3><p class="desc">${esc(p.descricao)}</p><div class="card-foot"><div class="price"><small>a partir de</small>${p.promo ? `<s>${brl(de)}</s>` : ''}<b>${brl(pr)}</b></div><span class="add-btn">${ico('plus')}<span>Adicionar</span></span></div></div></a></article>`;
  }
  function aplicaCatalogoLocal() {
    let c = null; try { c = JSON.parse(localStorage.getItem('minha-doceria-catalogo-v1') || 'null'); } catch (e) { /* ignora */ }
    if (!c || !Array.isArray(c.produtos) || !c.produtos.length || !$('.vitrine')) return;
    DATA.produtos = c.produtos;
    const secs = [];
    if (c.produtos.some((p) => p.promo)) secs.push({ id: 'promocoes', nome: 'Promoções', ic: 'tag', itens: c.produtos.filter((p) => p.promo), sub: 'Ofertas por tempo limitado' });
    for (const cat of c.categorias) { const itens = c.produtos.filter((p) => p.categoria === cat); if (itens.length) secs.push({ id: slugCat(cat), nome: cat, ic: catIc[cat] || 'cake', itens, sub: `${itens.length} ${itens.length === 1 ? 'item' : 'itens'}` }); }
    const antigas = $$('.vitrine'), pai = antigas[0].parentNode, ancora = antigas[antigas.length - 1].nextSibling;
    antigas.forEach((x) => x.remove());
    const frag = document.createElement('div');
    frag.innerHTML = secs.map((x) => `<section class="vitrine" id="${x.id}" data-sec="${x.id}"><div class="wrap"><div class="sec-hd"><span class="sec-ic">${ico(x.ic)}</span><div><h2>${esc(x.nome)}</h2><p>${x.sub}</p></div></div><div class="grid">${x.itens.map(cardHtml).join('')}</div></div></section>`).join('');
    while (frag.firstChild) pai.insertBefore(frag.firstChild, ancora);
    const tabs = $('#tabs'); if (tabs) tabs.innerHTML = secs.map((x, i) => `<a href="#${x.id}" class="tab${i === 0 ? ' on' : ''}" data-sec="${x.id}">${ico(x.ic)}<span>${esc(x.nome)}</span></a>`).join('');
    const bar = document.createElement('div'); bar.className = 'cat-teste';
    bar.innerHTML = '<span>Mostrando o catálogo editado no admin (protótipo, só neste navegador).</span><button type="button" id="cat-orig">Voltar ao original</button>';
    document.body.insertBefore(bar, document.body.firstChild);
    $('#cat-orig').addEventListener('click', () => { localStorage.removeItem('minha-doceria-catalogo-v1'); location.reload(); });
  }
  aplicaCatalogoLocal();

  let tt;
  function toast(msg) { const t = $('#toast'); t.textContent = msg; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); }

  /* ---------- logo: única animação do site ---------- */
  function tocaLogo(el) { el.classList.remove('play'); void el.offsetWidth; el.classList.add('play'); }
  if (!reduce) $$('.logo-anim').forEach((el) => { tocaLogo(el); el.addEventListener('mouseenter', () => { if (!el.dataset.t || Date.now() - el.dataset.t > 3500) { el.dataset.t = Date.now(); tocaLogo(el); } }); el.dataset.t = Date.now(); });

  /* ---------- estado (localStorage com try/catch) ---------- */
  const KEY = 'minha-doceria-sacola-v1';
  const vazio = () => ({ items: [], comps: {}, bump: false, appDesc: false, appUsado: false, mode: 'entrega', nome: '', data: '', hora: '', end: '', perfil: { nome: '', whats: '', end: '' } });
  let S = vazio();
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(vazio(), JSON.parse(raw)); } catch (e) { /* modo privado */ }
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignora */ } };
  const unit = (it) => { const p = prod(it.slug); return p && p.opcoes[it.op] ? p.opcoes[it.op].preco : 0; };
  const calc = () => {
    let sub = 0;
    for (const it of S.items) sub += unit(it) * it.qty;
    for (const [id, q] of Object.entries(S.comps)) { const c = comp(id); if (c) sub += c.preco * q; }
    if (S.bump) sub += DATA.order_bump.preco;
    const gratis = sub >= PED.frete_gratis_acima;
    const fee = S.mode === 'entrega' && sub > 0 && !gratis ? PED.taxa_entrega : 0;
    sub = Math.round(sub * 100) / 100;
    const app = S.appDesc && !S.appUsado && PED.app_desconto_pct ? Math.round(sub * PED.app_desconto_pct) / 100 : 0;
    const pix = Math.round((sub - app) * PED.desconto_pix_pct) / 100;
    return { sub, app, fee, pix, gratis, total: Math.round((sub - app + fee - pix) * 100) / 100 };
  };
  const qtdTotal = () => S.items.reduce((a, i) => a + i.qty, 0) + Object.values(S.comps).reduce((a, b) => a + b, 0) + (S.bump ? 1 : 0);
  const atualizaTopo = () => {
    $('#cart-count').textContent = qtdTotal();
    const n = (S.perfil.nome || '').trim().split(' ')[0];
    $('#profile-label').textContent = n ? `Olá, ${n}` : 'Entrar';
  };
  function addItem(slug, op, qty, recado) {
    const ex = S.items.find((i) => i.slug === slug && i.op === op && i.recado === recado);
    if (ex) ex.qty += qty; else S.items.push({ slug, op, qty, recado });
    salvar(); atualizaTopo();
  }
  const addComp = (id) => { S.comps[id] = (S.comps[id] || 0) + 1; salvar(); atualizaTopo(); };

  /* ---------- sacola ---------- */
  const drawer = $('#drawer'), overlay = $('#overlay');
  let ultimoFoco = null, ultimoAdd = null;
  function abreCarrinho() {
    ultimoFoco = document.activeElement; drawCart();
    const corpo = $('#cart-body'); [...corpo.children].forEach((e, i) => e.style.setProperty('--i', i)); corpo.classList.add('anim-entrada');
    setTimeout(() => { corpo.classList.remove('anim-entrada'); ultimoAdd = null; }, 1300);
    overlay.hidden = false; requestAnimationFrame(() => overlay.classList.add('on'));
    drawer.classList.add('on'); drawer.setAttribute('aria-hidden', 'false');
    setTimeout(() => { const x = $('#close-cart'); if (x) x.focus(); }, 50);
  }
  function fechaCarrinho() {
    overlay.classList.remove('on'); drawer.classList.remove('on'); drawer.setAttribute('aria-hidden', 'true');
    setTimeout(() => { overlay.hidden = true; }, 260);
    if (ultimoFoco) ultimoFoco.focus();
  }
  $('#open-cart').addEventListener('click', abreCarrinho);
  $('#close-cart').addEventListener('click', fechaCarrinho);
  overlay.addEventListener('click', fechaCarrinho);

  function sugestoes() {
    const ids = [];
    for (const it of S.items) { const p = prod(it.slug); (p ? p.complementos : []).forEach((id) => { if (!ids.includes(id)) ids.push(id); }); }
    DATA.complementos.forEach((c) => { if (!ids.includes(c.id)) ids.push(c.id); });
    return ids.filter((id) => !S.comps[id]).slice(0, 3).map(comp).filter(Boolean);
  }
  const minData = () => { const d = new Date(Date.now() + PED.antecedencia_horas * 36e5); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };

  function drawCart() {
    const body = $('#cart-body'), foot = $('#cart-foot');
    if (!S.items.length && !Object.keys(S.comps).length && !S.bump) {
      body.innerHTML = `<div class="vazio-cart">${ico('cart')}<p>Sua sacola está vazia.</p><button type="button" class="btn btn-ghost" id="ir-cardapio">Ver o cardápio</button></div>`;
      foot.innerHTML = ''; $('#ir-cardapio').addEventListener('click', () => { fechaCarrinho(); location.href = '/#promocoes'; }); return;
    }
    const c = calc();
    const falta = Math.max(0, PED.frete_gratis_acima - c.sub), pct = Math.min(100, (c.sub / PED.frete_gratis_acima) * 100);
    const linhas = S.items.map((it, i) => {
      const p = prod(it.slug); if (!p) return '';
      const o = p.opcoes[it.op];
      return `<div class="li${it.slug === ultimoAdd ? ' novo' : ''}"><div class="th">${p.fotos[0] ? `<img src="${foto(p.fotos[0])}" alt="">` : ico('cake')}</div>
        <div><b>${esc(p.nome)}</b><small>${esc(o.nome)}${it.recado ? ' · “' + esc(it.recado) + '”' : ''}</small>
        <div class="li-q"><div class="mini-qty"><button type="button" data-q="-1" data-i="${i}" aria-label="Diminuir">${ico('minus')}</button><span>${it.qty}</span><button type="button" data-q="1" data-i="${i}" aria-label="Aumentar">${ico('plus')}</button></div><button type="button" class="rm" data-rm="${i}">remover</button></div></div>
        <b>${brl(o.preco * it.qty)}</b></div>`;
    }).join('');
    const extras = Object.entries(S.comps).map(([id, q]) => { const cp = comp(id); return cp ? `<div class="li"><div class="th">${ico(cp.icone)}</div><div><b>${esc(cp.nome)}</b><small>${esc(cp.descricao)}</small><div class="li-q"><div class="mini-qty"><button type="button" data-cq="-1" data-id="${id}" aria-label="Diminuir">${ico('minus')}</button><span>${q}</span><button type="button" data-cq="1" data-id="${id}" aria-label="Aumentar">${ico('plus')}</button></div></div></div><b>${brl(cp.preco * q)}</b></div>` : ''; }).join('');
    const sug = sugestoes();
    const horarios = PED.horarios.map((h) => `<option value="${esc(h)}"${S.hora === h ? ' selected' : ''}>${esc(h)}</option>`).join('');
    const nome = S.nome || S.perfil.nome || '', end = S.end || S.perfil.end || '';
    body.innerHTML = `
      <div class="frete">${c.gratis ? `<p>${ico('check')}<span>Frete grátis garantido.</span></p>` : `<p>${ico('truck')}<span>Faltam <b>${brl(falta)}</b> para frete grátis.</span></p>`}<div class="bar"><i style="width:${pct}%"></i></div></div>
      <div class="dsec">${linhas}${extras}</div>
      ${sug.length ? `<div class="dsec"><span class="lbl">Adicione ao pedido</span>${sug.map((s) => `<div class="sug"><span class="sug-ic">${ico(s.icone)}</span><div><b>${esc(s.nome)}</b><small>${esc(s.descricao)}</small></div><button type="button" class="btn btn-ghost btn-sm" data-sug="${s.id}">${ico('plus')}${brl(s.preco)}</button></div>`).join('')}</div>` : ''}
      <label class="bump"><input type="checkbox" id="bump" ${S.bump ? 'checked' : ''}><span><b>${esc(DATA.order_bump.titulo)} · +${brl(DATA.order_bump.preco)}</b><small>${esc(DATA.order_bump.descricao)}</small></span></label>
      <div class="dsec"><span class="lbl">Como você quer receber?</span>
        <div class="seg"><button type="button" data-mode="entrega" class="${S.mode === 'entrega' ? 'on' : ''}">${ico('truck')}Entrega</button><button type="button" data-mode="retirada" class="${S.mode === 'retirada' ? 'on' : ''}">${ico('store')}Retirada</button></div>
        <div class="fld"><input id="f-nome" placeholder="Seu nome" autocomplete="name" value="${esc(nome)}">
        <div class="fld2"><input id="f-data" type="date" min="${minData()}" value="${esc(S.data)}" aria-label="Data (mínimo ${PED.antecedencia_horas}h)"><select id="f-hora" aria-label="Horário"><option value="">Horário</option>${horarios}</select></div>
        ${S.mode === 'entrega' ? `<input id="f-end" placeholder="Endereço de entrega" autocomplete="street-address" value="${esc(end)}">` : ''}</div>
        <p class="nota">Encomendas com no mínimo ${PED.antecedencia_horas}h de antecedência.</p></div>`;
    foot.innerHTML = `<div class="row"><span>Subtotal</span><b>${brl(c.sub)}</b></div>
      <div class="row"><span>${S.mode === 'entrega' ? 'Entrega' : 'Retirada'}</span><b>${c.fee ? brl(c.fee) : 'grátis'}</b></div>
      ${c.app ? `<div class="row app"><span>Desconto do app (${PED.app_desconto_pct}%)</span><b>− ${brl(c.app)}</b></div>` : ''}
      <div class="row pix"><span>Desconto Pix (${PED.desconto_pix_pct}%)</span><b>− ${brl(c.pix)}</b></div>
      <div class="row tot"><span>Total no Pix</span><span>${brl(c.total)}</span></div>
      ${!S.appDesc && PED.app_desconto_pct && !(matchMedia('(display-mode: standalone)').matches || navigator.standalone === true) ? `<button type="button" class="app-dica" id="cart-app">${ico('phone')}Instale o app e ganhe ${PED.app_desconto_pct}% neste pedido</button>` : ''}
      <button type="button" class="btn btn-wa" id="finaliza">${ico('whatsapp')}Enviar pedido no WhatsApp</button>
      <p class="nota">O pedido só é confirmado depois que você enviar a mensagem.</p>`;
    wireCart();
  }
  function wireCart() {
    const body = $('#cart-body');
    $$('[data-q]', body).forEach((b) => b.addEventListener('click', () => { const it = S.items[+b.dataset.i]; it.qty += +b.dataset.q; if (it.qty < 1) S.items.splice(+b.dataset.i, 1); salvar(); atualizaTopo(); drawCart(); }));
    $$('[data-rm]', body).forEach((b) => b.addEventListener('click', () => { S.items.splice(+b.dataset.rm, 1); salvar(); atualizaTopo(); drawCart(); }));
    $$('[data-cq]', body).forEach((b) => b.addEventListener('click', () => { const id = b.dataset.id; S.comps[id] = (S.comps[id] || 0) + +b.dataset.cq; if (S.comps[id] < 1) delete S.comps[id]; salvar(); atualizaTopo(); drawCart(); }));
    $$('[data-sug]', body).forEach((b) => b.addEventListener('click', () => { addComp(b.dataset.sug); drawCart(); }));
    $('#bump').addEventListener('change', (e) => { S.bump = e.target.checked; salvar(); atualizaTopo(); drawCart(); });
    $$('[data-mode]', body).forEach((b) => b.addEventListener('click', () => { S.mode = b.dataset.mode; salvar(); drawCart(); }));
    const bind = (id, k) => { const el = $(id); if (el) el.addEventListener('input', () => { S[k] = el.value; salvar(); }); };
    bind('#f-nome', 'nome'); bind('#f-data', 'data'); bind('#f-hora', 'hora'); bind('#f-end', 'end');
    $('#finaliza').addEventListener('click', finaliza);
    const ca = $('#cart-app'); if (ca) ca.addEventListener('click', () => { fechaCarrinho(); instalar(); });
  }
  function finaliza() {
    if (!S.items.length && !Object.keys(S.comps).length && !S.bump) return;
    if (S.data && S.data < minData()) { toast(`Data mínima: ${minData().split('-').reverse().join('/')} (${PED.antecedencia_horas}h)`); return; }
    const c = calc(), nome = S.nome || S.perfil.nome || 'a informar', end = S.end || S.perfil.end || 'a informar';
    const L = [`Olá, ${DATA.nomeLoja}! Quero fazer um pedido:`, ''];
    for (const it of S.items) { const p = prod(it.slug), o = p.opcoes[it.op]; L.push(`• ${it.qty}x ${p.nome} (${o.nome}) — ${brl(o.preco * it.qty)}${it.recado ? `\n   Recado: ${it.recado}` : ''}`); }
    for (const [id, q] of Object.entries(S.comps)) { const cp = comp(id); L.push(`• ${q}x ${cp.nome} — ${brl(cp.preco * q)}`); }
    if (S.bump) L.push(`• ${DATA.order_bump.titulo} — ${brl(DATA.order_bump.preco)}`);
    L.push('', `${S.mode === 'entrega' ? 'Entrega' : 'Retirada'}: ${S.data ? S.data.split('-').reverse().join('/') : 'a combinar'}${S.hora ? ' · ' + S.hora : ''}`);
    if (S.mode === 'entrega') L.push(`Endereço: ${end}`);
    L.push(`Nome: ${nome}`);
    if (S.perfil.whats) L.push(`WhatsApp: ${S.perfil.whats}`);
    L.push('', `Subtotal: ${brl(c.sub)}`, `Entrega: ${c.fee ? brl(c.fee) : 'grátis'}`, ...(c.app ? [`Desconto do app (${PED.app_desconto_pct}%): − ${brl(c.app)}`] : []), `Desconto Pix (${PED.desconto_pix_pct}%): − ${brl(c.pix)}`, `*Total no Pix: ${brl(c.total)}*`);
    window.open(`https://wa.me/${DATA.whatsapp}?text=${encodeURIComponent(L.join('\n'))}`, '_blank', 'noopener');
    if (c.app) { S.appUsado = true; salvar(); } // o desconto do app vale para o primeiro pedido
  }

  /* ---------- perfil ---------- */
  const modal = $('#modal');
  let modalAberto = null; // 'produto' | 'perfil'
  function travaScroll(on) { document.body.style.overflow = on ? 'hidden' : ''; }
  function abrePerfil() {
    modalAberto = 'perfil'; modal.hidden = false; travaScroll(true);
    const p = S.perfil;
    modal.innerHTML = `<div class="pbox" role="dialog" aria-modal="true" aria-labelledby="pf-t"><button type="button" class="icon-btn mclose" id="pf-x" aria-label="Fechar">${ico('x')}</button>
      <h2 id="pf-t">Seu perfil</h2><p>Guardamos só neste aparelho para preencher o pedido mais rápido. Nada é enviado para servidor.</p>
      <form class="pf" id="pf"><label class="lbl" for="pf-nome">Nome</label><input id="pf-nome" value="${esc(p.nome)}" autocomplete="name" required>
      <label class="lbl" for="pf-whats">WhatsApp</label><input id="pf-whats" value="${esc(p.whats)}" inputmode="tel" autocomplete="tel" placeholder="(38) 90000-0000">
      <label class="lbl" for="pf-end">Endereço de entrega</label><input id="pf-end" value="${esc(p.end)}" autocomplete="street-address">
      <button class="btn btn-primary btn-lg" type="submit">Salvar perfil</button>${p.nome ? `<button type="button" class="btn btn-ghost btn-lg" id="pf-sair">Sair e apagar meus dados</button>` : ''}</form></div>`;
    $('#pf-x').addEventListener('click', fechaModal);
    $('#pf').addEventListener('submit', (e) => { e.preventDefault(); S.perfil = { nome: $('#pf-nome').value.trim(), whats: $('#pf-whats').value.trim(), end: $('#pf-end').value.trim() }; salvar(); atualizaTopo(); fechaModal(); toast('Perfil salvo'); });
    const sair = $('#pf-sair'); if (sair) sair.addEventListener('click', () => { S.perfil = { nome: '', whats: '', end: '' }; S.nome = ''; S.end = ''; salvar(); atualizaTopo(); fechaModal(); toast('Dados apagados deste aparelho'); });
    setTimeout(() => { const x = $('#pf-nome'); if (x) x.focus(); }, 50);
  }
  $('#open-profile').addEventListener('click', abrePerfil);

  /* ---------- modal do produto ---------- */
  let M = null; // estado do produto aberto
  function abreProduto(slug, { historico = true } = {}) {
    const p = prod(slug); if (!p) return;
    if (modalAberto) fechaModal({ semHistorico: true });
    modalAberto = 'produto'; ultimoFoco = document.activeElement;
    M = { p, op: p.padrao, qty: 1, extras: new Set(), idx: 0, mv: null, svg: null, medidas: true, carregando: null, viewerAberto: false };
    modal.hidden = false; travaScroll(true);
    const f = p.fotos;
    modal.innerHTML = `<div class="mbox" role="dialog" aria-modal="true" aria-label="${esc(p.nome)}"><button type="button" class="icon-btn mclose" id="m-x" aria-label="Fechar">${ico('x')}</button>
      <div class="mleft"><div class="mstage" id="mstage">${f[0] ? `<img class="main${f[0].render ? ' is-render' : ''}" id="m-img" src="${foto(f[0], 480)}" srcset="${foto(f[0], 480)} 480w, ${foto(f[0], 960)} 960w" sizes="(max-width:1000px) 90vw, 520px" alt="${esc(f[0].alt)}" width="960" height="960" fetchpriority="high">` : `<div class="foto-falta"><b>${esc(p.nome)}</b><span>foto a incluir</span></div>`}<div class="viewer" id="viewer" hidden></div></div>
        ${f.length > 1 ? `<div class="mthumbs">${f.map((x, i) => `<button type="button" class="mthumb${i === 0 ? ' on' : ''}" data-i="${i}" aria-label="Foto ${i + 1}"><img src="${foto(x)}" alt=""></button>`).join('')}</div>` : ''}
        ${p.modelo ? `<div class="m3d"><button type="button" class="btn btn-ghost" id="btn-ar">${ico('ar')}<span>Ver na minha mesa</span></button></div>
        ${p.modelo.calibrado ? '' : `<p class="nota-cal">${ico('ruler')}<span>O tamanho no AR é aproximado (escala em ajuste).</span></p>`}${f[0] && f[0].render ? `<p class="nota-cal">${ico('camera')}<span>Imagem gerada a partir do modelo 3D.</span></p>` : ''}` : ''}</div>
      <div class="mright"><span class="tag">${esc(p.categoria)}${p.destaque ? ' · ' + esc(p.destaque) : ''}${p.promo ? ' · ' + esc(p.promo.rotulo) : ''}</span><h2>${esc(p.nome)}</h2><p class="pdesc">${esc(p.descricao)}</p>
        <div class="opts" id="opts" role="radiogroup" aria-label="Tamanho">${p.opcoes.map((o, i) => `<button type="button" class="opt${i === M.op ? ' on' : ''}" role="radio" aria-checked="${i === M.op}" data-i="${i}"><b>${esc(o.nome)}</b><small>${[o.d ? `Ø ${o.d} cm` : '', o.h ? `${o.h} cm de altura` : '', o.porcoes ? `serve ${o.porcoes}` : ''].filter(Boolean).join(' · ') || ' '}</small><em>${o.de ? `<s>${brl(o.de)}</s>` : ''}${brl(o.preco)}</em></button>`).join('')}</div>
        ${p.opcoes.length > 2 ? `<p class="swipe-dica">${ico('arrow')}<span>arraste para ver os tamanhos</span></p>` : ''}
        ${p.complementos.length ? `<span class="lbl">Deixe ainda melhor (opcional)</span><div class="extras">${p.complementos.map((id) => { const c = comp(id); return c ? `<label class="extra"><input type="checkbox" data-ex="${id}"><span><b>${esc(c.nome)}</b><small>${esc(c.descricao)}</small></span><b>+${brl(c.preco)}</b></label>` : ''; }).join('')}</div>` : ''}
        <label class="lbl" for="m-recado">Recado ou observação</label><textarea id="m-recado" rows="2" placeholder="Ex.: escrever “Parabéns, Ana!”"></textarea>
        <div class="buy"><div class="qty"><button type="button" id="m-minus" aria-label="Diminuir">${ico('minus')}</button><span id="m-qv">1</span><button type="button" id="m-plus" aria-label="Aumentar">${ico('plus')}</button></div><button type="button" class="btn btn-primary" id="m-add">${ico('cart')}<span id="m-add-l"></span></button></div>
        <ul class="confianca"><li>${ico('clock')}Encomenda com ${PED.antecedencia_horas}h</li><li>${ico('pix')}Pix ${PED.desconto_pix_pct}% off</li><li>${ico('truck')}Entrega ou retirada</li></ul></div></div>`;
    atualizaProduto();
    const ms = $('#mstage');
    if (ms && !reduce && matchMedia('(hover:hover) and (pointer:fine)').matches) {
      ms.addEventListener('pointermove', (e) => { const im = $('#m-img'); if (!im) return; const r = ms.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; im.style.setProperty('--ry', ((x - .5) * 8).toFixed(2) + 'deg'); im.style.setProperty('--rx', ((.5 - y) * 6).toFixed(2) + 'deg'); });
      ms.addEventListener('pointerleave', () => { const im = $('#m-img'); if (im) { im.style.setProperty('--ry', '0deg'); im.style.setProperty('--rx', '0deg'); } });
    }
    $('#m-x').addEventListener('click', () => fechaModal());
    $$('.mthumb').forEach((b) => b.addEventListener('click', () => { M.idx = +b.dataset.i; const x = f[M.idx], im = $('#m-img'); $$('.mthumb').forEach((t) => t.classList.toggle('on', t === b)); fecha3d(); im.classList.add('sai'); setTimeout(() => { im.src = foto(x, 480); im.srcset = `${foto(x, 480)} 480w, ${foto(x, 960)} 960w`; im.alt = x.alt; im.classList.toggle('is-render', !!x.render); im.classList.remove('sai'); }, reduce ? 0 : 190); }));
    $$('#opts .opt').forEach((b) => b.addEventListener('click', () => { if (arrastou) return; M.op = +b.dataset.i; atualizaProduto(); if (M.mv) { M.carregando = montaViewer(); } }));
    arrastavel($('#opts'));
    $$('[data-ex]').forEach((c) => c.addEventListener('change', () => { c.checked ? M.extras.add(c.dataset.ex) : M.extras.delete(c.dataset.ex); atualizaProduto(); }));
    $('#m-minus').addEventListener('click', () => { M.qty = Math.max(1, M.qty - 1); atualizaProduto(); });
    $('#m-plus').addEventListener('click', () => { M.qty = Math.min(50, M.qty + 1); atualizaProduto(); });
    $('#m-add').addEventListener('click', () => {
      addItem(p.slug, M.op, M.qty, $('#m-recado').value.trim());
      M.extras.forEach((id) => addComp(id));
      voaFoto($('#mstage'), p.fotos[0] ? foto(p.fotos[0], 480) : null); confete($('#m-add')); ultimoAdd = p.slug; fechaModal(); toast('Adicionado à sacola'); setTimeout(abreCarrinho, reduce ? 200 : 900);
    });
    if (p.modelo) {
      $('#btn-ar').addEventListener('click', abrePopTamanho);
    }
    if (historico && !p.local) history.pushState({ m: slug }, '', `/produto/${slug}/`);
    setTimeout(() => { const x = $('#m-x'); if (x) x.focus(); }, 60);
  }
  function atualizaProduto() {
    const { p, op, qty } = M, o = p.opcoes[op];
    $$('#opts .opt').forEach((b) => { const on = +b.dataset.i === op; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
    let ex = 0; M.extras.forEach((id) => { ex += comp(id).preco; });
    $('#m-add-l').textContent = `Adicionar · ${brl(o.preco * qty + ex)}`; $('#m-qv').textContent = qty;
  }
  function fechaModal({ semHistorico = false } = {}) {
    if (M && M.mv) { M.mv.remove(); }
    M = null; modalAberto = null; modal.hidden = true; modal.innerHTML = ''; travaScroll(false);
    if (!semHistorico && history.state && history.state.m) history.back();
    else if (!semHistorico && /^\/produto\//.test(location.pathname)) history.replaceState(null, '', '/');
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }
  modal.addEventListener('click', (e) => { if (e.target === modal) fechaModal(); });
  document.addEventListener('keydown', (e) => { if (e.key !== 'Escape') return; if (modalAberto) fechaModal(); else if (drawer.classList.contains('on')) fechaCarrinho(); });
  addEventListener('popstate', (e) => { if (e.state && e.state.m) abreProduto(e.state.m, { historico: false }); else if (modalAberto === 'produto') fechaModal({ semHistorico: true }); });

  /* ---------- arrastar para o lado (mouse) ---------- */
  let arrastou = false;
  function arrastavel(el) {
    if (!el) return;
    let x0 = 0, s0 = 0, down = false, ult = 0, vel = 0, tUlt = 0, raf = 0;
    el.addEventListener('pointerdown', (e) => { if (e.pointerType !== 'mouse') return; cancelAnimationFrame(raf); down = true; arrastou = false; x0 = e.clientX; s0 = el.scrollLeft; ult = e.clientX; vel = 0; tUlt = performance.now(); });
    addEventListener('pointermove', (e) => { if (!down) return; const dx = e.clientX - x0, agora = performance.now(); if (Math.abs(dx) > 5) { arrastou = true; el.classList.add('arrastando'); } el.scrollLeft = s0 - dx; vel = (e.clientX - ult) / Math.max(1, agora - tUlt); ult = e.clientX; tUlt = agora; });
    addEventListener('pointerup', () => {
      if (!down) return; down = false; setTimeout(() => { arrastou = false; }, 0);
      if (reduce || Math.abs(vel) < .25) { el.classList.remove('arrastando'); return; }
      let v = -vel * 16; // inércia: continua deslizando e desacelera
      const passo = () => { el.scrollLeft += v; v *= .93; if (Math.abs(v) > .4) raf = requestAnimationFrame(passo); else el.classList.remove('arrastando'); };
      raf = requestAnimationFrame(passo);
    });
  }

  /* ---------- pop-up "Qual tamanho você deseja?" ---------- */
  function abrePopTamanho() {
    if (!M || $('.pop')) return;
    const p = M.p; let esc_ = M.op;
    const box = $('.mbox');
    const pop = document.createElement('div'); pop.className = 'pop';
    pop.innerHTML = `<div class="pop-box" role="dialog" aria-modal="true" aria-labelledby="pop-t"><button type="button" class="icon-btn pop-x" aria-label="Fechar">${ico('x')}</button>
      <h3 id="pop-t">Qual tamanho você deseja?</h3><p>Escolha o tamanho para ver o modelo com as medidas.</p>
      <div class="pop-opts" role="radiogroup" aria-label="Tamanho">${p.opcoes.map((o, i) => `<button type="button" class="popt${i === esc_ ? ' on' : ''}" role="radio" aria-checked="${i === esc_}" data-i="${i}"><span><b>${esc(o.nome)}</b><small>${[o.d ? `Ø ${o.d} cm` : '', o.h ? `${o.h} cm de altura` : '', o.porcoes ? `serve ${o.porcoes}` : ''].filter(Boolean).join(' · ')}</small></span></button>`).join('')}</div>
      <button type="button" class="btn btn-primary btn-lg" id="pop-ok">${ico('cube')}Ver o modelo com as medidas</button></div>`;
    box.appendChild(pop);
    const fecha = () => pop.remove();
    $('.pop-x', pop).addEventListener('click', fecha);
    pop.addEventListener('click', (e) => { if (e.target === pop) fecha(); });
    $$('.popt', pop).forEach((b) => b.addEventListener('click', () => { esc_ = +b.dataset.i; $$('.popt', pop).forEach((x) => { const on = x === b; x.classList.toggle('on', on); x.setAttribute('aria-checked', on); }); }));
    $('#pop-ok', pop).addEventListener('click', async () => {
      const mudou = esc_ !== M.op; M.op = esc_; atualizaProduto(); fecha();
      if (M.viewerAberto && M.mv && mudou) M.carregando = montaViewer(); else await abre3d();
      await M.carregando;
    });
    setTimeout(() => { const x = $('.popt.on', pop); if (x) x.focus(); }, 50);
  }

  /* ---------- 3D + AR (carregado só no clique) ---------- */
  function cotasPontos(mv, cfg) {
    const d = mv.getDimensions(), c = mv.getBoundingBoxCenter(), r = cfg.prop, rh = cfg.ph || 1;
    const w = d.x * r / 2, y0 = c.y - d.y / 2;
    return { a: [c.x - w, y0, c.z], b: [c.x + w, y0, c.z], t: [c.x + w * 1.1, y0 + d.y * rh, c.z], b2: [c.x + w * 1.1, y0, c.z] };
  }
  const posHp = (mv, n) => { const h = mv.queryHotspot(n); return h && h.canvasPosition ? { x: h.canvasPosition.x, y: h.canvasPosition.y } : null; };
  function desenhaCotas() {
    if (!M || !M.svg || !M.mv) return;
    const A = posHp(M.mv, 'hotspot-a'), B = posHp(M.mv, 'hotspot-b'), T = posHp(M.mv, 'hotspot-t'), B2 = posHp(M.mv, 'hotspot-b2');
    if (!A || !B || !T || !B2 || !M.medidas) { M.svg.innerHTML = ''; return; }
    const o = M.p.opcoes[M.op], mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 24 };
    M.svg.innerHTML = `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/><line x1="${B2.x}" y1="${B2.y}" x2="${T.x}" y2="${T.y}"/>${o.d ? `<text x="${mid.x}" y="${mid.y}" text-anchor="middle">Ø ${o.d} cm</text>` : ''}${o.h ? `<text x="${T.x + 12}" y="${(B2.y + T.y) / 2}">${o.h} cm</text>` : ''}`;
  }
  // O model-viewer lança erro interno ao mudar `scale` depois de carregado; por isso recriamos o elemento (GLB em cache).
  async function montaViewer() {
    const st = M; const viewer = $('#viewer');
    try { await import('/vendor/model-viewer.min.js'); } catch (e) { toast('Não foi possível carregar o 3D.'); fecha3d(); return; }
    if (M !== st) return;
    if (st.mv) { st.mv.remove(); st.mv = null; }
    if (st.svg) st.svg.innerHTML = '';
    const s = st.p.opcoes[st.op].s, sy = st.p.opcoes[st.op].sy || s, cfg = st.p.modelo;
    const novo = document.createElement('model-viewer');
    const at = { src: cfg.src, alt: `${st.p.nome} em 3D`, loading: 'eager', 'camera-controls': '', 'touch-action': 'pan-y', 'shadow-intensity': '1.1', 'shadow-softness': '.9', exposure: '1.05', 'environment-image': 'neutral', 'camera-orbit': '0deg 82deg auto', 'interaction-prompt': 'none', ar: '', 'ar-modes': 'webxr scene-viewer quick-look', 'ar-scale': 'fixed', 'ar-placement': 'floor', scale: `${s} ${sy} ${s}` };
    if (!st.medidas) at['auto-rotate'] = '';
    for (const [k, v] of Object.entries(at)) novo.setAttribute(k, v);
    viewer.prepend(novo); st.mv = novo;
    await new Promise((res) => novo.addEventListener('load', res, { once: true }));
    if (M !== st) return;
    const pt = cotasPontos(novo, cfg);
    [['a', pt.a], ['b', pt.b], ['t', pt.t], ['b2', pt.b2]].forEach(([n, p]) => { const h = document.createElement('div'); h.className = 'hp'; h.slot = 'hotspot-' + n; h.dataset.position = p.map((v) => v + 'm').join(' '); h.dataset.normal = '0 0 1'; novo.appendChild(h); });
    if (!st.svg) { st.svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); st.svg.setAttribute('class', 'cotas'); st.svg.setAttribute('aria-hidden', 'true'); viewer.appendChild(st.svg); }
    novo.addEventListener('camera-change', desenhaCotas);
    requestAnimationFrame(desenhaCotas);
  }
  async function abre3d() {
    if (!M) return;
    const viewer = $('#viewer');
    if (M.viewerAberto) return M.carregando;
    M.viewerAberto = true; viewer.hidden = false; 
    if (M.mv) return M.carregando;
    viewer.innerHTML = `<span class="vhint">${ico('rotate')}arraste para girar</span><button type="button" class="icon-btn vclose" aria-label="Fechar 3D">${ico('x')}</button><button type="button" class="btn btn-ghost btn-sm vmed" aria-pressed="true">${ico('ruler')}Medidas</button><button type=\"button\" class=\"btn btn-primary btn-sm var\" id=\"v-ar\">${ico('ar')}Ver na minha mesa</button>`;
    $('.vclose', viewer).addEventListener('click', fecha3d);
    $('#v-ar', viewer).addEventListener('click', () => { if (M && M.mv && M.mv.canActivateAR) M.mv.activateAR(); else toast('Pelo computador você vê o modelo e as medidas. No celular, este botão abre a câmera.'); });
    $('.vmed', viewer).addEventListener('click', (e) => { M.medidas = !M.medidas; e.currentTarget.setAttribute('aria-pressed', M.medidas); if (M.mv) { if (M.medidas) { M.mv.removeAttribute('auto-rotate'); M.mv.cameraOrbit = '0deg 82deg auto'; } else M.mv.setAttribute('auto-rotate', ''); } desenhaCotas(); });
    M.carregando = montaViewer();
    return M.carregando;
  }
  function fecha3d() { if (!M) return; M.viewerAberto = false; const v = $('#viewer'); if (v) v.hidden = true; }

  /* ---------- vitrine: abas, busca ---------- */
  const abas = $$('.tab');
  if (abas.length && $('.vitrine')) {
    const secs = $$('.vitrine');
    const marca = (id) => { abas.forEach((a) => { const on = a.dataset.sec === id; a.classList.toggle('on', on); if (on) { const box = a.parentElement; box.scrollTo({ left: a.offsetLeft - 16, behavior: reduce ? 'auto' : 'smooth' }); } }); };
    const io = new IntersectionObserver((es) => { es.forEach((e) => { if (e.isIntersecting) marca(e.target.dataset.sec); }); }, { rootMargin: '-140px 0px -60% 0px' });
    secs.forEach((s) => io.observe(s));
    const q = $('#q');
    const filtra = () => {
      const t = q.value.toLowerCase().trim();
      $$('.card').forEach((c) => { c.hidden = !!t && !c.dataset.nome.includes(t); });
      secs.forEach((s) => { s.hidden = !!t && !$$('.card:not([hidden])', s).length; });
    };
    q.addEventListener('input', () => { filtra(); if (q.value.trim()) $('.vitrine:not([hidden])')?.scrollIntoView(); });
    $$('.card-link').forEach((a) => a.addEventListener('click', (e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); abreProduto(a.dataset.open); }));
  }
  $$('a[data-open]:not(.card-link)').forEach((a) => a.addEventListener('click', (e) => { e.preventDefault(); abreProduto(a.dataset.open); }));
  const nf = $('#news-form'); if (nf) nf.addEventListener('submit', (e) => { e.preventDefault(); confete(nf.querySelector('button')); toast('Cadastro de exemplo: nada foi enviado.'); nf.reset(); });
  if (!$('.vitrine')) { const q = $('#q'); if (q) q.closest('form').addEventListener('submit', (e) => e.preventDefault()); }

  /* ---------- calibrar ---------- */
  const CD = $('#calib-data');
  if (CD) {
    const lista = JSON.parse(CD.textContent);
    const ps = $('#c-prod'), os = $('#c-op'), rg = $('#c-esc'), dm = $('#c-diam'), stage = $('#calib-stage');
    let mv = null, natural = null;
    const FOV = 30, R = 1.2;
    const cur = () => lista.find((p) => p.slug === ps.value);
    const ajustaRegua = () => { const h = stage.clientHeight, vis = 2 * R * Math.tan((FOV / 2) * Math.PI / 180) * 100; $('#regua').style.height = (20 * h / vis) + 'px'; };
    // Modelo com escala s à distância R equivale ao modelo sem escala à distância R/s (evita mudar `scale` ao vivo).
    function calcula() {
      const p = cur(), s = +rg.value; $('#c-esc-v').textContent = s.toFixed(3);
      if (mv && s > 0) mv.cameraOrbit = `0deg 90deg ${(R / s).toFixed(3)}m`;
      if (natural) {
        const cm = natural * p.prop * s * 100; $('#c-cm').textContent = cm.toFixed(1) + ' cm';
        const alvo = +dm.value || 0, sug = alvo ? alvo / (natural * p.prop * 100) : 0;
        $('#c-sug').textContent = alvo ? sug.toFixed(3) : '—';
        $('#c-json').textContent = alvo ? `"ar_escala": ${sug.toFixed(3)}  (calibrado: true)` : '—';
      }
    }
    function carregaOpcoes() { const p = cur(); os.innerHTML = p.opcoes.map((o, i) => `<option value="${i}">${o.nome}${o.d ? ' · Ø ' + o.d + ' cm' : ''}</option>`).join(''); aplicaOpcao(); }
    function aplicaOpcao() { const o = cur().opcoes[+os.value]; rg.value = o.s; dm.value = o.d || ''; calcula(); }
    async function monta() {
      await import('/vendor/model-viewer.min.js');
      if (mv) mv.remove();
      const novo = document.createElement('model-viewer'), s0 = +rg.value || 1;
      for (const [k, v] of Object.entries({ src: cur().src, alt: 'Modelo para calibração', 'camera-orbit': `0deg 90deg ${(R / s0).toFixed(3)}m`, 'min-camera-orbit': 'auto auto 0.05m', 'max-camera-orbit': 'auto auto 60m', 'field-of-view': FOV + 'deg', 'environment-image': 'neutral', 'interaction-prompt': 'none', 'disable-zoom': '', 'disable-pan': '', 'disable-tap': '' })) novo.setAttribute(k, v);
      stage.prepend(novo); mv = novo;
      novo.addEventListener('load', () => { natural = novo.getDimensions().x; calcula(); }, { once: true });
    }
    ps.addEventListener('change', async () => { natural = null; carregaOpcoes(); await monta(); });
    os.addEventListener('change', aplicaOpcao); rg.addEventListener('input', calcula); dm.addEventListener('input', calcula);
    $('#c-copy').addEventListener('click', async () => { const v = $('#c-sug').textContent; try { await navigator.clipboard.writeText(v); toast('Valor copiado: ' + v); } catch (e) { toast('Copie manualmente: ' + v); } });
    addEventListener('resize', ajustaRegua); ajustaRegua(); carregaOpcoes(); monta();
  }


  /* ---------- animações leves (desligadas com prefers-reduced-motion) ---------- */
  if (!reduce && 'IntersectionObserver' in window) {
    const alvos = $$('.sec-hd, .card, .etapa, .mesa, .sobre-in > *, .news-in');
    const vh = innerHeight;
    const io2 = new IntersectionObserver((es) => es.forEach((e) => { if (e.isIntersecting) { e.target.classList.add('in'); io2.unobserve(e.target); } }), { rootMargin: '0px 0px -8% 0px' });
    alvos.forEach((el, i) => { if (el.getBoundingClientRect().top < vh) return; el.classList.add('rv'); el.style.setProperty('--d', `${(i % 4) * 70}ms`); io2.observe(el); });
    // segurança: se algo não revelar em 4s (ex.: aba em segundo plano), mostra tudo
    setTimeout(() => $$('.rv:not(.in)').forEach((el) => el.classList.add('in')), 4000);
  }
  function voaFoto(origem, src) {
    const alvo = $('#open-cart'); alvo.classList.remove('pulse'); void alvo.offsetWidth;
    setTimeout(() => alvo.classList.add('pulse'), reduce ? 0 : 700);
    if (reduce || !origem) return;
    const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect(), s0 = Math.min(a.width, a.height, 220);
    const el = document.createElement('div'); el.className = 'voa-foto';
    el.style.cssText = `left:${a.left + a.width / 2 - s0 / 2}px;top:${a.top + a.height / 2 - s0 / 2}px;width:${s0}px;height:${s0}px;${src ? `background-image:url("${src}")` : 'background:#FFD3DE'}`;
    document.body.appendChild(el);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    el.animate([{ transform: 'translate(0,0) scale(1) rotate(0deg)', opacity: 1, offset: 0 }, { transform: `translate(${dx * .45}px,${dy * .45 - 120}px) scale(.55) rotate(-8deg)`, opacity: 1, offset: .55 }, { transform: `translate(${dx}px,${dy}px) scale(.08) rotate(14deg)`, opacity: .6, offset: 1 }], { duration: 900, easing: 'cubic-bezier(.5,0,.3,1)' }).onfinish = () => el.remove();
  }
  function voa(origem) {
    const alvo = $('#open-cart'); alvo.classList.remove('pulse'); void alvo.offsetWidth; alvo.classList.add('pulse');
    if (reduce || !origem) return;
    const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'voa'; el.innerHTML = ico('plus');
    el.style.left = a.left + a.width / 2 - 15 + 'px'; el.style.top = a.top + a.height / 2 - 15 + 'px';
    document.body.appendChild(el);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    el.animate([{ transform: 'translate(0,0) scale(1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 80}px) scale(1.25)`, opacity: 1, offset: .5 }, { transform: `translate(${dx}px,${dy}px) scale(.35)`, opacity: .25 }], { duration: 700, easing: 'cubic-bezier(.4,0,.3,1)' }).onfinish = () => el.remove();
  }


  /* ---------- design: inclinação dos cards, parallax do hero e confete ---------- */
  function confete(el) {
    if (reduce || !el) return;
    const r = el.getBoundingClientRect(), cx = r.left + r.width / 2, cy = r.top + r.height / 2, cores = ['#E5456B', '#E8B54A', '#FFD3DE', '#CF3A5D', '#FFFFFF'];
    for (let i = 0; i < 16; i++) {
      const d = document.createElement('i'); d.className = 'conf'; d.style.cssText = `left:${cx}px;top:${cy}px;background:${cores[i % 5]}`; document.body.appendChild(d);
      const a = Math.random() * Math.PI * 2, v = 60 + Math.random() * 100;
      d.animate([{ transform: 'translate(0,0) rotate(0)', opacity: 1 }, { transform: `translate(${Math.cos(a) * v}px,${Math.sin(a) * v + 50}px) rotate(${Math.random() * 540}deg)`, opacity: 0 }], { duration: 700 + Math.random() * 500, easing: 'cubic-bezier(.2,.7,.3,1)' }).onfinish = () => d.remove();
    }
  }
  if (!reduce && matchMedia('(hover:hover) and (pointer:fine)').matches) {
    document.addEventListener('pointermove', (e) => {
      const t = e.target; if (!t.closest) return;
      const c = t.closest('.card-link');
      if (c) { const r = c.getBoundingClientRect(), x = (e.clientX - r.left) / r.width, y = (e.clientY - r.top) / r.height; c.style.setProperty('--ry', ((x - .5) * 10).toFixed(2) + 'deg'); c.style.setProperty('--rx', ((.5 - y) * 8).toFixed(2) + 'deg'); c.style.setProperty('--mx', (x * 100).toFixed(1) + '%'); c.style.setProperty('--my', (y * 100).toFixed(1) + '%'); }
      const h = t.closest('.hero');
      if (h) { const r = h.getBoundingClientRect(); h.style.setProperty('--px', (((e.clientX - r.left) / r.width - .5) * 2).toFixed(3)); h.style.setProperty('--py', (((e.clientY - r.top) / r.height - .5) * 2).toFixed(3)); }
    }, { passive: true });
    document.addEventListener('pointerout', (e) => {
      const t = e.target; if (!t.closest) return;
      const c = t.closest('.card-link'); if (c && !c.contains(e.relatedTarget)) { c.style.setProperty('--rx', '0deg'); c.style.setProperty('--ry', '0deg'); }
      const h = t.closest('.hero'); if (h && !h.contains(e.relatedTarget)) { h.style.setProperty('--px', 0); h.style.setProperty('--py', 0); }
    });
  }
  document.addEventListener('pointerdown', (e) => {
    if (reduce || !e.target.closest) return; const b = e.target.closest('.btn,.cart-btn,.pill-btn,.add-btn,.tab,.chip'); if (!b) return;
    const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 1.6, sp = document.createElement('span'); sp.className = 'ripple';
    sp.style.cssText = `width:${d}px;height:${d}px;left:${e.clientX - r.left - d / 2}px;top:${e.clientY - r.top - d / 2}px`; b.appendChild(sp); setTimeout(() => sp.remove(), 650);
  });
  const heroEl = $('.hero');
  if (heroEl && 'IntersectionObserver' in window) new IntersectionObserver((es) => es.forEach((e) => heroEl.classList.toggle('fora', !e.isIntersecting))).observe(heroEl);
  if (heroEl && !reduce) { let raf = 0; addEventListener('scroll', () => { if (raf) return; raf = requestAnimationFrame(() => { raf = 0; heroEl.style.setProperty('--sy', Math.min(scrollY, 900)); }); }, { passive: true }); }


  /* ---------- app instalável (PWA) + desconto de instalação ---------- */
  const APP_PCT = PED.app_desconto_pct || 0, APP_KEY = 'minha-doceria-app-v1';
  let adiado = null; // evento beforeinstallprompt (instalação automática, quando o navegador permite)
  const standalone = () => matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const lerApp = () => { try { return JSON.parse(localStorage.getItem(APP_KEY) || '{}'); } catch (e) { return {}; } };
  const gravaApp = (o) => { try { localStorage.setItem(APP_KEY, JSON.stringify({ ...lerApp(), ...o })); } catch (e) { /* ignora */ } };
  function liberaDesconto() {
    if (!APP_PCT || S.appDesc) return;
    S.appDesc = true; salvar(); toast(`App instalado! ${APP_PCT}% de desconto liberado no seu pedido.`);
  }
  function esconderBanner(lembrar) {
    const b = $('#app-banner'); if (!b) return;
    if (lembrar) gravaApp({ fechadoEm: Date.now() });
    b.classList.remove('on'); setTimeout(() => b.remove(), 450);
  }
  function mostraBanner() {
    if ($('#app-banner') || standalone() || !APP_PCT || !$('.vitrine')) return;
    const st = lerApp(); if (st.instalado || (st.fechadoEm && Date.now() - st.fechadoEm < 7 * 864e5)) return;
    const b = document.createElement('aside'); b.id = 'app-banner'; b.className = 'app-banner'; b.setAttribute('role', 'dialog'); b.setAttribute('aria-label', 'Instalar o aplicativo');
    b.innerHTML = `<span class="ab-ic">${ico('phone')}</span><div class="ab-tx"><b>Instale o app e ganhe ${APP_PCT}% de desconto</b><small>Peça mais rápido, direto da tela inicial.</small></div><div class="ab-bt"><button type="button" class="btn btn-primary btn-sm" id="ab-ok">Instalar</button><button type="button" class="ab-x" id="ab-no" aria-label="Agora não">${ico('x')}</button></div>`;
    document.body.appendChild(b); requestAnimationFrame(() => requestAnimationFrame(() => b.classList.add('on')));
    $('#ab-ok').addEventListener('click', () => { esconderBanner(false); instalar(); });
    $('#ab-no').addEventListener('click', () => esconderBanner(true));
  }
  function abreInstrucoes() {
    if (modalAberto) fechaModal({ semHistorico: true });
    modalAberto = 'app'; ultimoFoco = document.activeElement; modal.hidden = false; travaScroll(true);
    const ua = navigator.userAgent, ios = /iphone|ipad|ipod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), android = /android/i.test(ua);
    const passos = ios
      ? [['share', 'Toque em Compartilhar', 'No ícone de quadrado com seta, na barra do Safari. No iPhone, precisa ser pelo Safari.'], ['plus', 'Escolha “Adicionar à Tela de Início”', 'Role a lista se precisar e confirme em “Adicionar”.'], ['phone', 'Abra o app pela tela inicial', 'É ao abrir o app instalado que o desconto é liberado.']]
      : android
        ? [['dots', 'Abra o menu do navegador', 'Os três pontinhos, no canto da tela.'], ['phone', 'Toque em “Instalar app”', 'Ou em “Adicionar à tela inicial”, conforme o seu celular.'], ['check', 'Confirme e abra pelo ícone', 'É ao abrir o app instalado que o desconto é liberado.']]
        : [['phone', 'Procure o ícone de instalar', 'Na barra de endereço do Chrome ou do Edge, à direita.'], ['check', 'Clique em Instalar', 'O app abre numa janela própria.'], ['cart', 'Faça o pedido pelo app', 'É ao abrir o app instalado que o desconto é liberado.']];
    modal.innerHTML = `<div class="pbox" role="dialog" aria-modal="true" aria-labelledby="ap-t"><button type="button" class="icon-btn mclose" id="ap-x" aria-label="Fechar">${ico('x')}</button>
      <h2 id="ap-t">Instale o app e ganhe ${APP_PCT}%</h2><p>Seu navegador não abriu a instalação automática. Faça assim, leva poucos segundos:</p>
      <ol class="passos">${passos.map(([ic, t, d]) => `<li><span class="pn">${ico(ic)}</span><span><b>${t}</b><small>${d}</small></span></li>`).join('')}</ol>
      <p class="nota-app">O desconto vale no primeiro pedido feito pelo app e aparece na sacola.</p><button type="button" class="btn btn-primary btn-lg" id="ap-ok">Entendi</button></div>`;
    $('#ap-x').addEventListener('click', () => fechaModal()); $('#ap-ok').addEventListener('click', () => fechaModal());
    setTimeout(() => { const x = $('#ap-ok'); if (x) x.focus(); }, 60);
  }
  async function instalar() {
    if (standalone()) { liberaDesconto(); toast('Você já está usando o app.'); return; }
    if (adiado) {
      const ev = adiado; adiado = null;
      try { await ev.prompt(); const r = await ev.userChoice; if (r && r.outcome === 'accepted') { gravaApp({ instalado: true }); liberaDesconto(); return; } } catch (e) { /* cai no passo a passo */ }
      toast('Tudo bem! O convite continua no topo do site.'); return;
    }
    abreInstrucoes();
  }
  addEventListener('beforeinstallprompt', (e) => { e.preventDefault(); adiado = e; });
  addEventListener('appinstalled', () => { adiado = null; gravaApp({ instalado: true }); liberaDesconto(); esconderBanner(false); });
  if (standalone()) { gravaApp({ instalado: true }); liberaDesconto(); }
  const linkApp = $('#app-link');
  if (linkApp) { if (standalone() || lerApp().instalado) { linkApp.hidden = true; const sep = $('.app-sep'); if (sep) sep.hidden = true; } else linkApp.addEventListener('click', instalar); }
  setTimeout(mostraBanner, reduce ? 800 : 3500);
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) addEventListener('load', () => navigator.serviceWorker.register('/sw.js').catch(() => {}));

  atualizaTopo();
  const abrir = document.body.dataset.open;
  if (abrir) abreProduto(abrir, { historico: false });
})();
