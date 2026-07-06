const express = require('express');
const crypto = require('crypto');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

const db = require('../db');
const { uid } = require('../lib/ids');
const { ApiError, requireFields, isEmail } = require('../lib/validate');
const { requireAuth } = require('../middleware/auth');
const asyncHandler = require('../lib/asyncHandler');
const { sendMail } = require('../lib/mailer');
const { verifyGoogleIdToken } = require('../lib/socialAuth');

const router = express.Router();

const RESET_TOKEN_TTL_MINUTES = 30;
const VERIFY_TOKEN_TTL_MINUTES = 60;

function signToken(user) {
  return jwt.sign(
    { sub: user.id, name: user.name, email: user.email },
    process.env.JWT_SECRET,
    { expiresIn: process.env.JWT_EXPIRES_IN || '7d' }
  );
}

function publicUser(row) {
  return { id: row.id, name: row.name, email: row.email, emailVerified: !!row.email_verified };
}

function frontendUrl(params) {
  const base = process.env.FRONTEND_URL || 'http://127.0.0.1:5500/index.html';
  const query = new URLSearchParams(params).toString();
  return `${base}${base.includes('?') ? '&' : '?'}${query}`;
}

async function sendConfirmationEmail(user) {
  const token = crypto.randomBytes(32).toString('hex');
  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const expiresAt = new Date(Date.now() + VERIFY_TOKEN_TTL_MINUTES * 60000).toISOString();
  db.prepare('INSERT INTO email_verifications (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
    .run(uid('evf'), user.id, tokenHash, expiresAt);

  const confirmUrl = frontendUrl({ confirmToken: token });
  await sendMail({
    to: user.email,
    subject: 'Confirm your Solene account',
    text: `Hi ${user.name},\n\nThanks for creating a Solene account. Please confirm it by visiting the link below:\n${confirmUrl}\n\nThis link expires in ${VERIFY_TOKEN_TTL_MINUTES} minutes. If you didn't create this account, you can ignore this email.`,
    html: `<p>Hi ${user.name},</p><p>Thanks for creating a Solene account. Please confirm it by clicking the link below:</p><p><a href="${confirmUrl}">Confirm my account</a></p><p>This link expires in ${VERIFY_TOKEN_TTL_MINUTES} minutes.</p><p>If you didn't create this account, you can ignore this email.</p>`
  });
}

router.post('/signup', asyncHandler(async (req, res) => {
  const { name, email, password } = req.body || {};
  requireFields(req.body || {}, ['name', 'email', 'password']);
  if (!isEmail(email)) throw new ApiError(400, 'Enter a valid email address.');
  if (String(password).length < 6) throw new ApiError(400, 'Choose a password with at least 6 characters.');

  const existing = db.prepare('SELECT id FROM users WHERE email = ?').get(email.toLowerCase());
  if (existing) throw new ApiError(409, 'An account with that email already exists.');

  const user = {
    id: uid('usr'),
    name: name.trim(),
    email: email.toLowerCase().trim(),
    passwordHash: bcrypt.hashSync(password, 10)
  };
  db.prepare('INSERT INTO users (id, name, email, password_hash) VALUES (@id, @name, @email, @passwordHash)').run(user);

  await sendConfirmationEmail(user);

  const token = signToken(user);
  res.status(201).json({ token, user: publicUser({ ...user, email_verified: 0 }) });
}));

router.post('/verify-email', asyncHandler(async (req, res) => {
  const { token } = req.body || {};
  requireFields(req.body || {}, ['token']);

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const verification = db.prepare('SELECT * FROM email_verifications WHERE token_hash = ?').get(tokenHash);
  if (!verification || verification.used_at || new Date(verification.expires_at) < new Date()) {
    throw new ApiError(400, 'This confirmation link is invalid or has expired.');
  }

  db.prepare('UPDATE users SET email_verified = 1 WHERE id = ?').run(verification.user_id);
  db.prepare("UPDATE email_verifications SET used_at = datetime('now') WHERE id = ?").run(verification.id);

  res.json({ message: 'Your account is confirmed. Thanks!' });
}));

router.post('/resend-verification', requireAuth, asyncHandler(async (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!row) throw new ApiError(404, 'User not found.');
  if (row.email_verified) {
    return res.json({ message: 'Your account is already confirmed.' });
  }

  await sendConfirmationEmail(row);
  res.json({ message: 'Confirmation email sent.' });
}));

router.post('/google', asyncHandler(async (req, res) => {
  const { idToken } = req.body || {};
  requireFields(req.body || {}, ['idToken']);

  const profile = await verifyGoogleIdToken(idToken);
  const email = profile.email.toLowerCase().trim();

  let row = db.prepare('SELECT * FROM users WHERE provider = ? AND provider_id = ?').get('google', profile.providerId);
  if (!row) {
    row = db.prepare('SELECT * FROM users WHERE email = ?').get(email);
    if (row) {
      // An account with this email already exists locally — link the Google identity to it.
      db.prepare('UPDATE users SET provider = ?, provider_id = ?, email_verified = email_verified OR ? WHERE id = ?')
        .run('google', profile.providerId, profile.emailVerified ? 1 : 0, row.id);
      row = db.prepare('SELECT * FROM users WHERE id = ?').get(row.id);
    } else {
      const user = {
        id: uid('usr'),
        name: profile.name,
        email,
        // Social accounts have no password of their own; store an unusable random hash
        // so the NOT NULL column is satisfied but the password can never match.
        passwordHash: bcrypt.hashSync(crypto.randomBytes(32).toString('hex'), 10),
        provider: 'google',
        providerId: profile.providerId,
        emailVerified: profile.emailVerified ? 1 : 0
      };
      db.prepare(`INSERT INTO users (id, name, email, password_hash, provider, provider_id, email_verified)
        VALUES (@id, @name, @email, @passwordHash, @provider, @providerId, @emailVerified)`).run(user);
      row = db.prepare('SELECT * FROM users WHERE id = ?').get(user.id);
    }
  }

  const token = signToken(row);
  res.json({ token, user: publicUser(row) });
}));

router.post('/login', asyncHandler(async (req, res) => {
  const { email, password } = req.body || {};
  requireFields(req.body || {}, ['email', 'password']);

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase().trim());
  if (!row || !bcrypt.compareSync(password, row.password_hash)) {
    throw new ApiError(401, 'Invalid email or password.');
  }

  const token = signToken({ id: row.id, name: row.name, email: row.email });
  res.json({ token, user: publicUser(row) });
}));

router.get('/me', requireAuth, asyncHandler(async (req, res) => {
  const row = db.prepare('SELECT * FROM users WHERE id = ?').get(req.user.id);
  if (!row) throw new ApiError(404, 'User not found.');
  res.json({ user: publicUser(row) });
}));

router.post('/forgot-password', asyncHandler(async (req, res) => {
  const { email } = req.body || {};
  requireFields(req.body || {}, ['email']);

  const row = db.prepare('SELECT * FROM users WHERE email = ?').get(String(email).toLowerCase().trim());
  if (row) {
    const token = crypto.randomBytes(32).toString('hex');
    const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
    const expiresAt = new Date(Date.now() + RESET_TOKEN_TTL_MINUTES * 60000).toISOString();
    db.prepare('INSERT INTO password_resets (id, user_id, token_hash, expires_at) VALUES (?, ?, ?, ?)')
      .run(uid('pwr'), row.id, tokenHash, expiresAt);

    const resetUrl = frontendUrl({ resetToken: token });
    await sendMail({
      to: row.email,
      subject: 'Reset your Solene password',
      text: `Hi ${row.name},\n\nReset your password by visiting the link below:\n${resetUrl}\n\nThis link expires in ${RESET_TOKEN_TTL_MINUTES} minutes. If you didn't request this, you can ignore this email.`,
      html: `<p>Hi ${row.name},</p><p>Reset your password by clicking the link below:</p><p><a href="${resetUrl}">Reset my password</a></p><p>This link expires in ${RESET_TOKEN_TTL_MINUTES} minutes.</p><p>If you didn't request this, you can ignore this email.</p>`
    });
  }

  // Always return a generic response so we don't leak whether an email is registered.
  res.json({ message: 'If an account exists for that email, a password reset link has been sent.' });
}));

router.post('/reset-password', asyncHandler(async (req, res) => {
  const { token, password } = req.body || {};
  requireFields(req.body || {}, ['token', 'password']);
  if (String(password).length < 6) throw new ApiError(400, 'Choose a password with at least 6 characters.');

  const tokenHash = crypto.createHash('sha256').update(token).digest('hex');
  const reset = db.prepare('SELECT * FROM password_resets WHERE token_hash = ?').get(tokenHash);
  if (!reset || reset.used_at || new Date(reset.expires_at) < new Date()) {
    throw new ApiError(400, 'This reset link is invalid or has expired.');
  }

  const passwordHash = bcrypt.hashSync(password, 10);
  db.prepare('UPDATE users SET password_hash = ? WHERE id = ?').run(passwordHash, reset.user_id);
  db.prepare('UPDATE password_resets SET used_at = datetime(\'now\') WHERE id = ?').run(reset.id);

  res.json({ message: 'Your password has been updated. You can now log in.' });
}));

module.exports = router;
