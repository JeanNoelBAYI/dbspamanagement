const express = require('express');
const db = require('../db');
const { uid } = require('../lib/ids');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapPlan(row) {
  return { id: row.id, name: row.name, price: row.price, cycle: row.cycle, benefits: JSON.parse(row.benefits || '[]') };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM membership_plans ORDER BY rowid').all();
  res.json(rows.map(mapPlan));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, price, cycle, benefits } = req.body || {};
  requireFields(req.body || {}, ['name', 'price', 'cycle']);
  const benefitsArr = Array.isArray(benefits) ? benefits : String(benefits || '').split(',').map(s => s.trim()).filter(Boolean);
  const row = { id: uid('mp'), name, price: Number(price), cycle, benefits: JSON.stringify(benefitsArr) };
  db.prepare('INSERT INTO membership_plans (id, name, price, cycle, benefits) VALUES (@id, @name, @price, @cycle, @benefits)').run(row);
  res.status(201).json(mapPlan(row));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM membership_plans WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapPlan };
