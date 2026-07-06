require('dotenv').config();

if (!process.env.JWT_SECRET) {
  console.error('Missing JWT_SECRET in environment (.env). Copy .env.example to .env and set one.');
  process.exit(1);
}

const { seedIfEmpty } = require('./db/seed');
seedIfEmpty();

const app = require('./app');

const PORT = process.env.PORT || 4000;
app.listen(PORT, () => {
  console.log(`Solene backend listening on http://localhost:${PORT}`);
});
