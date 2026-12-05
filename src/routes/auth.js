const express = require('express');
const bcrypt = require('bcrypt');
const jwt = require('jsonwebtoken');
const { users, counters } = require('../data');
const { JWT_SECRET, JWT_EXPIRES } = require('../config');

const router = express.Router();
const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

// POST /api/register
router.post('/register', async (req, res) => {
  const { name, email, password } = req.body || {};
  // ЕСКЕРТУ: клиенттен келген role ЕСКЕРІЛМЕЙДІ. Әдепкі рөл әрқашан customer.

  if (!name || !email || !password) {
    return res.status(400).json({ message: 'name, email және password міндетті' });
  }
  if (!EMAIL_RE.test(email)) {
    return res.status(400).json({ message: 'Email форматы қате' });
  }
  if (String(password).length < 6) {
    return res.status(400).json({ message: 'Пароль кемінде 6 таңбадан тұруы тиіс' });
  }
  const normEmail = String(email).trim().toLowerCase();
  if (users.some(u => u.email === normEmail)) {
    return res.status(409).json({ message: 'Бұл email бұрын тіркелген' });
  }

  const hash = await bcrypt.hash(String(password), 10);
  const user = {
    id: counters.user++,
    name: String(name).trim(),
    email: normEmail,
    password: hash,
    role: 'customer'
  };
  users.push(user);

  res.status(201).json({
    message: 'Тіркелу сәтті аяқталды',
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

// POST /api/login
router.post('/login', async (req, res) => {
  const { email, password } = req.body || {};
  if (!email || !password) {
    return res.status(400).json({ message: 'email және password міндетті' });
  }
  const user = users.find(u => u.email === String(email).trim().toLowerCase());
  const ok = user && await bcrypt.compare(String(password), user.password);
  if (!ok) {
    return res.status(401).json({ message: 'Email немесе пароль қате' });
  }
  const token = jwt.sign(
    { id: user.id, name: user.name, email: user.email, role: user.role },
    JWT_SECRET,
    { expiresIn: JWT_EXPIRES }
  );
  res.status(200).json({
    message: 'Жүйеге кіру сәтті',
    token,
    user: { id: user.id, name: user.name, email: user.email, role: user.role }
  });
});

module.exports = router;
