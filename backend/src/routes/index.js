'use strict';

const express = require('express');
const { getDatabaseStatus } = require('../config/database');
const { isAiServiceConfigured } = require('../services/aiMl.service');

const authRoutes = require('./auth.routes');
const customerRoutes = require('./customer.routes');
const matchingRoutes = require('./matching.routes');
const workshopAdminRoutes = require('./workshopAdmin.routes');
const overallAdminRoutes = require('./overallAdmin.routes');

const router = express.Router();

router.get('/health', (_req, res) => {
  res.status(200).json({
    success: true,
    service: 'gearbeacon-backend',
    status: 'ok',
    timestamp: new Date().toISOString(),
    dependencies: {
      mongodb: getDatabaseStatus(),
      aiMlService: isAiServiceConfigured() ? 'configured' : 'not_configured',
    },
  });
});

router.use('/auth', authRoutes);
router.use('/customer', customerRoutes);
router.use('/matching', matchingRoutes);
router.use('/workshop-admin', workshopAdminRoutes);
router.use('/admin', overallAdminRoutes);

module.exports = router;
