import { api, qs } from '../api.js';
import { $, $$, esc, options, formData, toast, cap, day, ago, status, icons, CATEGORIES, BLOCKS } from '../ui.js';

const ASSET_STATUS = { working: 'Working', under_repair: 'Under repair', retired: 'Retired' };
const assetTag = (s) => `<span class="tag ${s === 'working' ? 'ok' : s === 'under_repair' ? 'warn' : ''}">${ASSET_STATUS[s] || s}</span>`;
const blockLabels = Object.fromEntries(BLOCKS.map((b) => [b, `Block ${b}`]));
const catLabels = Object.fromEntries(CATEGORIES.map((c) => [c, cap(c)]));

const filter = { block: '', status: '' };

export default async function assets(view, params, ctx) {
  if (params.id) return assetDetail(view, params.id, ctx);
  const admin = ctx.user.role === 'admin';
  ctx.setTitle(['Workspace', 'Assets']);
  const list = await api.get(`/assets${qs(filter)}`);
  const flagged = list.filter((a) => a.failures90d >= 3).length;

  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Assets</h1>
        <p>Every geyser, pump, router and cooler on record, with its repair history. ${flagged ? `<span class="accent">${flagged} flagged for replacement.</span>` : ''}</p>
      </div>
    </div>
    ${admin ? `
    <details class="drawer" ${params.flag === 'new' ? 'open' : ''}>
      <summary>Register an asset</summary>
      <form class="panel-body" id="add">
        <div class="row-3">
          <div class="field"><label>Tag</label><input class="input" name="tag" required maxlength="20" placeholder="GEY-B3-02"></div>
          <div class="field"><label>Name</label><input class="input" name="name" required maxlength="80" placeholder="Geyser, 3rd floor washroom"></div>
          <div class="field"><label>Category</label><select class="input" name="category">${options(CATEGORIES, 'plumbing', catLabels)}</select></div>
        </div>
        <div class="row-3">
          <div class="field"><label>Block</label><select class="input" name="block">${options(BLOCKS, 'A', blockLabels)}</select></div>
          <div class="field"><label>Location</label><input class="input" name="location" maxlength="60" placeholder="3rd floor"></div>
          <div class="field"><label>Installed on</label><input class="input" type="date" name="installedOn"></div>
        </div>
        <div style="display:flex;justify-content:flex-end;margin-bottom:14px"><button class="btn primary">Add asset</button></div>
      </form>
    </details>` : ''}
    <div class="toolbar">
      <select class="input" data-f="block"><option value="">All blocks</option>${options(BLOCKS, filter.block, blockLabels)}</select>
      <select class="input" data-f="status"><option value="">Any status</option>${options(Object.keys(ASSET_STATUS), filter.status, ASSET_STATUS)}</select>
    </div>
    <section class="panel">
      ${list.length ? `
      <table class="data">
        <thead><tr><th>Tag</th><th>Asset</th><th>Category</th><th>Status</th><th>Requests in 90 days</th><th>Installed</th></tr></thead>
        <tbody>
          ${list.map((a) => `
            <tr class="link" data-id="${a._id}">
              <td class="code">${esc(a.tag)}</td>
              <td class="title-cell"><b>${esc(a.name)}</b><span>Block ${esc(a.block)}${a.location ? ` · ${esc(a.location)}` : ''}</span></td>
              <td class="dim">${esc(a.category)}</td>
              <td>${assetTag(a.status)}</td>
              <td><div style="display:flex;align-items:center;gap:10px"><div class="meter ${a.failures90d >= 3 ? 'hot' : ''}" style="width:80px"><i style="width:${Math.min(100, a.failures90d * 25)}%"></i></div><span class="mono ${a.failures90d >= 3 ? 'accent' : 'dim'}" style="font-size:12px">${a.failures90d}</span></div></td>
              <td class="faint mono" style="font-size:12px">${a.installedOn ? day(a.installedOn) : '-'}</td>
            </tr>`).join('')}
        </tbody>
      </table>` : '<div class="empty">No assets match.</div>'}
    </section>`;

  $$('[data-f]', view).forEach((s) => { s.onchange = () => { filter[s.dataset.f] = s.value; ctx.reload(); }; });
  $$('tr[data-id]', view).forEach((tr) => { tr.onclick = () => ctx.go(`assets/${tr.dataset.id}`); });

  const add = $('#add', view);
  if (add) add.onsubmit = async (e) => {
    e.preventDefault();
    const body = formData(add);
    if (!body.installedOn) delete body.installedOn;
    try {
      await api.post('/assets', body);
      toast('Asset added');
      ctx.go('assets');
    } catch (err) {
      toast(err.message, true);
    }
  };
}

async function assetDetail(view, id, ctx) {
  const admin = ctx.user.role === 'admin';
  const { asset, history, failures90d, replaceSuggested } = await api.get(`/assets/${id}`);
  ctx.setTitle(['Assets', asset.tag]);
  const done = history.filter((w) => w.resolvedAt);
  const avgHours = done.length ? Math.round(done.reduce((s, w) => s + (new Date(w.resolvedAt) - new Date(w.createdAt)), 0) / done.length / 3600000) : null;

  view.innerHTML = `
    <div class="detail">
      <article>
        <div style="display:flex;align-items:center;gap:10px"><span class="code">${esc(asset.tag)}</span>${assetTag(asset.status)}</div>
        <h1>${esc(asset.name)}</h1>
        <p class="desc">Block ${esc(asset.block)}${asset.location ? ` · ${esc(asset.location)}` : ''} · ${cap(asset.category)}</p>
        ${replaceSuggested ? `<div class="callout" style="margin-bottom:16px">${failures90d} resident requests in the last 90 days. Repairing this again is likely costing more than replacing it.</div>` : ''}
        <div class="kpis" style="grid-template-columns:repeat(3,1fr)">
          <div class="kpi"><div class="label">Jobs on record</div><div class="value">${history.length}</div></div>
          <div class="kpi ${failures90d >= 3 ? 'hot' : ''}"><div class="label">Requests in 90 days</div><div class="value">${failures90d}</div></div>
          <div class="kpi"><div class="label">Avg time to fix</div><div class="value">${avgHours === null ? '-' : `${avgHours}<small>h</small>`}</div></div>
        </div>
        <div class="section-title">Work order history</div>
        <section class="panel">
          ${history.length ? history.map((w) => `
            <div class="list-item link" data-order="${w._id}">
              <span class="code">${esc(w.code)}</span>
              <div class="grow"><b>${esc(w.title)}</b><p>${w.source === 'preventive' ? 'Preventive' : 'Resident request'} · ${ago(w.createdAt)}${w.assignedTo ? ` · ${esc(w.assignedTo.name)}` : ''}</p></div>
              ${status(w.status)}
            </div>`).join('') : '<div class="empty">No jobs logged against this asset yet.</div>'}
        </section>
      </article>
      <aside class="stack">
        <section class="panel">
          <dl class="props">
            <dt>Category</dt><dd>${cap(asset.category)}</dd>
            <dt>Block</dt><dd>${esc(asset.block)}</dd>
            <dt>Location</dt><dd>${esc(asset.location || '-')}</dd>
            <dt>Installed</dt><dd>${asset.installedOn ? day(asset.installedOn) : '-'}</dd>
          </dl>
        </section>
        ${admin ? `
        <section class="panel panel-body">
          <div class="field"><label for="astatus">Status</label><select class="input" id="astatus">${options(Object.keys(ASSET_STATUS), asset.status, ASSET_STATUS)}</select></div>
          <div style="display:flex;gap:8px">
            <a class="btn" href="#/new">${icons.plus}Raise job</a>
            <button class="btn danger" id="remove" style="margin-left:auto">Delete</button>
          </div>
        </section>` : ''}
      </aside>
    </div>`;

  $$('[data-order]', view).forEach((el) => { el.onclick = () => ctx.go(`order/${el.dataset.order}`); });
  if (!admin) return;

  $('#astatus', view).onchange = async (e) => {
    try {
      await api.put(`/assets/${id}`, { status: e.target.value });
      toast('Asset updated');
      ctx.reload();
    } catch (err) {
      toast(err.message, true);
    }
  };
  $('#remove', view).onclick = async () => {
    if (!confirm(`Delete ${asset.tag}?`)) return;
    try {
      await api.del(`/assets/${id}`);
      toast('Asset deleted');
      ctx.go('assets');
    } catch (err) {
      toast(err.message, true);
    }
  };
}
