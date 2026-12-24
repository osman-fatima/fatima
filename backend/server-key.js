const { createPublicKey } = require('node:crypto');

// Accepts MySQL's public_key.pem as base64 (one line) or as PEM text.
function readServerPublicKey(value) {
  const text = (value || '').trim();
  if (!text) return undefined;
  const pem = text.includes('BEGIN PUBLIC KEY')
    ? text.replace(/\\n/g, '\n')
    : Buffer.from(text, 'base64').toString('utf8');
  try {
    createPublicKey(pem);
  } catch {
    throw new Error('DB_SERVER_PUBLIC_KEY is not a valid public key. Copy the whole value again.');
  }
  return pem;
}

module.exports = { readServerPublicKey };
