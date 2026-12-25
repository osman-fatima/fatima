const test = require('node:test');
const assert = require('node:assert/strict');
const { createLoginLimiter } = require('./login-limiter');

test('blocks a visitor after five wrong passwords, then allows them again later', () => {
  let time = 0;
  const limiter = createLoginLimiter({ now: () => time });
  for (let i = 0; i < 5; i += 1) assert.equal(limiter.attempt('1.1.1.1', 'a@example.com'), 0);
  assert.equal(limiter.attempt('1.1.1.1', 'a@example.com'), 15 * 60);
  assert.equal(limiter.attempt('2.2.2.2', 'a@example.com'), 0);
  assert.equal(limiter.attempt('1.1.1.1', 'b@example.com'), 0);
  time = 15 * 60 * 1000;
  assert.equal(limiter.attempt('1.1.1.1', 'a@example.com'), 0);
});

test('a correct password resets the count', () => {
  const limiter = createLoginLimiter();
  for (let i = 0; i < 4; i += 1) limiter.attempt('1.1.1.1', 'a@example.com');
  limiter.succeed('1.1.1.1', 'a@example.com');
  for (let i = 0; i < 5; i += 1) assert.equal(limiter.attempt('1.1.1.1', 'a@example.com'), 0);
});

test('limits guesses against one account from many addresses', () => {
  const limiter = createLoginLimiter();
  for (let i = 0; i < 30; i += 1) assert.equal(limiter.attempt(`10.0.0.${i}`, 'a@example.com'), 0);
  assert.ok(limiter.attempt('10.0.1.1', 'a@example.com') > 0);
});
