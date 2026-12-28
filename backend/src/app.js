'use strict';

const express = require('express');
const helmet = require('helmet');
const cors = require('cors');
const compression = require('compression');
const cookieParser = require('cookie-parser');
const morgan = require('morgan');

const { config } = require('./config/env');
const apiRoutes = require('./routes');
const { apiRateLimiter } = require('./middleware/rateLimiter');
const { notFoundHandler, errorHandler } = require('./middleware/errorHandler');
const ApiError = require('./utils/ApiError');

function createApp() {
  const app = express();

  app.set('trust proxy', 1);

  // Security headers
  app.use(helmet());

  // CORS
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin || config.cors.origins.includes(origin)) {
          return callback(null, true);
        }
        return callback(ApiError.forbidden(`Origin ${origin} not allowed by CORS`, 'CORS_NOT_ALLOWED'));
      },
      credentials: true,
    })
  );

  // Body parsing & cookies
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true, limit: '2mb' }));
  app.use(cookieParser());
  app.use(compression());

  if (config.nodeEnv !== 'test') {
    app.use(morgan(config.isProduction ? 'combined' : 'dev'));
  }

  // Rate limiting on API routes
  app.use(config.apiPrefix, apiRateLimiter);

  // Root info
  app.get('/', (_req, res) => {
    res.json({
      success: true,
      name: 'GearBeacon REST API',
      version: '1.0.0',
      apiPrefix: config.apiPrefix,
      health: `${config.apiPrefix}/health`,
    });
  });

  // Mount API routes
  app.use(config.apiPrefix, apiRoutes);

  // Error handling
  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = createApp;
