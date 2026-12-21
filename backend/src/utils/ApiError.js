'use strict';

class ApiError extends Error {
  constructor(statusCode, message, code = 'API_ERROR', details = null) {
    super(message);
    this.name = 'ApiError';
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = true;
    Error.captureStackTrace(this, this.constructor);
  }

  static badRequest(message, details = null, code = 'BAD_REQUEST') {
    return new ApiError(400, message, code, details);
  }

  static unauthorized(message = 'Authentication required', code = 'UNAUTHORIZED') {
    return new ApiError(401, message, code);
  }

  static forbidden(message = 'Access denied', code = 'FORBIDDEN') {
    return new ApiError(403, message, code);
  }

  static notFound(message = 'Resource not found', code = 'NOT_FOUND') {
    return new ApiError(404, message, code);
  }

  static conflict(message, code = 'CONFLICT', details = null) {
    return new ApiError(409, message, code, details);
  }

  static serviceUnavailable(message, code = 'SERVICE_UNAVAILABLE', details = null) {
    return new ApiError(503, message, code, details);
  }

  static badGateway(message, code = 'BAD_GATEWAY', details = null) {
    return new ApiError(502, message, code, details);
  }
}

module.exports = ApiError;
