'use strict';

const mongoose = require('mongoose');
const { config } = require('./env');

const PLACEHOLDER_PATTERNS = [
  '<username>',
  '<password>',
  '<cluster-name>',
  '<cluster-id>',
  '<database-name>',
];

function isPlaceholderMongoUri(uri) {
  if (!uri || typeof uri !== 'string') return true;
  const trimmed = uri.trim();
  if (!trimmed) return true;
  return PLACEHOLDER_PATTERNS.some((token) => trimmed.includes(token));
}

function registerConnectionListeners() {
  if (mongoose.connection.listenerCount('connected') === 0) {
    mongoose.connection.on('connected', () => {
      console.info('[DB] MongoDB connected');
    });
  }

  if (mongoose.connection.listenerCount('error') === 0) {
    mongoose.connection.on('error', (err) => {
      console.error('[DB] MongoDB connection error:', err.message);
    });
  }

  if (mongoose.connection.listenerCount('disconnected') === 0) {
    mongoose.connection.on('disconnected', () => {
      console.warn('[DB] MongoDB disconnected');
    });
  }
}

async function connectDatabase(uri = config.mongo.uri) {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB.');
  }

  if (isPlaceholderMongoUri(uri)) {
    throw new Error(
      'MONGODB_URI still contains placeholder values (e.g., <username>, <password>, <cluster-name>). ' +
        'Configure your MongoDB Atlas connection string in backend/.env before starting the live server. ' +
        'See backend/docs/MONGODB_ATLAS_SETUP.md.'
    );
  }

  mongoose.set('strictQuery', true);
  registerConnectionListeners();

  const options = {
    maxPoolSize: config.mongo.maxPoolSize,
    serverSelectionTimeoutMS: config.mongo.serverSelectionTimeoutMS,
    socketTimeoutMS: config.mongo.socketTimeoutMS,
    autoIndex: !config.isProduction,
  };

  if (config.mongo.dbName) {
    options.dbName = config.mongo.dbName;
  }

  await mongoose.connect(uri, options);

  return mongoose.connection;
}

async function disconnectDatabase() {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
  }
}

function getDatabaseStatus() {
  const states = {
    0: 'disconnected',
    1: 'connected',
    2: 'connecting',
    3: 'disconnecting',
  };
  return states[mongoose.connection.readyState] || 'unknown';
}

module.exports = {
  connectDatabase,
  disconnectDatabase,
  getDatabaseStatus,
  isPlaceholderMongoUri,
};
