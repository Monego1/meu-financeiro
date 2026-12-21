// A nuvem é a fonte de verdade. Cada operação usa uma revisão esperada.
const FinanceCloud = (() => {
  const message = (text, original) => Object.assign(new Error(text), { financeMessage: text, original });
  function rpcError(error) {
    if (error?.code === '40001' || /FINANCE_CONFLICT/.test(error?.message || '')) {
      return Object.assign(message('Os dados foram alterados em outro dispositivo. Atualize os dados e refaça a última alteração.', error), { conflict: true });
    }
    if (/PGRST202|PGRST204|42883/.test(error?.code || '')) {
      return message('A atualização SQL 3.2 ainda não foi aplicada no Supabase. Execute o script e tente novamente.', error);
    }
    return message('Não foi possível confirmar a operação na nuvem. Verifique a conexão e use Atualizar dados antes de tentar novamente.', error);
  }
  function parse(snapshot) {
    if (!snapshot || !Number.isSafeInteger(Number(snapshot.revision)) || snapshot.revision == null || Number(snapshot.revision) < 0) {
      throw message('Não foi possível ler o espaço financeiro na nuvem.');
    }
    let data;
    try { data = Core.parseBackup(JSON.stringify(snapshot.data)); }
    catch (error) { throw message('O banco retornou dados incompatíveis. Nenhum registro foi modificado.', error); }
    return { revision: Number(snapshot.revision), data };
  }
  async function load(context) {
    const {data,error} = await context.client.rpc('finance_load',{p_workspace_id:context.workspaceId});
    if (error) throw rpcError(error);
    return parse(data);
  }
  async function save(context, revision, data) {
    let payload;
    try { payload = Core.parseBackup(JSON.stringify(data)); }
    catch (error) { throw message('Os dados não passaram pela validação. Nenhum registro foi enviado.', error); }
    const {data:result,error} = await context.client.rpc('finance_save',{
      p_workspace_id:context.workspaceId,p_expected_revision:revision,p_data:payload
    });
    if (error) throw rpcError(error);
    if (result == null || !Number.isSafeInteger(Number(result)) || Number(result) !== revision+1) {
      throw message('A gravação não pôde ser confirmada. Atualize os dados antes de continuar.');
    }
    return Number(result);
  }
  async function open(client,userId,isCurrent=()=>true) {
    const {data:workspace,error} = await client.from('workspaces').select('id,name').eq('owner_id',userId).maybeSingle();
    if (error) throw rpcError(error);
    if (!workspace) throw message('Este usuário ainda não possui um espaço financeiro. Crie-o no Supabase.');
    const context={client,workspaceId:workspace.id,name:workspace.name,userId};
    let snapshot=await load(context);
    // Inicialização única: as categorias-padrão e uma conta vazia.
    // Dados antigos do navegador nunca são enviados sem importação explícita.
    if (snapshot.revision===0 && !snapshot.data.accounts.length &&
        !snapshot.data.categories.length && !snapshot.data.transactions.length) {
      if (!isCurrent()) throw message('A sessão foi encerrada.');
      const seeded=Core.seed();
      try {
        const revision=await save(context,0,seeded);
        snapshot={revision,data:seeded};
      } catch(error) {
        // Se outro dispositivo inicializou o espaço, carregar o vencedor.
        if (!error.conflict) throw error;
        snapshot=await load(context);
      }
    }
    if (!snapshot.data.accounts.length) throw message('O espaço financeiro está sem contas. Revise a configuração.');
    return {context,snapshot};
  }
  return {open,load,save};
})();
