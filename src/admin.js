/* Painel financeiro da doceria — vendas, gastos, investimentos e custos. Tudo no localStorage deste navegador. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const brl = (n) => (Math.round(n * 100) / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pc = (n) => (Math.round(n * 10) / 10).toLocaleString('pt-BR') + '%';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
  const r2 = (n) => Math.round(n * 100) / 100;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const KEY = 'minha-doceria-admin-v2';
  const GCATS = ['Ingredientes', 'Embalagens', 'Gás e energia', 'Mão de obra', 'Entrega', 'Marketing', 'Taxas de pagamento', 'Aluguel e contas', 'Manutenção', 'Outros gastos'];
  const ICATS = ['Equipamentos', 'Site e marca', 'Estoque inicial', 'Reforma e estrutura', 'Outros investimentos'];
  const FREQ = { unico: 'Único', semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' };
  const PAG = ['Pix', 'Dinheiro', 'Cartão', 'Outro'];
  let D = { pin: null, vendas: [], gastos: [], invest: [], custos: {}, ingredientes: [], receitas: [], produtos: [], categorias: [], agente: { whats: '', nome: '', negocio: '' } };
  try { const r = localStorage.getItem(KEY); if (r) D = Object.assign(D, JSON.parse(r)); else { const v1 = JSON.parse(localStorage.getItem('minha-doceria-admin-v1') || 'null'); if (v1 && v1.pin) D.pin = v1.pin; } } catch (e) { /* sem persistência */ }
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('Não foi possível salvar neste navegador.'); } };
  let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); };
  let idc = Math.max(0, ...D.vendas.map((x) => x.id), ...D.gastos.map((x) => x.id), ...D.invest.map((x) => x.id));
  const novoId = () => { idc = Math.max(idc + 1, Date.now()); return idc; };

  D.agente = Object.assign({ whats: '', nome: '', negocio: '' }, D.agente || {});

  /* ---------- catálogo (produtos): a fonte única dos produtos do negócio ---------- */
  const SEED = JSON.parse($('#cat-data').textContent); // {produtos, categorias, complementos} do cardápio original
  const slugify = (x) => x.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'produto';
  function semeiaCatalogo() {
    D.produtos = SEED.produtos.map((p) => ({ ...p, ativo: true, seed: true, opcoes: p.opcoes.map((o, i) => ({ ...o, id: 'o' + i })) }));
    D.categorias = [...SEED.categorias];
  }
  if (!Array.isArray(D.produtos) || !D.produtos.length) semeiaCatalogo();
  if (!Array.isArray(D.categorias) || !D.categorias.length) D.categorias = [...new Set(D.produtos.map((p) => p.categoria))];
  const migra = (k) => (/\|\d+$/.test(k) ? k.replace(/\|(\d+)$/, '|o$1') : k); // vínculos antigos "slug|1" viram "slug|o1"
  (D.receitas || []).forEach((r) => { r.vinculo = migra(r.vinculo || ''); });
  D.custos = Object.fromEntries(Object.entries(D.custos || {}).map(([k, v]) => [migra(k), v]));
  const P = () => D.produtos;
  const pEf = (p, o) => r2(o.preco * (1 - (p.promo && p.promo.pct > 0 ? p.promo.pct : 0) / 100));

  /* ---------- datas ---------- */
  const iso = (d) => new Date(d.getTime() - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10);
  const HOJE = () => iso(new Date());
  const pd = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const addD = (s, n) => { const d = pd(s); d.setDate(d.getDate() + n); return iso(d); };
  const diffD = (a, b) => Math.round((pd(b) - pd(a)) / 864e5);
  const fmtD = (s) => s.split('-').reverse().join('/');
  function preset(k) {
    const t = HOJE(), d = pd(t);
    if (k === 'hoje') return [t, t];
    if (k === '7d') return [addD(t, -6), t];
    if (k === 'mes') return [iso(new Date(d.getFullYear(), d.getMonth(), 1)), iso(new Date(d.getFullYear(), d.getMonth() + 1, 0))];
    if (k === 'ant') return [iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)), iso(new Date(d.getFullYear(), d.getMonth(), 0))];
    if (k === 'ano') return [d.getFullYear() + '-01-01', d.getFullYear() + '-12-31'];
    return ['2000-01-01', t];
  }
  const R = { k: 'mes', from: preset('mes')[0], to: preset('mes')[1] };

  /* ---------- PIN ---------- */
  async function hash(p) { if (crypto && crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('doce:' + p)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); } return 'x' + p.split('').reverse().join(''); }
  const gate = $('#gate'), app = $('#app');
  if (D.pin) { $('#gate-msg').textContent = 'Digite seu PIN para entrar.'; $('#gate-btn').textContent = 'Entrar'; }
  $('#gate-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const h = await hash($('#pin').value.trim());
    if (!D.pin) { D.pin = h; salvar(); entra(); } else if (D.pin === h) entra(); else { toast('PIN incorreto'); $('#pin').value = ''; }
  });
  function entra() { gate.hidden = true; app.hidden = false; render(); }
  $('#sair').addEventListener('click', () => { app.hidden = true; gate.hidden = false; $('#pin').value = ''; });

  /* ---------- cálculo ---------- */
  function ocorr(g, from, to) {
    const out = [], ini = g.data, lim = g.fim && g.fim < to ? g.fim : to;
    if (!g.rec || g.rec === 'unico') { if (ini >= from && ini <= lim) out.push(ini); return out; }
    if (g.rec === 'mensal') {
      const b = pd(ini);
      for (let i = 0; i < 600; i++) { const y = b.getFullYear(), m = b.getMonth() + i, dim = new Date(y, m + 1, 0).getDate(), dt = iso(new Date(y, m, Math.min(b.getDate(), dim))); if (dt > lim) break; if (dt >= from) out.push(dt); }
      return out;
    }
    const passo = g.rec === 'semanal' ? 7 : 14; let dt = ini, n = 0;
    while (dt <= lim && n++ < 5000) { if (dt >= from) out.push(dt); dt = addD(dt, passo); }
    return out;
  }
  function calc(from, to) {
    const vs = D.vendas.filter((v) => v.data >= from && v.data <= to);
    const pagas = vs.filter((v) => v.status === 'pago'), pend = vs.filter((v) => v.status === 'pendente');
    const receita = pagas.reduce((a, v) => a + v.valor, 0), pendente = pend.reduce((a, v) => a + v.valor, 0);
    const eventos = [];
    const ateHoje = to > HOJE() ? HOJE() : to; // gastos só contam até hoje (não projeta o futuro)
    for (const g of D.gastos) for (const dt of ocorr(g, from, ateHoje)) eventos.push({ data: dt, desc: g.descricao, cat: g.categoria, rec: g.rec || 'unico', valor: g.valor, g });
    const gasto = eventos.reduce((a, e) => a + e.valor, 0), cats = {};
    for (const e of eventos) cats[e.cat] = (cats[e.cat] || 0) + e.valor;
    const inv = D.invest.filter((i) => i.data >= from && i.data <= to);
    const prods = {};
    for (const v of pagas) { const k = v.slug || v.produto; const p = prods[k] || (prods[k] = { nome: v.produto, qtd: 0, receita: 0, custo: 0, tam: {} }); p.qtd += v.qtd; p.receita += v.valor; p.custo += v.custo || 0; p.tam[v.opcao || 'único'] = (p.tam[v.opcao || 'único'] || 0) + v.qtd; }
    return { vs, pagas, receita, pendente, eventos, gasto, cats, inv, invTot: inv.reduce((a, i) => a + i.valor, 0), lucro: receita - gasto, margem: receita ? ((receita - gasto) / receita) * 100 : 0, prods: Object.values(prods).sort((a, b) => b.receita - a.receita) };
  }
  const anterior = () => {
    if (R.k === 'tudo') return null;
    const te = R.to > HOJE() ? HOJE() : R.to, n = Math.max(1, diffD(R.from, te) + 1);
    if (R.k === 'mes') { const d = pd(R.from), pf = iso(new Date(d.getFullYear(), d.getMonth() - 1, 1)); return calc(pf, addD(pf, n - 1)); } // mesmos dias do mês anterior
    const pt = addD(R.from, -1); return calc(addD(pt, -(n - 1)), pt);
  };
  const temDados = () => D.vendas.length || D.gastos.length || D.invest.length;

  /* ---------- barra de período ---------- */
  function barra() {
    const P = [['hoje', 'Hoje'], ['7d', '7 dias'], ['mes', 'Este mês'], ['ant', 'Mês passado'], ['ano', 'Este ano'], ['tudo', 'Tudo']];
    $('#bar-per').innerHTML = `${P.map(([k, v]) => `<button type="button" class="chipa${R.k === k ? ' on' : ''}" data-p="${k}">${v}</button>`).join('')}
      <span class="dt"><label for="p-de">De</label><input id="p-de" type="date" value="${R.from}"><label for="p-ate">até</label><input id="p-ate" type="date" value="${R.to}"></span>`;
    $$('[data-p]', $('#bar-per')).forEach((b) => b.addEventListener('click', () => { R.k = b.dataset.p; [R.from, R.to] = preset(R.k); render(); }));
    const mudou = () => { const a = $('#p-de').value, b = $('#p-ate').value; if (a && b && a <= b) { R.k = 'custom'; R.from = a; R.to = b; render(); } };
    $('#p-de').addEventListener('change', mudou); $('#p-ate').addEventListener('change', mudou);
  }
  const rotuloPer = () => (R.k === 'tudo' ? 'todo o período' : R.from === R.to ? fmtD(R.from) : `${fmtD(R.from)} a ${fmtD(R.to)}`);

  /* ---------- Resumo ---------- */
  const vazioHtml = () => `<div class="vazio-a card2">${ico('chart')}<p>Ainda não há dados. Comece lançando uma venda ou um gasto, ou veja o painel com dados de exemplo.</p><button type="button" class="btn btn-primary" data-demo>Carregar dados de exemplo</button></div>`;
  const ligaDemo = (el) => $$('[data-demo]', el).forEach((b) => b.addEventListener('click', carregaDemo));
  function comp(atual, antes, bom = 1) {
    if (antes === null || antes === undefined) return '';
    const d = atual - antes; if (Math.abs(d) < 0.005) return '<small>igual ao período anterior</small>';
    const bem = (d > 0) === (bom > 0);
    return `<small><span class="${bem ? 'sobe' : 'desce'}">${d > 0 ? '▲' : '▼'} ${brl(Math.abs(d))}${antes ? ` (${pc((Math.abs(d) / Math.abs(antes)) * 100)})` : ''}</span> vs período anterior</small>`;
  }
  function contaNumeros(lista) {
    if (reduce) return;
    lista.forEach((b) => { const txt = b.textContent, alvo = parseFloat(txt.replace(/[^\d,-]/g, '').replace(',', '.')); if (!isFinite(alvo)) return; const t0 = performance.now(); (function passo(t) { const p = Math.min(1, (t - t0) / 800), e = 1 - Math.pow(1 - p, 3); if (p < 1) { b.textContent = brl(alvo * e); requestAnimationFrame(passo); } else b.textContent = txt; })(t0); });
  }
  function vResumo() {
    const el = $('#v-resumo');
    if (!temDados()) { el.innerHTML = `<h2>Resumo</h2>${vazioHtml()}`; ligaDemo(el); return; }
    const r = calc(R.from, R.to), a0 = anterior(), a = a0 && (a0.receita || a0.gasto) ? a0 : null; // sem comparação quando o período anterior está vazio
    el.innerHTML = `<h2>Resumo</h2><p class="sub">${esc(rotuloPer())}${R.to > HOJE() ? ' (até hoje)' : ''}. Lucro = vendas pagas − gastos.</p>
      <div class="kpis">
        <div class="kpi"><span>Vendas (receita)</span><b>${brl(r.receita)}</b>${comp(r.receita, a && a.receita)}<small>${r.pagas.length} ${r.pagas.length === 1 ? 'venda paga' : 'vendas pagas'}${r.pendente ? ` · ${brl(r.pendente)} a receber` : ''}</small></div>
        <div class="kpi"><span>Gastos</span><b>${brl(r.gasto)}</b>${comp(r.gasto, a && a.gasto, -1)}<small>${r.receita ? pc((r.gasto / r.receita) * 100) + ' da receita' : 'sem vendas no período'}</small></div>
        <div class="kpi ${r.lucro >= 0 ? 'pos' : 'neg'}"><span>Lucro</span><b>${brl(r.lucro)}</b>${comp(r.lucro, a && a.lucro)}<small>margem ${pc(r.margem)}</small></div>
        <div class="kpi"><span>Investido no período</span><b>${brl(r.invTot)}</b><small>${r.inv.length} ${r.inv.length === 1 ? 'lançamento' : 'lançamentos'}</small></div>
      </div>
      <div class="grid2"><div class="card2"><h3>Receita x gastos, 6 meses até ${fmtD(R.to > HOJE() ? HOJE() : R.to)}</h3>${grafico()}</div>
      <div class="card2"><h3>Onde ganhar mais</h3>${dicas(r)}</div></div>
      <div class="grid2"><div class="card2"><h3>Onde mais gastou</h3>${barrasGasto(r)}</div><div class="card2"><h3>Mais vendidos</h3>${ranking(r)}</div></div>`;
    contaNumeros($$('.kpi b', el));
  }
  function grafico() {
    const fim = pd(R.to > HOJE() ? HOJE() : R.to), W = 560, H = 200, pad = 24;
    const ms = [5, 4, 3, 2, 1, 0].map((i) => new Date(fim.getFullYear(), fim.getMonth() - i, 1));
    const dados = ms.map((m) => { const f = iso(m), t = iso(new Date(m.getFullYear(), m.getMonth() + 1, 0)), c = calc(f, t); return { m, rec: c.receita, gas: c.gasto }; });
    const max = Math.max(1, ...dados.flatMap((d) => [d.rec, d.gas])), bw = (W - pad * 2) / ms.length;
    const nm = (m) => ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][m.getMonth()];
    const bars = dados.map((d, i) => { const x = pad + i * bw, hr = (d.rec / max) * (H - 50), hg = (d.gas / max) * (H - 50); return `<rect x="${x + bw * .12}" y="${H - 24 - hr}" width="${bw * .34}" height="${hr}" rx="5" fill="#2F9A5C"><title>${nm(d.m)}: receita ${brl(d.rec)}</title></rect><rect x="${x + bw * .5}" y="${H - 24 - hg}" width="${bw * .34}" height="${hg}" rx="5" fill="#E5456B"><title>${nm(d.m)}: gastos ${brl(d.gas)}</title></rect><text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${nm(d.m)}</text>`; }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Receita e gastos por mês"><line x1="${pad}" y1="${H - 24}" x2="${W - pad}" y2="${H - 24}" stroke="#F0DDCB"/>${bars}</svg><div class="legend"><span><i style="background:#2F9A5C"></i>Receita</span><span><i style="background:#E5456B"></i>Gastos</span></div>`;
  }
  function barrasGasto(r) {
    const it = Object.entries(r.cats).sort((a, b) => b[1] - a[1]);
    if (!it.length) return '<p class="sub">Sem gastos neste período.</p>';
    return `<div class="bars">${it.map(([c, v]) => `<div class="bar-row"><span>${esc(c)}</span><div class="tr"><i style="width:${(v / it[0][1]) * 100}%"></i></div><b>${brl(v)}${r.receita ? `<small>${pc((v / r.receita) * 100)} da receita</small>` : ''}</b></div>`).join('')}</div>`;
  }
  function ranking(r) {
    if (!r.prods.length) return '<p class="sub">Sem vendas pagas neste período.</p>';
    const max = r.prods[0].receita;
    return `<div class="bars">${r.prods.slice(0, 6).map((p) => `<div class="bar-row"><span>${esc(p.nome)}</span><div class="tr"><i style="width:${(p.receita / max) * 100}%;background:#2F9A5C"></i></div><b>${brl(p.receita)}<small>${p.qtd} un. · ${Object.entries(p.tam).map(([t, n]) => `${n}× ${esc(t)}`).join(', ')}</small></b></div>`).join('')}</div>`;
  }
  function dicas(r) {
    const L = [];
    const cats = Object.entries(r.cats).sort((a, b) => b[1] - a[1]);
    if (cats.length) L.push(`<b>${esc(cats[0][0])}</b> é o que mais pesa: ${brl(cats[0][1])}. Se você economizar <b>R$ 100</b> aqui, o lucro vai de ${brl(r.lucro)} para <b>${brl(r.lucro + 100)}</b>.`);
    // margem por produto, quando há custo cadastrado
    const mg = [];
    for (const m of margens()) mg.push(m);
    if (mg.length) {
      const melhor = [...mg].sort((a, b) => b.margem - a.margem)[0], pior = [...mg].filter((m) => m.vend > 0).sort((a, b) => a.margem / a.preco - b.margem / b.preco)[0];
      L.push(`<b>${esc(melhor.nome)}</b> deixa <b>${brl(melhor.margem)}</b> de lucro por unidade. Vender mais 5 dele rende <b>${brl(melhor.margem * 5)}</b> a mais.`);
      if (pior) L.push(`<b>${esc(pior.nome)}</b> deixa só ${brl(pior.margem)} por unidade (${pc((pior.margem / pior.preco) * 100)} do preço). Subir R$ 5 no preço rende <b>${brl(pior.vend * 5)}</b> com as vendas deste período.`);
    } else L.push('Cadastre ingredientes e receitas para ver quanto cada produto deixa de lucro.');
    if (r.pendente) L.push(`Você tem <b>${brl(r.pendente)}</b> em encomendas pendentes. Confirme o pagamento na aba Vendas.`);
    if (r.receita >= 200 && r.margem < 20) L.push(`A margem de ${pc(r.margem)} está baixa. Olhe os maiores gastos ao lado.`);
    return `<ol class="ins">${L.map((t, i) => `<li><span class="n">${i + 1}</span><span>${t}</span></li>`).join('')}</ol>`;
  }

  /* ---------- Vendas ---------- */
  function vVendas() {
    const el = $('#v-vendas');
    const lista = D.vendas.filter((v) => v.data >= R.from && v.data <= R.to).sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
    const t = { pago: 0, pendente: 0 }; lista.forEach((v) => { if (t[v.status] !== undefined) t[v.status] += v.valor; });
    el.innerHTML = `<h2>Vendas</h2><p class="sub">Lance cada venda do dia: produto, tamanho e quantidade. ${esc(rotuloPer())}.</p>
      <form class="fm" id="fv"><label>Data<input id="v-data" type="date" value="${HOJE()}" required></label>
        <label class="wide">Produto<select id="v-prod">${P().filter((p) => p.ativo !== false).map((p) => `<option value="${p.slug}">${esc(p.nome)}</option>`).join('') || '<option value="">Cadastre na aba Produtos</option>'}</select></label>
        <label>Tamanho<select id="v-tam"></select></label><label>Qtd<input id="v-qtd" type="number" min="1" step="1" value="1" required></label>
        <label>Valor total (R$)<input id="v-val" type="number" min="0.01" step="0.01" required></label>
        <label>Pagamento<select id="v-pag">${PAG.map((p) => `<option>${p}</option>`).join('')}</select></label>
        <label>Situação<select id="v-st"><option value="pago">Pago</option><option value="pendente">Encomenda (a receber)</option><option value="cancelado">Cancelado</option></select></label>
        <label class="full"><button class="btn btn-primary" type="submit">${ico('plus')}Lançar venda</button></label></form>
      ${lista.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Data</th><th>Produto</th><th class="v">Qtd</th><th>Pagamento</th><th>Situação</th><th class="v">Valor</th><th></th></tr></thead><tbody>${lista.map((v) => `<tr><td>${fmtD(v.data)}</td><td>${esc(v.produto)}${v.opcao ? ` · ${esc(v.opcao)}` : ''}</td><td class="v">${v.qtd}</td><td>${esc(v.pagamento)}</td><td><select data-st="${v.id}" aria-label="Situação">${[['pago', 'Pago'], ['pendente', 'A receber'], ['cancelado', 'Cancelado']].map(([k, n]) => `<option value="${k}"${v.status === k ? ' selected' : ''}>${n}</option>`).join('')}</select></td><td class="v">${brl(v.valor)}</td><td><button type="button" class="del" data-del="${v.id}" aria-label="Apagar venda">${ico('trash')}</button></td></tr>`).join('')}</tbody><tfoot><tr><td colspan="5">Pago no período</td><td class="v">${brl(t.pago)}</td><td></td></tr>${t.pendente ? `<tr><td colspan="5">A receber</td><td class="v">${brl(t.pendente)}</td><td></td></tr>` : ''}</tfoot></table></div>` : '<div class="vazio-a card2"><p>Nenhuma venda neste período.</p></div>'}`;
    const prod = $('#v-prod'), tam = $('#v-tam'), qtd = $('#v-qtd'), val = $('#v-val'); let manual = false;
    const atual = () => P().find((p) => p.slug === prod.value);
    const preenche = () => { const p = atual(); tam.disabled = !p; tam.innerHTML = p ? p.opcoes.map((o, i) => `<option value="${i}">${esc(o.nome)} · ${brl(pEf(p, o))}</option>`).join('') : '<option>—</option>'; auto(); };
    const auto = () => { const p = atual(); if (p && !manual) val.value = r2(pEf(p, p.opcoes[+tam.value || 0]) * (+qtd.value || 1)); };
    prod.addEventListener('change', () => { manual = false; preenche(); }); tam.addEventListener('change', () => { manual = false; auto(); }); qtd.addEventListener('input', () => { manual = false; auto(); }); val.addEventListener('input', () => { manual = true; });
    preenche();
    $('#fv').addEventListener('submit', (e) => {
      e.preventDefault(); const p = atual(), q = Math.max(1, parseInt(qtd.value, 10) || 1), v = parseFloat(val.value);
      if (!p) { toast('Cadastre o produto na aba Produtos primeiro.'); return; }
      if (!(v > 0)) return;
      const i = +tam.value, cu = custoUnit(p.slug, p.opcoes[i].id) || 0;
      D.vendas.push({ id: novoId(), data: $('#v-data').value, slug: p ? p.slug : '', produto: p.nome, opcao: p ? p.opcoes[i].nome : '', qtd: q, valor: r2(v), custo: r2(cu * q), status: $('#v-st').value, pagamento: $('#v-pag').value });
      salvar(); toast('Venda lançada'); vVendas();
    });
    $$('[data-st]', el).forEach((s) => s.addEventListener('change', () => { D.vendas.find((v) => v.id === +s.dataset.st).status = s.value; salvar(); vVendas(); }));
    $$('[data-del]', el).forEach((b) => b.addEventListener('click', () => { D.vendas = D.vendas.filter((v) => v.id !== +b.dataset.del); salvar(); toast('Venda apagada'); vVendas(); }));
  }

  /* ---------- Gastos ---------- */
  function vGastos() {
    const el = $('#v-gastos'), r = calc(R.from, R.to);
    const rec = D.gastos.filter((g) => g.rec && g.rec !== 'unico').sort((a, b) => b.valor - a.valor);
    const ev = [...r.eventos].sort((a, b) => b.data.localeCompare(a.data));
    el.innerHTML = `<h2>Gastos</h2><p class="sub">Gastos que se repetem (aluguel, ajudante, ingredientes da semana) entram uma vez e contam sozinhos em cada período. Gastos de vez em quando ficam como “Único”.</p>
      <form class="fm" id="fg"><label>Data (início)<input id="g-data" type="date" value="${HOJE()}" required></label><label class="wide">Descrição<input id="g-desc" maxlength="80" placeholder="Ex.: compra de morangos" required></label>
        <label>Categoria<select id="g-cat">${GCATS.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label><label>Valor (R$)<input id="g-val" type="number" min="0.01" step="0.01" required></label>
        <label>Frequência<select id="g-rec">${Object.entries(FREQ).map(([k, v]) => `<option value="${k}">${v}</option>`).join('')}</select></label>
        <label class="full"><button class="btn btn-primary" type="submit">${ico('plus')}Lançar gasto</button></label></form>
      <h2>Gastos que se repetem</h2>
      ${rec.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Descrição</th><th>Categoria</th><th>Frequência</th><th>Desde</th><th class="v">Valor</th><th class="v">No período</th><th></th></tr></thead><tbody>${rec.map((g) => { const n = ocorr(g, R.from, R.to).length; return `<tr><td>${esc(g.descricao)}</td><td>${esc(g.categoria)}</td><td><span class="pill fixo">${FREQ[g.rec]}</span></td><td>${fmtD(g.data)}</td><td class="v">${brl(g.valor)}</td><td class="v">${brl(g.valor * n)}</td><td><button type="button" class="del" data-del="${g.id}" aria-label="Apagar">${ico('trash')}</button></td></tr>`; }).join('')}</tbody></table></div>` : '<div class="vazio-a card2"><p>Nenhum gasto recorrente cadastrado.</p></div>'}
      <h2>Gastos no período</h2>
      ${ev.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Tipo</th><th class="v">Valor</th><th></th></tr></thead><tbody>${ev.map((e) => `<tr><td>${fmtD(e.data)}</td><td>${esc(e.desc)}</td><td>${esc(e.cat)}</td><td><span class="pill ${e.rec === 'unico' ? 'unico' : 'fixo'}">${FREQ[e.rec]}</span></td><td class="v">${brl(e.valor)}</td><td>${e.rec === 'unico' ? `<button type="button" class="del" data-del="${e.g.id}" aria-label="Apagar">${ico('trash')}</button>` : ''}</td></tr>`).join('')}</tbody><tfoot><tr><td colspan="4">Total de gastos</td><td class="v">${brl(r.gasto)}</td><td></td></tr></tfoot></table></div>` : '<div class="vazio-a card2"><p>Nenhum gasto neste período.</p></div>'}`;
    $('#fg').addEventListener('submit', (e) => {
      e.preventDefault(); const v = parseFloat($('#g-val').value); if (!(v > 0)) return;
      D.gastos.push({ id: novoId(), data: $('#g-data').value, descricao: $('#g-desc').value.trim(), categoria: $('#g-cat').value, valor: r2(v), rec: $('#g-rec').value });
      salvar(); toast('Gasto lançado'); vGastos();
    });
    $$('[data-del]', el).forEach((b) => b.addEventListener('click', () => { D.gastos = D.gastos.filter((g) => g.id !== +b.dataset.del); salvar(); toast('Gasto apagado'); vGastos(); }));
  }

  /* ---------- Investimentos ---------- */
  function vInvest() {
    const el = $('#v-invest'), r = calc(R.from, R.to);
    const lista = [...r.inv].sort((a, b) => b.data.localeCompare(a.data));
    const total = D.invest.reduce((a, i) => a + i.valor, 0);
    const t90 = calc(addD(HOJE(), -89), HOJE()), lucroMes = t90.lucro / 3;
    el.innerHTML = `<h2>Investimentos</h2><p class="sub">Equipamentos, marca, reforma, estoque inicial. Não entram no lucro do mês; servem para saber em quanto tempo o investimento volta.</p>
      <form class="fm" id="fi"><label>Data<input id="i-data" type="date" value="${HOJE()}" required></label><label class="wide">Descrição<input id="i-desc" maxlength="80" placeholder="Ex.: batedeira planetária" required></label>
        <label>Categoria<select id="i-cat">${ICATS.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label><label>Valor (R$)<input id="i-val" type="number" min="0.01" step="0.01" required></label>
        <label class="full"><button class="btn btn-primary" type="submit">${ico('plus')}Lançar investimento</button></label></form>
      <div class="sum-line"><span>Investido no total: <b>${brl(total)}</b></span><span>${total > 0 && lucroMes > 0 ? `Lucro médio dos últimos 90 dias: <b>${brl(lucroMes)}/mês</b> · o investimento volta em cerca de <b>${Math.ceil(total / lucroMes)} ${Math.ceil(total / lucroMes) === 1 ? 'mês' : 'meses'}</b>` : 'Sem lucro nos últimos 90 dias para estimar o retorno.'}</span></div>
      ${lista.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th class="v">Valor</th><th></th></tr></thead><tbody>${lista.map((i) => `<tr><td>${fmtD(i.data)}</td><td>${esc(i.descricao)}</td><td>${esc(i.categoria)}</td><td class="v">${brl(i.valor)}</td><td><button type="button" class="del" data-del="${i.id}" aria-label="Apagar">${ico('trash')}</button></td></tr>`).join('')}</tbody><tfoot><tr><td colspan="3">Total no período</td><td class="v">${brl(r.invTot)}</td><td></td></tr></tfoot></table></div>` : '<div class="vazio-a card2"><p>Nenhum investimento neste período.</p></div>'}`;
    $('#fi').addEventListener('submit', (e) => { e.preventDefault(); const v = parseFloat($('#i-val').value); if (!(v > 0)) return; D.invest.push({ id: novoId(), data: $('#i-data').value, descricao: $('#i-desc').value.trim(), categoria: $('#i-cat').value, valor: r2(v) }); salvar(); toast('Investimento lançado'); vInvest(); });
    $$('[data-del]', el).forEach((b) => b.addEventListener('click', () => { D.invest = D.invest.filter((i) => i.id !== +b.dataset.del); salvar(); toast('Investimento apagado'); vInvest(); }));
  }

  /* ---------- Produtos (catálogo no estilo CMS) ---------- */
  // Protótipo: tudo no navegador. No Supabase isso vira tabelas (produtos, opcoes, fotos no Storage) e o "Publicar" vira um build no Netlify.
  const PUB_KEY = 'minha-doceria-catalogo-v1';
  let pe = null; // produto em edição (rascunho)
  const publicado = () => { try { return JSON.parse(localStorage.getItem(PUB_KEY) || 'null'); } catch (e) { return null; } };
  const semReceita = (p) => p.opcoes.filter((o) => !D.receitas.some((r) => r.vinculo === `${p.slug}|${o.id}`));
  const fotoUrl = (f) => (f.url ? f.url : `/fotos/${f.src}-480.webp`);
  const slugUnico = (nome) => { const b = slugify(nome); let s = b, n = 2; while (D.produtos.some((p) => p.slug === s)) s = `${b}-${n++}`; return s; };
  const garanteCategoria = (c) => { if (c && !D.categorias.includes(c)) D.categorias.push(c); };
  const paraSite = (p) => ({
    slug: p.slug, nome: p.nome, categoria: p.categoria, descricao: p.descricao || '', destaque: p.destaque || null,
    promo: p.promo && p.promo.pct > 0 ? { pct: p.promo.pct, rotulo: p.promo.rotulo || 'Promoção' } : null,
    unidade: 'pessoas', padrao: 0, complementos: p.complementos || [], local: !p.seed,
    fotos: (p.fotos || []).map((f) => (f.url ? { url: f.url, alt: f.alt || p.nome } : { src: f.src, alt: f.alt || p.nome })),
    opcoes: p.opcoes.map((o) => ({ nome: o.nome, preco: pEf(p, o), de: p.promo && p.promo.pct > 0 ? o.preco : null, porcoes: o.porcoes || null, d: o.d || null, h: o.h || null, s: o.s || null })),
    modelo: p.modelo || null,
  });
  function publicar() {
    const ativos = D.produtos.filter((p) => p.ativo !== false);
    const cat = { versao: 1, publicadoEm: new Date().toISOString(), categorias: D.categorias.filter((c) => ativos.some((p) => p.categoria === c)), produtos: ativos.map(paraSite) };
    try { localStorage.setItem(PUB_KEY, JSON.stringify(cat)); toast('Publicado neste navegador. Abra o site para ver.'); } catch (e) { toast('Não coube no armazenamento do navegador. Use menos fotos ou fotos menores.'); }
  }
  function reduzFoto(file) {
    return new Promise((ok, erro) => {
      const rd = new FileReader(); rd.onerror = erro;
      rd.onload = () => { const im = new Image(); im.onerror = erro; im.onload = () => { const k = Math.min(1, 900 / Math.max(im.width, im.height)), c = document.createElement('canvas'); c.width = Math.round(im.width * k); c.height = Math.round(im.height * k); c.getContext('2d').drawImage(im, 0, 0, c.width, c.height); ok(c.toDataURL('image/jpeg', 0.78)); }; im.src = rd.result; };
      rd.readAsDataURL(file);
    });
  }
  const vizinho = (p, dir) => { const mesmos = D.produtos.filter((x) => x.categoria === p.categoria), i = mesmos.indexOf(p); return mesmos[i + dir] || null; };
  function troca(a, b) { const i = D.produtos.indexOf(a), j = D.produtos.indexOf(b); D.produtos[i] = b; D.produtos[j] = a; }

  let modoProd = 'site'; // 'site' = miniatura do site | 'lista'
  const catIcone = (c) => ({ Bolos: 'cake', 'Ovos de Páscoa': 'egg', Docinhos: 'cookie', 'Tortas e sobremesas': 'pie', Presentes: 'gift' }[c] || 'cake');
  const achaP = (s) => D.produtos.find((p) => p.slug === s);
  function moveParaCategoria(src, cat, antesDe) {
    D.produtos.splice(D.produtos.indexOf(src), 1); src.categoria = cat;
    if (antesDe) D.produtos.splice(D.produtos.indexOf(antesDe), 0, src);
    else { let ult = -1; D.produtos.forEach((p, i) => { if (p.categoria === cat) ult = i; }); if (ult < 0) D.produtos.push(src); else D.produtos.splice(ult + 1, 0, src); }
    garanteCategoria(cat);
  }
  function cardMini(p) {
    const f = p.fotos && p.fotos[0], ef = p.opcoes.map((o) => pEf(p, o)), sr = semReceita(p), e = esc(p.slug);
    return `<article class="card mini-card${p.ativo === false ? ' off' : ''}" draggable="true" data-slug="${e}"><div class="card-link" data-edit="${e}" role="button" tabindex="0" aria-label="Editar ${esc(p.nome)}">
      <div class="card-photo">${f ? `<img class="m1" src="${esc(fotoUrl(f))}" alt="" loading="lazy">` : `<div class="foto-falta"><b>${esc(p.nome)}</b><span>sem foto</span></div>`}${p.promo && p.promo.pct > 0 ? `<span class="badge b-promo">-${p.promo.pct}%</span>` : ''}${p.modelo ? `<span class="badge b3d">${ico('cube')}3D</span>` : ''}${p.ativo === false ? '<span class="oculto-tag">oculto no site</span>' : ''}<div class="mc-tools"><button type="button" class="mt" data-left="${e}" aria-label="Mover ${esc(p.nome)} para antes">${ico('arrowl')}</button><button type="button" class="mt" data-right="${e}" aria-label="Mover ${esc(p.nome)} para depois">${ico('arrow')}</button><button type="button" class="mt txt" data-vis="${e}">${p.ativo === false ? 'Mostrar' : 'Ocultar'}</button><button type="button" class="mt txt pri" data-edit="${e}">Editar</button></div></div>
      <div class="card-body"><h3>${esc(p.nome)}</h3><div class="card-foot"><div class="price"><small>a partir de</small><b>${brl(Math.min(...ef))}</b></div>${sr.length ? `<span class="pill pendente">${sr.length} sem receita</span>` : ''}</div></div>
      </div></article>`;
  }
  const miniHtml = () => `<div class="miniframe"><div class="mf-bar"><i></i><i></i><i></i><span class="mf-url">minha-doceria.com.br</span></div>
    <div class="mini"><div class="mf-head"><span class="mf-logo"><b class="w-minha">Minha</b><b class="w-doceria">Doceria</b></span><nav class="mf-tabs" aria-label="Categorias">${D.categorias.map((c) => `<button type="button" class="tab" data-goto="${esc(c)}">${ico(catIcone(c))}<span>${esc(c)}</span></button>`).join('')}</nav><span class="mf-cart">${ico('cart')}Sacola</span></div>
    ${D.categorias.map((c) => { const it = D.produtos.filter((p) => p.categoria === c); return `<section class="mini-sec" data-sec="${esc(c)}"><div class="sec-hd"><span class="sec-ic">${ico(catIcone(c))}</span><div><h2>${esc(c)}</h2><p>${it.length} ${it.length === 1 ? 'item' : 'itens'}</p></div></div><div class="grid mini-grid" data-catdrop="${esc(c)}">${it.map(cardMini).join('')}<button type="button" class="mini-add" data-addcat="${esc(c)}">${ico('plus')}<span>Novo produto</span></button></div></section>`; }).join('')}</div></div>`;
  const listaHtml = () => D.categorias.map((c) => ({ c, itens: D.produtos.filter((p) => p.categoria === c) })).filter((g) => g.itens.length).map((g) => `<h3 class="gh">${esc(g.c)} <small>${g.itens.length}</small></h3><div class="plist" data-cat="${esc(g.c)}">${g.itens.map((p) => { const sr = semReceita(p), ef = p.opcoes.map((o) => pEf(p, o)); return `
        <div class="prow${p.ativo === false ? ' off' : ''}" draggable="true" data-slug="${esc(p.slug)}"><span class="grip" aria-hidden="true"></span>
          <div class="pth">${p.fotos && p.fotos[0] ? `<img src="${esc(fotoUrl(p.fotos[0]))}" alt="" loading="lazy">` : '<span>sem foto</span>'}</div>
          <div class="pin"><b>${esc(p.nome)}</b><small>${p.opcoes.length} ${p.opcoes.length === 1 ? 'tamanho' : 'tamanhos'} · a partir de ${brl(Math.min(...ef))}</small>
            <div class="pbadges">${p.ativo === false ? '<span class="pill cancelado">oculto no site</span>' : ''}${p.modelo ? '<span class="pill fixo">3D</span>' : ''}${p.promo && p.promo.pct > 0 ? `<span class="pill unico">-${p.promo.pct}%</span>` : ''}${sr.length ? `<span class="pill pendente">${sr.length} sem receita</span>` : '<span class="pill pago">com receita</span>'}</div></div>
          <div class="pact"><button type="button" class="ib" data-up="${esc(p.slug)}" aria-label="Subir ${esc(p.nome)}">${ico('arrow')}</button><button type="button" class="ib dn" data-down="${esc(p.slug)}" aria-label="Descer ${esc(p.nome)}">${ico('arrow')}</button>
            <button type="button" class="btn btn-ghost btn-sm" data-vis="${esc(p.slug)}">${p.ativo === false ? 'Mostrar' : 'Ocultar'}</button><button type="button" class="btn btn-ghost btn-sm" data-edit="${esc(p.slug)}">Editar</button></div></div>`; }).join('')}</div>`).join('');

  function vProdutos() {
    const el = $('#v-produtos'); if (pe) return editorProduto(el);
    const pub = publicado();
    const antes = new Map($$('.mini-card,.prow', el).map((x) => [x.dataset.slug, x.getBoundingClientRect()]));
    const rolagem = $('.mini', el) ? $('.mini', el).scrollTop : 0;
    el.innerHTML = `<h2>Produtos do cardápio</h2>
      <p class="sub">${modoProd === 'site' ? 'É uma miniatura do seu site: clique num produto para editar, arraste para mudar de lugar (até para outra categoria), esconda o que acabou e adicione novos.' : 'Lista dos produtos. Arraste ou use as setas para mudar a ordem.'} Depois clique em Publicar para ver no site.</p>
      <div class="btn-row" style="margin:0 0 14px"><button type="button" class="btn btn-primary" id="pr-novo">${ico('plus')}Adicionar produto</button><button type="button" class="btn btn-ghost" id="pr-pub">${ico('check')}Publicar no site</button><a class="btn btn-ghost" href="/" target="_blank" rel="noopener">Ver o site</a>${pub ? '<button type="button" class="btn btn-ghost" id="pr-orig">Voltar ao catálogo original</button>' : ''}
        <span class="modos" role="group" aria-label="Modo de visualização"><button type="button" class="chipa${modoProd === 'site' ? ' on' : ''}" data-modo="site">Cópia do site</button><button type="button" class="chipa${modoProd === 'lista' ? ' on' : ''}" data-modo="lista">Lista</button></span></div>
      <p class="aviso" style="margin-bottom:18px">${ico('info')}<span>${pub ? `O site está mostrando o catálogo editado aqui (publicado em ${new Date(pub.publicadoEm).toLocaleString('pt-BR', { dateStyle: 'short', timeStyle: 'short' })}). Protótipo: vale só neste navegador. Com o Supabase, o Publicar vai para todos os visitantes.` : 'O site está mostrando o catálogo original. Depois de editar, clique em Publicar. Protótipo: vale só neste navegador.'}</span></p>
      ${modoProd === 'site' ? miniHtml() : listaHtml()}
      <div class="card2" style="margin-top:22px"><h3>Categorias</h3><p class="sub" style="margin:0 0 10px">A ordem aqui é a ordem das abas no site.</p>
        <div class="clist">${D.categorias.map((c, i) => { const n = D.produtos.filter((p) => p.categoria === c).length; return `<div class="crow"><b>${esc(c)}</b><small>${n} ${n === 1 ? 'produto' : 'produtos'}</small><span class="pact"><button type="button" class="ib" data-cup="${i}" aria-label="Subir categoria ${esc(c)}">${ico('arrow')}</button><button type="button" class="ib dn" data-cdn="${i}" aria-label="Descer categoria ${esc(c)}">${ico('arrow')}</button>${n ? '' : `<button type="button" class="del" data-crm="${i}" aria-label="Apagar categoria ${esc(c)}">${ico('trash')}</button>`}</span></div>`; }).join('')}</div>
        <form id="fcat" style="display:flex;gap:8px;margin-top:12px"><input id="cat-nome" maxlength="40" placeholder="Nova categoria" aria-label="Nova categoria" style="height:44px;border-radius:99px;border:2px solid var(--line);padding:0 16px;flex:1;min-width:0"><button class="btn btn-ghost btn-sm" type="submit">Adicionar</button></form></div>
      <div class="card2" style="margin-top:16px"><h3>Restaurar</h3><p class="sub" style="margin:0 0 10px">Volta o catálogo do admin para o original do site (apaga os produtos criados aqui). Vendas e receitas continuam.</p><button type="button" class="btn btn-ghost btn-sm" id="pr-rest">Restaurar catálogo original</button></div>`;
    const miniEl = $('.mini', el); if (miniEl) miniEl.scrollTop = rolagem;
    if (!reduce && antes.size) $$('.mini-card,.prow', el).forEach((x) => { const o = antes.get(x.dataset.slug); if (!o) return; const n = x.getBoundingClientRect(), dx = o.left - n.left, dy = o.top - n.top; if (Math.abs(dx) + Math.abs(dy) > 2) x.animate([{ transform: `translate(${dx}px,${dy}px)` }, { transform: 'none' }], { duration: 420, easing: 'cubic-bezier(.2,.8,.2,1)' }); });
    const stop = (e) => e.stopPropagation();
    $('#pr-novo', el).addEventListener('click', () => { pe = novoProduto(); vProdutos(); });
    $('#pr-pub', el).addEventListener('click', () => { publicar(); vProdutos(); });
    $$('[data-modo]', el).forEach((b) => b.addEventListener('click', () => { modoProd = b.dataset.modo; vProdutos(); }));
    const og = $('#pr-orig', el); if (og) og.addEventListener('click', () => { localStorage.removeItem(PUB_KEY); toast('O site voltou ao catálogo original.'); vProdutos(); });
    const abre = (s) => { pe = JSON.parse(JSON.stringify(achaP(s))); vProdutos(); };
    $$('[data-edit]', el).forEach((b) => { b.addEventListener('click', (e) => { e.stopPropagation(); abre(b.dataset.edit); }); if (b.getAttribute('role') === 'button') b.addEventListener('keydown', (e) => { if (e.target === b && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); abre(b.dataset.edit); } }); });
    $$('[data-vis]', el).forEach((b) => b.addEventListener('click', (e) => { stop(e); const p = achaP(b.dataset.vis); p.ativo = p.ativo === false; salvar(); vProdutos(); }));
    const passo = (s, dir) => { const p = achaP(s), v = vizinho(p, dir); if (v) { troca(p, v); salvar(); vProdutos(); } };
    $$('[data-up]', el).forEach((b) => b.addEventListener('click', () => passo(b.dataset.up, -1)));
    $$('[data-down]', el).forEach((b) => b.addEventListener('click', () => passo(b.dataset.down, 1)));
    $$('[data-left]', el).forEach((b) => b.addEventListener('click', (e) => { stop(e); passo(b.dataset.left, -1); }));
    $$('[data-right]', el).forEach((b) => b.addEventListener('click', (e) => { stop(e); passo(b.dataset.right, 1); }));
    $$('[data-addcat]', el).forEach((b) => b.addEventListener('click', () => { pe = novoProduto(); pe.categoria = b.dataset.addcat; vProdutos(); }));
    $$('[data-goto]', el).forEach((b) => b.addEventListener('click', () => { const s = $$('.mini-sec', el).find((x) => x.dataset.sec === b.dataset.goto); if (s) s.scrollIntoView({ behavior: 'smooth', block: 'start' }); }));
    // arrastar e soltar: na cópia do site também muda de categoria
    let arr = null;
    const livre = (alvo) => arr && alvo !== arr;
    $$('.mini-card, .prow', el).forEach((row) => {
      const mini = row.classList.contains('mini-card');
      row.addEventListener('dragstart', (e) => { arr = achaP(row.dataset.slug); row.classList.add('arrastando'); if (e.dataTransfer) { e.dataTransfer.effectAllowed = 'move'; e.dataTransfer.setData('text/plain', row.dataset.slug); } });
      row.addEventListener('dragend', () => { row.classList.remove('arrastando'); $$('.alvo', el).forEach((x) => x.classList.remove('alvo')); });
      row.addEventListener('dragover', (e) => { const alvo = achaP(row.dataset.slug); if (livre(alvo) && (mini || alvo.categoria === arr.categoria)) { e.preventDefault(); row.classList.add('alvo'); } });
      row.addEventListener('dragleave', () => row.classList.remove('alvo'));
      row.addEventListener('drop', (e) => { e.preventDefault(); e.stopPropagation(); const alvo = achaP(row.dataset.slug); if (!livre(alvo) || (!mini && alvo.categoria !== arr.categoria)) return; moveParaCategoria(arr, alvo.categoria, alvo); arr = null; salvar(); toast('Ordem atualizada'); vProdutos(); });
    });
    $$('[data-catdrop]', el).forEach((g) => {
      g.addEventListener('dragover', (e) => { if (arr) { e.preventDefault(); g.classList.add('alvo'); } });
      g.addEventListener('dragleave', (e) => { if (!g.contains(e.relatedTarget)) g.classList.remove('alvo'); });
      g.addEventListener('drop', (e) => { e.preventDefault(); if (!arr) return; moveParaCategoria(arr, g.dataset.catdrop, null); arr = null; salvar(); toast('Produto movido'); vProdutos(); });
    });
    $$('[data-cup]', el).forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.cup; if (i > 0) { [D.categorias[i - 1], D.categorias[i]] = [D.categorias[i], D.categorias[i - 1]]; salvar(); vProdutos(); } }));
    $$('[data-cdn]', el).forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.cdn; if (i < D.categorias.length - 1) { [D.categorias[i + 1], D.categorias[i]] = [D.categorias[i], D.categorias[i + 1]]; salvar(); vProdutos(); } }));
    $$('[data-crm]', el).forEach((b) => b.addEventListener('click', () => { D.categorias.splice(+b.dataset.crm, 1); salvar(); vProdutos(); }));
    $('#fcat', el).addEventListener('submit', (e) => { e.preventDefault(); const n = $('#cat-nome').value.trim(); if (!n) return; if (D.categorias.some((c) => c.toLowerCase() === n.toLowerCase())) { toast('Essa categoria já existe.'); return; } D.categorias.push(n); salvar(); vProdutos(); });
    const rs = $('#pr-rest', el); let armado = false;
    rs.addEventListener('click', () => { if (!armado) { armado = true; rs.textContent = 'Clique de novo para restaurar'; setTimeout(() => { armado = false; rs.textContent = 'Restaurar catálogo original'; }, 4000); return; } semeiaCatalogo(); D.receitas.forEach((r) => { if (r.vinculo && !D.produtos.some((p) => p.opcoes.some((o) => `${p.slug}|${o.id}` === r.vinculo))) r.vinculo = ''; }); salvar(); toast('Catálogo restaurado'); vProdutos(); });
  }

  function novoProduto() { return { slug: '', nome: '', categoria: D.categorias[0] || 'Produtos', descricao: '', destaque: '', promo: null, fotos: [], opcoes: [{ id: 'o' + Date.now(), nome: '', porcoes: null, d: null, h: null, preco: 0 }], complementos: [], ativo: true, modelo: null, __novo: true }; }

  function editorProduto(el) {
    const p = pe;
    el.innerHTML = `<button type="button" class="btn btn-ghost btn-sm" id="p-voltar" style="margin-top:14px">${ico('arrowl')}Voltar aos produtos</button><h2>${p.__novo ? 'Novo produto' : 'Editar produto'}</h2>
      <div class="fm" id="fp"><label class="wide">Nome do produto<input id="p-nome" maxlength="70" value="${esc(p.nome)}" placeholder="Ex.: Torta de maracujá"></label>
        <label>Categoria<select id="p-cat">${D.categorias.map((c) => `<option${c === p.categoria ? ' selected' : ''}>${esc(c)}</option>`).join('')}<option value="__nova">+ Nova categoria…</option></select></label>
        <label id="p-catn-w" hidden>Nome da nova categoria<input id="p-catn" maxlength="40"></label>
        <label class="full">Descrição<textarea id="p-desc" maxlength="300" rows="3" placeholder="Conte o que leva e como é feito">${esc(p.descricao)}</textarea></label>
        <label>Selo (opcional)<input id="p-dest" maxlength="24" value="${esc(p.destaque || '')}" placeholder="Ex.: Mais pedido"></label>
        <label>Promoção (%)<input id="p-promo" type="number" min="0" max="90" step="1" value="${p.promo ? p.promo.pct : ''}" placeholder="0"></label>
        <label>Nome da promoção<input id="p-prl" maxlength="30" value="${esc(p.promo ? p.promo.rotulo || '' : '')}" placeholder="Ex.: Semana do bolo"></label>
        <label class="full chk"><input type="checkbox" id="p-ativo"${p.ativo !== false ? ' checked' : ''}> Visível no site</label></div>
      <h2 style="font-size:1.2rem">Fotos</h2><div id="p-fotos" class="pfotos"></div>
      <label class="btn btn-ghost btn-sm" style="cursor:pointer;display:inline-flex">${ico('plus')}Adicionar fotos<input id="p-up" type="file" accept="image/*" multiple hidden></label> <small class="mut">A primeira é a foto principal. Máximo de 6, reduzidas automaticamente.</small>
      <h2 style="font-size:1.2rem">Tamanhos e preços</h2><div id="p-ops" class="rrows"></div>
      <button type="button" class="btn btn-ghost btn-sm" id="p-addop">${ico('plus')}Adicionar tamanho</button>
      <h2 style="font-size:1.2rem">Complementos sugeridos</h2>
      <div class="chips">${SEED.complementos.map((c) => `<label class="chk2"><input type="checkbox" data-co="${esc(c.id)}"${(p.complementos || []).includes(c.id) ? ' checked' : ''}> ${esc(c.nome)}</label>`).join('')}</div>
      ${p.modelo ? `<p class="aviso" style="margin-top:14px">${ico('cube')}<span>Este produto tem modelo 3D. O arquivo e a escala do AR são feitos pela equipe, por isso não aparecem para editar aqui.</span></p>` : ''}
      <div class="btn-row"><button type="button" class="btn btn-primary" id="p-salva">${ico('check')}Salvar produto</button><button type="button" class="btn btn-ghost" id="p-cancela">Cancelar</button>${p.__novo ? '' : '<button type="button" class="btn btn-ghost" id="p-del">Excluir</button>'}</div>`;
    const fotosUI = () => {
      const box = $('#p-fotos', el);
      box.innerHTML = p.fotos.length ? p.fotos.map((f, i) => `<div class="pf"><img src="${esc(fotoUrl(f))}" alt="Foto ${i + 1}">${i === 0 ? '<span class="pill pago">principal</span>' : ''}<div class="pfa"><button type="button" class="ib" data-fl="${i}" aria-label="Mover foto para trás">${ico('arrow')}</button><button type="button" class="ib dn" data-fr="${i}" aria-label="Mover foto para frente">${ico('arrow')}</button><button type="button" class="del" data-fx="${i}" aria-label="Remover foto">${ico('x')}</button></div></div>`).join('') : '<p class="sub" style="margin:0">Nenhuma foto ainda. Sem foto, o site mostra um espaço reservado.</p>';
      $$('[data-fl]', box).forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.fl; if (i > 0) { [p.fotos[i - 1], p.fotos[i]] = [p.fotos[i], p.fotos[i - 1]]; fotosUI(); } }));
      $$('[data-fr]', box).forEach((b) => b.addEventListener('click', () => { const i = +b.dataset.fr; if (i < p.fotos.length - 1) { [p.fotos[i + 1], p.fotos[i]] = [p.fotos[i], p.fotos[i + 1]]; fotosUI(); } }));
      $$('[data-fx]', box).forEach((b) => b.addEventListener('click', () => { p.fotos.splice(+b.dataset.fx, 1); fotosUI(); }));
    };
    const opsUI = () => {
      const box = $('#p-ops', el);
      box.innerHTML = p.opcoes.map((o, i) => `<div class="rrow op"><input data-on="${i}" maxlength="40" value="${esc(o.nome)}" placeholder="Nome (ex.: Médio)" aria-label="Nome do tamanho"><input data-os="${i}" type="number" min="1" step="1" value="${o.porcoes || ''}" placeholder="Serve" aria-label="Quantas pessoas serve"><input data-od="${i}" type="number" min="1" step="0.5" value="${o.d || ''}" placeholder="Ø cm" aria-label="Diâmetro em cm"><input data-oh="${i}" type="number" min="1" step="0.5" value="${o.h || ''}" placeholder="Altura cm" aria-label="Altura em cm"><input data-op="${i}" type="number" min="0.01" step="0.01" value="${o.preco || ''}" placeholder="Preço R$" aria-label="Preço em reais"><button type="button" class="del" data-orm="${i}" aria-label="Remover tamanho">${ico('trash')}</button></div>`).join('');
      const bind = (a, k, num) => $$(`[data-${a}]`, box).forEach((inp) => inp.addEventListener('input', () => { const v = num ? (parseFloat(inp.value) || null) : inp.value; p.opcoes[+inp.dataset[a]][k] = v; }));
      bind('on', 'nome', false); bind('os', 'porcoes', true); bind('od', 'd', true); bind('oh', 'h', true); bind('op', 'preco', true);
      $$('[data-orm]', box).forEach((b) => b.addEventListener('click', () => { if (p.opcoes.length < 2) { toast('Deixe pelo menos um tamanho.'); return; } p.opcoes.splice(+b.dataset.orm, 1); opsUI(); }));
    };
    $('#p-voltar', el).addEventListener('click', () => { pe = null; vProdutos(); });
    $('#p-nome', el).addEventListener('input', (e) => { p.nome = e.target.value; });
    $('#p-desc', el).addEventListener('input', (e) => { p.descricao = e.target.value; });
    $('#p-dest', el).addEventListener('input', (e) => { p.destaque = e.target.value; });
    $('#p-cat', el).addEventListener('change', (e) => { p.categoria = e.target.value; $('#p-catn-w', el).hidden = e.target.value !== '__nova'; });
    $('#p-up', el).addEventListener('change', async (e) => {
      const arqs = [...e.target.files].filter((f) => f.type.startsWith('image/'));
      for (const f of arqs) { if (p.fotos.length >= 6) { toast('Máximo de 6 fotos.'); break; } try { p.fotos.push({ url: await reduzFoto(f), alt: p.nome }); } catch (er) { toast('Não consegui ler essa imagem.'); } }
      e.target.value = ''; fotosUI();
    });
    $('#p-addop', el).addEventListener('click', () => { p.opcoes.push({ id: 'o' + novoId(), nome: '', porcoes: null, d: null, h: null, preco: 0 }); opsUI(); });
    $$('[data-co]', el).forEach((c) => c.addEventListener('change', () => { const s = new Set(p.complementos || []); c.checked ? s.add(c.dataset.co) : s.delete(c.dataset.co); p.complementos = [...s]; }));
    $('#p-cancela', el).addEventListener('click', () => { pe = null; vProdutos(); });
    $('#p-salva', el).addEventListener('click', () => {
      let cat = $('#p-cat', el).value; if (cat === '__nova') cat = $('#p-catn', el).value.trim();
      const pct = parseFloat($('#p-promo', el).value) || 0, ops = p.opcoes.filter((o) => (o.nome || '').trim() || o.preco > 0);
      if (!p.nome.trim()) { toast('Dê um nome ao produto.'); return; }
      if (!cat) { toast('Escolha ou crie uma categoria.'); return; }
      if (!ops.length || ops.some((o) => !(o.nome || '').trim() || !(o.preco > 0))) { toast('Cada tamanho precisa de nome e preço.'); return; }
      garanteCategoria(cat);
      const base = { ...p, nome: p.nome.trim(), categoria: cat, descricao: (p.descricao || '').trim(), destaque: (p.destaque || '').trim() || null, ativo: $('#p-ativo', el).checked, promo: pct > 0 ? { pct, rotulo: $('#p-prl', el).value.trim() || 'Promoção' } : null, opcoes: ops.map((o) => ({ ...o, nome: o.nome.trim(), preco: r2(o.preco) })) };
      delete base.__novo;
      if (p.__novo) { base.slug = slugUnico(base.nome); base.seed = false; D.produtos.push(base); }
      else { const i = D.produtos.findIndex((x) => x.slug === p.slug); const velho = D.produtos[i]; D.produtos[i] = { ...velho, ...base, slug: velho.slug }; D.receitas.forEach((r) => { if (r.vinculo.startsWith(velho.slug + '|') && !base.opcoes.some((o) => `${velho.slug}|${o.id}` === r.vinculo)) r.vinculo = ''; }); }
      salvar(); pe = null; toast(p.__novo ? 'Produto criado. Já aparece em Vendas e em Receitas.' : 'Produto salvo.'); vProdutos();
    });
    const del = $('#p-del', el); if (del) { let armado = false; del.addEventListener('click', () => { if (!armado) { armado = true; del.textContent = 'Clique de novo para excluir'; setTimeout(() => { armado = false; del.textContent = 'Excluir'; }, 4000); return; } D.receitas.forEach((r) => { if (r.vinculo.startsWith(p.slug + '|')) r.vinculo = ''; }); D.produtos = D.produtos.filter((x) => x.slug !== p.slug); salvar(); pe = null; toast('Produto excluído. O histórico de vendas continua.'); vProdutos(); }); }
    fotosUI(); opsUI();
  }

  /* ---------- Ingredientes e receitas ---------- */
  // Modelo de dados (já pensado em tabelas para migrar ao Supabase): ingredientes {id, nome, qtd, un, preco, historico[]}; receitas {id, nome, vinculo, rendimento, preco, itens[{ing, qtd}], outros[{desc, valor}]}.
  const UNID = { kg: ['g', 1000], g: ['g', 1], L: ['ml', 1000], ml: ['ml', 1], un: ['un', 1] };
  const rotuloBase = { g: 'g', ml: 'ml', un: 'un.' };
  const ingPorId = (id) => D.ingredientes.find((i) => i.id === id);
  const brl4 = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL', minimumFractionDigits: 2, maximumFractionDigits: 4 });
  const porUnidadeTxt = (ing) => { const c = ing.preco / ing.qtd; return ing.un === 'g' ? `${brl(c * 1000)} /kg` : ing.un === 'ml' ? `${brl(c * 1000)} /L` : `${brl(c)} /un.`; };
  const embalagemTxt = (ing) => (ing.un === 'g' && ing.qtd >= 1000 ? `${(ing.qtd / 1000).toLocaleString('pt-BR')} kg` : ing.un === 'ml' && ing.qtd >= 1000 ? `${(ing.qtd / 1000).toLocaleString('pt-BR')} L` : `${ing.qtd.toLocaleString('pt-BR')} ${rotuloBase[ing.un]}`);
  function custoReceita(r) {
    const ing = r.itens.reduce((a, it) => { const g = ingPorId(it.ing); return a + (g && g.qtd > 0 ? (g.preco / g.qtd) * (+it.qtd || 0) : 0); }, 0);
    const outros = (r.outros || []).reduce((a, o) => a + (+o.valor || 0), 0), total = ing + outros, rend = Math.max(1, +r.rendimento || 1), un = total / rend, preco = +r.preco || 0, margem = preco - un;
    return { ing, outros, total, un, margem, pct: preco > 0 ? (margem / preco) * 100 : 0 };
  }
  function custoUnit(slug, oid) { const r = D.receitas.find((x) => x.vinculo === `${slug}|${oid}`); return r ? r2(custoReceita(r).un) : D.custos[`${slug}|${oid}`]; }
  function vendidas(r) {
    if (!r.vinculo) return 0; const [slug, oid] = r.vinculo.split('|'), p = P().find((c) => c.slug === slug), o = p && p.opcoes.find((x) => x.id === oid); if (!o) return 0;
    return D.vendas.filter((v) => v.status === 'pago' && v.slug === slug && v.opcao === o.nome && v.data >= R.from && v.data <= R.to).reduce((a, v) => a + v.qtd, 0);
  }
  const margens = () => D.receitas.filter((x) => x.preco > 0).map((x) => ({ nome: x.nome, margem: custoReceita(x).margem, preco: +x.preco, vend: vendidas(x) }));
  const vinculos = () => P().flatMap((p) => p.opcoes.map((o) => ({ v: `${p.slug}|${o.id}`, nome: `${p.nome} · ${o.nome}`, preco: pEf(p, o) })));
  const usadoEm = (id) => D.receitas.filter((r) => r.itens.some((it) => it.ing === id));

  /* Ingredientes */
  function vIngredientes() {
    const el = $('#v-ingredientes'), lista = [...D.ingredientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    el.innerHTML = `<h2>Ingredientes</h2><p class="sub">Cadastre cada ingrediente uma vez: tamanho da embalagem e quanto você pagou. As receitas puxam o custo daqui. Se o preço mudar, atualize aqui e todas as receitas recalculam.</p>
      <form class="fm" id="fing"><label class="wide">Ingrediente<input id="ig-nome" maxlength="60" placeholder="Ex.: leite condensado" required></label>
        <label>Embalagem<input id="ig-qtd" type="number" min="0.001" step="any" placeholder="395" required></label>
        <label>Unidade<select id="ig-un">${Object.keys(UNID).map((u) => `<option value="${u}">${u === 'un' ? 'unidades' : u}</option>`).join('')}</select></label>
        <label>Preço pago (R$)<input id="ig-preco" type="number" min="0.01" step="0.01" required></label>
        <label class="full"><button class="btn btn-primary" type="submit">${ico('plus')}Salvar ingrediente</button></label></form>
      ${lista.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Ingrediente</th><th>Embalagem</th><th class="v">Preço pago</th><th class="v">Custo por kg / L / un.</th><th>Usado em</th><th>Atualizar preço</th><th></th></tr></thead><tbody>${lista.map((g) => { const u = usadoEm(g.id); return `<tr><td>${esc(g.nome)}${g.historico && g.historico.length > 1 ? `<details class="hist"><summary>histórico de preço</summary>${[...g.historico].reverse().map((h) => `<div>${fmtD(h.data)} · ${brl(h.preco)}</div>`).join('')}</details>` : ''}</td><td>${esc(embalagemTxt(g))}</td><td class="v">${brl(g.preco)}</td><td class="v">${porUnidadeTxt(g)}</td><td>${u.length ? u.map((r) => esc(r.nome)).join(', ') : '<small>nenhuma receita</small>'}</td><td><div style="display:flex;gap:6px"><input class="cinput" type="number" min="0.01" step="0.01" data-np="${g.id}" value="${g.preco}" aria-label="Novo preço de ${esc(g.nome)}"><button type="button" class="btn btn-ghost btn-sm" data-up="${g.id}">Atualizar</button></div></td><td><button type="button" class="del" data-del="${g.id}" aria-label="Apagar ingrediente">${ico('trash')}</button></td></tr>`; }).join('')}</tbody></table></div>` : '<div class="vazio-a card2"><p>Nenhum ingrediente ainda. Cadastre aqui ou direto na receita.</p></div>'}`;
    $('#fing').addEventListener('submit', (e) => {
      e.preventDefault(); const nome = $('#ig-nome').value.trim(), q = parseFloat($('#ig-qtd').value), preco = parseFloat($('#ig-preco').value), [base, f] = UNID[$('#ig-un').value];
      if (!nome || !(q > 0) || !(preco > 0)) return;
      const ex = D.ingredientes.find((g) => g.nome.toLowerCase() === nome.toLowerCase());
      if (ex) { mudaPreco(ex, preco, q * f, base); toast(`Já existia: atualizei ${ex.nome}`); } else { D.ingredientes.push({ id: novoId(), nome, qtd: q * f, un: base, preco: r2(preco), historico: [{ data: HOJE(), preco: r2(preco) }] }); salvar(); toast('Ingrediente salvo'); }
      vIngredientes();
    });
    $$('[data-up]', el).forEach((b) => b.addEventListener('click', () => { const g = ingPorId(+b.dataset.up), v = parseFloat($(`[data-np="${g.id}"]`, el).value); if (!(v > 0) || v === g.preco) return; mudaPreco(g, v); vIngredientes(); }));
    $$('[data-del]', el).forEach((b) => b.addEventListener('click', () => { const g = ingPorId(+b.dataset.del), u = usadoEm(g.id); if (u.length) { toast(`Usado em ${u.length} receita(s). Tire dela antes de apagar.`); return; } D.ingredientes = D.ingredientes.filter((x) => x.id !== g.id); salvar(); toast('Ingrediente apagado'); vIngredientes(); }));
  }
  // Muda o preço guardando histórico e mostra o impacto, em reais, nas receitas que usam o ingrediente.
  function mudaPreco(g, preco, qtd, base) {
    const u = usadoEm(g.id), antes = u.map((r) => custoReceita(r).un);
    g.preco = r2(preco); if (qtd) { g.qtd = qtd; g.un = base || g.un; }
    (g.historico = g.historico || []).push({ data: HOJE(), preco: g.preco }); salvar();
    const imp = u.map((r, i) => ({ r, d: custoReceita(r).un - antes[i] })).filter((x) => Math.abs(x.d) >= 0.005).sort((a, b) => Math.abs(b.d) - Math.abs(a.d))[0];
    toast(imp ? `${g.nome} agora ${brl(g.preco)}. ${imp.r.nome}: custo por item ${imp.d > 0 ? 'subiu' : 'caiu'} ${brl(Math.abs(imp.d))}.` : `${g.nome} agora ${brl(g.preco)}.`);
  }

  /* Receitas */
  let ed = null; // rascunho em edição
  const novaReceita = () => ({ id: null, nome: '', vinculo: '', rendimento: 1, preco: 0, itens: [], outros: [], alvo: 40 });
  function vReceitas() {
    const el = $('#v-receitas'); if (ed) return editor(el);
    const lista = D.receitas.map((x) => ({ x, c: custoReceita(x), vend: vendidas(x) })).sort((a, b) => b.c.margem - a.c.margem);
    const pesos = {}; let ponderado = false;
    for (const { x, vend } of lista) { const rend = Math.max(1, +x.rendimento || 1), mult = vend > 0 ? (ponderado = true, vend) : 0; for (const it of x.itens) { const g = ingPorId(it.ing); if (g) pesos[g.nome] = (pesos[g.nome] || 0) + (g.preco / g.qtd) * it.qtd / rend * mult; } }
    if (!ponderado) { for (const k in pesos) delete pesos[k]; for (const { x } of lista) { const rend = Math.max(1, +x.rendimento || 1); for (const it of x.itens) { const g = ingPorId(it.ing); if (g) pesos[g.nome] = (pesos[g.nome] || 0) + (g.preco / g.qtd) * it.qtd / rend; } } }
    const topIng = Object.entries(pesos).sort((a, b) => b[1] - a[1]).slice(0, 5);
    el.innerHTML = `<h2>Receitas e margem</h2><p class="sub">Monte cada receita com os ingredientes e as quantidades. O custo sai sozinho, e você vê onde ganha mais e onde ganha menos. Os produtos não são fixos: crie quantos quiser.</p>
      <button type="button" class="btn btn-primary" id="r-nova">${ico('plus')}Adicionar receita</button>
      ${lista.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Receita</th><th>Item do cardápio</th><th class="v">Custo por item</th><th class="v">Preço de venda</th><th class="v">Sobra por item</th><th class="v">Vendidos (período)</th><th></th></tr></thead><tbody>${lista.map(({ x, c, vend }, i) => { const vc = vinculos().find((v) => v.v === x.vinculo); return `<tr><td><b>${esc(x.nome)}</b>${i === 0 && lista.length > 1 ? ' <span class="pill pago">mais lucrativa</span>' : ''}${i === lista.length - 1 && lista.length > 1 ? ' <span class="pill cancelado">menor sobra</span>' : ''}</td><td>${vc ? esc(vc.nome) : '<small>sem vínculo</small>'}</td><td class="v">${brl(c.un)}</td><td class="v">${x.preco > 0 ? brl(x.preco) : '—'}</td><td class="v">${x.preco > 0 ? `${brl(c.margem)} <small>(${pc(c.pct)})</small>` : '—'}</td><td class="v">${vend}</td><td><button type="button" class="btn btn-ghost btn-sm" data-ed="${x.id}">Editar</button></td></tr>`; }).join('')}</tbody></table></div>
        <div class="grid2"><div class="card2"><h3>Onde você ganha mais e menos</h3><ol class="ins">${[...lista].filter((l) => l.x.preco > 0).slice(0, 1).map((l) => `<li><span class="n">1</span><span><b>${esc(l.x.nome)}</b> deixa <b>${brl(l.c.margem)}</b> por item vendido. É a que mais rende.</span></li>`).join('')}${[...lista].filter((l) => l.x.preco > 0).slice(-1).filter(() => lista.length > 1).map((l) => `<li><span class="n">2</span><span><b>${esc(l.x.nome)}</b> deixa só <b>${brl(l.c.margem)}</b> por item. Cada R$ 1 que você tirar do custo (ou colocar no preço) vira R$ 1 de sobra.</span></li>`).join('')}</ol></div>
        <div class="card2"><h3>Ingredientes que mais pesam no custo</h3>${topIng.length ? `<div class="bars">${topIng.map(([n, v]) => `<div class="bar-row"><span>${esc(n)}</span><div class="tr"><i style="width:${(v / topIng[0][1]) * 100}%"></i></div><b>${brl(v)}</b></div>`).join('')}</div><p class="sub" style="margin:12px 0 0">${ponderado ? 'Somado pelas vendas do período, por receita vinculada ao cardápio.' : 'Soma do custo por item de cada receita (sem vendas vinculadas no período).'}</p>` : '<p class="sub">Sem ingredientes nas receitas ainda.</p>'}</div></div>` : '<div class="vazio-a card2">' + ico('cake') + '<p>Nenhuma receita ainda. Clique em “Adicionar receita” para montar a primeira.</p></div>'}`;
    const pend = vinculos().filter((v) => !D.receitas.some((r) => r.vinculo === v.v) && (P().find((p) => p.slug === v.v.split('|')[0]) || {}).ativo !== false);
    if (pend.length) {
      el.insertAdjacentHTML('beforeend', `<div class="card2" style="margin-top:16px"><h3>Aguardando receita (${pend.length})</h3><p class="sub" style="margin:0 0 10px">Itens do cardápio que ainda não têm custo. Preencha a receita para ver a margem de cada um.</p><div class="tw" style="box-shadow:none;margin-top:0"><table class="tbl"><tbody>${pend.map((v) => `<tr><td>${esc(v.nome)} <span class="pill pendente">sem dados</span></td><td class="v">${brl(v.preco)}</td><td style="text-align:right"><button type="button" class="btn btn-ghost btn-sm" data-pre="${esc(v.v)}">Preencher receita</button></td></tr>`).join('')}</tbody></table></div></div>`);
      $$('[data-pre]', el).forEach((b) => b.addEventListener('click', () => { const v = vinculos().find((x) => x.v === b.dataset.pre); ed = { ...novaReceita(), vinculo: v.v, nome: v.nome, preco: v.preco }; vReceitas(); }));
    }
    $('#r-nova').addEventListener('click', () => { ed = novaReceita(); vReceitas(); });
    $$('[data-ed]', el).forEach((b) => b.addEventListener('click', () => { ed = JSON.parse(JSON.stringify(D.receitas.find((x) => x.id === +b.dataset.ed))); ed.alvo = 40; vReceitas(); }));
  }

  function editor(el) {
    const r = ed, novo = !r.id, ings = () => [...D.ingredientes].sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    el.innerHTML = `<button type="button" class="btn btn-ghost btn-sm" id="r-voltar" style="margin-top:14px">${ico('arrowl')}Voltar às receitas</button><h2>${novo ? 'Nova receita' : 'Editar receita'}</h2>
      <div class="fm" id="fr"><label class="wide">Nome da receita<input id="r-nome" maxlength="70" value="${esc(r.nome)}" placeholder="Ex.: Naked cake médio"></label>
        <label class="wide">Item do cardápio (opcional)<select id="r-vinc"><option value="">Sem vínculo</option>${vinculos().map((v) => `<option value="${v.v}"${r.vinculo === v.v ? ' selected' : ''}>${esc(v.nome)}</option>`).join('')}<option value="__novo"${r.vinculo === '__novo' ? ' selected' : ''}>+ Criar como produto novo no cardápio</option></select></label>
        <label class="wide" id="r-catw"${r.vinculo === '__novo' ? '' : ' hidden'}>Categoria do novo produto<select id="r-cat">${D.categorias.map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
        <label>Rende quantos itens vendáveis<input id="r-rend" type="number" min="1" step="1" value="${r.rendimento}"></label>
        <label>Preço de venda de cada item (R$)<input id="r-preco" type="number" min="0" step="0.01" value="${r.preco || ''}"></label></div>
      <h2 style="font-size:1.2rem">Ingredientes</h2><div id="r-itens" class="rrows"></div>
      <button type="button" class="btn btn-ghost btn-sm" id="r-add-it">${ico('plus')}Adicionar ingrediente</button>
      <h2 style="font-size:1.2rem">Outros custos (embalagem, gás, entrega…)</h2><div id="r-outros" class="rrows"></div>
      <button type="button" class="btn btn-ghost btn-sm" id="r-add-ou">${ico('plus')}Adicionar custo</button>
      <div class="card2 resumo-r" id="r-res" style="margin-top:20px"></div>
      <div class="btn-row"><button type="button" class="btn btn-primary" id="r-salva">${ico('check')}Salvar receita</button><button type="button" class="btn btn-ghost" id="r-cancela">Cancelar</button>${novo ? '' : `<button type="button" class="btn btn-ghost" id="r-dup">Duplicar</button><button type="button" class="btn btn-ghost" id="r-del">Excluir</button>`}</div>`;
    const linhasIt = () => {
      const box = $('#r-itens', el);
      box.innerHTML = r.itens.map((it, i) => { const g = ingPorId(it.ing); return it.novo ? `<div class="rrow novo-ing"><input data-n="nome" placeholder="Nome do ingrediente" maxlength="60" aria-label="Nome do novo ingrediente"><input data-n="qtd" type="number" min="0.001" step="any" placeholder="Embalagem" aria-label="Tamanho da embalagem"><select data-n="un" aria-label="Unidade">${Object.keys(UNID).map((u) => `<option value="${u}">${u === 'un' ? 'unidades' : u}</option>`).join('')}</select><input data-n="preco" type="number" min="0.01" step="0.01" placeholder="Preço pago (R$)" aria-label="Preço pago"><button type="button" class="btn btn-primary btn-sm" data-sn="${i}">Salvar ingrediente</button><button type="button" class="del" data-rm="${i}" aria-label="Remover linha">${ico('x')}</button></div>`
        : `<div class="rrow"><select data-it="${i}" aria-label="Ingrediente"><option value=""${g ? '' : ' selected'} disabled>Escolha o ingrediente…</option>${ings().map((x) => `<option value="${x.id}"${g && g.id === x.id ? ' selected' : ''}>${esc(x.nome)}</option>`).join('')}<option value="__novo">+ Novo ingrediente…</option></select><span class="qq"><input data-q="${i}" type="number" min="0" step="any" value="${it.qtd || ''}" placeholder="0" aria-label="Quantidade"><em>${g ? rotuloBase[g.un] : ''}</em></span><span class="lc" data-lc="${i}">${g ? brl4((g.preco / g.qtd) * (it.qtd || 0)) : '—'}</span><button type="button" class="del" data-rm="${i}" aria-label="Remover ingrediente">${ico('trash')}</button></div>`; }).join('') || '<p class="sub" style="margin:0">Nenhum ingrediente ainda.</p>';
      $$('[data-it]', box).forEach((s) => s.addEventListener('change', () => { const i = +s.dataset.it; if (s.value === '__novo') { r.itens[i] = { novo: true, qtd: 0 }; } else { r.itens[i].ing = +s.value; } linhasIt(); resumo(); }));
      $$('[data-q]', box).forEach((inp) => inp.addEventListener('input', () => { const i = +inp.dataset.q; r.itens[i].qtd = parseFloat(inp.value) || 0; const g = ingPorId(r.itens[i].ing); const lc = $(`[data-lc="${i}"]`, box); if (g && lc) lc.textContent = brl4((g.preco / g.qtd) * r.itens[i].qtd); resumo(); }));
      $$('[data-rm]', box).forEach((b) => b.addEventListener('click', () => { r.itens.splice(+b.dataset.rm, 1); linhasIt(); resumo(); }));
      $$('[data-sn]', box).forEach((b) => b.addEventListener('click', () => {
        const row = b.parentElement, nome = $('[data-n="nome"]', row).value.trim(), q = parseFloat($('[data-n="qtd"]', row).value), pr = parseFloat($('[data-n="preco"]', row).value), [base, f] = UNID[$('[data-n="un"]', row).value];
        if (!nome || !(q > 0) || !(pr > 0)) { toast('Preencha nome, embalagem e preço pago.'); return; }
        let g = D.ingredientes.find((x) => x.nome.toLowerCase() === nome.toLowerCase());
        if (g) mudaPreco(g, pr, q * f, base); else { g = { id: novoId(), nome, qtd: q * f, un: base, preco: r2(pr), historico: [{ data: HOJE(), preco: r2(pr) }] }; D.ingredientes.push(g); salvar(); toast('Ingrediente salvo para as próximas receitas'); }
        r.itens[+b.dataset.sn] = { ing: g.id, qtd: 0 }; linhasIt(); resumo();
      }));
    };
    const linhasOu = () => {
      const box = $('#r-outros', el);
      box.innerHTML = r.outros.map((o, i) => `<div class="rrow ou"><input data-od="${i}" maxlength="50" value="${esc(o.desc)}" placeholder="Ex.: caixa" aria-label="Descrição do custo"><span class="qq"><input data-ov="${i}" type="number" min="0" step="0.01" value="${o.valor || ''}" placeholder="0,00" aria-label="Valor"><em>R$</em></span><button type="button" class="del" data-ro="${i}" aria-label="Remover custo">${ico('trash')}</button></div>`).join('') || '<p class="sub" style="margin:0">Nenhum.</p>';
      $$('[data-od]', box).forEach((inp) => inp.addEventListener('input', () => { r.outros[+inp.dataset.od].desc = inp.value; }));
      $$('[data-ov]', box).forEach((inp) => inp.addEventListener('input', () => { r.outros[+inp.dataset.ov].valor = parseFloat(inp.value) || 0; resumo(); }));
      $$('[data-ro]', box).forEach((b) => b.addEventListener('click', () => { r.outros.splice(+b.dataset.ro, 1); linhasOu(); resumo(); }));
    };
    function resumo() {
      const c = custoReceita({ ...r, itens: r.itens.filter((x) => x.ing) }), sug = c.un / (1 - Math.min(90, Math.max(0, r.alvo || 0)) / 100);
      $('#r-res', el).innerHTML = `<h3>Conta desta receita</h3><div class="sim-out">
        <div><span>Ingredientes</span><b>${brl(c.ing)}</b></div><div><span>Outros custos</span><b>${brl(c.outros)}</b></div>
        <div><span>Custo total da receita</span><b>${brl(c.total)}</b></div><div><span>Custo por item vendável</span><b>${brl(c.un)}</b></div>
        <div><span>Preço de venda</span><b>${r.preco > 0 ? brl(r.preco) : '—'}</b></div><div><span>Sobra por item</span><b style="color:${c.margem >= 0 ? '#2F7A4B' : 'var(--berry-d)'}">${r.preco > 0 ? `${brl(c.margem)} (${pc(c.pct)})` : '—'}</b></div>
        <div class="big"><span>Preço sugerido para a margem alvo</span><b>${c.un > 0 ? brl(sug) : '—'}</b><span><label for="r-alvo">Margem alvo (%)</label> <input id="r-alvo" type="number" min="0" max="90" step="1" value="${r.alvo}" class="cinput" style="max-width:90px;height:34px"> ${c.un > 0 ? `<button type="button" class="btn btn-ghost btn-sm" id="r-usa" style="margin-left:8px">Usar este preço</button>` : ''}</span></div></div>`;
      const a = $('#r-alvo', el); if (a) a.addEventListener('input', () => { r.alvo = parseFloat(a.value) || 0; const foco = true; resumo(); const n = $('#r-alvo', el); n.focus(); n.setSelectionRange(n.value.length, n.value.length); });
      const u = $('#r-usa', el); if (u) u.addEventListener('click', () => { r.preco = r2(sug); $('#r-preco', el).value = r.preco; resumo(); });
    }
    $('#r-nome', el).addEventListener('input', (e) => { r.nome = e.target.value; });
    $('#r-vinc', el).addEventListener('change', (e) => {
      r.vinculo = e.target.value; $('#r-catw', el).hidden = r.vinculo !== '__novo'; const v = vinculos().find((x) => x.v === r.vinculo);
      if (v) { if (!r.nome.trim()) { r.nome = v.nome; $('#r-nome', el).value = r.nome; } if (!(r.preco > 0)) { r.preco = v.preco; $('#r-preco', el).value = r.preco; } } resumo();
    });
    $('#r-rend', el).addEventListener('input', (e) => { r.rendimento = Math.max(1, parseFloat(e.target.value) || 1); resumo(); });
    $('#r-preco', el).addEventListener('input', (e) => { r.preco = parseFloat(e.target.value) || 0; resumo(); });
    $('#r-add-it', el).addEventListener('click', () => { r.itens.push({ ing: 0, qtd: 0 }); linhasIt(); });
    $('#r-add-ou', el).addEventListener('click', () => { r.outros.push({ desc: '', valor: 0 }); linhasOu(); });
    $('#r-cancela', el).addEventListener('click', () => { ed = null; vReceitas(); });
    $('#r-voltar', el).addEventListener('click', () => { ed = null; vReceitas(); });
    $('#r-salva', el).addEventListener('click', () => {
      const itens = r.itens.filter((x) => x.ing && ingPorId(x.ing));
      if (!r.nome.trim()) { toast('Dê um nome para a receita.'); return; }
      if (!itens.length && !r.outros.some((o) => o.valor > 0)) { toast('Adicione pelo menos um ingrediente ou custo.'); return; }
      let vinc = r.vinculo, criou = false;
      if (vinc === '__novo') {
        if (!(+r.preco > 0)) { toast('Informe o preço de venda para criar o produto no cardápio.'); return; }
        const cat = $('#r-cat', el).value, slug = slugUnico(r.nome.trim());
        garanteCategoria(cat);
        D.produtos.push({ slug, nome: r.nome.trim(), categoria: cat, descricao: '', destaque: null, promo: null, fotos: [], opcoes: [{ id: 'o0', nome: 'Único', porcoes: null, d: null, h: null, preco: r2(+r.preco) }], complementos: [], ativo: true, modelo: null, seed: false });
        vinc = `${slug}|o0`; criou = true;
      }
      const outra = vinc && D.receitas.find((x) => x.vinculo === vinc && x.id !== r.id);
      if (outra) { toast(`O item do cardápio já está ligado à receita “${outra.nome}”.`); return; }
      const limpo = { id: r.id || novoId(), nome: r.nome.trim(), vinculo: vinc, rendimento: Math.max(1, +r.rendimento || 1), preco: r2(+r.preco || 0), itens: itens.map((x) => ({ ing: x.ing, qtd: +x.qtd || 0 })), outros: r.outros.filter((o) => (o.desc || '').trim() || o.valor > 0).map((o) => ({ desc: (o.desc || '').trim(), valor: +o.valor || 0 })) };
      const i = D.receitas.findIndex((x) => x.id === limpo.id); if (i >= 0) D.receitas[i] = limpo; else D.receitas.push(limpo);
      salvar(); ed = null; toast(criou ? 'Receita salva e produto criado. Já aparece em Produtos e em Vendas.' : 'Receita salva'); vReceitas();
    });
    const dup = $('#r-dup', el); if (dup) dup.addEventListener('click', () => { ed = JSON.parse(JSON.stringify(r)); ed.id = null; ed.vinculo = ''; ed.nome = r.nome + ' (cópia)'; vReceitas(); });
    const del = $('#r-del', el); if (del) { let armado = false; del.addEventListener('click', () => { if (!armado) { armado = true; del.textContent = 'Clique de novo para excluir'; setTimeout(() => { armado = false; del.textContent = 'Excluir'; }, 4000); return; } D.receitas = D.receitas.filter((x) => x.id !== r.id); salvar(); ed = null; toast('Receita excluída'); vReceitas(); }); }
    linhasIt(); linhasOu(); resumo();
  }

  /* ---------- Agente financeiro no WhatsApp (em manutenção) ---------- */
  function vAgente() {
    const el = $('#v-agente'), ag = D.agente;
    el.innerHTML = `<h2>Agente financeiro no WhatsApp</h2>
      <p class="manut">${ico('lock')}<span><b>Em manutenção.</b> Estamos finalizando essa parte. Você já pode deixar o perfil pronto; enquanto a conexão não for liberada, nenhuma mensagem é enviada.</span></p>
      <div class="grid2"><form class="card2" id="fag"><h3>Seu perfil</h3>
        <div class="fm" style="box-shadow:none;padding:0;background:none"><label class="full">Número do WhatsApp (com DDD)<input id="ag-whats" type="tel" inputmode="tel" autocomplete="tel" placeholder="(38) 90000-0000" value="${esc(ag.whats)}"></label>
        <label class="full">Seu nome<input id="ag-nome" maxlength="60" autocomplete="name" value="${esc(ag.nome)}" placeholder="Como o agente deve te chamar"></label>
        <label class="full">Nome do negócio<input id="ag-neg" maxlength="60" value="${esc(ag.negocio)}" placeholder="Ex.: Minha Doceria"></label></div>
        <div class="btn-row"><button class="btn btn-primary" type="submit">${ico('check')}Salvar perfil</button><button class="btn btn-ghost" type="button" id="ag-conectar" disabled title="Em manutenção">${ico('whatsapp')}Conectar WhatsApp (em manutenção)</button></div>
        <p class="sub" style="margin:12px 0 0">O número fica salvo só neste navegador. Com a conta na nuvem, ele passa a ser guardado com proteção.</p></form>
      <div class="card2"><h3>O que o agente vai fazer</h3><p class="sub" style="margin:0 0 10px">Previsto para quando for liberado. Ainda não está em funcionamento.</p><ol class="ins">
        <li><span class="n">1</span><span><b>Registrar vendas e gastos</b> que você mandar por mensagem, com o produto e o tamanho.</span></li>
        <li><span class="n">2</span><span><b>Responder pelo painel</b>: “quanto vendi hoje?”, “qual produto dá mais lucro?”.</span></li>
        <li><span class="n">3</span><span><b>Ajustar o painel a pedido</b> (preços de ingredientes, receitas), sempre confirmando com você antes.</span></li>
        <li><span class="n">4</span><span><b>Acompanhar a reforma tributária</b> e explicar, em linguagem simples, como ela pode afetar a operação e que medidas podem reduzir o impacto. É orientação geral e não substitui o seu contador.</span></li>
        <li><span class="n">5</span><span><b>Sugerir melhorias de margem</b> usando os seus ingredientes, receitas e vendas.</span></li></ol></div></div>
      <div class="card2" style="margin-top:16px"><h3>Pré-visualização da conversa <span class="pill pendente">exemplo</span></h3><div class="chat"><div class="msg eu">Vendi 2 bolos médios no Pix</div><div class="msg bot">Registrado: 2 × bolo médio, Pix. Quer que eu atualize o resumo do dia?</div><div class="msg eu">Quanto sobrou no mês?</div><div class="msg bot">Vou te mostrar o lucro do mês e o que mais pesou nos gastos.</div></div></div>`;
    const nums = (v) => v.replace(/\D/g, '');
    $('#ag-whats', el).addEventListener('input', (e) => { const d = nums(e.target.value).slice(0, 13); e.target.value = d.length > 10 ? d.replace(/^(\d{2})(\d{5})(\d{0,4}).*/, '($1) $2-$3') : d.replace(/^(\d{2})(\d{0,4})(\d{0,4}).*/, (m, a1, b, c) => (d.length > 2 ? `(${a1}) ${b}${c ? '-' + c : ''}` : d)); });
    $('#fag', el).addEventListener('submit', (e) => {
      e.preventDefault(); const w = nums($('#ag-whats', el).value);
      if (w && (w.length < 10 || w.length > 13)) { toast('Confira o número: use DDD + número.'); return; }
      D.agente = { whats: $('#ag-whats', el).value.trim(), nome: $('#ag-nome', el).value.trim(), negocio: $('#ag-neg', el).value.trim() }; salvar(); toast('Perfil salvo neste navegador');
    });
  }

  /* ---------- Dados ---------- */
  function vDados() {
    const el = $('#v-dados');
    el.innerHTML = `<h2>Dados</h2><div class="dados-g">
      <div class="card2"><h3>Dados de exemplo</h3><p>Preenche 3 meses de vendas, gastos e investimentos fictícios para você ver o painel funcionando. Só funciona com o painel vazio.</p><button type="button" class="btn btn-ghost" data-demo>Carregar exemplo</button></div>
      <div class="card2"><h3>Backup</h3><p>${D.vendas.length} vendas, ${D.gastos.length} gastos e ${D.invest.length} investimentos neste navegador.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-ghost btn-sm" id="d-csv">${ico('download')}Vendas CSV</button><button type="button" class="btn btn-ghost btn-sm" id="d-csv2">${ico('download')}Gastos CSV</button><button type="button" class="btn btn-ghost btn-sm" id="d-json">${ico('download')}Tudo (JSON)</button><label class="btn btn-ghost btn-sm" style="cursor:pointer">Importar JSON<input type="file" id="d-imp" accept="application/json" hidden></label></div>
        <p style="font-size:.8rem">O JSON usa campos simples (vendas: data, slug, opcao, qtd, valor, status, pagamento) para facilitar a integração futura com um robô de WhatsApp.</p></div>
      <div class="card2"><h3>Trocar PIN</h3><p>Digite o novo PIN (4 a 8 dígitos).</p><form id="d-pin" style="display:flex;gap:8px"><input id="d-pin-v" type="password" inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" aria-label="Novo PIN" style="height:42px;border-radius:99px;border:2px solid var(--line);padding:0 14px;flex:1" required><button class="btn btn-ghost btn-sm" type="submit">Salvar</button></form></div>
      <div class="card2 perigo"><h3>Apagar tudo</h3><p>Remove vendas, gastos, investimentos, ingredientes e receitas deste navegador. Não dá para desfazer.</p><button type="button" class="btn btn-ghost" id="d-apaga">Apagar tudo</button></div></div>`;
    ligaDemo(el);
    const csv = (cab, linhas) => cab.join(';') + '\n' + linhas.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n');
    $('#d-csv').addEventListener('click', () => baixa('vendas.csv', 'text/csv', csv(['data', 'produto', 'tamanho', 'qtd', 'valor', 'pagamento', 'situacao'], D.vendas.map((v) => [v.data, v.produto, v.opcao, v.qtd, String(v.valor).replace('.', ','), v.pagamento, v.status]))));
    $('#d-csv2').addEventListener('click', () => baixa('gastos.csv', 'text/csv', csv(['data_inicio', 'descricao', 'categoria', 'valor', 'frequencia'], D.gastos.map((g) => [g.data, g.descricao, g.categoria, String(g.valor).replace('.', ','), g.rec || 'unico']))));
    $('#d-json').addEventListener('click', () => baixa('minha-doceria-financeiro.json', 'application/json', JSON.stringify({ versao: 3, vendas: D.vendas, gastos: D.gastos, invest: D.invest, custos: D.custos, ingredientes: D.ingredientes, receitas: D.receitas, produtos: D.produtos, categorias: D.categorias }, null, 1)));
    $('#d-imp').addEventListener('change', async (e) => {
      try {
        const o = JSON.parse(await e.target.files[0].text()); let n = 0;
        for (const v of o.vendas || []) { if (!v.data || !(v.valor > 0)) continue; D.vendas.push({ id: novoId(), data: v.data, slug: v.slug || '', produto: v.produto || 'Item avulso', opcao: v.opcao || '', qtd: +v.qtd || 1, valor: +v.valor, custo: +v.custo || 0, status: v.status || 'pago', pagamento: v.pagamento || 'Outro' }); n++; }
        for (const g of o.gastos || []) { if (!g.data || !(g.valor > 0)) continue; D.gastos.push({ id: novoId(), data: g.data, descricao: g.descricao || 'Gasto', categoria: g.categoria || 'Outros gastos', valor: +g.valor, rec: g.rec || 'unico' }); n++; }
        for (const i of o.invest || []) { if (!i.data || !(i.valor > 0)) continue; D.invest.push({ id: novoId(), data: i.data, descricao: i.descricao || 'Investimento', categoria: i.categoria || 'Outros investimentos', valor: +i.valor }); n++; }
        Object.assign(D.custos, o.custos || {});
        for (const c of o.categorias || []) if (!D.categorias.includes(c)) D.categorias.push(c);
        for (const pr of o.produtos || []) { if (!pr.slug || D.produtos.some((x) => x.slug === pr.slug) || !Array.isArray(pr.opcoes) || !pr.opcoes.length) continue; D.produtos.push({ ...pr, seed: false, ativo: pr.ativo !== false }); garanteCategoria(pr.categoria); n++; }
        const mapa = {};
        for (const g of o.ingredientes || []) { if (!g.nome || !(g.preco > 0) || !(g.qtd > 0)) continue; const novo = novoId(); mapa[g.id] = novo; D.ingredientes.push({ id: novo, nome: g.nome, qtd: +g.qtd, un: ['g', 'ml', 'un'].includes(g.un) ? g.un : 'g', preco: +g.preco, historico: g.historico || [] }); n++; }
        for (const r of o.receitas || []) { if (!r.nome) continue; D.receitas.push({ id: novoId(), nome: r.nome, vinculo: r.vinculo || '', rendimento: Math.max(1, +r.rendimento || 1), preco: +r.preco || 0, itens: (r.itens || []).filter((it) => mapa[it.ing]).map((it) => ({ ing: mapa[it.ing], qtd: +it.qtd || 0 })), outros: r.outros || [] }); n++; }
        if (!n) throw 0; salvar(); toast(`${n} lançamentos importados`); vDados();
      } catch (er) { toast('Arquivo inválido'); }
    });
    $('#d-pin').addEventListener('submit', async (e) => { e.preventDefault(); D.pin = await hash($('#d-pin-v').value.trim()); salvar(); toast('PIN atualizado'); e.target.reset(); });
    const ap = $('#d-apaga'); let armado = false;
    ap.addEventListener('click', () => { if (!armado) { armado = true; ap.textContent = 'Clique de novo para confirmar'; setTimeout(() => { armado = false; ap.textContent = 'Apagar tudo'; }, 4000); return; } D.vendas = []; D.gastos = []; D.invest = []; D.custos = {}; D.ingredientes = []; D.receitas = []; ed = null; salvar(); toast('Tudo apagado'); vDados(); });
  }
  function baixa(nome, tipo, txt) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

  function carregaDemo() {
    if (temDados()) { toast('Já existem dados. Apague tudo antes de carregar o exemplo.'); return; }
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const t = HOJE(), inicio = addD(t, -89);
    const pesos = [['naked-cake-morango', 3], ['brigadeiro-gourmet', 4], ['bolo-chocolate-brigadeiro', 3], ['bolo-cenoura-chocolate', 2], ['cupcake-baunilha', 2], ['macarons-sortidos', 2], ['cookies-gotas', 2], ['torta-limao', 2], ['brownie-caseiro', 2], ['ovo-colher-gourmet', 1], ['kit-cake-pops', 1], ['caixa-presente-doces', 1]].filter(([s]) => P().some((p) => p.slug === s));
    const soma = pesos.reduce((a, [, w]) => a + w, 0);
    for (let d = 0; d < 90; d++) {
      const data = addD(inicio, d), dow = pd(data).getDay(), n = dow === 0 ? 0 : Math.floor(rnd() * 3) + (dow === 6 ? 2 : 1);
      for (let k = 0; k < n; k++) {
        let x = rnd() * soma, slug = pesos[0][0]; for (const [s, w] of pesos) { x -= w; if (x <= 0) { slug = s; break; } }
        const p = P().find((c) => c.slug === slug), i = Math.min(p.opcoes.length - 1, Math.floor(rnd() * rnd() * p.opcoes.length * 1.4)), q = rnd() < .2 ? 2 : 1, st = rnd() < .04 ? 'cancelado' : (d > 84 && rnd() < .5 ? 'pendente' : 'pago');
        D.vendas.push({ id: novoId(), data, slug, produto: p.nome, opcao: p.opcoes[i].nome, qtd: q, valor: r2(pEf(p, p.opcoes[i]) * q), custo: r2(pEf(p, p.opcoes[i]) * .38 * q), status: st, pagamento: PAG[Math.floor(rnd() * 3)] });
      }
    }
    P().forEach((p) => p.opcoes.forEach((o, i) => { D.custos[`${p.slug}|${o.id}`] = r2(pEf(p, o) * (.34 + ((i * 7 + p.slug.length) % 9) / 100)); }));
    const ing = (nome, qtd, un, preco) => { const g = { id: novoId(), nome, qtd, un, preco, historico: [{ data: addD(t, -60), preco: r2(preco * .94) }, { data: addD(t, -5), preco }] }; D.ingredientes.push(g); return g.id; };
    const I = { leite: ing('Leite condensado', 395, 'g', 7.5), creme: ing('Creme de leite', 200, 'g', 3.9), choc: ing('Chocolate em pó 50%', 200, 'g', 12), meio: ing('Chocolate meio amargo', 1000, 'g', 48), farinha: ing('Farinha de trigo', 1000, 'g', 5.5), acucar: ing('Açúcar', 1000, 'g', 4.8), ovos: ing('Ovos', 30, 'un', 21), manteiga: ing('Manteiga', 200, 'g', 14), leiteL: ing('Leite', 1000, 'ml', 5.2), morango: ing('Morango', 500, 'g', 14), fermento: ing('Fermento em pó', 100, 'g', 6), granulado: ing('Granulado', 150, 'g', 6.5), forminhas: ing('Forminhas', 100, 'un', 8), nozes: ing('Nozes', 100, 'g', 11) };
    const precoCat = (slug, i) => { const p = P().find((c) => c.slug === slug); return p && p.opcoes[i] ? pEf(p, p.opcoes[i]) : 0; };
    const rec = (nome, slug, i, itens, outros) => { if (!P().some((c) => c.slug === slug)) return; D.receitas.push({ id: novoId(), nome, vinculo: `${slug}|${P().find((c) => c.slug === slug).opcoes[i].id}`, rendimento: 1, preco: precoCat(slug, i), itens: itens.map(([k, q]) => ({ ing: I[k], qtd: q })), outros }); };
    rec('Naked cake médio', 'naked-cake-morango', 1, [['farinha', 400], ['acucar', 300], ['ovos', 6], ['manteiga', 150], ['leiteL', 250], ['fermento', 15], ['creme', 400], ['leite', 395], ['morango', 500]], [{ desc: 'Caixa', valor: 3.5 }, { desc: 'Gás', valor: 4 }]);
    rec('Brigadeiro gourmet (100 un.)', 'brigadeiro-gourmet', 1, [['leite', 790], ['choc', 100], ['manteiga', 40], ['granulado', 150], ['forminhas', 100]], [{ desc: 'Gás', valor: 4 }, { desc: 'Tempo de produção', valor: 20 }]);
    rec('Brownie (caixa com 6)', 'brownie-caseiro', 1, [['meio', 200], ['acucar', 150], ['ovos', 3], ['manteiga', 120], ['farinha', 100], ['nozes', 100]], [{ desc: 'Caixa', valor: 2.5 }]);
    rec('Cookies (10 un.)', 'cookies-gotas', 1, [['farinha', 300], ['acucar', 150], ['manteiga', 150], ['ovos', 2], ['meio', 150]], [{ desc: 'Caixa', valor: 2 }]);
    const g = (descricao, categoria, valor, rec, dias) => D.gastos.push({ id: novoId(), data: addD(t, -dias), descricao, categoria, valor, rec });
    g('Ingredientes da semana', 'Ingredientes', 480, 'semanal', 89); g('Embalagens e caixas', 'Embalagens', 150, 'quinzenal', 88); g('Ajudante de cozinha', 'Mão de obra', 450, 'quinzenal', 87);
    g('Aluguel da cozinha', 'Aluguel e contas', 600, 'mensal', 85); g('Gás e energia', 'Gás e energia', 130, 'mensal', 80); g('Anúncios', 'Marketing', 150, 'mensal', 84); g('Motoboy', 'Entrega', 90, 'semanal', 86);
    g('Manutenção do forno', 'Manutenção', 180, 'unico', 40); g('Compra extra de chocolate (Páscoa)', 'Ingredientes', 260, 'unico', 12);
    const inv = (descricao, categoria, valor, dias) => D.invest.push({ id: novoId(), data: addD(t, -dias), descricao, categoria, valor });
    inv('Batedeira e forno', 'Equipamentos', 4500, 89); inv('Site e marca', 'Site e marca', 2500, 88); inv('Estoque inicial', 'Estoque inicial', 1200, 85);
    salvar(); toast('Dados de exemplo carregados (fictícios)'); render();
  }

  /* ---------- navegação ---------- */
  let atual = 'resumo';
  function render() {
    barra();
    $$('.av').forEach((s) => { s.hidden = s.id !== 'v-' + atual; });
    $$('.an').forEach((b) => b.classList.toggle('on', b.dataset.v === atual));
    $('#bar-per').hidden = atual === 'dados' || atual === 'ingredientes' || atual === 'agente';
    ({ resumo: vResumo, vendas: vVendas, gastos: vGastos, invest: vInvest, produtos: vProdutos, ingredientes: vIngredientes, receitas: vReceitas, agente: vAgente, dados: vDados })[atual]();
    const sec = $('#v-' + atual); if (sec && !reduce) { sec.classList.remove('entra'); void sec.offsetWidth; sec.classList.add('entra'); }
  }
  $$('.an').forEach((b) => b.addEventListener('click', () => { if (b.dataset.v === atual) { pe = null; ed = null; } atual = b.dataset.v; render(); }));
  $('#home-admin').addEventListener('click', () => { pe = null; ed = null; atual = 'resumo'; render(); });
})();
