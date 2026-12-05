import { api, qs } from '../api.js';
import { $, $$, esc, sla, status, prio, ago, icons, options, toast, CATEGORIES, BLOCKS } from '../ui.js';
import { exportCsv } from './overview.js';

const TABS = [
  ['active', 'Active'],
  ['overdue', 'Past SLA'],
  ['open', 'Unassigned'],
  ['resolved', 'Resolved'],
  ['closed', 'Closed'],
  ['', 'All'],
];

const state = { tab: 'active', category: '', block: '', priority: '', source: '', q: '', sort: 'new', page: 1 };

export default async function orders(view, params, ctx) {
  const role = ctx.user.role;
  if (params.flag === 'overdue') Object.assign(state, { tab: 'overdue', page: 1 });
  ctx.setTitle(['Workspace', role === 'resident' ? 'My requests' : 'Work orders']);

  const query = {
    status: state.tab === 'overdue' ? '' : state.tab,
    overdue: state.tab === 'overdue' ? 'true' : '',
    category: state.category,
    block: state.block,
    priority: state.priority,
    source: state.source,
    q: state.q,
    sort: state.sort === 'due' ? 'due' : '',
    page: state.page,
    limit: 25,
  };
  const data = await api.get(`/work-orders${qs(query)}`);

  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>${role === 'resident' ? 'My requests' : 'Work orders'}</h1>
        <p>${role === 'resident' ? 'Everything you raised, joined, or that affects your block.' : role === 'technician' ? 'Jobs assigned to you.' : 'Every request and preventive job across all blocks.'}</p>
      </div>
      <div class="actions">
        ${role === 'admin' ? `<button class="btn" id="export">${icons.download}Export CSV</button>` : ''}
        ${role !== 'technician' ? `<a class="btn primary" href="#/new">${icons.plus}New ${role === 'admin' ? 'work order' : 'request'}</a>` : ''}
      </div>
    </div>

    <div class="toolbar">
      <div class="seg" id="tabs">${TABS.map(([key, label]) => `<button data-tab="${key}" class="${state.tab === key ? 'on' : ''}">${label}</button>`).join('')}</div>
      <input class="input grow" id="q" placeholder="Search by title, code or location" value="${esc(state.q)}">
    </div>
    <div class="toolbar">
      <select class="input" data-f="category"><option value="">All categories</option>${options(CATEGORIES, state.category)}</select>
      ${role === 'admin' ? `<select class="input" data-f="block"><option value="">All blocks</option>${options(BLOCKS, state.block, Object.fromEntries(BLOCKS.map((b) => [b, `Block ${b}`])))}</select>` : ''}
      <select class="input" data-f="priority"><option value="">Any priority</option>${options(['high', 'medium', 'low'], state.priority)}</select>
      ${role === 'admin' ? `<select class="input" data-f="source"><option value="">Any source</option>${options(['request', 'preventive'], state.source, { request: 'Resident request', preventive: 'Preventive plan' })}</select>` : ''}
      <div class="seg" style="margin-left:auto"><button data-sort="new" class="${state.sort === 'new' ? 'on' : ''}">Newest</button><button data-sort="due" class="${state.sort === 'due' ? 'on' : ''}">Due first</button></div>
    </div>

    <section class="panel">
      ${data.items.length ? `
      <table class="data">
        <thead><tr><th>Code</th><th>Title</th><th>Category</th><th>Priority</th><th>SLA</th>${role === 'admin' ? '<th>Technician</th>' : ''}<th>Status</th><th>Raised</th></tr></thead>
        <tbody>
          ${data.items.map((w) => `
            <tr class="link" data-id="${w._id}">
              <td class="code">${esc(w.code)}</td>
              <td class="title-cell"><b>${esc(w.title)}</b><span>Block ${esc(w.block)} · ${esc(w.location || 'common area')}${w.source === 'preventive' ? ' · preventive' : ''}${w.affectedCount > 1 ? ` · ${w.affectedCount} affected` : ''}</span></td>
              <td class="dim">${esc(w.category)}</td>
              <td>${prio(w.priority)}</td>
              <td>${sla(w)}</td>
              ${role === 'admin' ? `<td class="${w.assignedTo ? '' : 'faint'}">${esc(w.assignedTo?.name || 'Unassigned')}</td>` : ''}
              <td>${status(w.status)}</td>
              <td class="faint mono" style="font-size:12px;white-space:nowrap">${ago(w.createdAt)}</td>
            </tr>`).join('')}
        </tbody>
      </table>` : '<div class="empty">No work orders match these filters.</div>'}
    </section>
    <div class="toolbar" style="margin-top:12px">
      <span class="faint mono" style="font-size:12px">${data.total} result${data.total === 1 ? '' : 's'} · page ${data.page} of ${data.pages}</span>
      <div style="margin-left:auto;display:flex;gap:6px">
        <button class="btn sm" id="prev" ${data.page <= 1 ? 'disabled' : ''}>Previous</button>
        <button class="btn sm" id="next" ${data.page >= data.pages ? 'disabled' : ''}>Next</button>
      </div>
    </div>`;

  const refresh = (patch) => {
    Object.assign(state, { page: 1 }, patch);
    if (params.flag) ctx.go('orders');
    else ctx.reload();
  };

  $$('[data-tab]', view).forEach((b) => { b.onclick = () => refresh({ tab: b.dataset.tab }); });
  $$('[data-sort]', view).forEach((b) => { b.onclick = () => refresh({ sort: b.dataset.sort }); });
  $$('[data-f]', view).forEach((s) => { s.onchange = () => refresh({ [s.dataset.f]: s.value }); });
  $$('tr[data-id]', view).forEach((tr) => { tr.onclick = () => ctx.go(`order/${tr.dataset.id}`); });

  let timer;
  const q = $('#q', view);
  q.oninput = () => {
    clearTimeout(timer);
    timer = setTimeout(() => refresh({ q: q.value.trim() }), 300);
  };
  if (state.q) {
    q.focus();
    q.setSelectionRange(q.value.length, q.value.length);
  }

  $('#prev', view).onclick = () => { state.page -= 1; ctx.reload(); };
  $('#next', view).onclick = () => { state.page += 1; ctx.reload(); };
  const exportBtn = $('#export', view);
  if (exportBtn) exportBtn.onclick = () => exportCsv().catch((err) => toast(err.message, true));
}
