'use strict';

(() => {
  const $ = id => document.getElementById(id);
  const el = (tag, texto) => Object.assign(document.createElement(tag), { textContent: texto ?? '' });
  function botao(rotulo, agir) {
    const b = el('button', rotulo);
    b.type = 'button';
    b.addEventListener('click', agir);
    return b;
  }
  const estados = ['Registrado', 'Em análise', 'Em andamento', 'Resolvido'];
  const chaveRelatos = 'hub-relatos-v1';
  let relatos = [];
  let editando;
  try {
    const registros = JSON.parse(ContaHub.dados.getItem(chaveRelatos));
    if (Array.isArray(registros)) relatos = registros;
  } catch {}
  const formulario = $('relato-form');
  for (const status of estados) {
    formulario.elements.status.add(new Option(status));
    $('relato-filtro').add(new Option(status));
  }
  function limparRelato() { editando = null; formulario.reset(); }
  function copiaRelato(r) {
    return [r.titulo, 'Módulo: ' + r.modulo, 'Tipo: ' + r.tipo, 'Status: ' + r.status, r.descricao,
      r.observacoes && 'Observações: ' + r.observacoes, r.tecnica && 'Informações técnicas: ' + r.tecnica].filter(Boolean).join('\n\n');
  }
  function renderizarRelatos() {
    const busca = normalizar($('relato-pesquisa').value);
    const status = $('relato-filtro').value;
    const caixa = $('relatos-lista');
    caixa.replaceChildren();
    for (const r of relatos.filter(r => (!status || r.status === status)
      && normalizar(copiaRelato(r)).includes(busca))) {
      const item = el('article');
      item.append(el('strong', r.titulo), el('p', r.modulo + ' · ' + r.status + ' · ' + r.data.slice(0, 10)),
        botao('Editar relato', () => {
          editando = r.id;
          for (const campo of formulario.elements) if (campo.name) campo.value = r[campo.name] ?? '';
          formulario.elements.titulo.focus();
        }), botao('Copiar relato', async () => {
          try { await navigator.clipboard.writeText(copiaRelato(r)); anunciar('Relato copiado.'); }
          catch {
            const texto = el('textarea');
            texto.value = copiaRelato(r); texto.readOnly = true;
            item.append(texto); texto.select();
          }
        }));
      caixa.append(item);
    }
  }
  $('relato-pesquisa').addEventListener('input', renderizarRelatos);
  $('relato-filtro').addEventListener('change', renderizarRelatos);
  $('relato-novo').addEventListener('click', limparRelato);
  formulario.addEventListener('submit', evento => {
    evento.preventDefault();
    const valores = Object.fromEntries(new FormData(formulario));
    if (!valores.titulo.trim() || !valores.descricao.trim()) return;
    const anterior = relatos.find(r => r.id === editando);
    const registro = { ...valores, id: editando ?? Kanban.uid(), data: anterior?.data ?? new Date().toISOString() };
    const novos = [registro, ...relatos.filter(r => r.id !== registro.id)];
    try { ContaHub.dados.setItem(chaveRelatos, JSON.stringify(novos)); }
    catch { avisar('O navegador não conseguiu salvar o relato.'); return; }
    relatos = novos; limparRelato(); renderizarRelatos(); anunciar('Relato salvo neste navegador.');
  });

  const { dados: armazenamento, usuario, api } = ContaHub;
  const chaves = ['hub-kanban-v2','hub-noticias-leitura-v1','hub-tema','hub-mercado-preferencias-v1',chaveRelatos];
  let admin = false, ocupado = false;
  const estado = texto => { $('conta-estado').textContent = texto; };
  const conta = $('conta-form'), painel = $('configuracoes-hub');
  const nome = usuario?.email || usuario?.id;
  const contaDetalhes = conta.closest('details');
  function mostrarConta() {
    conta.hidden = !ContaHub.habilitada || Boolean(usuario) || ContaHub.recuperacao;
    $('conta-acoes').hidden = !usuario;
    $('admin-controles').hidden = !admin;
    $('admin-estado').textContent = admin ? 'Administração autenticada. Configurações ativas são públicas.'
      : 'Somente administradores autorizados podem configurar as fontes.';
    $('conta-identidade').textContent = usuario ? 'Conta · ' + nome : 'Espaço local sem conta';
    $('configurar-hub').title = usuario ? 'Configurações · ' + nome : 'Configurações · Local';
    $('conta-restaurar').hidden = !usuario || !armazenamento.getItem('copia');
    $('conta-legado').hidden = !admin;
  }
  $('configurar-hub').addEventListener('click', () => {
    renderizarRelatos(); mostrarConta(); painel.showModal();
    if (admin) listarConfiguracoes().catch(e => estado(e.message));
  });
  conta.addEventListener('submit', async evento => {
    evento.preventDefault();
    const b = conta.querySelector('[type=submit]');
    if (b.disabled) return;
    b.disabled = true;
    try { await ContaHub.entrar(conta.elements.email.value.trim(), conta.elements.senha.value); }
    catch (e) { estado(e.message); b.disabled = false; }
    finally { conta.elements.senha.value = ''; }
  });
  $('conta-recuperar').onclick = async () => {
    if (!conta.elements.email.reportValidity()) return;
    try {
      await api('/auth/v1/recover?redirect_to=' + encodeURIComponent('https://josecristovaojr-collab.github.io/hub-tributario/'), 'POST', {email:conta.elements.email.value.trim()});
      estado('Se a conta existir, o serviço enviará as instruções de recuperação.');
    } catch (e) { estado(e.message); }
  };
  $('conta-sair').onclick = ContaHub.sair;
  const caminho = '/rest/v1/hub_dados_privados?usuario=eq.' + encodeURIComponent(usuario?.id);
  function capturar(origem = armazenamento) {
    return Object.fromEntries(chaves.flatMap(k => {
      const v = origem.getItem(k); return v === null ? [] : [[k,v]];
    }));
  }
  function validar(dados) {
    if (!dados || typeof dados !== 'object' || Array.isArray(dados)) throw Error('Cópia inválida.');
    for (const [k,v] of Object.entries(dados)) {
      if (!chaves.includes(k) || typeof v !== 'string') throw Error('Cópia incompatível.');
      if (k === 'hub-tema' && ['claro','escuro'].includes(v)) continue;
      const x = JSON.parse(v);
      if (!x || typeof x !== 'object' || (k === chaveRelatos) !== Array.isArray(x) ||
          (k === 'hub-kanban-v2' && (x.versao !== 2 || ![x.tarefas,x.etiquetas,x.lixeira].every(Array.isArray)))) throw Error('Dados incompatíveis. Nada foi importado.');
    }
  }
  const revisao = () => Number(armazenamento.getItem('revisao') || 0);
  function substituir(dados, versao, aviso) {
    validar(dados);
    if (!confirm(aviso + ' A versão local desta conta ficará disponível em Restaurar cópia.')) return;
    const antes = capturar(), r = revisao();
    armazenamento.setItem('copia', JSON.stringify({ dados:antes, revisao:r }));
    function aplicar(conjunto, rev) {
      for (const k of chaves) armazenamento.removeItem(k);
      for (const [k,v] of Object.entries(conjunto)) armazenamento.setItem(k,v);
      armazenamento.setItem('revisao', String(rev));
    }
    try { aplicar(dados,versao); }
    catch (e) { aplicar(antes,r); throw e; }
    ContaHub.reiniciar();
  }
  function operacao(id, acao) {
    $(id).onclick = async () => {
      if (!usuario || ocupado) return;
      ocupado = true;
      try {
        const inicial = JSON.stringify(capturar()), rev = revisao();
        await acao(() => {
          if (inicial !== JSON.stringify(capturar()) || rev !== revisao()) throw Error('Os dados locais mudaram. Revise antes de tentar novamente.');
        }, rev);
      } catch (e) { estado(e.message); }
      finally { ocupado = false; }
    };
  }
  operacao('conta-enviar',async (conferir, rev) => {
    const [existe] = await api(caminho + '&select=revisao');
    conferir();
    if ((existe?.revisao ?? 0) !== rev) throw Error('Conflito de versões. Importe a versão da conta antes de enviar. Nada foi sobrescrito.');
    const dados = capturar();
    validar(dados);
    if (!Object.keys(dados).length) throw Error('Não há dados desta conta para enviar.');
    if (!confirm('Enviar somente os dados de ' + nome + ' e substituir a versão na nuvem?')) return;
    const corpo = {dados, revisao:rev+1, alterado_em:new Date().toISOString()};
    const retorno = await api(existe ? caminho + '&revisao=eq.' + rev : '/rest/v1/hub_dados_privados',
      existe ? 'PATCH' : 'POST', existe ? corpo : {...corpo,usuario:usuario.id}, {Prefer:'return=representation'});
    if (retorno?.[0]?.revisao !== rev+1) throw Error('Conflito de versões. Nenhuma versão foi sobrescrita.');
    if (revisao() === rev) armazenamento.setItem('revisao',String(rev+1));
    estado('Envio confirmado. Versão ' + (rev+1) + '.');
  });
  operacao('conta-baixar', async conferir => {
    const [nuvem] = await api(caminho + '&select=revisao,dados');
    if (!nuvem) throw Error('A conta ainda não possui dados sincronizados.');
    conferir();
    substituir(nuvem.dados,nuvem.revisao,'Importar a versão ' + nuvem.revisao + ' de ' + nome + '?');
  });
  operacao('conta-restaurar',async () => {
    const anterior = JSON.parse(armazenamento.getItem('copia'));
    substituir(anterior.dados,anterior.revisao,'Restaurar a cópia anterior neste navegador?');
  });
  operacao('conta-legado',async () => {
    if (!admin || await api('/rest/v1/rpc/hub_e_administrador','POST',{}) !== true) return;
    const dados = capturar(localStorage);
    if (!Object.keys(dados).length) throw Error('Espaço local vazio.');
    substituir(dados,revisao(),'Copiar o espaço sem conta para ' + nome + ' neste navegador? Faça isso somente se todos os dados forem seus. O original permanece no espaço sem conta. Nenhum envio será feito.');
  });
  async function listarConfiguracoes() {
    if (!admin) return;
    const caixa = $('admin-fontes');
    const itens = await api('/rest/v1/hub_configuracoes?order=id.desc&limit=50');
    caixa.replaceChildren();
    for (const x of itens) {
      const linha = el('p', (x.dados.nome ?? x.dados.texto) + ' · ' + (x.ativo ? 'Ativa' : 'Inativa'));
      if (x.tipo === 'fonte' && conectores.has(x.dados.url)) {
        linha.append(document.createTextNode(' · ' + x.dados.url), botao('Editar fonte', () => {
          formFonte.elements.url.value = x.dados.url;
          formFonte.elements.nome.value = x.dados.nome;
          formFonte.elements.habilitada.checked = x.dados.habilitada === true;
          for (const campo of formFonte.elements.categoria) campo.checked = x.dados.categorias?.includes(campo.value);
          formFonte.elements.nome.focus();
        }));
      }
      if (x.tipo === 'diretriz') {
        linha.append(document.createTextNode(' · ' + x.dados.categoria + ' · ' + (x.dados.acao || 'priorizar') + ' · ' + x.dados.expressoes.join(', ')),
          botao('Usar como nova versão', () => {
            const c = $('admin-diretriz').elements;
            c.texto.value = x.dados.texto;
            c.expressoes.value = x.dados.expressoes.join('\n');
            c.categoria.value = x.dados.categoria;
            c.acao.value = x.dados.acao || 'priorizar';
            c.texto.focus();
          }));
      }
      linha.append(botao(x.ativo ? 'Desativar' : 'Ativar', async () => {
        try { await api('/rest/v1/hub_configuracoes?id=eq.' + Number(x.id), 'PATCH', { ativo: !x.ativo }); await listarConfiguracoes(); }
        catch (erro) { estado(erro.message); }
      }));
      caixa.append(linha);
    }
  }
  const conectores = new Map([
    ['https://www2.camara.gov.br/agencia-app/agenciaCamaraRSS/ECONOMIA', ['Agência Câmara', 'RSS']],
    ['https://www12.senado.leg.br/noticias/rss.xml', ['Agência Senado', 'RSS']],
    ['https://www.contabeis.com.br/rss/noticias/', ['Portal Contábeis', 'RSS']],
    ['https://www.gov.br/receitafederal/pt-br/assuntos/noticias/RSS', ['Receita Federal', 'RSS']],
    ['https://www.jota.info/feed', ['JOTA', 'RSS']],
    ['https://conjur.com.br/feed/', ['ConJur', 'RSS']],
    ['https://www.gov.br/fazenda/pt-br/assuntos/noticias', ['Ministério da Fazenda', 'Página pública']],
    ['https://www.noticiasagricolas.com.br/noticias/agronegocio.json', ['Notícias Agrícolas', 'JSON']],
    ['https://www.gov.br/conab/pt-br/assuntos/noticias', ['Conab', 'Página pública']],
    ['https://www.gov.br/agricultura/pt-br/assuntos/noticias', ['MAPA', 'Página pública']],
    ['https://www.cgibs.gov.br/noticias', ['CGIBS', 'Página pública']],
    ['https://agenciabrasil.ebc.com.br/rss/economia/feed.xml', ['Agência Brasil', 'RSS']],
  ]);
  const formFonte = $('admin-fonte');
  for (const [url, [nome, metodo]] of conectores) formFonte.elements.url.add(new Option(nome + ' · ' + metodo, url));
  function nomeFonte() {
    formFonte.elements.nome.value = conectores.get(formFonte.elements.url.value)?.[0] ?? '';
  }
  nomeFonte();
  formFonte.elements.url.addEventListener('change', nomeFonte);
  formFonte.addEventListener('submit', async evento => {
    evento.preventDefault();
    if (!admin) return;
    const campos = formFonte.elements;
    const url = campos.url.value;
    if (!conectores.has(url)) return;
    try {
      await api('/rest/v1/hub_configuracoes', 'POST', {
        tipo: 'fonte', ativo: true, dados: { url, nome: campos.nome.value.trim(), metodo: conectores.get(url)[1],
          habilitada: campos.habilitada.checked, categorias: new FormData(formFonte).getAll('categoria') }
      });
      await listarConfiguracoes();
    } catch (erro) { estado(erro.message); }
  });
  $('admin-diretriz').addEventListener('submit', async evento => {
    evento.preventDefault();
    if (!admin) return;
    const campos = evento.currentTarget.elements;
    const texto = campos.texto.value.trim();
    const expressoes = campos.expressoes.value.split(/\r?\n/).map(v => v.trim()).filter(Boolean);
    if (!texto || !expressoes.length || expressoes.some(t => t.length < 5)) {
      campos.expressoes.setCustomValidity('Informe expressões com pelo menos cinco caracteres.');
      campos.expressoes.reportValidity();
      campos.expressoes.oninput = () => campos.expressoes.setCustomValidity('');
      return;
    }
    try {
      await api('/rest/v1/hub_configuracoes', 'POST', {
        tipo: 'diretriz', ativo: false, dados: { texto, expressoes, categoria: campos.categoria.value, acao: campos.acao.value }
      });
      evento.target.reset(); await listarConfiguracoes();
    } catch (erro) { estado(erro.message); }
  });
  mostrarConta();
  estado(ContaHub.mensagem || (usuario ? 'Sincronização manual. Envie neste dispositivo e importe no outro.'
    : ContaHub.habilitada ? 'Os dados sem conta ficam neste navegador e são visíveis para quem usar este perfil. Entrar abre um espaço separado.'
    : 'Para entrar, acesse o Hub publicado.'));
  if (usuario) {
    api('/rest/v1/rpc/hub_e_administrador','POST',{}).then(ok => {
      admin = ok === true; mostrarConta();
      if (admin && painel.open) return listarConfiguracoes();
    }).catch(() => { $('admin-estado').textContent = 'Não foi possível validar a administração.'; });
  }
  if (ContaHub.recuperacao || ContaHub.mensagem) {
    contaDetalhes.open = true;
    painel.showModal();
  }
  if (ContaHub.recuperacao) {
    estado('Defina a nova senha desta conta.');
    const form = el('form'), senha = el('input');
    senha.type='password'; senha.minLength=12; senha.required=true; senha.autocomplete='new-password';
    senha.setAttribute('aria-label','Nova senha');
    const gravar = el('button','Definir nova senha'); gravar.type='submit';
    form.append(senha,gravar); $('conta-estado').after(form);
    form.onsubmit = async e => {
      e.preventDefault(); gravar.disabled = true;
      try { await ContaHub.redefinir(senha.value); } catch (erro) { estado(erro.message); }
      finally { senha.value=''; gravar.disabled=false; }
    };
  }
})();
