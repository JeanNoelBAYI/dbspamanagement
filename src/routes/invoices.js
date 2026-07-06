const express = require('express');
const db = require('../db');
const { requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapInvoice(row) {
  return {
    id: row.id,
    clientId: row.client_id,
    date: row.date,
    items: typeof row.items === 'string' ? JSON.parse(row.items) : row.items,
    total: row.total,
    status: row.status
  };
}

// Invoice ids look like "INV-1001" — keep counting up from the highest
// existing suffix so ids stay readable and never collide.
function nextInvoiceId() {
  const rows = db.prepare("SELECT id FROM invoices WHERE id LIKE 'INV-%'").all();
  const maxNum = rows.reduce((max, r) => {
    const n = parseInt(r.id.slice(4), 10);
    return Number.isFinite(n) && n > max ? n : max;
  }, 1000);
  return 'INV-' + (maxNum + 1);
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM invoices ORDER BY date DESC, rowid DESC').all();
  res.json(rows.map(mapInvoice));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { clientId, date, items, total, status } = req.body || {};
  requireFields(req.body || {}, ['clientId', 'date', 'items', 'total']);
  const row = {
    id: nextInvoiceId(),
    clientId,
    date,
    items: JSON.stringify(items),
    total: Number(total),
    status: status || 'pending'
  };
  db.prepare('INSERT INTO invoices (id, client_id, date, items, total, status) VALUES (@id, @clientId, @date, @items, @total, @status)').run(row);
  res.status(201).json(mapInvoice(row));
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const existing = db.prepare('SELECT * FROM invoices WHERE id = ?').get(req.params.id);
  if (!existing) return res.status(404).json({ error: 'Invoice not found.' });
  const status = (req.body && req.body.status) || existing.status;
  db.prepare('UPDATE invoices SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json(mapInvoice({ ...existing, status }));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM invoices WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapInvoice, nextInvoiceId };
