const nodemailer = require('nodemailer');

let transporter;

// Lazily built so a missing SMTP_HOST just means "log emails" rather than a boot-time crash.
function getTransporter() {
  if (!process.env.SMTP_HOST) return null;
  if (!transporter) {
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port: Number(process.env.SMTP_PORT) || 587,
      secure: process.env.SMTP_SECURE === 'true',
      auth: process.env.SMTP_USER
        ? { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS }
        : undefined
    });
  }
  return transporter;
}

async function sendMail({ to, subject, text, html }) {
  const from = process.env.SMTP_FROM || 'Solene Spa <no-reply@solene.spa>';
  const t = getTransporter();

  if (!t) {
    console.log('\n[Solene] (dev) Email to %s — %s\n%s\n', to, subject, text);
    return;
  }

  await t.sendMail({ from, to, subject, text, html });
}

module.exports = { sendMail };
