'use strict';

const buscar = seletor => document.querySelector(seletor);
const etapas = [
  ['ideias', 'Ideias'], ['a-fazer', 'A fazer'], ['fazendo', 'Fazendo'],
  ['aguardando', 'Aguardando'], ['concluido', 'Concluído']
];
const chaveTarefas = 'hub-tarefas-v1';
const chaveCores = 'hub-cores-colunas-v1';
const coresPadrao = { ideias: '#327ce0', 'a-fazer': '#c78a0b', fazendo: '#e66b22', aguardando: '#8a54cf', concluido: '#278a56' };
const coresDisponiveis = { Azul: '#327ce0', Âmbar: '#c78a0b', Laranja: '#e66b22', Roxo: '#8a54cf', Verde: '#278a56', Rosa: '#c54e83', Turquesa: '#13848a' };
let coresColunas = {};
const editor = buscar('#editor');
const formulario = buscar('#form-tarefa');
const criacao = buscar('#criacao-rapida');
const campoRapido = criacao.elements.titulo;
const lote = buscar('#lote');
const formularioLote = buscar('#form-lote');
const quadro = buscar('#quadro');
const campoBusca = buscar('#buscar-tarefas');
const fmtHora = new Intl.DateTimeFormat('pt-BR', { timeStyle: 'medium' });
const fmtData = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'medium' });
let tarefas = [];
let filtro = 'todos';
let hoje = '';
let emEdicao = null;
let arrastada = null;

function elemento(tag, texto, classe) {
  const item = document.createElement(tag);
  if (texto != null) item.textContent = texto;
  if (classe) item.className = classe;
  return item;
}

function avisar(texto) {
  const aviso = buscar('#erro');
  aviso.textContent = texto;
  aviso.hidden = !texto;
}

function anunciar(texto) {
  buscar('#mensagem').textContent = texto;
}

function normalizar(texto) {
  return texto.normalize('NFD').replace(/\p{Diacritic}/gu, '').toLocaleLowerCase('pt-BR').trim();
}

function dataLocal(data) {
  return [data.getFullYear(), data.getMonth() + 1, data.getDate()]
    .map(parte => String(parte).padStart(2, '0')).join('-');
}

function dataBR(data) {
  return data.split('-').reverse().join('/');
}

function lerTarefas(dados) {
  const lista = Array.isArray(dados) ? dados : dados?.tarefas;
  if (!Array.isArray(lista)) throw new Error('Lista de tarefas ausente.');
  return lista.map(tarefa => {
    if (typeof tarefa?.texto !== 'string' || !tarefa.texto.trim()) throw new Error('Título inválido.');
    return {
      texto: tarefa.texto,
      descricao: typeof tarefa.descricao === 'string' ? tarefa.descricao : '',
      categoria: typeof tarefa.categoria === 'string' ? tarefa.categoria : '',
      vencimento: /^\d{4}-\d{2}-\d{2}$/.test(tarefa.vencimento) ? tarefa.vencimento : '',
      etapa: etapas.some(([id]) => id === tarefa.etapa)
        ? tarefa.etapa : (tarefa.concluida ? 'concluido' : 'a-fazer'),
      urgente: tarefa.urgente === true
    };
  });
}

try {
  const salvas = localStorage.getItem(chaveTarefas) ?? localStorage.getItem('meu-dia-tarefas-v1');
  if (salvas !== null) tarefas = lerTarefas(JSON.parse(salvas));
} catch {
  avisar('Não foi possível carregar as tarefas salvas.');
}

function lerCores(dados) {
  return Object.fromEntries(etapas.map(([id]) => [id, dados?.[id]])
    .filter(([, cor]) => typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor)));
}

try { coresColunas = lerCores(JSON.parse(localStorage.getItem(chaveCores))); } catch {}

function salvar(proximas, cores = null) {
  try {
    if (cores) localStorage.setItem(chaveCores, JSON.stringify(cores));
    localStorage.setItem(chaveTarefas, JSON.stringify(proximas));
  } catch {
    if (cores) {
      try { localStorage.setItem(chaveCores, JSON.stringify(coresColunas)); } catch {}
    }
    avisar('O navegador não conseguiu salvar as tarefas. Verifique o armazenamento e tente novamente.');
    return false;
  }
  tarefas = proximas;
  if (cores) coresColunas = cores;
  avisar('');
  return true;
}

function prazo(tarefa) {
  if (!tarefa.vencimento || tarefa.etapa === 'concluido') return '';
  if (tarefa.vencimento < hoje) return 'atrasado';
  return tarefa.vencimento === hoje ? 'hoje' : '';
}

function prioridade(tarefa) {
  const situacao = prazo(tarefa);
  if (tarefa.urgente) return situacao === 'atrasado' ? 0 : situacao === 'hoje' ? 1 : 2;
  return situacao === 'atrasado' ? 3 : situacao === 'hoje' ? 4 : tarefa.vencimento ? 5 : 6;
}

function compararTarefas(a, b) {
  if (a.etapa === 'concluido') return 0;
  return prioridade(a) - prioridade(b)
    || (a.vencimento || '9999-99-99').localeCompare(b.vencimento || '9999-99-99');
}

function atualizarRelogio() {
  const agora = new Date();
  const hora = buscar('#hora');
  hora.textContent = fmtHora.format(agora);
  hora.dateTime = hora.textContent;
  const dia = dataLocal(agora);
  if (dia === hoje) return;
  hoje = dia;
  buscar('#data-atual').textContent = fmtData.format(agora);
  renderizarQuadro();
  if (dadosRadar) renderizarNoticias();
}

function atualizarTema() {
  const claro = document.documentElement.dataset.tema === 'claro';
  buscar('#tema').textContent = claro ? '☾ Modo Escuro' : '☀ Modo Claro';
}

buscar('#tema').addEventListener('click', () => {
  const tema = document.documentElement.dataset.tema === 'claro' ? 'escuro' : 'claro';
  document.documentElement.dataset.tema = tema;
  atualizarTema();
  try {
    localStorage.setItem('hub-tema', tema);
  } catch {
    avisar('O navegador não conseguiu salvar a escolha do tema.');
  }
});
atualizarTema();

function abrirEditor(tarefa) {
  emEdicao = tarefa;
  formulario.reset();
  buscar('#titulo-editor').textContent = 'Editar tarefa';
  const campos = formulario.elements;
  campos.titulo.value = tarefa?.texto ?? '';
  campos.descricao.value = tarefa?.descricao ?? '';
  campos.vencimento.value = tarefa?.vencimento ?? '';
  campos.etapa.value = tarefa?.etapa ?? 'a-fazer';
  campos.categoria.value = tarefa?.categoria ?? '';
  campos.urgente.checked = tarefa?.urgente ?? false;
  editor.showModal();
  campos.titulo.focus();
}

for (const [id, nome] of etapas) {
  buscar('#etapa-tarefa').add(new Option(nome, id));
  buscar('#etapa-rapida').add(new Option(nome, id, id === 'a-fazer'));
}
buscar('#cancelar').addEventListener('click', () => editor.close());
editor.addEventListener('close', () => { emEdicao = null; });
formulario.elements.titulo.addEventListener('input', evento => evento.target.setCustomValidity(''));

formulario.addEventListener('submit', evento => {
  evento.preventDefault();
  const campos = formulario.elements;
  const texto = campos.titulo.value.trim();
  if (!texto) {
    campos.titulo.setCustomValidity('Digite um título para a tarefa.');
    campos.titulo.reportValidity();
    return;
  }
  const tarefa = {
    texto, descricao: campos.descricao.value.trim(), vencimento: campos.vencimento.value,
    etapa: campos.etapa.value, categoria: campos.categoria.value.trim(),
    urgente: campos.urgente.checked
  };
  const proximas = emEdicao ? tarefas.map(item => item === emEdicao ? tarefa : item) : [...tarefas, tarefa];
  if (!salvar(proximas)) {
    // O diálogo modal impede a leitura do aviso que fica atrás dele.
    alert(buscar('#erro').textContent);
    return;
  }
  editor.close();
  renderizarQuadro(tarefa);
  anunciar('Tarefa salva.');
});

function excluirTarefa(tarefa) {
  if (!confirm('Apagar "' + tarefa.texto + '"?')) return;
  if (!salvar(tarefas.filter(item => item !== tarefa))) {
    if (editor.open) alert(buscar('#erro').textContent);
    return;
  }
  if (editor.open) editor.close();
  renderizarQuadro();
  campoRapido.focus();
  anunciar('Tarefa apagada.');
}

buscar('#excluir').addEventListener('click', () => {
  if (emEdicao) excluirTarefa(emEdicao);
});

editor.addEventListener('close', () => formulario.elements.titulo.setCustomValidity(''));

function criarTarefa(texto, vencimento, urgente, descricao = '') {
  return {
    texto, vencimento, urgente, etapa: criacao.elements.etapa.value,
    descricao, categoria: ''
  };
}

function adicionarTarefas(novas) {
  if (!salvar([...tarefas, ...novas])) return false;
  campoBusca.value = '';
  filtro = 'todos';
  filtros.forEach(botao => botao.setAttribute('aria-pressed', botao.dataset.filtro === filtro));
  renderizarQuadro();
  const coluna = quadro.querySelector('[data-etapa="' + novas[0].etapa + '"]');
  quadro.scrollLeft = coluna.offsetLeft - quadro.firstElementChild.offsetLeft;
  anunciar(novas.length === 1 ? 'Tarefa adicionada.' : novas.length + ' tarefas adicionadas.');
  return true;
}

campoRapido.addEventListener('input', () => campoRapido.setCustomValidity(''));
criacao.addEventListener('submit', evento => {
  evento.preventDefault();
  const texto = campoRapido.value.trim();
  if (!texto) {
    campoRapido.setCustomValidity('Digite um título para a tarefa.');
    campoRapido.reportValidity();
    return;
  }
  const { vencimento, urgente, descricao } = criacao.elements;
  if (adicionarTarefas([criarTarefa(texto, vencimento.value, urgente.checked, descricao.value.trim())])) {
    campoRapido.value = '';
    descricao.value = '';
    vencimento.value = '';
    urgente.checked = false;
    campoRapido.focus();
  }
});

function detectarData(texto, agora) {
  for (const [, iso, dia, mes, ano] of texto.matchAll(/\b(\d{4}-\d{2}-\d{2})\b|\b(\d{1,2})\/(\d{1,2})(?:\/(\d{4}|\d{2}))?(?![\d/])/g)) {
    const anoCompleto = ano?.length === 2 ? '20' + ano : (ano ?? agora.getFullYear());
    const candidata = iso ?? [anoCompleto, mes.padStart(2, '0'), dia.padStart(2, '0')].join('-');
    const validacao = new Date(candidata + 'T00:00:00Z');
    if (!Number.isNaN(validacao.getTime()) && validacao.toISOString().slice(0, 10) === candidata) return candidata;
  }
  const relativa = normalizar(texto).match(/\b(hoje|amanha)\b/)?.[1];
  if (!relativa) return '';
  const dia = new Date(agora);
  if (relativa === 'amanha') dia.setDate(dia.getDate() + 1);
  return dataLocal(dia);
}

const campoLote = formularioLote.elements.linhas;
buscar('#colar-lote').addEventListener('click', () => {
  lote.showModal();
  campoLote.focus();
});
buscar('#cancelar-lote').addEventListener('click', () => lote.close());
campoLote.addEventListener('input', () => campoLote.setCustomValidity(''));
formularioLote.addEventListener('submit', evento => {
  evento.preventDefault();
  const linhas = campoLote.value.split(/\r?\n/).map(linha => linha.trim()).filter(Boolean);
  const agora = new Date();
  const novas = linhas.map(linha => {
    const texto = linha.replace(/^(?:[-*•]|\d+[.)])\s+/, '').trim();
    return criarTarefa(
      texto, detectarData(texto, agora) || criacao.elements.vencimento.value,
      /\burgente\b/i.test(texto)
    );
  }).filter(tarefa => tarefa.texto);
  if (!novas.length) {
    campoLote.setCustomValidity('Cole pelo menos uma tarefa.');
    campoLote.reportValidity();
    return;
  }
  if (novas.some(tarefa => tarefa.texto.length > campoRapido.maxLength)) {
    campoLote.setCustomValidity('Cada linha pode conter até 200 caracteres.');
    campoLote.reportValidity();
    return;
  }
  if (!adicionarTarefas(novas)) {
    alert(buscar('#erro').textContent);
    return;
  }
  formularioLote.reset();
  lote.close();
  campoRapido.focus();
});

function mover(tarefa, indice, focar = false) {
  const etapa = etapas[indice];
  if (!etapa || tarefa.etapa === etapa[0]) return;
  const movida = { ...tarefa, etapa: etapa[0] };
  if (!salvar(tarefas.map(item => item === tarefa ? movida : item))) return;
  renderizarQuadro(focar ? movida : null);
  anunciar(tarefa.texto + ' — ' + etapa[1]);
}

function limparArraste() {
  arrastada = null;
  quadro.querySelectorAll('.destino, .arrastando').forEach(item => item.classList.remove('destino', 'arrastando'));
}

function montarCartao(tarefa, indice) {
  const cartao = elemento('article', null, tarefa.urgente ? 'cartao urgente' : 'cartao');
  cartao.draggable = true;
  const titulo = elemento('button', tarefa.texto, 'editar');
  titulo.type = 'button';
  titulo.setAttribute('aria-label', 'Editar ' + tarefa.texto);
  const cabecalho = elemento('h3');
  cabecalho.append(titulo);
  if (tarefa.urgente) {
    const bandeira = elemento('span', '⚑', 'bandeira');
    bandeira.title = 'Tarefa urgente';
    bandeira.setAttribute('aria-hidden', 'true');
    titulo.setAttribute('aria-label', 'Editar ' + tarefa.texto + ', tarefa urgente');
    cabecalho.append(bandeira);
  }
  cartao.append(cabecalho);
  if (tarefa.descricao) cartao.append(elemento('p', tarefa.descricao, 'anotacao'));
  if (tarefa.vencimento) {
    const data = elemento('time', dataBR(tarefa.vencimento), 'metadados');
    data.dateTime = tarefa.vencimento;
    const linha = elemento('p');
    linha.append(data);
    cartao.append(linha);
  }
  const selos = elemento('div', null, 'selos');
  if (tarefa.categoria) selos.append(elemento('span', tarefa.categoria, 'selo'));
  const situacao = prazo(tarefa);
  if (situacao) selos.append(elemento('span', situacao === 'hoje' ? 'Vence hoje' : 'Prazo vencido', 'selo ' + situacao));
  if (selos.children.length) cartao.append(selos);
  const setas = elemento('div', null, 'setas');
  for (const [deslocamento, simbolo] of [[-1, '←'], [1, '→']]) {
    const destino = etapas[indice + deslocamento];
    const botao = elemento('button', simbolo);
    botao.type = 'button';
    botao.disabled = !destino;
    botao.title = destino ? 'Mover para ' + destino[1] : 'Sem coluna nessa direção';
    botao.setAttribute('aria-label', botao.title + ' — ' + tarefa.texto);
    botao.addEventListener('click', () => mover(tarefa, indice + deslocamento, true));
    setas.append(botao);
  }
  const lixeira = elemento('button', null, 'lixeira');
  lixeira.type = 'button';
  lixeira.title = 'Apagar tarefa';
  lixeira.setAttribute('aria-label', 'Apagar ' + tarefa.texto);
  lixeira.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16M9 7V4h6v3M6 7l1 13h10l1-13M10 10v7m4-7v7"/></svg>';
  lixeira.addEventListener('click', () => excluirTarefa(tarefa));
  setas.append(lixeira);
  cartao.append(setas);
  cartao.addEventListener('click', evento => {
    if (!evento.target.closest('.setas')) abrirEditor(tarefa);
  });
  cartao.addEventListener('dragstart', evento => {
    arrastada = tarefa;
    cartao.classList.add('arrastando');
    evento.dataTransfer.effectAllowed = 'move';
    evento.dataTransfer.setData('text/plain', tarefa.texto);
  });
  cartao.addEventListener('dragend', limparArraste);
  return cartao;
}

const dialogoCores = buscar('#cores-coluna');
const corPersonalizada = buscar('#cor-personalizada');
let colunaEmEdicao;

function gravarCor(cor) {
  const cores = { ...coresColunas, [colunaEmEdicao]: cor };
  if (!cor) delete cores[colunaEmEdicao];
  try {
    localStorage.setItem(chaveCores, JSON.stringify(cores));
  } catch {
    alert('O navegador não conseguiu salvar a cor.');
    return;
  }
  coresColunas = cores;
  dialogoCores.close();
  renderizarQuadro();
  quadro.querySelector('[data-etapa="' + colunaEmEdicao + '"]')?.querySelector('.amostra-cor').focus();
}

for (const [nome, cor] of Object.entries(coresDisponiveis)) {
  const botao = elemento('button', null, 'amostra-cor');
  botao.type = 'button';
  botao.title = nome;
  botao.setAttribute('aria-label', nome);
  botao.style.setProperty('--amostra', cor);
  botao.addEventListener('click', () => gravarCor(cor));
  buscar('#paleta-coluna').append(botao);
}
buscar('#aplicar-cor').addEventListener('click', () => gravarCor(corPersonalizada.value));
buscar('#restaurar-cor').addEventListener('click', () => gravarCor(null));

function renderizarQuadro(foco = null) {
  const busca = normalizar(campoBusca.value);
  const visiveis = tarefas.filter(tarefa =>
    normalizar([tarefa.texto, tarefa.descricao, tarefa.categoria].join(' ')).includes(busca)
    && (filtro === 'todos' || (filtro === 'urgente' ? tarefa.urgente : prazo(tarefa)))
  );
  const deslocamento = quadro.scrollLeft;
  let botaoFoco;
  quadro.replaceChildren();
  for (const [indice, [id, nome]] of etapas.entries()) {
    const coluna = elemento('section', null, 'coluna');
    coluna.dataset.etapa = id;
    const itens = visiveis.filter(tarefa => tarefa.etapa === id).sort(compararTarefas);
    coluna.style.setProperty('--cor-coluna', coresColunas[id] ?? coresPadrao[id]);
    const titulo = elemento('h2', nome);
    titulo.id = 'coluna-' + id;
    titulo.append(elemento('span', itens.length, 'contador'));
    const cabecalho = elemento('div', null, 'cabecalho-coluna');
    const amostra = elemento('button', null, 'amostra-cor');
    amostra.type = 'button';
    amostra.title = 'Personalizar cor de ' + nome;
    amostra.setAttribute('aria-label', amostra.title);
    amostra.addEventListener('click', () => {
      colunaEmEdicao = id;
      buscar('#titulo-cores').textContent = 'Cor da coluna ' + nome;
      corPersonalizada.value = coresColunas[id] ?? coresPadrao[id];
      dialogoCores.showModal();
    });
    cabecalho.append(titulo, amostra);
    coluna.setAttribute('aria-labelledby', titulo.id);
    const lista = elemento('div', null, 'tarefas');
    for (const tarefa of itens) {
      const cartao = montarCartao(tarefa, indice);
      lista.append(cartao);
      if (tarefa === foco) botaoFoco = cartao.querySelector('.editar');
    }
    if (!itens.length) lista.append(elemento('p', 'Sem cartões', 'vazio'));
    coluna.append(cabecalho, lista);
    coluna.addEventListener('dragover', evento => {
      if (!arrastada || arrastada.etapa === id) return;
      evento.preventDefault();
      evento.dataTransfer.dropEffect = 'move';
      coluna.classList.add('destino');
    });
    coluna.addEventListener('dragleave', evento => {
      if (!coluna.contains(evento.relatedTarget)) coluna.classList.remove('destino');
    });
    coluna.addEventListener('drop', evento => {
      evento.preventDefault();
      if (arrastada) mover(arrastada, indice);
      limparArraste();
    });
    quadro.append(coluna);
  }
  quadro.scrollLeft = deslocamento;
  if (foco) (botaoFoco ?? campoBusca).focus();
}

campoBusca.addEventListener('input', () => renderizarQuadro());
const filtros = [...buscar('#filtros').querySelectorAll('button')];
for (const botao of filtros) botao.addEventListener('click', () => {
  filtro = botao.dataset.filtro;
  filtros.forEach(item => item.setAttribute('aria-pressed', item === botao));
  renderizarQuadro();
});

const menuBackup = buscar('.menu-backup');
buscar('#exportar').addEventListener('click', () => {
  menuBackup.open = false;
  const arquivo = new Blob([JSON.stringify({ tarefas, coresColunas }, null, 2)], { type: 'application/json' });
  const url = URL.createObjectURL(arquivo);
  const link = elemento('a');
  link.href = url;
  link.download = 'kanban-' + hoje + '.json';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});

const entradaBackup = buscar('#backup');
buscar('#importar').addEventListener('click', () => {
  menuBackup.open = false;
  entradaBackup.click();
});
entradaBackup.addEventListener('change', async () => {
  const arquivo = entradaBackup.files[0];
  entradaBackup.value = '';
  if (!arquivo) return;
  try {
    const dados = JSON.parse(await arquivo.text());
    const importadas = lerTarefas(dados);
    const cores = dados.coresColunas ? lerCores(dados.coresColunas) : null;
    if (salvar([...tarefas, ...importadas], cores)) {
      renderizarQuadro();
      anunciar(importadas.length + ' tarefa(s) importada(s).');
    }
  } catch {
    avisar('Não foi possível importar. Selecione um backup JSON válido do Kanban.');
  }
});

let dadosRadar;
let pedidoRadar;
const seletorDia = buscar('#dia-noticias');
const buscaNoticias = buscar('#buscar-noticias');
const periodoNoticias = buscar('#periodo-noticias');
const maisNoticias = buscar('#mais-noticias');
const tamanhoPagina = 12;
let limiteNoticias = tamanhoPagina;
let indiceNoticias = [];
const tiposNorma = [
  'Constituição Federal', 'Código Tributário Nacional', 'Emenda Constitucional', 'Lei Complementar', 'Medida Provisória',
  'Lei Ordinária', 'Decreto', 'Ato Conjunto', 'Ato Técnico Conjunto', 'Resolução', 'Portaria',
  'Instrução Normativa', 'Convênio ICMS', 'Ajuste SINIEF', 'Protocolo ICMS', 'Ato COTEPE',
  'Nota Técnica', 'Informe Técnico', 'Cartilhas e Manuais', 'Orientações Oficiais',
  'Ato Declaratório', 'Ato Declaratório Executivo', 'Retificação', 'Republicação', 'Projetos de Lei'
];
const tiposEstaduais = [
  'Constituição Estadual', 'Emenda Constitucional', 'Lei Complementar', 'Lei Ordinária', 'Decreto',
  'Regimento Interno', 'Resolução', 'Portaria', 'Instrução Normativa', 'Nota Técnica',
  'Informe Técnico', 'Cartilhas e Manuais', 'Orientações Oficiais', 'Projetos de Lei'
];
const selecoesNormas = { nacional: new Set(), mt: new Set() };
let ambitoNormas = 'nacional';

function linkExterno(url, texto, classe) {
  const destino = new URL(url);
  if (!['https:', 'http:'].includes(destino.protocol)) throw new Error('Link inválido.');
  const link = elemento('a', texto, classe);
  link.href = destino.href;
  link.target = '_blank';
  link.rel = 'noopener noreferrer';
  return link;
}

function capaPadrao(noticia) {
  const fonte = normalizar(noticia.fonte);
  const cores = {
    'receita federal': ['#103d37', '#358a71', '#b7e1b7'],
    'ministerio da fazenda': ['#172e41', '#376a83', '#b7dfdf'],
    'agencia senado': ['#26294d', '#5c65a0', '#d4d9ff'],
    'portal contabeis': ['#103548', '#247081', '#b8eff0'],
    jota: ['#32284b', '#79599a', '#e2c7f1'],
    conjur: ['#44321d', '#91673b', '#ffe0a8'],
    'valor economico': ['#234032', '#537c52', '#e3edb6']
  };
  const [escura, media, clara] = cores[fonte] ?? ['#1b3c32', '#4b7d61', '#d0e9b9'];
  const norma = /\b(?:decreto|portaria|instrucao normativa|ato conjunto|resolucao|lei)\b/
    .test(normalizar(noticia.titulo));
  const desenho = norma
    ? '<rect x="333" y="66" width="137" height="170" rx="12"/><path d="M360 113h83m-83 30h83m-83 30h64m-64 30h50"/>'
    : '<path d="M283 122l117-63 117 63H283zm18 113h198m-210 14h222M324 142v73m50-73v73m52-73v73m50-73v73"/>';
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 800 360">'
    + '<defs><linearGradient id="f" x2="100%" y2="100%"><stop stop-color="' + escura
    + '"/><stop offset="1" stop-color="' + media + '"/></linearGradient></defs>'
    + '<path fill="url(#f)" d="M0 0h800v360H0z"/><g fill="none" stroke="' + clara + '">'
    + '<g opacity=".32" stroke-width="2"><circle cx="400" cy="153" r="135"/><circle cx="400" cy="153" r="164"/>'
    + '<path d="M0 290Q160 195 305 292T800 236M0 310Q145 228 280 310T800 260"/></g>'
    + '<g stroke-width="7" stroke-linecap="round" stroke-linejoin="round">' + desenho + '</g></g>'
    + '<text x="400" y="320" fill="' + clara + '" text-anchor="middle" font-family="system-ui,sans-serif" '
    + 'font-size="18" letter-spacing="5">' + (norma ? 'ATOS NORMATIVOS' : 'REFORMA TRIBUTÁRIA') + '</text></svg>';
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
}

function capaNoticia(noticia, carregarDepois) {
  const imagem = elemento('img', null, 'capa-noticia');
  imagem.alt = '';
  imagem.decoding = 'async';
  if (carregarDepois) imagem.loading = 'lazy';
  let foto;
  try {
    const url = new URL(noticia.imagem);
    if (url.protocol === 'https:' || url.protocol === 'http:') foto = url.href;
  } catch {
    // Registros antigos podem não ter uma URL de imagem.
  }
  if (foto) imagem.addEventListener('error', () => { imagem.src = capaPadrao(noticia); }, { once: true });
  imagem.src = foto ?? capaPadrao(noticia);
  return imagem;
}

function renderizarNoticias() {
  const lista = buscar('#lista-noticias');
  lista.replaceChildren();
  const termos = normalizar(buscaNoticias.value).split(/\s+/).filter(Boolean);
  const periodo = Number(periodoNoticias.value);
  const agora = new Date();
  const atual = dataLocal(agora);
  agora.setDate(agora.getDate() - Math.max(0, periodo - 1));
  const inicio = dataLocal(agora);
  const artigos = indiceNoticias.filter(({ noticia, pesquisa }) =>
    (!seletorDia.value || noticia.data === seletorDia.value)
    && (!periodo || (noticia.data >= inicio && noticia.data <= atual))
    && termos.every(termo => pesquisa.includes(termo))
  );
  const destaque = !termos.length && !periodo && !seletorDia.value;
  buscar('#total-noticias').textContent = artigos.length === 1 ? '1 notícia encontrada' : artigos.length + ' notícias encontradas';
  maisNoticias.hidden = artigos.length <= limiteNoticias;
  for (const [indice, { noticia }] of artigos.slice(0, limiteNoticias).entries()) {
    const link = linkExterno(noticia.url, null, indice === 0 && destaque ? 'noticia destaque' : 'noticia');
    const metadados = elemento('div', null, 'origem-noticia');
    const data = elemento('time', dataBR(noticia.data), 'metadados');
    data.dateTime = noticia.data;
    metadados.append(elemento('span', noticia.fonte, 'selo'), data);
    const corpo = elemento('div', null, 'corpo-noticia');
    corpo.append(
      metadados,
      elemento('h2', noticia.titulo), elemento('p', noticia.resumo)
    );
    link.append(capaNoticia(noticia, indice > 0), corpo);
    lista.append(link);
  }
  if (!artigos.length) lista.append(elemento('p', 'Nenhuma notícia corresponde à pesquisa e aos filtros.', 'vazio'));
}

function especieNorma(norma) {
  if (norma.casa) return 'projetos de lei';
  if (norma.id?.includes(':ato-tecnico:')) return 'ato tecnico conjunto';
  const tipo = normalizar(norma.tipo);
  return tipo === 'lei' ? 'lei ordinaria' : tipo;
}

function ambitoNorma(norma) {
  return norma.ambito ?? (/^mt:/.test(norma.id) || ['SEFAZ-MT', 'ALMT', 'IOMAT', 'SEDEC-MT'].includes(norma.fonte) ? 'mt' : 'nacional');
}

const nomesRelacao = {
  altera: ['Altera', 'Alterada por'],
  regulamenta: ['Regulamenta', 'Regulamentada por'],
  revoga: ['Revoga', 'Revogada por'],
  retifica: ['Retifica', 'Retificada por'],
  complementa: ['Complementa', 'Complementada por'],
  aprova: ['Aprova documentação técnica', 'Aprovada por'],
  sucede: ['Versão posterior de', 'Possui versão posterior'],
  remete: ['Faz referência a', 'Referenciada por'],
  noticia: ['Notícia oficial relacionada', 'Documento relacionado']
};

function indiceRelacoesNormas(documentos) {
  const registros = new Map(documentos.map(norma => [norma.id, norma]));
  const indice = new Map();
  function adicionar(origem, alvo, relacao, inversa) {
    const lista = indice.get(origem.id) ?? [];
    lista.push({ alvo, descricao: relacao.descricao, rotulo: nomesRelacao[relacao.tipo][Number(inversa)],
      alteracao: inversa && ['altera', 'revoga', 'retifica'].includes(relacao.tipo) });
    indice.set(origem.id, lista);
  }
  for (const norma of documentos) {
    for (const relacao of norma.relacoes ?? []) {
      if (!Object.hasOwn(nomesRelacao, relacao.tipo)) continue;
      const destino = registros.get(relacao.destino);
      if (destino) {
        adicionar(norma, destino, relacao, false);
        adicionar(destino, norma, relacao, true);
      } else if (relacao.url && relacao.numero) {
        adicionar(norma, relacao, relacao, false);
      }
    }
  }
  return indice;
}

function detalhesRelacoes(relacoes, titulo) {
  const detalhes = elemento('details', null, 'versoes-norma');
  const itens = elemento('ul');
  for (const { alvo, descricao, rotulo } of relacoes) {
    const item = elemento('li');
    item.append(alvo.url ? linkExterno(alvo.url, alvo.numero) : elemento('span', alvo.numero));
    item.append(elemento('p', [rotulo, alvo.data && dataBR(alvo.data), descricao].filter(Boolean).join(' · '), 'metadados'));
    itens.append(item);
  }
  detalhes.append(elemento('summary', titulo + ' (' + relacoes.length + ')'), itens);
  return detalhes;
}

function cartaoNorma(norma, titulo, relacoes) {
    const projeto = Boolean(norma.casa);
    const cartao = elemento('article', null, projeto ? 'norma projeto' : 'norma');
    cartao.append(
      elemento('div', norma.tipo + ' · ' + dataBR(norma.data), 'metadados'),
      elemento(titulo, norma.numero), elemento('p', norma.assunto)
    );
    if (projeto) {
      cartao.append(elemento('p', norma.casa + ' · Apresentação em ' + dataBR(norma.data), 'metadados'));
      cartao.append(elemento('p', norma.situacao + ' · Última movimentação em ' + dataBR(norma.movimentacao), 'metadados'));
    } else if (norma.situacao) {
      cartao.append(elemento('p', norma.situacao, 'metadados'));
    }
    if (norma.efeitos) cartao.append(elemento('p', norma.efeitos, 'metadados'));
    if (norma.url) cartao.append(linkExterno(norma.url, projeto ? 'Acompanhar proposição' : 'Fonte oficial · ' + norma.fonte));
    if (projeto && norma.normaGerada) cartao.append(linkExterno(norma.normaGerada, ' · Norma resultante'));
    for (const texto of norma.textosOficiais ?? []) cartao.append(linkExterno(texto.url, texto.rotulo));
    if (norma.dou?.length) {
      const detalhes = elemento('details', null, 'versoes-norma');
      const itens = elemento('ul');
      for (const publicacao of norma.dou) {
        const item = elemento('li');
        const rotulo = [publicacao.natureza, dataBR(publicacao.data), publicacao.secao,
          publicacao.edicao && 'edição ' + publicacao.edicao,
          publicacao.pagina && 'página ' + publicacao.pagina].filter(Boolean).join(' · ');
        item.append(publicacao.url ? linkExterno(publicacao.url, rotulo) : elemento('span', rotulo, 'metadados'));
        itens.append(item);
      }
      detalhes.append(elemento('summary', 'Publicações no Diário Oficial (' + norma.dou.length + ')'), itens);
      cartao.append(detalhes);
    }
    if (norma.versoes?.length) {
      const historico = elemento('details', null, 'versoes-norma');
      const versoes = elemento('ul');
      for (const versao of norma.versoes) {
        const item = elemento('li');
        item.append(linkExterno(versao.url, versao.rotulo + (versao.atual ? ' · versão atual' : '')));
        versoes.append(item);
      }
      historico.append(elemento('summary', 'Histórico de versões'), versoes);
      cartao.append(historico);
    }
    const alteracoes = relacoes.filter(relacao => relacao.alteracao);
    const relacionados = relacoes.filter(relacao => !relacao.alteracao);
    if (alteracoes.length) cartao.append(detalhesRelacoes(alteracoes, 'Alterações legislativas'));
    if (relacionados.length) cartao.append(detalhesRelacoes(relacionados, 'Legislação e documentação relacionada'));
    return cartao;
}

function renderizarNormas() {
  const lista = buscar('#lista-normas');
  const termos = normalizar(buscar('#buscar-normas').value).split(/\s+/).filter(Boolean);
  const ativos = selecoesNormas[ambitoNormas];
  const grupos = new Map(rotulosNormas().map(rotulo => [normalizar(rotulo), { rotulo, documentos: [] }]));
  const acervo = [...dadosRadar.normas, ...(dadosRadar.projetos ?? [])];
  const relacoes = indiceRelacoesNormas(acervo);
  const documentos = acervo
    .filter(norma => ambitoNorma(norma) === ambitoNormas)
    .sort((a, b) => b.data.localeCompare(a.data));
  let total = 0;
  for (const norma of documentos) {
    const tipo = especieNorma(norma);
    if (ativos.size && !ativos.has(tipo)) continue;
    const pesquisa = normalizar([norma.tipo, norma.numero, norma.assunto, norma.fonte, norma.casa,
      norma.situacao, norma.tema, norma.efeitos, ...(norma.versoes ?? []).map(versao => versao.rotulo)].join(' '));
    if (!termos.every(termo => pesquisa.includes(termo))) continue;
    if (!grupos.has(tipo)) grupos.set(tipo, { rotulo: norma.tipo, documentos: [] });
    grupos.get(tipo).documentos.push(norma);
    total++;
  }
  lista.replaceChildren();
  buscar('#total-normas').textContent = total === 1 ? '1 documento encontrado' : total + ' documentos encontrados';
  for (const { rotulo, documentos } of grupos.values()) {
    if (!documentos.length) continue;
    const secao = elemento('section');
    secao.append(elemento('h2', rotulo, 'faixa-norma'));
    const assuntos = new Map();
    for (const norma of documentos) {
      const tema = ambitoNormas === 'mt' ? norma.tema ?? '' : '';
      if (!assuntos.has(tema)) assuntos.set(tema, []);
      assuntos.get(tema).push(norma);
    }
    for (const [tema, normas] of assuntos) {
      if (tema) secao.append(elemento('h3', tema, 'subfaixa-norma'));
      const grade = elemento('div', null, 'normas');
      grade.append(...normas.map(norma => cartaoNorma(norma, tema ? 'h4' : 'h3', relacoes.get(norma.id) ?? [])));
      secao.append(grade);
    }
    lista.append(secao);
  }
  if (!lista.children.length) lista.append(elemento('p', 'Nenhum registro corresponde à busca.', 'vazio'));
}

function prepararRadar(dados) {
  if (!dados?.noticias || !Array.isArray(dados.normas)) throw new Error('Histórico inválido.');
  const diaAnterior = seletorDia.value;
  dadosRadar = dados;
  const dias = Object.keys(dadosRadar.noticias).sort().reverse();
  indiceNoticias = dias.flatMap(dia => dadosRadar.noticias[dia].map(noticia => ({
    noticia, pesquisa: normalizar([noticia.titulo, noticia.resumo, noticia.fonte, ...(noticia.palavrasChave ?? [])].join(' '))
  })));
  seletorDia.replaceChildren(new Option('Mais recentes', ''));
  for (const dia of dias) {
    seletorDia.add(new Option(dataBR(dia), dia));
  }
  if (Object.hasOwn(dadosRadar.noticias, diaAnterior)) seletorDia.value = diaAnterior;
  const atualizacao = buscar('#atualizacao-radar');
  const momento = new Date(dados.atualizadoEm ?? '');
  atualizacao.textContent = '';
  if (!Number.isNaN(momento.getTime())) {
    atualizacao.dateTime = dados.atualizadoEm;
    atualizacao.textContent = 'Atualizado em ' + fmtData.format(momento) + ' às '
      + new Intl.DateTimeFormat('pt-BR', { timeStyle: 'short' }).format(momento);
  }
  renderizarNoticias();
  renderizarNormas();
}

async function carregarRadar() {
  const local = window.radarLocal;
  prepararRadar(local);
  // Navegadores bloqueiam o fetch de arquivos vizinhos em file://.
  if (location.protocol === 'file:') return;
  try {
    const resposta = await fetch('./data/radar.json', { cache: 'no-cache' });
    if (resposta.ok) prepararRadar(await resposta.json());
  } catch {
    if (dadosRadar !== local) prepararRadar(local);
  }
}

function reiniciarNoticias() {
  limiteNoticias = tamanhoPagina;
  if (dadosRadar) renderizarNoticias();
}
seletorDia.addEventListener('change', reiniciarNoticias);
periodoNoticias.addEventListener('change', reiniciarNoticias);
buscaNoticias.addEventListener('input', reiniciarNoticias);
maisNoticias.addEventListener('click', () => {
  const indice = limiteNoticias;
  limiteNoticias += tamanhoPagina;
  renderizarNoticias();
  buscar('#lista-noticias').children[indice]?.focus();
});
function rotulosNormas() {
  return ambitoNormas === 'mt' ? tiposEstaduais : tiposNorma;
}

function montarFiltrosNormas() {
  const ativos = selecoesNormas[ambitoNormas];
  const chips = ['Todos', ...rotulosNormas()].map((rotulo, indice) => {
    const tipo = normalizar(rotulo);
    const botao = elemento('button', rotulo);
    botao.type = 'button';
    botao.setAttribute('aria-pressed', indice === 0 ? !ativos.size : ativos.has(tipo));
    botao.addEventListener('click', () => {
      if (indice === 0) ativos.clear();
      else if (ativos.has(tipo)) ativos.delete(tipo);
      else ativos.add(tipo);
      chips.forEach((chip, posicao) => chip.setAttribute('aria-pressed',
        posicao === 0 ? !ativos.size : ativos.has(normalizar(chip.textContent))));
      if (dadosRadar) renderizarNormas();
    });
    return botao;
  });
  buscar('#tipos-norma').replaceChildren(...chips);
}

const botoesAmbito = [...buscar('#ambitos-legislacao').querySelectorAll('button')];
botoesAmbito.forEach(botao => {
  botao.addEventListener('click', () => {
    ambitoNormas = botao.dataset.ambito;
    botoesAmbito.forEach(opcao => opcao.setAttribute('aria-pressed', opcao === botao));
    montarFiltrosNormas();
    if (dadosRadar) renderizarNormas();
  });
});
montarFiltrosNormas();
buscar('#buscar-normas').addEventListener('input', () => { if (dadosRadar) renderizarNormas(); });

function navegar() {
  const rota = location.hash.slice(1);
  const radar = rota === 'noticias' || rota === 'reforma';
  buscar('#area-kanban').hidden = radar;
  buscar('#area-radar').hidden = !radar;
  buscar('#noticias').hidden = rota !== 'noticias';
  buscar('#reforma').hidden = rota !== 'reforma';
  document.querySelectorAll('.navegacao a, .abas a').forEach(link => {
    const atual = link.dataset.area
      ? link.dataset.area === (radar ? 'radar' : 'kanban')
      : link.hash === '#' + rota;
    if (atual) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (radar) pedidoRadar ??= carregarRadar();
}

window.addEventListener('hashchange', navegar);
navegar();
atualizarRelogio();
setInterval(atualizarRelogio, 1000);
