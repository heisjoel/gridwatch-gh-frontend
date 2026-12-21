/* GridWatch GH - vanilla JS single-page app (hash routing) */
const API = window.API_URL;
const STATUSES = ['Power On', 'Outage', 'Low Voltage / Fluctuating'];
const BACKUPS = ['None', 'Inverter', 'Solar', 'Power bank', 'Generator'];
const $ = (s, el = document) => el.querySelector(s);
const $$ = (s, el = document) => [...el.querySelectorAll(s)];

let token = localStorage.getItem('gw_token');
let me = JSON.parse(localStorage.getItem('gw_user') || 'null');
let cache = { advisories: [] };

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const sClass = (s) => (s === 'Power On' ? 'on' : s === 'Outage' ? 'out' : 'low');
const opts = (list, sel) => list.map((o) => `<option ${o === sel ? 'selected' : ''}>${esc(o)}</option>`).join('');

function ago(ts) {
  const m = Math.round((Date.now() - new Date(ts)) / 60000);
  if (m < 1) return 'just now';
  if (m < 60) return `${m} min ago`;
  const h = Math.round(m / 60);
  if (h < 24) return `${h} hr ago`;
  return `${Math.round(h / 24)} day(s) ago`;
}
const dur = (m) => (m == null ? '' : m >= 60 ? `${Math.floor(m / 60)} hr ${m % 60 ? (m % 60) + ' min' : ''}` : `${m} min`);

let toastTimer;
function toast(msg, isErr) {
  const t = $('#toast');
  t.textContent = msg;
  t.className = 'show' + (isErr ? ' err' : '');
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => (t.className = ''), 3200);
}

async function api(path, { method = 'GET', body } = {}) {
  let res;
  try {
    res = await fetch(API + path, {
      method,
      headers: { 'Content-Type': 'application/json', ...(token ? { Authorization: 'Bearer ' + token } : {}) },
      body: body ? JSON.stringify(body) : undefined
    });
  } catch {
    throw new Error('Cannot reach the server. Check your connection and try again.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) {
    if (res.status === 401 && token) logout();
    throw new Error(data.error || 'Request failed');
  }
  return data;
}

function setSession(data) {
  token = data.token; me = data.user;
  localStorage.setItem('gw_token', token);
  localStorage.setItem('gw_user', JSON.stringify(me));
}
function logout() {
  token = null; me = null;
  localStorage.removeItem('gw_token'); localStorage.removeItem('gw_user');
  location.hash = '#/login';
  renderNav();
}

function renderNav() {
  const cur = location.hash.replace('#/', '') || 'feed';
  const link = (r, label) => `<a href="#/${r}" ${cur === r ? 'aria-current="page"' : ''}>${label}</a>`;
  $('#nav').innerHTML =
    link('feed', 'Power feed') + link('tips', 'Tips') + link('advisories', 'Advisories') +
    (me
      ? link('profile', 'My profile') + (me.role === 'admin' ? link('admin', 'Admin') : '') + '<button id="logout">Log out</button>'
      : link('login', 'Log in') + link('register', 'Register'));
  $('#logout')?.addEventListener('click', logout);
}

/* ---------- router ---------- */
const routes = { feed: viewFeed, tips: viewTips, advisories: viewAdvisories, login: viewLogin, register: viewRegister, profile: viewProfile, admin: viewAdmin };
async function route() {
  const name = location.hash.replace('#/', '') || 'feed';
  const view = routes[name] || viewFeed;
  renderNav();
  if (['profile', 'admin'].includes(name) && !me) { location.hash = '#/login'; return; }
  if (name === 'admin' && me.role !== 'admin') { toast('Admins only', true); location.hash = '#/feed'; return; }
  try { await view(); } catch (e) { $('#app').innerHTML = `<div class="panel empty">${esc(e.message)}</div>`; }
}
window.addEventListener('hashchange', route);

/* ---------- auth views ---------- */
function authForm(register) {
  return `<div class="panel narrow"><h1>${register ? 'Create your account' : 'Log in'}</h1>
  <form id="auth" class="grid">
    ${register ? '<div><label for="name">Name</label><input id="name" required></div>' : ''}
    <div><label for="email">Email</label><input id="email" type="email" required autocomplete="email"></div>
    <div><label for="password">Password</label><input id="password" type="password" minlength="6" required autocomplete="${register ? 'new-password' : 'current-password'}"></div>
    ${register ? `<div><label for="city">City</label><input id="city" placeholder="Accra"></div>
    <div><label for="neighborhood">Suburb / neighborhood</label><input id="neighborhood" placeholder="East Legon"></div>
    <div><label for="backup">Backup power setup</label><select id="backup">${opts(BACKUPS)}</select></div>` : ''}
    <button class="btn">${register ? 'Create account' : 'Log in'}</button>
    <p class="muted">${register ? 'Have an account? <a href="#/login">Log in</a>' : 'New here? <a href="#/register">Create an account</a>'}</p>
  </form></div>`;
}
function bindAuth(register) {
  $('#auth').addEventListener('submit', async (e) => {
    e.preventDefault();
    const body = { email: $('#email').value, password: $('#password').value };
    if (register) Object.assign(body, { name: $('#name').value, city: $('#city').value, neighborhood: $('#neighborhood').value, backup_setup: $('#backup').value });
    try {
      setSession(await api(register ? '/auth/register' : '/auth/login', { method: 'POST', body }));
      toast(register ? 'Account created' : 'Logged in');
      location.hash = '#/feed';
    } catch (err) { toast(err.message, true); }
  });
}
function viewLogin() { $('#app').innerHTML = authForm(false); bindAuth(false); }
function viewRegister() { $('#app').innerHTML = authForm(true); bindAuth(true); }

/* ---------- profile ---------- */
async function viewProfile() {
  me = await api('/me');
  localStorage.setItem('gw_user', JSON.stringify(me));
  $('#app').innerHTML = `<div class="panel narrow"><h1>My profile</h1>
  <p class="muted">${esc(me.email)} &middot; ${me.role === 'admin' ? 'Administrator' : 'Member'}</p>
  <form id="prof" class="grid">
    <div><label for="name">Name</label><input id="name" value="${esc(me.name)}" required></div>
    <div><label for="city">City</label><input id="city" value="${esc(me.city)}"></div>
    <div><label for="neighborhood">Suburb / neighborhood</label><input id="neighborhood" value="${esc(me.neighborhood)}"></div>
    <div><label for="backup">Backup power setup</label><select id="backup">${opts(BACKUPS, me.backup_setup)}</select></div>
    <button class="btn">Save changes</button>
  </form></div>`;
  $('#prof').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      me = await api('/me', { method: 'PUT', body: { name: $('#name').value, city: $('#city').value, neighborhood: $('#neighborhood').value, backup_setup: $('#backup').value } });
      localStorage.setItem('gw_user', JSON.stringify(me));
      toast('Changes saved');
    } catch (err) { toast(err.message, true); }
  });
}

/* ---------- power feed ---------- */
function reportCard(r, admin) {
  const own = me && me.id === r.user_id;
  return `<article class="panel report s-${sClass(r.status)}" data-id="${r.id}">
    <header><h3>${esc(r.area)}</h3><span class="muted">${ago(r.created_at)} by ${esc(r.author)}</span></header>
    <div class="row"><span class="badge b-${sClass(r.status)}">${esc(r.status)}</span>
      ${r.duration_minutes != null ? `<span class="muted">Estimated ${dur(r.duration_minutes)}</span>` : ''}
      ${r.verified ? '<span class="badge b-ver">Verified by admin</span>' : ''}</div>
    ${r.notes ? `<p>${esc(r.notes)}</p>` : ''}
    <div class="row">
      <button class="btn alt sm" data-act="confirm" aria-pressed="${r.confirmed_by_me}" ${own ? 'disabled title="You cannot confirm your own report"' : ''}>${r.confirmed_by_me ? 'Confirmed' : 'Confirm this'}</button>
      <span class="muted">${r.confirmations} confirmation${r.confirmations === 1 ? '' : 's'}</span>
      ${me && (own || me.role === 'admin') ? '<button class="danger sm" data-act="del-report">Remove</button>' : ''}
      ${admin ? `<button class="alt sm" data-act="verify">${r.verified ? 'Unverify' : 'Verify'}</button>` : ''}
    </div></article>`;
}

async function viewFeed() {
  const home = me?.neighborhood || '';
  $('#app').innerHTML = `
  <h1>Power status near you</h1>
  <section class="panel" aria-labelledby="sumh"><h2 id="sumh">Area summary</h2>
    <form id="sumform" class="row"><input id="sumarea" aria-label="Area" placeholder="Area, e.g. East Legon" value="${esc(home)}" style="max-width:260px">
      <select id="sumhrs" aria-label="Time window"><option value="6">Last 6 hours</option><option value="24" selected>Last 24 hours</option><option value="72">Last 3 days</option></select>
      <button class="btn sm">Show summary</button></form>
    <div id="summary" class="muted">Enter an area to see recent reports.</div></section>
  ${me ? `<section class="panel" aria-labelledby="posth"><h2 id="posth">Report power status</h2>
    <form id="post" class="grid g2">
      <div><label for="parea">Area / neighborhood</label><input id="parea" required value="${esc(home)}"></div>
      <div><label for="pstatus">Status</label><select id="pstatus">${opts(STATUSES)}</select></div>
      <div><label for="pdur">Estimated duration (minutes)</label><input id="pdur" type="number" min="0" placeholder="Optional"></div>
      <div><label for="pnotes">Notes</label><input id="pnotes" placeholder="e.g. transformer blew near the junction" maxlength="300"></div>
      <div><button class="btn">Post report</button></div></form></section>`
    : '<p class="panel muted"><a href="#/login">Log in</a> or <a href="#/register">create an account</a> to post reports and confirm others.</p>'}
  <section aria-labelledby="feedh"><h2 id="feedh">Recent reports</h2>
    <form id="filters" class="panel grid g2">
      <div><label for="farea">Area</label><input id="farea" placeholder="Any area"></div>
      <div><label for="fstatus">Status</label><select id="fstatus"><option value="">All</option>${opts(STATUSES)}</select></div>
      <div><label for="frec">Recency</label><select id="frec"><option value="">Any time</option><option value="1">Last hour</option><option value="6">Last 6 hours</option><option value="24" selected>Last 24 hours</option><option value="168">Last 7 days</option></select></div>
      <div><label for="fq">Search notes</label><input id="fq" placeholder="Keyword"></div>
    </form><div id="list"></div></section>`;

  const loadList = async () => {
    const qs = new URLSearchParams({ area: $('#farea').value, status: $('#fstatus').value, recency: $('#frec').value, q: $('#fq').value });
    for (const [k, v] of [...qs]) if (!v) qs.delete(k);
    const rows = await api('/reports?' + qs);
    $('#list').innerHTML = rows.length ? rows.map((r) => reportCard(r)).join('') : '<div class="panel empty">No reports match. Try a wider time range, or post the first one.</div>';
  };
  const loadSummary = async () => {
    const area = $('#sumarea').value.trim();
    if (!area) return;
    const s = await api(`/areas/summary?area=${encodeURIComponent(area)}&hours=${$('#sumhrs').value}`);
    if (!s.total) { $('#summary').innerHTML = `No reports for <b>${esc(s.area)}</b> in the last ${s.hours} hours.`; return; }
    const pct = (n) => (n / s.total) * 100;
    $('#summary').innerHTML = `<div class="strip" role="img" aria-label="Share of reports by status">
        <i class="on" style="width:${pct(s.counts['Power On'])}%"></i><i class="low" style="width:${pct(s.counts['Low Voltage / Fluctuating'])}%"></i><i class="out" style="width:${pct(s.counts['Outage'])}%"></i></div>
      <div class="legend"><span><b>${s.counts['Power On']}</b> power on</span><span><b>${s.counts['Low Voltage / Fluctuating']}</b> low voltage</span><span><b>${s.counts['Outage']}</b> outage</span></div>
      <p>${s.total} report${s.total === 1 ? '' : 's'} for <b>${esc(s.area)}</b>. Latest: <span class="badge b-${sClass(s.latest.status)}">${esc(s.latest.status)}</span> ${ago(s.latest.created_at)}.
      ${s.avgOutageMinutes != null ? `Average outage reported: ${dur(s.avgOutageMinutes)}.` : ''} ${s.confirmations} community confirmation${s.confirmations === 1 ? '' : 's'}.</p>`;
  };
  const safe = (fn) => () => fn().catch((e) => toast(e.message, true));
  $('#filters').addEventListener('input', safe(loadList));
  $('#sumform').addEventListener('submit', (e) => { e.preventDefault(); safe(loadSummary)(); });
  $('#post')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/reports', { method: 'POST', body: { area: $('#parea').value, status: $('#pstatus').value, duration_minutes: $('#pdur').value, notes: $('#pnotes').value } });
      toast('Report posted');
      $('#pnotes').value = ''; $('#pdur').value = '';
      await loadList(); if ($('#sumarea').value.trim()) await loadSummary();
    } catch (err) { toast(err.message, true); }
  });
  $('#list').addEventListener('click', (e) => reportAction(e, loadList, loadSummary));
  await loadList();
  if (home) await loadSummary();
}

async function reportAction(e, reload, after) {
  const btn = e.target.closest('[data-act]');
  if (!btn) return;
  const id = btn.closest('[data-id]').dataset.id;
  try {
    if (!me) { toast('Log in to do that', true); return; }
    if (btn.dataset.act === 'confirm') await api(`/reports/${id}/confirm`, { method: 'POST' });
    else if (btn.dataset.act === 'verify') await api(`/reports/${id}/verify`, { method: 'PATCH' });
    else if (btn.dataset.act === 'del-report') {
      if (!confirm('Remove this report?')) return;
      await api(`/reports/${id}`, { method: 'DELETE' });
      toast('Report removed');
    }
    await reload(); if (after && $('#sumarea')?.value.trim()) await after();
  } catch (err) { toast(err.message, true); }
}

/* ---------- tips ---------- */
async function viewTips() {
  $('#app').innerHTML = `<h1>Safety and energy-saving tips</h1>
  <form id="tf" class="panel grid g2">
    <div><label for="tq">Search</label><input id="tq" placeholder="e.g. battery"></div>
    <div><label for="tcat">Topic</label><select id="tcat"><option value="">All topics</option>${opts(['Surge protection', 'Appliance load', 'Battery care', 'Generator & fuel', 'Electrical safety'])}</select></div>
    ${me ? '<div class="row" style="align-items:end"><button type="button" id="tbm" class="btn alt" aria-pressed="false">Bookmarked only</button></div>' : ''}
  </form><div id="tips"></div>`;
  const load = async () => {
    const qs = new URLSearchParams({ q: $('#tq').value, category: $('#tcat').value });
    if ($('#tbm')?.getAttribute('aria-pressed') === 'true') qs.set('bookmarked', '1');
    for (const [k, v] of [...qs]) if (!v) qs.delete(k);
    const tips = await api('/tips?' + qs);
    $('#tips').innerHTML = tips.length ? tips.map((t) => `<article class="panel tip" data-id="${t.id}">
      <div class="row"><h3 style="margin:0;flex:1">${esc(t.title)}</h3><span class="badge b-low">${esc(t.category)}</span></div>
      <p>${esc(t.body)}</p>
      ${me ? `<div class="row"><button class="btn alt sm" data-act="bm" aria-pressed="${t.bookmarked}">${t.bookmarked ? 'Bookmarked' : 'Bookmark'}</button></div>` : ''}</article>`).join('')
      : '<div class="panel empty">No tips match your filters.</div>';
  };
  $('#tf').addEventListener('input', () => load().catch((e) => toast(e.message, true)));
  $('#tbm')?.addEventListener('click', (e) => { const b = e.currentTarget; b.setAttribute('aria-pressed', b.getAttribute('aria-pressed') !== 'true'); load(); });
  $('#tips').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act=bm]');
    if (!b) return;
    try { await api(`/tips/${b.closest('[data-id]').dataset.id}/bookmark`, { method: 'POST' }); await load(); } catch (err) { toast(err.message, true); }
  });
  await load();
}

/* ---------- advisories ---------- */
async function viewAdvisories() {
  const list = await api('/advisories');
  $('#app').innerHTML = `<h1>Official advisories</h1>` + (list.length ? list.map((a) => `<article class="panel advisory">
    <h3>${esc(a.title)}</h3><p>${esc(a.body)}</p>
    <span class="muted">Published ${ago(a.updated_at)}${a.author ? ' by ' + esc(a.author) : ''}</span></article>`).join('')
    : '<div class="panel empty">No advisories have been published yet.</div>');
}

/* ---------- admin ---------- */
async function viewAdmin() {
  const [stats, advisories] = await Promise.all([api('/admin/stats'), api('/advisories')]);
  cache.advisories = advisories;
  const stat = (n, l) => `<div class="stat"><b>${n}</b>${l}</div>`;
  $('#app').innerHTML = `<h1>Admin dashboard</h1>
  <div class="stats">${stat(stats.totalReports, 'total reports')}${stat(stats.activeOutageAreas, 'areas in outage now')}${stat(stats.users, 'registered users')}${stat(stats.reports24h, 'reports in 24 hours')}${stat(stats.verified, 'verified reports')}</div>

  <section aria-labelledby="modh"><h2 id="modh">Moderate reports</h2>
    <div class="panel row"><label for="mq" style="margin:0">Filter by area</label><input id="mq" style="max-width:240px" placeholder="Any area">
    <select id="mrec" aria-label="Recency"><option value="24">Last 24 hours</option><option value="168" selected>Last 7 days</option><option value="">Any time</option></select></div>
    <div id="mod"></div></section>

  <section aria-labelledby="advh"><h2 id="advh">Official advisories</h2>
    <form id="advform" class="panel grid"><input type="hidden" id="advid">
      <div><label for="advt">Title</label><input id="advt" required maxlength="150"></div>
      <div><label for="advb">Message</label><textarea id="advb" required></textarea></div>
      <div class="row"><button class="btn">Publish advisory</button><button type="button" class="alt sm" id="advcancel" hidden>Cancel edit</button></div></form>
    <div id="advlist"></div></section>

  <section aria-labelledby="tiph"><h2 id="tiph">Add a safety tip</h2>
    <form id="tipform" class="panel grid g2">
      <div><label for="tt">Title</label><input id="tt" required></div>
      <div><label for="tc">Topic</label><input id="tc" list="cats" required><datalist id="cats">${['Surge protection', 'Appliance load', 'Battery care', 'Generator & fuel', 'Electrical safety'].map((c) => `<option>${c}</option>`).join('')}</datalist></div>
      <div style="grid-column:1/-1"><label for="tb">Guide text</label><textarea id="tb" required></textarea></div>
      <div><button class="btn">Add tip</button></div></form></section>`;

  const loadMod = async () => {
    const qs = new URLSearchParams({ area: $('#mq').value, recency: $('#mrec').value });
    for (const [k, v] of [...qs]) if (!v) qs.delete(k);
    const rows = await api('/reports?' + qs);
    $('#mod').innerHTML = rows.length ? rows.map((r) => reportCard(r, true)).join('') : '<div class="panel empty">No reports in this range.</div>';
  };
  const renderAdv = () => {
    $('#advlist').innerHTML = cache.advisories.map((a) => `<article class="panel advisory" data-id="${a.id}"><h3>${esc(a.title)}</h3><p>${esc(a.body)}</p>
      <div class="row"><button class="alt sm" data-act="edit-adv">Edit</button><button class="danger sm" data-act="del-adv">Delete</button></div></article>`).join('')
      || '<div class="panel empty">No advisories yet. Publish the first one above.</div>';
  };
  const resetAdv = () => { $('#advform').reset(); $('#advid').value = ''; $('#advcancel').hidden = true; $('#advform .btn').textContent = 'Publish advisory'; };
  renderAdv();
  await loadMod();
  $('#mq').addEventListener('input', () => loadMod().catch((e) => toast(e.message, true)));
  $('#mrec').addEventListener('change', loadMod);
  $('#mod').addEventListener('click', (e) => reportAction(e, loadMod));

  $('#advform').addEventListener('submit', async (e) => {
    e.preventDefault();
    const id = $('#advid').value;
    try {
      await api(id ? `/advisories/${id}` : '/advisories', { method: id ? 'PUT' : 'POST', body: { title: $('#advt').value, body: $('#advb').value } });
      toast(id ? 'Advisory updated' : 'Advisory published');
      cache.advisories = await api('/advisories'); renderAdv(); resetAdv();
    } catch (err) { toast(err.message, true); }
  });
  $('#advcancel').addEventListener('click', resetAdv);
  $('#advlist').addEventListener('click', async (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const id = b.closest('[data-id]').dataset.id;
    if (b.dataset.act === 'edit-adv') {
      const a = cache.advisories.find((x) => String(x.id) === id);
      $('#advid').value = a.id; $('#advt').value = a.title; $('#advb').value = a.body;
      $('#advcancel').hidden = false; $('#advform .btn').textContent = 'Save advisory';
      $('#advt').focus();
    } else if (confirm('Delete this advisory?')) {
      try { await api(`/advisories/${id}`, { method: 'DELETE' }); cache.advisories = await api('/advisories'); renderAdv(); toast('Advisory deleted'); } catch (err) { toast(err.message, true); }
    }
  });
  $('#tipform').addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await api('/tips', { method: 'POST', body: { title: $('#tt').value, category: $('#tc').value, body: $('#tb').value } });
      toast('Tip added'); e.target.reset();
    } catch (err) { toast(err.message, true); }
  });
}

route();
