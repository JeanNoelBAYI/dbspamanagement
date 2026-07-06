const express = require('express');
const db = require('../db');
const { uid, todayISO, addMonthsISO } = require('../lib/ids');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');
const { mapClient } = require('./clients');

const router = express.Router();

function mapSub(row) {
  return {
    id: row.id,
    clientId: row.client_id,
    planId: row.plan_id,
    startDate: row.start_date,
    renewalDate: row.renewal_date,
    status: row.status
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM member_subs ORDER BY rowid').all();
  res.json(rows.map(mapSub));
}));

// Enrolling a member also flips the client's segment to "Member" —
// mirrors the frontend's original combined action.
router.post('/', asyncHandler(async (req, res) => {
  const { clientId, planId } = req.body || {};
  requireFields(req.body || {}, ['clientId', 'planId']);
  const today = todayISO();
  const row = {
    id: uid('ms'),
    clientId,
    planId,
    startDate: today,
    renewalDate: addMonthsISO(today, 1),
    status: 'active'
  };

  const result = db.transaction(() => {
    db.prepare(`INSERT INTO member_subs (id, client_id, plan_id, start_date, renewal_date, status)
      VALUES (@id, @clientId, @planId, @startDate, @renewalDate, @status)`).run(row);
    db.prepare("UPDATE clients SET segment = 'Member' WHERE id = ?").run(clientId);
    const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(clientId);
    return { sub: mapSub(row), client: client ? mapClient(client) : null };
  })();

  res.status(201).json(result);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM member_subs WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapSub };
