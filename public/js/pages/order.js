import { api } from '../api.js';
import { $, $$, esc, sla, status, prio, stamp, ago, initials, formData, toast, cap, STATUS_LABEL } from '../ui.js';

const sameId = (a, b) => String(a?._id ?? a ?? '') === String(b?._id ?? b ?? '');

export default async function order(view, { id }, ctx) {
  const w = await api.get(`/work-orders/${id}`);
  const user = ctx.user;
  const role = user.role;
  const mine = sameId(w.raisedBy, user.id);
  const joined = (w.affected || []).some((a) => sameId(a, user.id));
  const active = ['open', 'assigned', 'in_progress'].includes(w.status);
  const techs = role === 'admin' && ['open', 'assigned'].includes(w.status) ? await api.get('/admin/users?role=technician') : [];

  ctx.setTitle([role === 'resident' ? 'My requests' : 'Work orders', w.code]);

  const actions = [];
  if (role === 'technician' && w.status === 'assigned') actions.push('<button class="btn primary" data-move="in_progress">Start work</button>');
  if (role === 'technician' && w.status === 'in_progress') actions.push('<button class="btn primary" data-move="resolved">Mark resolved</button>');
  if (role === 'resident' && !mine && w.scope === 'common' && active) actions.push(`<button class="btn ${joined ? '' : 'primary'}" id="join">${joined ? 'Leave' : 'I am affected too'}</button>`);
  if (((role === 'resident' && mine) || role === 'admin') && ['open', 'assigned'].includes(w.status)) actions.push('<button class="btn danger" id="cancel">Cancel</button>');

  view.innerHTML = `
    <div class="detail">
      <article>
        <div style="display:flex;align-items:center;gap:10px;flex-wrap:wrap">
          <span class="code">${esc(w.code)}</span>${status(w.status)}${w.overdue && active ? '<span class="tag warn">past SLA</span>' : ''}${w.source === 'preventive' ? '<span class="tag">preventive</span>' : ''}${w.escalated ? '<span class="tag warn">escalated</span>' : ''}
        </div>
        <h1>${esc(w.title)}</h1>
        <p class="desc">${esc(w.description)}</p>
        ${actions.length ? `<div style="display:flex;gap:8px;flex-wrap:wrap;margin-bottom:8px">${actions.join('')}</div>` : ''}
        ${role === 'technician' && active && w.status !== 'open' ? '<input class="input" id="note" placeholder="Work note for the timeline (optional)" style="max-width:520px">' : ''}

        ${role === 'resident' && mine && w.status === 'resolved' ? `
          <div class="section-title">Rate the work to close this request</div>
          <form id="rate" class="panel panel-body" style="max-width:520px">
            <div class="stars" id="stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" data-star="${n}" aria-label="${n} stars">&#9733;</button>`).join('')}</div>
            <input type="hidden" name="rating" value="">
            <input class="input" name="feedback" placeholder="Anything to add? (optional)" style="margin:10px 0">
            <button class="btn primary">Close request</button>
          </form>` : ''}

        ${w.rating ? `<div class="section-title">Resident rating</div><div class="stars">${[1, 2, 3, 4, 5].map((n) => `<button type="button" class="${n <= w.rating ? 'on' : ''}" disabled>&#9733;</button>`).join('')}</div>${w.feedback ? `<p class="dim">${esc(w.feedback)}</p>` : ''}` : ''}

        <div class="section-title">Timeline</div>
        <ul class="timeline">
          ${w.history.map((h, i) => `
            <li class="${i === w.history.length - 1 ? 'mark' : ''}">
              <div><b style="font-weight:500">${STATUS_LABEL[h.status] || h.status}</b> <span class="dim">by ${esc(h.by?.name || 'system')}</span></div>
              <div class="when">${stamp(h.at)} · ${ago(h.at)}</div>
              ${h.note ? `<div class="note">${esc(h.note)}</div>` : ''}
            </li>`).join('')}
        </ul>

        <div class="section-title">Discussion</div>
        ${w.comments.map((c) => `
          <div class="comment">
            <div class="avatar">${esc(initials(c.by?.name))}</div>
            <div class="body"><b style="font-weight:500">${esc(c.by?.name)}</b> <span class="faint mono" style="font-size:11.5px">${esc(c.by?.role)} · ${ago(c.at)}</span><p>${esc(c.text)}</p></div>
          </div>`).join('') || '<p class="faint">No messages yet.</p>'}
        ${['closed', 'cancelled'].includes(w.status) ? '' : `
          <form id="comment" style="display:flex;gap:8px;margin-top:12px">
            <input class="input" name="text" placeholder="Write a message" required maxlength="1000">
            <button class="btn">Send</button>
          </form>`}
      </article>

      <aside class="stack">
        <section class="panel">
          <dl class="props">
            <dt>Priority</dt><dd>${prio(w.priority)}</dd>
            <dt>SLA</dt><dd>${sla(w)} <span class="faint mono" style="font-size:11.5px">due ${stamp(w.dueAt)}</span></dd>
            <dt>Category</dt><dd>${cap(w.category)}</dd>
            <dt>Where</dt><dd>Block ${esc(w.block)} · ${esc(w.location || 'common area')}</dd>
            <dt>Scope</dt><dd>${w.scope === 'common' ? `Common area · ${w.affectedCount} affected` : 'Private room'}</dd>
            ${w.asset ? `<dt>Asset</dt><dd>${role === 'resident' ? esc(w.asset.name) : `<a class="accent" href="#/assets/${w.asset._id}">${esc(w.asset.tag)}</a> ${esc(w.asset.name)}`}</dd>` : ''}
            <dt>Raised by</dt><dd>${esc(w.raisedBy?.name || 'Maintenance plan')}${w.raisedBy?.room ? ` <span class="faint">${esc(w.raisedBy.room)}</span>` : ''}</dd>
            <dt>Technician</dt><dd>${w.assignedTo ? `${esc(w.assignedTo.name)}${w.assignedTo.phone ? ` <span class="faint mono">${esc(w.assignedTo.phone)}</span>` : ''}` : '<span class="faint">Not assigned</span>'}</dd>
            <dt>Raised</dt><dd>${stamp(w.createdAt)}</dd>
            ${w.resolvedAt ? `<dt>Resolved</dt><dd>${stamp(w.resolvedAt)}</dd>` : ''}
          </dl>
        </section>
        ${techs.length ? `
        <section class="panel">
          <div class="panel-head"><h2>Dispatch</h2></div>
          <div class="panel-body">
            <div class="field">
              <label for="tech">Technician</label>
              <select class="input" id="tech">${techs.filter((t) => t.isActive).map((t) => `<option value="${t.id}" ${sameId(t.id, w.assignedTo) ? 'selected' : ''}>${esc(t.name)}${t.skills?.includes(w.category) ? ' · skill match' : ''}</option>`).join('')}</select>
            </div>
            <div style="display:flex;gap:8px">
              <button class="btn primary" id="assign">${w.assignedTo ? 'Reassign' : 'Assign'}</button>
              <button class="btn" id="auto" title="Pick the least busy technician with the matching skill">Auto-assign</button>
            </div>
          </div>
        </section>` : ''}
      </aside>
    </div>`;

  const run = async (fn, message) => {
    try {
      await fn();
      if (message) toast(message);
      ctx.refreshCounts();
      ctx.reload();
    } catch (err) {
      toast(err.message, true);
    }
  };

  $$('[data-move]', view).forEach((btn) => {
    btn.onclick = () => run(() => api.patch(`/work-orders/${id}/status`, { status: btn.dataset.move, note: $('#note', view)?.value || undefined }), 'Status updated');
  });
  const on = (sel, fn) => { const el = $(sel, view); if (el) el.onclick = fn; };
  on('#join', () => run(() => api.post(`/work-orders/${id}/affected`), joined ? 'Removed' : 'Marked as affected'));
  on('#cancel', () => confirm('Cancel this work order?') && run(() => api.patch(`/work-orders/${id}/cancel`), 'Cancelled'));
  on('#assign', () => run(() => api.patch(`/work-orders/${id}/assign`, { technicianId: $('#tech', view).value }), 'Technician assigned'));
  on('#auto', () => run(async () => {
    const res = await api.patch(`/work-orders/${id}/auto-assign`);
    toast(`Assigned to ${res.data.assignedTo.name}`);
  }));

  const comment = $('#comment', view);
  if (comment) comment.onsubmit = (e) => { e.preventDefault(); run(() => api.post(`/work-orders/${id}/comments`, formData(comment))); };

  const rate = $('#rate', view);
  if (rate) {
    $$('[data-star]', rate).forEach((star) => {
      star.onclick = () => {
        rate.rating.value = star.dataset.star;
        $$('[data-star]', rate).forEach((s) => s.classList.toggle('on', Number(s.dataset.star) <= Number(star.dataset.star)));
      };
    });
    rate.onsubmit = (e) => {
      e.preventDefault();
      if (!rate.rating.value) return toast('Pick a rating first', true);
      run(() => api.post(`/work-orders/${id}/feedback`, { rating: Number(rate.rating.value), feedback: rate.feedback.value }), 'Thanks, request closed');
    };
  }
}
