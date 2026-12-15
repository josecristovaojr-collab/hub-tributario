'use strict';

// A identidade é confirmada pelo Auth antes de abrir o espaço privado desta aba.
const ContaHub = (() => {
  const { supabaseUrl, publishableKey } = window.hubConfiguracao;
  const chave = 'hub-sessao-v2';
  const habilitada = location.protocol === 'https:' || location.hostname === '127.0.0.1' || location.hostname === 'localhost';
  const parametros = new URLSearchParams(location.hash.slice(1));
  const recuperacao = parametros.get('type') === 'recovery' ? parametros.get('access_token') : null;
  if (parametros.has('access_token') || parametros.has('error_description')) history.replaceState(null, '', location.pathname + '#kanban');
  let sessao, usuario, renovando, encerrada = false, mensagem = '';
  const prefixo = () => usuario ? 'hub-conta:' + usuario.id + ':' : '';
  const dados = {
    getItem: k => localStorage.getItem(prefixo() + k),
    setItem: (k,v) => localStorage.setItem(prefixo() + k,v),
    removeItem: k => localStorage.removeItem(prefixo() + k)
  };
  function reiniciar() {
    document.body.hidden = true;
    location.reload();
  }
  function limpar() {
    encerrada = true;
    sessao = null;
    sessionStorage.removeItem(chave);
  }
  function salvar(s) {
    if (!s?.access_token || !s.refresh_token || encerrada) throw Error('Sessão inválida.');
    sessao = { access_token:s.access_token, refresh_token:s.refresh_token,
      expires_at:s.expires_at || Math.floor(Date.now()/1000) + s.expires_in };
    sessionStorage.setItem(chave, JSON.stringify(sessao));
  }
  async function chamar(rota, metodo, corpo, extra, token) {
    if (!habilitada || !/^\/(auth|rest)\/v1\//.test(rota)) throw Error('Use o Hub publicado para entrar.');
    const headers = { apikey:publishableKey, 'Content-Type':'application/json', ...extra };
    if (token) headers.Authorization = 'Bearer ' + token;
    let r;
    try {
      r = await fetch(supabaseUrl + rota, { method:metodo, headers, redirect:'error', cache:'no-store',
        referrerPolicy:'no-referrer', signal:AbortSignal.timeout(15000),
        body:corpo === undefined ? undefined : JSON.stringify(corpo) });
    } catch { throw Error('Sem conexão com o serviço. Tente novamente.'); }
    if (!r.ok) {
      const aviso = r.status === 409 ? 'Outra sessão já gravou uma versão. Importe a cópia da conta antes de enviar.'
        : r.status === 429 ? 'Aguarde alguns minutos antes de tentar novamente.'
        : 'Solicitação recusada (' + r.status + '). Confira o acesso ou entre novamente.';
      throw Object.assign(Error(aviso), { status:r.status });
    }
    const texto = await r.text();
    return texto ? JSON.parse(texto) : null;
  }
  async function renovar() {
    if (sessao && sessao.expires_at * 1000 <= Date.now() + 60000) {
      renovando ??= chamar('/auth/v1/token?grant_type=refresh_token','POST',{refresh_token:sessao.refresh_token})
        .then(s => {
          if (usuario && s.user?.id !== usuario.id) throw Object.assign(Error('Sessão alterada.'),{status:401});
          salvar(s);
        }).finally(() => { renovando = null; });
      await renovando;
    }
  }
  async function api(rota, metodo='GET', corpo, extra={}) {
    if (encerrada) throw Error('Sessão encerrada.');
    try {
      if (sessao) await renovar();
      if (usuario && !sessao) throw Error('Entre novamente.');
      return await chamar(rota, metodo, corpo, extra, sessao?.access_token);
    } catch (e) {
      if (usuario && (e.status === 401 || (e.status === 400 && sessao?.expires_at * 1000 < Date.now()+60000))) {
        limpar(); reiniciar();
      }
      throw e;
    }
  }
  async function entrar(email,password) {
    const s = await chamar('/auth/v1/token?grant_type=password','POST',{email,password});
    salvar(s);
    reiniciar();
  }
  async function sair() {
    document.body.hidden = true;
    const token = sessao?.access_token;
    limpar();
    try { await chamar('/auth/v1/logout?scope=local','POST',undefined,{},token); }
    catch { sessionStorage.setItem('hub-aviso','Sessão local encerrada. O serviço não confirmou a revogação remota.'); }
    finally { reiniciar(); }
  }
  async function redefinir(password) {
    await chamar('/auth/v1/user','PUT',{password},{},recuperacao);
    await chamar('/auth/v1/logout?scope=local','POST',undefined,{},recuperacao).catch(()=>{});
    sessionStorage.setItem('hub-aviso','Senha atualizada. Entre novamente.');
    reiniciar();
  }
  async function iniciar() {
    try {
      mensagem = sessionStorage.getItem('hub-aviso') || '';
      sessionStorage.removeItem('hub-aviso');
      if (recuperacao) sessionStorage.removeItem(chave);
      if (habilitada) sessao = JSON.parse(sessionStorage.getItem(chave));
      if (sessao?.access_token) {
        const u = await api('/auth/v1/user');
        if (!u?.id || !/^[a-f0-9-]{36}$/i.test(u.id)) throw Error('Usuário inválido.');
        usuario = u;
      }
    } catch (e) {
      sessao = null;
      try { sessionStorage.removeItem(chave); } catch {}
      mensagem = 'Não foi possível validar a sessão. Entre novamente. Os dados de conta estão preservados.';
    }
    try { document.documentElement.dataset.tema = dados.getItem('hub-tema') === 'claro' ? 'claro' : 'escuro'; } catch {}
    if (usuario) {
      const verificar = async () => {
        if (encerrada || document.hidden) return;
        try { await renovar(); } catch (e) {
          if ([400,401].includes(e.status) || Date.now() >= sessao?.expires_at*1000) { limpar(); reiniciar(); }
        }
      };
      setInterval(verificar, 30000);
      document.addEventListener('visibilitychange', verificar);
    }
    window.addEventListener('pageshow', e => { if (e.persisted) reiniciar(); });
    for (const nome of ['hub','mercado','configuracoes-hub']) {
      await new Promise((ok,erro) => {
        const script = document.createElement('script');
        script.onload = ok; script.onerror = erro;
        script.src = nome + '.js?v=conta15';
        document.head.append(script);
      });
    }
    document.body.hidden = false;
  }
  return { iniciar, dados, api, entrar, sair, redefinir, reiniciar, habilitada,
    recuperacao:Boolean(recuperacao), get usuario(){return usuario;}, get mensagem(){return mensagem;} };
})();
ContaHub.iniciar().catch(() => {
  document.body.replaceChildren(document.createTextNode('Falha ao iniciar o Hub. Atualize a página.'));
  document.body.hidden = false;
});
