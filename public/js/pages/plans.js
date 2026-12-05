import { api } from '../api.js';
import { $, $$, esc, options, formData, toast, cap, stamp, ago, prio, CATEGORIES, BLOCKS } from '../ui.js';

export default async function plans(view, params, ctx) {
  ctx.setTitle(['Workspace', 'Maintenance plans']);
  const [list, assets] = await Promise.all([api.get('/plans'), api.get('/assets')]);
  const due = list.filter((p) => p.active && new Date(p.nextDueAt) <= Date.now()).length;

  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Maintenance plans</h1>
        <p>Recurring jobs that open work orders on their own, so tanks get cleaned and filters get changed before anyone has to complain.${due ? ` <span class="accent">${due} due now.</span>` : ''}</p>
      </div>
    </div>
    <details class="drawer">
      <summary>New plan</summary>
      <form class="panel-body" id="add">
        <div class="row">
          <div class="field"><label>Title</label><input class="input" name="title" required maxlength="120" placeholder="Water tank cleaning"></div>
          <div class="field"><label>Repeat every (days)</label><input class="input" type="number" name="everyDays" required min="1" max="365" value="30"></div>
        </div>
        <div class="field"><label>Checklist</label><textarea class="input" name="description" maxlength="1000" placeholder="Drain, scrub, chlorinate, refill"></textarea></div>
        <div class="row-3">
          <div class="field"><label>Category</label><select class="input" name="category">${options(CATEGORIES, 'plumbing', Object.fromEntries(CATEGORIES.map((c) => [c, cap(c)])))}</select></div>
          <div class="field"><label>Priority</label><select class="input" name="priority">${options(['low', 'medium', 'high'], 'low')}</select></div>
          <div class="field"><label>Block</label><select class="input" name="block">${options(BLOCKS, 'A', Object.fromEntries(BLOCKS.map((b) => [b, `Block ${b}`])))}</select></div>
        </div>
        <div class="row-3">
          <div class="field"><label>Location</label><input class="input" name="location" maxlength="60" placeholder="Terrace"></div>
          <div class="field"><label>Asset</label><select class="input" name="asset"><option value="">None</option>${assets.map((a) => `<option value="${a._id}">${esc(a.tag)} · ${esc(a.name)}</option>`).join('')}</select></div>
          <div class="field"><label>First run</label><input class="input" type="date" name="nextDueAt"></div>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn primary">Create plan</button></div>
      </form>
    </details>
    <section class="panel">
      ${list.length ? `
      <table class="data">
        <thead><tr><th>Plan</th><th>Priority</th><th>Every</th><th>Next run</th><th>Last run</th><th>Active</th><th></th></tr></thead>
        <tbody>
          ${list.map((p) => {
            const late = p.active && new Date(p.nextDueAt) <= Date.now();
            return `
            <tr data-id="${p._id}">
              <td class="title-cell"><b>${esc(p.title)}</b><span>Block ${esc(p.block)}${p.location ? ` · ${esc(p.location)}` : ''}${p.asset ? ` · ${esc(p.asset.tag)}` : ''} · ${esc(p.category)}</span></td>
              <td>${prio(p.priority)}</td>
              <td class="mono dim" style="font-size:12px">${p.everyDays}d</td>
              <td class="mono ${late ? 'accent' : ''}" style="font-size:12px;white-space:nowrap">${p.active ? (late ? 'due now' : ago(p.nextDueAt)) : '-'}</td>
              <td class="mono faint" style="font-size:12px;white-space:nowrap">${p.lastRunAt ? stamp(p.lastRunAt) : 'never'}</td>
              <td><div class="seg"><button data-toggle="${!p.active}" class="${p.active ? 'on' : ''}">${p.active ? 'On' : 'Off'}</button></div></td>
              <td style="text-align:right;white-space:nowrap">
                <button class="btn sm" data-run>Run now</button>
                <button class="btn sm ghost" data-del>Delete</button>
              </td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>` : '<div class="empty">No plans yet. Add the jobs your staff already do on a calendar.</div>'}
    </section>`;

  const act = async (fn, message) => {
    try {
      const res = await fn();
      toast(res?.message || message);
      ctx.refreshCounts();
      ctx.reload();
    } catch (err) {
      toast(err.message, true);
    }
  };

  $$('tr[data-id]', view).forEach((tr) => {
    const id = tr.dataset.id;
    $('[data-toggle]', tr).onclick = (e) => act(() => api.put(`/plans/${id}`, { active: e.currentTarget.dataset.toggle === 'true' }));
    $('[data-run]', tr).onclick = () => act(() => api.post(`/plans/${id}/run`));
    $('[data-del]', tr).onclick = () => confirm('Delete this plan?') && act(() => api.del(`/plans/${id}`));
  });

  const add = $('#add', view);
  add.onsubmit = (e) => {
    e.preventDefault();
    const body = formData(add);
    body.everyDays = Number(body.everyDays);
    act(() => api.post('/plans', body));
  };
}
