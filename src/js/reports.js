// Aba Relatórios: tudo é calculado a partir de data; nada é gravado.
const opened = new Set();
let daily = true, barSel = null, pointSel = null;
function period() {
  const p = $('period').value;
  if (p === 'custom') return [$('from').value, $('to').value];
  const n = new Date(), y = n.getFullYear(), m = n.getMonth();
  const day = (mm, d) => new Date(y, mm, d).toLocaleDateString('sv-SE');
  if (p === 'year') return [day(0, 1), day(11, 31)];
  if (p === 'prev') return [day(m - 1, 1), day(m, 0)];
  return [day(m - +p, 1), day(m + 1, 0)];
}
const color = id => `hsl(${(150 + 137.5 * data.categories.filter(c => !c.parentId).findIndex(c => c.id === id)) % 360} 52% 45%)`;
const short = (s, day) => day ? s.slice(8) + '/' + s.slice(5, 7) : s.slice(5, 7) + '/' + s.slice(2, 4);
const panel = (title, html) => `<div class="panel block"><h2>${title}</h2>${html}</div>`;

function line(key, label, g, share, fill, count) {
  const on = opened.has(key);
  return `<button type="button" class="link barrow" data-act="toggle" data-id="${key}" aria-expanded="${on}"><div><span>${on ? '▾' : '▸'} <em class="dot" style="background:${fill}"></em>${esc(label)}${count ? ` (${g.txs.length} lanç.)` : ''}</span><b>${money(g.cents)} (${pct(share)})</b></div><div class="bar"><i style="width:${share}%;background:${fill}"></i></div></button>`;
}
const entries = list => `<div class="child">${list.map(t => `<button type="button" class="link entry" data-act="editTx" data-id="${t.id}"><span>${brDate(t.date)} · ${esc(t.description)}<small>${esc(acc(t.accountId))}</small></span><b>${money(t.cents)}</b></button>`).join('')}</div>`;

function donut(txs, type) {
  const groups = Core.tree(data, txs, type), total = groups.reduce((s, g) => s + g.cents, 0);
  const title = type === 'income' ? 'Receitas por categoria' : 'Despesas por categoria';
  if (!total) return panel(title, empty('Nada registrado neste período.'));
  let at = 0;
  const slices = groups.map(g => {
    const share = g.cents / total * 100, offset = -at; at += share;
    return `<circle data-act="toggle" data-id="${type}:${g.id}" cx="21" cy="21" r="15.9" pathLength="100" fill="none" stroke="${color(g.id)}" stroke-width="7" stroke-dasharray="${share} ${100 - share}" stroke-dashoffset="${offset}" transform="rotate(-90 21 21)"><title>${esc(g.name)}</title></circle>`;
  }).join('');
  const list = groups.map(g => {
    const key = `${type}:${g.id}`, fill = color(g.id);
    let body = '';
    if (opened.has(key)) body = !g.subs ? entries(g.txs) : `<div class="child">${g.subs.map(s => line(`${key}:${s.id}`, s.name, s, s.cents / g.cents * 100, fill, true) + (opened.has(`${key}:${s.id}`) ? entries(s.txs) : '')).join('')}</div>`;
    return line(key, g.name, g, g.cents / total * 100, fill) + body;
  }).join('');
  return panel(title, `<svg class="donut" viewBox="0 0 42 42" role="img" aria-label="${title}">${slices}<text x="21" y="22">${money(total)}</text></svg>${list}`);
}
function bars(from, to) {
  const single = from.slice(0, 7) === to.slice(0, 7), day = single && daily;
  const rows = Core.buckets(from, to, day).map(b => {
    const sum = type => data.transactions.reduce((s, t) => t.type === type && t.date >= b.start && t.date <= b.end ? s + t.cents : s, 0);
    return { ...b, inc: sum('income'), out: sum('expense') };
  });
  const max = Math.max(1, ...rows.map(r => Math.max(r.inc, r.out))), sel = rows.find(r => r.start === barSel);
  const toggle = single ? `<button type="button" class="secondary mini" data-act="daily">${day ? 'Ver total do mês' : 'Ver por dia'}</button>` : '';
  return panel('Receitas e despesas', `<p><em class="dot in"></em>Receitas <em class="dot out"></em>Despesas ${toggle}</p><div class="cols">${rows.map(r =>
    `<button type="button" data-act="bar" data-id="${r.start}" aria-label="${short(r.start, day)}"><span><i class="in" style="height:${r.inc / max * 100}%"></i><i class="out" style="height:${r.out / max * 100}%"></i></span><small>${day ? r.start.slice(8) : short(r.start)}</small></button>`).join('')}</div><p class="tip">${sel ? `${short(sel.start, day)}: receitas ${money(sel.inc)}, despesas ${money(sel.out)}` : 'Toque em uma barra para ver os valores.'}</p>`);
}
function balance(from, to) {
  const day = (new Date(to) - new Date(from)) / 864e5 <= 62;
  const before = new Date(new Date(from) - 864e5).toISOString().slice(0, 10);
  const pts = [{ label: 'Antes do período', v: Core.totalAt(data, before) },
    ...Core.buckets(from, to, day).map(b => ({ label: brDate(b.end), v: Core.totalAt(data, b.end) }))];
  const min = Math.min(...pts.map(p => p.v)), span = Math.max(...pts.map(p => p.v)) - min;
  const step = 290 / (pts.length - 1), x = i => 5 + i * step, y = p => span ? 105 - (p.v - min) / span * 100 : 55;
  const sel = pts[pointSel] || pts[pts.length - 1];
  return panel('Saldo acumulado das contas', `<svg class="linechart" viewBox="0 0 300 110" role="img" aria-label="Evolução do saldo"><polyline points="${pts.map((p, i) => x(i) + ',' + y(p)).join(' ')}"/>${pts.map((p, i) =>
    `<circle cx="${x(i)}" cy="${y(p)}" r="${p === sel ? 4 : 1.8}"/><rect data-act="point" data-id="${i}" x="${x(i) - step / 2}" y="0" width="${step}" height="110"/>`).join('')}</svg><p class="tip">${sel.label}: <b>${money(sel.v)}</b></p><p class="sub">Início: ${money(pts[0].v)}. Toque no gráfico para ver cada ponto.</p>`);
}
function resetReportState() { opened.clear(); daily = true; barSel = pointSel = null; }
function renderReports() {
  if (!data) return;
  const [from, to] = period();
  $('custom').hidden = $('period').value !== 'custom';
  const valid = from && to && from <= to && from >= '1970' && to <= '2100' && (new Date(to) - new Date(from)) / 864e5 <= 3660;
  if (!valid) { $('report').innerHTML = empty('Informe a data inicial e a final (início antes do fim, no máximo 10 anos).'); return; }
  const txs = data.transactions.filter(t => t.date >= from && t.date <= to);
  const sum = type => txs.reduce((s, t) => t.type === type ? s + t.cents : s, 0), inc = sum('income'), out = sum('expense');
  const card = (label, v, cls = '') => `<div class="card"><small>${label}</small><div class="amount ${cls}">${money(v)}</div></div>`;
  $('report').innerHTML = `<p class="sub">${brDate(from)} a ${brDate(to)}</p><div class="cards">${card('Total de receitas', inc, 'green')}${card('Total de despesas', out, 'red')}${card('Resultado do período', inc - out, inc < out ? 'red' : 'green')}${card('Saldo das contas no fim do período', Core.totalAt(data, to))}</div>
  ${inc || out ? '' : empty('Não há receitas nem despesas neste período.')}<div class="two">${donut(txs, 'expense')}${donut(txs, 'income')}</div>${bars(from, to)}${balance(from, to)}`;
}
Object.assign(actions, {
  toggle: key => { opened.has(key) ? opened.delete(key) : opened.add(key); renderReports(); },
  daily: () => { daily = !daily; barSel = null; renderReports(); },
  bar: id => { barSel = id; renderReports(); },
  point: i => { pointSel = +i; renderReports(); }
});
$('period').onchange = $('from').onchange = $('to').onchange = () => {
  if ($('period').value === 'custom' && !$('from').value) { [$('from').value, $('to').value] = [today().slice(0, 8) + '01', today()]; }
  barSel = pointSel = null; renderReports();
};
