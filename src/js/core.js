// Regras de negócio e dados (sem DOM). Valores sempre em centavos inteiros.
(function (g) {
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 9);
  function seed() {
    const d = { version: 2, accounts: [{ id: 'a1', name: 'Conta principal', opening: 0 }], categories: [], transactions: [] };
    const add = (name, type, icon, subs = []) => {
      const id = uid(); d.categories.push({ id, name, type, icon, parentId: null });
      subs.forEach(s => d.categories.push({ id: uid(), name: s, type, icon, parentId: id }));
    };
    add('Moradia', 'expense', '🏠', ['Aluguel', 'Condomínio', 'Manutenção']);
    add('Alimentação', 'expense', '🛒', ['Mercado', 'Restaurantes', 'Delivery']);
    add('Transporte', 'expense', '🛵', ['Combustível', 'Manutenção', 'Seguro']);
    [['Saúde', '💊'], ['Lazer', '🎮'], ['Contas', '🧾'], ['Outros', '📦']].forEach(c => add(c[0], 'expense', c[1]));
    add('Trabalho', 'income', '💰', ['Salário', 'Renda extra']);
    return d;
  }
  // Lança erro com mensagem legível se a movimentação for inválida.
  function checkTx(d, t) {
    const has = id => d.accounts.some(a => a.id === id);
    const fail = m => { throw new Error(m); };
    if (!['income', 'expense', 'transfer'].includes(t.type)) fail('Tipo inválido.');
    if (!Number.isSafeInteger(t.cents) || t.cents <= 0) fail('Informe um valor maior que zero.');
    if (!/^\d{4}-\d{2}-\d{2}$/.test(t.date)) fail('Informe a data.');
    if (!has(t.accountId)) fail('Selecione uma conta.');
    if (t.type === 'transfer') {
      if (!has(t.toAccountId)) fail('Selecione a conta de destino (cadastre uma segunda conta se necessário).');
      if (t.toAccountId === t.accountId) fail('Origem e destino precisam ser diferentes.');
    } else if (!d.categories.some(c => c.id === t.categoryId && c.type === t.type)) fail('Selecione uma categoria.');
  }
  function upsertTx(d, t) {
    checkTx(d, t);
    const i = d.transactions.findIndex(x => x.id === t.id);
    if (i < 0) d.transactions.push({ ...t, id: t.id || uid() }); else d.transactions[i] = t;
  }
  const balance = (d, id) => d.transactions.reduce((s, t) => {
    if (t.accountId === id) s += t.type === 'income' ? t.cents : -t.cents;
    if (t.type === 'transfer' && t.toAccountId === id) s += t.cents;
    return s;
  }, d.accounts.find(a => a.id === id).opening);
  const total = d => d.accounts.reduce((s, a) => s + balance(d, a.id), 0);
  // Sem parentId: soma por categoria principal. Com parentId: divide entre subcategorias e lançamentos diretos.
  function breakdown(d, txs, type, parentId) {
    const sums = {};
    for (const t of txs) {
      if (t.type !== type) continue;
      const c = d.categories.find(x => x.id === t.categoryId);
      if (parentId && c.id !== parentId && c.parentId !== parentId) continue;
      const key = parentId ? c.id : c.parentId || c.id;
      sums[key] = (sums[key] || 0) + t.cents;
    }
    const all = Object.values(sums).reduce((a, b) => a + b, 0);
    return Object.entries(sums).map(([id, cents]) => ({ id, cents, pct: cents / all * 100,
      name: id === parentId ? 'Direto na categoria' : d.categories.find(c => c.id === id).name }))
      .sort((a, b) => b.cents - a.cents);
  }
  function removeCategory(d, id) {
    if (d.categories.some(c => c.parentId === id)) throw new Error('Exclua ou mova antes as subcategorias.');
    if (d.transactions.some(t => t.categoryId === id)) throw new Error('Há lançamentos nesta categoria. Altere-os antes de excluir.');
    d.categories = d.categories.filter(c => c.id !== id);
  }
  // Valida um backup da v2 antes de substituir os dados.
  function parseBackup(text) {
    let d; const bad = () => { throw new Error('Arquivo inválido ou de outra versão (backups da v1 não são aceitos).'); };
    try {
      d = JSON.parse(text);
      if (d.version !== 2) bad();
      const all = [...d.accounts, ...d.categories, ...d.transactions];
      if (!all.every(x => /^[\w-]+$/.test(x.id)) || new Set(all.map(x => x.id)).size !== all.length) bad();
      if (!d.accounts.every(a => typeof a.name === 'string' && Number.isSafeInteger(a.opening))) bad();
      if (!d.categories.every(c => typeof c.name === 'string' && ['income', 'expense'].includes(c.type) &&
        (!c.parentId || d.categories.some(p => p.id === c.parentId && !p.parentId && p.type === c.type)))) bad();
      d.transactions.forEach(t => checkTx(d, t));
    } catch (e) { bad(); }
    return d;
  }
  // Saldo consolidado ao fim do dia; transferências não alteram o total.
  const totalAt = (d, date) => d.transactions.reduce((s, t) => t.date > date || t.type === 'transfer' ? s : s + (t.type === 'income' ? t.cents : -t.cents),
    d.accounts.reduce((s, a) => s + a.opening, 0));
  // Categoria > subcategoria > lançamentos. subs = null quando a categoria não tem subcategorias.
  function tree(d, txs, type) {
    const group = (id, name, list) => ({ id, name, cents: list.reduce((s, t) => s + t.cents, 0), txs: [...list].sort((a, b) => b.date.localeCompare(a.date)) });
    const order = (a, b) => b.cents - a.cents;
    return d.categories.filter(c => c.type === type && !c.parentId).map(p => {
      const kids = d.categories.filter(c => c.parentId === p.id);
      const mine = txs.filter(t => t.type === type && (t.categoryId === p.id || kids.some(k => k.id === t.categoryId)));
      const subs = kids.length ? [...kids.map(k => group(k.id, k.name, mine.filter(t => t.categoryId === k.id))),
        group('none', 'Sem subcategoria', mine.filter(t => t.categoryId === p.id))].filter(g => g.txs.length).sort(order) : null;
      return { ...group(p.id, p.name, mine), subs };
    }).filter(g => g.txs.length).sort(order);
  }
  // Intervalos (dia ou mês) entre duas datas, recortados pelo período.
  function buckets(from, to, daily) {
    const out = [], iso = x => x.toISOString().slice(0, 10);
    for (let x = new Date(from + 'T00:00:00Z'); iso(x) <= to;) {
      const start = iso(x);
      if (daily) x.setUTCDate(x.getUTCDate() + 1); else x.setUTCMonth(x.getUTCMonth() + 1, 1);
      const end = iso(new Date(x - 864e5));
      out.push({ start, end: end > to ? to : end });
    }
    return out;
  }
  const api = { totalAt, tree, buckets, uid, seed, upsertTx, balance, total, breakdown, removeCategory, parseBackup };
  if (typeof module !== 'undefined') module.exports = api; else g.Core = api;
})(this);
