'use strict';

require('dns').setServers(['8.8.8.8', '1.1.1.1']);

const { config, validateRequiredConfig } = require('./config/env');
const { connectDatabase, disconnectDatabase } = require('./config/database');
const createApp = require('./app');

async function startServer() {
  try {
    validateRequiredConfig({ requireMongo: true });
    await connectDatabase();

    const app = createApp();
    const server = app.listen(config.port, () => {
      console.info(
        `[SERVER] GearBeacon API running on port ${config.port} (${config.nodeEnv}) at ${config.apiPrefix}`
      );
    });

    const shutdown = async (signal) => {
      console.info(`[SERVER] ${signal} received. Shutting down gracefully...`);
      server.close(async () => {
        await disconnectDatabase();
        process.exit(0);
      });
    };

    process.on('SIGINT', () => shutdown('SIGINT'));
    process.on('SIGTERM', () => shutdown('SIGTERM'));
  } catch (err) {
    console.error('[BOOTSTRAP] Failed to start GearBeacon backend:', err.message);
    process.exit(1);
  }
}

startServer();
