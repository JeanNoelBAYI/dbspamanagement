const express = require('express');
const db = require('../db');
const { uid, todayISO } = require('../lib/ids');
const { ApiError, requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapCampaign(row) {
  return {
    id: row.id,
    name: row.name,
    channel: row.channel,
    audience: row.audience,
    status: row.status,
    sentDate: row.sent_date,
    openRate: row.open_rate,
    bookings: row.bookings
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM campaigns ORDER BY rowid').all();
  res.json(rows.map(mapCampaign));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { name, channel, audience } = req.body || {};
  requireFields(req.body || {}, ['name', 'channel', 'audience']);
  const row = { id: uid('cm'), name, channel, audience, status: 'draft', sentDate: null, openRate: null, bookings: 0 };
  db.prepare(`INSERT INTO campaigns (id, name, channel, audience, status, sent_date, open_rate, bookings)
    VALUES (@id, @name, @channel, @audience, @status, @sentDate, @openRate, @bookings)`).run(row);
  res.status(201).json(mapCampaign(row));
}));

router.patch('/:id/send', asyncHandler(async (req, res) => {
  const existing = db.prepare('SELECT * FROM campaigns WHERE id = ?').get(req.params.id);
  if (!existing) throw new ApiError(404, 'Campaign not found.');
  const openRate = Math.round(25 + Math.random() * 30);
  const bookings = Math.round(Math.random() * 15);
  const sentDate = todayISO();
  db.prepare("UPDATE campaigns SET status = 'sent', sent_date = ?, open_rate = ?, bookings = ? WHERE id = ?")
    .run(sentDate, openRate, bookings, req.params.id);
  res.json(mapCampaign({ ...existing, status: 'sent', sent_date: sentDate, open_rate: openRate, bookings }));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM campaigns WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapCampaign };
