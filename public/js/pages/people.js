import { api } from '../api.js';
import { $, $$, esc, formData, toast, cap, initials, CATEGORIES } from '../ui.js';

export default async function people(view, params, ctx) {
  ctx.setTitle(['Workspace', 'People']);
  const [users, overview] = await Promise.all([api.get('/admin/users'), api.get('/admin/overview')]);
  const load = Object.fromEntries(overview.technicians.map((t) => [String(t.id), t]));
  const techs = users.filter((u) => u.role === 'technician');
  const residents = users.filter((u) => u.role === 'resident');

  const toggle = (u) => (String(u.id) === String(ctx.user.id) ? '' : `<button class="btn sm ${u.isActive ? 'ghost' : ''}" data-user="${u.id}" data-active="${!u.isActive}">${u.isActive ? 'Deactivate' : 'Activate'}</button>`);
  const person = (u, sub) => `<div style="display:flex;gap:10px;align-items:center"><div class="avatar">${esc(initials(u.name))}</div><div class="title-cell"><b>${esc(u.name)}</b><span>${sub}</span></div></div>`;

  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>People</h1>
        <p>${techs.length} technicians and ${residents.length} residents. Residents sign up themselves; technicians are added here.</p>
      </div>
    </div>
    <details class="drawer">
      <summary>Add a technician</summary>
      <form class="panel-body" id="add">
        <div class="row">
          <div class="field"><label>Name</label><input class="input" name="name" required maxlength="60"></div>
          <div class="field"><label>Phone</label><input class="input" name="phone" maxlength="15" placeholder="98xxxxxx12"></div>
        </div>
        <div class="row">
          <div class="field"><label>Email</label><input class="input" type="email" name="email" required></div>
          <div class="field"><label>Temporary password</label><input class="input" type="text" name="password" required minlength="6"></div>
        </div>
        <div class="field">
          <label>Skills</label>
          <div style="display:flex;gap:6px;flex-wrap:wrap">${CATEGORIES.map((c) => `<label class="seg"><input type="checkbox" name="skills" value="${c}"><span>${cap(c)}</span></label>`).join('')}</div>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn primary">Add technician</button></div>
      </form>
    </details>

    <div class="section-title">Technicians</div>
    <section class="panel">
      <table class="data">
        <thead><tr><th>Name</th><th>Skills</th><th>Open jobs</th><th>Done in 30d</th><th>On time</th><th>Rating</th><th></th></tr></thead>
        <tbody>
          ${techs.map((u) => {
            const t = load[String(u.id)] || {};
            return `
            <tr class="${u.isActive ? '' : 'faint'}">
              <td>${person(u, `${esc(u.email)}${u.phone ? ` · ${esc(u.phone)}` : ''}`)}</td>
              <td>${(u.skills || []).map((s) => `<span class="tag">${esc(s)}</span>`).join(' ')}</td>
              <td class="mono">${t.active ?? 0}</td>
              <td class="mono">${t.done ?? 0}</td>
              <td class="mono">${t.done ? `${Math.round((t.onTime / t.done) * 100)}%` : '-'}</td>
              <td class="mono">${t.rating ? Number(t.rating).toFixed(1) : '-'}</td>
              <td style="text-align:right">${toggle(u)}</td>
            </tr>`;
          }).join('')}
        </tbody>
      </table>
    </section>

    <div class="section-title">Residents</div>
    <section class="panel">
      <table class="data">
        <thead><tr><th>Name</th><th>Block</th><th>Room</th><th>Status</th><th></th></tr></thead>
        <tbody>
          ${residents.map((u) => `
            <tr class="${u.isActive ? '' : 'faint'}">
              <td>${person(u, esc(u.email))}</td>
              <td class="mono">${esc(u.block || '-')}</td>
              <td class="mono dim">${esc(u.room || '-')}</td>
              <td>${u.isActive ? '<span class="tag ok">active</span>' : '<span class="tag">inactive</span>'}</td>
              <td style="text-align:right">${toggle(u)}</td>
            </tr>`).join('') || '<tr><td colspan="5" class="empty">No residents yet.</td></tr>'}
        </tbody>
      </table>
    </section>`;

  $$('[data-user]', view).forEach((b) => {
    b.onclick = async () => {
      try {
        const res = await api.patch(`/admin/users/${b.dataset.user}/status`, { isActive: b.dataset.active === 'true' });
        toast(res.message);
        ctx.reload();
      } catch (err) {
        toast(err.message, true);
      }
    };
  });

  const add = $('#add', view);
  add.onsubmit = async (e) => {
    e.preventDefault();
    const body = formData(add);
    body.skills = $$('input[name="skills"]:checked', add).map((i) => i.value);
    try {
      await api.post('/admin/technicians', body);
      toast('Technician added');
      ctx.reload();
    } catch (err) {
      toast(err.message, true);
    }
  };
}
