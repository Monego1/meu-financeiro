# Meu Financeiro — 3.1 (Autenticação)

Aplicativo pessoal de controle financeiro, com as funcionalidades da versão
2.2 e autenticação por e-mail/senha no Supabase. Esta versão **não sincroniza
os lançamentos com a nuvem**.

## Antes de atualizar

Na versão anterior em cada dispositivo, abra a Visão geral e exporte um backup
JSON dos dados que desejar conservar. Guarde-o em local seguro (não envie ao
GitHub). O armazenamento antigo `meuFinanceiro_v2` não é apagado nem importado
automaticamente. Dados associados a um usuário são armazenados sob uma chave
local exclusiva `meuFinanceiro_v2_user_<id-do-usuário>`.

## Publicação no GitHub Pages

1. Extraia o ZIP.
2. Envie os arquivos e pastas contidos nele para a raiz do repositório
   meu-financeiro; substitua os existentes. Não envie credenciais privadas
   nem backups.
3. Registre um commit "Versão 3.1 - Autenticação Supabase".
4. Aguarde o deploy do GitHub Pages e acesse
   https://monego1.github.io/meu-financeiro/.
5. Conectado à internet, recarregue a página (inclusive o PWA no celular).
6. Entre com o e-mail e a senha do usuário criado por você no Supabase.
7. Para recuperar registros anteriores, importe seu backup manualmente.

O index.html distribuído contém CSS, JavaScript e cliente Supabase locais,
sem CDN. A autenticação necessita de internet e o site deve ser aberto por
HTTPS (ou HTTP em servidor local de desenvolvimento). Abrir pelo gerenciador
de arquivos não é mais o fluxo suportado para autenticação.

## Autenticação e dados

- A URL do projeto e a chave publishable estão configuradas em src/js/auth.js.
  São dados destinados ao cliente; nunca substitua a chave pública por uma
  chave secret/service_role, e nunca coloque a senha do banco de dados no código.
- Supabase Auth valida o e-mail e senha. A sessão é persistida pelo SDK.
  A sessão restaurada é validada com o servidor antes de mostrar os dados.
- O botão Sair limpa a interface e encerra a sessão neste dispositivo.
- A autenticação não criptografa os dados locais: quem tiver acesso aos
  arquivos ou ao armazenamento do navegador poderá lê-los.
- As receitas/despesas/transferências, contas, categorias e relatórios
  permanecem locais. O banco de dados remoto ainda não recebe registros.
- Não há cadastro público nem recuperação de senha pela interface nesta versão.
  O administrador cria/gerencia usuários no painel Supabase.
- A sincronização, importação remota, controle de conflitos, políticas do banco
  e funcionamento offline após reabertura serão validados em versões futuras.
- Backups JSON preservam a estrutura de dados da versão 2.2, sem sessão de login.

## Código-fonte

- src/index.html: estrutura do aplicativo.
- src/css/styles.css: estilos responsivos.
- src/js/core.js: regras e cálculos financeiros.
- src/js/ui.js: interface, eventos e armazenamento local por usuário.
- src/js/reports.js: relatórios e gráficos.
- src/js/auth.js: integração com Supabase Auth.
- src/vendor: SDK Supabase JS 2.121.0, obtido do pacote npm oficial, e licença.
- build.py: gera index.html autossuficiente. Após alterar src, execute
  `python3 build.py` antes de publicar.
- sw.js: cache PWA atualizado para mf-v3.1.

## Testes

`node tests/core.test.js`: regras financeiras e relatórios.

`node tests/auth.browser.test.cjs`: teste de interface com Chromium e
Playwright (instalados separadamente). Configure CHROMIUM_PATH se necessário.
Usa endpoints Supabase simulados, e não acessa o projeto nem contas reais.

Testes em ambiente local: autenticação simulada, senha inválida, persistência
da sessão após recarga, novo lançamento, relatórios, backup, logout,
isolamento local entre duas contas e preservação da chave de dados antiga.
Login real e comportamento no Android/PWA precisam ser validados no site
publicado. Enquanto isso, utilize somente lançamentos fictícios.
