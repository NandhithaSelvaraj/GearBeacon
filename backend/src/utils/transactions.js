'use strict';

const mongoose = require('mongoose');

/**
 * Executes work inside a MongoDB multi-document transaction when supported
 * (replica set / Atlas). On standalone MongoDB dev instances where transactions
 * are unsupported, falls back cleanly to running without a session and lets
 * the caller rely on atomic conditional updates + compensating rollbacks.
 */
async function withTransaction(work) {
  let session;
  try {
    session = await mongoose.startSession();
    let result;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return { result, usedTransaction: true };
  } catch (err) {
    const isStandaloneError =
      err &&
      (err.code === 20 ||
        /Transaction numbers are only allowed on a replica set/i.test(err.message || '') ||
        /replica set/i.test(err.message || ''));

    if (isStandaloneError) {
      const result = await work(null);
      return { result, usedTransaction: false };
    }
    throw err;
  } finally {
    if (session) {
      await session.endSession();
    }
  }
}

module.exports = { withTransaction };
