import { api } from '../api.js';
import { $, $$, esc, options, formData, toast, cap, CATEGORIES, BLOCKS } from '../ui.js';

export default async function newRequest(view, params, ctx) {
  const user = ctx.user;
  const admin = user.role === 'admin';
  const assets = admin ? await api.get('/assets') : [];
  ctx.setTitle(['Workspace', admin ? 'New work order' : 'New request']);

  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>${admin ? 'New work order' : 'Report a problem'}</h1>
        <p>${admin ? 'Log a job directly. It enters the queue with an SLA clock.' : `Block ${esc(user.block)}${user.room ? ` · room ${esc(user.room)}` : ''}. The SLA clock starts the moment you submit.`}</p>
      </div>
    </div>
    <div class="grid-2">
      <form class="panel panel-body" id="form">
        <div class="field">
          <label>Where is the problem</label>
          <div class="seg" id="scope">
            <label><input type="radio" name="scope" value="room" checked><span>${admin ? 'Private room' : 'My room'}</span></label>
            <label><input type="radio" name="scope" value="common"><span>Common area</span></label>
          </div>
        </div>
        <div class="field">
          <label for="title">Title</label>
          <input class="input" id="title" name="title" required minlength="5" maxlength="120" placeholder="Geyser not heating in bathroom">
        </div>
        <div class="field">
          <label for="description">Details</label>
          <textarea class="input" id="description" name="description" required minlength="10" maxlength="2000" placeholder="What happened, since when, anything you already tried"></textarea>
        </div>
        <div class="row">
          <div class="field"><label for="category">Category</label><select class="input" id="category" name="category">${options(CATEGORIES, 'plumbing', Object.fromEntries(CATEGORIES.map((c) => [c, cap(c)])))}</select></div>
          <div class="field"><label for="priority">Priority</label><select class="input" id="priority" name="priority">${options(['low', 'medium', 'high'], 'medium', { low: 'Low · 72h', medium: 'Medium · 24h', high: 'High · 4h' })}</select></div>
        </div>
        <div class="row">
          ${admin ? `<div class="field"><label for="block">Block</label><select class="input" id="block" name="block">${options(BLOCKS, 'A', Object.fromEntries(BLOCKS.map((b) => [b, `Block ${b}`])))}</select></div>` : ''}
          <div class="field"><label for="location">Location</label><input class="input" id="location" name="location" maxlength="60" placeholder="${admin ? 'B-204 or 2nd floor corridor' : user.room ? `Defaults to ${esc(user.room)}` : 'Room or area'}"></div>
        </div>
        ${admin ? `<div class="field"><label for="asset">Asset</label><select class="input" id="asset" name="asset"><option value="">None</option>${assets.map((a) => `<option value="${a._id}" data-block="${a.block}">${esc(a.tag)} · ${esc(a.name)}</option>`).join('')}</select></div>` : ''}
        <div style="display:flex;gap:8px;justify-content:flex-end">
          <a class="btn ghost" href="#/orders">Cancel</a>
          <button class="btn primary" id="submit">Submit</button>
        </div>
      </form>
      <aside class="stack">
        <section class="panel panel-body">
          <div class="section-title" style="margin-top:0">What happens next</div>
          <ol class="dim" style="margin:0;padding-left:18px;line-height:1.9;font-size:13px">
            <li>The warden dispatches a technician with the right skill.</li>
            <li>You get a notification when work starts and when it is done.</li>
            <li>You rate the fix to close the request.</li>
          </ol>
        </section>
        <section class="panel panel-body" id="common-hint" hidden>
          <div class="section-title" style="margin-top:0">Common area requests</div>
          <p class="dim" style="margin:0;font-size:13px">Everyone in your block can see these and mark themselves affected. Three or more affected residents move the job to high priority automatically.</p>
        </section>
      </aside>
    </div>`;

  const form = $('#form', view);
  $$('input[name="scope"]', form).forEach((r) => {
    r.onchange = () => { $('#common-hint', view).hidden = form.scope.value !== 'common'; };
  });

  form.onsubmit = async (e) => {
    e.preventDefault();
    const body = formData(form);
    if (!body.asset) delete body.asset;
    $('#submit', view).disabled = true;
    try {
      const res = await api.post('/work-orders', body);
      toast(`${res.data.code} raised`);
      ctx.refreshCounts();
      ctx.go(`order/${res.data._id}`);
    } catch (err) {
      toast(err.message, true);
      $('#submit', view).disabled = false;
    }
  };
}
