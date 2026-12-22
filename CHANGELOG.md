# 2.2
- Nova aba Relatórios: período, indicadores, roscas com detalhamento em três níveis, barras mensais/diárias e saldo acumulado.
- Visão geral simplificada, com resumo de despesas.
- Cache offline atualizado; dados e backups sem mudança de estrutura.

# 2.0.1
- CSS e JavaScript incorporados ao index.html para abrir sem arquivos externos.
- Fontes movidos para src/, com build.py; cache offline atualizado.

# 2.0
- Transferências entre contas, com edição e exclusão.
- Categorias e subcategorias com identificadores próprios; renomear não afeta lançamentos.
- Gráficos de receitas e despesas com detalhamento e percentuais.
- Edição de lançamentos; formulários no lugar das caixas de pergunta; cartão de saldo total.
- Valores em centavos, data local correta, backup versão 2 validado.
- Código separado em arquivos; cache offline renovado.

## 3.1 — Autenticação
- Tela de login por e-mail e senha, sessão persistente e logout local.
- Validação online da sessão antes de carregar o painel.
- Armazenamento financeiro local separado pelo identificador autenticado.
- Preservação dos dados anteriores sem atribuição automática.
- SDK oficial Supabase JS incorporado, sem CDN; cache PWA atualizado.
- Testes de autenticação em navegador com API simulada.
- Sincronização dos dados financeiros ainda não implementada.

## 3.2 — Dados na nuvem
- Gravação e leitura transacionais nas tabelas Supabase, com revisão.
- Bloqueio de gravações com revisão desatualizada e de novas alterações após falhas até recarregar.
- Botão Atualizar dados e status das operações.
- Autenticação e backups preservados.
- Sem importação automática dos dados locais antigos.
- Migração SQL e testes PostgreSQL local/navegador simulado.
- Cache PWA mf-v3.2; sincronia manual e conexão necessária nesta fase.

## 3.3 — Sincronização automática
- Notificações de revisão pelo Supabase Realtime, filtradas por workspace.
- Recarga automática autorizada, sem expor os lançamentos na publicação.
- Consulta periódica de revisão como fallback e reconciliação ao ganhar foco.
- Status de conexão e botão de atualização mantido.
- Formulários preservados em atualizações remotas e falhas de gravação.
- Migração idempotente da publicação Realtime e testes com WebSocket simulado.
- Cache PWA mf-v3.3; nenhum dado remoto precisa ser migrado.
