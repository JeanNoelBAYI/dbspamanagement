const express = require('express');
const db = require('../db');
const { uid } = require('../lib/ids');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapService(row) {
  return { id: row.id, name: row.name, category: row.category, duration: row.duration, price: row.price };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM services ORDER BY rowid').all();
  res.json(rows.map(mapService));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, category, duration, price } = req.body || {};
  requireFields(req.body || {}, ['name', 'category', 'duration', 'price']);
  const row = { id: uid('sv'), name, category, duration: Number(duration), price: Number(price) };
  db.prepare('INSERT INTO services (id, name, category, duration, price) VALUES (@id, @name, @category, @duration, @price)').run(row);
  res.status(201).json(mapService(row));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM services WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapService };
