'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');
const { isPlaceholderMongoUri, connectDatabase } = require('../../src/config/database');

test('isPlaceholderMongoUri detects template and empty URIs', () => {
  assert.equal(isPlaceholderMongoUri(''), true);
  assert.equal(isPlaceholderMongoUri(null), true);
  assert.equal(
    isPlaceholderMongoUri('mongodb+srv://<username>:<password>@<cluster-name>.<cluster-id>.mongodb.net/<database-name>'),
    true
  );
  assert.equal(
    isPlaceholderMongoUri('mongodb+srv://app_user:secret@cluster0.abcde.mongodb.net/gearbeacon'),
    false
  );
  assert.equal(isPlaceholderMongoUri('mongodb://localhost:27017/gearbeacon'), false);
});

test('connectDatabase fails fast with helpful error on placeholder URI', async () => {
  await assert.rejects(
    () =>
      connectDatabase(
        'mongodb+srv://<username>:<password>@<cluster-name>.<cluster-id>.mongodb.net/<database-name>'
      ),
    /placeholder values/i
  );
});
