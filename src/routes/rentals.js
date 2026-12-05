const express = require('express');
const { cars, rentals, users, counters, save } = require('../data');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');

const router = express.Router();
router.use(authenticate);

const DAY = 24 * 60 * 60 * 1000;

// POST /api/rentals - customer өтінім жібереді
router.post('/', authorize('customer'), (req, res) => {
  const { carId, startDate, endDate, comment } = req.body || {};
  if (!carId || !startDate || !endDate) {
    return res.status(400).json({ message: 'carId, startDate, endDate міндетті' });
  }
  const car = cars.find(c => Number(c.id) === Number(carId));
  if (!car) return res.status(404).json({ message: 'Автокөлік табылмады' });
  if (!car.available) return res.status(400).json({ message: 'Бұл автокөлік қазір қолжетімсіз' });

  const start = new Date(startDate), end = new Date(endDate);
  if (isNaN(start) || isNaN(end)) return res.status(400).json({ message: 'Күн форматы қате' });
  if (end < start) return res.status(400).json({ message: 'Аяқталу күні басталу күнінен бұрын болмауы тиіс' });

  const days = Math.round((end - start) / DAY) + 1;
  const rental = {
    id: counters.rental++,
    userId: req.user.id,
    carId: Number(car.id),
    carName: `${car.brand} ${car.model}`,
    startDate, endDate, days,
    totalPrice: days * car.pricePerDay,
    comment: comment ? String(comment).slice(0, 300) : '',
    status: 'pending',
    createdAt: new Date().toISOString()
  };
  rentals.push(rental);
  if (save) save();
  res.status(201).json(rental);
});

// GET /api/rentals/my - customer өз өтінімдері
router.get('/my', (req, res) => {
  res.json(rentals.filter(r => r.userId === req.user.id));
});

// GET /api/rentals - admin барлық өтінімдер
router.get('/', authorize('admin'), (req, res) => {
  res.json(rentals.map(r => {
    const u = users.find(x => x.id === r.userId);
    return { ...r, userName: u ? u.name : '—', userEmail: u ? u.email : '—' };
  }));
});

// PATCH /api/rentals/:id/status - admin мақұлдайды/қабылдамайды
router.patch('/:id/status', authorize('admin'), (req, res) => {
  const { status } = req.body || {};
  if (!['approved', 'rejected'].includes(status)) {
    return res.status(400).json({ message: "status 'approved' немесе 'rejected' болуы тиіс" });
  }
  const r = rentals.find(x => Number(x.id) === Number(req.params.id));
  if (!r) return res.status(404).json({ message: 'Өтінім табылмады' });

  const car = cars.find(c => Number(c.id) === Number(r.carId));

  if (status === 'approved') {
    if (car && !car.available) {
      return res.status(400).json({ message: 'Бұл автокөлік басқа клиентке беріліп қойған' });
    }
    if (car) {
      car.available = false;
    }
    for (let i = 0; i < rentals.length; i++) {
      if (Number(rentals[i].id) !== Number(r.id) && Number(rentals[i].carId) === Number(r.carId) && rentals[i].status === 'pending') {
        rentals[i].status = 'rejected';
      }
    }
  }

  r.status = status;
  if (save) save();
  res.json(r);
});

module.exports = router;