const express = require('express');
const db = require('../db');
const asyncHandler = require('../lib/asyncHandler');

const router = express.Router();

function mapRoom(row) {
  return { id: row.id, name: row.name };
}

router.get('/', asyncHandler(async (req, res) => {
  const rows = db.prepare('SELECT * FROM rooms ORDER BY id').all();
  res.json(rows.map(mapRoom));
}));

module.exports = { router, mapRoom };
