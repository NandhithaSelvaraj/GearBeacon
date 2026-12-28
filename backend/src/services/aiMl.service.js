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

async function callAiService(
  endpoint,
  payload = undefined,
  { method = 'POST', timeoutMs = config.aiMl.timeoutMs, requestId = undefined } = {}
) {
  if (!isAiServiceConfigured()) {
    throw ApiError.serviceUnavailable(
      'AI/ML service is not configured. Set AI_ML_BASE_URL in environment variables to enable this feature.',
      'AI_SERVICE_NOT_CONFIGURED',
      { endpoint }
    );
  }

  const normalizedTimeoutMs =
    Number.isFinite(Number(timeoutMs)) && Number(timeoutMs) > 0 ? Number(timeoutMs) : 8000;
  const url = `${config.aiMl.baseUrl}${endpoint}`;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), normalizedTimeoutMs);

  const headers = {
    Accept: 'application/json',
  };
  if (method !== 'GET' && method !== 'HEAD') {
    headers['Content-Type'] = 'application/json';
  }
  if (config.aiMl.apiKey) {
    headers['X-API-Key'] = config.aiMl.apiKey;
  }
  if (requestId) {
    headers['X-Request-ID'] = String(requestId);
  }

  try {
    const fetchOptions = {
      method,
      headers,
      signal: controller.signal,
    };
    if (method !== 'GET' && method !== 'HEAD' && payload !== undefined) {
      fetchOptions.body = JSON.stringify(payload);
    }

    const response = await fetch(url, fetchOptions);

    const bodyText = await response.text();
    let parsed = null;
    try {
      parsed = bodyText ? JSON.parse(bodyText) : null;
    } catch (_err) {
      parsed = null;
    }

    if (!response.ok) {
      const upstreamMessage =
        (parsed && (parsed.message || (typeof parsed.detail === 'string' ? parsed.detail : null))) ||
        `AI/ML service returned HTTP ${response.status} for ${endpoint}`;
      throw ApiError.badGateway(upstreamMessage, 'AI_SERVICE_ERROR', {
        endpoint,
        upstreamStatus: response.status,
        upstreamBody: parsed || bodyText.slice(0, 300),
      });
    }

    if (parsed === null) {
      throw ApiError.badGateway(
        `AI/ML service returned an invalid non-JSON response for ${endpoint}`,
        'AI_SERVICE_INVALID_RESPONSE',
        { endpoint }
      );
    }

    return parsed;
  } catch (err) {
    if (err instanceof ApiError) throw err;
    if (err.name === 'AbortError') {
      throw ApiError.serviceUnavailable(
        `AI/ML service request timed out after ${normalizedTimeoutMs}ms`,
        'AI_SERVICE_TIMEOUT',
        { endpoint, timeoutMs: normalizedTimeoutMs }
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
 * Health check probe for FastAPI AI/ML Service.
 * Contract: GET /health
 * Never throws and never fabricates a healthy status when unreachable.
 */
async function checkAiServiceHealth({ timeoutMs = Math.min(config.aiMl.timeoutMs || 3000, 3000) } = {}) {
  if (!isAiServiceConfigured()) {
    return {
      configured: false,
      reachable: false,
      status: 'not_configured',
    };
  }
  try {
    const result = await callAiService('/health', undefined, { method: 'GET', timeoutMs });
    return {
      configured: true,
      reachable: true,
      status: result.status || 'unknown',
      service: result.service || 'gearbeacon-ai-ml',
      version: result.version || null,
    };
  } catch (err) {
    return {
      configured: true,
      reachable: false,
      status: 'unavailable',
      errorCode: err.code || 'AI_SERVICE_UNREACHABLE',
    };
  }
}

/**
 * Contract: POST /api/v1/capacity/predict
 * Request: { workshop_id, workshop_capacity, horizon_days, recent_daily_bookings }
 */
async function predictWorkshopCapacity(payload, options) {
  return callAiService('/api/v1/capacity/predict', payload, options);
}

/**
 * Contract: POST /api/v1/maintenance/predict
 * Request: { vehicle_type, vehicle_age_years, km_driven, km_since_last_service, days_since_last_service, ... }
 */
async function predictMaintenanceNeed(payload, options) {
  return callAiService('/api/v1/maintenance/predict', payload, options);
}

/**
 * Contract: POST /api/v1/chatbot/query
 * Request: { customerId, sessionId, message, context }
 */
async function querySupportChatbot(payload, options) {
  return callAiService('/api/v1/chatbot/query', payload, options);
}

/**
 * Contract: POST /api/v1/resale/predict
 * Request: { vehicle_type, brand, model, manufacturing_year, km_driven, condition, owner_count, accident_history, verified_service_count, fuel_type, allow_benchmark_preview }
 */
async function estimateResaleValue(payload, options) {
  return callAiService('/api/v1/resale/predict', payload, options);
}

/**
 * Optional re-ranking hook for Workshop Matching Engine.
 * Contract: POST /api/v1/matching/workshops
 * Returns { applied: true, result } on success, or { applied: false, reason } if unavailable.
 */
async function tryRerankWorkshops(payload, options) {
  if (!isAiServiceConfigured()) {
    return { applied: false, reason: 'ai_service_not_configured' };
  }

  try {
    const result = await callAiService('/api/v1/matching/workshops', payload, options);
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
  checkAiServiceHealth,
  predictWorkshopCapacity,
  predictMaintenanceNeed,
  querySupportChatbot,
  estimateResaleValue,
  tryRerankWorkshops,
};
