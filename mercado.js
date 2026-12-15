'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const elemento = (tag, texto) => Object.assign(document.createElement(tag), { textContent: texto ?? '' });
  const preco = new Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' });
  const data = valor => String(valor ?? '').slice(0, 10).split('-').reverse().join('/');
  const porcento = valor => Number.isFinite(valor) ? valor.toLocaleString('pt-BR', { maximumFractionDigits: 2 }) + '%' : '—';
  const horario = valor => valor ? new Date(valor).toLocaleString('pt-BR', { timeZone: 'America/Cuiaba' }) : '';
  const chave = 'hub-mercado-preferencias-v1';
  const cacheCotacoes = 'hub-cotacoes-publicas-v1';
  const portal = 'https://www.noticiasagricolas.com.br/cotacoes/';
  const fontes = [
    ['Soja', 'soja/soja-disponivel-imea', 'saca de 60 kg'],
    ['Milho', 'milho/milho-disponivel-imea', 'saca de 60 kg'],
    ['Boi gordo', 'boi-gordo/boi-a-vista-imea', 'arroba'],
    ['Algodão', 'algodao/algodao-imea', 'arroba'],
  ];
  const cidades = {
    'Cuiabá': [-15.60, -56.10], Sinop: [-11.86, -55.50], Sorriso: [-12.55, -55.72],
    'Rondonópolis': [-16.47, -54.64], 'Lucas do Rio Verde': [-13.06, -55.90],
    'Primavera do Leste': [-15.56, -54.30], 'Campo Verde': [-15.55, -55.16],
  };
  const descricao = codigo => !Number.isFinite(codigo) ? 'Sem informação' : codigo === 0 ? 'Céu limpo' : codigo <= 3 ? 'Nebulosidade variável'
    : codigo <= 48 ? 'Nevoeiro' : codigo >= 95 ? 'Trovoadas' : codigo >= 71 && codigo <= 77 ? 'Neve' : 'Precipitação';
  let preferencias = {};
  let acervo = window.mercadoLocal ?? { cotacoes: [], clima: null };
  let selecionadas = [];
  let consulta;
  const previsoes = new Map();
  try { preferencias = JSON.parse(ContaHub.dados.getItem(chave)) ?? {}; } catch {}

  function salvar() {
    try { ContaHub.dados.setItem(chave, JSON.stringify(preferencias)); } catch {}
  }
  function decimal(valor) {
    if (typeof valor !== 'string' || !/^[+-]?(?:\d{1,3}(?:\.\d{3})+|\d+)(?:,\d+)?$/.test(valor.trim())) return null;
    const n = Number(valor.replaceAll('.', '').replace(',', '.'));
    return Number.isFinite(n) ? n : null;
  }
  async function completarCotacoes() {
    let cache;
    try { cache = JSON.parse(ContaHub.dados.getItem(cacheCotacoes)); } catch {}
    const antigas = Array.isArray(cache?.registros) ? cache.registros : [];
    const registros = new Map();
    const chaveSerie = r => [r.serie, r.praca, r.unidade, r.referencia].join('|');
    for (const r of [...antigas, ...acervo.cotacoes]) registros.set(chaveSerie(r), r);
    const agora = new Date().toISOString();
    if (!acervo.cotacoes.length && Date.now() - Date.parse(cache?.consulta ?? 0) > 30 * 60000) {
      const novos = await Promise.allSettled(fontes.map(async ([produto, rota, unidade]) => {
        const resposta = await fetch(portal + rota + '.json', { signal: AbortSignal.timeout(10000), redirect: 'error' });
        if (!resposta.ok) return [];
        const bruto = await resposta.json();
        const referencia = bruto.data?.slice(0, 10);
        if (bruto.slug !== rota || !/^\d{4}-\d{2}-\d{2}$/.test(referencia)
          || !/imea/i.test(bruto.rodape ?? '')) return [];
        const colunas = Object.entries(bruto.colunas);
        const praca = colunas.find(([, n]) => /^(?:praça|mun[ií]p?[c]?ipio|munípicio)$/i.test(n))?.[0];
        const colunaPreco = colunas.find(([, n]) => unidade === 'arroba' ? /R\$\/@/.test(n) : /R\$\/Sc de 60 kg/i.test(n))?.[0];
        const variacao = colunas.find(([, n]) => /variaç/i.test(n))?.[0];
        if (!praca || !colunaPreco) return [];
        return Object.values(bruto.valores).flatMap(linha => {
          const valor = decimal(linha[colunaPreco]);
          return valor > 0 && linha[praca] ? [{ produto, praca: linha[praca], municipio: linha[praca], regiao: 'MT',
            preco: valor, fonte: 'IMEA via Notícias Agrícolas', serie: rota, moeda: 'BRL', unidade,
            referencia, coletadoEm: agora, variacao: decimal(linha[variacao]), url: portal + rota }] : [];
        });
      }));
      for (const resultado of novos) if (resultado.status === 'fulfilled') for (const r of resultado.value) {
        const k = chaveSerie(r), anterior = registros.get(k);
        if (!anterior || anterior.preco !== r.preco || anterior.variacao !== r.variacao) registros.set(k, r);
      }
      try { ContaHub.dados.setItem(cacheCotacoes, JSON.stringify({ consulta: agora, registros: [...registros.values()].slice(-10000) })); } catch {}
    }
    acervo.cotacoes = [...registros.values()].sort((a, b) => b.referencia.localeCompare(a.referencia));
  }
  function link(url, rotulo) {
    const a = elemento('a', rotulo);
    a.href = url;
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    return a;
  }
  function opcoes(id, valores, vazio, anterior) {
    const campo = $(id);
    campo.replaceChildren(...(vazio ? [new Option(vazio, '')] : []), ...valores.map(v => new Option(v, v)));
    if (valores.includes(anterior)) campo.value = anterior;
  }
  const distintos = (registros, campo) => [...new Set(registros.map(r => r[campo]))].sort((a, b) => a.localeCompare(b, 'pt-BR'));
  function serie(r) { return [r.produto, r.serie, r.fonte, r.unidade, r.moeda].join('|'); }
  function resumoCotacoes() {
    const caixa = $('cotacoes-resumo');
    caixa.replaceChildren();
    const itens = acervo.cotacoes.filter(r => preferencias.todas || (!preferencias.produto || r.produto === preferencias.produto)
      && (!preferencias.praca || r.praca === preferencias.praca) && (!preferencias.fonte || r.fonte === preferencias.fonte));
    if (!itens.length) caixa.append(elemento('p', 'Sem cotações para esta seleção.'));
    const vistos = new Set();
    for (const r of itens) {
      if (vistos.has(r.produto)) continue;
      vistos.add(r.produto);
      const p = elemento('p');
      p.append(elemento('strong', r.produto), document.createTextNode(' · ' + preco.format(r.preco) + '/' + r.unidade),
        elemento('br'), document.createTextNode(r.praca + ' · ' + data(r.referencia) + ' · ' + porcento(r.variacao)));
      caixa.append(p);
      if (vistos.size >= 4) break;
    }
    if (itens.length) caixa.append(link(itens[0].url, 'IMEA via Notícias Agrícolas'));
  }
  function grafico(registros, base, comparacao) {
    const caixa = $('cotacao-grafico');
    caixa.replaceChildren();
    if (!registros.length) return;
    if (new Set(registros.map(r => r.referencia)).size < 2) {
      caixa.append(elemento('p', 'O gráfico estará disponível quando houver duas datas nesta seleção.'));
      return;
    }
    const quadro = elemento('canvas');
    quadro.width = 840; quadro.height = 245;
    quadro.setAttribute('role', 'img');
    quadro.setAttribute('aria-label', 'Histórico de preços por data. Valores disponíveis na tabela abaixo.');
    caixa.append(quadro);
    const ctx = quadro.getContext('2d');
    const valores = registros.map(r => r.preco);
    const menor = Math.min(...valores), maior = Math.max(...valores), escala = maior - menor || 1;
    const datas = registros.map(r => Date.parse(r.referencia));
    const inicio = Math.min(...datas), fim = Math.max(...datas);
    ctx.fillStyle = getComputedStyle(caixa).color;
    ctx.font = '14px sans-serif';
    ctx.fillText(preco.format(maior), 4, 22);
    ctx.fillText(preco.format(menor), 4, 216);
    ctx.fillText(data(new Date(inicio).toISOString()), 84, 239);
    ctx.fillText(data(new Date(fim).toISOString()), 745, 239);
    [base, comparacao].filter(Boolean).forEach((praca, i) => {
      const pontos = registros.filter(r => r.praca === praca).sort((a, b) => a.referencia.localeCompare(b.referencia));
      ctx.fillStyle = ctx.strokeStyle = i ? '#D49A16' : '#389569';
      ctx.lineWidth = 3;
      for (const r of pontos) {
        const x = 85 + 720 * (Date.parse(r.referencia) - inicio) / (fim - inicio);
        const y = 210 - 180 * (r.preco - menor) / escala;
        ctx.beginPath(); ctx.arc(x, y, 4, 0, 2 * Math.PI); ctx.fill();
      }
    });
    caixa.append(elemento('p', 'Verde · ' + base + (comparacao ? ' | Dourado · ' + comparacao : '')));
  }
  function tabela(destino, cabecalhos, linhas) {
    const table = elemento('table');
    const head = elemento('thead'), tr = elemento('tr'), body = elemento('tbody');
    for (const titulo of cabecalhos) tr.append(elemento('th', titulo));
    head.append(tr);
    for (const celulas of linhas) {
      const linha = elemento('tr');
      for (const valor of celulas) {
        const td = elemento('td');
        if (valor instanceof Node) td.append(valor); else td.textContent = valor;
        linha.append(td);
      }
      body.append(linha);
    }
    table.append(head, body);
    destino.replaceChildren(table);
  }
  function renderizarCotacoes() {
    const registros = acervo.cotacoes.filter(r => r.produto === $('cotacao-produto').value
      && (!$('cotacao-fonte').value || r.fonte === $('cotacao-fonte').value));
    const praca = $('cotacao-praca').value;
    const principal = registros.find(r => r.praca === praca);
    const equivalentes = principal ? registros.filter(r => serie(r) === serie(principal)) : [];
    const comparacaoAntes = $('cotacao-comparacao').value;
    opcoes('cotacao-comparacao', distintos(equivalentes, 'praca').filter(p => p !== praca), 'Sem comparação', comparacaoAntes);
    const comparacao = $('cotacao-comparacao').value;
    const dias = Number($('cotacao-periodo').value);
    const corte = Date.now() - dias * 86400000;
    selecionadas = equivalentes.filter(r => (r.praca === praca || r.praca === comparacao) &&
      (!dias || Date.parse(r.referencia + 'T23:59:59-04:00') >= corte));
    $('cotacao-status').textContent = principal
      ? 'Fechamento mais recente · ' + data(principal.referencia) + ' · Coleta em ' + horario(principal.coletadoEm)
        + (selecionadas.length ? '' : ' · Sem registros neste período.')
      : 'Sem cotações disponíveis.';
    $('cotacao-csv').disabled = !selecionadas.length;
    grafico(selecionadas, praca, comparacao);
    tabela($('cotacao-tabela'), ['Referência', 'Praça', 'Preço', 'Unidade', 'Variação', 'Fonte'],
      selecionadas.slice(0, 150).map(r => [data(r.referencia), r.praca, preco.format(r.preco), r.unidade, porcento(r.variacao), link(r.url, r.fonte)]));
  }
  function preencherCotacoes() {
    const produto = $('cotacao-produto').value || preferencias.produto;
    opcoes('cotacao-produto', distintos(acervo.cotacoes, 'produto'), null, produto);
    const registros = acervo.cotacoes.filter(r => r.produto === $('cotacao-produto').value);
    opcoes('cotacao-fonte', distintos(registros, 'fonte'), 'Todas', $('cotacao-fonte').value || preferencias.fonte);
    const filtrados = registros.filter(r => !$('cotacao-fonte').value || r.fonte === $('cotacao-fonte').value);
    opcoes('cotacao-praca', distintos(filtrados, 'praca'), null, $('cotacao-praca').value || preferencias.praca);
    renderizarCotacoes();
  }
  $('cotacao-todas').checked = preferencias.todas ?? !preferencias.produto;
  preferencias.todas = $('cotacao-todas').checked;
  $('cotacao-todas').onchange = () => {
    preferencias.todas = $('cotacao-todas').checked; salvar(); resumoCotacoes();
  };
  if (preferencias.periodo) $('cotacao-periodo').value = preferencias.periodo;
  for (const id of ['cotacao-produto', 'cotacao-fonte', 'cotacao-praca', 'cotacao-periodo', 'cotacao-comparacao']) {
    $(id).addEventListener('change', () => {
      preferencias.produto = $('cotacao-produto').value;
      preferencias.fonte = $('cotacao-fonte').value;
      preferencias.praca = $('cotacao-praca').value;
      if (id === 'cotacao-produto' || id === 'cotacao-fonte') preencherCotacoes(); else renderizarCotacoes();
      preferencias.praca = $('cotacao-praca').value;
      preferencias.periodo = $('cotacao-periodo').value;
      salvar(); resumoCotacoes();
    });
  }
  $('cotacao-csv').addEventListener('click', () => {
    const campos = ['produto', 'praca', 'municipio', 'regiao', 'referencia', 'preco', 'moeda', 'unidade', 'variacao', 'fonte', 'coletadoEm', 'url'];
    const aspas = valor => {
      const prefixo = typeof valor === 'string' && /^\s*[=+@-]/.test(valor) ? "'" : '';
      return '"' + prefixo + String(valor ?? '').replaceAll('"', '""') + '"';
    };
    const csv = [campos.join(';'), ...selecionadas.map(r => campos.map(c => aspas(r[c])).join(';'))].join('\r\n');
    const url = URL.createObjectURL(new Blob(['\uFEFF', csv], { type: 'text/csv;charset=utf-8' }));
    const a = elemento('a'); a.href = url; a.download = 'cotacoes-hub-tributario.csv'; a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  });
  function renderizarClima(previsao) {
    const detalhes = $('clima-detalhes');
    const resumo = $('clima-resumo');
    resumo.hidden = Boolean(preferencias.ocultarClima);
    const valido = previsao?.dias?.time?.length;
    const aviso = valido ? previsao.municipio + ' · Previsão Open-Meteo · Consulta em ' + horario(previsao.coletadoEm)
      : 'Previsão indisponível. Consulte os avisos oficiais do INMET.';
    detalhes.replaceChildren(elemento('p', aviso), link('https://open-meteo.com/', 'Open-Meteo'));
    resumo.replaceChildren(elemento('p', aviso));
    if (!valido) return;
    const atual = previsao.atual;
    if (Number.isFinite(atual?.temperature_2m)) {
      const agora = atual.temperature_2m + ' °C · ' + descricao(atual.weather_code) + ' · estimativa do modelo';
      resumo.append(elemento('p', agora));
      detalhes.append(elemento('p', agora));
    }
    const di = previsao.dias;
    const tabelaClima = elemento('div');
    tabela(tabelaClima, ['Data', 'Condição', 'Mínima', 'Máxima', 'Chance de chuva', 'Precipitação'],
      di.time.map((dia, i) => [data(dia), descricao(di.weather_code?.[i]),
        ...['temperature_2m_min', 'temperature_2m_max'].map(c => Number.isFinite(di[c]?.[i]) ? di[c][i] + ' °C' : '—'),
        porcento(di.precipitation_probability_max?.[i]),
        Number.isFinite(di.precipitation_sum?.[i]) ? di.precipitation_sum[i] + ' mm' : '—']));
    detalhes.append(tabelaClima);
  }
  async function consultarClima(municipio) {
    consulta?.abort();
    consulta = null;
    const cache = previsoes.get(municipio) ?? (municipio === 'Cuiabá' ? acervo.clima : null);
    renderizarClima(cache);
    if (cache && Date.now() - Date.parse(cache.coletadoEm) < 30 * 60000) return;
    const pedido = new AbortController(); consulta = pedido;
    const [latitude, longitude] = cidades[municipio];
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.search = new URLSearchParams({ latitude, longitude, timezone: 'America/Cuiaba', forecast_days: 7,
      current: 'temperature_2m,weather_code', daily: 'temperature_2m_min,temperature_2m_max,precipitation_probability_max,precipitation_sum,weather_code' });
    const limite = setTimeout(() => pedido.abort(), 12000);
    try {
      const resposta = await fetch(url, { signal: pedido.signal });
      if (!resposta.ok) return;
      const dados = await resposta.json();
      if (!dados.daily?.time?.length || consulta !== pedido) return;
      const previsao = { municipio, atual: dados.current, dias: dados.daily, coletadoEm: new Date().toISOString() };
      previsoes.set(municipio, previsao);
      renderizarClima(previsao);
    } catch {
      // A última previsão válida mantém a data original.
    } finally { clearTimeout(limite); }
  }
  opcoes('clima-municipio', Object.keys(cidades), null, preferencias.municipio ?? 'Cuiabá');
  const acompanhados = new Set((Array.isArray(preferencias.cidades) ? preferencias.cidades : [])
    .filter(c => Object.hasOwn(cidades, c)));
  const cidade = $('clima-municipio');
  preferencias.principal = Object.hasOwn(cidades, preferencias.principal) ? preferencias.principal : cidade.value;
  function favoritos() {
    const lista = $('clima-favoritos');
    lista.replaceChildren();
    for (const nome of new Set([preferencias.principal, ...acompanhados])) {
      const b = elemento('button', nome + (nome === preferencias.principal ? ' · principal' : ''));
      b.type = 'button';
      b.onclick = () => { cidade.value = nome; cidade.form.requestSubmit(); };
      lista.append(b);
    }
    $('clima-seguir').disabled = cidade.value === preferencias.principal;
    $('clima-seguir').textContent = acompanhados.has(cidade.value) ? 'Deixar de acompanhar' : 'Acompanhar município';
    $('clima-principal').disabled = cidade.value === preferencias.principal;
  }
  cidade.onchange = favoritos;
  $('clima-seguir').onclick = () => {
    if (acompanhados.has(cidade.value)) acompanhados.delete(cidade.value); else acompanhados.add(cidade.value);
    preferencias.cidades = [...acompanhados]; salvar(); favoritos();
  };
  $('clima-principal').onclick = () => {
    acompanhados.add(preferencias.principal);
    preferencias.cidades = [...acompanhados];
    preferencias.principal = cidade.value;
    cidade.form.requestSubmit();
  };
  favoritos();
  $('clima-ocultar').checked = Boolean(preferencias.ocultarClima);
  $('clima-ocultar').addEventListener('change', () => {
    preferencias.ocultarClima = $('clima-ocultar').checked;
    salvar(); $('clima-resumo').hidden = preferencias.ocultarClima;
  });
  $('clima-form').addEventListener('submit', evento => {
    evento.preventDefault();
    preferencias.municipio = $('clima-municipio').value;
    salvar(); favoritos(); consultarClima(preferencias.municipio);
  });
  let carregamento;
  function navegarMercado() {
    if (!['#agro', '#cotacoes', '#clima'].includes(location.hash)) return;
    if (!carregamento) carregamento = (location.protocol === 'file:' ? Promise.resolve()
      : fetch('./data/mercado.json').then(r => r.ok ? r.json() : null)
        .then(dados => { if (Array.isArray(dados?.cotacoes)) acervo = dados; }).catch(() => {})).then(completarCotacoes);
    carregamento.then(() => {
      resumoCotacoes(); preencherCotacoes();
      if (location.hash === '#agro') cidade.value = preferencias.principal;
      favoritos();
      if (location.hash === '#agro' || location.hash === '#clima') consultarClima(cidade.value);
    });
  }
  window.addEventListener('hashchange', navegarMercado);
  navegarMercado();
})();
