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


const assuntoNoticias = buscar('#assunto-noticias');
const fonteNoticias = buscar('#fonte-noticias');
const chaveLeitura = 'hub-noticias-leitura-v1';
const formatoMes = new Intl.DateTimeFormat('pt-BR', { month: 'long', year: 'numeric', timeZone: 'UTC' });
let leituraNoticias = {};
let estadoNoticias = 'todas';
let radarAtivo = 'tributario';
let relacoesNoticias = new Map();

try {
  const salvo = JSON.parse(localStorage.getItem(chaveLeitura) ?? '{}');
  if (salvo && typeof salvo === 'object' && !Array.isArray(salvo)) leituraNoticias = salvo;
} catch {
  // O navegador pode restringir o armazenamento local.
}

function chaveNoticia(noticia) {
  return noticia.id || noticia.canonico || noticia.url;
}

function lerEstado(noticia) {
  return leituraNoticias[chaveNoticia(noticia)] ?? {};
}

function atualizarLeitura(novos, redesenhar = true) {
  for (const [noticia, alteracao] of novos) {
    leituraNoticias[chaveNoticia(noticia)] = { ...lerEstado(noticia), ...alteracao };
  }
  try {
    localStorage.setItem(chaveLeitura, JSON.stringify(leituraNoticias));
  } catch {
    anunciar('O navegador não conseguiu salvar o estado de leitura.');
  }
  if (redesenhar) renderizarNoticias();
}

function usarNoticia(noticia) {
  atualizarLeitura([[noticia, { lida: true, depois: false }]], false);
  window.setTimeout(renderizarNoticias, 0);
}

function noticiaImagem(noticia, lazy) {
  if (!noticia.imagem) return elemento('div', null, 'capa-noticia sem-imagem');
  const imagem = elemento('img', null, 'capa-noticia');
  imagem.alt = '';
  imagem.decoding = 'async';
  if (lazy) imagem.loading = 'lazy';
  try {
    const url = new URL(noticia.imagem);
    if (!['http:', 'https:'].includes(url.protocol)) throw new Error('Imagem inválida');
    imagem.src = url.href;
    imagem.addEventListener('error', () => imagem.replaceWith(elemento('div', null, 'capa-noticia sem-imagem')), { once: true });
    return imagem;
  } catch {
    return elemento('div', null, 'capa-noticia sem-imagem');
  }
}

function botaoNoticia(rotulo, icone, acao, ativo) {
  const botao = elemento('button', icone, 'ferramenta-noticia');
  botao.type = 'button';
  botao.title = rotulo;
  botao.setAttribute('aria-label', rotulo);
  if (ativo !== undefined) botao.setAttribute('aria-pressed', String(ativo));
  botao.addEventListener('click', acao);
  return botao;
}

async function compartilharNoticia(noticia) {
  try {
    if (navigator.share) {
      await navigator.share({ title: noticia.titulo, url: noticia.url });
    } else if (navigator.clipboard) {
      await navigator.clipboard.writeText(noticia.url);
      anunciar('Link copiado.');
    } else {
      window.prompt('Copie o link original', noticia.url);
    }
  } catch (erro) {
    if (erro.name !== 'AbortError') window.prompt('Copie o link original', noticia.url);
  }
}

function enviarAoKanban(titulo, descricao, url) {
  abrirEditor(null);
  buscar('#titulo-editor').textContent = 'Enviar ao Kanban';
  formulario.elements.titulo.value = titulo;
  formulario.elements.descricao.value = [descricao, url].filter(Boolean).join('\n\n');
  formulario.elements.titulo.select();
}

function noticiaRelacionada(noticia) {
  const link = linkExterno(noticia.url, noticia.titulo);
  link.addEventListener('click', () => usarNoticia(noticia));
  return link;
}

function relacionadosNoticia(noticia) {
  const itens = relacoesNoticias.get(chaveNoticia(noticia)) ?? [];
  if (!itens.length) return null;
  const detalhes = elemento('details', null, 'versoes-norma');
  const lista = elemento('ul');
  for (const item of itens) {
    const linha = elemento('li');
    if (item.titulo) {
      linha.append(noticiaRelacionada(item));
    } else {
      const link = elemento('a', item.numero);
      link.href = '#reforma';
      link.addEventListener('click', () => {
        ambitoNormas = ambitoNorma(item);
        for (const botao of botoesAmbito) {
          botao.setAttribute('aria-pressed', String(botao.dataset.ambito === ambitoNormas));
        }
        selecoesNormas[ambitoNormas].clear();
        buscar('#buscar-normas').value = item.numero;
        montarFiltrosNormas();
        renderizarNormas();
      });
      linha.append(link);
    }
    lista.append(linha);
  }
  detalhes.append(elemento('summary', 'Relacionados (' + itens.length + ')'), lista);
  return detalhes;
}

function montarNoticia(noticia, estilo, lazy) {
  const cartao = elemento('article', null, 'noticia ' + estilo);
  const metadados = elemento('div', null, 'origem-noticia');
  const data = elemento('time', dataBR(noticia.data), 'metadados');
  data.dateTime = noticia.publicadoEm || noticia.data;
  const hora = noticia.publicadoEm?.match(/T(\d{2}:\d{2})/);
  if (hora) data.textContent += ' · ' + hora[1];
  metadados.append(elemento('span', noticia.fonte, 'selo'), data);
  const corpo = elemento('div', null, 'corpo-noticia');
  const titulo = elemento('h3');
  titulo.append(noticiaRelacionada(noticia));
  const estado = lerEstado(noticia);
  const ferramentas = elemento('div', null, 'ferramentas-noticia');
  ferramentas.append(
    botaoNoticia(estado.lida ? 'Marcar como não lida' : 'Marcar como lida', '✓',
      () => atualizarLeitura([[noticia, { lida: !estado.lida }]]), Boolean(estado.lida)),
    botaoNoticia(estado.depois ? 'Remover de Ler depois' : 'Ler depois', '◷',
      () => atualizarLeitura([[noticia, { depois: !estado.depois }]]), Boolean(estado.depois)),
    botaoNoticia(estado.favorita ? 'Remover dos favoritos' : 'Favoritar', '★',
      () => atualizarLeitura([[noticia, { favorita: !estado.favorita }]]), Boolean(estado.favorita)),
    botaoNoticia('Enviar ao Kanban', '⊞', () => enviarAoKanban(noticia.titulo, noticia.resumo, noticia.url)),
    botaoNoticia('Compartilhar', '↗', () => compartilharNoticia(noticia))
  );
  corpo.append(metadados, titulo, elemento('p', noticia.resumo), ferramentas);
  const relacionados = relacionadosNoticia(noticia);
  if (relacionados) corpo.append(relacionados);
  cartao.append(noticiaImagem(noticia, lazy), corpo);
  return cartao;
}

function pertenceAoRadar(noticia) {
  return (noticia.radares ?? ['tributario']).includes(radarAtivo);
}

function montarOpcoesNoticias() {
  const ativas = indiceNoticias.map(item => item.noticia).filter(pertenceAoRadar);
  const controles = [
    [seletorDia, [...new Set(ativas.map(n => n.data.slice(0, 7)))], 'Todos os meses', mes => formatoMes.format(new Date(mes + '-01T12:00Z'))],
    [assuntoNoticias, [...new Set(ativas.flatMap(n => n.assuntos ?? []))].sort(), 'Todos os assuntos', texto => texto],
    [fonteNoticias, [...new Set(ativas.map(n => n.fonte))].sort(), 'Todas as fontes', texto => texto]
  ];
  for (const [menu, valores, rotulo, formatar] of controles) {
    const anterior = menu.value;
    menu.replaceChildren(new Option(rotulo, ''), ...valores.map(valor => new Option(formatar(valor), valor)));
    if (valores.includes(anterior)) menu.value = anterior;
  }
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
  const artigos = indiceNoticias.filter(({ noticia, pesquisa }) => {
    const estado = lerEstado(noticia);
    return pertenceAoRadar(noticia)
      && (!seletorDia.value || noticia.data.startsWith(seletorDia.value))
      && (!assuntoNoticias.value || noticia.assuntos?.includes(assuntoNoticias.value))
      && (!fonteNoticias.value || noticia.fonte === fonteNoticias.value)
      && (!periodo || (noticia.data >= inicio && noticia.data <= atual))
      && (estadoNoticias !== 'nao-lidas' || !estado.lida)
      && (estadoNoticias !== 'depois' || estado.depois)
      && (estadoNoticias !== 'favoritas' || estado.favorita)
      && termos.every(termo => pesquisa.includes(termo));
  });
  buscar('#total-noticias').textContent = artigos.length === 1 ? '1 notícia encontrada' : artigos.length + ' notícias encontradas';
  maisNoticias.hidden = artigos.length <= limiteNoticias;
  let mesAnterior;
  for (const [indice, { noticia }] of artigos.slice(0, limiteNoticias).entries()) {
    const mes = noticia.data.slice(0, 7);
    if (mes !== mesAnterior) {
      lista.append(elemento('h2', formatoMes.format(new Date(mes + '-01T12:00Z')), 'mes-noticias'));
      mesAnterior = mes;
    }
    const estilo = indice === 0 ? 'principal' : indice < 3 ? 'secundaria' : 'horizontal';
    lista.append(montarNoticia(noticia, estilo, indice > 2));
  }
  if (!artigos.length) lista.append(elemento('p', 'Nenhuma notícia corresponde à pesquisa e aos filtros.', 'vazio'));
}

buscar('#estados-noticias').addEventListener('click', evento => {
  const botao = evento.target.closest('[data-estado]');
  if (!botao) return;
  estadoNoticias = botao.dataset.estado;
  for (const item of buscar('#estados-noticias').querySelectorAll('[data-estado]')) {
    item.setAttribute('aria-pressed', String(item === botao));
  }
  reiniciarNoticias();
});
buscar('#ler-todas').addEventListener('click', () => {
  const pendentes = indiceNoticias.map(item => item.noticia).filter(n => pertenceAoRadar(n) && !lerEstado(n).lida);
  if (pendentes.length && window.confirm('Marcar ' + pendentes.length + ' notícias deste radar como lidas?')) {
    atualizarLeitura(pendentes.map(n => [n, { lida: true }]));
  }
});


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
    const noticias = relacoesNoticias.get(norma.id) ?? [];
    if (noticias.length) {
      const detalhes = elemento('details', null, 'versoes-norma');
      const lista = elemento('ul');
      for (const noticia of noticias) {
        const item = elemento('li');
        item.append(noticiaRelacionada(noticia));
        lista.append(item);
      }
      detalhes.append(elemento('summary', 'Notícias relacionadas (' + noticias.length + ')'), lista);
      cartao.append(detalhes);
    }
    if (norma.url) cartao.append(botaoNoticia('Enviar ao Kanban', '⊞', () => enviarAoKanban(norma.numero, norma.assunto, norma.url)));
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

function indexarRelacoesNoticias(dados) {
  const indice = new Map();
  const tipos = {
    'lei complementar': '(?:lei complementar|lc)',
    'lei ordinaria': 'lei',
    decreto: 'decreto',
    'emenda constitucional': '(?:emenda constitucional|ec)',
    'ato conjunto': 'ato conjunto',
    'ato tecnico conjunto': 'ato tecnico conjunto',
    resolucao: 'resolucao',
    plp: 'plp',
    'nota tecnica': '(?:nota tecnica|nt)'
  };
  for (const norma of [...dados.normas, ...(dados.projetos ?? [])]) {
    const tipo = tipos[normalizar(norma.tipo)];
    if (!tipo || !norma.id) continue;
    const numeroAno = norma.numero.match(/(\d[\d.]*)\s*\/\s*(\d{4})/);
    const numeroTecnico = normalizar(norma.tipo) === 'nota tecnica'
      && norma.numero.match(/\b\d{4}\.\d{3}\b/);
    const referencia = numeroAno
      ? numeroAno[1].replace(/\./g, '\\.?') + '\\s*(?:/|de)\\s*' + numeroAno[2]
      : numeroTecnico && numeroTecnico[0].replace('.', '\\.');
    if (!referencia) continue;
    const regra = new RegExp('\\b' + tipo + '\\s+(?:n[ºo.]?\\s*)?' + referencia + '\\b');
    for (const { noticia, pesquisa } of indiceNoticias) {
      if (!regra.test(pesquisa)) continue;
      const chave = chaveNoticia(noticia);
      if (!indice.has(chave)) indice.set(chave, []);
      if (!indice.has(norma.id)) indice.set(norma.id, []);
      indice.get(chave).push(norma);
      indice.get(norma.id).push(noticia);
    }
  }
  for (const { noticia } of indiceNoticias) {
    const chave = chaveNoticia(noticia);
    const citacoes = indice.get(chave) ?? [];
    const palavras = new Set(normalizar(noticia.titulo).match(/\b[a-z]{5,}\b/g) ?? []);
    const cobertura = new Set();
    for (const norma of citacoes) {
      for (const outra of indice.get(norma.id) ?? []) {
        if (outra === noticia || outra.fonte === noticia.fonte) continue;
        const distancia = Math.abs(Date.parse(outra.data) - Date.parse(noticia.data));
        const termos = new Set(normalizar(outra.titulo).match(/\b[a-z]{5,}\b/g) ?? []);
        if (distancia <= 3 * 86400000 && [...palavras].filter(palavra => termos.has(palavra)).length >= 3) {
          cobertura.add(outra);
        }
      }
    }
    if (cobertura.size) indice.set(chave, [...citacoes, ...cobertura]);
  }
  return indice;
}

function prepararRadar(dados) {
  if (!dados?.noticias || !Array.isArray(dados.normas)) throw new Error('Histórico inválido.');
  dadosRadar = dados;
  const dias = Object.keys(dadosRadar.noticias).sort().reverse();
  indiceNoticias = dias.flatMap(dia => dadosRadar.noticias[dia].map(noticia => ({
    noticia, pesquisa: normalizar([noticia.titulo, noticia.resumo, noticia.fonte, ...(noticia.assuntos ?? []), ...(noticia.palavrasChave ?? [])].join(' '))
  })));
  indiceNoticias.sort((a, b) => b.noticia.data.localeCompare(a.noticia.data)
    || (b.noticia.publicadoEm ?? '').localeCompare(a.noticia.publicadoEm ?? ''));
  relacoesNoticias = indexarRelacoesNoticias(dados);
  montarOpcoesNoticias();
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
assuntoNoticias.addEventListener('change', reiniciarNoticias);
fonteNoticias.addEventListener('change', reiniciarNoticias);
buscaNoticias.addEventListener('input', reiniciarNoticias);
maisNoticias.addEventListener('click', () => {
  const indice = limiteNoticias;
  limiteNoticias += tamanhoPagina;
  renderizarNoticias();
  buscar('#lista-noticias').querySelectorAll('article h3 a')[indice]?.focus();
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
  const agro = rota === 'agro';
  const radar = rota === 'noticias' || rota === 'reforma' || agro;
  radarAtivo = agro ? 'agro' : 'tributario';
  buscar('#area-kanban').hidden = radar;
  buscar('#area-radar').hidden = !radar;
  buscar('#noticias').hidden = rota !== 'noticias' && !agro;
  buscar('#reforma').hidden = rota !== 'reforma';
  buscar('#abas-radar').hidden = agro;
  buscar('#titulo-radar').textContent = agro ? 'Radar Agro' : 'Radar Tributário';
  document.querySelectorAll('.navegacao a, .abas a').forEach(link => {
    const atual = link.dataset.area
      ? link.dataset.area === (agro ? 'agro' : radar ? 'radar' : 'kanban')
      : link.hash === '#' + rota;
    if (atual) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (radar) {
    pedidoRadar ??= carregarRadar();
    if (dadosRadar) {
      montarOpcoesNoticias();
      reiniciarNoticias();
    }
  }
}

window.addEventListener('hashchange', navegar);
navegar();
atualizarRelogio();
setInterval(atualizarRelogio, 1000);
