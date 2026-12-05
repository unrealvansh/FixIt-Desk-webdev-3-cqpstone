import { api, session } from '../api.js';
import { $, $$, esc, formData, toast, options, BLOCKS } from '../ui.js';

const DEMO = [
  ['admin@fixitdesk.test', 'Estate Office', 'admin'],
  ['sana@fixitdesk.test', 'Sana Shaikh', 'technician'],
  ['aman@fixitdesk.test', 'Aman Verma', 'resident, B-204'],
];

const FLOW = [
  ['01', 'Report', 'Resident raises a request from their room or a common area'],
  ['02', 'Dispatch', 'Estate office assigns the right technician, SLA clock starts'],
  ['03', 'Fix', 'Technician updates progress, everyone affected is notified'],
  ['04', 'Verify', 'Resident rates the work, the job closes and counts toward SLA'],
];

export default function login(root, { onLogin }) {
  let mode = 'login';
  document.title = 'FixIt Desk - Maintenance operations for residential campuses';

  const paint = () => {
    root.innerHTML = `
      <div class="auth">
        <section class="auth-pitch">
          <div class="brand" style="padding:0"><span class="brand-mark"></span>FixIt Desk</div>
          <h1>Run every hostel block like a <span>service operation</span>, not a complaint register.</h1>
          <p>FixIt Desk is a maintenance operations platform for hostels, PGs and housing societies. Residents report issues, the estate office dispatches them, and every job is tracked against a service-level target until it is fixed and rated.</p>
          <div class="pillars">
            <div><b>Dispatch</b><p>Skill and workload based assignment, with SLA clocks on every work order.</p></div>
            <div><b>Prevent</b><p>Recurring maintenance plans generate work before things break.</p></div>
            <div><b>Measure</b><p>SLA compliance, repair time and repeat failures per asset and block.</p></div>
          </div>
          <div class="ticker">
            ${FLOW.map(([n, step, what]) => `<div><span class="accent">${n}</span><span class="t">${step}</span><span>${what}</span></div>`).join('')}
          </div>
        </section>
        <section class="auth-form">
          <div class="auth-card">
            <h2>${mode === 'login' ? 'Sign in to your workspace' : 'Create a resident account'}</h2>
            <p class="dim" style="margin:0 0 22px">${mode === 'login' ? 'Residents, technicians and the estate office all sign in here.' : 'Staff accounts are created by the estate office.'}</p>
            <form id="auth-form">
              ${mode === 'register' ? `
                <div class="field"><label for="f-name">Full name</label><input class="input" id="f-name" name="name" required maxlength="60" autocomplete="name"></div>
                <div class="row">
                  <div class="field"><label for="f-block">Block</label><select class="input" id="f-block" name="block" required>${options(BLOCKS, 'A', Object.fromEntries(BLOCKS.map((b) => [b, `Block ${b}`])))}</select></div>
                  <div class="field"><label for="f-room">Room</label><input class="input" id="f-room" name="room" placeholder="A-101" maxlength="20"></div>
                </div>` : ''}
              <div class="field"><label for="f-email">Email</label><input class="input" id="f-email" name="email" type="email" required autocomplete="username"></div>
              <div class="field"><label for="f-password">Password</label><input class="input" id="f-password" name="password" type="password" required minlength="6" autocomplete="${mode === 'login' ? 'current-password' : 'new-password'}"></div>
              <button class="btn primary" style="width:100%;justify-content:center;height:36px">${mode === 'login' ? 'Sign in' : 'Create account'}</button>
            </form>
            <p class="dim" style="margin-top:14px;font-size:13px">
              ${mode === 'login' ? 'New resident?' : 'Already have an account?'}
              <a href="#" id="switch" class="accent">${mode === 'login' ? 'Create an account' : 'Sign in'}</a>
            </p>
            ${mode === 'login' ? `
              <div class="demo-list">
                <div class="label-sm" style="padding:9px 12px;border-bottom:1px solid var(--line)">Demo accounts, password Pass@123</div>
                ${DEMO.map(([email, name, role]) => `<button type="button" data-email="${email}"><span>${esc(name)}</span><span class="role">${esc(role)}</span></button>`).join('')}
              </div>` : ''}
          </div>
        </section>
      </div>`;

    $('#switch').onclick = (e) => {
      e.preventDefault();
      mode = mode === 'login' ? 'register' : 'login';
      paint();
    };
    $$('[data-email]').forEach((btn) => {
      btn.onclick = () => {
        $('#f-email').value = btn.dataset.email;
        $('#f-password').value = 'Pass@123';
        $('#auth-form').requestSubmit();
      };
    });
    $('#auth-form').onsubmit = async (e) => {
      e.preventDefault();
      const button = $('button.primary', e.target);
      button.disabled = true;
      try {
        const res = await api.post(`/auth/${mode}`, formData(e.target));
        session.set(res.data);
        onLogin();
      } catch (err) {
        toast(err.message, true);
        button.disabled = false;
      }
    };
  };

  paint();
}
