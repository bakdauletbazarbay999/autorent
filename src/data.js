// Тұрақты деректер қоймасы (JSON файлға сенімді сақталады).
const bcrypt = require('bcrypt');
const fs = require('fs');
const path = require('path');

const DB_FILE = path.join(__dirname, 'database.json');

const defaultData = {
  users: [
    {
      id: 1,
      name: 'Әкімші',
      email: 'admin@autorent.kz',
      password: bcrypt.hashSync(process.env.ADMIN_PASSWORD || 'Admin123!', 10),
      role: 'admin'
    }
  ],
  cars: [
    { id: 1, brand: 'Toyota', model: 'Camry', year: 2022, pricePerDay: 25000, seats: 5, transmission: 'Автомат', available: true },
    { id: 2, brand: 'Hyundai', model: 'Elantra', year: 2021, pricePerDay: 18000, seats: 5, transmission: 'Автомат', available: true },
    { id: 3, brand: 'Kia', model: 'Rio', year: 2020, pricePerDay: 12000, seats: 5, transmission: 'Механика', available: true },
    { id: 4, brand: 'BMW', model: 'X5', year: 2023, pricePerDay: 60000, seats: 5, transmission: 'Автомат', available: true },
    { id: 5, brand: 'Chevrolet', model: 'Cobalt', year: 2019, pricePerDay: 10000, seats: 5, transmission: 'Механика', available: false }
  ],
  rentals: [],
  counters: { user: 2, car: 6, rental: 1 }
};

let state;
if (fs.existsSync(DB_FILE)) {
  try {
    state = JSON.parse(fs.readFileSync(DB_FILE, 'utf8'));
  } catch (e) {
    state = defaultData;
  }
} else {
  state = defaultData;
  fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf8');
}

function save() {
  try {
    fs.writeFileSync(DB_FILE, JSON.stringify(state, null, 2), 'utf8');
  } catch (err) {
    console.error('Деректерді сақтау қатесі:', err);
  }
}

function makePersistent(target) {
  if (target === null || typeof target !== 'object') return target;
  return new Proxy(target, {
    get(obj, prop) {
      const val = obj[prop];
      if (typeof val === 'function' && Array.isArray(obj)) {
        return function (...args) {
          const result = Array.prototype[prop].apply(obj, args);
          save();
          return result;
        };
      }
      return typeof val === 'object' && val !== null ? makePersistent(val) : val;
    },
    set(obj, prop, value) {
      obj[prop] = value;
      save();
      return true;
    },
    deleteProperty(obj, prop) {
      delete obj[prop];
      save();
      return true;
    }
  });
}

const users = makePersistent(state.users);
const cars = makePersistent(state.cars);
const rentals = makePersistent(state.rentals);
const counters = makePersistent(state.counters);

module.exports = { users, cars, rentals, counters, save };