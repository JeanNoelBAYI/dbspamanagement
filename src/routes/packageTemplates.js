const express = require('express');
const db = require('../db');
const { uid } = require('../lib/ids');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapTemplate(row) {
  return { id: row.id, name: row.name, sessions: row.sessions, price: row.price, validityDays: row.validity_days };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM package_templates ORDER BY rowid').all();
  res.json(rows.map(mapTemplate));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, sessions, price, validityDays } = req.body || {};
  requireFields(req.body || {}, ['name', 'sessions', 'price', 'validityDays']);
  const row = { id: uid('pk'), name, sessions: Number(sessions), price: Number(price), validityDays: Number(validityDays) };
  db.prepare('INSERT INTO package_templates (id, name, sessions, price, validity_days) VALUES (@id, @name, @sessions, @price, @validityDays)').run(row);
  res.status(201).json(mapTemplate(row));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM package_templates WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapTemplate };
