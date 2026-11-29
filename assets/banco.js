'use strict';

/* Login (só senha) e acesso ao banco, usados pelas duas páginas.
   Quem protege os dados são o Supabase Auth e as políticas de supabase.sql. */
const INOVI = (() => {
  const $ = id => document.getElementById(id);
  let cliente;

  function mensagem(texto) {
    const el = $('msgLogin');
    el.textContent = texto;
    el.hidden = !texto;
  }

  function mostrarApp(liberado) {
    $('telaLogin').hidden = liberado;
    $('appConteudo').hidden = !liberado;
  }

  function mostrarSenha(visivel) {
    $('inputSenha').type = visivel ? 'text' : 'password';
    $('btnOlho').setAttribute('aria-pressed', visivel);
    $('btnOlho').setAttribute('aria-label', visivel ? 'Ocultar senha' : 'Mostrar senha');
  }

  // o Supabase devolve o erro no resultado; aqui ele vira exceção
  async function conferir(consulta) {
    const { data, error } = await consulta;
    if (error) throw error;
    return data;
  }

  async function iniciar(aoEntrar) {
    const botao = $('btnEntrar');
    $('btnOlho').addEventListener('click', () => mostrarSenha($('inputSenha').type === 'password'));
    if (!window.supabase) return mensagem('Não foi possível conectar. Verifique a internet e recarregue a página.');
    if (CONFIG.url.includes('SEU-PROJETO')) return mensagem('Falta configurar o Supabase em assets/config.js.');

    // o acesso vale apenas enquanto a aba estiver aberta
    cliente = window.supabase.createClient(CONFIG.url, CONFIG.chave, { auth: { storage: window.sessionStorage } });

    const entrar = () => { mostrarApp(true); if (aoEntrar) aoEntrar(); };

    $('formLogin').addEventListener('submit', async ev => {
      ev.preventDefault();
      mensagem('');
      botao.disabled = true;
      const { error } = await cliente.auth.signInWithPassword({ email: CONFIG.usuario, password: $('inputSenha').value });
      $('inputSenha').value = '';
      mostrarSenha(false);
      botao.disabled = false;
      if (!error) return entrar();
      mensagem(error.status === 429
        ? 'Muitas tentativas. Aguarde alguns minutos.'
        : error.code === 'invalid_credentials'
          ? 'Senha incorreta. Tente de novo.'
          : 'Não foi possível entrar. Verifique a internet.');
    });

    $('btnSair').addEventListener('click', async () => {
      await cliente.auth.signOut({ scope: 'local' });
      location.reload(); // apaga da tela os dados da sessão
    });

    const { data } = await cliente.auth.getSession();
    botao.disabled = false;
    if (data.session) entrar();
  }

  async function salvarContrato({ formasPagamento, dataEmissao, ...campos }) {
    await conferir(cliente.from('contratos').insert({ ...campos, formas_pagamento: formasPagamento, data_emissao: dataEmissao }));
  }

  async function listarContratos() {
    const linhas = await conferir(cliente.from('contratos').select('*').order('criado_em', { ascending: false }).limit(200));
    return linhas.map(l => ({ ...l, formasPagamento: l.formas_pagamento, dataEmissao: l.data_emissao }));
  }

  async function apagarContratos() {
    await conferir(cliente.from('contratos').delete().not('id', 'is', null));
  }

  return { iniciar, salvarContrato, listarContratos, apagarContratos };
})();
