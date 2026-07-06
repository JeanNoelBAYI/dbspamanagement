const express = require('express');
const cors = require('cors');
const morgan = require('morgan');

const { requireAuth } = require('./middleware/auth');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');

const authRoutes = require('./routes/auth');
const { router: roomsRoutes } = require('./routes/rooms');
const { router: staffRoutes } = require('./routes/staff');
const { router: servicesRoutes } = require('./routes/services');
const { router: clientsRoutes } = require('./routes/clients');
const { router: appointmentsRoutes } = require('./routes/appointments');
const { router: invoicesRoutes } = require('./routes/invoices');
const { router: membershipPlansRoutes } = require('./routes/membershipPlans');
const { router: memberSubsRoutes } = require('./routes/memberSubs');
const { router: packageTemplatesRoutes } = require('./routes/packageTemplates');
const { router: clientPackagesRoutes } = require('./routes/clientPackages');
const { router: campaignsRoutes } = require('./routes/campaigns');
const { router: rewardsRoutes } = require('./routes/rewards');
const bootstrapRoutes = require('./routes/bootstrap');

const app = express();

const corsOrigin = process.env.CORS_ORIGIN || '*';
app.use(cors({ origin: corsOrigin === '*' ? true : corsOrigin.split(',') }));
app.use(express.json());
if (process.env.NODE_ENV !== 'test') app.use(morgan('dev'));

app.get('/health', (req, res) => res.json({ ok: true, service: 'solene-backend' }));

app.use('/api/auth', authRoutes);

// Everything below requires a valid session — this is a single shared
// spa workspace, not a per-user multi-tenant store.
app.use('/api/bootstrap', requireAuth, bootstrapRoutes);
app.use('/api/rooms', requireAuth, roomsRoutes);
app.use('/api/staff', requireAuth, staffRoutes);
app.use('/api/services', requireAuth, servicesRoutes);
app.use('/api/clients', requireAuth, clientsRoutes);
app.use('/api/appointments', requireAuth, appointmentsRoutes);
app.use('/api/invoices', requireAuth, invoicesRoutes);
app.use('/api/membership-plans', requireAuth, membershipPlansRoutes);
app.use('/api/member-subs', requireAuth, memberSubsRoutes);
app.use('/api/package-templates', requireAuth, packageTemplatesRoutes);
app.use('/api/client-packages', requireAuth, clientPackagesRoutes);
app.use('/api/campaigns', requireAuth, campaignsRoutes);
app.use('/api/rewards', requireAuth, rewardsRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

module.exports = app;
