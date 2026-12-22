# Meu Financeiro 3.3 — Sincronização automática

A versão 3.3 mantém o banco na nuvem, a autenticação, os relatórios,
categorias, transferências e backups da 3.2. Agora, mudanças confirmadas
no servidor chegam automaticamente a outros dispositivos conectados.

## Atualizar a partir da versão 3.2

1. Atualize os dados no aplicativo atual e exporte um backup JSON por precaução.
   Não envie esse arquivo ao GitHub.
2. Acesse o projeto Supabase → SQL Editor → New query. Abra
   `sql/atualizacao_3.3.sql` em um editor de texto, copie o conteúdo, cole
   no SQL Editor e clique em Run. Esse script adiciona somente a tabela
   workspaces à publicação Realtime. Não recria tabelas, não muda o RLS
   nem modifica os registros. Ele pressupõe a versão 3.2 instalada.
   Se houver erro, pare e informe a mensagem.
3. Envie os arquivos e subpastas extraídos à raiz do repositório GitHub,
   substituindo os anteriores. Não envie backups nem credenciais privadas.
   Commit sugerido: "Versão 3.3 - Sincronização automática".
4. Aguarde o GitHub Pages publicar a nova versão. Recarregue o site
   https://monego1.github.io/meu-financeiro/ e abra o PWA no celular.
   Confirme a versão 3.3 no rodapé.
5. No computador e no celular, entre com a mesma conta e faça os testes
   abaixo.

Não é necessário importar seus dados da versão 3.2. O banco remoto é o mesmo.

## Sincronização

- O Supabase Realtime notifica alterações na revisão do espaço financeiro,
  com assinatura filtrada pelo ID do workspace e acesso restrito pelo RLS.
  Os lançamentos não são publicados diretamente.
- O aplicativo lê o conjunto financeiro pela operação finance_load quando
  recebe uma revisão mais recente. O evento não é fonte de verdade.
- Consultas periódicas de revisão (a cada 10 s quando não há WebSocket;
  aproximadamente a cada 30 s quando conectado) são a alternativa de
  segurança para notificações perdidas. A consulta é feita somente quando
  a página está visível; ao ganhar foco ou reconectar, a revisão é verificada.
- O botão Atualizar dados permanece disponível.
- O status indica "Tempo real conectado" ou "Verificação automática ativa".
  A segunda opção indica que a atualização ainda pode funcionar sem WebSocket,
  com alguns segundos de atraso. Se a publicação não estiver configurada,
  um canal aparentemente conectado não garante a entrega de notificações;
  confirme os testes reais.
- O aplicativo não fecha formulários durante uma atualização automática.
  Se houver alterações externas, mostra aviso; se o envio for rejeitado
  por conflito ou erro, mantém os campos e não confirma a gravação.
  Confira os campos, cancele, atualize os dados e refaça a alteração.
  Não há mesclagem automática.
- Mantém a revisão e a operação transacional da 3.2 para impedir a
  substituição de dados mais recentes por uma gravação desatualizada.
- Logout remove a assinatura e limpa os dados da memória.

## Testes manuais no site publicado

- Abra o aplicativo em dois dispositivos com o mesmo login.
- Cadastre um lançamento fictício no celular e veja se aparece no PC
  sem pressionar Atualizar dados. Faça o inverso.
- Edite e exclua um lançamento e verifique no outro dispositivo.
- Deixe um formulário aberto em um dispositivo, faça uma alteração no outro,
  confira se os campos continuam preenchidos. Cancele o rascunho e confira
  a atualização.
- Volte de uma aba em segundo plano e confira se a revisão foi verificada.
- Feche e reabra o PWA e confirme a sessão e os dados.
- Se o status indicar verificação automática em vez do Realtime, aguarde
  alguns segundos com a página visível; se ainda houver falha, informe o status.

## Limitações

- Necessita de internet para autenticar, carregar e salvar dados. Não existe
  uma fila offline nem cache local de dados financeiros persistente.
- Gravações ainda substituem atomicamente o conjunto em tabelas normalizadas,
  com verificação de revisão. A estratégia foi escolhida para pequeno volume;
  gravações diferenciais e mesclagem poderão ser implementadas no futuro.
- Um formulário alterado simultaneamente em outro dispositivo não é mesclado.
  A alteração desatualizada é rejeitada; os campos ficam visíveis para consulta.
- A publicação Realtime e as políticas precisam ser validadas no projeto
  real. O canal não pede permissões extras nem usa chaves secretas.
- Não houve mudança de escopo quanto a cartões, recorrências, cadastro público
  ou compartilhamento de espaços no aplicativo.

## Código

- src/js/sync.js: assinaturas, reconciliação e verificação periódica.
- src/js/cloud.js: operações autorizadas de leitura/gravação/revisão.
- src/js/ui.js: painel, conflito, atualização e preservação do formulário.
- src/js/auth.js: login e validação da sessão.
- src/js/core.js e src/js/reports.js: regras financeiras e gráficos.
- src/vendor/: biblioteca Supabase JS 2.121.0 e licença.
- build.py: gera index.html com CSS/JS incorporados.
- sw.js: cache PWA versão 3.3.
- sql/atualizacao_3.2.sql: histórico, **não precisa de reexecução**.
- sql/atualizacao_3.3.sql: migração atual.

## Testes realizados neste desenvolvimento

- node tests/core.test.js — cálculos e relatórios.
- node tests/cloud.sql.test.cjs — PostgreSQL local (PGlite); permissões,
  RLS, revisão, rollback, constraints e inclusão idempotente da publicação.
- node tests/auth.browser.test.cjs — Chromium/Playwright com API e
  WebSocket simulados, duas identidades, vários contextos, login, backup,
  relatórios, notificações nos dois sentidos, preservação do formulário,
  conflito, reconciliação em foco, falha de gravação e fallback sem WebSocket.

PGlite, Playwright e Chromium são dependências de teste, não do aplicativo.
Instale-os separadamente se quiser reproduzir os testes; configure
CHROMIUM_PATH quando necessário.
Nenhum teste usou as contas ou os registros reais do usuário.
A execução no Supabase e no Android reais ainda precisa ser confirmada.
