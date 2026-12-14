'use strict';

const Kanban = (() => {
  const colunas = ['ideias', 'a-fazer', 'fazendo', 'aguardando', 'concluido'];
  const iniciais = ['FAMATO', 'ADVOCACIA', 'REINO', 'VIDA', 'ESTUDOS', 'LEITURAS'];
  const cores = ['#287653', '#365a91', '#7854a3', '#a15d30', '#18737c', '#795a19'];
  const formatador = new Intl.DateTimeFormat('sv-SE', { timeZone: 'America/Cuiaba' });
  const dia = (agora = new Date()) => formatador.format(agora);
  const somar = (data, dias) => new Date(Date.parse(data + 'T00:00Z') + dias * 86400000).toISOString().slice(0, 10);
  const normal = s => String(s ?? '').normalize('NFD').replace(/\p{Diacritic}/gu, '').toLowerCase().trim();
  const uid = () => globalThis.crypto?.randomUUID?.() ?? Date.now().toString(36) + '-' + Math.random().toString(36).slice(2);
  const texto = s => typeof s === 'string' ? s : '';
  const dataValida = s => /^\d{4}-\d{2}-\d{2}$/.test(s) && Number.isFinite(Date.parse(s)) && somar(s, 0) === s;
  const links = s => [...new Set(String(s ?? '').match(/https?:\/\/[^\s<>"']+/gi) ?? [])]
    .map(url => url.replace(/[.,;!?]+$/, '').replace(/\)+$/, trecho => {
      const abertura = (url.match(/\(/g) ?? []).length;
      const outros = (url.slice(0, -trecho.length).match(/\)/g) ?? []).length;
      return ')'.repeat(Math.min(trecho.length, Math.max(0, abertura - outros)));
    }));

  function etiqueta(catalogo, nome, cor) {
    const existente = catalogo.find(item => normal(item.nome) === normal(nome));
    if (existente) return existente;
    const item = { id: uid(), nome: nome.trim(), cor: cor ?? cores[catalogo.length % cores.length] };
    catalogo.push(item);
    return item;
  }

  function migrar(valor, catalogo = [], instante = new Date().toISOString()) {
    const lista = Array.isArray(valor) ? valor : valor?.tarefas;
    if (!Array.isArray(lista)) throw new Error('Lista de tarefas ausente.');
    for (const nome of iniciais) etiqueta(catalogo, nome);
    const ids = new Set();
    return lista.map(item => {
      if (typeof item?.texto !== 'string' || !item.texto.trim()) throw new Error('Título inválido.');
      if (item.id != null && typeof item.id !== 'string' && typeof item.id !== 'number') throw new Error('Identificador inválido.');
      const id = item.id ?? uid();
      if (ids.has(id)) throw new Error('Identificadores de tarefas repetidos.');
      ids.add(id);
      const etapa = colunas.includes(item.etapa) ? item.etapa : item.concluida ? 'concluido' : 'a-fazer';
      const etiquetas = Array.isArray(item.etiquetas) ? item.etiquetas.slice() : [];
      if (!Array.isArray(item.etiquetas) && texto(item.categoria).trim()) etiquetas.push(etiqueta(catalogo, item.categoria).id);
      const descricao = texto(item.descricao);
      return {
        ...item, id, etapa, descricao, etiquetas: [...new Set(etiquetas)],
        vencimento: dataValida(item.vencimento) ? item.vencimento : '',
        urgente: Boolean(item.urgente), foco: Boolean(item.foco),
        checklist: Array.isArray(item.checklist) ? item.checklist : [],
        links: Array.isArray(item.links) ? item.links : links(descricao),
        criadaEm: item.criadaEm ?? null, alteradaEm: item.alteradaEm ?? null,
        concluidaEm: item.concluidaEm ?? null,
        historico: Array.isArray(item.historico) ? item.historico : [{ data: instante, evento: 'Tarefa migrada' }]
      };
    });
  }

  const campos = { texto: 'Título', descricao: 'Descrição', etapa: 'Coluna', vencimento: 'Prazo', urgente: 'Urgência',
    foco: 'Foco de Hoje', etiquetas: 'Etiquetas', checklist: 'Checklist', links: 'Links' };
  function alterar(anterior, mudancas, evento, instante = new Date().toISOString()) {
    const tarefa = { ...anterior, ...mudancas };
    const mudados = Object.keys(campos).filter(c => JSON.stringify(anterior?.[c]) !== JSON.stringify(tarefa[c]));
    if (anterior && !mudados.length && !evento) return anterior;
    tarefa.id ??= uid();
    tarefa.criadaEm = anterior ? anterior.criadaEm : instante;
    tarefa.alteradaEm = instante;
    const transicao = anterior?.etapa !== tarefa.etapa;
    if (transicao) tarefa.concluidaEm = tarefa.etapa === 'concluido' ? instante : null;
    const rotulo = evento || (!anterior ? 'Tarefa criada'
      : transicao && tarefa.etapa === 'concluido' ? 'Tarefa concluída'
      : transicao && anterior.etapa === 'concluido' ? 'Tarefa reaberta' : 'Tarefa alterada');
    tarefa.historico = [...(anterior?.historico ?? []), {
      data: instante, evento: rotulo + (anterior && mudados.length ? ' · ' + mudados.map(c => campos[c]).join(', ') : '')
    }];
    return tarefa;
  }

  function comparar(a, b) {
    const estabilidade = (a.criadaEm ?? '').localeCompare(b.criadaEm ?? '') || String(a.id).localeCompare(String(b.id));
    if (a.etapa === 'concluido') return (b.concluidaEm ?? '').localeCompare(a.concluidaEm ?? '') || estabilidade;
    return (a.vencimento || '9999-99-99').localeCompare(b.vencimento || '9999-99-99')
      || Number(b.urgente) - Number(a.urgente) || estabilidade;
  }

  function corresponde(t, filtro, hoje) {
    if (filtro === 'todos') return true;
    if (t.etapa === 'concluido') return false;
    return Boolean({
      foco: t.foco, urgente: t.urgente, atraso: t.vencimento && t.vencimento < hoje,
      hoje: t.vencimento === hoje, semana: t.vencimento > hoje && t.vencimento <= somar(hoje, 7)
    }[filtro]);
  }

  function prazo(textoOriginal, hoje) {
    const s = normal(textoOriginal);
    if (/\bsem prazo\b/.test(s)) return {};
    const semLinks = s.replace(/https?:\/\/\S+/g, '').replace(/\b(?:lc|lei|decreto|plp)\s*(?:n[ºo.]?\s*)?\d+\/\d{4}/g, '');
    const expressoes = /\b(?:\d{4}-\d{2}-\d{2}|\d{1,2}\/\d{1,2}(?:\/\d{2,4})?(?![\d/])|dia\s+\d{1,2}|daqui a \d+ dias?|depois de amanha|amanha|hoje|(?:proxim[ao] )?(?:segunda|terca|quarta|quinta|sexta)(?:-feira)?|(?:proximo )?sabado|(?:proximo )?domingo)\b/g;
    const ocorrencias = [...semLinks.replace(/foco de hoje/g, '').matchAll(expressoes)].map(m => m[0]);
    if (!ocorrencias.length) return {};
    if (new Set(ocorrencias).size > 1) return { aviso: 'Há mais de um prazo possível.' };
    const termo = ocorrencias[0];
    const relativos = { hoje: 0, amanha: 1, 'depois de amanha': 2 };
    if (termo in relativos) return { data: somar(hoje, relativos[termo]) };
    if (termo.startsWith('daqui')) {
      const n = Number(termo.match(/\d+/)[0]);
      return n <= 3650 ? { data: somar(hoje, n) } : { aviso: 'Prazo relativo fora do intervalo esperado.' };
    }
    const dias = ['domingo', 'segunda', 'terca', 'quarta', 'quinta', 'sexta', 'sabado'];
    const semana = dias.indexOf(termo.replace(/^proxim[ao] /, '').replace('-feira', ''));
    if (semana >= 0) {
      const atual = new Date(hoje + 'T00:00Z').getUTCDay();
      return { data: somar(hoje, (semana - atual + 7) % 7 || 7) };
    }
    if (termo.startsWith('dia ')) {
      const numero = termo.replace('dia ', '').padStart(2, '0');
      const mes = hoje.slice(0, 7);
      const seguinte = new Date(Date.UTC(Number(hoje.slice(0, 4)), Number(hoje.slice(5, 7)), 1)).toISOString().slice(0, 7);
      const candidata = mes + '-' + numero >= hoje ? mes + '-' + numero : seguinte + '-' + numero;
      return dataValida(candidata) ? { data: candidata, aviso: 'Confirme o mês do prazo informado por dia.' } : { aviso: 'Dia inválido.' };
    }
    let candidata = termo;
    if (termo.includes('/')) {
      const [dd, mm, ano] = termo.split('/');
      candidata = [ano?.length === 2 ? '20' + ano : ano ?? hoje.slice(0, 4), mm.padStart(2, '0'), dd.padStart(2, '0')].join('-');
    }
    return dataValida(candidata) ? { data: candidata, aviso: termo.split('/').length === 2 ? 'Confirme o ano do prazo.' : '' }
      : { aviso: 'Data inválida. Confira o texto original.' };
  }

  function interpretar(entrada, catalogo, etapa, hoje) {
    const conhecidas = new Map(catalogo.map(e => [normal(e.nome), e]));
    let grupo = [];
    let atual;
    const itens = [];
    const linhas = entrada.split(/\r?\n/);
    const lista = linhas.some(l => /^\s*[-*•]|^\s*\d+[.)]\s/.test(l));
    for (const [indice, linha] of linhas.entries()) {
      const limpa = linha.trim();
      if (!limpa) continue;
      const check = limpa.match(/^(?:[-*]\s*)?\[([ xX])\]\s+(.+)/);
      if (check && atual) {
        atual.checklist.push({ id: uid(), texto: check[2], feita: normal(check[1]) === 'x' });
        continue;
      }
      const nomesGrupo = limpa.replace(/[:#*]+$/g, '').split(/\s*[,/|]\s*/).map(s => s.trim());
      const proxima = linhas.slice(indice + 1).find(s => s.trim()) ?? '';
      const podeSerGrupo = /^[A-ZÀ-Ú][A-ZÀ-Ú\d -]{2,}:?$/.test(limpa)
        && (limpa.endsWith(':') || /^\s*(?:[-*•]|\d+[.)])\s+/.test(proxima));
      if (nomesGrupo.every(n => conhecidas.has(normal(n))) || podeSerGrupo) {
        grupo = nomesGrupo;
        atual = null;
        continue;
      }
      const marcador = /^\s*(?:[-*•]|\d+[.)])\s+/.test(linha);
      if (atual && !marcador && (/^\s/.test(linha) || lista || /^(?:obs\.?|descri[cç][aã]o|nota|https?):/i.test(limpa))) {
        atual.descricao = [atual.descricao, limpa].filter(Boolean).join('\n');
        continue;
      }
      let titulo = limpa.replace(/^(?:[-*•]|\d+[.)])\s+/, '');
      const achadas = new Set(grupo);
      const extremidades = titulo.split(/\s+[—–-]\s+|:\s+/);
      for (const lado of [extremidades[0], extremidades.at(-1)]) {
        if (extremidades.length < 2) continue;
        for (const nome of lado.split(/\s*[,/|]\s*/)) if (conhecidas.has(normal(nome))) achadas.add(conhecidas.get(normal(nome)).nome);
      }
      for (const e of catalogo) {
        const escapado = normal(e.nome).replace(/[.*+?^$${}()|[\]\\]/g, '\\$&');
        const teste = new RegExp('(?:^|[#:;|—–]\\s*| -\\s*)' + escapado + '(?=$|\\s*[:;,|—–]| - )');
        if (teste.test(normal(titulo))) achadas.add(e.nome);
      }
      for (const hashtag of titulo.matchAll(/(?:^|\s)#([\p{L}\p{N}_-]+)/gu)) achadas.add(conhecidas.get(normal(hashtag[1]))?.nome ?? hashtag[1]);
      const meta = normal(titulo);
      const data = prazo(titulo, hoje);
      const coluna = meta.match(/\b(?:coluna|status)\s*:\s*(ideias|a fazer|fazendo|aguardando|concluido)\b/)?.[1]?.replace(' ', '-');
      const candidatos = [...achadas];
      const etiquetas = candidatos.map(n => conhecidas.get(normal(n))?.id).filter(Boolean);
      const sugeridas = candidatos.filter(n => !conhecidas.has(normal(n)));
      const partesTitulo = titulo.split(/\s+[—–-]\s+|:\s+/);
      const soEtiquetas = trecho => trecho.split(/\s*[,/|]\s*/).every(n => conhecidas.has(normal(n)) || /^#\S+$/.test(n));
      while (partesTitulo.length > 1 && soEtiquetas(partesTitulo[0])) partesTitulo.shift();
      while (partesTitulo.length > 1 && (soEtiquetas(partesTitulo.at(-1))
        || /^(?:urgente|prioridade|foco de hoje|sem prazo|prazo:|dia |hoje|amanha|depois de amanha|proxim)/.test(normal(partesTitulo.at(-1))))) partesTitulo.pop();
      titulo = partesTitulo.join(' — ');
      atual = { texto: titulo, descricao: '', etiquetas, sugeridas, vencimento: data.data ?? '',
        aviso: data.aviso ?? '', urgente: /\b(?:urgente|prioridade)\b/.test(meta), foco: /\bfoco de hoje\b/.test(meta),
        etapa: coluna ?? etapa, colunaManual: Boolean(coluna), checklist: [], links: links(limpa), original: limpa };
      itens.push(atual);
    }
    for (const item of itens) item.links = [...new Set([...item.links, ...links(item.descricao), ...item.checklist.flatMap(x => links(x.texto))])];
    return itens;
  }

  return { colunas, dia, somar, normal, uid, links, etiqueta, migrar, alterar, comparar, corresponde, prazo, interpretar };
})();
