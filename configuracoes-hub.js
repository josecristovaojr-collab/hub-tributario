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
    const registros = JSON.parse(localStorage.getItem(chaveRelatos));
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
    try { localStorage.setItem(chaveRelatos, JSON.stringify(novos)); }
    catch { avisar('O navegador não conseguiu salvar o relato.'); return; }
    relatos = novos; limparRelato(); renderizarRelatos(); anunciar('Relato salvo neste navegador.');
  });

  const cfg = window.hubConfiguracao ?? {};
  const configurado = /^https:\/\/[a-z0-9]+\.supabase\.co$/.test(cfg.supabaseUrl ?? '')
    && /^sb_publishable_[A-Za-z0-9_-]+$/.test(cfg.publishableKey ?? '');
  const chaveSessao = 'hub-sessao-v1';
  const chavesPrivadas = ['hub-kanban-v2', 'hub-tarefas-v1', 'meu-dia-tarefas-v1', 'hub-cores-colunas-v1',
    'hub-noticias-leitura-v1', 'hub-tema', 'hub-mercado-preferencias-v1', chaveRelatos];
  let sessao, revisao, admin = false;
  const estado = texto => { $('conta-estado').textContent = texto; };
  function persistirSessao(valor) {
    sessao = valor;
    try {
      if (valor) sessionStorage.setItem(chaveSessao, JSON.stringify(valor));
      else sessionStorage.removeItem(chaveSessao);
    } catch {}
  }
  async function api(rota, metodo = 'GET', dados, opcoes = {}) {
    if (!configurado || !/^\/(?:auth|rest)\/v1\//.test(rota)) throw new Error('Integração indisponível.');
    const cabecalhos = { apikey: cfg.publishableKey, 'Content-Type': 'application/json', ...opcoes };
    if (sessao?.access_token) cabecalhos.Authorization = 'Bearer ' + sessao.access_token;
    const r = await fetch(cfg.supabaseUrl + rota, { method: metodo, headers: cabecalhos,
      body: dados === undefined ? undefined : JSON.stringify(dados), redirect: 'error', cache: 'no-store' });
    if (!r.ok) throw new Error('Solicitação recusada (' + r.status + ').');
    return r.status === 204 || r.headers.get('Content-Length') === '0' ? null : r.json();
  }
  async function identificar() {
    if (sessao?.expires_at && sessao.expires_at * 1000 < Date.now() + 60000 && sessao.refresh_token) {
      persistirSessao(await api('/auth/v1/token?grant_type=refresh_token', 'POST', { refresh_token: sessao.refresh_token }));
    }
    const usuario = await api('/auth/v1/user');
    sessao.user = usuario;
    revisao = undefined;
    admin = await api('/rest/v1/rpc/hub_e_administrador', 'POST', {}) === true;
  }
  function mostrarConta(mensagem) {
    $('conta-form').hidden = !configurado || Boolean(sessao?.user);
    $('conta-acoes').hidden = !sessao?.user;
    $('admin-controles').hidden = !admin;
    $('admin-estado').textContent = admin ? 'Administração autenticada.' : 'Operações administrativas disponíveis após configuração e autorização do proprietário.';
    estado(mensagem ?? (!configurado ? 'Sincronização desativada. Os dados permanecem neste navegador.'
      : sessao?.user ? 'Sessão iniciada. A sincronização exige uma ação explícita.' : 'Entre para acessar sua conta.'));
  }
  $('configurar-hub').addEventListener('click', () => {
    renderizarRelatos(); mostrarConta(); $('configuracoes-hub').showModal();
    if (admin) listarConfiguracoes().catch(erro => estado(erro.message));
  });
  const conta = $('conta-form');
  conta.addEventListener('submit', async evento => {
    evento.preventDefault();
    try {
      persistirSessao(await api('/auth/v1/token?grant_type=password', 'POST',
        { email: conta.elements.email.value.trim(), password: conta.elements.senha.value }));
      await identificar(); mostrarConta();
      if (admin) await listarConfiguracoes();
    } catch (erro) { persistirSessao(null); admin = false; mostrarConta(erro.message); }
    finally { conta.elements.senha.value = ''; }
  });
  $('conta-recuperar').addEventListener('click', async () => {
    if (!conta.elements.email.reportValidity()) return;
    try {
      const retorno = location.origin + location.pathname;
      await api('/auth/v1/recover?redirect_to=' + encodeURIComponent(retorno), 'POST', { email: conta.elements.email.value.trim() });
      estado('Se a conta existir, o serviço enviará as instruções de recuperação.');
    } catch (erro) { estado(erro.message); }
  });
  $('conta-sair').addEventListener('click', async () => {
    try { await api('/auth/v1/logout', 'POST'); } catch {}
    persistirSessao(null); admin = false; revisao = undefined; mostrarConta();
  });
  const caminhoPrivado = () => '/rest/v1/hub_dados_privados?usuario=eq.' + encodeURIComponent(sessao.user.id);
  const capturar = () => Object.fromEntries(chavesPrivadas.flatMap(chave => {
    const valor = localStorage.getItem(chave); return valor === null ? [] : [[chave, valor]];
  }));
  $('conta-enviar').addEventListener('click', async () => {
    if (!sessao?.user) return;
    try {
      const [existe] = await api(caminhoPrivado() + '&select=revisao');
      if (existe && revisao !== existe.revisao) {
        estado('A conta já tem dados ou foi atualizada em outro dispositivo. Importe a versão atual antes de enviar.');
        return;
      }
      if (!confirm('Enviar as tarefas, os relatos e as preferências deste navegador para sua conta privada?')) return;
      const dados = { dados: capturar(), alterado_em: new Date().toISOString(), revisao: (revisao ?? 0) + 1 };
      const retorno = existe
        ? await api(caminhoPrivado() + '&revisao=eq.' + revisao, 'PATCH', dados, { Prefer: 'return=representation' })
        : await api('/rest/v1/hub_dados_privados', 'POST', { ...dados, usuario: sessao.user.id }, { Prefer: 'return=representation' });
      if (!retorno?.length) { estado('Outra sessão atualizou os dados. Nenhuma versão foi sobrescrita.'); return; }
      revisao = retorno[0].revisao; estado('Versão enviada e confirmada pelo servidor.');
    } catch (erro) { estado(erro.message); }
  });
  $('conta-baixar').addEventListener('click', async () => {
    if (!sessao?.user) return;
    try {
      const [nuvem] = await api(caminhoPrivado() + '&select=revisao,dados');
      if (!nuvem) { estado('A conta ainda não possui dados sincronizados.'); return; }
      const entradas = Object.entries(nuvem.dados);
      if (entradas.some(([k, v]) => !chavesPrivadas.includes(k) || typeof v !== 'string')) throw new Error('Formato da cópia incompatível.');
      for (const [k, v] of entradas) if (k !== 'hub-tema') JSON.parse(v);
      const anterior = capturar();
      const divergente = entradas.some(([k, v]) => anterior[k] !== undefined && anterior[k] !== v);
      if (!confirm('Importar a versão da conta neste navegador?' + (divergente ? ' Os dados locais diferentes serão copiados antes da importação.' : ''))) return;
      localStorage.setItem('hub-sincronizacao-copia-' + Date.now(), JSON.stringify(anterior));
      const alteradas = [];
      try {
        for (const [k, v] of entradas) { localStorage.setItem(k, v); alteradas.push(k); }
      } catch (erro) {
        for (const k of alteradas) if (Object.hasOwn(anterior, k)) localStorage.setItem(k, anterior[k]); else localStorage.removeItem(k);
        throw erro;
      }
      sessionStorage.setItem('hub-revisao-' + sessao.user.id, String(nuvem.revisao));
      revisao = nuvem.revisao;
      estado('Dados importados. Recarregue a página para usá-los.');
    } catch (erro) { estado(erro.message); }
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
  if (configurado) {
    try { sessao = JSON.parse(sessionStorage.getItem(chaveSessao)); } catch {}
    const retorno = new URLSearchParams(location.hash.slice(1));
    if (retorno.get('type') === 'recovery' && retorno.get('access_token')) {
      const acesso = retorno.get('access_token');
      history.replaceState(null, '', '#kanban');
      persistirSessao({ access_token: acesso, refresh_token: retorno.get('refresh_token') });
      $('configuracoes-hub').showModal();
      conta.hidden = true;
      estado('Defina uma nova senha no formulário abaixo.');
      const form = el('form'), senha = el('input');
      senha.type = 'password'; senha.minLength = 12; senha.required = true;
      senha.autocomplete = 'new-password'; senha.setAttribute('aria-label', 'Nova senha');
      const gravar = el('button', 'Definir nova senha'); gravar.type = 'submit';
      form.append(senha, gravar); $('conta-estado').after(form);
      form.addEventListener('submit', async evento => {
        evento.preventDefault();
        try { await api('/auth/v1/user', 'PUT', { password: senha.value }); form.remove(); persistirSessao(null); mostrarConta('Senha atualizada. Entre novamente.'); }
        catch (erro) { estado(erro.message); }
        finally { senha.value = ''; }
      });
    } else if (sessao?.access_token) identificar().then(() => {
      const salva = sessionStorage.getItem('hub-revisao-' + sessao.user.id);
      if (salva !== null) revisao = Number(salva);
      mostrarConta();
    }).catch(() => { persistirSessao(null); mostrarConta(); });
    else mostrarConta();
  } else mostrarConta();
})();
