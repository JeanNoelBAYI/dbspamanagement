const express = require('express');
const db = require('../db');
const { uid, todayISO } = require('../lib/ids');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapClient(row) {
  return {
    id: row.id,
    name: row.name,
    email: row.email,
    phone: row.phone,
    segment: row.segment,
    joinDate: row.join_date,
    visits: row.visits,
    totalSpent: row.total_spent,
    lastVisit: row.last_visit,
    notes: row.notes,
    loyaltyPoints: row.loyalty_points
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM clients ORDER BY rowid').all();
  res.json(rows.map(mapClient));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, email, phone, segment, notes } = req.body || {};
  requireFields(req.body || {}, ['name', 'email', 'phone', 'segment']);
  const row = {
    id: uid('cl'),
    name,
    email,
    phone,
    segment,
    joinDate: todayISO(),
    visits: 0,
    totalSpent: 0,
    lastVisit: null,
    notes: notes || '',
    loyaltyPoints: 0
  };
  db.prepare(`INSERT INTO clients (id, name, email, phone, segment, join_date, visits, total_spent, last_visit, notes, loyalty_points)
    VALUES (@id, @name, @email, @phone, @segment, @joinDate, @visits, @totalSpent, @lastVisit, @notes, @loyaltyPoints)`).run(row);
  res.status(201).json(mapClient(row));
}));

router.post('/:id/add-points', asyncHandler(async (req, res) => {
  const points = Number(req.body && req.body.points) || 50;
  db.prepare('UPDATE clients SET loyalty_points = loyalty_points + ? WHERE id = ?').run(points, req.params.id);
  const row = db.prepare('SELECT * FROM clients WHERE id = ?').get(req.params.id);
  res.json(mapClient(row));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM clients WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapClient };
