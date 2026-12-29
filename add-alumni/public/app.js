const $ = s => document.querySelector(s), view = $('#view');
const h = v => String(v ?? '').replace(/[&<>"']/g, c => `&#${c.charCodeAt(0)};`);
const label = f => f.replace(/([A-Z])/g, ' $1').replace(/^./, c => c.toUpperCase());
let token, me, socket, chatWith;
const toast = t => { const e = $('#toast'); e.textContent = t; e.classList.remove('hidden'); setTimeout(() => e.classList.add('hidden'), 3000); };
async function api(url, method = 'GET', body) {
  const form = body instanceof FormData;
  const res = await fetch('/api' + url, { method, headers: { 'x-csrf-token': token, ...(!form && body && { 'content-type': 'application/json' }) }, body: form ? body : body && JSON.stringify(body) });
  const data = await res.json();
  if (!res.ok) { toast(data.error); throw new Error(data.error); }
  return data;
}
const avatar = u => u.photo ? `<img src="${h(u.photo)}" alt="" class="w-14 h-14 rounded-full object-cover">` : `<div class="w-14 h-14 rounded-full bg-amber-100 grid place-items-center font-bold">${h(u.name[0])}</div>`;
const card = u => `<div class="card">${avatar(u)}<h2 class="mt-3 !mb-1">${h(u.name)}</h2><p>${h(u.p?.department)}, batch ${h(u.p?.batch)}</p><p>${h(u.p?.jobTitle)} ${h(u.p?.company)}</p><p class="mb-3 text-slate-500">${h([u.p?.city, u.p?.country].filter(Boolean).join(', '))}</p><a class="btn" href="#/user/${u._id}">View profile</a> ${me.user.role === 'student' && u.role === 'alumni' ? `<button class="btn alt" data-act="/connections/${u._id}">Connect</button>` : ''}</div>`;
const input = (name, type = 'text', value = '', text = label(name)) => `<label class="block">${text}<input name="${name}" type="${type}" ${type === 'checkbox' ? (value ? 'checked' : '') : `value="${h(value)}"`}></label>`;
function onSubmit(fn) {
  view.querySelector('form').onsubmit = async e => { e.preventDefault(); const f = e.target, d = Object.fromEntries(new FormData(f));
    f.querySelectorAll('[type=checkbox]').forEach(c => d[c.name] = c.checked); await fn(d, f); };
}
const coords = { Bangladesh:[23.7,90.4], Dhaka:[23.81,90.41], Chattogram:[22.36,91.78], Sylhet:[24.89,91.87], Rajshahi:[24.37,88.6], Khulna:[22.85,89.54], Canada:[56.1,-106.3], Toronto:[43.65,-79.38], Germany:[51.2,10.4], Berlin:[52.52,13.4], 'United States':[39.8,-98.6], 'New York':[40.71,-74], 'United Kingdom':[54,-2], London:[51.5,-.12], Australia:[-25.3,133.8], Sydney:[-33.87,151.21], Japan:[36.2,138.3], Tokyo:[35.68,139.69], India:[21,79], Malaysia:[4.2,102] };
const filters = () => `<form class="flex flex-wrap gap-2 mb-4 items-end">${input('batch')}${input('department')}<button class="btn">Search</button></form>`;
const pages = {
  async '' () { view.innerHTML = `<section class="py-16"><h1 class="!text-5xl max-w-2xl">Meet the people who sat in your classrooms</h1><p class="text-lg mb-6 max-w-xl">Find alumni by batch, work and city. Send a request, then talk privately.</p><a class="btn alt" href="#/${me ? 'dashboard' : 'register'}">${me ? 'Open dashboard' : 'Create account'}</a></section>`; },
  async about() { view.innerHTML = '<h1>About us</h1><p>Add Alumni connects the alumni and current students of one university. Accounts are self-managed and not institutionally verified.</p>'; },
  async register() { authPage(true); }, async login() { authPage(false); },
  async dashboard() {
    const [c, s, m] = await Promise.all([api('/connections'), api('/stats'), api('/messages/recent')]);
    view.innerHTML = `<h1>Welcome, ${h(me.user.name)}</h1><p class="mb-4">${label(me.user.role)} dashboard</p><div class="grid3">${[['Profile complete', me.completion + '%', 'edit'], ['Registered alumni', s.total, 'alumni'], ['Pending requests', c.filter(x => x.status === 'pending').length, 'requests'], ['Connections', c.filter(x => x.status === 'accepted').length, 'connections']].map(([a, b, l]) => `<a class="card" href="#/${l}">${a}<div class="text-3xl font-bold">${b}</div></a>`).join('')}</div><h2 class="mt-8">Recent messages</h2>${m.slice(0, 5).map(x => `<p class="card mb-2"><b>${h(x.from.name)}</b> to ${h(x.to.name)}: ${h(x.text)}</p>`).join('') || '<p>No messages yet. Connect with someone to start.</p>'}`;
  },
  async profile() { location.hash = '/user/' + me.user._id; },
  async user(id) {
    const { user: u, profile: p, connection: c } = await api('/users/' + id), own = id === me.user._id;
    view.innerHTML = `<div class="card">${avatar(u)}<h1>${h(u.name)}</h1><dl class="grid gap-3 sm:grid-cols-2 mb-4">${Object.entries(p).filter(([k, v]) => v && !['_id','user','createdAt','updatedAt','__v'].includes(k)).map(([k, v]) => `<div><dt class="text-slate-500">${label(k)}</dt><dd class="break-words">${['linkedin','github'].includes(k) ? `<a class="underline" target="_blank" rel="noopener" href="${h(v)}">${h(v)}</a>` : v === true ? 'Yes' : h(v)}</dd></div>`).join('')}</dl>${own ? '<a class="btn" href="#/edit">Edit profile</a>' : `${!c && me.user.role === 'student' && u.role === 'alumni' ? `<button class="btn alt" data-act="/connections/${id}">Connect</button>` : ''} ${c?.status === 'accepted' ? `<a class="btn" href="#/chat/${id}">Message</a>` : ''} <button class="btn" data-act="/blocks/${id}" data-confirm="Block this user?">Block</button>`}</div>`;
  },
  async edit() {
    view.innerHTML = `<h1>Edit profile</h1><form class="card grid gap-3 sm:grid-cols-2">${input('name', 'text', me.user.name)}${me.fields.map(f => input(f, me.bools.includes(f) ? 'checkbox' : 'text', me.profile[f])).join('')}<button class="btn">Save profile</button></form><label class="card block mt-4">Profile picture (JPG or PNG, up to 1 MB)<input id="photo" type="file" accept="image/jpeg,image/png"></label>`;
    onSubmit(async d => { await api('/me', 'PUT', d); await load(); toast('Profile saved'); });
    $('#photo').onchange = async e => { const f = new FormData(); f.append('photo', e.target.files[0]); await api('/me/photo', 'POST', f); await load(); toast('Picture saved'); };
  },
  async alumni() { directory('alumni'); }, async students() { directory('student'); },
  async batch() {
    view.innerHTML = `<h1>Batch search</h1>${filters()}<div id="out"></div>`;
    let page = 1, query;
    const show = async () => {
      const [s, list] = await Promise.all([api('/stats?' + query), api(`/directory?${query}&page=${page}`)]);
      $('#out').innerHTML = `<div class="card mb-4">${[['Total registered', s.total], ['In Bangladesh', s.bangladesh], ['Overseas', s.overseas], ['Unknown location', s.unknown], ['Higher studies (may overlap)', s.higher]].map(([a, n]) => `<p>${a}: <b>${n}</b></p><div class="h-2 bg-slate-100 mb-2"><div class="h-2 bg-amber-400" style="width:${s.total ? n / s.total * 100 : 0}%"></div></div>`).join('')}</div><div class="grid3">${list.items.map(card).join('')}</div>${page < list.pages ? '<button id="more" class="btn mt-4">Next page</button>' : ''}`;
      if ($('#more')) $('#more').onclick = () => { page++; show(); };
    };
    onSubmit(async d => { query = new URLSearchParams(d); page = 1; await show(); });
    view.querySelector('form').requestSubmit();
  },
  async map() {
    view.innerHTML = `<h1>Where alumni are</h1>${filters()}<div id="map" class="h-96 rounded-xl z-0"></div><div id="list" class="card mt-4"></div>`;
    const map = L.map('map').setView([25, 45], 2), layer = L.layerGroup().addTo(map);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { attribution: '© OpenStreetMap contributors' }).addTo(map);
    onSubmit(async d => {
      const s = await api('/stats?' + new URLSearchParams(d)), countries = {}; layer.clearLayers();
      for (const p of s.places) { countries[p.country] = (countries[p.country] || 0) + p.count; const at = coords[p.city] || coords[p.country];
        if (at) L.marker(at).bindPopup(`${h(p.city)}, ${h(p.country)}: ${p.count}`).addTo(layer); }
      $('#list').innerHTML = '<h2>By country</h2>' + Object.entries(countries).map(([k, v]) => `<p>${h(k)}: ${v}</p>`).join('') + '<h2 class="mt-4">By city</h2>' + s.places.map(p => `<p>${h(p.city)}, ${h(p.country)}: ${p.count}</p>`).join('');
    });
    view.querySelector('form').requestSubmit();
  },
  async requests() { await connections(false); }, async connections() { await connections(true); },
  async chat(id) {
    const list = (await api('/connections')).filter(c => c.status === 'accepted'), history = id ? await api('/messages/' + id) : [], recent = await api('/messages/recent'); chatWith = id;
    view.innerHTML = `<h1>Chat</h1><div class="grid gap-4 md:grid-cols-3"><div>${list.map(c => { const o = c.from._id === me.user._id ? c.to : c.from, last = recent.find(m => [m.from._id, m.to._id].includes(o._id)); return `<a class="card block mb-2" href="#/chat/${o._id}"><b>${h(o.name)}</b>${last && !last.read && last.to._id === me.user._id ? ' <span class="text-amber-600">New</span>' : ''}<div class="truncate">${h(last?.text)}</div></a>`; }).join('') || 'No connections yet.'}</div>${id ? '<div class="card md:col-span-2"><div id="msgs" class="h-96 overflow-y-auto"></div><form class="flex gap-2 mt-3"><input name="text" required maxlength="2000" aria-label="Message"><button class="btn">Send</button></form></div>' : ''}</div>`;
    if (!id) return; history.forEach(bubble);
    onSubmit((d, f) => socket.emit('message', { to: id, text: d.text }, r => r.error ? toast(r.error) : f.reset()));
  },
  async account() {
    view.innerHTML = `<h1>Account settings</h1><form class="card grid gap-3 max-w-md">${input('current', 'password', '', 'Current password')}${input('next', 'password', '', 'New password')}<button class="btn">Change password</button></form>`;
    onSubmit(async (d, f) => { await api('/auth/password', 'PUT', d); f.reset(); toast('Password changed'); });
  },
  async privacy() {
    const blocks = await api('/blocks');
    view.innerHTML = `<h1>Privacy settings</h1><form class="card mb-4">${input('listed', 'checkbox', me.user.listed, 'Show me in the directory')}${input('showContact', 'checkbox', me.user.showContact, 'Show contact details to accepted connections')}<button class="btn">Save settings</button></form><h2>Blocked users</h2>${blocks.map(b => `<p class="card mb-2">${h(b.blocked?.name)} <button class="btn" data-act="/blocks/${b.blocked?._id}" data-method="DELETE">Unblock</button></p>`).join('') || 'Nobody is blocked.'}`;
    onSubmit(async d => { await api('/me', 'PUT', d); await load(); toast('Settings saved'); });
  },
  async notifications() {
    const items = await api('/notifications');
    view.innerHTML = `<div class="flex items-center mb-4"><h1 class="mr-auto !mb-0">Notifications</h1><button id="read-all" class="btn">Mark all as read</button></div>` +
      (items.map(n => `<div class="card mb-2 ${n.isRead ? '' : 'border-amber-400'}"><p>${h(n.message)}</p><small class="text-slate-500">${new Date(n.createdAt).toLocaleString()}</small>${n.isRead ? '' : ` <button class="btn ml-2" data-read="${n._id}">Mark read</button>`}</div>`).join('') || '<p>No notifications yet.</p>');
    $('#read-all').onclick = async () => { await api('/notifications/read-all', 'POST'); route(); };
  }
};
function authPage(isNew) {
  view.innerHTML = `<form class="card max-w-md mx-auto grid gap-3"><h1>${isNew ? 'Create account' : 'Log in'}</h1>${isNew ? input('name') + '<label>Account type<select name="role"><option value="student">Student</option><option value="alumni">Alumni</option></select></label>' : ''}${input('email', 'email')}${input('password', 'password')}${isNew ? input('confirmPassword', 'password', '', 'Confirm password') + '<label><input name="termsAccepted" type="checkbox" required> I agree to the Terms and Conditions</label>' : ''}<button class="btn">${isNew ? 'Create account' : 'Log in'}</button></form>`;
  onSubmit(async d => { token = (await api('/auth/' + (isNew ? 'register' : 'login'), 'POST', d)).token; await load(); location.hash = '/dashboard'; });
}
function directory(role) {
  view.innerHTML = `<h1>${label(role)} directory</h1><form class="card grid3 mb-4">${['name','department','batch','graduationYear','jobTitle','company','industry','country','city'].map(f => input(f)).join('')}${input('mentoring', 'checkbox', false, 'Available to mentor')}</form><div id="out" class="grid3"></div><div class="flex gap-3 mt-4 items-center"><button id="prev" class="btn">Previous</button><span id="num"></span><button id="next" class="btn">Next</button></div>`;
  let page = 1, pageCount = 1, timer, seq = 0; const form = view.querySelector('form');
  const run = async () => { const n = ++seq, r = await api('/directory?' + new URLSearchParams({ ...Object.fromEntries(new FormData(form)), mentoring: form.elements.mentoring.checked, role, page }));
    if (n !== seq || !form.isConnected) return; pageCount = r.pages; $('#num').textContent = `Page ${page} of ${pageCount}`; $('#out').innerHTML = r.items.map(card).join('') || 'No matches. Try fewer filters.'; };
  form.onsubmit = e => e.preventDefault();
  form.oninput = () => { clearTimeout(timer); timer = setTimeout(() => { page = 1; run(); }, 300); };
  $('#prev').onclick = () => { if (page > 1) { page--; run(); } }; $('#next').onclick = () => { if (page < pageCount) { page++; run(); } }; run();
}
async function connections(accepted) {
  const list = (await api('/connections')).filter(c => (c.status === 'accepted') === accepted);
  view.innerHTML = `<h1>${accepted ? 'My connections' : 'Connection requests'}</h1>` + (list.map(c => { const mine = c.from._id === me.user._id, o = mine ? c.to : c.from;
    return `<div class="card mb-3 flex flex-wrap gap-3 items-center"><a class="mr-auto font-bold" href="#/user/${o._id}">${h(o.name)}</a><span>${c.status}</span>${accepted ? `<a class="btn" href="#/chat/${o._id}">Message</a>` : c.status !== 'pending' ? '' : mine ? `<button class="btn" data-act="/connections/${c._id}" data-method="DELETE" data-confirm="Cancel this request?">Cancel request</button>` : `<button class="btn alt" data-act="/connections/${c._id}" data-method="PATCH" data-status="accepted">Accept</button><button class="btn" data-act="/connections/${c._id}" data-method="PATCH" data-status="rejected">Reject</button>`}</div>`; }).join('') || '<p>Nothing here yet.</p>');
}
function bubble(m) {
  const box = $('#msgs'), mine = m.from === me.user._id;
  box.insertAdjacentHTML('beforeend', `<div class="mb-2 ${mine ? 'text-right' : ''}"><span class="inline-block rounded-lg px-3 py-2 break-all ${mine ? 'bg-amber-100' : 'bg-slate-100'}">${h(m.text)}</span><div class="text-xs text-slate-500">${new Date(m.createdAt).toLocaleString()}${mine && m.read ? ', read' : ''}</div></div>`);
  box.scrollTop = box.scrollHeight;
}
async function load() {
  const r = await fetch('/api/me'); me = r.ok ? await r.json() : null;
  if (me && !socket) { socket = io(); socket.on('message', m => {
    if ($('#msgs') && [m.from, m.to].includes(chatWith)) { bubble(m); if (m.from === chatWith) api('/messages/' + chatWith); }
    else if (m.to === me.user._id) toast('New message'); });
    socket.on('notification', n => toast(n.message));
  }
  let unread = 0;
  if (me) unread = (await api('/notifications')).filter(n => !n.isRead).length;
  $('#links').innerHTML = (me ? ['dashboard','alumni','students','batch','map','requests','connections','chat','notifications','profile','privacy','account'] : ['about','login','register']).map(p => `<a href="#/${p}">${p === 'notifications' && unread ? `Notifications <b class="text-amber-300">${unread}</b>` : label(p)}</a>`).join('') + (me ? '<button id="out-btn">Log out</button>' : '');
  if (me) $('#out-btn').onclick = async () => { await api('/auth/logout', 'POST'); location.hash = '/'; location.reload(); };
}
async function route() {
  const [, page = '', id] = location.hash.split('/'); chatWith = null;
  if (!Object.hasOwn(pages, page)) return view.innerHTML = '<h1>404: page not found</h1><a class="btn" href="#/">Go home</a>';
  if (!me && !['','about','login','register'].includes(page)) return location.hash = '/login';
  view.innerHTML = '<p class="animate-pulse">Loading…</p>';
  try { await pages[page](id); } catch (e) { view.textContent = e.message; }
}
view.onclick = async e => {
  const read = e.target.closest('[data-read]');
  if (read) {
    await api('/notifications/' + read.dataset.read + '/read', 'POST');
    route();
    return;
  }
  const b = e.target.closest('[data-act]'); if (!b || (b.dataset.confirm && !confirm(b.dataset.confirm))) return;
  await api(b.dataset.act, b.dataset.method || 'POST', b.dataset.status && { status: b.dataset.status }); toast('Done');
  if (b.dataset.act.startsWith('/blocks/') && !b.dataset.method) location.hash = '/dashboard'; else route();
};
(async () => { token = (await (await fetch('/api/auth/csrf')).json()).token; await load(); window.onhashchange = route; route(); })();
