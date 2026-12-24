const { readFile } = require('node:fs/promises');
const path = require('node:path');
const mysql = require('mysql2/promise');

// Creates the database and tables from schema.sql. It is safe to run repeatedly:
// the schema only creates what is missing and never changes existing data.
async function setupDatabase() {
  const schema = await readFile(path.join(__dirname, 'schema.sql'), 'utf8');
  const connection = await mysql.createConnection({
    host: process.env.DB_HOST,
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD || '',
    ssl: process.env.DB_SSL === 'true'
      ? { minVersion: 'TLSv1.2', rejectUnauthorized: true, verifyIdentity: true }
      : undefined,
    // Only for a trusted private network, such as Railway's, where MySQL 8+ is used without TLS.
    allowPublicKeyRetrieval: process.env.DB_ALLOW_PUBLIC_KEY_RETRIEVAL === 'true',
    multipleStatements: true,
  });
  try {
    await connection.query(schema);
  } finally {
    await connection.end();
  }
}

module.exports = { setupDatabase };
