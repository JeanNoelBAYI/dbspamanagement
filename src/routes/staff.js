const express = require('express');
const db = require('../db');
const { uid } = require('../lib/ids');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapStaff(row) {
  return {
    id: row.id,
    name: row.name,
    role: row.role,
    specialties: JSON.parse(row.specialties || '[]'),
    rating: row.rating
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM staff ORDER BY rowid').all();
  res.json(rows.map(mapStaff));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, role, specialties } = req.body || {};
  requireFields(req.body || {}, ['name', 'role']);
  const specialtiesArr = Array.isArray(specialties)
    ? specialties
    : String(specialties || '').split(',').map(s => s.trim()).filter(Boolean);
  const row = {
    id: uid('st'),
    name,
    role,
    specialties: JSON.stringify(specialtiesArr),
    rating: 4.5
  };
  db.prepare('INSERT INTO staff (id, name, role, specialties, rating) VALUES (@id, @name, @role, @specialties, @rating)').run(row);
  res.status(201).json(mapStaff(row));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM staff WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapStaff };
