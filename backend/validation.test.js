const test = require('node:test');
const assert = require('node:assert/strict');
const catalog = require('./catalog');
const { validateSignup, validateAppointment } = require('./validation');

test('signup normalizes email and rejects short passwords', () => {
  const result = validateSignup({
    fullName: 'Pat Smith',
    email: ' PAT@example.com ',
    password: 'short',
  });
  assert.equal(result.error, 'Password must be 8 to 128 characters.');

  const valid = validateSignup({
    fullName: 'Pat Smith',
    email: ' PAT@example.com ',
    password: 'correct horse battery',
  });
  assert.equal(valid.value.email, 'pat@example.com');
});

test('appointment prices are calculated from the server catalog', () => {
  const result = validateAppointment({
    name: 'Pat Smith',
    email: 'pat@example.com',
    phone: '+1 555 123 4567',
    date: '2099-06-12',
    services: ['classic'],
    extras: ['french'],
    totalPrice: 0,
  }, null, catalog);

  assert.equal(result.value.totalPrice, 7);
  assert.equal(result.value.userId, null);
});

test('appointment validation rejects unknown catalog entries and invalid dates', () => {
  const base = {
    name: 'Pat Smith',
    email: 'pat@example.com',
    phone: '+1 555 123 4567',
    date: '2099-06-12',
    services: ['classic'],
    extras: [],
  };
  assert.match(
    validateAppointment({ ...base, services: ['unlisted'] }, null, catalog).error,
    /valid services/
  );
  assert.match(
    validateAppointment({ ...base, date: '2099-02-31' }, null, catalog).error,
    /valid appointment date/
  );
});
