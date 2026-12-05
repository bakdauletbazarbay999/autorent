const jwt = require('jsonwebtoken');
const { JWT_SECRET } = require('../config');

// Authentication middleware: токенді алу, қолтаңбаны тексеру, req.user-ге жазу
module.exports = function authenticate(req, res, next) {
  const header = req.headers['authorization'] || '';
  const [scheme, token] = header.split(' ');

  if (scheme !== 'Bearer' || !token) {
    return res.status(401).json({ message: 'Токен жоқ. Алдымен жүйеге кіріңіз' });
  }
  try {
    const payload = jwt.verify(token, JWT_SECRET);
    req.user = { id: payload.id, name: payload.name, email: payload.email, role: payload.role };
    next();
  } catch (err) {
    return res.status(401).json({ message: 'Токен жарамсыз немесе мерзімі өткен' });
  }
};
