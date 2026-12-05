// AutoRent клиенті: токен localStorage-те сақталады
const app = document.getElementById('app');
const nav = document.getElementById('nav');
const msgBox = document.getElementById('msg');

let token = localStorage.getItem('token');
let user = JSON.parse(localStorage.getItem('user') || 'null');

const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const money = n => Number(n).toLocaleString('ru-RU') + ' ₸';
const STATUS = { pending: 'Қаралуда', approved: 'Мақұлданды', rejected: 'Қабылданбады' };

// Көлік суреті (жоқ болса 🚗 белгісі)
const carImg = (c, cls = 'car-img') => c.image
  ? `<img class="${cls}" src="${esc(c.image)}" alt="${esc(c.brand)} ${esc(c.model)}">`
  : `<div class="${cls} noimg">🚗</div>`;

function show(text, good) {
  msgBox.hidden = !text;
  msgBox.textContent = text || '';
  msgBox.className = 'msg ' + (good ? 'good' : 'err');
  if (text) setTimeout(() => (msgBox.hidden = true), 4000);
}

// body FormData болса (файл жіберу) Content-Type-ты браузер өзі қояды
async function api(path, method = 'GET', body) {
  const isForm = body instanceof FormData;
  const headers = {};
  if (!isForm) headers['Content-Type'] = 'application/json';
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch('/api' + path, {
    method, headers,
    body: body ? (isForm ? body : JSON.stringify(body)) : undefined
  });
  const data = await res.json().catch(() => ({}));
  if (res.status === 401 && token) { logout(true); throw new Error('Сессия аяқталды, қайта кіріңіз'); }
  if (!res.ok) throw new Error(data.message || 'Қате ' + res.status);
  return data;
}

function logout(silent) {
  token = null; user = null;
  localStorage.removeItem('token'); localStorage.removeItem('user');
  renderNav(); go('catalog');
  if (!silent) show('Жүйеден шықтыңыз', true);
}

function renderNav() {
  nav.innerHTML = '';
  const add = (label, fn, cls = 'ghost') => {
    const b = document.createElement('button');
    b.textContent = label; b.className = cls; b.onclick = fn; nav.appendChild(b);
  };
  add('Каталог', () => go('catalog'));
  if (!user) {
    add('Кіру', () => go('login'));
    add('Тіркелу', () => go('register'));
    return;
  }
  const s = document.createElement('span');
  s.textContent = `${user.name} (${user.role})`; nav.appendChild(s);
  if (user.role === 'customer') add('Менің өтінімдерім', () => go('myRentals'));
  if (user.role === 'admin') {
    add('Автокөліктерді басқару', () => go('adminCars'));
    add('Өтінімдер', () => go('adminRentals'));
    add('Пайдаланушылар', () => go('adminUsers'));
  }
  add('Профиль', () => go('profile'));
  add('Шығу', () => logout(false));
}

const views = {};
function go(name, arg) {
  Promise.resolve(views[name](arg)).catch(e => show(e.message));
}
document.getElementById('logo').onclick = () => go('catalog');

// ---------- Қауымдық беттер ----------
views.catalog = async () => {
  const cars = await api('/cars');
  app.innerHTML = '<h2>Автокөліктер каталогы</h2><div class="grid" id="g"></div>';
  const g = document.getElementById('g');
  cars.sort((a, b) => a.pricePerDay - b.pricePerDay); // бағасын салыстыру үшін
  g.innerHTML = cars.map(c => `
    <div class="card">
      ${carImg(c)}
      <h3>${esc(c.brand)} ${esc(c.model)}</h3>
      <div>${esc(c.year)} жыл · ${esc(c.seats)} орын · ${esc(c.transmission)}</div>
      <div class="price">${money(c.pricePerDay)} / тәулік</div>
      <span class="badge ${c.available ? 'b-yes' : 'b-no'}">${c.available ? 'Қолжетімді' : 'Қолжетімсіз'}</span>
      <div class="row"><button data-id="${c.id}">Толығырақ</button></div>
    </div>`).join('') || '<p>Автокөліктер жоқ</p>';
  g.querySelectorAll('button').forEach(b => (b.onclick = () => go('carDetail', b.dataset.id)));
};

views.carDetail = async id => {
  const c = await api('/cars/' + id);
  app.innerHTML = `
    <div class="box">
      ${carImg(c, 'car-img car-img-lg')}
      <h2>${esc(c.brand)} ${esc(c.model)}</h2>
      <p>Шыққан жылы: ${esc(c.year)}<br>Орын саны: ${esc(c.seats)}<br>Беріліс қорабы: ${esc(c.transmission)}</p>
      <div class="price">${money(c.pricePerDay)} / тәулік</div>
      <span class="badge ${c.available ? 'b-yes' : 'b-no'}">${c.available ? 'Қолжетімді' : 'Қолжетімсіз'}</span>
      <div id="rent"></div>
      <div class="row"><button class="gray" id="back">← Каталогқа</button></div>
    </div>`;
  document.getElementById('back').onclick = () => go('catalog');
  const box = document.getElementById('rent');
  if (!c.available) return;
  if (!user) { box.innerHTML = '<p>Өтінім жіберу үшін <b>жүйеге кіріңіз</b>.</p>'; return; }
  if (user.role !== 'customer') { box.innerHTML = '<p>Өтінімді тек customer рөлі жібере алады.</p>'; return; }
  const today = new Date().toISOString().slice(0, 10);
  box.innerHTML = `
    <h3>Жалға алуға өтінім</h3>
    <form id="rf">
      <label>Басталу күні <input type="date" name="startDate" min="${today}" required></label>
      <label>Аяқталу күні <input type="date" name="endDate" min="${today}" required></label>
      <label>Пікір <textarea name="comment" rows="2" maxlength="300"></textarea></label>
      <button>Өтінім жіберу</button>
    </form>`;
  document.getElementById('rf').onsubmit = async e => {
    e.preventDefault();
    const f = Object.fromEntries(new FormData(e.target));
    try {
      await api('/rentals', 'POST', { carId: c.id, ...f });
      show('Өтінім жіберілді', true); go('myRentals');
    } catch (err) { show(err.message); }
  };
};

views.login = () => {
  app.innerHTML = `<div class="auth-wrap">
    <div class="box"><h2>Жүйеге кіру</h2>
      <form id="lf">
        <label>Email <input type="email" name="email" required></label>
        <label>Пароль <input type="password" name="password" required></label>
        <button>Кіру</button>
      </form>
    </div>
    <div class="auth-photo"></div>
  </div>`;
  document.getElementById('lf').onsubmit = async e => {
    e.preventDefault();
    try {
      const d = await api('/login', 'POST', Object.fromEntries(new FormData(e.target)));
      token = d.token; user = d.user;
      localStorage.setItem('token', token); localStorage.setItem('user', JSON.stringify(user));
      renderNav(); show('Қош келдіңіз, ' + user.name, true);
      go(user.role === 'admin' ? 'adminRentals' : 'catalog');
    } catch (err) { show(err.message); }
  };
};

views.register = () => {
  app.innerHTML = `<div class="auth-wrap">
    <div class="box"><h2>Тіркелу</h2>
      <form id="rf" autocomplete="off">
        <label>Аты-жөні <input name="name" autocomplete="off" required></label>
        <label>Email <input type="email" name="email" autocomplete="off" readonly onfocus="this.removeAttribute('readonly')" required></label>
        <label>Пароль (кемінде 6 таңба) <input type="password" name="password" autocomplete="new-password" readonly onfocus="this.removeAttribute('readonly')" minlength="6" required></label>
        <button>Тіркелу</button>
      </form>
    </div>
    <div class="auth-photo"></div>
  </div>`;
  document.getElementById('rf').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/register', 'POST', Object.fromEntries(new FormData(e.target)));
      show('Тіркелу сәтті! Енді кіріңіз', true); go('login');
    } catch (err) { show(err.message); }
  };
};

// ---------- Профиль (аватаркамен) ----------
views.profile = async () => {
  const p = await api('/profile');
  const av = p.avatar
    ? `<img class="avatar" src="${esc(p.avatar)}" alt="Аватарка">`
    : `<div class="avatar noimg">${esc((p.name || '?')[0].toUpperCase())}</div>`;
  app.innerHTML = `<div class="box"><h2>Менің профилім</h2>
    ${av}
    <p><b>ID:</b> ${esc(p.id)}<br><b>Аты:</b> ${esc(p.name)}<br><b>Email:</b> ${esc(p.email)}<br><b>Рөл:</b> ${esc(p.role)}</p>
    <form id="av">
      <label>Аватарканы өзгерту (JPG/PNG/WEBP, ≤10 МБ)
        <input type="file" name="avatar" accept="image/*" required></label>
      <button>Жүктеу</button>
    </form></div>`;
  document.getElementById('av').onsubmit = async e => {
    e.preventDefault();
    try {
      await api('/profile/avatar', 'POST', new FormData(e.target));
      show('Аватарка жаңартылды', true); go('profile');
    } catch (err) { show(err.message); }
  };
};

// ---------- Customer ----------
views.myRentals = async () => {
  const list = await api('/rentals/my');
  app.innerHTML = `<h2>Менің өтінімдерім</h2><div class="table-wrap"><table>
    <tr><th>№</th><th>Көлік</th><th>Кезең</th><th>Сома</th><th>Күйі</th></tr>
    ${list.map(r => `<tr><td>${r.id}</td><td>${esc(r.carName)}</td><td>${esc(r.startDate)} — ${esc(r.endDate)} (${r.days} күн)</td>
      <td>${money(r.totalPrice)}</td><td><span class="badge b-${r.status}">${STATUS[r.status]}</span></td></tr>`).join('')
      || '<tr><td colspan="5">Өтінімдер жоқ</td></tr>'}
  </table></div>`;
};

// ---------- Admin ----------
views.adminCars = async () => {
  const cars = await api('/cars');
  app.innerHTML = `<h2>Автокөліктерді басқару</h2>
    <div class="box"><h3 id="ft">Жаңа автокөлік қосу</h3>
    <form id="cf">
      <input type="hidden" name="id">
      <label>Марка <input name="brand" required></label>
      <label>Модель <input name="model" required></label>
      <label>Жыл <input type="number" name="year" min="1990" max="2100" required></label>
      <label>Бағасы (тәулігіне, ₸) <input type="number" name="pricePerDay" min="1" required></label>
      <label>Орын саны <input type="number" name="seats" value="5" min="1"></label>
      <label>Беріліс қорабы <select name="transmission"><option>Автомат</option><option>Механика</option></select></label>
      <label>Қолжетімділік <select name="available"><option value="true">Қолжетімді</option><option value="false">Қолжетімсіз</option></select></label>
      <label>Фото (JPG/PNG/WEBP, ≤10 МБ) <input type="file" name="image" accept="image/*"></label>
      <div class="row"><button>Сақтау</button><button type="button" class="gray" id="reset">Тазалау</button></div>
    </form></div><br>
    <div class="table-wrap"><table>
    <tr><th>ID</th><th>Фото</th><th>Көлік</th><th>Жыл</th><th>Баға</th><th>Күйі</th><th>Әрекет</th></tr>
    ${cars.map(c => `<tr><td>${c.id}</td>
      <td>${c.image ? `<img class="thumb" src="${esc(c.image)}" alt="">` : '—'}</td>
      <td>${esc(c.brand)} ${esc(c.model)}</td><td>${esc(c.year)}</td><td>${money(c.pricePerDay)}</td>
      <td>${c.available ? 'Қолжетімді' : 'Қолжетімсіз'}</td>
      <td><div class="row"><button data-e="${c.id}">Өңдеу</button><button class="danger" data-d="${c.id}">Өшіру</button></div></td></tr>`).join('')}
    </table></div>`;
  const form = document.getElementById('cf');
  const reset = () => { form.reset(); form.id.value = ''; document.getElementById('ft').textContent = 'Жаңа автокөлік қосу'; };
  document.getElementById('reset').onclick = reset;
  form.onsubmit = async e => {
    e.preventDefault();
    const fd = new FormData(form);
    const id = fd.get('id'); fd.delete('id');
    const file = fd.get('image');
    if (!file || !file.name) fd.delete('image'); // фото таңдалмаса жібермейміз
    try {
      if (id) await api('/cars/' + id, 'PUT', fd); else await api('/cars', 'POST', fd);
      show('Сақталды', true); go('adminCars');
    } catch (err) { show(err.message); }
  };
  app.querySelectorAll('[data-e]').forEach(b => (b.onclick = () => {
    const c = cars.find(x => x.id == b.dataset.e);
    for (const k of ['brand', 'model', 'year', 'pricePerDay', 'seats', 'transmission']) form[k].value = c[k];
    form.available.value = String(c.available); form.id.value = c.id;
    document.getElementById('ft').textContent = 'Автокөлікті өңдеу №' + c.id + ' (жаңа фото таңдасаңыз ауысады)';
    window.scrollTo(0, 0);
  }));
  app.querySelectorAll('[data-d]').forEach(b => (b.onclick = async () => {
    if (!confirm('Автокөлікті өшіресіз бе?')) return;
    try { await api('/cars/' + b.dataset.d, 'DELETE'); show('Өшірілді', true); go('adminCars'); }
    catch (err) { show(err.message); }
  }));
};

views.adminRentals = async () => {
  const list = await api('/rentals');
  app.innerHTML = `<h2>Барлық жалдау өтінімдері</h2><div class="table-wrap"><table>
    <tr><th>№</th><th>Клиент</th><th>Көлік</th><th>Кезең</th><th>Сома</th><th>Күйі</th><th>Әрекет</th></tr>
    ${list.map(r => `<tr><td>${r.id}</td><td>${esc(r.userName)}<br><small>${esc(r.userEmail)}</small></td><td>${esc(r.carName)}</td>
      <td>${esc(r.startDate)} — ${esc(r.endDate)}</td><td>${money(r.totalPrice)}</td>
      <td><span class="badge b-${r.status}">${STATUS[r.status]}</span></td>
      <td>${r.status === 'pending' ? `<div class="row"><button class="ok" data-a="${r.id}">Мақұлдау</button><button class="danger" data-r="${r.id}">Қабылдамау</button></div>` : '—'}</td></tr>`).join('')
      || '<tr><td colspan="7">Өтінімдер жоқ</td></tr>'}
  </table></div>`;
  const set = (id, status) => api(`/rentals/${id}/status`, 'PATCH', { status })
    .then(() => { show('Күйі жаңартылды', true); go('adminRentals'); }).catch(e => show(e.message));
  app.querySelectorAll('[data-a]').forEach(b => (b.onclick = () => set(b.dataset.a, 'approved')));
  app.querySelectorAll('[data-r]').forEach(b => (b.onclick = () => set(b.dataset.r, 'rejected')));
};

views.adminUsers = async () => {
  const list = await api('/users');
  app.innerHTML = `<h2>Пайдаланушылар</h2><div class="table-wrap"><table>
    <tr><th>ID</th><th>Аты</th><th>Email</th><th>Рөл</th></tr>
    ${list.map(u => `<tr><td>${u.id}</td><td>${esc(u.name)}</td><td>${esc(u.email)}</td><td>${esc(u.role)}</td></tr>`).join('')}
  </table></div>`;
};

renderNav();
go('catalog');
















