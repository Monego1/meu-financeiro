// Autenticação e dados financeiros na nuvem (versão 3.2).
// A chave publishable é pública. Nunca usar service_role/secret aqui.
(function () {
  'use strict';
  const URL = 'https://sqryqgdplpdtezxlbfhb.supabase.co';
  const PUBLISHABLE_KEY = 'sb_publishable_cLmoY-editPuTe6CnrYnkA_NXgaO-dH';
  const login = $('loginScreen'), app = $('financeApp');
  const status = $('loginStatus'), retry = $('authRetry');
  let client, epoch = 0, pending = null, active = null;
  let signingIn = false, signingOut = false;

  function message(text, error = false) {
    status.textContent = text;
    status.classList.toggle('error', error);
  }
  function busy(value) {
    for (const id of ['loginEmail', 'loginPassword', 'loginSubmit', 'authRetry']) {
      $(id).disabled = value;
    }
    $('loginSubmit').textContent = value ? 'Aguarde…' : 'Entrar';
  }
  function lock() {
    app.hidden = true;
    app.inert = true;
    login.hidden = false;
    if (active || data) deactivateLocalData();
    active = null;
    $('userEmail').textContent = '';
    $('loginPassword').value = '';
  }
  function errorMessage(error) {
    if (error?.financeMessage) return error.financeMessage;
    if (/invalid login credentials/i.test(error?.message || '')) return 'E-mail ou senha incorretos.';
    if (/email not confirmed/i.test(error?.message || '')) return 'Este e-mail ainda não foi confirmado.';
    if (error?.status === 429) return 'Muitas tentativas. Aguarde um pouco e tente novamente.';
    return 'Não foi possível autenticar. Verifique sua conexão e tente novamente.';
  }
  function sessionChanged(session) {
    if (signingOut && session) return;
    const expected = session?.user?.id;
    if (!expected) {
      ++epoch;
      pending = null;
      lock();
      retry.hidden = true;
      if (!signingIn && !signingOut) {
        busy(false);
        message('Informe seu e-mail e sua senha.');
      }
      return;
    }
    if (active === expected || pending === expected) return;
    const ticket = ++epoch;
    pending = expected;
    lock();
    busy(true);
    retry.hidden = true;
    message('Verificando sua sessão…');
    // Não chamar métodos de Auth diretamente dentro do callback do SDK.
    setTimeout(async () => {
      try {
        const { data: result, error } = await client.auth.getUser();
        if (ticket !== epoch) return;
        if (error || !result?.user || result.user.id !== expected) {
          throw error || new Error('Identidade não validada');
        }
        message('Carregando seu espaço financeiro…');
        const {context,snapshot} = await FinanceCloud.open(client,result.user.id,()=>ticket===epoch);
        if (ticket !== epoch) return;
        activateCloudData(context,snapshot);
        pending = null;
        active = result.user.id;
        $('userEmail').textContent = result.user.email || 'Conta conectada';
        $('loginPassword').value = '';
        login.hidden = true;
        app.inert = false;
        app.hidden = false;
        message('');
        busy(false);
      } catch (error) {
        if (ticket !== epoch) return;
        pending = null;
        lock();
        busy(false);
        retry.hidden = false;
        message(errorMessage(error), true);
      }
    }, 0);
  }

  $('loginForm').addEventListener('submit', async e => {
    e.preventDefault();
    if (!client || signingIn || signingOut || pending) return;
    signingIn = true;
    busy(true);
    retry.hidden = true;
    message('Entrando…');
    try {
      const { data: result, error } = await client.auth.signInWithPassword({
        email: $('loginEmail').value.trim(),
        password: $('loginPassword').value
      });
      if (error || !result?.session) throw error || new Error('Sessão ausente');
      sessionChanged(result.session);
    } catch (error) {
      lock();
      busy(false);
      message(errorMessage(error), true);
    } finally {
      $('loginPassword').value = '';
      signingIn = false;
    }
  });

  retry.addEventListener('click', async () => {
    if (!client || pending || signingIn || signingOut) return;
    busy(true);
    message('Verificando sua sessão…');
    try {
      const { data: result, error } = await client.auth.getSession();
      if (error) throw error;
      sessionChanged(result.session);
    } catch (error) {
      busy(false);
      message(errorMessage(error), true);
    }
  });

  $('logout').addEventListener('click', async () => {
    if (!client || signingOut) return;
    signingOut = true;
    ++epoch;
    pending = null;
    lock();
    busy(true);
    retry.hidden = true;
    message('Encerrando sua sessão…');
    try {
      const { error } = await client.auth.signOut({ scope: 'local' });
      message(error ? 'Sessão encerrada neste dispositivo. A revogação no servidor não pôde ser confirmada.' : 'Sessão encerrada. Até logo!', !!error);
    } catch (error) {
      // O armazenamento local do SDK usa uma chave dedicada; remover em caso de falha inesperada.
      try { localStorage.removeItem('meu-financeiro-auth-v1'); } catch (_) {}
      message('A sessão foi bloqueada. Não foi possível confirmar a saída no servidor.', true);
    } finally {
      signingOut = false;
      busy(false);
    }
  });

  if (!/^https?:$/.test(location.protocol)) {
    message('Abra o aplicativo pelo endereço publicado para entrar na sua conta.', true);
    return;
  }
  try {
    client = supabase.createClient(URL, PUBLISHABLE_KEY, {
      auth: {
        storageKey: 'meu-financeiro-auth-v1',
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: false
      }
    });
    client.auth.onAuthStateChange((event, session) => sessionChanged(session));
  } catch (error) {
    message('Não foi possível iniciar a autenticação. Recarregue o aplicativo.', true);
  }
})();
