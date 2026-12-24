require('dotenv').config();

const mysql = require('mysql2/promise');
const { readServerPublicKey } = require('./server-key');

const required = ['DB_HOST', 'DB_USER', 'DB_NAME'];
const missing = required.filter((key) => !process.env[key]);

if (missing.length > 0) {
  throw new Error(`Missing required database configuration: ${missing.join(', ')}`);
}

const db = mysql.createPool({
  host: process.env.DB_HOST,
  port: Number(process.env.DB_PORT || 3306),
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD || '',
  database: process.env.DB_NAME,
  // Hosted databases need an encrypted connection; local XAMPP does not.
  ssl: process.env.DB_SSL === 'true'
    ? { minVersion: 'TLSv1.2', rejectUnauthorized: true, verifyIdentity: true }
    : undefined,
  // Lets MySQL 8+ logins work without TLS while verifying the server's own key.
  serverPublicKey: readServerPublicKey(process.env.DB_SERVER_PUBLIC_KEY),
  waitForConnections: true,
  connectionLimit: 10,
  decimalNumbers: true,
  // Keep DATE columns as 'YYYY-MM-DD' text so time zones cannot shift the day.
  dateStrings: ['DATE'],
});

module.exports = db;
