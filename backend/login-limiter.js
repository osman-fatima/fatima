// Limits password guessing. Attempts are kept in memory, so they reset when the API restarts.
function createLoginLimiter({
  windowMs = 15 * 60 * 1000,
  maxPerVisitor = 5,
  maxPerAccount = 30,
  now = Date.now,
} = {}) {
  const attempts = new Map();

  function current(key) {
    const entry = attempts.get(key);
    if (entry && entry.resetAt > now()) return entry;
    attempts.delete(key);
    return { count: 0, resetAt: now() + windowMs };
  }

  function removeExpired() {
    for (const [key, entry] of attempts) {
      if (entry.resetAt <= now()) attempts.delete(key);
    }
  }

  // Counts an attempt before the password is checked, so parallel guesses are counted too.
  // Returns the number of seconds to wait, or 0 when the attempt is allowed.
  function attempt(ip, email) {
    if (attempts.size > 10000) removeExpired();
    const visitorKey = `visitor:${ip}|${email}`;
    const accountKey = `account:${email}`;
    const visitor = current(visitorKey);
    const account = current(accountKey);
    const blocked = [
      visitor.count >= maxPerVisitor ? visitor.resetAt : 0,
      account.count >= maxPerAccount ? account.resetAt : 0,
    ];
    const blockedUntil = Math.max(...blocked);
    if (blockedUntil) return Math.max(1, Math.ceil((blockedUntil - now()) / 1000));

    visitor.count += 1;
    account.count += 1;
    attempts.set(visitorKey, visitor);
    attempts.set(accountKey, account);
    return 0;
  }

  // A correct password clears the visitor's failed attempts.
  function succeed(ip, email) {
    attempts.delete(`visitor:${ip}|${email}`);
    const account = attempts.get(`account:${email}`);
    if (account) account.count = Math.max(0, account.count - 1);
  }

  return { attempt, succeed };
}

module.exports = { createLoginLimiter };
