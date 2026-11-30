// FixIt Desk frontend: plain JS, talks to the REST API with fetch + JWT.
// shortcut: token in localStorage (simple for a demo); an httpOnly cookie is safer against XSS in production.
const S = { token: localStorage.getItem('token'), user: JSON.parse(localStorage.getItem('user') || 'null'), sel: null, filter: {}, techs: [] };
const $ = (sel) => document.querySelector(sel);
const view = $('#view');

const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const when = (d) => new Date(d).toLocaleString([], { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit' });
const pill = (kind, v) => `<span class="pill ${kind}-${esc(v)}">${esc(String(v).replace('_', ' '))}</span>`;
const CATS = ['plumbing', 'electrical', 'carpentry', 'internet', 'cleaning', 'other'];
const opts = (list, cur) => list.map((v) => `<option ${v === cur ? 'selected' : ''}>${v}</option>`).join('');

function toast(msg, err = false) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'toast show' + (err ? ' err' : '');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => (t.className = 'toast'), 2600);
}

async function api(path, { method = 'GET', body } = {}) {
  const res = await fetch('/api' + path, {
    method,
    headers: { 'Content-Type': 'application/json', ...(S.token && { Authorization: 'Bearer ' + S.token }) },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (res.status === 401 && S.token) logout();
  if (!res.ok) throw new Error(json.message || `Request failed (${res.status})`);
  return json;
}

const formData = (form) => Object.fromEntries(new FormData(form).entries());

function setSession({ token, user }) {
  Object.assign(S, { token, user });
  localStorage.setItem('token', token);
  localStorage.setItem('user', JSON.stringify(user));
}
function logout() {
  localStorage.clear();
  Object.assign(S, { token: null, user: null, sel: null });
  render();
}

/* ---------------- auth ---------------- */
function authView(tab = 'login') {
  $('#who').innerHTML = '';
  view.innerHTML = `
  <div class="panel auth">
    <div class="tabs"><button data-act="tab" data-tab="login" class="${tab === 'login' ? 'on' : ''}">Log in</button>
    <button data-act="tab" data-tab="register" class="${tab === 'register' ? 'on' : ''}">Resident sign-up</button></div>
    <form id="authForm" data-mode="${tab}">
      ${tab === 'register' ? `<label>Name</label><input name="name" required>
      <div class="row"><div><label>Room</label><input name="room" placeholder="B-204"></div><div><label>Phone</label><input name="phone"></div></div>` : ''}
      <label>Email</label><input name="email" type="email" required autocomplete="username">
      <label>Password</label><input name="password" type="password" required minlength="6" autocomplete="current-password">
      <div class="actions"><button class="primary">${tab === 'login' ? 'Log in' : 'Create account'}</button></div>
    </form>
    <div class="demo">Demo accounts (password Pass@123):<br>
      <button class="small" data-act="demo" data-email="aman@fixit.test">resident</button>
      <button class="small" data-act="demo" data-email="sana@fixit.test">technician</button>
      <button class="small" data-act="demo" data-email="admin@fixit.test">admin</button></div>
  </div>`;
}

/* ---------------- shared pieces ---------------- */
async function ticketList() {
  const q = new URLSearchParams(Object.entries(S.filter).filter(([, v]) => v)).toString();
  const { data } = await api('/tickets?' + q);
  const isAdmin = S.user.role === 'admin';
  return `
  <div class="panel">
    <h2>${{ resident: 'My complaints', technician: 'Assigned to me', admin: 'All complaints' }[S.user.role]} <span class="muted">(${data.total})</span></h2>
    <form id="filterForm" class="row">
      <input name="q" placeholder="Search title" value="${esc(S.filter.q)}">
      <select name="status"><option value="">any status</option>${opts(['open', 'assigned', 'in_progress', 'resolved', 'closed', 'cancelled'], S.filter.status)}</select>
      ${isAdmin ? `<select name="category"><option value="">any category</option>${opts(CATS, S.filter.category)}</select>` : ''}
      <button>Filter</button>
    </form>
    ${data.items.length ? `<table><thead><tr><th>Code</th><th>Title</th><th>Category</th><th>Priority</th><th>Status</th>${isAdmin ? '<th>Technician</th>' : ''}<th>Raised</th></tr></thead><tbody>
      ${data.items.map((t) => `<tr class="click ${t._id === S.sel ? 'sel' : ''}" data-act="open" data-id="${t._id}">
        <td class="code">${esc(t.code)}</td><td>${esc(t.title)}<div class="muted">${esc(t.location)}${t.raisedBy && S.user.role !== 'resident' ? ' · ' + esc(t.raisedBy.name) : ''}</div></td>
        <td>${esc(t.category)}</td><td>${pill('p', t.priority)}</td><td>${pill('s', t.status)}</td>
        ${isAdmin ? `<td>${esc(t.assignedTo?.name || '—')}</td>` : ''}<td class="muted">${when(t.createdAt)}</td></tr>`).join('')}
    </tbody></table>` : '<div class="empty">No complaints here.</div>'}
  </div>
  <div id="detail"></div>`;
}

async function showDetail(id) {
  S.sel = id;
  document.querySelectorAll('tr.click').forEach((tr) => tr.classList.toggle('sel', tr.dataset.id === id));
  const { data: t } = await api('/tickets/' + id);
  const role = S.user.role;
  const act = [];
  if (role === 'admin' && ['open', 'assigned'].includes(t.status)) {
    act.push(`<select id="techPick">${S.techs.map((u) => `<option value="${u.id}" ${u.id === t.assignedTo?._id ? 'selected' : ''}>${esc(u.name)} (${esc((u.skills || []).join(', '))})</option>`).join('')}</select>
      <button class="primary" data-act="assign" data-id="${t._id}">${t.assignedTo ? 'Reassign' : 'Assign'}</button>`);
  }
  if (role === 'technician' && t.status === 'assigned') act.push(`<button class="primary" data-act="status" data-to="in_progress" data-id="${t._id}">Start work</button>`);
  if (role === 'technician' && t.status === 'in_progress') act.push(`<button class="primary" data-act="status" data-to="resolved" data-id="${t._id}">Mark resolved</button>`);
  if (role !== 'technician' && ['open', 'assigned'].includes(t.status)) act.push(`<button class="danger" data-act="cancel" data-id="${t._id}">Cancel complaint</button>`);

  $('#detail').innerHTML = `
  <div class="panel">
    <div class="code">${esc(t.code)} · ${esc(t.category)} · ${esc(t.location)}</div>
    <h2 style="margin-top:4px">${esc(t.title)} ${pill('s', t.status)} ${pill('p', t.priority)}</h2>
    <p>${esc(t.description)}</p>
    <div class="muted">Raised by ${esc(t.raisedBy?.name)} ${t.raisedBy?.room ? '(' + esc(t.raisedBy.room) + ')' : ''} · Technician: ${esc(t.assignedTo ? `${t.assignedTo.name} · ${t.assignedTo.phone || ''}` : 'not assigned')}</div>
    ${t.rating ? `<p>Rating: <b>${'★'.repeat(t.rating)}${'☆'.repeat(5 - t.rating)}</b> ${esc(t.feedback)}</p>` : ''}
    ${role === 'technician' && ['assigned', 'in_progress'].includes(t.status) ? '<label>Work note (optional)</label><input id="note" placeholder="What did you do?">' : ''}
    ${act.length ? `<div class="actions">${act.join('')}</div>` : ''}
    ${role === 'resident' && t.status === 'resolved' ? `
      <h3>Rate the work to close</h3>
      <form id="rateForm" data-id="${t._id}" class="row">
        <select name="rating">${[5, 4, 3, 2, 1].map((n) => `<option value="${n}">${n} ★</option>`).join('')}</select>
        <input name="feedback" placeholder="Feedback (optional)"><button class="primary">Submit</button>
      </form>` : ''}
    <h3>Timeline</h3>
    <ul class="timeline">${t.history.map((h) => `<li>${pill('s', h.status)} <span class="muted">${when(h.at)} · ${esc(h.by?.name)}</span>${h.note ? `<div>${esc(h.note)}</div>` : ''}</li>`).join('')}</ul>
    <h3>Comments</h3>
    ${t.comments.map((c) => `<div class="comment"><span class="muted">${esc(c.by?.name)} (${esc(c.by?.role)}) · ${when(c.at)}</span><div>${esc(c.text)}</div></div>`).join('') || '<div class="muted">No comments yet.</div>'}
    ${!['closed', 'cancelled'].includes(t.status) ? `<form id="commentForm" data-id="${t._id}" class="row" style="margin-top:8px"><input name="text" placeholder="Write a comment" required><button>Post</button></form>` : ''}
  </div>`;
}

const helpPanel = () => `
  <div class="panel">
    <h2>Help desk</h2>
    <form id="askForm"><input name="question" placeholder="e.g. What are hot water timings?" required>
      <div class="actions"><button>Ask</button></div></form>
    <div id="answer"></div>
    <div class="hint">Answers come from the hostel's rules and FAQ documents (RAG).</div>
  </div>`;

/* ---------------- role views ---------------- */
async function residentView() {
  view.innerHTML = `<div class="grid"><div>
    <div class="panel"><h2>Raise a complaint</h2>
      <form id="newTicket">
        <label>Title</label><input name="title" required maxlength="120" placeholder="Fan not working">
        <label>Description</label><textarea name="description" required maxlength="2000" placeholder="What is wrong, since when?"></textarea>
        <label>Location</label><input name="location" placeholder="${esc(S.user.room || 'Room / area')}">
        <div class="row"><div><label>Category</label><select name="category">${opts(CATS, 'other')}</select></div>
        <div><label>Priority</label><select name="priority">${opts(['low', 'medium', 'high'], 'medium')}</select></div></div>
        <div id="triageHint" class="hint"></div>
        <div class="actions"><button type="button" data-act="triage">Suggest category &amp; priority</button><button class="primary">Submit</button></div>
      </form></div>
    ${helpPanel()}
  </div><div id="main">${await ticketList()}</div></div>`;
}

async function technicianView() {
  view.innerHTML = `<div class="grid"><div>${helpPanel()}</div><div id="main">${await ticketList()}</div></div>`;
}

async function adminView() {
  const [{ data: st }, { data: users }, { data: docs }, { data: log }] = await Promise.all([
    api('/admin/stats'), api('/admin/users'), api('/admin/kb'), api('/admin/activity?limit=30'),
  ]);
  S.techs = users.filter((u) => u.role === 'technician' && u.isActive);
  const n = (k) => st.byStatus[k] || 0;
  view.innerHTML = `
  <div class="stats">
    <div class="stat"><b>${st.total}</b><span>total complaints</span></div>
    <div class="stat"><b>${n('open')}</b><span>open, unassigned</span></div>
    <div class="stat"><b>${n('assigned') + n('in_progress')}</b><span>in progress</span></div>
    <div class="stat"><b>${n('resolved') + n('closed')}</b><span>resolved / closed</span></div>
    <div class="stat"><b>${st.avgResolutionHours ?? '—'}</b><span>avg hours to resolve</span></div>
  </div>
  <div class="grid"><div>
    <div class="panel"><h2>Technicians</h2>
      <table><thead><tr><th>Name</th><th>Done</th><th>Rating</th></tr></thead><tbody>
      ${users.filter((u) => u.role === 'technician').map((u) => {
        const s = st.technicians.find((x) => x.technicianId === u.id) || {};
        return `<tr><td>${esc(u.name)}<div class="muted">${esc((u.skills || []).join(', '))}</div></td><td>${s.resolved || 0}/${s.assigned || 0}</td>
          <td>${s.avgRating ?? '—'} <button class="small ${u.isActive ? 'danger' : ''}" data-act="toggleUser" data-id="${u.id}" data-active="${!u.isActive}">${u.isActive ? 'Deactivate' : 'Activate'}</button></td></tr>`;
      }).join('')}</tbody></table>
      <h3>Add technician</h3>
      <form id="techForm">
        <div class="row"><input name="name" placeholder="Name" required><input name="phone" placeholder="Phone"></div>
        <div class="row" style="margin-top:6px"><input name="email" type="email" placeholder="Email" required><input name="password" type="password" placeholder="Password" minlength="6" required></div>
        <label>Skills</label><select name="skills" multiple size="3">${opts(CATS)}</select>
        <div class="actions"><button class="primary">Create</button></div>
      </form></div>
    <div class="panel"><h2>Knowledge base <span class="muted">(${docs.length} docs used by help desk)</span></h2>
      ${docs.map((d) => `<div class="row" style="align-items:center;margin-bottom:4px"><span>${esc(d.title)}</span><button class="small danger" style="flex:0" data-act="delDoc" data-id="${d._id}">Delete</button></div>`).join('')}
      <h3>Add document</h3>
      <form id="docForm"><input name="title" placeholder="Title" required>
        <textarea name="content" placeholder="Content. Separate paragraphs with a blank line; each paragraph becomes a searchable chunk." required style="margin-top:6px"></textarea>
        <div class="actions"><button class="primary">Add</button></div></form></div>
    ${helpPanel()}
    <div class="panel"><h2>Activity log</h2><div class="log">${log.map(esc).join('\n') || 'No activity yet.'}</div></div>
  </div><div id="main">${await ticketList()}</div></div>`;
}

async function render() {
  if (!S.token) return authView();
  $('#who').innerHTML = `<span>${esc(S.user.name)} · <span class="code">${esc(S.user.role)}</span></span><button class="small" data-act="logout">Log out</button>`;
  try {
    await { resident: residentView, technician: technicianView, admin: adminView }[S.user.role]();
    if (S.sel) await showDetail(S.sel).catch(() => (S.sel = null));
  } catch (e) { toast(e.message, true); }
}

/* ---------------- events (delegated; inline handlers are blocked by helmet's CSP) ---------------- */
const run = (fn) => async (e) => { try { await fn(e); } catch (err) { toast(err.message, true); } };

document.addEventListener('click', run(async (e) => {
  const el = e.target.closest('[data-act]');
  if (!el) return;
  const { act, id } = el.dataset;
  if (act === 'tab') return authView(el.dataset.tab);
  if (act === 'demo') { $('[name=email]').value = el.dataset.email; $('[name=password]').value = 'Pass@123'; return; }
  if (act === 'logout') return logout();
  if (act === 'open') return showDetail(id);
  if (act === 'triage') {
    const f = $('#newTicket');
    const { data } = await api('/ai/triage', { method: 'POST', body: { title: f.title.value, description: f.description.value } });
    f.category.value = data.category; f.priority.value = data.priority;
    $('#triageHint').textContent = `Suggested ${data.category} / ${data.priority} (${data.source === 'ai' ? 'Claude' : 'keyword rules'}): ${data.reason}`;
    return;
  }
  if (act === 'assign') { await api(`/tickets/${id}/assign`, { method: 'PATCH', body: { technicianId: $('#techPick').value } }); toast('Technician assigned'); }
  if (act === 'status') { await api(`/tickets/${id}/status`, { method: 'PATCH', body: { status: el.dataset.to, note: $('#note')?.value || undefined } }); toast('Status updated'); }
  if (act === 'cancel') { if (!confirm('Cancel this complaint?')) return; await api(`/tickets/${id}/cancel`, { method: 'PATCH' }); toast('Complaint cancelled'); }
  if (act === 'toggleUser') { await api(`/admin/users/${id}/status`, { method: 'PATCH', body: { isActive: el.dataset.active === 'true' } }); toast('User updated'); }
  if (act === 'delDoc') { if (!confirm('Delete this document?')) return; await api(`/admin/kb/${id}`, { method: 'DELETE' }); toast('Document deleted'); }
  await render();
}));

document.addEventListener('submit', run(async (e) => {
  e.preventDefault();
  const f = e.target;
  const body = formData(f);
  if (f.id === 'authForm') {
    const { data } = await api('/auth/' + (f.dataset.mode === 'login' ? 'login' : 'register'), { method: 'POST', body });
    setSession(data); S.sel = null; S.filter = {};
  } else if (f.id === 'filterForm') {
    S.filter = body;
  } else if (f.id === 'newTicket') {
    const { data } = await api('/tickets', { method: 'POST', body });
    S.sel = data._id; toast(`Complaint ${data.code} raised`);
  } else if (f.id === 'commentForm') {
    await api(`/tickets/${f.dataset.id}/comments`, { method: 'POST', body });
  } else if (f.id === 'rateForm') {
    await api(`/tickets/${f.dataset.id}/feedback`, { method: 'POST', body: { ...body, rating: Number(body.rating) } }); toast('Thanks for rating');
  } else if (f.id === 'techForm') {
    body.skills = [...f.skills.selectedOptions].map((o) => o.value);
    await api('/admin/technicians', { method: 'POST', body }); toast('Technician created');
  } else if (f.id === 'docForm') {
    await api('/admin/kb', { method: 'POST', body }); toast('Document added');
  } else if (f.id === 'askForm') {
    const box = $('#answer');
    box.innerHTML = '<div class="answer muted">Searching documents...</div>';
    const { data } = await api('/ai/ask', { method: 'POST', body });
    box.innerHTML = `<div class="answer">${esc(data.answer)}</div>
      <div class="hint">${data.sources.length ? 'Sources: ' + data.sources.map((s) => `${esc(s.title)} §${s.part}`).join(', ') : ''} · ${data.source === 'ai' ? 'answered by Claude' : 'best matching passage'}</div>`;
    return;
  }
  await render();
}));

render();
