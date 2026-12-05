import { api } from '../api.js';
import { esc } from '../ui.js';

export default async function activity(view, params, ctx) {
  ctx.setTitle(['Workspace', 'Activity log']);
  const lines = await api.get('/admin/activity?limit=200');

  view.innerHTML = `
    <div class="page-head">
      <div>
        <h1>Activity log</h1>
        <p>Append-only audit trail written by the event bus. Every create, dispatch, status change and escalation lands here.</p>
      </div>
      <div class="actions"><button class="btn" id="refresh">Refresh</button></div>
    </div>
    <section class="panel">
      ${lines.length ? `<div class="log">${lines.map(esc).join('\n')}</div>` : '<div class="empty">Nothing logged yet. Activity appears here as work orders move.</div>'}
    </section>`;

  view.querySelector('#refresh').onclick = () => ctx.reload();
}
