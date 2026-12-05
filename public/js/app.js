import { api, session, qs } from './api.js';
import { $, $$, esc, icons, initials, ago, toast } from './ui.js';
import login from './pages/login.js';
import overview from './pages/overview.js';
import orders from './pages/orders.js';
import order from './pages/order.js';
import newRequest from './pages/new-request.js';
import assets from './pages/assets.js';
import plans from './pages/plans.js';
import notices from './pages/notices.js';
import people from './pages/people.js';
import activity from './pages/activity.js';

const NAV = {
  admin: [
    ['overview', 'Overview', 'o'],
    ['orders', 'Work orders', 'w'],
    ['assets', 'Assets', 'a'],
    ['plans', 'Maintenance plans', 'p'],
    ['notices', 'Notices', 'n'],
    ['people', 'People', 'u'],
    ['activity', 'Activity log', 'l'],
  ],
  technician: [
    ['overview', 'My queue', 'o'],
    ['orders', 'Work orders', 'w'],
    ['assets', 'Assets', 'a'],
    ['notices', 'Notices', 'n'],
  ],
  resident: [
    ['overview', 'Home', 'o'],
    ['new', 'New request', 'c'],
    ['orders', 'My requests', 'w'],
    ['notices', 'Notices', 'n'],
  ],
};

const NAV_ICON = { overview: 'overview', orders: 'orders', new: 'plus', assets: 'assets', plans: 'plans', notices: 'notices', people: 'people', activity: 'activity' };

const PAGES = { overview, orders, order, new: newRequest, assets, plans, notices, people, activity };

const root = $('#root');

let pollTimer = null;

const currentRoute = () => {
  const [name = 'overview', id] = location.hash.replace(/^#\/?/, '').split('/');
  return { name, id };
};

const go = (path) => {
  if (location.hash === `#/${path}`) route();
  else location.hash = `/${path}`;
};

const ctx = {
  get user() { return session.user; },
  go,
  reload: () => route(),
  refreshCounts: () => loadCounts(),
  setTitle: (parts) => {
    $('#crumbs').innerHTML = parts.map((p, i) => (i === parts.length - 1 ? `<b>${esc(p)}</b>` : `<span>${esc(p)}</span><span class="sep">/</span>`)).join('');
    document.title = `${parts[parts.length - 1]} - FixIt Desk`;
  },
};

function shell() {
  const user = session.user;
  root.innerHTML = `
    <div class="shell">
      <aside class="side">
        <div class="brand"><span class="brand-mark"></span>FixIt Desk<small>v2</small></div>
        <div class="nav-label">${user.role === 'resident' ? `Block ${esc(user.block || '-')}` : 'Workspace'}</div>
        <nav class="nav" id="nav">
          ${NAV[user.role].map(([key, label]) => `
            <a href="#/${key}" data-key="${key}">${icons[NAV_ICON[key]]}<span>${label}</span><span class="count" data-count="${key}"></span></a>`).join('')}
        </nav>
        <div class="side-foot">
          <div class="avatar">${esc(initials(user.name))}</div>
          <div class="who"><b>${esc(user.name)}</b><span>${esc(user.role)}</span></div>
          <button class="icon-btn" id="logout" title="Log out">${icons.logout}</button>
        </div>
      </aside>
      <div class="main">
        <header class="top">
          <div class="crumbs" id="crumbs"></div>
          <div class="top-right">
            <button class="search-trigger" id="open-palette">${icons.search}<span>Search or jump to</span><kbd>Ctrl K</kbd></button>
            <button class="icon-btn" id="bell" title="Notifications">${icons.bell}<span class="dot" id="bell-dot" hidden></span></button>
          </div>
        </header>
        <main class="page" id="view"></main>
      </div>
    </div>`;

  $('#logout').onclick = () => session.clear();
  $('#open-palette').onclick = openPalette;
  $('#bell').onclick = toggleNotifications;
}

async function loadCounts() {
  try {
    const role = session.user?.role;
    if (!role || role === 'resident') return;
    const [active, overdue] = await Promise.all([
      api.get(`/work-orders${qs({ status: 'active', limit: 1 })}`),
      api.get(`/work-orders${qs({ overdue: 'true', limit: 1 })}`),
    ]);

    const el = $('[data-count="orders"]');
    if (el) {
      el.textContent = overdue.total ? `${overdue.total} late` : active.total || '';
      el.classList.toggle('hot', overdue.total > 0);
    }
  } catch {
    return;
  }
}

async function loadNotifications() {
  if (!session.token) return null;
  try {
    const data = await api.get('/notifications');
    const dot = $('#bell-dot');
    if (dot) {
      dot.hidden = !data.unread;
      dot.textContent = data.unread > 9 ? '9+' : data.unread;
    }
    return data;
  } catch {
    return null;
  }
}

async function toggleNotifications() {
  const existing = $('.popover');
  if (existing) return existing.remove();

  const data = await loadNotifications();
  const pop = document.createElement('div');
  pop.className = 'popover';
  pop.innerHTML = `
    <div class="panel-head"><h2>Notifications</h2><button class="btn ghost sm" id="read-all" style="margin-left:auto">Mark all read</button></div>
    <div style="max-height:380px;overflow:auto">
      ${data?.items.length ? data.items.map((n) => `
        <div class="list-item ${n.workOrder ? 'link' : ''}" data-order="${n.workOrder || ''}">
          <span class="${n.read ? 'read' : 'unread'}"></span>
          <div class="grow"><div>${esc(n.text)}</div><div class="faint mono" style="font-size:11px;margin-top:2px">${ago(n.createdAt)}</div></div>
        </div>`).join('') : '<div class="empty">Nothing new. You are all caught up.</div>'}
    </div>`;
  $('.main').appendChild(pop);

  $('#read-all', pop).onclick = async () => {
    await api.patch('/notifications/read-all');
    pop.remove();
    loadNotifications();
  };
  $$('[data-order]', pop).forEach((el) => {
    if (el.dataset.order) el.onclick = () => { pop.remove(); go(`order/${el.dataset.order}`); };
  });
  setTimeout(() => document.addEventListener('click', function close(e) {
    if (!pop.contains(e.target) && !e.target.closest('#bell')) {
      pop.remove();
      document.removeEventListener('click', close);
    }
  }), 0);
}

function openPalette() {
  if ($('.overlay')) return;
  const user = session.user;
  const commands = NAV[user.role].map(([key, label, k]) => ({ label: `Go to ${label}`, hint: `G ${k.toUpperCase()}`, run: () => go(key) }));
  if (user.role === 'admin') {
    commands.push({ label: 'Show overdue work orders', hint: '', run: () => go('orders?overdue') });
    commands.push({ label: 'Add an asset', hint: '', run: () => go('assets?new') });
  }
  if (user.role === 'resident') commands.unshift({ label: 'Raise a new request', hint: 'C', run: () => go('new') });
  commands.push({ label: 'Log out', hint: '', run: () => session.clear() });

  const overlay = document.createElement('div');
  overlay.className = 'overlay';
  overlay.innerHTML = `
    <div class="palette" role="dialog" aria-label="Command palette">
      <input placeholder="Type a command, or search work orders by code or title" aria-label="Search">
      <ul></ul>
      <div class="palette-foot"><span><kbd>Up</kbd> <kbd>Down</kbd> move</span><span><kbd>Enter</kbd> open</span><span><kbd>Esc</kbd> close</span></div>
    </div>`;
  document.body.appendChild(overlay);

  const input = $('input', overlay);
  const list = $('ul', overlay);
  let items = [];
  let active = 0;
  let searchTimer;

  const close = () => overlay.remove();
  const paint = (found = []) => {
    const term = input.value.trim().toLowerCase();
    const matching = commands.filter((c) => c.label.toLowerCase().includes(term));
    items = [...found, ...matching];
    active = Math.min(active, Math.max(0, items.length - 1));
    list.innerHTML = [
      found.length ? '<div class="group">Work orders</div>' : '',
      ...found.map((c, i) => `<li data-i="${i}" class="${i === active ? 'on' : ''}"><span class="code">${esc(c.code)}</span>${esc(c.label)}<span class="k">${esc(c.hint)}</span></li>`),
      matching.length ? '<div class="group">Commands</div>' : '',
      ...matching.map((c, j) => {
        const i = j + found.length;
        return `<li data-i="${i}" class="${i === active ? 'on' : ''}">${esc(c.label)}<span class="k">${esc(c.hint)}</span></li>`;
      }),
    ].join('') || '<div class="empty">No matches</div>';
    $$('li', list).forEach((li) => { li.onclick = () => { close(); items[li.dataset.i].run(); }; });
  };

  input.oninput = () => {
    active = 0;
    paint();
    clearTimeout(searchTimer);
    const term = input.value.trim();
    if (term.length < 2) return;
    searchTimer = setTimeout(async () => {
      const result = await api.get(`/work-orders${qs({ q: term, limit: 6 })}`).catch(() => ({ items: [] }));
      paint(result.items.map((w) => ({ code: w.code, label: w.title, hint: w.status.replace('_', ' '), run: () => go(`order/${w._id}`) })));
    }, 180);
  };
  input.onkeydown = (e) => {
    if (e.key === 'ArrowDown') { active = Math.min(items.length - 1, active + 1); e.preventDefault(); }
    else if (e.key === 'ArrowUp') { active = Math.max(0, active - 1); e.preventDefault(); }
    else if (e.key === 'Enter' && items[active]) { close(); items[active].run(); return; }
    else if (e.key === 'Escape') { close(); return; }
    else return;
    $$('li', list).forEach((li) => li.classList.toggle('on', Number(li.dataset.i) === active));
  };
  overlay.onclick = (e) => { if (e.target === overlay) close(); };
  paint();
  input.focus();
}

let pendingG = false;
document.addEventListener('keydown', (e) => {
  if (!session.user) return;
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
    e.preventDefault();
    openPalette();
    return;
  }
  if (e.target.closest('input, textarea, select') || e.ctrlKey || e.metaKey || e.altKey) return;
  const key = e.key.toLowerCase();
  if (pendingG) {
    pendingG = false;
    const hit = NAV[session.user.role].find(([, , k]) => k === key);
    if (hit) go(hit[0]);
    return;
  }
  if (key === 'g') {
    pendingG = true;
    setTimeout(() => { pendingG = false; }, 800);
  } else if (key === 'c' && session.user.role === 'resident') {
    go('new');
  }
});

async function route() {
  if (!session.token) {
    clearInterval(pollTimer);
    pollTimer = null;
    return login(root, { onLogin: start });
  }
  if (!$('#view')) return start();

  const { name, id } = currentRoute();
  const [base, flag] = name.split('?');
  const allowed = new Set([...NAV[session.user.role].map(([k]) => k), 'order']);
  if (session.user.role === 'admin') allowed.add('new');
  const page = allowed.has(base) ? PAGES[base] : overview;

  $$('#nav a').forEach((a) => a.classList.toggle('on', a.dataset.key === (base === 'order' ? 'orders' : base)));
  const view = $('#view');
  view.innerHTML = '<div class="skeleton"></div>';
  $('.popover')?.remove();
  try {
    await page(view, { id, flag }, ctx);
  } catch (err) {
    view.innerHTML = `<div class="empty">${esc(err.message)}</div>`;
    toast(err.message, true);
  }
  window.scrollTo(0, 0);
}

function start() {
  shell();
  loadCounts();
  loadNotifications();
  clearInterval(pollTimer);
  pollTimer = setInterval(() => { loadNotifications(); loadCounts(); }, 30000);
  if (!location.hash || location.hash === '#/') location.hash = '/overview';
  else route();
}

session.onLogout(() => {
  location.hash = '';
  route();
});
window.addEventListener('hashchange', route);
route();

