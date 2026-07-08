// db.js — PostgreSQL connection pool
const { Pool } = require('pg');

// On Render, set DATABASE_URL as an env var (Render Postgres gives you this
// connection string automatically when you add a Postgres instance).
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: process.env.NODE_ENV === 'production'
    ? { rejectUnauthorized: false } // required for Render/most managed Postgres
    : false,
});

pool.on('error', (err) => {
  console.error('Unexpected error on idle Postgres client', err);
});

module.exports = pool;
