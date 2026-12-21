const assert = require('assert'), C = require('../src/js/core.js');
const d = C.seed(); d.accounts.push({ id: 'a2', name: 'Poupança', opening: 5000 });
const c = n => d.categories.find(x => x.name === n).id;
const tx = (id, type, cents, extra) => ({ id, type, cents, date: '2026-12-01', accountId: 'a1', ...extra });
for (const [type, cat] of [['income', 'Salário'], ['expense', 'Mercado']]) {
  C.upsertTx(d, tx(type, type, 100, { categoryId: c(cat) }));
  C.upsertTx(d, tx(type, type, type === 'income' ? 100000 : 60000, { categoryId: c(cat) }));
}
assert.equal(C.balance(d, 'a1'), 40000);
const before = C.total(d);
C.upsertTx(d, tx('t', 'transfer', 1000, { toAccountId: 'a2' }));
C.upsertTx(d, tx('t', 'transfer', 2000, { toAccountId: 'a2' }));
assert.deepEqual([C.balance(d, 'a1'), C.balance(d, 'a2'), C.total(d)], [38000, 7000, before]);
assert.throws(() => C.upsertTx(d, tx('x', 'transfer', 1, { toAccountId: 'a1' })));
C.upsertTx(d, tx('dir', 'expense', 40000, { categoryId: c('Alimentação') }));
assert.equal(C.breakdown(d, d.transactions, 'expense')[0].cents, 100000);
assert.deepEqual(C.breakdown(d, d.transactions, 'expense', c('Alimentação')).map(r => r.pct), [60, 40]);
const id = c('Mercado'); d.categories.find(x => x.id === id).name = 'Feira';
assert.equal(C.breakdown(d, d.transactions, 'expense', c('Alimentação'))[0].name, 'Feira');
assert.throws(() => C.removeCategory(d, id));
C.removeCategory(d, c('Delivery'));
assert.deepEqual(C.parseBackup(JSON.stringify(d)), d);
assert.throws(() => C.parseBackup('{"accounts":[]}'));
d.transactions = d.transactions.filter(t => t.id === 't');
assert.equal(C.total(d), 5000);
d.transactions = []; assert.equal(C.balance(d, 'a2'), 5000);
console.log('Todos os testes de regras passaram.');
const r = C.seed(), id2 = n => r.categories.find(x => x.name === n).id;
[['expense', 'Mercado', 60], ['expense', 'Alimentação', 40], ['income', 'Salário', 500]].forEach(([type, n, cents], i) =>
  C.upsertTx(r, tx('r' + i, type, cents, { categoryId: id2(n) })));
const [food] = C.tree(r, r.transactions, 'expense');
assert.deepEqual([food.cents, food.subs.map(s => s.cents), food.subs[1].name], [100, [60, 40], 'Sem subcategoria']);
assert.deepEqual([C.totalAt(r, '2026-11-30'), C.totalAt(r, '2026-12-01')], [0, 400]);
assert.equal(C.buckets('2026-01-31', '2026-03-02', false).length, 3);
assert.equal(C.buckets('2026-02-01', '2026-02-28', true).length, 28);
console.log('Testes de relatórios passaram.');
