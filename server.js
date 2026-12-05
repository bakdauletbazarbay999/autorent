const express = require('express');
const path = require('path');
const multer = require('multer');

const app = express();
app.use(express.json());
app.use(express.static(path.join(__dirname, 'public')));

app.use('/api', require('./src/routes/auth'));
app.use('/api/cars', require('./src/routes/cars'));
app.use('/api/rentals', require('./src/routes/rentals'));
app.use('/api/users', require('./src/routes/users'));

const authenticate = require('./src/middleware/authenticate');
const { upload, removeFile } = require('./src/upload');
const { users } = require('./src/data');

// Профиль: тек аутентификациядан өткендер
app.get('/api/profile', authenticate, (req, res) => {
  const u = users.find(x => x.id === req.user.id);
  if (!u) return res.status(404).json({ message: 'Пайдаланушы табылмады' });
  res.json({ id: u.id, name: u.name, email: u.email, role: u.role, avatar: u.avatar || null });
});

// Аватарка жүктеу: өріс аты "avatar"
app.post('/api/profile/avatar', authenticate, upload.single('avatar'), (req, res) => {
  if (!req.file) return res.status(400).json({ message: 'Сурет таңдалмады' });
  const u = users.find(x => x.id === req.user.id);
  if (!u) return res.status(404).json({ message: 'Пайдаланушы табылмады' });
  removeFile(u.avatar);
  u.avatar = '/uploads/' + req.file.filename;
  res.json({ message: 'Аватарка жаңартылды', avatar: u.avatar });
});

app.use('/api', (req, res) => res.status(404).json({ message: 'Маршрут табылмады' }));

// Жүктеу қателері (өлшемі, форматы)
app.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const msg = err.code === 'LIMIT_FILE_SIZE' ? 'Сурет 10 МБ-тан аспауы тиіс' : err.message;
    return res.status(400).json({ message: msg });
  }
  if (err) return res.status(400).json({ message: err.message });
  next();
});

const PORT = process.env.PORT || 3000;
if (require.main === module) {
  app.listen(PORT, () => console.log(`AutoRent: http://localhost:${PORT}`));
}
module.exports = app;