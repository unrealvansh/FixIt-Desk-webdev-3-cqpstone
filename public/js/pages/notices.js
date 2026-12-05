import { api } from '../api.js';
import { $, $$, esc, options, formData, toast, ago, BLOCKS } from '../ui.js';

export default async function notices(view, params, ctx) {
  const admin = ctx.user.role === 'admin';
  ctx.setTitle(['Workspace', 'Notices']);
  const list = await api.get('/notices');

  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Notices</h1>
        <p>Planned shutdowns, cleaning drives and anything residents should know before they raise a request.</p>
      </div>
    </div>
    ${admin ? `
    <details class="drawer">
      <summary>Post a notice</summary>
      <form class="panel-body" id="add">
        <div class="field"><label>Title</label><input class="input" name="title" required maxlength="120" placeholder="Water supply off on Sunday, 10am to 1pm"></div>
        <div class="field"><label>Message</label><textarea class="input" name="body" required maxlength="2000"></textarea></div>
        <div class="row">
          <div class="field"><label>Audience</label><select class="input" name="block"><option value="">All blocks</option>${options(BLOCKS, '', Object.fromEntries(BLOCKS.map((b) => [b, `Block ${b} only`])))}</select></div>
          <div class="field"><label>&nbsp;</label><label class="dim" style="display:flex;gap:8px;align-items:center;text-transform:none;letter-spacing:0;font:13px var(--sans)"><input type="checkbox" name="pinned" value="1"> Pin to top</label></div>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn primary">Publish</button></div>
      </form>
    </details>` : ''}
    <section class="panel">
      ${list.length ? list.map((n) => `
        <div class="list-item">
          <div class="grow">
            <div style="display:flex;gap:8px;align-items:center;flex-wrap:wrap">
              <b>${esc(n.title)}</b>
              ${n.pinned ? '<span class="tag warn">pinned</span>' : ''}
              <span class="tag">${n.block ? `Block ${esc(n.block)}` : 'All blocks'}</span>
            </div>
            <p style="white-space:pre-line;margin-top:6px">${esc(n.body)}</p>
            <div class="faint mono" style="font-size:11.5px;margin-top:6px">${esc(n.createdBy?.name || 'Admin')} · ${ago(n.createdAt)}</div>
          </div>
          ${admin ? `<button class="btn sm ghost" data-del="${n._id}">Remove</button>` : ''}
        </div>`).join('') : '<div class="empty">No notices right now.</div>'}
    </section>`;

  $$('[data-del]', view).forEach((b) => {
    b.onclick = async () => {
      if (!confirm('Remove this notice?')) return;
      try {
        await api.del(`/notices/${b.dataset.del}`);
        toast('Notice removed');
        ctx.reload();
      } catch (err) {
        toast(err.message, true);
      }
    };
  });

  const add = $('#add', view);
  if (add) add.onsubmit = async (e) => {
    e.preventDefault();
    const body = formData(add);
    body.pinned = Boolean(body.pinned);
    try {
      await api.post('/notices', body);
      toast('Notice published');
      ctx.reload();
    } catch (err) {
      toast(err.message, true);
    }
  };
}
