const express = require('express');
const db = require('../db');
const { uid, todayISO, addDaysISO } = require('../lib/ids');
const { ApiError, requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');
const { nextInvoiceId, mapInvoice } = require('./invoices');

const router = express.Router();

function mapClientPackage(row) {
  return {
    id: row.id,
    clientId: row.client_id,
    templateId: row.template_id,
    remaining: row.remaining,
    total: row.total,
    purchaseDate: row.purchase_date,
    expiryDate: row.expiry_date
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM client_packages ORDER BY rowid').all();
  res.json(rows.map(mapClientPackage));
}));

// Selling a package also raises a paid invoice for it — mirrors the
// frontend's original combined action.
router.post('/', asyncHandler(async (req, res) => {
  const { clientId, templateId } = req.body || {};
  requireFields(req.body || {}, ['clientId', 'templateId']);
  const tpl = db.prepare('SELECT * FROM package_templates WHERE id = ?').get(templateId);
  if (!tpl) throw new ApiError(400, 'That package template no longer exists.');

  const today = todayISO();
  const clientPackage = {
    id: uid('cp'),
    clientId,
    templateId,
    remaining: tpl.sessions,
    total: tpl.sessions,
    purchaseDate: today,
    expiryDate: addDaysISO(today, tpl.validity_days)
  };

  const result = db.transaction(() => {
    db.prepare(`INSERT INTO client_packages (id, client_id, template_id, remaining, total, purchase_date, expiry_date)
      VALUES (@id, @clientId, @templateId, @remaining, @total, @purchaseDate, @expiryDate)`).run(clientPackage);

    const invoice = {
      id: nextInvoiceId(),
      clientId,
      date: today,
      items: JSON.stringify([{ name: tpl.name, qty: 1, price: tpl.price }]),
      total: tpl.price,
      status: 'paid'
    };
    db.prepare('INSERT INTO invoices (id, client_id, date, items, total, status) VALUES (@id, @clientId, @date, @items, @total, @status)').run(invoice);

    return { clientPackage: mapClientPackage(clientPackage), invoice: mapInvoice(invoice) };
  })();

  res.status(201).json(result);
}));

router.patch('/:id/use-session', asyncHandler(async (req, res) => {
  const existing = db.prepare('SELECT * FROM client_packages WHERE id = ?').get(req.params.id);
  if (!existing) throw new ApiError(404, 'Client package not found.');
  if (existing.remaining > 0) {
    db.prepare('UPDATE client_packages SET remaining = remaining - 1 WHERE id = ?').run(req.params.id);
  }
  const updated = db.prepare('SELECT * FROM client_packages WHERE id = ?').get(req.params.id);
  res.json(mapClientPackage(updated));
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM client_packages WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapClientPackage };
