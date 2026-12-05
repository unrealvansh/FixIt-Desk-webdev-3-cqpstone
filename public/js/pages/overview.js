import { api, qs } from '../api.js';
import { $$, esc, sla, status, prio, ago, ring, icons, cap, toast, CATEGORIES, BLOCKS } from '../ui.js';

export default async function overview(view, params, ctx) {
  if (ctx.user.role === 'admin') return adminOverview(view, ctx);
  if (ctx.user.role === 'technician') return technicianQueue(view, ctx);
  return residentHome(view, ctx);
}

const orderRow = (w, extra = '') => `
  <tr class="link" data-go="order/${w._id}">
    <td class="code">${esc(w.code)}</td>
    <td class="title-cell"><b>${esc(w.title)}</b><span>Block ${esc(w.block)} · ${esc(w.location || 'common area')}</span></td>
    <td>${prio(w.priority)}</td>
    <td>${sla(w)}</td>
    <td>${status(w.status)}</td>
    ${extra}
  </tr>`;

function bindLinks(view, ctx) {
  $$('[data-go]', view).forEach((el) => {
    el.onclick = (e) => {
      if (e.target.closest('button')) return;
      ctx.go(el.dataset.go);
    };
  });
}

async function exportCsv() {
  const blob = await api.blob('/admin/export.csv');
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: `work-orders-${new Date().toISOString().slice(0, 10)}.csv` });
  a.click();
  URL.revokeObjectURL(url);
}

async function adminOverview(view, ctx) {
  ctx.setTitle(['Workspace', 'Overview']);
  const [s, late] = await Promise.all([
    api.get('/admin/overview'),
    api.get(`/work-orders${qs({ overdue: 'true', sort: 'due', limit: 6 })}`),
  ]);

  const peak = Math.max(1, ...s.days.flatMap((d) => [d.created, d.resolved]));
  const heatMax = Math.max(1, ...s.heat.map((h) => h.count));
  const heatOf = (block, category) => s.heat.find((h) => h.block === block && h.category === category)?.count || 0;
  const busiest = Math.max(1, ...s.technicians.map((t) => t.active));

  view.innerHTML = `
    <div class="page-head">
      <div><h1>Operations overview</h1><p>Live state of every block, measured against service-level targets.</p></div>
      <div class="actions">
        <button class="btn" id="export">${icons.download}Export CSV</button>
        <a class="btn primary" href="#/orders?overdue">${icons.bolt}Clear overdue</a>
      </div>
    </div>

    <section class="kpis">
      <div class="kpi"><div class="label">Active</div><div class="value">${s.active}</div><div class="sub">${s.preventive} preventive to date</div></div>
      <div class="kpi"><div class="label">Unassigned</div><div class="value">${s.unassigned}</div><div class="sub">waiting for dispatch</div></div>
      <div class="kpi ${s.overdue ? 'hot' : ''}"><div class="label">Past SLA</div><div class="value">${s.overdue}</div><div class="sub">open and late right now</div></div>
      <div class="kpi"><div class="label">SLA met</div><div style="display:flex;align-items:center;gap:12px;margin-top:6px">${ring(s.slaCompliance ?? 0, s.slaCompliance == null ? '-' : `${s.slaCompliance}`)}<div class="sub" style="margin:0">of ${s.resolved} resolved<br>jobs on time</div></div></div>
      <div class="kpi"><div class="label">Mean time to repair</div><div class="value">${s.mttrHours ?? '-'}<small>h</small></div><div class="sub">raised to resolved</div></div>
      <div class="kpi"><div class="label">Resident rating</div><div class="value">${s.avgRating ?? '-'}<small>/5</small></div><div class="sub">across closed jobs</div></div>
    </section>

    <div class="grid-2" style="margin-bottom:16px">
      <section class="panel">
        <div class="panel-head"><h2>Throughput</h2><div class="legend" style="margin-left:auto"><span><i style="background:#3a3b42"></i>Raised</span><span><i style="background:var(--accent)"></i>Resolved</span></div></div>
        <div class="panel-body">
          <div class="bars">
            ${s.days.map((d) => `<div class="day" title="${d.date}: ${d.created} raised, ${d.resolved} resolved"><i class="c" style="height:${(d.created / peak) * 100}%"></i><i class="r" style="height:${(d.resolved / peak) * 100}%"></i></div>`).join('')}
          </div>
          <div class="bars-axis">${s.days.map((d, i) => `<span>${i % 2 === 0 ? d.date.slice(8) : ''}</span>`).join('')}</div>
        </div>
      </section>
      <section class="panel">
        <div class="panel-head"><h2>Where issues come from</h2><span class="meta">last 30 days</span></div>
        <div class="panel-body heat">
          <div class="heat-row"><span></span>${BLOCKS.map((b) => `<span class="head">Block ${b}</span>`).join('')}</div>
          ${CATEGORIES.map((c) => `
            <div class="heat-row"><span class="h">${c}</span>
              ${BLOCKS.map((b) => {
                const n = heatOf(b, c);
                const alpha = n ? 0.15 + (n / heatMax) * 0.75 : 0;
                return `<span class="cell" title="Block ${b}, ${c}: ${n}" style="${n ? `background:rgba(255,107,61,${alpha.toFixed(2)});color:${alpha > 0.5 ? '#160a04' : 'var(--text)'}` : ''}">${n || ''}</span>`;
              }).join('')}
            </div>`).join('')}
        </div>
      </section>
    </div>

    <div class="grid-2">
      <section class="panel">
        <div class="panel-head"><h2>Technician load</h2><a class="meta" href="#/people">manage team</a></div>
        ${s.technicians.length ? `
        <table class="data">
          <thead><tr><th>Technician</th><th>Active</th><th></th><th class="num">Done</th><th class="num">On time</th><th class="num">Rating</th></tr></thead>
          <tbody>
            ${s.technicians.map((t) => `
              <tr>
                <td class="title-cell"><b>${esc(t.name)}</b><span>${esc((t.skills || []).join(', '))}</span></td>
                <td class="mono">${t.active}</td>
                <td style="width:30%"><div class="meter ${t.active === busiest && t.active > 2 ? 'hot' : ''}"><i style="width:${(t.active / busiest) * 100}%"></i></div></td>
                <td class="num">${t.done}</td>
                <td class="num">${t.done ? Math.round((t.onTime / t.done) * 100) + '%' : '-'}</td>
                <td class="num">${t.rating ?? '-'}</td>
              </tr>`).join('')}
          </tbody>
        </table>` : '<div class="empty">No jobs assigned yet.</div>'}
      </section>
      <section class="stack">
        <div class="panel">
          <div class="panel-head"><h2>Past SLA</h2><span class="meta">${late.total} total</span></div>
          ${late.items.length ? late.items.map((w) => `
            <div class="list-item link" data-go="order/${w._id}">
              <div class="grow"><b>${esc(w.title)}</b><p><span class="code">${esc(w.code)}</span> · Block ${esc(w.block)} · ${w.assignedTo ? esc(w.assignedTo.name) : '<span class="accent">unassigned</span>'}</p></div>
              ${sla(w)}
            </div>`).join('') : '<div class="empty">Nothing is late. Every open job is inside its SLA.</div>'}
        </div>
        <div class="panel">
          <div class="panel-head"><h2>Repeat failures</h2><span class="meta">3+ requests in 90 days</span></div>
          ${s.repeatAssets.length ? s.repeatAssets.map((a) => `
            <div class="list-item link" data-go="assets/${a.id}">
              <div class="grow"><b>${esc(a.name)}</b><p><span class="code">${esc(a.tag)}</span> · Block ${esc(a.block)}</p></div>
              <span class="tag warn">${a.failures} failures</span>
            </div>`).join('') : '<div class="empty">No asset is failing repeatedly.</div>'}
        </div>
      </section>
    </div>`;

  $$('#export', view)[0].onclick = () => exportCsv().catch((err) => toast(err.message, true));
  bindLinks(view, ctx);
}

async function technicianQueue(view, ctx) {
  ctx.setTitle(['Workspace', 'My queue']);
  const [queue, done] = await Promise.all([
    api.get(`/work-orders${qs({ status: 'active', sort: 'due', limit: 50 })}`),
    api.get(`/work-orders${qs({ status: 'resolved', limit: 5 })}`),
  ]);
  const now = Date.now();
  const late = queue.items.filter((w) => new Date(w.dueAt) < now).length;
  const soon = queue.items.filter((w) => new Date(w.dueAt) >= now && new Date(w.dueAt) - now < 4 * 3600000).length;

  view.innerHTML = `
    <div class="page-head">
      <div><h1>Good to see you, ${esc(ctx.user.name.split(' ')[0])}</h1><p>Your jobs, sorted by how soon they are due.</p></div>
    </div>
    <section class="kpis" style="grid-template-columns:repeat(4,1fr)">
      <div class="kpi"><div class="label">In queue</div><div class="value">${queue.total}</div></div>
      <div class="kpi ${late ? 'hot' : ''}"><div class="label">Past SLA</div><div class="value">${late}</div></div>
      <div class="kpi"><div class="label">Due in 4 hours</div><div class="value">${soon}</div></div>
      <div class="kpi"><div class="label">Awaiting rating</div><div class="value">${done.total}</div></div>
    </section>
    <section class="panel">
      <div class="panel-head"><h2>Queue</h2><span class="meta">${esc((ctx.user.skills || []).join(' · '))}</span></div>
      ${queue.items.length ? `
      <table class="data">
        <thead><tr><th>Code</th><th>Job</th><th>Priority</th><th>SLA</th><th>Status</th><th></th></tr></thead>
        <tbody>${queue.items.map((w) => orderRow(w, `<td style="text-align:right">${
          w.status === 'assigned'
            ? `<button class="btn sm" data-move="${w._id}" data-to="in_progress">Start</button>`
            : `<button class="btn sm primary" data-move="${w._id}" data-to="resolved">Resolve</button>`}</td>`)).join('')}
        </tbody>
      </table>` : '<div class="empty">Your queue is clear.</div>'}
    </section>`;

  $$('[data-move]', view).forEach((btn) => {
    btn.onclick = async () => {
      btn.disabled = true;
      try {
        await api.patch(`/work-orders/${btn.dataset.move}/status`, { status: btn.dataset.to });
        toast(btn.dataset.to === 'resolved' ? 'Marked as resolved' : 'Job started');
        ctx.reload();
      } catch (err) {
        toast(err.message, true);
        btn.disabled = false;
      }
    };
  });
  bindLinks(view, ctx);
}

async function residentHome(view, ctx) {
  ctx.setTitle([`Block ${ctx.user.block}`, 'Home']);
  const [mine, notices] = await Promise.all([
    api.get(`/work-orders${qs({ status: 'active', limit: 50 })}`),
    api.get('/notices'),
  ]);
  const me = String(ctx.user.id);
  const isMine = (w) => String(w.raisedBy?._id ?? w.raisedBy) === me;
  const own = mine.items.filter(isMine);
  const block = mine.items.filter((w) => !isMine(w) && w.scope === 'common');

  view.innerHTML = `
    <div class="page-head">
      <div><h1>Hi ${esc(ctx.user.name.split(' ')[0])}</h1><p>Room ${esc(ctx.user.room || '-')}, Block ${esc(ctx.user.block)}. Report anything that needs fixing and track it here.</p></div>
      <div class="actions"><a class="btn primary" href="#/new">${icons.plus}New request<kbd style="margin-left:4px">C</kbd></a></div>
    </div>
    <div class="grid-2">
      <div class="stack">
        <section class="panel">
          <div class="panel-head"><h2>Your open requests</h2><a class="meta" href="#/orders">see all</a></div>
          ${own.length ? `<table class="data"><tbody>${own.map((w) => orderRow(w)).join('')}</tbody></table>`
            : '<div class="empty">Nothing open. Press <kbd>C</kbd> to raise a request.</div>'}
        </section>
        <section class="panel">
          <div class="panel-head"><h2>Happening in Block ${esc(ctx.user.block)}</h2><span class="meta">common areas</span></div>
          ${block.length ? block.map((w) => {
            const joined = (w.affected || []).map(String).includes(me);
            return `
            <div class="list-item link" data-go="order/${w._id}">
              <div class="grow"><b>${esc(w.title)}</b><p>${esc(w.location || '')} · raised ${ago(w.createdAt)} · ${status(w.status)}</p></div>
              <span class="mono faint" style="font-size:12px;padding-top:4px">${w.affectedCount} affected</span>
              <button class="btn sm ${joined ? '' : 'primary'}" data-join="${w._id}">${joined ? 'Joined' : 'Me too'}</button>
            </div>`;
          }).join('') : '<div class="empty">No shared issues in your block right now.</div>'}
        </section>
      </div>
      <section class="panel">
        <div class="panel-head"><h2>Notices</h2></div>
        ${notices.length ? notices.slice(0, 6).map((n) => `
          <div class="list-item">
            <div class="grow"><b>${esc(n.title)}</b>${n.pinned ? ' <span class="tag warn" style="margin-left:6px">pinned</span>' : ''}<p>${esc(n.body)}</p>
            <div class="faint mono" style="font-size:11px;margin-top:4px">${n.block ? `Block ${esc(n.block)}` : 'All blocks'} · ${ago(n.createdAt)}</div></div>
          </div>`).join('') : '<div class="empty">No notices.</div>'}
      </section>
    </div>`;

  $$('[data-join]', view).forEach((btn) => {
    btn.onclick = async () => {
      try {
        const res = await api.post(`/work-orders/${btn.dataset.join}/affected`);
        toast(res.data.priority === 'high' ? 'Added. This issue is now high priority' : 'Updated');
        ctx.reload();
      } catch (err) {
        toast(err.message, true);
      }
    };
  });
  bindLinks(view, ctx);
}

export { orderRow, bindLinks, exportCsv, cap };
