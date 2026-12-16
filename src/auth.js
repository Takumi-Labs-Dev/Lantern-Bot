'use strict';

const crypto = require('node:crypto');

const SESSION_MS = 7 * 24 * 60 * 60 * 1000;
const LOCK_MS = 10 * 60 * 1000;
const MAX_FAILURES = 5;

const digest = (text) => crypto.createHash('sha256').update(text).digest();

/** Password check, login sessions and a limit on wrong guesses. Kept in memory. */
function createAuth(password, clock = Date.now) {
  const sessions = new Map(); // token -> expiry time
  const failures = new Map(); // address -> times of wrong guesses

  const recent = (address) => (failures.get(address) ?? []).filter((t) => clock() - t < LOCK_MS);

  return {
    enabled: Boolean(password),
    isLocked: (address) => recent(address).length >= MAX_FAILURES,

    /** Returns a new session token, or null if the password is wrong. */
    login(attempt, address) {
      // Comparing hashes keeps the timing the same whatever was typed.
      if (!password || !crypto.timingSafeEqual(digest(attempt), digest(password))) {
        failures.set(address, [...recent(address), clock()]);
        return null;
      }
      failures.delete(address);
      for (const [token, expires] of sessions) if (expires <= clock()) sessions.delete(token);
      const token = crypto.randomBytes(32).toString('hex');
      sessions.set(token, clock() + SESSION_MS);
      return token;
    },
    isValid: (token) => (sessions.get(token) ?? 0) > clock(),
    logout: (token) => sessions.delete(token),
  };
}

module.exports = { createAuth, SESSION_MS };
