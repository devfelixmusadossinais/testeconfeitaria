/* Painel financeiro da doceria — tudo no localStorage deste navegador. */
(() => {
  'use strict';
  const $ = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const brl = (n) => n.toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const pct = (n) => (Math.round(n * 10) / 10).toLocaleString('pt-BR') + '%';
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const ico = (n) => `<svg class="ic" aria-hidden="true" focusable="false"><use href="#i-${n}"/></svg>`;
  const KEY = 'minha-doceria-admin-v1';
  const CATS = {
    receita: ['Pedidos pelo site', 'Encomendas especiais', 'Eventos', 'Outras receitas'],
    gasto: ['Ingredientes', 'Embalagens', 'Gás e energia', 'Mão de obra', 'Entrega', 'Marketing', 'Taxas de pagamento', 'Aluguel e contas', 'Outros gastos'],
    investimento: ['Equipamentos', 'Site e marca', 'Estoque inicial', 'Reforma e estrutura', 'Outros investimentos'],
  };
  const NOME = { receita: 'Receita', gasto: 'Gasto', investimento: 'Investimento' };
  let D = { pin: null, lanc: [] };
  try { const r = localStorage.getItem(KEY); if (r) D = Object.assign(D, JSON.parse(r)); } catch (e) { /* sem persistência */ }
  const salvar = () => { try { localStorage.setItem(KEY, JSON.stringify(D)); } catch (e) { toast('Não foi possível salvar neste navegador.'); } };
  let tt; const toast = (m) => { const t = $('#toast'); t.textContent = m; t.classList.add('on'); clearTimeout(tt); tt = setTimeout(() => t.classList.remove('on'), 2600); };
  const hoje = () => { const d = new Date(); return new Date(d - d.getTimezoneOffset() * 6e4).toISOString().slice(0, 10); };
  const mesDe = (off = 0) => { const d = new Date(); d.setDate(1); d.setMonth(d.getMonth() + off); return d.toISOString().slice(0, 7); };

  /* ---------- PIN ---------- */
  async function hash(p) { if (crypto && crypto.subtle) { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode('doce:' + p)); return [...new Uint8Array(b)].map((x) => x.toString(16).padStart(2, '0')).join(''); } return 'x' + p.split('').reverse().join(''); }
  const gate = $('#gate'), app = $('#app');
  if (D.pin) { $('#gate-msg').textContent = 'Digite seu PIN para entrar.'; $('#gate-btn').textContent = 'Entrar'; }
  $('#gate-form').addEventListener('submit', async (e) => {
    e.preventDefault(); const p = $('#pin').value.trim(), h = await hash(p);
    if (!D.pin) { D.pin = h; salvar(); entra(); } else if (D.pin === h) entra(); else { toast('PIN incorreto'); $('#pin').value = ''; }
  });
  function entra() { gate.hidden = true; app.hidden = false; render(); }
  $('#sair').addEventListener('click', () => { app.hidden = true; gate.hidden = false; $('#pin').value = ''; });

  /* ---------- cálculo ---------- */
  let per = 'mes';
  const noPeriodo = (l) => per === 'tudo' || (per === 'mes' ? l.data.startsWith(mesDe(0)) : l.data.startsWith(mesDe(-1)));
  function resumo(lista) {
    const r = { receita: 0, gasto: 0, inv: 0, cats: {} };
    for (const l of lista) {
      if (l.tipo === 'receita') r.receita += l.valor;
      else if (l.tipo === 'gasto') { r.gasto += l.valor; r.cats[l.cat] = (r.cats[l.cat] || 0) + l.valor; } else r.inv += l.valor;
    }
    r.lucro = r.receita - r.gasto; r.margem = r.receita ? (r.lucro / r.receita) * 100 : 0; return r;
  }

  /* ---------- telas ---------- */
  function vazioHtml() { return `<div class="vazio-a card2">${ico('chart')}<p>Ainda não há lançamentos. Comece registrando uma receita ou um gasto, ou veja o painel com dados de exemplo.</p><button type="button" class="btn btn-primary" id="demo-btn">Carregar dados de exemplo</button></div>`; }

  function vResumo() {
    const el = $('#v-resumo');
    const base = D.lanc.filter(noPeriodo), r = resumo(base), tudo = resumo(D.lanc);
    const rot = { mes: 'Este mês', ant: 'Mês passado', tudo: 'Tudo' };
    const meses = [...new Set(D.lanc.map((l) => l.data.slice(0, 7)))].length || 1;
    const lucroMes = tudo.lucro / meses;
    const payback = tudo.inv > 0 && lucroMes > 0 ? Math.ceil(tudo.inv / lucroMes) : null;
    el.innerHTML = `<h2>Resumo</h2><div class="periodo">${Object.entries(rot).map(([k, v]) => `<button type="button" class="chipa${per === k ? ' on' : ''}" data-per="${k}">${v}</button>`).join('')}</div>
      ${!D.lanc.length ? vazioHtml() : `
      <div class="kpis">
        <div class="kpi"><span>Receita</span><b>${brl(r.receita)}</b><small>${rot[per].toLowerCase()}</small></div>
        <div class="kpi"><span>Gastos</span><b>${brl(r.gasto)}</b><small>${r.receita ? pct((r.gasto / r.receita) * 100) + ' da receita' : '—'}</small></div>
        <div class="kpi ${r.lucro >= 0 ? 'pos' : 'neg'}"><span>Lucro</span><b>${brl(r.lucro)}</b><small>margem ${pct(r.margem)}</small></div>
        <div class="kpi"><span>Investido (total)</span><b>${brl(tudo.inv)}</b><small>${payback ? `retorno em ~${payback} ${payback === 1 ? 'mês' : 'meses'}` : tudo.inv ? 'sem lucro para estimar retorno' : 'nenhum investimento'}</small></div>
      </div>
      <div class="grid2"><div class="card2"><h3>Receita x gastos, últimos 6 meses</h3>${grafico()}</div>
      <div class="card2"><h3>Alavancas para ganhar mais</h3>${alavancas(r)}</div></div>
      <div class="card2" style="margin-top:16px"><h3>Para onde vai o dinheiro (${rot[per].toLowerCase()})</h3>${barras(r)}</div>`}`;
    $$('[data-per]', el).forEach((b) => b.addEventListener('click', () => { per = b.dataset.per; vResumo(); }));
    const d = $('#demo-btn', el); if (d) d.addEventListener('click', carregaDemo);
  }
  function grafico() {
    const ms = [5, 4, 3, 2, 1, 0].map((i) => mesDe(-i)), W = 560, H = 200, pad = 28;
    const dados = ms.map((m) => { const r = resumo(D.lanc.filter((l) => l.data.startsWith(m))); return { m, rec: r.receita, gas: r.gasto }; });
    const max = Math.max(1, ...dados.flatMap((d) => [d.rec, d.gas])), bw = (W - pad * 2) / ms.length;
    const nomeM = (m) => ['jan', 'fev', 'mar', 'abr', 'mai', 'jun', 'jul', 'ago', 'set', 'out', 'nov', 'dez'][+m.slice(5) - 1];
    const bars = dados.map((d, i) => { const x = pad + i * bw, hr = (d.rec / max) * (H - 50), hg = (d.gas / max) * (H - 50); return `<rect x="${x + bw * .12}" y="${H - 24 - hr}" width="${bw * .34}" height="${hr}" rx="5" fill="#2F9A5C"><title>${nomeM(d.m)}: receita ${brl(d.rec)}</title></rect><rect x="${x + bw * .5}" y="${H - 24 - hg}" width="${bw * .34}" height="${hg}" rx="5" fill="#E5456B"><title>${nomeM(d.m)}: gastos ${brl(d.gas)}</title></rect><text x="${x + bw / 2}" y="${H - 6}" text-anchor="middle">${nomeM(d.m)}</text>`; }).join('');
    return `<svg class="chart" viewBox="0 0 ${W} ${H}" role="img" aria-label="Receita e gastos por mês"><line x1="${pad}" y1="${H - 24}" x2="${W - pad}" y2="${H - 24}" stroke="#F0DDCB"/>${bars}</svg><div class="legend"><span><i style="background:#2F9A5C"></i>Receita</span><span><i style="background:#E5456B"></i>Gastos</span></div>`;
  }
  function barras(r) {
    const itens = Object.entries(r.cats).sort((a, b) => b[1] - a[1]);
    if (!itens.length) return '<p style="color:var(--choco2)">Sem gastos neste período.</p>';
    const max = itens[0][1];
    return `<div class="bars">${itens.map(([c, v]) => `<div class="bar-row"><span>${esc(c)}</span><div class="tr"><i style="width:${(v / max) * 100}%"></i></div><b>${brl(v)}${r.receita ? `<small>${pct((v / r.receita) * 100)} da receita</small>` : ''}</b></div>`).join('')}</div>`;
  }
  function alavancas(r) {
    if (!r.receita) return '<p style="color:var(--choco2)">Registre receitas neste período para ver as alavancas.</p>';
    const list = Object.entries(r.cats).map(([c, v]) => ({ c, g: v * 0.05 })).sort((a, b) => b.g - a.g).slice(0, 3);
    const rel = (g) => (r.lucro > 0 ? ` (+${pct((g / r.lucro) * 100)} no lucro)` : '');
    const alertas = [];
    if (r.margem < 20) alertas.push(`Margem de ${pct(r.margem)} está baixa. Uma doceria saudável costuma buscar mais; confira o simulador.`);
    for (const [c, v] of Object.entries(r.cats)) if (v / r.receita > 0.4) alertas.push(`${esc(c)} consome ${pct((v / r.receita) * 100)} da receita. Vale revisar fornecedor e porções.`);
    return `<ol class="ins">${list.map((x, i) => `<li><span class="n">${i + 1}</span><span>Usar <b>5% menos em ${esc(x.c)}</b> aumenta o lucro em <b>${brl(x.g)}</b>${rel(x.g)}.</span></li>`).join('')}<li><span class="n">$</span><span>Subir o <b>preço médio em 5%</b>, mantendo as vendas, soma <b>${brl(r.receita * 0.05)}</b>${rel(r.receita * 0.05)}.</span></li></ol>${alertas.length ? `<ul class="ins alerta" style="margin-top:12px">${alertas.map((a) => `<li><span class="n">!</span><span>${a}</span></li>`).join('')}</ul>` : ''}<p style="color:var(--choco2);font-size:.78rem;margin-top:10px">Cálculo simples sobre os seus lançamentos do período. Não considera mudanças de volume nem de qualidade.</p>`;
  }

  let tipoSel = 'receita';
  function vLanc() {
    const el = $('#v-lanc');
    const lista = D.lanc.filter(noPeriodo).sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id);
    el.innerHTML = `<h2>Lançamentos</h2>
      <form class="form-l" id="fl"><div style="grid-column:1/-1"><span class="sr">Tipo</span><div class="segt">${Object.entries(NOME).map(([k, v]) => `<button type="button" data-t="${k}" class="${tipoSel === k ? 'on' : ''}">${v}</button>`).join('')}</div></div>
      <label>Categoria<select id="l-cat">${CATS[tipoSel].map((c) => `<option>${esc(c)}</option>`).join('')}</select></label>
      <label style="grid-column:span 2">Descrição<input id="l-desc" maxlength="80" placeholder="Ex.: 12 caixas de morango"></label>
      <label>Valor (R$)<input id="l-val" type="number" min="0.01" step="0.01" required></label><label>Data<input id="l-data" type="date" value="${hoje()}" required></label>
      <button class="btn btn-primary" type="submit">${ico('plus')}Lançar</button></form>
      <div class="periodo" style="margin-top:16px">${[['mes', 'Este mês'], ['ant', 'Mês passado'], ['tudo', 'Tudo']].map(([k, v]) => `<button type="button" class="chipa${per === k ? ' on' : ''}" data-per="${k}">${v}</button>`).join('')}</div>
      ${lista.length ? `<table class="tbl"><thead><tr><th>Data</th><th>Tipo</th><th class="hide-m">Categoria</th><th>Descrição</th><th class="v">Valor</th><th></th></tr></thead><tbody>${lista.map((l) => `<tr><td>${l.data.split('-').reverse().join('/')}</td><td><span class="tipo ${l.tipo}">${NOME[l.tipo]}</span></td><td class="hide-m">${esc(l.cat)}</td><td>${esc(l.desc || '—')}</td><td class="v">${brl(l.valor)}</td><td><button type="button" class="del" data-del="${l.id}" aria-label="Apagar lançamento">${ico('trash')}</button></td></tr>`).join('')}</tbody></table>` : '<div class="vazio-a card2"><p>Nenhum lançamento neste período.</p></div>'}`;
    $$('[data-t]', el).forEach((b) => b.addEventListener('click', () => { tipoSel = b.dataset.t; vLanc(); }));
    $$('[data-per]', el).forEach((b) => b.addEventListener('click', () => { per = b.dataset.per; vLanc(); }));
    $$('[data-del]', el).forEach((b) => b.addEventListener('click', () => { D.lanc = D.lanc.filter((l) => l.id !== +b.dataset.del); salvar(); vLanc(); toast('Lançamento apagado'); }));
    $('#fl').addEventListener('submit', (e) => {
      e.preventDefault(); const v = parseFloat($('#l-val').value);
      if (!(v > 0)) return;
      D.lanc.push({ id: Date.now() + Math.floor(Math.random() * 1000), tipo: tipoSel, cat: $('#l-cat').value, desc: $('#l-desc').value.trim(), valor: Math.round(v * 100) / 100, data: $('#l-data').value });
      salvar(); vLanc(); toast('Lançado');
    });
  }

  const SL = { Ingredientes: 0, Embalagens: 0, 'Mão de obra': 0, Entrega: 0, Marketing: 0, 'Gás e energia': 0, 'Taxas de pagamento': 0, 'Aluguel e contas': 0 };
  let simPreco = 0; const simCat = { ...SL };
  function vSim() {
    const el = $('#v-sim'); const r = resumo(D.lanc.filter(noPeriodo));
    if (!r.receita) { el.innerHTML = `<h2>E se…?</h2>${vazioHtml()}`; const d = $('#demo-btn', el); if (d) d.addEventListener('click', carregaDemo); return; }
    const cats = Object.keys(r.cats);
    el.innerHTML = `<h2>E se…?</h2><p style="color:var(--choco2)">Mexa nos controles e veja o efeito no lucro de ${per === 'mes' ? 'este mês' : per === 'ant' ? 'mês passado' : 'todo o período'}.</p>
      <div class="periodo">${[['mes', 'Este mês'], ['ant', 'Mês passado'], ['tudo', 'Tudo']].map(([k, v]) => `<button type="button" class="chipa${per === k ? ' on' : ''}" data-per="${k}">${v}</button>`).join('')}</div>
      <div class="sim-grid"><div class="card2"><h3>Controles</h3>
        <div class="sl"><label for="s-preco">Preço médio</label><input id="s-preco" type="range" min="-20" max="20" step="1" value="${simPreco}"><b id="s-preco-v"></b></div>
        ${cats.map((c, i) => `<div class="sl"><label for="s-${i}">${esc(c)}</label><input id="s-${i}" data-c="${esc(c)}" type="range" min="-30" max="30" step="1" value="${simCat[c] || 0}"><b></b></div>`).join('')}
        <button type="button" class="btn btn-ghost btn-sm" id="s-zera">Zerar</button></div>
        <div class="card2"><h3>Resultado</h3><div class="sim-out" id="s-out"></div></div></div>`;
    const calc = () => {
      const rec = r.receita * (1 + simPreco / 100); let gas = 0;
      for (const [c, v] of Object.entries(r.cats)) gas += v * (1 + (simCat[c] || 0) / 100);
      const luc = rec - gas, d = luc - r.lucro, dp = r.lucro > 0 ? (d / r.lucro) * 100 : null;
      $('#s-preco-v').textContent = (simPreco > 0 ? '+' : '') + simPreco + '%';
      $$('input[data-c]', el).forEach((i) => { const v = +i.value; i.nextElementSibling.textContent = (v > 0 ? '+' : '') + v + '%'; });
      $('#s-out').innerHTML = `<div><span>Receita</span><b>${brl(rec)}</b></div><div><span>Gastos</span><b>${brl(gas)}</b></div><div><span>Margem</span><b>${pct(rec ? (luc / rec) * 100 : 0)}</b></div><div><span>Lucro hoje</span><b>${brl(r.lucro)}</b></div>
        <div class="big"><span>Lucro simulado</span><b>${brl(luc)}</b><span>${d >= 0 ? '+' : '−'}${brl(Math.abs(d))}${dp !== null ? ` (${dp >= 0 ? '+' : '−'}${pct(Math.abs(dp))})` : ''} em relação ao atual</span></div>`;
    };
    $('#s-preco').addEventListener('input', (e) => { simPreco = +e.target.value; calc(); });
    $$('input[data-c]', el).forEach((i) => i.addEventListener('input', () => { simCat[i.dataset.c] = +i.value; calc(); }));
    $('#s-zera').addEventListener('click', () => { simPreco = 0; Object.keys(simCat).forEach((k) => { simCat[k] = 0; }); vSim(); });
    $$('[data-per]', el).forEach((b) => b.addEventListener('click', () => { per = b.dataset.per; vSim(); }));
    calc();
  }

  function vDados() {
    const el = $('#v-dados');
    el.innerHTML = `<h2>Dados</h2><div class="dados-g">
      <div class="card2"><h3>Dados de exemplo</h3><p>Preenche 6 meses de lançamentos fictícios para você ver o painel funcionando. Só funciona se ainda não houver lançamentos.</p><button type="button" class="btn btn-ghost" id="d-demo">Carregar exemplo</button></div>
      <div class="card2"><h3>Backup</h3><p>${D.lanc.length} lançamentos guardados neste navegador.</p><div style="display:flex;gap:8px;flex-wrap:wrap"><button type="button" class="btn btn-ghost btn-sm" id="d-csv">${ico('download')}CSV</button><button type="button" class="btn btn-ghost btn-sm" id="d-json">${ico('download')}JSON</button><label class="btn btn-ghost btn-sm" style="cursor:pointer">Importar JSON<input type="file" id="d-imp" accept="application/json" hidden></label></div></div>
      <div class="card2"><h3>Trocar PIN</h3><p>Digite o novo PIN (4 a 8 dígitos).</p><form id="d-pin" style="display:flex;gap:8px"><input id="d-pin-v" type="password" inputmode="numeric" pattern="[0-9]{4,8}" minlength="4" maxlength="8" aria-label="Novo PIN" style="height:42px;border-radius:99px;border:2px solid var(--line);padding:0 14px;flex:1" required><button class="btn btn-ghost btn-sm" type="submit">Salvar</button></form></div>
      <div class="card2 perigo"><h3>Apagar tudo</h3><p>Remove todos os lançamentos deste navegador. Não dá para desfazer.</p><button type="button" class="btn btn-ghost" id="d-apaga">Apagar lançamentos</button></div></div>`;
    $('#d-demo').addEventListener('click', carregaDemo);
    $('#d-csv').addEventListener('click', () => baixa('lancamentos.csv', 'text/csv', 'data;tipo;categoria;descricao;valor\n' + D.lanc.map((l) => [l.data, l.tipo, l.cat, `"${(l.desc || '').replace(/"/g, '""')}"`, l.valor.toFixed(2).replace('.', ',')].join(';')).join('\n')));
    $('#d-json').addEventListener('click', () => baixa('minha-doceria-lancamentos.json', 'application/json', JSON.stringify(D.lanc, null, 1)));
    $('#d-imp').addEventListener('change', async (e) => { try { const arr = JSON.parse(await e.target.files[0].text()); if (!Array.isArray(arr) || arr.some((l) => !l.tipo || !(l.valor > 0) || !l.data)) throw 0; D.lanc = D.lanc.concat(arr.map((l, i) => ({ id: Date.now() + i, tipo: l.tipo, cat: l.cat || 'Outros', desc: l.desc || '', valor: +l.valor, data: l.data }))); salvar(); toast('Importado'); vDados(); } catch (er) { toast('Arquivo inválido'); } });
    $('#d-pin').addEventListener('submit', async (e) => { e.preventDefault(); D.pin = await hash($('#d-pin-v').value.trim()); salvar(); toast('PIN atualizado'); e.target.reset(); });
    const ap = $('#d-apaga'); let armado = false;
    ap.addEventListener('click', () => { if (!armado) { armado = true; ap.textContent = 'Clique de novo para confirmar'; setTimeout(() => { armado = false; ap.textContent = 'Apagar lançamentos'; }, 4000); return; } D.lanc = []; salvar(); toast('Lançamentos apagados'); vDados(); });
  }
  function baixa(nome, tipo, txt) { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob(['﻿' + txt], { type: tipo })); a.download = nome; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000); }

  function carregaDemo() {
    if (D.lanc.length) { toast('Já existem lançamentos. Apague antes para carregar o exemplo.'); return; }
    let seed = 7; const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
    let id = Date.now();
    const add = (tipo, cat, desc, valor, data) => D.lanc.push({ id: id++, tipo, cat, desc, valor: Math.round(valor * 100) / 100, data });
    for (let i = 5; i >= 0; i--) {
      const m = mesDe(-i), rec = 6200 + (5 - i) * 520 + rnd() * 500;
      [['Pedidos pelo site', 0.62], ['Encomendas especiais', 0.28], ['Eventos', 0.10]].forEach(([c, f], k) => add('receita', c, 'Exemplo', rec * f, `${m}-${String(8 + k * 7).padStart(2, '0')}`));
      [['Ingredientes', 0.33, 'Compras do mês'], ['Embalagens', 0.06, 'Caixas e fitas'], ['Gás e energia', 0.03, 'Contas'], ['Mão de obra', 0.17, 'Ajudante'], ['Entrega', 0.05, 'Motoboy'], ['Marketing', 0.04, 'Anúncios'], ['Taxas de pagamento', 0.025, 'Taxas'], ['Aluguel e contas', 0.06, 'Cozinha']]
        .forEach(([c, f, d], k) => add('gasto', c, d, rec * f * (0.94 + rnd() * 0.12), `${m}-${String(3 + k * 3).padStart(2, '0')}`));
    }
    add('investimento', 'Equipamentos', 'Batedeira e forno', 4500, `${mesDe(-5)}-05`); add('investimento', 'Site e marca', 'Minha Doceria', 2500, `${mesDe(-5)}-10`); add('investimento', 'Estoque inicial', 'Ingredientes e embalagens', 1200, `${mesDe(-4)}-02`);
    salvar(); toast('Dados de exemplo carregados (fictícios)'); render();
  }

  /* ---------- navegação ---------- */
  let atual = 'resumo';
  function render() {
    $$('.av').forEach((s) => { s.hidden = s.id !== 'v-' + atual; });
    $$('.an').forEach((b) => b.classList.toggle('on', b.dataset.v === atual));
    ({ resumo: vResumo, lanc: vLanc, sim: vSim, dados: vDados })[atual]();
  }
  $$('.an').forEach((b) => b.addEventListener('click', () => { atual = b.dataset.v; render(); }));
})();
