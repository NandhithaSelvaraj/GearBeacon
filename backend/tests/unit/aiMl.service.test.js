'use strict';

const test = require('node:test');
const assert = require('node:assert/strict');

process.env.AI_ML_BASE_URL = '';

const {
  isAiServiceConfigured,
  predictWorkshopCapacity,
  querySupportChatbot,
  estimateResaleValue,
  tryRerankWorkshops,
} = require('../../src/services/aiMl.service');

test('AI/ML service never fabricates responses when AI_ML_BASE_URL is unset', async () => {
  assert.equal(isAiServiceConfigured(), false);

  await assert.rejects(
    () => predictWorkshopCapacity({ workshopId: 'w1', vehicleCategory: 'car', horizonDays: 7, historicalUsage: [] }),
    (err) => err.statusCode === 503 && err.code === 'AI_SERVICE_NOT_CONFIGURED'
  );

  await assert.rejects(
    () => querySupportChatbot({ customerId: 'c1', message: 'Help' }),
    (err) => err.statusCode === 503 && err.code === 'AI_SERVICE_NOT_CONFIGURED'
  );

  await assert.rejects(
    () => estimateResaleValue({ vehicle: { make: 'Hyundai' } }),
    (err) => err.statusCode === 503 && err.code === 'AI_SERVICE_NOT_CONFIGURED'
  );

  const rerank = await tryRerankWorkshops({ candidates: [] });
  assert.equal(rerank.applied, false);
  assert.equal(rerank.reason, 'ai_service_not_configured');
});
