'use strict';

const { config } = require('../config/env');
const ApiError = require('../utils/ApiError');

/**
 * Strict HTTP integration client for the GearBeacon AI/ML Python Service.
 *
 * IMPORTANT: This service NEVER fabricates, mocks, or invents AI/ML outputs.
 * When AI_ML_BASE_URL is unset or the upstream service fails/times out, it throws
 * a clear 503/502 error (or returns an explicit unavailable status for optional hooks).
 */

function isAiServiceConfigured() {
  return Boolean(config.aiMl.baseUrl);
}

async function callAiService(endpoint, payload, { timeoutMs = config.aiMl.timeoutMs } = {}) {
  if (!isAiServiceConfigured()) {
    throw ApiError.serviceUnavailable(
      'AI/ML service is not configured. Set AI_ML_BASE_URL in environment variables to enable this feature.',
      'AI_SERVICE_NOT_CONFIGURED',
      { endpoint }
    );
  }

  const url = `${config.aiMl.baseUrl}${endpoint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  const headers = {
    'Content-Type': 'application/json',
    Accept: 'application/json',
  };
  if (config.aiMl.apiKey) {
    headers['X-API-Key'] = config.aiMl.apiKey;
  }

  try {
    const response = await fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(payload),
      signal: controller.signal,
    });

    const bodyText = await response.text();
    let parsed = null;
    try {
      parsed = bodyText ? JSON.parse(bodyText) : null;
    } catch (_err) {
      parsed = null;
    }

    if (!response.ok) {
      throw ApiError.badGateway(
        `AI/ML service returned HTTP ${response.status} for ${endpoint}`,
        'AI_SERVICE_ERROR',
        { upstreamStatus: response.status, upstreamBody: parsed || bodyText.slice(0, 300) }
      );
    }

    if (parsed === null) {
      throw ApiError.badGateway(
        `AI/ML service returned an invalid non-JSON response for ${endpoint}`,
        'AI_SERVICE_INVALID_RESPONSE'
      );
    }

    return parsed;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') {
      throw ApiError.serviceUnavailable(
        `AI/ML service request timed out after ${timeoutMs}ms`,
        'AI_SERVICE_TIMEOUT',
        { endpoint }
      );
    }
    throw ApiError.serviceUnavailable(
      'Unable to reach AI/ML service',
      'AI_SERVICE_UNREACHABLE',
      { endpoint, reason: err.message }
    );
  } finally {
    clearTimeout(timer);
  }
}

/**
 * Contract: POST /api/v1/capacity/predict
 * Request: { workshop_id, workshop_capacity, horizon_days, recent_daily_bookings }
 */
async function predictWorkshopCapacity(payload) {
  return callAiService('/api/v1/capacity/predict', payload);
}
/**
 * Contract: POST /api/v1/chatbot/query
 * Request: { customerId, sessionId, message, context }
 */
async function querySupportChatbot(payload) {
  return callAiService('/api/v1/chatbot/query', payload);
}

/**
 * Contract: POST /api/v1/resale/estimate
 * Request: { vehicle, currentOdometerKm, ownersCount, conditionSelfReport, accidentHistory, serviceHistoryCount, inspectionReport }
 */
async function estimateResaleValue(payload) {
  return callAiService('/api/v1/resale/predict', payload);
}

/**
 * Optional re-ranking hook for Workshop Matching Engine.
 * Contract: POST /api/v1/matching/rank
 * Returns { applied: true, result } on success, or { applied: false, reason } if unavailable.
 */
async function tryRerankWorkshops(payload) {
  if (!isAiServiceConfigured()) {
    return { applied: false, reason: 'ai_service_not_configured' };
  }

  try {
    const result = await callAiService(
      '/api/v1/matching/workshops',
      payload
    );

    return { applied: true, result };
  } catch (err) {
    return {
      applied: false,
      reason: err.code || 'ai_service_unavailable',
    };
  }
}
module.exports = {
  isAiServiceConfigured,
  callAiService,
  predictWorkshopCapacity,
  querySupportChatbot,
  estimateResaleValue,
  tryRerankWorkshops,
};
