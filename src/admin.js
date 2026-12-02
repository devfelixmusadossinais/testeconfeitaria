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
  const CAT = JSON.parse($('#cat-data').textContent); // [{slug,nome,opcoes:[{nome,preco}]}]
  const KEY = 'minha-doceria-admin-v2';
  const GCATS = ['Ingredientes', 'Embalagens', 'Gás e energia', 'Mão de obra', 'Entrega', 'Marketing', 'Taxas de pagamento', 'Aluguel e contas', 'Manutenção', 'Outros gastos'];
  const ICATS = ['Equipamentos', 'Site e marca', 'Estoque inicial', 'Reforma e estrutura', 'Outros investimentos'];
  const FREQ = { unico: 'Único', semanal: 'Semanal', quinzenal: 'Quinzenal', mensal: 'Mensal' };
  const PAG = ['Pix', 'Dinheiro', 'Cartão', 'Outro'];
  let D = { pin: null, vendas: [], gastos: [], invest: [], custos: {} };
  try { const r = localStorage.getItem(KEY); if (r) D = Object.assign(D, JSON.parse(r)); else { const v1 = JSON.parse(localStorage.getItem('minha-doceria-admin-v1') || 'null'); if (v1 && v1.pin) D.pin = v1.pin; } } catch (e) { /* sem persistência */ }
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('Não foi possível salvar neste navegador.'); } };
  let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); };
  let idc = Math.max(0, ...D.vendas.map((x) => x.id), ...D.gastos.map((x) => x.id), ...D.invest.map((x) => x.id));
  const novoId = () => { idc = Math.max(idc + 1, Date.now()); return idc; };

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
  function custoUnit(slug, i) { return D.custos[`${slug}|${i}`]; }
  function dicas(r) {
    const L = [];
    const cats = Object.entries(r.cats).sort((a, b) => b[1] - a[1]);
    if (cats.length) L.push(`<b>${esc(cats[0][0])}</b> é o que mais pesa: ${brl(cats[0][1])}. Se você economizar <b>R$ 100</b> aqui, o lucro vai de ${brl(r.lucro)} para <b>${brl(r.lucro + 100)}</b>.`);
    // margem por produto, quando há custo cadastrado
    const mg = [];
    for (const p of CAT) p.opcoes.forEach((o, i) => { const c = custoUnit(p.slug, i); if (c > 0) { const vend = D.vendas.filter((v) => v.status === 'pago' && v.slug === p.slug && v.opcao === o.nome && v.data >= R.from && v.data <= R.to).reduce((a, v) => a + v.qtd, 0); mg.push({ nome: `${p.nome} (${o.nome})`, margem: o.preco - c, preco: o.preco, vend }); } });
    if (mg.length) {
      const melhor = [...mg].sort((a, b) => b.margem - a.margem)[0], pior = [...mg].filter((m) => m.vend > 0).sort((a, b) => a.margem / a.preco - b.margem / b.preco)[0];
      L.push(`<b>${esc(melhor.nome)}</b> deixa <b>${brl(melhor.margem)}</b> de lucro por unidade. Vender mais 5 dele rende <b>${brl(melhor.margem * 5)}</b> a mais.`);
      if (pior) L.push(`<b>${esc(pior.nome)}</b> deixa só ${brl(pior.margem)} por unidade (${pc((pior.margem / pior.preco) * 100)} do preço). Subir R$ 5 no preço rende <b>${brl(pior.vend * 5)}</b> com as vendas deste período.`);
    } else L.push('Cadastre o custo dos produtos na aba <b>Produtos</b> para ver quanto cada um deixa de lucro.');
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
        <label class="wide">Produto<select id="v-prod">${CAT.map((p) => `<option value="${p.slug}">${esc(p.nome)}</option>`).join('')}<option value="">Outro (avulso)</option></select></label>
        <label>Tamanho<select id="v-tam"></select></label><label>Qtd<input id="v-qtd" type="number" min="1" step="1" value="1" required></label>
        <label>Valor total (R$)<input id="v-val" type="number" min="0.01" step="0.01" required></label>
        <label>Pagamento<select id="v-pag">${PAG.map((p) => `<option>${p}</option>`).join('')}</select></label>
        <label>Situação<select id="v-st"><option value="pago">Pago</option><option value="pendente">Encomenda (a receber)</option><option value="cancelado">Cancelado</option></select></label>
        <label class="wide" id="v-av" hidden>Nome do item avulso<input id="v-nome" maxlength="60" placeholder="Ex.: bolo personalizado"></label>
        <label class="full"><button class="btn btn-primary" type="submit">${ico('plus')}Lançar venda</button></label></form>
      ${lista.length ? `<div class="tw"><table class="tbl"><thead><tr><th>Data</th><th>Produto</th><th class="v">Qtd</th><th>Pagamento</th><th>Situação</th><th class="v">Valor</th><th></th></tr></thead><tbody>${lista.map((v) => `<tr><td>${fmtD(v.data)}</td><td>${esc(v.produto)}${v.opcao ? ` · ${esc(v.opcao)}` : ''}</td><td class="v">${v.qtd}</td><td>${esc(v.pagamento)}</td><td><select data-st="${v.id}" aria-label="Situação">${[['pago', 'Pago'], ['pendente', 'A receber'], ['cancelado', 'Cancelado']].map(([k, n]) => `<option value="${k}"${v.status === k ? ' selected' : ''}>${n}</option>`).join('')}</select></td><td class="v">${brl(v.valor)}</td><td><button type="button" class="del" data-del="${v.id}" aria-label="Apagar venda">${ico('trash')}</button></td></tr>`).join('')}</tbody><tfoot><tr><td colspan="5">Pago no período</td><td class="v">${brl(t.pago)}</td><td></td></tr>${t.pendente ? `<tr><td colspan="5">A receber</td><td class="v">${brl(t.pendente)}</td><td></td></tr>` : ''}</tfoot></table></div>` : '<div class="vazio-a card2"><p>Nenhuma venda neste período.</p></div>'}`;
    const prod = $('#v-prod'), tam = $('#v-tam'), qtd = $('#v-qtd'), val = $('#v-val'); let manual = false;
    const atual = () => CAT.find((p) => p.slug === prod.value);
    const preenche = () => { const p = atual(); $('#v-av').hidden = !!p; tam.disabled = !p; tam.innerHTML = p ? p.opcoes.map((o, i) => `<option value="${i}">${esc(o.nome)} · ${brl(o.preco)}</option>`).join('') : '<option>—</option>'; auto(); };
    const auto = () => { const p = atual(); if (p && !manual) val.value = r2(p.opcoes[+tam.value || 0].preco * (+qtd.value || 1)); };
    prod.addEventListener('change', () => { manual = false; preenche(); }); tam.addEventListener('change', () => { manual = false; auto(); }); qtd.addEventListener('input', () => { manual = false; auto(); }); val.addEventListener('input', () => { manual = true; });
    preenche();
    $('#fv').addEventListener('submit', (e) => {
      e.preventDefault(); const p = atual(), q = Math.max(1, parseInt(qtd.value, 10) || 1), v = parseFloat(val.value);
      if (!(v > 0)) return;
      const i = p ? +tam.value : 0, cu = p ? custoUnit(p.slug, i) || 0 : 0;
      D.vendas.push({ id: novoId(), data: $('#v-data').value, slug: p ? p.slug : '', produto: p ? p.nome : ($('#v-nome').value.trim() || 'Item avulso'), opcao: p ? p.opcoes[i].nome : '', qtd: q, valor: r2(v), custo: r2(cu * q), status: $('#v-st').value, pagamento: $('#v-pag').value });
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

  /* ---------- Produtos (custo e margem) ---------- */
  function vProdutos() {
    const el = $('#v-produtos'), r = calc(R.from, R.to);
    const vend = (slug, nome) => r.vs.filter((v) => v.status === 'pago' && v.slug === slug && v.opcao === nome).reduce((a, v) => a + v.qtd, 0);
    const linhas = CAT.flatMap((p) => p.opcoes.map((o, i) => ({ p, o, i })));
    el.innerHTML = `<h2>Produtos e margem</h2><p class="sub">Informe quanto custa fazer cada tamanho (ingredientes, embalagem, tempo). O painel mostra quanto sobra por unidade e usa isso nas dicas. Os preços vêm do cardápio.</p>
      <div class="tw"><table class="tbl"><thead><tr><th>Produto</th><th>Tamanho</th><th class="v">Preço</th><th class="v">Custo (R$)</th><th class="v">Sobra por un.</th><th class="v">Vendidos (período)</th></tr></thead><tbody>${linhas.map(({ p, o, i }) => { const c = custoUnit(p.slug, i); return `<tr><td>${esc(p.nome)}</td><td>${esc(o.nome)}</td><td class="v">${brl(o.preco)}</td><td class="v"><input class="cinput" type="number" min="0" step="0.01" data-c="${p.slug}|${i}" data-preco="${o.preco}" value="${c ?? ''}" placeholder="0,00" aria-label="Custo de ${esc(p.nome)} ${esc(o.nome)}"></td><td class="v" data-m="${p.slug}|${i}">${c > 0 ? `${brl(o.preco - c)} <small>(${pc(((o.preco - c) / o.preco) * 100)})</small>` : '—'}</td><td class="v">${vend(p.slug, o.nome)}</td></tr>`; }).join('')}</tbody></table></div>`;
    $$('[data-c]', el).forEach((inp) => inp.addEventListener('input', () => {
      const c = parseFloat(inp.value), k = inp.dataset.c, preco = +inp.dataset.preco, cel = $(`[data-m="${k}"]`, el);
      if (c > 0) { D.custos[k] = c; cel.innerHTML = `${brl(preco - c)} <small>(${pc(((preco - c) / preco) * 100)})</small>`; } else { delete D.custos[k]; cel.textContent = '—'; }
      salvar();
    }));
  }

  /* ---------- Dados ---------- */
  function vDados() {
    const el = $('#v-dados');
    el.innerHTML = `<h2>Dados</h2><div class="dados-g">
      <div class="card2"><h3>Dados de exemplo</h3><p>Preenche 3 meses de vendas, gastos e investimentos fictícios para você ver o painel funcionando. Só funciona com o painel vazio.</p><button type="button" class="btn btn-ghost" data-demo>Carregar exemplo</button></div>
      <div class="card2"><h3>Backup</h3><p>${D.vendas.length} vendas, ${D.gastos.length} gastos e ${D.invest.length} investimentos neste navegador.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-ghost btn-sm" id="d-csv">${ico('download')}Vendas CSV</button><button type="button" class="btn btn-ghost btn-sm" id="d-csv2">${ico('download')}Gastos CSV</button><button type="button" class="btn btn-ghost btn-sm" id="d-json">${ico('download')}Tudo (JSON)</button><label class="btn btn-ghost btn-sm" style="cursor:pointer">Importar JSON<input type="file" id="d-imp" accept="application/json" hidden></label></div>
        <p style="font-size:.8rem">O JSON usa campos simples (vendas: data, slug, opcao, qtd, valor, status, pagamento) para facilitar a integração futura com um robô de WhatsApp.</p></div>
      <div class="card2"><h3>Trocar PIN</h3><p>Digite o novo PIN (4 a 8 dígitos).</p><form id="d-pin" style="display:flex;gap:8px"><input id="d-pin-v" type="password" inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" aria-label="Novo PIN" style="height:42px;border-radius:99px;border:2px solid var(--line);padding:0 14px;flex:1" required><button class="btn btn-ghost btn-sm" type="submit">Salvar</button></form></div>
      <div class="card2 perigo"><h3>Apagar tudo</h3><p>Remove vendas, gastos, investimentos e custos deste navegador. Não dá para desfazer.</p><button type="button" class="btn btn-ghost" id="d-apaga">Apagar tudo</button></div></div>`;
    ligaDemo(el);
    const csv = (cab, linhas) => cab.join(';') + '\n' + linhas.map((l) => l.map((x) => `"${String(x).replace(/"/g, '""')}"`).join(';')).join('\n');
    $('#d-csv').addEventListener('click', () => baixa('vendas.csv', 'text/csv', csv(['data', 'produto', 'tamanho', 'qtd', 'valor', 'pagamento', 'situacao'], D.vendas.map((v) => [v.data, v.produto, v.opcao, v.qtd, String(v.valor).replace('.', ','), v.pagamento, v.status]))));
    $('#d-csv2').addEventListener('click', () => baixa('gastos.csv', 'text/csv', csv(['data_inicio', 'descricao', 'categoria', 'valor', 'frequencia'], D.gastos.map((g) => [g.data, g.descricao, g.categoria, String(g.valor).replace('.', ','), g.rec || 'unico']))));
    $('#d-json').addEventListener('click', () => baixa('minha-doceria-financeiro.json', 'application/json', JSON.stringify({ versao: 2, vendas: D.vendas, gastos: D.gastos, invest: D.invest, custos: D.custos }, null, 1)));
    $('#d-imp').addEventListener('change', async (e) => {
      try {
        const o = JSON.parse(await e.target.files[0].text()); let n = 0;
        for (const v of o.vendas || []) { if (!v.data || !(v.valor > 0)) continue; D.vendas.push({ id: novoId(), data: v.data, slug: v.slug || '', produto: v.produto || 'Item avulso', opcao: v.opcao || '', qtd: +v.qtd || 1, valor: +v.valor, custo: +v.custo || 0, status: v.status || 'pago', pagamento: v.pagamento || 'Outro' }); n++; }
        for (const g of o.gastos || []) { if (!g.data || !(g.valor > 0)) continue; D.gastos.push({ id: novoId(), data: g.data, descricao: g.descricao || 'Gasto', categoria: g.categoria || 'Outros gastos', valor: +g.valor, rec: g.rec || 'unico' }); n++; }
        for (const i of o.invest || []) { if (!i.data || !(i.valor > 0)) continue; D.invest.push({ id: novoId(), data: i.data, descricao: i.descricao || 'Investimento', categoria: i.categoria || 'Outros investimentos', valor: +i.valor }); n++; }
        Object.assign(D.custos, o.custos || {});
        if (!n) throw 0; salvar(); toast(`${n} lançamentos importados`); vDados();
      } catch (er) { toast('Arquivo inválido'); }
    });
    $('#d-pin').addEventListener('submit', async (e) => { e.preventDefault(); D.pin = await hash($('#d-pin-v').value.trim()); salvar(); toast('PIN atualizado'); e.target.reset(); });
    const ap = $('#d-apaga'); let armado = false;
    ap.addEventListener('click', () => { if (!armado) { armado = true; ap.textContent = 'Clique de novo para confirmar'; setTimeout(() => { armado = false; ap.textContent = 'Apagar tudo'; }, 4000); return; } D.vendas = []; D.gastos = []; D.invest = []; D.custos = {}; salvar(); toast('Tudo apagado'); vDados(); });
  }
  function baixa(nome, tipo, txt) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

  function carregaDemo() {
    if (temDados()) { toast('Já existem dados. Apague tudo antes de carregar o exemplo.'); return; }
    let seed = 11; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    const t = HOJE(), inicio = addD(t, -89);
    const pesos = [['naked-cake-morango', 3], ['brigadeiro-gourmet', 4], ['bolo-chocolate-brigadeiro', 3], ['bolo-cenoura-chocolate', 2], ['cupcake-baunilha', 2], ['macarons-sortidos', 2], ['cookies-gotas', 2], ['torta-limao', 2], ['brownie-caseiro', 2], ['ovo-colher-gourmet', 1], ['kit-cake-pops', 1], ['caixa-presente-doces', 1]].filter(([s]) => CAT.some((p) => p.slug === s));
    const soma = pesos.reduce((a, [, w]) => a + w, 0);
    for (let d = 0; d < 90; d++) {
      const data = addD(inicio, d), dow = pd(data).getDay(), n = dow === 0 ? 0 : Math.floor(rnd() * 3) + (dow === 6 ? 2 : 1);
      for (let k = 0; k < n; k++) {
        let x = rnd() * soma, slug = pesos[0][0]; for (const [s, w] of pesos) { x -= w; if (x <= 0) { slug = s; break; } }
        const p = CAT.find((c) => c.slug === slug), i = Math.min(p.opcoes.length - 1, Math.floor(rnd() * rnd() * p.opcoes.length * 1.4)), q = rnd() < .2 ? 2 : 1, st = rnd() < .04 ? 'cancelado' : (d > 84 && rnd() < .5 ? 'pendente' : 'pago');
        D.vendas.push({ id: novoId(), data, slug, produto: p.nome, opcao: p.opcoes[i].nome, qtd: q, valor: r2(p.opcoes[i].preco * q), custo: r2(p.opcoes[i].preco * .38 * q), status: st, pagamento: PAG[Math.floor(rnd() * 3)] });
      }
    }
    CAT.forEach((p) => p.opcoes.forEach((o, i) => { D.custos[`${p.slug}|${i}`] = r2(o.preco * (.34 + ((i * 7 + p.slug.length) % 9) / 100)); }));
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
    $('#bar-per').hidden = atual === 'dados' || atual === 'produtos' && false;
    ({ resumo: vResumo, vendas: vVendas, gastos: vGastos, invest: vInvest, produtos: vProdutos, dados: vDados })[atual]();
  }
  $$('.an').forEach((b) => b.addEventListener('click', () => { atual = b.dataset.v; render(); }));
})();
