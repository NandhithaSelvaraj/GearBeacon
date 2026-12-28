'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.AI_ML_BASE_URL = '';

const {
  isAiServiceConfigured,
  checkAiServiceHealth,
  predictWorkshopCapacity,
  predictMaintenanceNeed,
  querySupportChatbot,
  estimateResaleValue,
  tryRerankWorkshops,
} = require('../../src/services/aiMl.service');

test('AI/ML service never fabricates responses when AI_ML_BASE_URL is unset', async () => {
  assert.equal(isAiServiceConfigured(), false);

  const health = await checkAiServiceHealth();
  assert.deepEqual(health, {
    configured: false,
    reachable: false,
    status: 'not_configured',
  });

  await assert.rejects(
    () => predictWorkshopCapacity({ workshop_id: 'w1', workshop_capacity: 10, horizon_days: 7 }),
    (err) => err.statusCode === 503 && err.code === 'AI_SERVICE_NOT_CONFIGURED'
  );

  await assert.rejects(
    () =>
      predictMaintenanceNeed({
        vehicle_type: 'car',
        vehicle_age_years: 3,
        km_driven: 30000,
        km_since_last_service: 8000,
        days_since_last_service: 200,
      }),
    (err) => err.statusCode === 503 && err.code === 'AI_SERVICE_NOT_CONFIGURED'
  );

  await assert.rejects(
    () => querySupportChatbot({ customerId: 'c1', message: 'Help' }),
    (err) => err.statusCode === 503 && err.code === 'AI_SERVICE_NOT_CONFIGURED'
  );

  await assert.rejects(
    () => estimateResaleValue({ vehicle_type: 'car', brand: 'Hyundai' }),
    (err) => err.statusCode === 503 && err.code === 'AI_SERVICE_NOT_CONFIGURED'
  );

  const rerank = await tryRerankWorkshops({ request: {}, workshops: [] });
  assert.equal(rerank.applied, false);
  assert.equal(rerank.reason, 'ai_service_not_configured');
});
