const express = require('express');
const db = require('../db');
const { uid } = require('../lib/ids');
const { ApiError, requireFields } = require('../lib/validate');
const asyncHandler = require('../lib/asyncHandler');
const { mapClient } = require('./clients');
const { nextInvoiceId, mapInvoice } = require('./invoices');

const router = express.Router();

function mapAppointment(row) {
  return {
    id: row.id,
    date: row.date,
    time: row.time,
    duration: row.duration,
    clientId: row.client_id,
    staffId: row.staff_id,
    serviceId: row.service_id,
    roomId: row.room_id,
    status: row.status
  };
}

router.get('/', asyncHandler(async (req, res) => {
  const { date, status } = req.query;
  let sql = 'SELECT * FROM appointments';
  const clauses = [];
  const params = [];
  if (date) { clauses.push('date = ?'); params.push(date); }
  if (status && status !== 'all') { clauses.push('status = ?'); params.push(status); }
  if (clauses.length) sql += ' WHERE ' + clauses.join(' AND ');
  sql += ' ORDER BY date, time';
  const rows = db.prepare(sql).all(...params);
  res.json(rows.map(mapAppointment));
}));

router.post('/', asyncHandler(async (req, res) => {
  const { date, time, duration, clientId, staffId, serviceId, roomId } = req.body || {};
  requireFields(req.body || {}, ['date', 'time', 'clientId', 'staffId', 'serviceId', 'roomId']);
  const row = {
    id: uid('ap'),
    date, time,
    duration: Number(duration) || 60,
    clientId, staffId, serviceId, roomId,
    status: 'confirmed'
  };
  db.prepare(`INSERT INTO appointments (id, date, time, duration, client_id, staff_id, service_id, room_id, status)
    VALUES (@id, @date, @time, @duration, @clientId, @staffId, @serviceId, @roomId, @status)`).run(row);
  res.status(201).json(mapAppointment(row));
}));

router.patch('/:id', asyncHandler(async (req, res) => {
  const existing = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
  if (!existing) throw new ApiError(404, 'Appointment not found.');
  const status = (req.body && req.body.status) || existing.status;
  db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run(status, req.params.id);
  res.json(mapAppointment({ ...existing, status }));
}));

// Marking an appointment completed also raises an invoice and updates the
// client's visit stats — mirrors the frontend's original combined action.
router.post('/:id/complete', asyncHandler(async (req, res) => {
  const appt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(req.params.id);
  if (!appt) throw new ApiError(404, 'Appointment not found.');
  const svc = db.prepare('SELECT * FROM services WHERE id = ?').get(appt.service_id);
  if (!svc) throw new ApiError(400, 'The service on this appointment no longer exists.');

  const result = db.transaction(() => {
    db.prepare('UPDATE appointments SET status = ? WHERE id = ?').run('completed', appt.id);

    const invoice = {
      id: nextInvoiceId(),
      clientId: appt.client_id,
      date: appt.date,
      items: JSON.stringify([{ name: svc.name, qty: 1, price: svc.price }]),
      total: svc.price,
      status: 'pending'
    };
    db.prepare('INSERT INTO invoices (id, client_id, date, items, total, status) VALUES (@id, @clientId, @date, @items, @total, @status)').run(invoice);

    db.prepare(`UPDATE clients SET visits = visits + 1, total_spent = total_spent + ?, last_visit = ?, loyalty_points = loyalty_points + ? WHERE id = ?`)
      .run(svc.price, appt.date, Math.round(svc.price), appt.client_id);

    const client = db.prepare('SELECT * FROM clients WHERE id = ?').get(appt.client_id);
    const updatedAppt = db.prepare('SELECT * FROM appointments WHERE id = ?').get(appt.id);
    return { appointment: mapAppointment(updatedAppt), invoice: mapInvoice({ ...invoice, id: invoice.id }), client: client ? mapClient(client) : null };
  })();

  res.json(result);
}));

router.delete('/:id', asyncHandler(async (req, res) => {
  db.prepare('DELETE FROM appointments WHERE id = ?').run(req.params.id);
  res.json({ success: true });
}));

module.exports = { router, mapAppointment };
