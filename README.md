# Meu Financeiro 2.2

## Como usar
- Computador: extraia o ZIP inteiro e abra `index.html`.
- Android: abrir por `content://` depende do app usado; alguns bloqueiam JavaScript ou não guardam os dados.
- Celular / instalar como app: publique a pasta em uma hospedagem estática gratuita com HTTPS e use "Adicionar à tela inicial".
- Transferências: **Novo lançamento > Transferência** (exige duas contas).
- Subcategorias: **Categorias > + Sub**.
- Relatórios: escolha o período; toque em categorias, subcategorias, lançamentos, barras e pontos.
- Faça backups com frequência. Os dados ficam só no navegador usado; para levar a outro aparelho, exporte e importe o backup.

## Estrutura técnica (HTML, CSS e JavaScript, sem bibliotecas)
- `index.html`: arquivo gerado (não edite). Fontes em `src/`; após alterar, rode `python3 build.py`.
- `src/index.html`: telas. `src/css/styles.css`: visual.
- `src/js/core.js`: regras e dados. `src/js/reports.js`: aba Relatórios. `src/js/ui.js`: tela e eventos.
- `sw.js`: uso offline (ao alterar arquivos, mude o nome do cache).
- `tests/core.test.js`: `node tests/core.test.js`.

Dados em `localStorage`, chave `meuFinanceiro_v2`, e no backup:
`{version:2, accounts:[{id,name,opening}], categories:[{id,name,type,icon,parentId}], transactions:[{id,type,cents,date,description,notes,accountId,categoryId|toAccountId}]}`
Valores em centavos; `type` é `income`, `expense` ou `transfer`; saldos são sempre calculados, nunca gravados.

## Limitações conhecidas
- Backups e dados da v1 não são importados (começa do zero).
- Contas não podem ser editadas nem excluídas (como na v1).
- Em categorias existentes só o nome pode ser alterado; categorias em uso não podem ser excluídas.
- Sem sincronização entre aparelhos. O backup não é criptografado.
- Alguns navegadores de computador mostram o seletor de mês como campo de texto (AAAA-MM).

## Alterações técnicas da 2.2
`core.js` ganhou `totalAt`, `tree` e `buckets`; `reports.js` desenha os gráficos em SVG/CSS, sem bibliotecas. Nada novo é gravado: a estrutura de dados e o backup continuam na versão 2.

Limitações dos relatórios: períodos de até 10 anos; "Este mês" e "Este ano" incluem lançamentos com data futura dentro do período; a linha do saldo é diária até 62 dias e mensal acima disso; o saldo inicial das contas vale para qualquer data.

## Testes da 2.2
Executados em Chromium (360 px, `file://`, sem internet): cinco abas sem rolagem lateral, cadastro, edição e exclusão, transferências, saldos, expansão dos três níveis, edição pelo relatório, filtros, período vazio, barras, saldo, importação de backup da 2.0.1, exportar/reimportar e persistência. Regras testadas em `tests/core.test.js`.

Validar manualmente: Android real (`content://`), outros navegadores, backup gerado pela sua 2.1, instalação PWA e service worker em hospedagem.
