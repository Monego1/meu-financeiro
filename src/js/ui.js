// Interface: renderização e eventos. Regras ficam em core.js.
const LEGACY_KEY = 'meuFinanceiro_v2', $ = id => document.getElementById(id);
let KEY = null, localGeneration = 0;
const money = c => (c / 100).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const today = () => new Date().toLocaleDateString('sv-SE'); // data local AAAA-MM-DD
const brDate = s => s.split('-').reverse().join('/');
let data = null;

// Dados locais separados por identidade autenticada. A chave antiga não é alterada.
function activateLocalData(userId) {
  ++localGeneration;
  KEY = LEGACY_KEY + '_user_' + userId;
  try {
    const s = localStorage.getItem(KEY);
    data = s ? Core.parseBackup(s) : Core.seed();
  } catch (e) {
    alert('Não foi possível ler os dados salvos. Uma cópia foi preservada quando possível.');
    try { localStorage.setItem(KEY + '_erro', localStorage.getItem(KEY)); } catch (_) {}
    data = Core.seed();
  }
  $('month').value = today().slice(0, 7);
  $('search').value = '';
  $('filter').value = 'all';
  $('period').value = '0';
  $('from').value = $('to').value = '';
  resetReportState();
  actions.view('home');
  commit();
}

function deactivateLocalData() {
  ++localGeneration;
  KEY = null;
  data = null;
  txDraft = null;
  onSave = null;
  close();
  $('fields').replaceChildren();
  $('mtitle').textContent = '';
  $('file').value = '';
  for (const id of ['total','income','expense','balance','recent','summary','all','accountList','categoryList','report']) {
    $(id).replaceChildren();
  }
  resetReportState();
}

const cat = id => data.categories.find(c => c.id === id);
const acc = id => data.accounts.find(a => a.id === id)?.name;
const catName = id => { const c = cat(id); return c.parentId ? `${cat(c.parentId).name} › ${c.name}` : c.name; };
const btn = (act, id, label, title) => `<button type="button" class="secondary mini" data-act="${act}" data-id="${id}" title="${title}" aria-label="${title}">${label}</button>`;
const item = (icon, name, sub, extra) => `<div class="tx"><div class="ico">${esc(icon)}</div><div class="info"><b>${esc(name)}</b><span class="sub">${esc(sub)}</span></div>${extra}</div>`;
const empty = m => `<div class="empty">${m}</div>`;

function txRow(t) {
  const tr = t.type === 'transfer', inc = t.type === 'income';
  return item(tr ? '⇄' : cat(t.categoryId).icon, t.description || 'Transferência',
    `${tr ? acc(t.accountId) + ' → ' + acc(t.toAccountId) : catName(t.categoryId) + ', ' + acc(t.accountId)}, ${brDate(t.date)}`,
    `<div class="val ${tr ? '' : inc ? 'green' : 'red'}">${tr ? '' : inc ? '+ ' : '− '}${money(t.cents)}</div>${btn('editTx', t.id, '✎', 'Editar')}${btn('delTx', t.id, '×', 'Excluir')}`);
}
function summary(txs) {
  return Core.breakdown(data, txs, 'expense').slice(0, 5).map(r => `<div class="barrow"><div><span>${esc(r.name)}</span><b>${money(r.cents)} (${pct(r.pct)})</b></div><div class="bar"><i style="width:${r.pct}%"></i></div></div>`).join('') || empty('Nenhuma despesa neste mês.');
}
const pct = n => n.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
function render() {
  if (!data) return;
  const month = $('month').value, txs = data.transactions.filter(t => !month || t.date.startsWith(month)).sort((a, b) => b.date.localeCompare(a.date));
  const sum = type => txs.filter(t => t.type === type).reduce((s, t) => s + t.cents, 0);
  const inc = sum('income'), out = sum('expense');
  $('income').textContent = money(inc); $('expense').textContent = money(out);
  $('balance').textContent = money(inc - out); $('total').textContent = money(Core.total(data));
  $('recent').innerHTML = txs.slice(0, 6).map(txRow).join('') || empty('Nenhuma movimentação neste mês.');
  $('summary').innerHTML = summary(txs);
  const q = $('search').value.toLowerCase(), f = $('filter').value;
  $('all').innerHTML = txs.filter(t => (f === 'all' || t.type === f) && (t.description || 'Transferência').toLowerCase().includes(q)).map(txRow).join('') || empty('Nenhum lançamento encontrado.');
  $('accountList').innerHTML = data.accounts.map(a => item('▣', a.name, 'Saldo inicial: ' + money(a.opening), `<b>${money(Core.balance(data, a.id))}</b>`)).join('');
  $('categoryList').innerHTML = ['expense', 'income'].map(type => `<h2>${type === 'income' ? 'Receitas' : 'Despesas'}</h2>` + data.categories.filter(c => c.type === type && !c.parentId).map(p =>
    [p, ...data.categories.filter(c => c.parentId === p.id)].map(c => `<div class="${c.parentId ? 'child' : ''}">${item(c.icon, c.name, c.parentId ? 'Subcategoria' : 'Categoria principal',
      (c.parentId ? '' : btn('addSub', c.id, '+ Sub', 'Nova subcategoria')) + btn('editCat', c.id, '✎', 'Editar') + btn('delCat', c.id, '×', 'Excluir'))}</div>`).join('')).join('')).join('');
  window.renderReports?.();
}
function commit() {
  if (!KEY || !data) return;
  try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { alert('Não foi possível salvar. Exporte um backup agora.'); }
  render();
}

// Formulário único em janela, usado por lançamentos, contas e categorias.
let onSave;
const field = (name, label, value = '', type = 'text', attr = '') => `<div class="field"><label for="${name}">${label}</label><input id="${name}" name="${name}" type="${type}" value="${esc(value)}" ${attr}></div>`;
const select = (name, label, list, value) => `<div class="field"><label for="${name}">${label}</label><select id="${name}" name="${name}">${list.map(([v, l]) => `<option value="${v}" ${v === value ? 'selected' : ''}>${esc(l)}</option>`).join('')}</select></div>`;
function modal(title, html, save) {
  $('mtitle').textContent = title; $('fields').innerHTML = html; onSave = save; $('back').classList.add('show');
  $('fields').querySelector('input,select').focus();
}
const close = () => $('back').classList.remove('show');
function txForm(t) {
  const type = t.type, tr = type === 'transfer';
  const accounts = data.accounts.map(a => [a.id, a.name]);
  const cats = data.categories.filter(c => c.type === type).map(c => [c.id, catName(c.id)]).sort((a, b) => a[1].localeCompare(b[1]));
  const tabs = `<div class="switch">${[['expense', 'Despesa'], ['income', 'Receita'], ['transfer', 'Transferência']].map(([v, l]) => `<button type="button" data-act="type" data-id="${v}" class="${v === type ? 'sel' : ''}">${l}</button>`).join('')}</div>`;
  modal(t.id ? 'Editar movimentação' : 'Nova movimentação', tabs +
    field('cents', 'Valor (R$)', t.cents ? (t.cents / 100).toFixed(2) : '', 'number', 'min="0.01" step="0.01" inputmode="decimal" required') +
    (tr ? '' : field('description', 'Descrição', t.description, 'text', 'required') + select('categoryId', 'Categoria', cats, t.categoryId)) +
    select('accountId', tr ? 'Conta de origem' : 'Conta', accounts, t.accountId) +
    (tr ? select('toAccountId', 'Conta de destino', accounts, t.toAccountId || accounts.find(a => a[0] !== (t.accountId || accounts[0][0]))?.[0]) : '') +
    field('date', 'Data', t.date || today(), 'date', 'required') + field('notes', tr ? 'Observação (opcional)' : 'Observações', t.notes),
    v => Core.upsertTx(data, { id: t.id || Core.uid(), type, description: (v.description || '').trim(), cents: Math.round(v.cents * 100), date: v.date, notes: v.notes, accountId: v.accountId, ...(tr ? { toAccountId: v.toAccountId } : { categoryId: v.categoryId }) }));
  txDraft = t;
}
let txDraft;
function catForm(c, parentId) {
  const parent = cat(parentId);
  modal(c ? 'Editar categoria' : parent ? `Nova subcategoria de ${parent.name}` : 'Nova categoria',
    field('name', 'Nome', c?.name, 'text', 'required') + (c || parent ? '' : select('type', 'Tipo', [['expense', 'Despesa'], ['income', 'Receita']])),
    v => {
      const name = v.name.trim(); if (!name) throw new Error('Informe o nome.');
      if (c) c.name = name;
      else data.categories.push({ id: Core.uid(), name, parentId: parent?.id || null, type: parent?.type || v.type, icon: parent?.icon || (v.type === 'income' ? '💰' : '📌') });
    });
}
const actions = {
  new: () => txForm({ type: 'expense' }),
  type: type => { const v = Object.fromEntries(new FormData($('form'))); txForm({ ...txDraft, ...v, cents: Math.round(v.cents * 100), type }); },
  editTx: id => txForm(data.transactions.find(t => t.id === id)),
  delTx: id => { if (confirm('Excluir esta movimentação?')) { data.transactions = data.transactions.filter(t => t.id !== id); commit(); } },
  newAccount: () => modal('Nova conta', field('name', 'Nome', '', 'text', 'required') + field('opening', 'Saldo inicial (R$)', '0', 'number', 'step="0.01" required'),
    v => { if (!v.name.trim()) throw new Error('Informe o nome.'); data.accounts.push({ id: Core.uid(), name: v.name.trim(), opening: Math.round(v.opening * 100) }); }),
  newCat: () => catForm(), addSub: id => catForm(null, id), editCat: id => catForm(cat(id)),
  delCat: id => { if (confirm('Excluir esta categoria?')) try { Core.removeCategory(data, id); commit(); } catch (e) { alert(e.message); } },
  view: v => {
    for (const s of document.querySelectorAll('#financeApp main section')) s.hidden = s.id !== v;
    document.querySelectorAll('.nav button').forEach(b => b.classList.toggle('active', b.dataset.id === v));
    $('month').hidden = v === 'reports';
    $('title').textContent = document.querySelector(`.nav [data-id="${v}"]`).dataset.title;
  },
  close,
  backup: () => {
    const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' }));
    a.download = `meu-financeiro-backup-${today()}.json`; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  },
  import: () => $('file').click()
};
document.addEventListener('click', e => { const el = e.target.closest('[data-act]'); if (el && data && KEY) actions[el.dataset.act]?.(el.dataset.id, el); });
$('form').onsubmit = e => {
  e.preventDefault();
  if (!data || !KEY || !onSave) return;
  try { onSave(Object.fromEntries(new FormData(e.target))); close(); commit(); } catch (x) { alert(x.message); }
};
$('file').onchange = async e => {
  const f = e.target.files[0]; if (!f || !KEY || !data) return;
  const generation = localGeneration;
  try { const d = Core.parseBackup(await f.text()); if (generation !== localGeneration || !KEY || !data) return; if (confirm('Substituir os dados atuais pelo backup?')) { data = d; commit(); alert('Backup restaurado.'); } }
  catch (x) { alert(x.message); }
  e.target.value = '';
};
$('month').value = today().slice(0, 7);
$('month').onchange = render;
$('search').oninput = $('filter').onchange = render;
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('./sw.js').catch(() => {});
