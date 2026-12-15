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


const chaveKanban = 'hub-kanban-v2';
let etiquetasKanban = [];
let lixeiraKanban = [];
let preferenciasKanban = { compacto: false };
let falhaKanban = false;
let snapshotKanban = null;
const etiquetasFiltradas = new Set();
const selecionadas = new Set();
let modoSelecao = false;
let ultimaExclusao = [];
let listaVisivel = [];
let checklistEditor = [];
let origemEditor = null;

function lerCores(dados) {
  return Object.fromEntries(etapas.map(([id]) => [id, dados?.[id]])
    .filter(([, cor]) => typeof cor === 'string' && /^#[0-9a-f]{6}$/i.test(cor)));
}

try {
  const salvo = ContaHub.dados.getItem(chaveKanban);
  snapshotKanban = salvo;
  if (salvo !== null) {
    const dados = JSON.parse(salvo);
    if (dados?.versao !== 2 || !Array.isArray(dados.etiquetas) || !Array.isArray(dados.lixeira)) throw new Error();
    if (dados.etiquetas.some(e => typeof e?.id !== 'string' || typeof e.nome !== 'string')) throw new Error();
    etiquetasKanban = dados.etiquetas;
    tarefas = Kanban.migrar(dados.tarefas, etiquetasKanban);
    lixeiraKanban = Kanban.migrar(dados.lixeira, etiquetasKanban)
      .filter(item => Date.parse(item.excluidaEm) + 30 * 86400000 > Date.now());
    preferenciasKanban = { ...preferenciasKanban, ...dados.preferencias };
    coresColunas = lerCores(dados.coresColunas);
    if (lixeiraKanban.length !== dados.lixeira.length) salvar(tarefas);
  } else {
    const chaveAnterior = ContaHub.dados.getItem(chaveTarefas) === null ? 'meu-dia-tarefas-v1' : chaveTarefas;
    const anterior = ContaHub.dados.getItem(chaveAnterior);
    const cores = ContaHub.dados.getItem(chaveCores);
    tarefas = Kanban.migrar(anterior === null ? [] : JSON.parse(anterior), etiquetasKanban);
    coresColunas = lerCores(JSON.parse(cores));
    if (anterior !== null || cores !== null) {
      const copia = 'hub-kanban-copia-migracao-v1';
      if (ContaHub.dados.getItem(copia) === null) ContaHub.dados.setItem(copia, JSON.stringify({ chaveAnterior, anterior, cores }));
      if (!salvar(tarefas)) throw new Error();
    }
  }
} catch {
  falhaKanban = true;
  avisar('A migração do Kanban precisa de revisão. A versão anterior está preservada no navegador.');
}

function salvar(proximas, cores = null, extra = {}) {
  if (falhaKanban) {
    avisar('As gravações estão suspensas porque os dados salvos precisam de revisão.');
    return false;
  }
  const dados = {
    versao: 2, tarefas: proximas, etiquetas: extra.etiquetas ?? etiquetasKanban,
    lixeira: extra.lixeira ?? lixeiraKanban, coresColunas: cores ?? coresColunas,
    preferencias: extra.preferencias ?? preferenciasKanban
  };
  try {
    if (ContaHub.dados.getItem(chaveKanban) !== snapshotKanban) {
      avisar('O Kanban mudou em outra guia. Recarregue a página antes de salvar.');
      return false;
    }
    const serializado = JSON.stringify(dados);
    ContaHub.dados.setItem(chaveKanban, serializado);
    snapshotKanban = serializado;
  } catch {
    avisar('O navegador não conseguiu salvar o Kanban. Confira o armazenamento.');
    return false;
  }
  tarefas = proximas;
  etiquetasKanban = dados.etiquetas;
  lixeiraKanban = dados.lixeira;
  coresColunas = dados.coresColunas;
  preferenciasKanban = dados.preferencias;
  avisar('');
  return true;
}

function prazo(tarefa) {
  if (!tarefa.vencimento || tarefa.etapa === 'concluido') return '';
  if (tarefa.vencimento < hoje) return 'atrasado';
  return tarefa.vencimento === hoje ? 'hoje' : '';
}


function atualizarRelogio() {
  const agora = new Date();
  const hora = buscar('#hora');
  hora.textContent = fmtHora.format(agora);
  hora.dateTime = hora.textContent;
  const dia = Kanban.dia(agora);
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
    ContaHub.dados.setItem('hub-tema', tema);
  } catch {
    avisar('O navegador não conseguiu salvar a escolha do tema.');
  }
});
atualizarTema();


function botaoKanban(rotulo, acao, simbolo = rotulo) {
  const b = elemento('button', simbolo);
  b.type = 'button';
  b.title = rotulo;
  b.setAttribute('aria-label', rotulo);
  b.addEventListener('click', acao);
  return b;
}

function campoEtiqueta(destino, ids = [], grupo = etiquetasKanban) {
  destino.replaceChildren(...grupo.map(e => {
    const label = elemento('label', null, 'opcao-etiqueta');
    const input = elemento('input');
    input.type = 'checkbox';
    input.value = e.id;
    input.checked = ids.includes(e.id);
    label.style.setProperty('--cor-etiqueta', e.cor);
    label.append(input, document.createTextNode(e.nome));
    return label;
  }));
}

function colherEtiquetas(destino) {
  return [...destino.querySelectorAll('input:checked')].map(x => x.value);
}

function opcoesEtapa(campo, valor) {
  campo.replaceChildren(...etapas.map(([id, nome]) => new Option(nome, id)));
  campo.value = valor || 'a-fazer';
}

function atualizarChecklistEditor() {
  const caixa = buscar('#itens-checklist');
  caixa.replaceChildren(...checklistEditor.map((item, i) => {
    const linha = elemento('div', null, 'linha linha-checklist');
    const feito = elemento('input');
    feito.type = 'checkbox';
    feito.checked = item.feita;
    feito.setAttribute('aria-label', 'Concluir subtarefa ' + (i + 1));
    feito.addEventListener('change', () => { item.feita = feito.checked; });
    const campo = elemento('input');
    campo.value = item.texto;
    campo.placeholder = 'Subtarefa';
    campo.setAttribute('aria-label', 'Texto da subtarefa ' + (i + 1));
    campo.addEventListener('input', () => { item.texto = campo.value; });
    const moverItem = destino => {
      [checklistEditor[i], checklistEditor[destino]] = [checklistEditor[destino], checklistEditor[i]];
      atualizarChecklistEditor();
    };
    const subir = botaoKanban('Subir subtarefa', () => moverItem(i - 1), '↑');
    const descer = botaoKanban('Descer subtarefa', () => moverItem(i + 1), '↓');
    subir.disabled = i === 0;
    descer.disabled = i === checklistEditor.length - 1;
    linha.append(feito, campo, subir, descer, botaoKanban('Remover subtarefa', () => {
      checklistEditor.splice(i, 1);
      atualizarChecklistEditor();
    }, '×'));
    return linha;
  }));
}

buscar('#adicionar-checklist').addEventListener('click', () => {
  checklistEditor.push({ id: Kanban.uid(), texto: '', feita: false });
  atualizarChecklistEditor();
  buscar('#itens-checklist').lastElementChild?.querySelector('input[type=text], input:not([type])')?.focus();
});

function abrirEditor(tarefa, origem = null) {
  emEdicao = tarefa;
  origemEditor = origem;
  formulario.reset();
  buscar('#titulo-editor').textContent = tarefa ? 'Editar tarefa' : 'Enviar ao Kanban';
  buscar('#excluir').hidden = !tarefa;
  const campos = formulario.elements;
  campos.titulo.value = tarefa?.texto ?? origem?.titulo ?? '';
  campos.descricao.value = tarefa?.descricao ?? origem?.descricao ?? '';
  campos.vencimento.value = tarefa?.vencimento ?? '';
  campos.etapa.value = tarefa?.etapa ?? 'a-fazer';
  campos.links.value = (tarefa?.links ?? (origem?.url ? [origem.url] : [])).join('\n');
  campos.urgente.checked = tarefa?.urgente ?? false;
  campos.foco.checked = tarefa?.foco ?? false;
  campoEtiqueta(buscar('#editor-etiquetas'), tarefa?.etiquetas);
  checklistEditor = (tarefa?.checklist ?? []).map(item => ({ ...item }));
  atualizarChecklistEditor();
  buscar('#editor-subtarefas').open = false;
  buscar('#editor-historico').hidden = !tarefa;
  buscar('#editor-historico').open = false;
  const autor = new Intl.DateTimeFormat('pt-BR', { dateStyle: 'short', timeStyle: 'short', timeZone: 'America/Cuiaba' });
  const formatar = data => Number.isFinite(Date.parse(data)) ? autor.format(new Date(data)) : 'Sem registro';
  const lista = buscar('#itens-historico');
  lista.replaceChildren();
  if (tarefa) {
    for (const [rotulo, data] of [['Criação', tarefa.criadaEm], ['Última alteração', tarefa.alteradaEm], ['Conclusão', tarefa.concluidaEm]]) {
      lista.append(elemento('p', rotulo + ' · ' + formatar(data)));
    }
    for (const evento of [...tarefa.historico].reverse()) lista.append(elemento('p', formatar(evento.data) + ' · ' + evento.evento));
  }
  editor.showModal();
  campos.titulo.focus();
}

for (const campo of ['#etapa-tarefa', '#etapa-rapida', '#etapa-lote']) opcoesEtapa(buscar(campo));
buscar('#cancelar').addEventListener('click', () => editor.close());
editor.addEventListener('close', () => { emEdicao = null; origemEditor = null; });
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
  const descricao = campos.descricao.value.trim();
  const tarefa = Kanban.alterar(emEdicao, {
    texto, descricao, vencimento: campos.vencimento.value, etapa: campos.etapa.value,
    etiquetas: colherEtiquetas(buscar('#editor-etiquetas')), urgente: campos.urgente.checked, foco: campos.foco.checked,
    checklist: checklistEditor.filter(item => item.texto.trim()),
    links: [...new Set([...Kanban.links(campos.links.value), ...Kanban.links(descricao), ...(origemEditor?.url ? [origemEditor.url] : [])])],
    ...(origemEditor ? { referencia: { url: origemEditor.url, fonte: origemEditor.fonte } } : {})
  });
  if (!salvar(emEdicao ? tarefas.map(item => item.id === tarefa.id ? tarefa : item) : [...tarefas, tarefa])) {
    alert(buscar('#erro').textContent);
    return;
  }
  editor.close();
  renderizarQuadro(tarefa);
  anunciar('Tarefa salva.');
});

function excluirTarefas(itens) {
  if (!itens.length || !confirm('Mover ' + itens.length + ' tarefa(s) para a lixeira?')) return;
  const ids = new Set(itens.map(t => t.id));
  const instante = new Date().toISOString();
  const removidas = itens.map(t => ({
    ...Kanban.alterar(t, {}, 'Movida para a lixeira', instante), excluidaEm: instante
  }));
  if (!salvar(tarefas.filter(t => !ids.has(t.id)), null, { lixeira: [...lixeiraKanban, ...removidas] })) return;
  ultimaExclusao = [...ids];
  buscar('#desfazer-lixeira').hidden = false;
  if (editor.open) editor.close();
  renderizarQuadro();
  anunciar('Tarefas movidas à lixeira.');
}

function restaurarTarefas(ids) {
  const selecionados = new Set(ids);
  const restauradas = lixeiraKanban.filter(t => selecionados.has(t.id) && Date.parse(t.excluidaEm) + 30 * 86400000 > Date.now()).map(({ excluidaEm, ...t }) =>
    Kanban.alterar(t, {}, 'Restaurada da lixeira'));
  if (!salvar([...tarefas, ...restauradas], null, { lixeira: lixeiraKanban.filter(t => !selecionados.has(t.id)) })) return;
  ultimaExclusao = ultimaExclusao.filter(id => !selecionados.has(id));
  buscar('#desfazer-lixeira').hidden = !ultimaExclusao.length;
  renderizarQuadro();
  anunciar(restauradas.length + ' tarefa(s) restaurada(s).');
}
buscar('#desfazer-lixeira').addEventListener('click', () => restaurarTarefas(ultimaExclusao));
buscar('#excluir').addEventListener('click', () => { if (emEdicao) excluirTarefas([emEdicao]); });
editor.addEventListener('close', () => formulario.elements.titulo.setCustomValidity(''));

function criarTarefa(texto, vencimento, urgente, descricao = '') {
  return Kanban.alterar(null, {
    texto, vencimento, urgente, etapa: criacao.elements.etapa.value,
    descricao, etiquetas: [], foco: false, checklist: [], links: Kanban.links(descricao)
  });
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


const campoLote = formularioLote.elements.linhas;
const previaLote = buscar('#previa-lote');
const etapaLote = buscar('#etapa-lote');
let itensLote = [];

function montarPrevia() {
  previaLote.replaceChildren();
  buscar('#confirmar-lote').disabled = !itensLote.length;
  itensLote.forEach((item, i) => {
    const caixa = elemento('fieldset');
    caixa.append(elemento('legend', 'Tarefa ' + (i + 1)));
    if (item.aviso) caixa.append(elemento('p', item.aviso, 'aviso-lote'));
    if (item.original) {
      const original = elemento('details');
      original.append(elemento('summary', 'Texto original'), elemento('p', item.original));
      caixa.append(original);
    }
    for (const [nome, rotulo, tipo] of [
      ['texto', 'Título', 'text'], ['descricao', 'Descrição', 'textarea'], ['vencimento', 'Prazo', 'date'],
      ['links', 'Links', 'textarea'], ['checklist', 'Subtarefas, uma por linha', 'textarea']
    ]) {
      const campo = elemento(tipo === 'textarea' ? 'textarea' : 'input');
      if (tipo !== 'textarea') campo.type = tipo;
      campo.required = nome === 'texto';
      campo.value = nome === 'links' ? item.links.join('\n') : nome === 'checklist'
        ? item.checklist.map(x => (x.feita ? '[x] ' : '') + x.texto).join('\n') : item[nome];
      campo.addEventListener('input', () => {
        item[nome] = nome === 'links' ? Kanban.links(campo.value) : nome === 'checklist'
          ? campo.value.split('\n').filter(x => x.trim()).map(x => ({
            id: Kanban.uid(), texto: x.replace(/^\[x\]\s*/i, ''), feita: /^\[x\]/i.test(x)
          })) : campo.value;
      });
      const label = elemento('label', rotulo);
      label.append(campo);
      caixa.append(label);
    }
    const coluna = elemento('select');
    opcoesEtapa(coluna, item.etapa);
    coluna.addEventListener('change', () => { item.etapa = coluna.value; item.colunaManual = true; });
    const rotulo = elemento('label', 'Coluna');
    rotulo.append(coluna);
    caixa.append(rotulo);
    for (const [nome, titulo] of [['urgente', 'Urgente'], ['foco', 'Foco de Hoje']]) {
      const opcao = elemento('input');
      opcao.type = 'checkbox';
      opcao.checked = item[nome];
      opcao.addEventListener('change', () => { item[nome] = opcao.checked; });
      const label = elemento('label', null, 'marcar');
      label.append(opcao, document.createTextNode(titulo));
      caixa.append(label);
    }
    const etiquetas = elemento('div', null, 'linha');
    campoEtiqueta(etiquetas, item.etiquetas);
    etiquetas.addEventListener('change', () => { item.etiquetas = colherEtiquetas(etiquetas); });
    caixa.append(etiquetas);
    for (const nome of item.sugeridas) {
      const label = elemento('label', null, 'marcar');
      const opcao = elemento('input');
      opcao.type = 'checkbox';
      opcao.checked = item.criarEtiquetas?.includes(nome) ?? false;
      opcao.addEventListener('change', () => {
        const set = new Set(item.criarEtiquetas ?? []);
        if (opcao.checked) set.add(nome);
        else set.delete(nome);
        item.criarEtiquetas = [...set];
      });
      label.append(opcao, document.createTextNode('Criar etiqueta ' + nome));
      caixa.append(label);
    }
    caixa.append(botaoKanban('Remover da prévia', () => { itensLote.splice(i, 1); montarPrevia(); }));
    previaLote.append(caixa);
  });
}

buscar('#colar-lote').addEventListener('click', () => {
  formularioLote.reset();
  itensLote = [];
  etapaLote.value = criacao.elements.etapa.value;
  montarPrevia();
  lote.showModal();
  campoLote.focus();
});
buscar('#cancelar-lote').addEventListener('click', () => lote.close());
buscar('#interpretar-lote').addEventListener('click', () => {
  itensLote = Kanban.interpretar(campoLote.value, etiquetasKanban, etapaLote.value, Kanban.dia());
  montarPrevia();
  if (!itensLote.length) anunciar('Cole pelo menos uma tarefa para gerar a prévia.');
});
buscar('#novo-item-lote').addEventListener('click', () => {
  itensLote.push({ texto: '', descricao: '', vencimento: '', etapa: etapaLote.value, links: [], checklist: [], etiquetas: [], sugeridas: [] });
  montarPrevia();
  previaLote.lastElementChild?.querySelector('input')?.focus();
});
etapaLote.addEventListener('change', () => {
  for (const item of itensLote) if (!item.colunaManual) item.etapa = etapaLote.value;
  montarPrevia();
});
formularioLote.addEventListener('submit', evento => {
  evento.preventDefault();
  if (!itensLote.length || itensLote.some(item => !item.texto.trim())) return;
  const etiquetas = [...etiquetasKanban];
  const novas = itensLote.map(({ sugeridas, criarEtiquetas, aviso, original, colunaManual, ...item }) =>
    Kanban.alterar(null, {
      ...item, texto: item.texto.trim(),
      descricao: aviso && original ? [item.descricao, 'Texto original: ' + original].filter(Boolean).join('\n\n') : item.descricao,
      etiquetas: [...new Set([...item.etiquetas, ...(criarEtiquetas ?? []).map(n => Kanban.etiqueta(etiquetas, n).id)])]
    }));
  if (salvar([...tarefas, ...novas], null, { etiquetas })) {
    lote.close();
    renderizarQuadro();
    anunciar(novas.length + ' tarefa(s) importada(s).');
  }
});

function editarRapido(tarefa, campos, focar = true) {
  const alterada = Kanban.alterar(tarefa, campos);
  if (!salvar(tarefas.map(t => t.id === tarefa.id ? alterada : t))) return;
  renderizarQuadro(focar ? alterada : null);
}


function mover(tarefa, indice, focar = false) {
  const etapa = etapas[indice];
  if (!etapa || tarefa.etapa === etapa[0]) return;
  editarRapido(tarefa, { etapa: etapa[0] }, focar);
  anunciar(tarefa.texto + ' — ' + etapa[1]);
}

function limparArraste() {
  arrastada = null;
  quadro.querySelectorAll('.destino, .arrastando').forEach(item => item.classList.remove('destino', 'arrastando'));
}

function montarCartao(tarefa, indice) {
  const ativa = tarefa.etapa !== 'concluido';
  const cartao = elemento('article', null, 'cartao');
  cartao.draggable = true;
  const titulo = elemento('button', tarefa.texto, 'editar');
  titulo.type = 'button';
  titulo.setAttribute('aria-label', 'Editar ' + tarefa.texto);
  const cabecalho = elemento('h3');
  cabecalho.append(titulo);
  if (tarefa.urgente && ativa) {
    const bandeira = elemento('span', '⚑', 'bandeira');
    bandeira.title = 'Tarefa urgente';
    bandeira.setAttribute('aria-hidden', 'true');
    titulo.setAttribute('aria-label', 'Editar ' + tarefa.texto + ', tarefa urgente');
    cabecalho.append(bandeira);
  }
  cartao.append(cabecalho);
  if (modoSelecao) {
    const escolha = elemento('input');
    escolha.type = 'checkbox';
    escolha.checked = selecionadas.has(tarefa.id);
    escolha.setAttribute('aria-label', 'Selecionar ' + tarefa.texto);
    escolha.addEventListener('change', () => {
      if (escolha.checked) selecionadas.add(tarefa.id);
      else selecionadas.delete(tarefa.id);
      atualizarSelecao();
    });
    cabecalho.prepend(escolha);
  }
  if (tarefa.descricao || tarefa.links.length) {
    const descricao = elemento('details', null, 'descricao-cartao');
    descricao.append(elemento('summary', 'Descrição e links'));
    if (tarefa.descricao) descricao.append(elemento('p', tarefa.descricao, 'anotacao'));
    if (tarefa.referencia?.fonte) descricao.append(elemento('p', tarefa.referencia.fonte, 'metadados'));
    for (const url of Kanban.links(tarefa.links.join(' '))) descricao.append(linkExterno(url, url));
    cartao.append(descricao);
  }
  if (tarefa.vencimento) {
    const data = elemento('time', dataBR(tarefa.vencimento), 'metadados');
    data.dateTime = tarefa.vencimento;
    const linha = elemento('p');
    linha.append(data);
    cartao.append(linha);
  }
  const selos = elemento('div', null, 'selos');
  for (const e of etiquetasKanban.filter(e => tarefa.etiquetas.includes(e.id))) {
    const selo = elemento('span', e.nome, 'selo etiqueta');
    selo.style.setProperty('--cor-etiqueta', e.cor);
    selos.append(selo);
  }
  if (tarefa.checklist.length) selos.append(elemento('span', tarefa.checklist.filter(x => x.feita).length + '/' + tarefa.checklist.length, 'selo'));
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
  const focoBotao = botaoKanban('Foco de Hoje', () => editarRapido(tarefa, { foco: !tarefa.foco }), '◎');
  focoBotao.setAttribute('aria-pressed', String(tarefa.foco));
  setas.append(focoBotao);
  const menu = elemento('details', null, 'menu-cartao');
  const resumo = elemento('summary', '⋯');
  resumo.setAttribute('aria-label', 'Ações de ' + tarefa.texto);
  const dataRapida = elemento('input');
  dataRapida.type = 'date';
  dataRapida.value = tarefa.vencimento;
  dataRapida.setAttribute('aria-label', 'Editar prazo rapidamente');
  dataRapida.addEventListener('change', () => editarRapido(tarefa, { vencimento: dataRapida.value }));
  const status = elemento('select');
  opcoesEtapa(status, tarefa.etapa);
  status.setAttribute('aria-label', 'Mover para outra coluna');
  status.addEventListener('change', () => editarRapido(tarefa, { etapa: status.value }));
  menu.append(resumo, status, dataRapida, botaoKanban(tarefa.urgente ? 'Retirar urgência' : 'Marcar urgente',
    () => editarRapido(tarefa, { urgente: !tarefa.urgente })),
  botaoKanban('Duplicar', () => {
    const { id, criadaEm, alteradaEm, concluidaEm, historico, ...copia } = tarefa;
    adicionarTarefas([Kanban.alterar(null, copia, 'Duplicada de outra tarefa')]);
  }), botaoKanban('Mover à lixeira', () => excluirTarefas([tarefa])));
  setas.append(menu);
  cartao.append(setas);
  cartao.addEventListener('click', evento => {
    if (evento.target.closest('.editar')) abrirEditor(tarefa);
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
  if (!salvar(tarefas, cores)) {
    alert('O navegador não conseguiu salvar a cor.');
    return;
  }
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
  const busca = normalizar(campoBusca.value).split(/\s+/).filter(Boolean);
  const visiveis = tarefas.filter(tarefa =>
    busca.every(termo => normalizar([tarefa.texto, tarefa.descricao,
      ...etiquetasKanban.filter(e => tarefa.etiquetas.includes(e.id)).map(e => e.nome),
      ...tarefa.links, ...tarefa.checklist.map(x => x.texto)].join(' ')).includes(termo))
    && [...etiquetasFiltradas].every(id => tarefa.etiquetas.includes(id))
    && Kanban.corresponde(tarefa, filtro, hoje || Kanban.dia())
  );
  listaVisivel = visiveis;
  const idsVisiveis = new Set(visiveis.map(t => t.id));
  for (const id of selecionadas) if (!idsVisiveis.has(id)) selecionadas.delete(id);
  atualizarSelecao();
  for (const botao of filtros) {
    const total = tarefas.filter(t => Kanban.corresponde(t, botao.dataset.filtro, hoje || Kanban.dia())).length;
    botao.textContent = botao.dataset.rotulo + ' (' + total + ')';
  }
  const deslocamento = quadro.scrollLeft;
  let botaoFoco;
  quadro.replaceChildren();
  for (const [indice, [id, nome]] of etapas.entries()) {
    const coluna = elemento('section', null, 'coluna');
    coluna.dataset.etapa = id;
    const itens = visiveis.filter(tarefa => tarefa.etapa === id).sort(Kanban.comparar);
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
for (const botao of filtros) botao.dataset.rotulo = botao.textContent;
for (const botao of filtros) botao.addEventListener('click', () => {
  filtro = botao.dataset.filtro;
  filtros.forEach(item => item.setAttribute('aria-pressed', item === botao));
  renderizarQuadro();
});

const menuBackup = buscar('.menu-backup');
buscar('#exportar').addEventListener('click', () => {
  menuBackup.open = false;
  const arquivo = new Blob([JSON.stringify({ tarefas, coresColunas, etiquetas: etiquetasKanban,
    lixeira: lixeiraKanban, preferencias: preferenciasKanban }, null, 2)], { type: 'application/json' });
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
    const catalogo = [...etiquetasKanban];
    const mapa = new Map();
    for (const etiqueta of Array.isArray(dados.etiquetas) ? dados.etiquetas : []) {
      if (typeof etiqueta.nome === 'string' && etiqueta.nome.trim()) {
        mapa.set(etiqueta.id, Kanban.etiqueta(catalogo, etiqueta.nome, etiqueta.cor).id);
      }
    }
    const ids = new Set([...tarefas, ...lixeiraKanban].map(t => t.id));
    const importar = lista => Kanban.migrar(lista, catalogo).map(t => ({
      ...t, id: ids.has(t.id) ? Kanban.uid() : t.id,
      etiquetas: t.etiquetas.map(id => mapa.get(id) ?? id).filter(id => catalogo.some(e => e.id === id))
    })).map(t => { ids.add(t.id); return t; });
    const importadas = importar(Array.isArray(dados) ? dados : dados.tarefas);
    const lixeira = Array.isArray(dados.lixeira) ? importar(dados.lixeira).filter(t => Date.parse(t.excluidaEm) + 30 * 86400000 > Date.now()) : [];
    const cores = dados.coresColunas ? lerCores(dados.coresColunas) : null;
    if (salvar([...tarefas, ...importadas], cores, { etiquetas: catalogo, lixeira: [...lixeiraKanban, ...lixeira] })) {
      montarFiltroEtiquetas();
      renderizarQuadro();
      anunciar(importadas.length + ' tarefa(s) importada(s).');
    }
  } catch {
    avisar('Não foi possível importar. Selecione um backup JSON válido do Kanban.');
  }
});


const gerencia = buscar('#gerencia-kanban');
const conteudoGerencia = buscar('#conteudo-gerencia');
function abrirGerencia(titulo, render) {
  buscar('#titulo-gerencia').textContent = titulo;
  conteudoGerencia.replaceChildren();
  render();
  if (!gerencia.open) gerencia.showModal();
}

function montarFiltroEtiquetas() {
  campoEtiqueta(buscar('#filtro-etiquetas'), [...etiquetasFiltradas]);
}

buscar('#filtro-etiquetas').addEventListener('change', () => {
  etiquetasFiltradas.clear();
  for (const id of colherEtiquetas(buscar('#filtro-etiquetas'))) etiquetasFiltradas.add(id);
  renderizarQuadro();
});
buscar('#limpar-filtros').addEventListener('click', () => {
  etiquetasFiltradas.clear();
  campoBusca.value = '';
  montarFiltroEtiquetas();
  filtros[0].click();
});
buscar('#limpar-foco').addEventListener('click', () => {
  if (!tarefas.some(t => t.foco) || !confirm('Retirar todas as tarefas do Foco de Hoje?')) return;
  if (salvar(tarefas.map(t => t.foco ? Kanban.alterar(t, { foco: false }) : t))) renderizarQuadro();
});

function atualizarSelecao() {
  buscar('#acoes-selecao').hidden = !modoSelecao;
  buscar('#total-selecao').textContent = selecionadas.size + ' selecionada(s)';
  buscar('#editar-selecao').disabled = !selecionadas.size;
  buscar('#excluir-selecao').disabled = !selecionadas.size;
}
buscar('#modo-selecao').addEventListener('click', evento => {
  modoSelecao = !modoSelecao;
  selecionadas.clear();
  evento.currentTarget.setAttribute('aria-pressed', String(modoSelecao));
  renderizarQuadro();
});
buscar('#selecionar-visiveis').addEventListener('click', () => {
  for (const t of listaVisivel) selecionadas.add(t.id);
  renderizarQuadro();
});
buscar('#desmarcar-visiveis').addEventListener('click', () => { selecionadas.clear(); renderizarQuadro(); });
buscar('#excluir-selecao').addEventListener('click', () => excluirTarefas(tarefas.filter(t => selecionadas.has(t.id))));

buscar('#editar-selecao').addEventListener('click', () => abrirGerencia('Editar tarefas selecionadas', () => {
  const campos = {};
  for (const [id, rotulo, opcoes] of [
    ['etapa', 'Coluna', etapas], ['urgente', 'Urgência', [['sim', 'Marcar'], ['nao', 'Retirar']]],
    ['foco', 'Foco de Hoje', [['sim', 'Marcar'], ['nao', 'Retirar']]],
    ['etiquetas', 'Etiquetas', [['adicionar', 'Acrescentar'], ['remover', 'Remover'], ['substituir', 'Substituir']]],
    ['vencimento', 'Prazo', [['definir', 'Definir prazo'], ['limpar', 'Limpar prazo']]]
  ]) {
    const campo = elemento('select');
    campo.append(new Option('Manter como está', ''), ...opcoes.map(([valor, nome]) => new Option(nome, valor)));
    campos[id] = campo;
    const label = elemento('label', rotulo);
    label.append(campo);
    conteudoGerencia.append(label);
  }
  const data = elemento('input');
  data.type = 'date';
  data.setAttribute('aria-label', 'Novo prazo');
  const etiquetas = elemento('fieldset');
  const caixa = elemento('div', null, 'linha');
  etiquetas.append(elemento('legend', 'Etiquetas da operação'), caixa);
  campoEtiqueta(caixa);
  conteudoGerencia.append(data, etiquetas, botaoKanban('Aplicar à seleção', () => {
    const comuns = {};
    for (const nome of ['urgente', 'foco']) if (campos[nome].value) comuns[nome] = campos[nome].value === 'sim';
    if (campos.etapa.value) comuns.etapa = campos.etapa.value;
    if (campos.vencimento.value === 'definir' && !data.value) { data.focus(); return; }
    if (campos.vencimento.value) comuns.vencimento = campos.vencimento.value === 'definir' ? data.value : '';
    const acao = campos.etiquetas.value;
    const escolhidas = colherEtiquetas(caixa);
    if (!acao && !Object.keys(comuns).length) return;
    if (!confirm('Aplicar as alterações escolhidas a ' + selecionadas.size + ' tarefa(s)?')) return;
    const proximas = tarefas.map(tarefa => {
      if (!selecionadas.has(tarefa.id)) return tarefa;
      const dados = { ...comuns };
      if (acao === 'adicionar') dados.etiquetas = [...new Set([...tarefa.etiquetas, ...escolhidas])];
      if (acao === 'remover') dados.etiquetas = tarefa.etiquetas.filter(id => !escolhidas.includes(id));
      if (acao === 'substituir') dados.etiquetas = escolhidas;
      return Kanban.alterar(tarefa, dados);
    });
    if (salvar(proximas)) { gerencia.close(); renderizarQuadro(); }
  }));
}));

function gerenciarEtiquetas() {
  abrirGerencia('Etiquetas do Kanban', () => {
    const montarLinha = e => {
      const linha = elemento('div', null, 'linha linha-etiqueta');
      const nome = elemento('input');
      nome.value = e?.nome ?? '';
      nome.placeholder = 'Nome da etiqueta';
      nome.setAttribute('aria-label', e ? 'Nome de ' + e.nome : 'Nova etiqueta');
      const cor = elemento('input');
      cor.type = 'color';
      cor.value = e?.cor ?? '#287653';
      cor.setAttribute('aria-label', 'Cor da etiqueta');
      linha.append(nome, cor, botaoKanban(e ? 'Salvar etiqueta' : 'Criar etiqueta', () => {
        const novoNome = nome.value.trim();
        if (!novoNome) return;
        if (etiquetasKanban.some(x => x.id !== e?.id && normalizar(x.nome) === normalizar(novoNome))) {
          alert('Já existe uma etiqueta com esse nome.');
          return;
        }
        const novas = e ? etiquetasKanban.map(x => x.id === e.id ? { ...x, nome: novoNome, cor: cor.value } : x) : [...etiquetasKanban];
        if (!e) Kanban.etiqueta(novas, novoNome, cor.value);
        if (salvar(tarefas, null, { etiquetas: novas })) {
          montarFiltroEtiquetas();
          renderizarQuadro();
          gerenciarEtiquetas();
        }
      }));
      if (e) linha.append(botaoKanban('Excluir etiqueta ' + e.nome, () => {
        if (!confirm('Excluir a etiqueta ' + e.nome + '? As tarefas serão mantidas.')) return;
        const retirar = t => t.etiquetas.includes(e.id)
          ? Kanban.alterar(t, { etiquetas: t.etiquetas.filter(id => id !== e.id) }, 'Etiqueta removida · ' + e.nome) : t;
        if (salvar(tarefas.map(retirar), null, {
          etiquetas: etiquetasKanban.filter(x => x.id !== e.id), lixeira: lixeiraKanban.map(retirar)
        })) {
          etiquetasFiltradas.delete(e.id);
          montarFiltroEtiquetas();
          renderizarQuadro();
          gerenciarEtiquetas();
        }
      }, '×'));
      conteudoGerencia.append(linha);
    };
    montarLinha(null);
    for (const e of etiquetasKanban) montarLinha(e);
  });
}
buscar('#gerir-etiquetas').addEventListener('click', gerenciarEtiquetas);

function abrirLixeira() {
  abrirGerencia('Lixeira do Kanban', () => {
    conteudoGerencia.append(elemento('p', 'Tarefas recuperáveis por 30 dias.', 'metadados'));
    const lista = elemento('div');
    const escolhas = new Map();
    for (const t of lixeiraKanban) {
      if (Date.parse(t.excluidaEm) + 30 * 86400000 <= Date.now()) continue;
      const linha = elemento('div', null, 'linha');
      const label = elemento('label', null, 'marcar');
      const check = elemento('input');
      check.type = 'checkbox';
      escolhas.set(t.id, check);
      label.append(check, document.createTextNode(t.texto));
      linha.append(label, botaoKanban('Restaurar ' + t.texto, () => { restaurarTarefas([t.id]); abrirLixeira(); }, 'Restaurar'));
      lista.append(linha);
    }
    if (!escolhas.size) lista.append(elemento('p', 'Lixeira vazia.'));
    const ids = () => [...escolhas].filter(([, controle]) => controle.checked).map(([id]) => id);
    conteudoGerencia.append(lista, botaoKanban('Restaurar selecionadas', () => {
      if (ids().length) { restaurarTarefas(ids()); abrirLixeira(); }
    }), botaoKanban('Excluir definitivamente', () => {
      const alvo = new Set(ids());
      if (alvo.size && confirm('Excluir definitivamente ' + alvo.size + ' tarefa(s)?')) {
        if (salvar(tarefas, null, { lixeira: lixeiraKanban.filter(t => !alvo.has(t.id)) })) {
          ultimaExclusao = ultimaExclusao.filter(id => !alvo.has(id));
          buscar('#desfazer-lixeira').hidden = !ultimaExclusao.length;
          abrirLixeira();
        }
      }
    }));
  });
}
buscar('#abrir-lixeira').addEventListener('click', abrirLixeira);

const areaKanban = buscar('#area-kanban');
const botaoCompacto = buscar('#compactar-kanban');
const botaoTela = buscar('#tela-kanban');
function aplicarVisualizacao() {
  areaKanban.classList.toggle('kanban-compacto', preferenciasKanban.compacto);
  botaoCompacto.setAttribute('aria-pressed', String(preferenciasKanban.compacto));
}
botaoCompacto.addEventListener('click', () => {
  if (salvar(tarefas, null, { preferencias: { ...preferenciasKanban, compacto: !preferenciasKanban.compacto } })) aplicarVisualizacao();
});
function telaKanban(ativa) {
  areaKanban.classList.toggle('kanban-tela', ativa);
  botaoTela.textContent = ativa ? 'Sair da tela cheia' : 'Tela cheia';
  botaoTela.setAttribute('aria-pressed', String(ativa));
}
botaoTela.addEventListener('click', () => telaKanban(!areaKanban.classList.contains('kanban-tela')));
document.addEventListener('keydown', evento => {
  if (evento.key === 'Escape' && !document.querySelector('dialog[open]')) telaKanban(false);
});
montarFiltroEtiquetas();
aplicarVisualizacao();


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
  const salvo = JSON.parse(ContaHub.dados.getItem(chaveLeitura) ?? '{}');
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
    ContaHub.dados.setItem(chaveLeitura, JSON.stringify(leituraNoticias));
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

function enviarAoKanban(titulo, descricao, url, fonte) {
  const chave = valor => {
    try {
      const limpa = new URL(valor);
      limpa.hash = '';
      for (const nome of [...limpa.searchParams.keys()]) if (/^utm_/i.test(nome)) limpa.searchParams.delete(nome);
      return limpa.href.replace(/\/$/, '');
    } catch { return valor; }
  };
  const repetida = tarefas.some(t => [t.referencia?.url, ...t.links].some(link => link && chave(link) === chave(url)));
  if (repetida && !confirm('Este endereço já está associado a uma tarefa. Criar outra?')) return;
  abrirEditor(null, { titulo, descricao, url, fonte });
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
    botaoNoticia('Enviar ao Kanban', '⊞', () => enviarAoKanban(noticia.titulo, noticia.resumo, noticia.url, noticia.fonte)),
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
    if (norma.url) cartao.append(botaoNoticia('Enviar ao Kanban', '⊞', () => enviarAoKanban(norma.numero, norma.assunto, norma.url, norma.fonte ?? norma.casa)));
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
  const mercado = rota === 'cotacoes' || rota === 'clima';
  const agro = rota === 'agro' || mercado;
  const radar = rota === 'noticias' || rota === 'reforma' || agro;
  radarAtivo = agro ? 'agro' : 'tributario';
  buscar('#area-kanban').hidden = radar;
  buscar('#area-radar').hidden = !radar;
  buscar('#noticias').hidden = rota !== 'noticias' && rota !== 'agro';
  buscar('#reforma').hidden = rota !== 'reforma';
  buscar('#abas-radar').hidden = agro;
  buscar('#indicadores-agro').hidden = rota !== 'agro';
  buscar('#area-cotacoes').hidden = rota !== 'cotacoes';
  buscar('#area-clima').hidden = rota !== 'clima';
  buscar('#noticias').classList.toggle('noticias-agro', rota === 'agro');
  buscar('#titulo-radar').textContent = rota === 'cotacoes' ? 'Central de Cotações'
    : rota === 'clima' ? 'Clima e previsões' : agro ? 'Radar Agro' : 'Radar Tributário';
  document.querySelectorAll('.navegacao a, .abas a').forEach(link => {
    const atual = link.dataset.area
      ? link.dataset.area === (agro ? 'agro' : rota === 'reforma' ? 'legislacao' : radar ? 'radar' : 'kanban')
      : link.hash === '#' + rota;
    if (atual) link.setAttribute('aria-current', 'page');
    else link.removeAttribute('aria-current');
  });
  if (radar && !mercado) {
    pedidoRadar ??= carregarRadar();
    if (dadosRadar) {
      montarOpcoesNoticias();
      reiniciarNoticias();
      if (rota === 'reforma') renderizarNormas();
    }
  }
}

window.addEventListener('hashchange', navegar);
navegar();
atualizarRelogio();
setInterval(atualizarRelogio, 1000);
