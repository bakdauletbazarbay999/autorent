const express = require('express');
const { cars, counters } = require('../data');
const authenticate = require('../middleware/authenticate');
const authorize = require('../middleware/authorize');
const { upload, removeFile } = require('../upload');

const router = express.Router();
const parseBool = v => v === true || v === 'true';

function validateCar(b, partial = false) {
  const errors = [];
  const need = ['brand', 'model', 'year', 'pricePerDay'];
  if (!partial) need.forEach(f => { if (b[f] === undefined || b[f] === '') errors.push(`${f} міндетті`); });
  if (b.year !== undefined && !(Number(b.year) >= 1990 && Number(b.year) <= 2100)) errors.push('year қате');
  if (b.pricePerDay !== undefined && !(Number(b.pricePerDay) > 0)) errors.push('pricePerDay оң сан болуы тиіс');
  return errors;
}

// GET /api/cars - барлығына (каталог)
router.get('/', (req, res) => res.json(cars));

// GET /api/cars/:id - барлығына
router.get('/:id', (req, res) => {
  const car = cars.find(c => c.id === Number(req.params.id));
  if (!car) return res.status(404).json({ message: 'Автокөлік табылмады' });
  res.json(car);
});

// POST /api/cars - тек admin (фото міндетті емес, өріс аты: image)
router.post('/', authenticate, authorize('admin'), upload.single('image'), (req, res) => {
  const b = req.body || {};
  const errors = validateCar(b);
  if (errors.length) {
    if (req.file) removeFile('/uploads/' + req.file.filename);
    return res.status(400).json({ message: errors.join(', ') });
  }
  const car = {
    id: counters.car++,
    brand: String(b.brand).trim(),
    model: String(b.model).trim(),
    year: Number(b.year),
    pricePerDay: Number(b.pricePerDay),
    seats: Number(b.seats) || 5,
    transmission: b.transmission || 'Автомат',
    available: b.available === undefined ? true : parseBool(b.available),
    image: req.file ? '/uploads/' + req.file.filename : null
  };
  cars.push(car);
  res.status(201).json(car);
});

// PUT /api/cars/:id - тек admin
router.put('/:id', authenticate, authorize('admin'), upload.single('image'), (req, res) => {
  const newImg = req.file ? '/uploads/' + req.file.filename : null;
  const car = cars.find(c => c.id === Number(req.params.id));
  if (!car) {
    removeFile(newImg);
    return res.status(404).json({ message: 'Автокөлік табылмады' });
  }
  const b = req.body || {};
  const errors = validateCar(b, true);
  if (errors.length) {
    removeFile(newImg);
    return res.status(400).json({ message: errors.join(', ') });
  }
  ['brand', 'model', 'transmission'].forEach(f => { if (b[f] !== undefined) car[f] = String(b[f]).trim(); });
  ['year', 'pricePerDay', 'seats'].forEach(f => { if (b[f] !== undefined) car[f] = Number(b[f]); });
  if (b.available !== undefined) car.available = parseBool(b.available);
  if (newImg) { removeFile(car.image); car.image = newImg; }
  res.json(car);
});

// DELETE /api/cars/:id - тек admin
router.delete('/:id', authenticate, authorize('admin'), (req, res) => {
  const i = cars.findIndex(c => c.id === Number(req.params.id));
  if (i === -1) return res.status(404).json({ message: 'Автокөлік табылмады' });
  removeFile(cars[i].image);
  cars.splice(i, 1);
  res.status(200).json({ message: 'Автокөлік өшірілді' });
});

module.exports = router;