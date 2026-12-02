/* Doce Ateliê — cliente: sacola, filtros, hero por scroll, galeria, 3D/AR lazy, calibração. Sem dependências. */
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

  /* ---------- toast ---------- */
  let tt;
  function toast(msg) {
    const t = $('#toast'); t.textContent = msg; t.classList.add('on');
    clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600);
  }

  /* ---------- estado da sacola (localStorage com try/catch) ---------- */
  const KEY = 'doce-atelie-sacola-v2';
  const vazio = () => ({ items: [], comps: {}, bump: false, mode: 'entrega', nome: '', data: '', hora: '', end: '' });
  let S = vazio();
  try { const raw = localStorage.getItem(KEY); if (raw) S = Object.assign(vazio(), JSON.parse(raw)); } catch (e) { /* modo privado: segue sem persistir */ }
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(S)); } catch (e) { /* ignora */ } };

  const calc = () => {
    let sub = 0;
    for (const it of S.items) { const p = prod(it.slug); if (p && p.opcoes[it.op]) sub += p.opcoes[it.op].preco * it.qty; }
    for (const [id, q] of Object.entries(S.comps)) { const c = comp(id); if (c) sub += c.preco * q; }
    if (S.bump) sub += DATA.order_bump.preco;
    const gratis = sub >= PED.frete_gratis_acima;
    const fee = S.mode === 'entrega' && sub > 0 && !gratis ? PED.taxa_entrega : 0;
    const pix = sub * (PED.desconto_pix_pct / 100);
    return { sub, fee, pix, gratis, total: sub + fee - pix };
  };
  const qtdTotal = () => S.items.reduce((a, i) => a + i.qty, 0) + Object.values(S.comps).reduce((a, b) => a + b, 0) + (S.bump ? 1 : 0);
  const atualizaContador = () => { $('#cart-count').textContent = qtdTotal(); };

  function addItem(slug, op, qty, recado) {
    const ex = S.items.find((i) => i.slug === slug && i.op === op && i.recado === recado);
    if (ex) ex.qty += qty; else S.items.push({ slug, op, qty, recado });
    salvar(); atualizaContador();
  }
  function addComp(id) { S.comps[id] = (S.comps[id] || 0) + 1; salvar(); atualizaContador(); }

  /* ---------- drawer ---------- */
  const drawer = $('#drawer'), overlay = $('#overlay');
  let ultimoFoco = null;
  function abreCarrinho() {
    ultimoFoco = document.activeElement; drawCart();
    overlay.hidden = false; requestAnimationFrame(() => overlay.classList.add('on'));
    drawer.classList.add('on'); drawer.setAttribute('aria-hidden', 'false');
    setTimeout(() => $('#close-cart').focus(), 50);
  }
  function fechaCarrinho() {
    overlay.classList.remove('on'); drawer.classList.remove('on'); drawer.setAttribute('aria-hidden', 'true');
    setTimeout(() => { overlay.hidden = true; }, 260);
    if (ultimoFoco) ultimoFoco.focus();
  }
  $('#open-cart').addEventListener('click', abreCarrinho);
  $('#close-cart').addEventListener('click', fechaCarrinho);
  overlay.addEventListener('click', fechaCarrinho);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && drawer.classList.contains('on')) fechaCarrinho(); });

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
      body.innerHTML = `<div class="vazio-cart">${ico('cart')}<p>Sua sacola está vazia.</p><a class="btn btn-ghost" href="/#cardapio" id="ir-cardapio">Ver o cardápio</a></div>`;
      foot.innerHTML = ''; $('#ir-cardapio').addEventListener('click', fechaCarrinho); return;
    }
    const c = calc();
    const falta = Math.max(0, PED.frete_gratis_acima - c.sub);
    const pct = Math.min(100, (c.sub / PED.frete_gratis_acima) * 100);
    const linhas = S.items.map((it, i) => {
      const p = prod(it.slug); if (!p) return '';
      const o = p.opcoes[it.op];
      return `<div class="li"><div class="th">${p.thumb ? `<img src="${p.thumb}" alt="">` : ico('cake')}</div>
        <div><b>${esc(p.nome)}</b><small>${esc(o.nome)}${it.recado ? ' · “' + esc(it.recado) + '”' : ''}</small>
        <div class="li-q"><div class="mini-qty"><button type="button" data-q="-1" data-i="${i}" aria-label="Diminuir">${ico('minus')}</button><span>${it.qty}</span><button type="button" data-q="1" data-i="${i}" aria-label="Aumentar">${ico('plus')}</button></div><button type="button" class="rm" data-rm="${i}">remover</button></div></div>
        <b>${brl(o.preco * it.qty)}</b></div>`;
    }).join('');
    const extras = Object.entries(S.comps).map(([id, q]) => { const cp = comp(id); return cp ? `<div class="li"><div class="th">${ico(cp.icone)}</div><div><b>${esc(cp.nome)}</b><small>${esc(cp.descricao)}</small><div class="li-q"><div class="mini-qty"><button type="button" data-cq="-1" data-id="${id}" aria-label="Diminuir">${ico('minus')}</button><span>${q}</span><button type="button" data-cq="1" data-id="${id}" aria-label="Aumentar">${ico('plus')}</button></div></div></div><b>${brl(cp.preco * q)}</b></div>` : ''; }).join('');
    const bumpLi = S.bump ? '' : '';
    const sug = sugestoes();
    const horarios = PED.horarios.map((h) => `<option value="${esc(h)}"${S.hora === h ? ' selected' : ''}>${esc(h)}</option>`).join('');
    body.innerHTML = `
      <div class="frete">${c.gratis ? `<p>${ico('check')}<span>Frete grátis garantido.</span></p>` : `<p>${ico('truck')}<span>Faltam <b>${brl(falta)}</b> para frete grátis.</span></p>`}<div class="bar"><i style="width:${pct}%"></i></div></div>
      <div class="dsec">${linhas}${extras}</div>
      ${sug.length ? `<div class="dsec"><p class="lbl mono">Adicione ao pedido</p>${sug.map((s) => `<div class="sug"><span class="comp-ic">${ico(s.icone)}</span><div><b>${esc(s.nome)}</b><small>${esc(s.descricao)}</small></div><button type="button" class="btn btn-ghost btn-sm" data-sug="${s.id}">${ico('plus')}${brl(s.preco)}</button></div>`).join('')}</div>` : ''}
      <label class="bump"><input type="checkbox" id="bump" ${S.bump ? 'checked' : ''}><span><b>${esc(DATA.order_bump.titulo)} · +${brl(DATA.order_bump.preco)}</b><small>${esc(DATA.order_bump.descricao)}</small></span></label>
      <div class="dsec"><p class="lbl mono">Como você quer receber?</p>
        <div class="seg"><button type="button" data-mode="entrega" class="${S.mode === 'entrega' ? 'on' : ''}">${ico('truck')}Entrega</button><button type="button" data-mode="retirada" class="${S.mode === 'retirada' ? 'on' : ''}">${ico('store')}Retirada</button></div>
        <div class="fld"><input id="f-nome" placeholder="Seu nome" autocomplete="name" value="${esc(S.nome)}">
        <div class="fld2"><input id="f-data" type="date" min="${minData()}" value="${esc(S.data)}" aria-label="Data (mínimo ${PED.antecedencia_horas}h)"><select id="f-hora" aria-label="Horário"><option value="">Horário</option>${horarios}</select></div>
        ${S.mode === 'entrega' ? `<input id="f-end" placeholder="Endereço de entrega" autocomplete="street-address" value="${esc(S.end)}">` : ''}</div>
        <p class="nota">Encomendas com no mínimo ${PED.antecedencia_horas}h de antecedência.</p></div>`;
    foot.innerHTML = `<div class="row"><span>Subtotal</span><b>${brl(c.sub)}</b></div>
      <div class="row"><span>${S.mode === 'entrega' ? 'Entrega' : 'Retirada'}</span><b>${c.fee ? brl(c.fee) : 'grátis'}</b></div>
      <div class="row pix"><span>Desconto Pix (${PED.desconto_pix_pct}%)</span><b>− ${brl(c.pix)}</b></div>
      <div class="row tot"><span>Total no Pix</span><span>${brl(c.total)}</span></div>
      <button type="button" class="btn btn-wa" id="finaliza">${ico('whatsapp')}Enviar pedido no WhatsApp</button>`;
    wireCart();
  }

  function wireCart() {
    const body = $('#cart-body');
    $$('[data-q]', body).forEach((b) => b.addEventListener('click', () => { const it = S.items[+b.dataset.i]; it.qty += +b.dataset.q; if (it.qty < 1) S.items.splice(+b.dataset.i, 1); salvar(); atualizaContador(); drawCart(); }));
    $$('[data-rm]', body).forEach((b) => b.addEventListener('click', () => { S.items.splice(+b.dataset.rm, 1); salvar(); atualizaContador(); drawCart(); }));
    $$('[data-cq]', body).forEach((b) => b.addEventListener('click', () => { const id = b.dataset.id; S.comps[id] = (S.comps[id] || 0) + +b.dataset.cq; if (S.comps[id] < 1) delete S.comps[id]; salvar(); atualizaContador(); drawCart(); }));
    $$('[data-sug]', body).forEach((b) => b.addEventListener('click', () => { addComp(b.dataset.sug); drawCart(); }));
    $('#bump').addEventListener('change', (e) => { S.bump = e.target.checked; salvar(); atualizaContador(); drawCart(); });
    $$('[data-mode]', body).forEach((b) => b.addEventListener('click', () => { S.mode = b.dataset.mode; salvar(); drawCart(); }));
    const bind = (id, k) => { const el = $(id); if (el) el.addEventListener('input', () => { S[k] = el.value; salvar(); }); };
    bind('#f-nome', 'nome'); bind('#f-data', 'data'); bind('#f-hora', 'hora'); bind('#f-end', 'end');
    $('#finaliza').addEventListener('click', finaliza);
  }

  function finaliza() {
    if (!S.items.length && !Object.keys(S.comps).length && !S.bump) return;
    if (S.data && S.data < minData()) { toast(`Data mínima: ${minData().split('-').reverse().join('/')} (${PED.antecedencia_horas}h)`); return; }
    const c = calc();
    const L = [`Olá, ${DATA.nomeLoja}! Quero fazer um pedido:`, ''];
    for (const it of S.items) { const p = prod(it.slug), o = p.opcoes[it.op]; L.push(`• ${it.qty}x ${p.nome} (${o.nome}) — ${brl(o.preco * it.qty)}${it.recado ? `\n   Recado: ${it.recado}` : ''}`); }
    for (const [id, q] of Object.entries(S.comps)) { const cp = comp(id); L.push(`• ${q}x ${cp.nome} — ${brl(cp.preco * q)}`); }
    if (S.bump) L.push(`• ${DATA.order_bump.titulo} — ${brl(DATA.order_bump.preco)}`);
    L.push('', `${S.mode === 'entrega' ? 'Entrega' : 'Retirada'}: ${S.data ? S.data.split('-').reverse().join('/') : 'a combinar'}${S.hora ? ' · ' + S.hora : ''}`);
    if (S.mode === 'entrega') L.push(`Endereço: ${S.end || 'a informar'}`);
    L.push(`Nome: ${S.nome || 'a informar'}`, '', `Subtotal: ${brl(c.sub)}`, `Entrega: ${c.fee ? brl(c.fee) : 'grátis'}`, `Desconto Pix (${PED.desconto_pix_pct}%): − ${brl(c.pix)}`, `*Total no Pix: ${brl(c.total)}*`);
    window.open(`https://wa.me/${DATA.whatsapp}?text=${encodeURIComponent(L.join('\n'))}`, '_blank', 'noopener');
  }

  /* ---------- morango voando para a sacola ---------- */
  function voa(origem) {
    const alvo = $('#open-cart');
    const cb = alvo.classList; const fim = () => { cb.remove('pulse'); void alvo.offsetWidth; cb.add('pulse'); };
    if (reduce || !origem) { fim(); return; }
    const a = origem.getBoundingClientRect(), b = alvo.getBoundingClientRect();
    const el = document.createElement('div'); el.className = 'voa'; el.innerHTML = ico('strawberry');
    el.style.left = a.left + a.width / 2 - 13 + 'px'; el.style.top = a.top + a.height / 2 - 13 + 'px';
    document.body.appendChild(el);
    const dx = b.left + b.width / 2 - (a.left + a.width / 2), dy = b.top + b.height / 2 - (a.top + a.height / 2);
    const an = el.animate([{ transform: 'translate(0,0) scale(1.1)', opacity: 1 }, { transform: `translate(${dx * 0.5}px,${dy * 0.5 - 90}px) scale(1.5) rotate(120deg)`, opacity: 1, offset: 0.5 }, { transform: `translate(${dx}px,${dy}px) scale(.4) rotate(300deg)`, opacity: .2 }], { duration: 750, easing: 'cubic-bezier(.4,0,.3,1)' });
    an.onfinish = () => { el.remove(); fim(); };
  }

  /* ---------- home: busca, filtro, ordenação ---------- */
  const grid = $('#grid');
  if (grid && $('#chips')) {
    let filtro = 'Todos';
    const cards = $$('.card', grid);
    const q = $('#q'), sort = $('#sort');
    const aplica = () => {
      const t = q.value.toLowerCase().trim();
      let n = 0;
      cards.forEach((c) => {
        const okCat = filtro === 'Todos' || (filtro === 'Em 3D' ? c.dataset['3d'] === '1' : c.dataset.cat === filtro);
        const ok = okCat && (!t || c.dataset.nome.includes(t));
        c.hidden = !ok; if (ok) n++;
      });
      const ord = sort.value;
      [...cards].sort((a, b) => ord === '1' ? a.dataset.preco - b.dataset.preco : ord === '2' ? b.dataset.preco - a.dataset.preco : a.dataset.ordem - b.dataset.ordem).forEach((c) => grid.appendChild(c));
      $('#res').textContent = `${n} produto${n === 1 ? '' : 's'}`;
      $('#vazio').hidden = n > 0;
    };
    $$('.chip').forEach((b) => b.addEventListener('click', () => { filtro = b.dataset.filtro; $$('.chip').forEach((x) => { x.classList.toggle('on', x === b); x.setAttribute('aria-pressed', x === b); }); aplica(); }));
    q.addEventListener('input', () => { aplica(); if (q.value.trim() && grid.getBoundingClientRect().top > innerHeight) $('#cardapio').scrollIntoView({ behavior: reduce ? 'auto' : 'smooth' }); });
    sort.addEventListener('change', aplica);
    const qs = new URLSearchParams(location.search).get('q'); if (qs) { q.value = qs; aplica(); }
  } else {
    const q = $('#q'); if (q) q.closest('form').addEventListener('submit', (e) => { e.preventDefault(); location.href = '/?q=' + encodeURIComponent(q.value) + '#cardapio'; });
    if (q) q.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); location.href = '/?q=' + encodeURIComponent(q.value) + '#cardapio'; } });
  }

  /* ---------- hero: bolo monta com o scroll ---------- */
  const track = $('.hero-track');
  if (track) {
    const parts = $$('.cake-part').map((el) => ({ el, r: el.dataset.r.split(',').map(Number) }));
    const labs = $$('.lab');
    const hint = $('#hero-scroll');
    const draw = (p) => {
      parts.forEach(({ el, r }) => {
        const t = Math.min(1, Math.max(0, (p - r[0]) / (r[1] - r[0])));
        const e = 1 - Math.pow(1 - t, 3);
        el.style.opacity = e; el.style.transform = `translateY(${(-46 * (1 - e)).toFixed(1)}px)`;
      });
      labs.forEach((l) => { const n = +l.dataset.lab; l.classList.toggle('on', n === 1 ? p > 0.05 : n === 2 ? p > 0.22 : p > 0.62); });
      if (hint) hint.classList.toggle('off', p > 0.2);
    };
    if (reduce) { draw(1); } else {
      let tick = false;
      const upd = () => {
        tick = false;
        const r = track.getBoundingClientRect();
        const total = r.height - innerHeight;
        const p = total > 0 ? Math.min(1, Math.max(0, -r.top / total)) : 1;
        draw(0.3 + p * 0.7);
      };
      const req = () => { if (!tick) { tick = true; requestAnimationFrame(upd); } };
      addEventListener('scroll', req, { passive: true }); addEventListener('resize', req); upd();
    }
  }

  /* ---------- confete / granulado na newsletter ---------- */
  const spr = $('#sprinkles');
  if (spr && !reduce) {
    const cores = ['#E5456B', '#E8B54A', '#F4EBDD', '#C9783C'];
    for (let i = 0; i < 36; i++) {
      const s = document.createElement('i');
      s.style.left = Math.random() * 100 + '%'; s.style.background = cores[i % cores.length];
      s.style.animationDuration = 4 + Math.random() * 4 + 's'; s.style.animationDelay = -Math.random() * 6 + 's'; s.style.transform = `rotate(${Math.random() * 180}deg)`;
      spr.appendChild(s);
    }
    new IntersectionObserver((es) => es.forEach((e) => $('#news').classList.toggle('on', e.isIntersecting))).observe($('#news'));
  }
  const nf = $('#news-form'); if (nf) nf.addEventListener('submit', (e) => { e.preventDefault(); toast('Cadastro de exemplo: nada foi enviado.'); nf.reset(); });

  /* ---------- botões "Combine com" ---------- */
  $$('[data-add-comp]').forEach((b) => b.addEventListener('click', () => { addComp(b.dataset.addComp); voa(b); toast('Complemento adicionado'); }));

  /* ---------- página de produto ---------- */
  const PD = $('#prod-data');
  if (PD) {
    const P = JSON.parse(PD.textContent);
    let op = P.padrao, qty = 1;
    const sel = () => {
      const o = P.opcoes[op];
      $$('.opt').forEach((b) => { const on = +b.dataset.i === op; b.classList.toggle('on', on); b.setAttribute('aria-checked', on); });
      $('#sp-preco').textContent = brl(o.preco);
      const sd = $('#sp-d'); if (sd) sd.textContent = o.d ? o.d + ' cm' : '—';
      const sh = $('#sp-h'); if (sh) sh.textContent = o.h ? o.h + ' cm' : '—';
      $('#sp-s').textContent = o.porcoes;
      $('#add-label').textContent = `Adicionar à sacola · ${brl(o.preco * qty)}`;
      $('#qv').textContent = qty;
      if (window.__aplicaOpcao3d) window.__aplicaOpcao3d(op);
    };
    $$('.opt').forEach((b) => b.addEventListener('click', () => { op = +b.dataset.i; sel(); }));
    $('#q-').addEventListener('click', () => { qty = Math.max(1, qty - 1); sel(); });
    $('#q\\+').addEventListener('click', () => { qty = Math.min(50, qty + 1); sel(); });
    $('#add-cart').addEventListener('click', (e) => { addItem(P.slug, op, qty, $('#recado').value.trim()); voa(e.currentTarget); toast('Adicionado à sacola'); setTimeout(abreCarrinho, 700); });
    // galeria
    $$('.thumb').forEach((b) => b.addEventListener('click', () => { $$('.slide').forEach((s) => s.classList.toggle('on', s.dataset.i === b.dataset.i)); $$('.thumb').forEach((t) => t.classList.toggle('on', t === b)); close3d(); }));

    // 3D / AR (carregado só no clique)
    const acoes = $('#acoes3d');
    let mv = null, carregando = null, cfg = null, svg = null, medidas = true;
    const viewer = $('#viewer');
    function close3d() { viewer.hidden = true; $('#btn-3d span') && ($('#btn-3d span').textContent = 'Ver modelo 3D'); }
    window.__aplicaOpcao3d = () => { if (mv) { carregando = montaViewer(); } };

    function cotasPontos() {
      const d = mv.getDimensions(), c = mv.getBoundingBoxCenter(), r = cfg.prop, rh = cfg.ph || 1;
      const w = d.x * r / 2, y0 = c.y - d.y / 2;
      return { a: [c.x - w, y0, c.z], b: [c.x + w, y0, c.z], t: [c.x + w * 1.1, y0 + d.y * rh, c.z], b2: [c.x + w * 1.1, y0, c.z] };
    }
    function pos(name) { const h = mv.queryHotspot(name); return h && h.canvasPosition ? { x: h.canvasPosition.x, y: h.canvasPosition.y } : null; }
    function desenhaCotas() {
      if (!svg || !mv) return;
      const A = pos('hotspot-a'), B = pos('hotspot-b'), T = pos('hotspot-t'), B2 = pos('hotspot-b2');
      if (!A || !B || !T || !B2 || !medidas) { svg.innerHTML = ''; return; }
      const o = cfg.opcoes[+$('.opt.on').dataset.i];
      const mid = { x: (A.x + B.x) / 2, y: (A.y + B.y) / 2 + 22 };
      svg.innerHTML = `<line x1="${A.x}" y1="${A.y}" x2="${B.x}" y2="${B.y}"/><line x1="${B2.x}" y1="${B2.y}" x2="${T.x}" y2="${T.y}"/>
        ${o.d ? `<text x="${mid.x}" y="${mid.y}" text-anchor="middle">Ø ${o.d} cm</text>` : ''}${o.h ? `<text x="${T.x + 10}" y="${(B2.y + T.y) / 2}" text-anchor="start">${o.h} cm</text>` : ''}`;
    }
    // O model-viewer lança erro interno ao mudar `scale` depois de carregado; por isso recriamos o elemento (GLB já está em cache).
    async function montaViewer() {
      try { await import('/vendor/model-viewer.min.js'); } catch (e) { toast('Não foi possível carregar o 3D.'); viewer.hidden = true; return; }
      if (mv) { mv.remove(); mv = null; }
      if (svg) svg.innerHTML = '';
      const s = cfg.opcoes[+$('.opt.on').dataset.i].s;
      const novo = document.createElement('model-viewer');
      const at = { src: cfg.src, alt: cfg.alt, loading: 'eager', 'camera-controls': '', 'touch-action': 'pan-y', 'shadow-intensity': '1.1', 'shadow-softness': '.9', exposure: '1.05', 'environment-image': 'neutral', 'camera-orbit': '0deg 82deg auto', 'interaction-prompt': 'none', ar: '', 'ar-modes': 'webxr scene-viewer quick-look', 'ar-scale': 'fixed', 'ar-placement': 'floor', scale: `${s} ${s} ${s}` };
      if (!medidas) at['auto-rotate'] = '';
      for (const [k, v] of Object.entries(at)) novo.setAttribute(k, v);
      viewer.prepend(novo); mv = novo;
      await new Promise((res) => novo.addEventListener('load', res, { once: true }));
      const pt = cotasPontos();
      [['a', pt.a], ['b', pt.b], ['t', pt.t], ['b2', pt.b2]].forEach(([n, p]) => { const h = document.createElement('div'); h.className = 'hp'; h.slot = 'hotspot-' + n; h.dataset.position = p.map((v) => v + 'm').join(' '); h.dataset.normal = '0 0 1'; novo.appendChild(h); });
      if (!svg) { svg = document.createElementNS('http://www.w3.org/2000/svg', 'svg'); svg.setAttribute('class', 'cotas'); svg.setAttribute('aria-hidden', 'true'); viewer.appendChild(svg); addEventListener('resize', desenhaCotas); }
      novo.addEventListener('camera-change', desenhaCotas);
      requestAnimationFrame(desenhaCotas);
    }
    async function abre3d() {
      if (!viewer.hidden) return carregando;
      cfg = JSON.parse(acoes.dataset['3d']);
      viewer.hidden = false;
      $('#btn-3d span').textContent = 'Ver foto';
      if (mv) return carregando;
      viewer.innerHTML = `<span class="vhint mono">${ico('rotate')}arraste para girar</span><button type="button" class="icon-btn vclose" aria-label="Fechar 3D">${ico('x')}</button><button type="button" class="btn btn-ghost btn-sm vmed" aria-pressed="true">${ico('ruler')}Medidas</button>`;
      $('.vclose', viewer).addEventListener('click', close3d);
      $('.vmed', viewer).addEventListener('click', (e) => { medidas = !medidas; e.currentTarget.setAttribute('aria-pressed', medidas); if (mv) { if (medidas) { mv.removeAttribute('auto-rotate'); mv.cameraOrbit = '0deg 82deg auto'; } else mv.setAttribute('auto-rotate', ''); } desenhaCotas(); });
      carregando = montaViewer();
      return carregando;
    }
    if (acoes) {
      $('#btn-3d').addEventListener('click', () => { if (!viewer.hidden) close3d(); else abre3d(); });
      $('#btn-ar').addEventListener('click', async () => {
        await abre3d();
        if (!mv) return;
        if (mv.canActivateAR) mv.activateAR(); else toast('A realidade aumentada funciona no celular (Android ou iPhone compatível).');
      });
    }
    sel();
  }

  /* ---------- calibrar ---------- */
  const CD = $('#calib-data');
  if (CD) {
    const lista = JSON.parse(CD.textContent);
    const ps = $('#c-prod'), os = $('#c-op'), rg = $('#c-esc'), dm = $('#c-diam'), stage = $('#calib-stage');
    let mv = null, natural = null;
    const FOV = 30, R = 1.2; // altura visível no plano do modelo = 2·R·tan(FOV/2)
    const cur = () => lista.find((p) => p.slug === ps.value);
    const ajustaRegua = () => { const h = stage.clientHeight, vis = 2 * R * Math.tan((FOV / 2) * Math.PI / 180) * 100; $('#regua').style.height = (20 * h / vis) + 'px'; };
    // Modelo com escala s à distância R equivale ao modelo sem escala à distância R/s (evita mudar `scale` ao vivo).
    function calcula() {
      const p = cur(), s = +rg.value; $('#c-esc-v').textContent = s.toFixed(3);
      if (mv && s > 0) mv.cameraOrbit = `0deg 90deg ${(R / s).toFixed(3)}m`;
      if (natural) {
        const cm = natural * p.prop * s * 100; $('#c-cm').textContent = cm.toFixed(1) + ' cm';
        const alvo = +dm.value || 0; const sug = alvo ? alvo / (natural * p.prop * 100) : 0;
        $('#c-sug').textContent = alvo ? sug.toFixed(3) : '—';
        $('#c-json').textContent = alvo ? `"ar_escala": ${sug.toFixed(3)}  (calibrado: true)` : '—';
      }
    }
    function carregaOpcoes() { const p = cur(); os.innerHTML = p.opcoes.map((o, i) => `<option value="${i}">${o.nome}${o.d ? ' · Ø ' + o.d + ' cm' : ''}</option>`).join(''); aplicaOpcao(); }
    function aplicaOpcao() { const o = cur().opcoes[+os.value]; rg.value = o.s; dm.value = o.d || ''; calcula(); }
    async function monta() {
      await import('/vendor/model-viewer.min.js');
      if (mv) mv.remove();
      const novo = document.createElement('model-viewer');
      const s0 = +rg.value || 1;
      for (const [k, v] of Object.entries({ src: cur().src, alt: 'Modelo para calibração', 'camera-orbit': `0deg 90deg ${(R / s0).toFixed(3)}m`, 'min-camera-orbit': 'auto auto 0.05m', 'max-camera-orbit': 'auto auto 60m', 'field-of-view': FOV + 'deg', 'environment-image': 'neutral', 'interaction-prompt': 'none', 'disable-zoom': '', 'disable-pan': '', 'disable-tap': '' })) novo.setAttribute(k, v);
      stage.prepend(novo); mv = novo;
      novo.addEventListener('load', () => { natural = novo.getDimensions().x; calcula(); }, { once: true });
    }
    ps.addEventListener('change', async () => { natural = null; carregaOpcoes(); await monta(); });
    os.addEventListener('change', aplicaOpcao); rg.addEventListener('input', calcula); dm.addEventListener('input', calcula);
    $('#c-copy').addEventListener('click', async () => { const v = $('#c-sug').textContent; try { await navigator.clipboard.writeText(v); toast('Valor copiado: ' + v); } catch (e) { toast('Copie manualmente: ' + v); } });
    addEventListener('resize', ajustaRegua); ajustaRegua(); carregaOpcoes(); monta();
  }

  atualizaContador();
})();
