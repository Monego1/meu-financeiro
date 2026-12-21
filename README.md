# Meu Financeiro 3.2 — Dados na nuvem

Esta versão grava receitas, despesas, transferências, contas e categorias
no Supabase. O servidor é a fonte de verdade; a aplicação não mantém
uma cópia financeira persistente no armazenamento do navegador.
A sessão de autenticação continua persistida pelo SDK oficial.

## Instalação — faça nesta ordem

1. Na versão 3.1 **em cada dispositivo**, exporte o backup JSON dos registros
   que quiser conservar. Eles não serão migrados automaticamente. Guarde os
   backups fora do GitHub.
2. Abra o projeto meu-financeiro no Supabase → SQL Editor → New query.
   Abra `sql/atualizacao_3.2.sql` em um editor de texto, copie todo o conteúdo,
   cole no SQL Editor e clique em Run. O script espera as cinco tabelas
   criadas na etapa 7; acrescenta uma revisão e funções de leitura/gravação.
   Se houver erro, pare e confira com o desenvolvedor antes de prosseguir.
3. Envie os arquivos extraídos para a raiz do repositório meu-financeiro
   no GitHub, substituindo os arquivos existentes. Commit:
   "Versão 3.2 - Dados na nuvem".
4. Aguarde o GitHub Pages e recarregue o endereço publicado:
   https://monego1.github.io/meu-financeiro/
5. Entre com seu usuário. Um espaço vazio é inicializado com uma conta
   e categorias padrão, sem usar os dados locais antigos.
6. Caso deseje recuperar registros da 3.1, importe um backup manualmente.
   IMPORTANTE: importação substitui o conjunto de dados inteiro do espaço
   na nuvem, inclusive nos demais dispositivos. Não consolida dois backups.
7. Cadastre um lançamento fictício no computador, aguarde "Dados atualizados
   na nuvem", abra no celular (ou toque em Atualizar dados). Faça o processo
   inverso. Teste também exclusão, edição, transferências e backup.

## Funcionamento

- Login com e-mail e senha, sessão persistente e logout.
- Todas as funcionalidades financeiras da versão 2.2.
- Leitura do banco ao abrir o aplicativo e ao pressionar "Atualizar dados".
- Gravações síncronas confirmadas pelo banco; requer conexão com a internet.
- A revisão do espaço financeiro impede que uma gravação desatualizada
  sobrescreva uma gravação mais recente. Em caso de conflito, atualize
  e refaça a alteração. Não há mesclagem automática.
- Falhas de gravação não são apresentadas como sucesso: o painel volta à
  última versão confirmada e solicita atualização antes de novas alterações.
- O backend usa as tabelas normalizadas, com operações transacionais.
  Por simplicidade, cada gravação envia e substitui atomicamente todo o
  conjunto de dados do espaço. Adequado ao uso pessoal inicial; futuras
  versões poderão gravar somente mudanças individuais para reduzir volume.
- Backups JSON continuam no formato 2; exportação reflete a última consulta
  confirmada. Atualize os dados antes de exportar.
- Dados da 3.1 no navegador permanecem intactos e não são enviados
  automaticamente à nuvem.

## Segurança

- A leitura usa as regras RLS existentes e verifica a associação de membro.
- A escrita direta nas tabelas financeiras de clientes autenticados foi
  revogada. A função finance_save verifica auth.uid(), associação,
  revisão e constraints antes de confirmar a transação.
- Não use chaves secret/service_role ou senha do banco no GitHub.
  Somente a chave publishable do projeto está incorporada.
- Teste com dados fictícios até confirmar o isolamento no Supabase real.
  O teste local reproduz o esquema e as regras, mas não prova o estado
  efetivo do projeto publicado.

## Escopo e limitações

- Nesta etapa, não há atualização automática ao vivo: use "Atualizar dados".
- É necessário estar online para abrir e salvar. O PWA continua instalável,
  mas o modo offline com fila de alterações será implementado posteriormente.
- Nesta versão, cada usuário acessa apenas o espaço próprio; a estrutura
  de membros continua preparada para compartilhamento futuro.
- Sem cadastro público, recuperação de senha na interface, cartões ou recorrências.

## Código

- `src/index.html`, `src/css/styles.css`: interface.
- `src/js/core.js`: cálculos/validação de backup.
- `src/js/cloud.js`: leitura e gravação Supabase, controle de versão.
- `src/js/ui.js`: interface e fluxo de gravação/recarga.
- `src/js/reports.js`: relatórios.
- `src/js/auth.js`: login e validação da sessão.
- `src/vendor/`: Supabase JS 2.121.0 e licença.
- `sql/atualizacao_3.2.sql`: migração.
- `build.py`: gera index.html autossuficiente (python3 build.py).
- `sw.js`: atualização do cache PWA.

## Testes realizados

- `node tests/core.test.js`: cálculo financeiro e relatórios.
- `node tests/cloud.sql.test.cjs`: PostgreSQL local por PGlite
  (instale @electric-sql/pglite separadamente); migração, versões,
  isolamento por RLS, acesso anônimo negado, escrita direta negada,
  constraints e rollback.
- `node tests/auth.browser.test.cjs`: Chromium/Playwright com API
  Supabase simulada; dois contextos de navegador, dois usuários,
  login e logout, persistência, backup, relatórios, recarga,
  rejeição de conflito e falha de gravação. Configure CHROMIUM_PATH
  se necessário.

Os testes não acessam as contas reais. É necessária validação no projeto
publicado e em dispositivos reais.
