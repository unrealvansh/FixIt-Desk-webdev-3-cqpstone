export const esc = (value) =>
  String(value ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export const $ = (sel, root = document) => root.querySelector(sel);
export const $$ = (sel, root = document) => [...root.querySelectorAll(sel)];

export const CATEGORIES = ['plumbing', 'electrical', 'carpentry', 'internet', 'housekeeping', 'civil', 'other'];
export const BLOCKS = ['A', 'B', 'C', 'D'];
export const STATUS_LABEL = {
  open: 'Open', assigned: 'Assigned', in_progress: 'In progress', resolved: 'Resolved', closed: 'Closed', cancelled: 'Cancelled',
};

const MIN = 60000;
const HOUR = 60 * MIN;
const DAY = 24 * HOUR;

export function duration(ms) {
  const abs = Math.abs(ms);
  if (abs < HOUR) return `${Math.max(1, Math.round(abs / MIN))}m`;
  if (abs < DAY) {
    const h = Math.floor(abs / HOUR);
    const m = Math.round((abs % HOUR) / MIN);
    return m && h < 10 ? `${h}h ${m}m` : `${h}h`;
  }
  return `${Math.round(abs / DAY)}d`;
}

export function ago(date) {
  const diff = Date.now() - new Date(date).getTime();
  if (Math.abs(diff) < MIN) return 'just now';
  return diff > 0 ? `${duration(diff)} ago` : `in ${duration(diff)}`;
}

export const stamp = (date) =>
  new Date(date).toLocaleString('en-IN', { day: '2-digit', month: 'short', hour: '2-digit', minute: '2-digit', hour12: false });

export const day = (date) => new Date(date).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' });

export function sla(order) {
  if (!order.dueAt) return '<span class="sla done">-</span>';
  const due = new Date(order.dueAt).getTime();
  if (['resolved', 'closed'].includes(order.status)) {
    const late = order.resolvedAt && new Date(order.resolvedAt).getTime() > due;
    return `<span class="sla ${late ? 'late' : 'done'}">${late ? 'missed' : 'met'}</span>`;
  }
  if (order.status === 'cancelled') return '<span class="sla done">-</span>';
  const left = due - Date.now();
  if (left < 0) return `<span class="sla late">${duration(left)} over</span>`;
  return `<span class="sla ${left < 2 * HOUR ? 'soon' : ''}">${duration(left)} left</span>`;
}

export const status = (s) => `<span class="status ${s}"><span>${STATUS_LABEL[s] || s}</span></span>`;
export const prio = (p) => `<span class="prio-label"><span class="prio ${p}"><i></i><i></i><i></i></span>${p}</span>`;
export const initials = (name = '') => name.split(/\s+/).map((w) => w[0]).join('').slice(0, 2).toUpperCase();
export const options = (list, current, labels = {}) =>
  list.map((v) => `<option value="${esc(v)}" ${v === current ? 'selected' : ''}>${esc(labels[v] ?? v)}</option>`).join('');
export const cap = (s) => String(s ?? '').replace(/_/g, ' ').replace(/^./, (c) => c.toUpperCase());

export function ring(percent, label = `${percent}%`) {
  const r = 19;
  const c = 2 * Math.PI * r;
  const filled = Math.max(0, Math.min(100, percent || 0)) / 100 * c;
  return `<div class="ring"><svg viewBox="0 0 46 46"><circle class="track" cx="23" cy="23" r="${r}"/><circle class="fill" cx="23" cy="23" r="${r}" stroke-dasharray="${filled} ${c}"/></svg><b>${label}</b></div>`;
}

export function toast(message, isError = false) {
  const el = $('#toast');
  el.textContent = message;
  el.className = `toast show${isError ? ' err' : ''}`;
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => { el.className = 'toast'; }, 2800);
}

export const formData = (form) => Object.fromEntries(new FormData(form).entries());

const icon = (d) => `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${d}</svg>`;

export const icons = {
  overview: icon('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
  orders: icon('<path d="M9 5h11M9 12h11M9 19h11"/><path d="M4 5h.01M4 12h.01M4 19h.01"/>'),
  plus: icon('<path d="M12 5v14M5 12h14"/>'),
  assets: icon('<path d="M21 8 12 3 3 8l9 5 9-5Z"/><path d="M3 8v8l9 5 9-5V8"/><path d="M12 13v8"/>'),
  plans: icon('<rect x="3" y="4" width="18" height="17" rx="2"/><path d="M8 2v4M16 2v4M3 10h18"/><path d="m9 15 2 2 4-4"/>'),
  notices: icon('<path d="M4 11v2a1 1 0 0 0 1 1h2l5 4V6L7 10H5a1 1 0 0 0-1 1Z"/><path d="M16 9a3 3 0 0 1 0 6"/><path d="M19 6a7 7 0 0 1 0 12"/>'),
  people: icon('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7"/><path d="M18 14.5a6.5 6.5 0 0 1 3.5 5.5"/>'),
  activity: icon('<path d="M3 12h4l3-8 4 16 3-8h4"/>'),
  feed: icon('<path d="M3 21V9l9-6 9 6v12"/><path d="M9 21v-7h6v7"/>'),
  search: icon('<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'),
  bell: icon('<path d="M6 8a6 6 0 1 1 12 0c0 7 3 8 3 8H3s3-1 3-8"/><path d="M10.3 20a2 2 0 0 0 3.4 0"/>'),
  logout: icon('<path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/><path d="m16 17 5-5-5-5"/><path d="M21 12H9"/>'),
  download: icon('<path d="M12 3v12"/><path d="m7 10 5 5 5-5"/><path d="M5 21h14"/>'),
  bolt: icon('<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>'),
  arrow: icon('<path d="M5 12h14"/><path d="m13 6 6 6-6 6"/>'),
};
