const express = require('express');
const { users } = require('../data');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = express.Router();

// GET /api/users - тек admin (парольсіз)
router.get('/', authenticate, authorize('admin'), (req, res) => {
  res.json(users.map(u => ({ id: u.id, name: u.name, email: u.email, role: u.role })));
});

module.exports = router;
