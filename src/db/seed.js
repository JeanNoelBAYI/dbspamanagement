const db = require('./index');
const { uid, todayISO, addDaysISO, addMonthsISO } = require('../lib/ids');

function randInt(min, max) { return Math.floor(Math.random() * (max - min + 1)) + min; }
function pick(arr) { return arr[Math.floor(Math.random() * arr.length)]; }

function seedIfEmpty() {
  const { count } = db.prepare('SELECT COUNT(*) AS count FROM rooms').get();
  if (count > 0) return; // already seeded

  const seedAll = db.transaction(() => {
    const TODAY = todayISO();

    // ---------- rooms (fixed ids: the frontend colour-codes these) ----------
    const rooms = [
      { id: 'room-1', name: 'Room 1 · Serenity' },
      { id: 'room-2', name: 'Room 2 · Bamboo' },
      { id: 'room-3', name: 'Room 3 · Lotus' },
      { id: 'room-4', name: 'Room 4 · Amber Suite' }
    ];
    const insertRoom = db.prepare('INSERT INTO rooms (id, name) VALUES (@id, @name)');
    rooms.forEach(r => insertRoom.run(r));

    // ---------- staff ----------
    const staff = [
      { id: 'st-1', name: 'Ama Boateng', role: 'Senior Massage Therapist', specialties: ['Deep Tissue', 'Hot Stone', 'Prenatal'], rating: 4.9 },
      { id: 'st-2', name: 'Kofi Mensah', role: 'Skincare Specialist', specialties: ['Facials', 'Chemical Peels'], rating: 4.7 },
      { id: 'st-3', name: 'Lina Duarte', role: 'Wellness Therapist', specialties: ['Aromatherapy', 'Reflexology'], rating: 4.8 },
      { id: 'st-4', name: 'Priya Nair', role: 'Nail & Body Specialist', specialties: ['Manicure', 'Body Wraps'], rating: 4.6 },
      { id: 'st-5', name: 'Marco Ferri', role: 'Massage Therapist', specialties: ['Sports Massage', 'Deep Tissue'], rating: 4.8 }
    ];
    const insertStaff = db.prepare('INSERT INTO staff (id, name, role, specialties, rating) VALUES (@id, @name, @role, @specialties, @rating)');
    staff.forEach(s => insertStaff.run({ ...s, specialties: JSON.stringify(s.specialties) }));

    // ---------- services ----------
    const services = [
      { id: 'sv-1', name: 'Swedish Massage', category: 'Massage', duration: 60, price: 85 },
      { id: 'sv-2', name: 'Deep Tissue Massage', category: 'Massage', duration: 75, price: 105 },
      { id: 'sv-3', name: 'Hot Stone Therapy', category: 'Massage', duration: 90, price: 130 },
      { id: 'sv-4', name: 'Signature Facial', category: 'Skincare', duration: 60, price: 95 },
      { id: 'sv-5', name: 'Anti-Aging Facial', category: 'Skincare', duration: 75, price: 140 },
      { id: 'sv-6', name: 'Body Wrap Ritual', category: 'Body', duration: 60, price: 110 },
      { id: 'sv-7', name: 'Aromatherapy Session', category: 'Wellness', duration: 45, price: 70 },
      { id: 'sv-8', name: 'Reflexology', category: 'Wellness', duration: 45, price: 65 },
      { id: 'sv-9', name: 'Classic Manicure', category: 'Nails', duration: 40, price: 45 },
      { id: 'sv-10', name: 'Couples Massage', category: 'Massage', duration: 90, price: 220 }
    ];
    const insertService = db.prepare('INSERT INTO services (id, name, category, duration, price) VALUES (@id, @name, @category, @duration, @price)');
    services.forEach(s => insertService.run(s));

    // ---------- clients ----------
    const CLIENT_NAMES = [
      'Adjoa Owusu', 'Nana Yaw Asare', 'Fatima Sillah', 'Kwabena Osei', 'Elise Dubois',
      'Michael Chen', 'Sofia Rossi', 'David Mensah', 'Grace Appiah', 'Thomas Weber',
      'Isabelle Laurent', 'Kojo Antwi', 'Aisha Bello', 'Julien Petit', 'Linda Owusu-Ansah',
      'Robert Klein', 'Efua Sarpong', 'Daniel Boateng', 'Charlotte Braun', 'Kwame Nkrumah Jr.'
    ];
    const SEGMENTS = ['Regular', 'VIP', 'New', 'Member'];
    const insertClient = db.prepare(`INSERT INTO clients
      (id, name, email, phone, segment, join_date, visits, total_spent, last_visit, notes, loyalty_points)
      VALUES (@id, @name, @email, @phone, @segment, @joinDate, @visits, @totalSpent, @lastVisit, @notes, @loyaltyPoints)`);
    const clients = CLIENT_NAMES.map((name, i) => {
      const visits = randInt(1, 22);
      const spent = visits * (60 + Math.random() * 80);
      return {
        id: 'cl-' + (i + 1),
        name,
        email: name.toLowerCase().replace(/[^a-z ]/g, '').replace(/ /g, '.') + '@mail.com',
        phone: '+352 6' + (10000000 + Math.floor(Math.random() * 89999999)),
        segment: pick(SEGMENTS),
        joinDate: addDaysISO(TODAY, -randInt(10, 410)),
        visits,
        totalSpent: Math.round(spent),
        lastVisit: addDaysISO(TODAY, -randInt(0, 40)),
        notes: '',
        loyaltyPoints: randInt(20, 920)
      };
    });
    clients.forEach(c => insertClient.run(c));

    // ---------- appointments ----------
    const STATUS_POOL_PAST = ['completed', 'completed', 'completed', 'cancelled', 'no-show'];
    const STATUS_POOL_FUTURE = ['confirmed', 'confirmed', 'confirmed', 'pending'];
    const insertAppt = db.prepare(`INSERT INTO appointments
      (id, date, time, duration, client_id, staff_id, service_id, room_id, status)
      VALUES (@id, @date, @time, @duration, @clientId, @staffId, @serviceId, @roomId, @status)`);
    const appointments = [];
    const hours = [9, 10, 11, 12, 13, 14, 15, 16, 17, 18];
    for (let dayOffset = -6; dayOffset <= 6; dayOffset++) {
      const date = addDaysISO(TODAY, dayOffset);
      const count = randInt(5, 10);
      const usedSlots = {};
      for (let i = 0; i < count; i++) {
        const room = pick(rooms);
        const hour = pick(hours);
        const key = room.id + '-' + hour;
        if (usedSlots[key]) continue;
        usedSlots[key] = true;
        const svc = pick(services);
        const st = pick(staff);
        const client = pick(clients);
        let status;
        if (dayOffset < 0) status = pick(STATUS_POOL_PAST);
        else if (dayOffset === 0) status = Math.random() < 0.5 ? 'confirmed' : (Math.random() < 0.5 ? 'completed' : 'pending');
        else status = pick(STATUS_POOL_FUTURE);
        appointments.push({
          id: uid('ap'),
          date,
          time: String(hour).padStart(2, '0') + ':00',
          duration: svc.duration,
          clientId: client.id,
          staffId: st.id,
          serviceId: svc.id,
          roomId: room.id,
          status
        });
      }
    }
    appointments.forEach(a => insertAppt.run(a));

    // ---------- invoices (for completed appointments) ----------
    const insertInvoice = db.prepare(`INSERT INTO invoices (id, client_id, date, items, total, status)
      VALUES (@id, @clientId, @date, @items, @total, @status)`);
    let invoiceSeq = 1000;
    appointments.filter(a => a.status === 'completed').forEach(a => {
      const svc = services.find(s => s.id === a.serviceId);
      const isPaid = Math.random() < 0.78;
      const isOverdue = !isPaid && Math.random() < 0.4;
      invoiceSeq++;
      insertInvoice.run({
        id: 'INV-' + invoiceSeq,
        clientId: a.clientId,
        date: a.date,
        items: JSON.stringify([{ name: svc.name, qty: 1, price: svc.price }]),
        total: svc.price,
        status: isPaid ? 'paid' : (isOverdue ? 'overdue' : 'pending')
      });
    });

    // ---------- membership plans + subs ----------
    const membershipPlans = [
      { id: 'mp-1', name: 'Essential Wellness', price: 59, cycle: 'Monthly', benefits: ['1 treatment/mo', '10% retail discount'] },
      { id: 'mp-2', name: 'Signature Renewal', price: 129, cycle: 'Monthly', benefits: ['2 treatments/mo', '15% discount', 'Priority booking'] },
      { id: 'mp-3', name: 'Elite Retreat', price: 229, cycle: 'Monthly', benefits: ['Unlimited off-peak', '20% discount', 'Free guest pass'] }
    ];
    const insertPlan = db.prepare('INSERT INTO membership_plans (id, name, price, cycle, benefits) VALUES (@id, @name, @price, @cycle, @benefits)');
    membershipPlans.forEach(p => insertPlan.run({ ...p, benefits: JSON.stringify(p.benefits) }));

    const insertSub = db.prepare(`INSERT INTO member_subs (id, client_id, plan_id, start_date, renewal_date, status)
      VALUES (@id, @clientId, @planId, @startDate, @renewalDate, @status)`);
    clients.filter(c => c.segment === 'Member').forEach((c, i) => {
      const plan = membershipPlans[i % membershipPlans.length];
      insertSub.run({
        id: uid('ms'),
        clientId: c.id,
        planId: plan.id,
        startDate: addDaysISO(TODAY, -randInt(30, 330)),
        renewalDate: addMonthsISO(TODAY, randInt(0, 1)),
        status: Math.random() < 0.85 ? 'active' : 'at-risk'
      });
    });

    // ---------- package templates + client packages ----------
    const packageTemplates = [
      { id: 'pk-1', name: '5-Session Massage Pack', sessions: 5, price: 380, validityDays: 120 },
      { id: 'pk-2', name: '10-Session Facial Pack', sessions: 10, price: 850, validityDays: 180 },
      { id: 'pk-3', name: 'Wellness Starter (3)', sessions: 3, price: 210, validityDays: 90 }
    ];
    const insertTpl = db.prepare('INSERT INTO package_templates (id, name, sessions, price, validity_days) VALUES (@id, @name, @sessions, @price, @validityDays)');
    packageTemplates.forEach(t => insertTpl.run(t));

    const insertClientPkg = db.prepare(`INSERT INTO client_packages
      (id, client_id, template_id, remaining, total, purchase_date, expiry_date)
      VALUES (@id, @clientId, @templateId, @remaining, @total, @purchaseDate, @expiryDate)`);
    clients.slice(0, 10).forEach((c, i) => {
      const tpl = packageTemplates[i % packageTemplates.length];
      const purchase = addDaysISO(TODAY, -randInt(5, 65));
      const used = randInt(0, tpl.sessions);
      insertClientPkg.run({
        id: uid('cp'),
        clientId: c.id,
        templateId: tpl.id,
        remaining: Math.max(0, tpl.sessions - used),
        total: tpl.sessions,
        purchaseDate: purchase,
        expiryDate: addDaysISO(purchase, tpl.validityDays)
      });
    });

    // ---------- campaigns ----------
    const insertCampaign = db.prepare(`INSERT INTO campaigns (id, name, channel, audience, status, sent_date, open_rate, bookings)
      VALUES (@id, @name, @channel, @audience, @status, @sentDate, @openRate, @bookings)`);
    [
      { id: uid('cm'), name: 'Spring Renewal Promo', channel: 'Email', audience: 'All clients', status: 'sent', sentDate: addDaysISO(TODAY, -12), openRate: 42, bookings: 18 },
      { id: uid('cm'), name: 'We Miss You — 20% Off', channel: 'Email', audience: 'Inactive 60+ days', status: 'sent', sentDate: addDaysISO(TODAY, -5), openRate: 37, bookings: 9 },
      { id: uid('cm'), name: 'Membership Upgrade Offer', channel: 'SMS', audience: 'Essential members', status: 'scheduled', sentDate: addDaysISO(TODAY, 3), openRate: null, bookings: 0 },
      { id: uid('cm'), name: 'Referral Friday', channel: 'Email', audience: 'VIP clients', status: 'draft', sentDate: null, openRate: null, bookings: 0 }
    ].forEach(c => insertCampaign.run(c));

    // ---------- rewards ----------
    const insertReward = db.prepare('INSERT INTO rewards (id, name, points_cost, redeemed) VALUES (@id, @name, @pointsCost, @redeemed)');
    [
      { id: uid('rw'), name: 'Free 30-min Add-on', pointsCost: 150, redeemed: 23 },
      { id: uid('rw'), name: 'Complimentary Facial', pointsCost: 600, redeemed: 8 },
      { id: uid('rw'), name: '10% Off Next Visit', pointsCost: 100, redeemed: 41 },
      { id: uid('rw'), name: 'Retail Product Gift', pointsCost: 300, redeemed: 15 }
    ].forEach(r => insertReward.run(r));
  });

  seedAll();
  console.log('Database seeded with demo data.');
}

module.exports = { seedIfEmpty };
