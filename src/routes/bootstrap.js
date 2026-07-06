const express = require('express');
const db = require('../db');
const asyncHandler = require('../lib/asyncHandler');

const { mapRoom } = require('./rooms');
const { mapStaff } = require('./staff');
const { mapService } = require('./services');
const { mapClient } = require('./clients');
const { mapAppointment } = require('./appointments');
const { mapInvoice } = require('./invoices');
const { mapPlan } = require('./membershipPlans');
const { mapSub } = require('./memberSubs');
const { mapTemplate } = require('./packageTemplates');
const { mapClientPackage } = require('./clientPackages');
const { mapCampaign } = require('./campaigns');
const { mapReward } = require('./rewards');

const router = express.Router();

// One combined snapshot of every collection, shaped exactly like the
// frontend's old in-memory DB object — lets the client bootstrap in a
// single request instead of firing off twelve.
router.get('/', asyncHandler(async (req, res) => {
  res.json({
    rooms: db.prepare('SELECT * FROM rooms ORDER BY id').all().map(mapRoom),
    staff: db.prepare('SELECT * FROM staff ORDER BY rowid').all().map(mapStaff),
    services: db.prepare('SELECT * FROM services ORDER BY rowid').all().map(mapService),
    clients: db.prepare('SELECT * FROM clients ORDER BY rowid').all().map(mapClient),
    appointments: db.prepare('SELECT * FROM appointments ORDER BY date, time').all().map(mapAppointment),
    invoices: db.prepare('SELECT * FROM invoices ORDER BY date DESC, rowid DESC').all().map(mapInvoice),
    membershipPlans: db.prepare('SELECT * FROM membership_plans ORDER BY rowid').all().map(mapPlan),
    memberSubs: db.prepare('SELECT * FROM member_subs ORDER BY rowid').all().map(mapSub),
    packageTemplates: db.prepare('SELECT * FROM package_templates ORDER BY rowid').all().map(mapTemplate),
    clientPackages: db.prepare('SELECT * FROM client_packages ORDER BY rowid').all().map(mapClientPackage),
    campaigns: db.prepare('SELECT * FROM campaigns ORDER BY rowid').all().map(mapCampaign),
    rewards: db.prepare('SELECT * FROM rewards ORDER BY rowid').all().map(mapReward)
  });
}));

module.exports = router;
