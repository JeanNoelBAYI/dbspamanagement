const express = require('express');
const db = require('../db');
const { uid } = require('../lib/ids');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapReward(row) {
  return { id: row.id, name: row.name, pointsCost: row.points_cost, redeemed: row.redeemed };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM rewards ORDER BY rowid').all();
  res.json(rows.map(mapReward));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, pointsCost } = req.body || {};
  requireFields(req.body || {}, ['name', 'pointsCost']);
  const row = { id: uid('rw'), name, pointsCost: Number(pointsCost), redeemed: 0 };
  db.prepare('INSERT INTO rewards (id, name, points_cost, redeemed) VALUES (@id, @name, @pointsCost, @redeemed)').run(row);
  res.status(201).json(mapReward(row));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM rewards WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapReward };
