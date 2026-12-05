// 10 тест сценарийі. Алдымен серверді қосыңыз (npm start), содан кейін: npm test
const BASE = process.env.BASE || 'http://localhost:3000/api';
const stamp = Date.now();
const custEmail = `test${stamp}@mail.kz`;
let custToken, adminToken, carId, passed = 0;

async function call(path, method = 'GET', body, token) {
  const headers = { 'Content-Type': 'application/json' };
  if (token) headers.Authorization = 'Bearer ' + token;
  const res = await fetch(BASE + path, { method, headers, body: body ? JSON.stringify(body) : undefined });
  return { status: res.status, data: await res.json().catch(() => ({})) };
}
function check(n, title, got, expected) {
  const ok = Array.isArray(expected) ? expected.includes(got) : got === expected;
  if (ok) passed++;
  console.log(`${ok ? '✅' : '❌'} ${n}. ${title}: алынды ${got}, күтілген ${expected}`);
}

(async () => {
  let r = await call('/register', 'POST', { name: 'Тест', email: custEmail, password: 'secret123', role: 'admin' });
  check(1, 'Жаңа пайдаланушыны тіркеу', r.status, 201);
  console.log('   role (admin сұралса да):', r.data.user && r.data.user.role);

  r = await call('/register', 'POST', { name: 'Тест', email: 'qate-email', password: 'secret123' });
  check(2, 'Қате email арқылы тіркелу', r.status, 400);

  r = await call('/login', 'POST', { email: custEmail, password: 'secret123' });
  check(3, 'Дұрыс логин және пароль', r.status, 200);
  custToken = r.data.token;
  console.log('   JWT бар:', Boolean(custToken));

  r = await call('/login', 'POST', { email: custEmail, password: 'wrongpass' });
  check(4, 'Қате пароль енгізу', r.status, 401);

  r = await call('/profile');
  check(5, 'Токенсіз профильді ашу', r.status, 401);

  r = await call('/profile', 'GET', null, custToken);
  check(6, 'Customer токенімен профильді ашу', r.status, 200);

  r = await call('/cars', 'POST', { brand: 'Audi', model: 'A6', year: 2022, pricePerDay: 40000 }, custToken);
  check(7, 'Customer арқылы тауар қосу', r.status, 403);

  const a = await call('/login', 'POST', { email: 'admin@autorent.kz', password: process.env.ADMIN_PASSWORD || 'Admin123!' });
  adminToken = a.data.token;
  r = await call('/cars', 'POST', { brand: 'Audi', model: 'A6', year: 2022, pricePerDay: 40000 }, adminToken);
  check(8, 'Admin арқылы ресурс қосу', r.status, 201);
  carId = r.data.id;

  r = await call('/cars/' + carId, 'DELETE', null, adminToken);
  check(9, 'Admin арқылы ресурс жою', r.status, [200, 204]);

  r = await call('/profile', 'GET', null, 'abc.def.ghi');
  check(10, 'Жарамсыз JWT токенімен сұраныс', r.status, 401);

  console.log(`\nНәтиже: ${passed}/10`);
  process.exit(passed === 10 ? 0 : 1);
})().catch(e => { console.error('Сервер қосулы ма?', e.message); process.exit(1); });
